/** Tìm nước: đào sâu dần, alpha-beta với cửa sổ hẹp, bảng băm, nước sát thủ, tìm tĩnh. */
import { KING, KNIGHT, Position, START_FEN, dstOf, srcOf, type Move } from '@kydai/rules';
import { PST, VALUE, evaluate } from './eval.ts';

export const MATE = 30000;
export const WIN = 29000;
const BAN = 28500; // thua vì chiếu mãi, thấp hơn bị chiếu hết để không lưu nhầm vào bảng băm
const INF = 32000;
const MAX_DEPTH = 64;

const TT_BITS = 19;
const TT_SIZE = 1 << TT_BITS;
const EXACT = 1;
const LOWER = 2;
const UPPER = 3;

export interface RootMove {
  move: Move;
  score: number;
}
export interface SearchResult {
  move: Move;
  /** Điểm theo góc nhìn bên đến lượt. */
  score: number;
  depth: number;
  nodes: number;
  pv: Move[];
  /** Điểm mọi nước ở gốc, chỉ có khi yêu cầu `all`. */
  root: RootMove[];
}
export interface Limits {
  depth?: number;
  nodes?: number;
  ms?: number;
  /** Tính điểm chính xác cho mọi nước ở gốc (dùng cho mức thấp và phân tích). */
  all?: boolean;
  /** Các nước không được đi (thua vì luật lặp nước). */
  exclude?: Move[];
}

class Stop extends Error {}

export class Searcher {
  readonly pos: Position;
  private readonly ttLo = new Int32Array(TT_SIZE);
  private readonly ttHi = new Int32Array(TT_SIZE);
  private readonly ttMove = new Uint16Array(TT_SIZE);
  private readonly ttScore = new Int16Array(TT_SIZE);
  private readonly ttInfo = new Uint8Array(TT_SIZE); // độ sâu * 4 + cờ
  private readonly history = new Int32Array(65536);
  private readonly killers = new Int32Array(2 * 256);
  private readonly moves = new Int32Array(256 * 128);
  private readonly scores = new Int32Array(256 * 128);
  /** Bên đến lượt có đang bị chiếu không, theo số nước đã đi. */
  private readonly checked = new Uint8Array(4096);
  private nodes = 0;
  private nodeLimit = Infinity;
  private deadline = Infinity;
  private rootPly = 0;

  constructor() {
    this.pos = new Position(START_FEN, PST);
  }

  /** Nạp ván: thế đầu và các nước đã đi, để máy biết thế nào là lặp. */
  setup(startFen: string, moves: Move[]): void {
    const { pos } = this;
    pos.load(startFen);
    this.checked[0] = pos.isChecked() ? 1 : 0;
    for (const m of moves) {
      pos.make(m);
      this.checked[pos.ply] = pos.isChecked() ? 1 : 0;
    }
  }

  clear(): void {
    this.ttInfo.fill(0);
    this.history.fill(0);
    this.killers.fill(0);
  }

  search(limits: Limits): SearchResult {
    const { pos } = this;
    const t0 = performance.now();
    this.nodes = 0;
    this.nodeLimit = limits.nodes ?? Infinity;
    this.deadline = limits.ms ? t0 + limits.ms : Infinity;
    this.rootPly = pos.ply;
    this.killers.fill(0);
    for (let i = 0; i < 65536; i++) this.history[i] = this.history[i]! >> 3;

    let legal = pos.legalMoves();
    const ban = new Set(limits.exclude ?? []);
    if (ban.size < legal.length) legal = legal.filter((m) => !ban.has(m));
    let root: RootMove[] = legal.map((move) => ({ move, score: -INF }));
    if (!root.length) return { move: 0, score: -MATE, depth: 0, nodes: 0, pv: [], root };
    let best: SearchResult = { move: root[0]!.move, score: 0, depth: 0, nodes: 0, pv: [root[0]!.move], root };

    const maxDepth = Math.min(limits.depth ?? MAX_DEPTH, MAX_DEPTH);
    const ply0 = pos.ply;
    for (let depth = 1; depth <= maxDepth; depth++) {
      const next: RootMove[] = [];
      let alpha = -INF;
      let top = root[0]!.move;
      try {
        for (let i = 0; i < root.length; i++) {
          const { move } = root[i]!;
          let v: number;
          this.make(move);
          if (i === 0 || limits.all) {
            v = -this.pvs(depth - 1, -INF, limits.all ? INF : -alpha, true);
          } else {
            v = -this.pvs(depth - 1, -alpha - 1, -alpha, true);
            if (v > alpha) v = -this.pvs(depth - 1, -INF, -alpha, true);
          }
          pos.unmake();
          next.push({ move, score: v });
          if (v > alpha) {
            alpha = v;
            top = move;
          }
        }
      } catch (e) {
        if (!(e instanceof Stop)) throw e;
        while (pos.ply > ply0) this.unwind();
        // Vòng dở dang vẫn dùng được nếu đã xong nước tốt nhất của vòng trước
        if (next.length && !limits.all && next[0]!.move === root[0]!.move && alpha > -INF) {
          best = { ...best, move: top, score: alpha, nodes: this.nodes };
        }
        break;
      }
      next.sort((a, b) => b.score - a.score);
      const iTop = next.findIndex((r) => r.move === top);
      if (iTop > 0) next.unshift(...next.splice(iTop, 1));
      root = next;
      best = { move: top, score: alpha, depth, nodes: this.nodes, pv: this.line(top, depth), root: limits.all ? next : [] };
      if (Math.abs(alpha) > WIN && !limits.all) break;
      if (root.length === 1 && !limits.all && depth >= 6) break;
      // Còn ít thời gian thì không mở vòng mới vì gần như chắc chắn dở dang
      if (performance.now() - t0 > (limits.ms ?? Infinity) * 0.55) break;
    }
    best.nodes = this.nodes;
    return best;
  }

  private unwind(): void {
    const { pos } = this;
    if (pos.stMove[pos.ply - 1] === 0) pos.unmakeNull();
    else pos.unmake();
  }

  private make(mv: Move): void {
    this.pos.make(mv);
    this.checked[this.pos.ply] = this.pos.isChecked() ? 1 : 0;
  }

  /** Lần theo bảng băm để lấy dãy nước chính. */
  private line(first: Move, max: number): Move[] {
    const { pos } = this;
    const pv = [first];
    pos.make(first);
    let n = 1;
    while (pv.length < Math.max(max, 1)) {
      const i = pos.keyLo & (TT_SIZE - 1);
      if (!this.ttInfo[i] || this.ttLo[i] !== pos.keyLo || this.ttHi[i] !== pos.keyHi) break;
      const m = this.ttMove[i]!;
      if (!m || !pos.isLegal(m)) break;
      pv.push(m);
      pos.make(m);
      n++;
    }
    while (n--) pos.unmake();
    return pv;
  }

  /**
   * Thế này đã gặp trước đó chưa. Trả về 0 nếu chưa, nếu có thì điểm + 1e6 làm dấu.
   * Trong cây tìm chỉ xét chiếu mãi; đuổi bắt mãi được xét ở gốc bằng bộ luật đầy đủ.
   */
  private repetition(): number {
    const { pos } = this;
    const { stLo, stHi, stMove, stCap, keyLo, keyHi, ply } = pos;
    let myChecks = 1; // bên đến lượt có chiếu ở mọi nước của mình không
    let yourChecks = 1;
    // checked[i] = bên đến lượt ở thế i bị chiếu, tức nước thứ i-1 là nước chiếu
    for (let i = ply; i > 0; i--) {
      if (stMove[i - 1] === 0 || stCap[i - 1] !== 0) return 0;
      if ((ply - i) & 1) myChecks &= this.checked[i]!;
      else yourChecks &= this.checked[i]!;
      if (((ply - i) & 1) === 1 && stLo[i - 1] === keyLo && stHi[i - 1] === keyHi) {
        const v = (myChecks ? -BAN + (ply - this.rootPly) : 0) + (yourChecks ? BAN - (ply - this.rootPly) : 0);
        return 1e6 + v;
      }
    }
    return 0;
  }

  private pvs(depth: number, alpha: number, beta: number, allowNull: boolean): number {
    const { pos } = this;
    const ply = pos.ply - this.rootPly;
    if ((++this.nodes & 1023) === 0 && (this.nodes >= this.nodeLimit || performance.now() > this.deadline)) throw new Stop();

    const rep = this.repetition();
    if (rep) return rep - 1e6;
    if (pos.half >= 100) return 0;
    const mateIn = -MATE + ply;
    if (alpha < mateIn) alpha = mateIn;
    if (beta > MATE - ply - 1) beta = MATE - ply - 1;
    if (alpha >= beta) return alpha;

    const inCheck = this.checked[pos.ply] === 1;
    if (inCheck) depth++;
    if (depth <= 0) return this.quiesce(alpha, beta, 0);
    if (ply >= 100) return evaluate(pos);

    const pvNode = beta - alpha > 1;
    const slot = pos.keyLo & (TT_SIZE - 1);
    let hash = 0;
    if (this.ttInfo[slot] && this.ttLo[slot] === pos.keyLo && this.ttHi[slot] === pos.keyHi) {
      hash = this.ttMove[slot]!;
      const info = this.ttInfo[slot]!;
      if (!pvNode && info >> 2 >= depth) {
        let v = this.ttScore[slot]!;
        if (v > WIN) v -= ply;
        else if (v < -WIN) v += ply;
        const flag = info & 3;
        if (flag === EXACT || (flag === LOWER && v >= beta) || (flag === UPPER && v <= alpha)) return v;
      }
    }

    let static_ = 0;
    if (!inCheck && !pvNode) {
      static_ = evaluate(pos);
      // Thế quá tốt ở độ sâu nông: cắt luôn
      if (depth <= 3 && static_ - 110 * depth >= beta && Math.abs(beta) < WIN) return static_;
      if (allowNull && depth >= 2 && static_ >= beta && this.hasForce()) {
        const R = depth >= 6 ? 3 : 2;
        pos.makeNull();
        this.checked[pos.ply] = 0;
        const v = -this.pvs(depth - 1 - R, -beta, -beta + 1, false);
        pos.unmakeNull();
        if (v >= beta) return v > WIN ? beta : v;
      }
    }

    const at = ply * 128;
    const end = pos.gen(this.moves, at);
    this.score(at, end, hash, ply);
    const me = pos.side;
    let best = -INF;
    let bestMove = 0;
    let legal = 0;
    const alpha0 = alpha;
    for (let i = at; i < end; i++) {
      const mv = this.next(i, end);
      const quiet = pos.squares[mv >> 8] === 0;
      pos.make(mv);
      if (pos.isChecked(me)) {
        pos.unmake();
        continue;
      }
      const gives = pos.isChecked() ? 1 : 0;
      this.checked[pos.ply] = gives;
      legal++;
      let v: number;
      if (legal === 1) {
        v = -this.pvs(depth - 1, -beta, -alpha, true);
      } else {
        // Nước yên tĩnh xếp sau được tìm nông hơn trước
        let r = 0;
        if (depth >= 3 && quiet && !inCheck && !gives && legal > 3) {
          r = 1 + (legal > 10 ? 1 : 0) + (depth >= 7 && legal > 20 ? 1 : 0);
          if (pvNode) r--;
        }
        v = -this.pvs(depth - 1 - r, -alpha - 1, -alpha, true);
        if (r > 0 && v > alpha) v = -this.pvs(depth - 1, -alpha - 1, -alpha, true);
        if (v > alpha && v < beta) v = -this.pvs(depth - 1, -beta, -alpha, true);
      }
      pos.unmake();
      if (v > best) {
        best = v;
        bestMove = mv;
        if (v > alpha) {
          alpha = v;
          if (v >= beta) {
            if (quiet) {
              const h = this.hist(mv);
              this.history[h] = Math.min(this.history[h]! + depth * depth, 1 << 24);
              if (this.killers[ply * 2] !== mv) {
                this.killers[ply * 2 + 1] = this.killers[ply * 2]!;
                this.killers[ply * 2] = mv;
              }
            }
            break;
          }
        }
      }
    }
    if (!legal) return mateIn; // chiếu hết hoặc hết nước đều thua

    // Không lưu điểm sinh ra từ luật lặp vì nó phụ thuộc đường đi
    if (Math.abs(best) <= BAN - 200 || Math.abs(best) > WIN) {
      let v = best;
      if (v > WIN) v += ply;
      else if (v < -WIN) v -= ply;
      const same = this.ttLo[slot] === pos.keyLo && this.ttHi[slot] === pos.keyHi;
      if (!same || depth >= this.ttInfo[slot]! >> 2 || best >= beta) {
        this.ttLo[slot] = pos.keyLo;
        this.ttHi[slot] = pos.keyHi;
        this.ttMove[slot] = bestMove;
        this.ttScore[slot] = v;
        this.ttInfo[slot] = (Math.min(depth, 63) << 2) | (best >= beta ? LOWER : best > alpha0 ? EXACT : UPPER);
      }
    }
    return best;
  }

  private quiesce(alpha: number, beta: number, qdepth: number): number {
    const { pos } = this;
    const ply = pos.ply - this.rootPly;
    if ((++this.nodes & 1023) === 0 && (this.nodes >= this.nodeLimit || performance.now() > this.deadline)) throw new Stop();
    if (ply >= 120) return evaluate(pos);
    const inCheck = this.checked[pos.ply] === 1;
    let best = -INF;
    if (inCheck) {
      const rep = this.repetition();
      if (rep) return rep - 1e6;
      best = -MATE + ply;
    } else {
      best = evaluate(pos);
      if (best >= beta) return best;
      if (best > alpha) alpha = best;
      if (qdepth > 10) return best;
    }
    const base = best;
    const at = ply * 128;
    const end = pos.gen(this.moves, at, !inCheck);
    this.score(at, end, 0, ply);
    const me = pos.side;
    for (let i = at; i < end; i++) {
      const mv = this.next(i, end);
      const cap = pos.squares[mv >> 8]!;
      if (!inCheck) {
        const gain = PST[(cap << 8) | (mv >> 8)]!;
        if (base + gain + 180 < alpha) continue;
        // Ăn quân rẻ hơn mà ô đó có người giữ: bỏ qua
        if (this.scores[i]! < 0) continue;
      }
      pos.make(mv);
      if (pos.isChecked(me)) {
        pos.unmake();
        continue;
      }
      this.checked[pos.ply] = pos.isChecked() ? 1 : 0;
      const v = -this.quiesce(-beta, -alpha, qdepth + 1);
      pos.unmake();
      if (v > best) {
        best = v;
        if (v > alpha) {
          alpha = v;
          if (v >= beta) break;
        }
      }
    }
    return best;
  }

  private hist(mv: Move): number {
    return ((this.pos.squares[mv & 255]! & 31) << 8) | (mv >> 8);
  }

  private hasForce(): boolean {
    const { squares, side } = this.pos;
    const own = side ? 16 : 8;
    let v = 0;
    for (let r = 3; r < 13; r++)
      for (let sq = (r << 4) + 3, e = sq + 9; sq < e; sq++) {
        const pc = squares[sq]!;
        if (pc & own && (pc & 7) >= KNIGHT) v += VALUE[pc & 7]!;
      }
    return v > 450;
  }

  private score(at: number, end: number, hash: Move, ply: number): void {
    const { squares } = this.pos;
    const k0 = this.killers[ply * 2];
    const k1 = this.killers[ply * 2 + 1];
    for (let i = at; i < end; i++) {
      const mv = this.moves[i]!;
      const cap = squares[mv >> 8]!;
      let s: number;
      if (mv === hash) s = 1 << 30;
      else if (cap) {
        const gain = PST[(cap << 8) | (mv >> 8)]!;
        const pc = squares[mv & 255]!;
        const cost = (pc & 7) === KING ? 40 : PST[(pc << 8) | (mv & 255)]!;
        if (gain >= cost) s = (1 << 28) + gain * 8 - cost;
        else s = this.guarded(mv) ? -1000 + gain - cost : (1 << 28) + gain * 8 - cost;
      } else if (mv === k0) s = (1 << 27) + 1;
      else if (mv === k1) s = 1 << 27;
      else s = this.history[this.hist(mv)]!;
      this.scores[i] = s;
    }
  }

  /** Ô đích có quân đối phương bảo vệ không (xấp xỉ, không xét ghim). */
  private guarded(mv: Move): boolean {
    const { squares } = this.pos;
    const src = srcOf(mv);
    const dst = dstOf(mv);
    const mine = squares[src]!;
    const cap = squares[dst]!;
    const opp = cap & 24;
    squares[src] = 0;
    squares[dst] = mine;
    const yes = attackedBy(squares, dst, opp);
    squares[src] = mine;
    squares[dst] = cap;
    return yes;
  }

  /** Lấy nước điểm cao nhất còn lại lên vị trí `i`. */
  private next(i: number, end: number): Move {
    const { moves, scores } = this;
    let k = i;
    for (let j = i + 1; j < end; j++) if (scores[j]! > scores[k]!) k = j;
    const mv = moves[k]!;
    if (k !== i) {
      const s = scores[k]!;
      moves[k] = moves[i]!;
      scores[k] = scores[i]!;
      moves[i] = mv;
      scores[i] = s;
    }
    return mv;
  }
}

const BOARD = new Uint8Array(256);
const FORT = new Uint8Array(256);
for (let r = 3; r < 13; r++)
  for (let c = 3; c < 12; c++) {
    BOARD[(r << 4) + c] = 1;
    if (c >= 6 && c <= 8 && (r <= 5 || r >= 10)) FORT[(r << 4) + c] = 1;
  }
const ORTHO = [-16, -1, 1, 16];
const DIAG = [-17, -15, 15, 17];
const N_FROM = [
  [-33, -18],
  [-31, -14],
  [14, 31],
  [18, 33],
];

/** Có quân nào thuộc màu `opp` (8 hoặc 16) đánh được vào ô `sq` không. */
function attackedBy(s: Uint8Array, sq: number, opp: number): boolean {
  const red = opp === 8;
  if (s[red ? sq + 16 : sq - 16] === opp + 6) return true;
  if (red ? sq < 128 : sq >= 128) {
    if (s[sq - 1] === opp + 6 || s[sq + 1] === opp + 6) return true;
  }
  for (let i = 0; i < 4; i++) {
    const leg = sq + DIAG[i]!;
    if (FORT[sq] && FORT[leg] && s[leg] === opp + 1) return true;
    if (s[leg]) continue;
    const far = leg + DIAG[i]!;
    if (BOARD[far] && ((far ^ sq) & 128) === 0 && s[far] === opp + 2) return true;
    const t = N_FROM[i]!;
    if (s[sq + t[0]!] === opp + 3 || s[sq + t[1]!] === opp + 3) return true;
  }
  for (let i = 0; i < 4; i++) {
    const d = ORTHO[i]!;
    let q = sq + d;
    if (FORT[sq] && FORT[q] && s[q] === opp) return true;
    for (; BOARD[q]; q += d) {
      const pc = s[q]!;
      if (!pc) continue;
      if (pc === opp + 4) return true;
      for (q += d; BOARD[q]; q += d) {
        if (!s[q]) continue;
        if (s[q] === opp + 5) return true;
        break;
      }
      break;
    }
  }
  return false;
}
