/**
 * Bàn cờ và sinh nước đi.
 *
 * Bàn 9 x 10 nằm trong mảng 16 x 16 để kiểm tra biên bằng một lần tra bảng.
 * Ô = (hàng + 3) * 16 + (cột + 3), hàng 0 ở trên cùng (phía Đen), cột 0 là cột a.
 * Quân = 8 + loại (Đỏ) hoặc 16 + loại (Đen), 0 là ô trống.
 */

export type Side = 0 | 1;
export const RED: Side = 0;
export const BLACK: Side = 1;

export const KING = 0;
export const ADVISOR = 1;
export const BISHOP = 2;
export const KNIGHT = 3;
export const ROOK = 4;
export const CANNON = 5;
export const PAWN = 6;
export type PieceType = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** Nước đi gói trong một số: ô đi ở 8 bit thấp, ô đến ở 8 bit cao. */
export type Move = number;

export const START_FEN = 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR w - - 0 1';

const FEN_CHARS = 'KABNRCP';

export const sqOf = (row: number, col: number): number => ((row + 3) << 4) + col + 3;
export const rowOf = (sq: number): number => (sq >> 4) - 3;
export const colOf = (sq: number): number => (sq & 15) - 3;
export const moveOf = (src: number, dst: number): Move => src | (dst << 8);
export const srcOf = (mv: Move): number => mv & 255;
export const dstOf = (mv: Move): number => mv >> 8;
export const typeOf = (pc: number): PieceType => (pc & 7) as PieceType;
export const sideOf = (pc: number): Side => (pc & 16 ? BLACK : RED);
export const pieceOf = (side: Side, type: number): number => (side === RED ? 8 : 16) + type;

const IN_BOARD = new Uint8Array(256);
const IN_FORT = new Uint8Array(256);
/** 90 ô thật của bàn, theo thứ tự từ trên xuống, trái sang phải. */
export const SQUARES: number[] = [];
for (let r = 0; r < 10; r++) {
  for (let c = 0; c < 9; c++) {
    const sq = sqOf(r, c);
    IN_BOARD[sq] = 1;
    if (c >= 3 && c <= 5 && (r <= 2 || r >= 7)) IN_FORT[sq] = 1;
    SQUARES.push(sq);
  }
}
export const inBoard = (sq: number): boolean => IN_BOARD[sq & 255] === 1;

const ORTHO = [-16, -1, 1, 16];
const DIAG = [-17, -15, 15, 17];
/** Với mỗi hướng cản chân, hai ô Mã nhảy tới được. */
const KNIGHT_TO = [
  [-33, -31],
  [-18, 14],
  [-14, 18],
  [31, 33],
];
/** Với mỗi hướng chéo cạnh Tướng, hai ô có Mã đang chiếu (chân Mã là ô chéo đó). */
const KNIGHT_CHECK = [
  [-33, -18],
  [-31, -14],
  [14, 31],
  [18, 33],
];

/** Ô có ở phần đất bên kia sông đối với `side` không. */
export const crossedRiver = (sq: number, side: Side): boolean =>
  side === RED ? sq < 128 : sq >= 128;

// ---- Zobrist: hai số 32 bit, hạt giống cố định để kết quả lặp lại được ----
const ZLO = new Int32Array(24 * 256);
const ZHI = new Int32Array(24 * 256);
let seed = 0x9e3779b9 | 0;
function rnd32(): number {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return (t ^ (t >>> 14)) | 0;
}
for (let pc = 8; pc < 23; pc++) {
  if ((pc & 7) === 7) continue;
  for (const sq of SQUARES) {
    ZLO[(pc << 8) | sq] = rnd32();
    ZHI[(pc << 8) | sq] = rnd32();
  }
}
const Z_SIDE_LO = rnd32();
const Z_SIDE_HI = rnd32();

/** Bảng điểm vị trí rỗng, dùng khi chỉ cần luật. Máy đánh truyền bảng riêng. */
const NO_PST = new Int16Array(24 * 256);

const MAX_PLY = 4096;

export class Position {
  readonly squares = new Uint8Array(256);
  side: Side = RED;
  /** Số lượt liên tiếp không ăn quân. */
  half = 0;
  full = 1;
  keyLo = 0;
  keyHi = 0;
  /** Ô của Tướng Đỏ và Tướng Đen. */
  readonly kings = new Int32Array(2);
  /** Tổng điểm vị trí mỗi bên, cập nhật dần theo từng nước. */
  readonly score = new Int32Array(2);
  /** Số nước đã đi kể từ lúc nạp thế cờ (để lùi lại). */
  ply = 0;
  readonly stMove = new Int32Array(MAX_PLY);
  readonly stCap = new Uint8Array(MAX_PLY);
  readonly stHalf = new Int32Array(MAX_PLY);
  readonly stLo = new Int32Array(MAX_PLY);
  readonly stHi = new Int32Array(MAX_PLY);
  private readonly pst: Int16Array;

  constructor(fen: string = START_FEN, pst: Int16Array = NO_PST) {
    this.pst = pst;
    this.load(fen);
  }

  load(fen: string): void {
    const parts = fen.trim().split(/\s+/);
    const rows = (parts[0] ?? '').split('/');
    if (rows.length !== 10) throw new Error(`FEN sai số hàng: ${fen}`);
    this.squares.fill(0);
    this.keyLo = this.keyHi = 0;
    this.score[0] = this.score[1] = 0;
    this.kings[0] = this.kings[1] = 0;
    this.ply = 0;
    rows.forEach((row, r) => {
      let c = 0;
      for (const ch of row) {
        if (ch >= '1' && ch <= '9') {
          c += Number(ch);
          continue;
        }
        const type = FEN_CHARS.indexOf(ch.toUpperCase());
        if (type < 0 || c > 8) throw new Error(`FEN có ký tự lạ "${ch}": ${fen}`);
        const side: Side = ch === ch.toUpperCase() ? RED : BLACK;
        this.put(sqOf(r, c), pieceOf(side, type));
        c++;
      }
      if (c !== 9) throw new Error(`FEN sai số cột ở hàng ${10 - r}: ${fen}`);
    });
    if (!this.kings[0] || !this.kings[1]) throw new Error(`FEN thiếu Tướng: ${fen}`);
    this.side = parts[1] === 'b' ? BLACK : RED;
    if (this.side === BLACK) {
      this.keyLo ^= Z_SIDE_LO;
      this.keyHi ^= Z_SIDE_HI;
    }
    this.half = Number(parts[4] ?? 0) || 0;
    this.full = Number(parts[5] ?? 1) || 1;
  }

  private put(sq: number, pc: number): void {
    this.squares[sq] = pc;
    const i = (pc << 8) | sq;
    this.keyLo ^= ZLO[i]!;
    this.keyHi ^= ZHI[i]!;
    this.score[pc >> 4] = this.score[pc >> 4]! + this.pst[i]!;
    if ((pc & 7) === KING) this.kings[pc >> 4] = sq;
  }

  fen(): string {
    const rows: string[] = [];
    for (let r = 0; r < 10; r++) {
      let s = '';
      let gap = 0;
      for (let c = 0; c < 9; c++) {
        const pc = this.squares[sqOf(r, c)]!;
        if (!pc) {
          gap++;
          continue;
        }
        if (gap) s += gap;
        gap = 0;
        const ch = FEN_CHARS[pc & 7]!;
        s += pc & 16 ? ch.toLowerCase() : ch;
      }
      rows.push(gap ? s + gap : s);
    }
    return `${rows.join('/')} ${this.side === RED ? 'w' : 'b'} - - ${this.half} ${this.full}`;
  }

  clone(): Position {
    const p = new Position(this.fen(), this.pst);
    return p;
  }

  /** Đi một nước, không kiểm tra hợp lệ. */
  make(mv: Move): void {
    const s = this.squares;
    const src = mv & 255;
    const dst = mv >> 8;
    const pc = s[src]!;
    const cap = s[dst]!;
    const p = this.ply++;
    this.stMove[p] = mv;
    this.stCap[p] = cap;
    this.stHalf[p] = this.half;
    this.stLo[p] = this.keyLo;
    this.stHi[p] = this.keyHi;
    const a = (pc << 8) | src;
    const b = (pc << 8) | dst;
    let lo = this.keyLo ^ ZLO[a]! ^ ZLO[b]! ^ Z_SIDE_LO;
    let hi = this.keyHi ^ ZHI[a]! ^ ZHI[b]! ^ Z_SIDE_HI;
    const sd = pc >> 4;
    this.score[sd] = this.score[sd]! + this.pst[b]! - this.pst[a]!;
    if (cap) {
      const k = (cap << 8) | dst;
      lo ^= ZLO[k]!;
      hi ^= ZHI[k]!;
      this.score[cap >> 4] = this.score[cap >> 4]! - this.pst[k]!;
      this.half = 0;
    } else {
      this.half++;
    }
    this.keyLo = lo;
    this.keyHi = hi;
    s[dst] = pc;
    s[src] = 0;
    if ((pc & 7) === KING) this.kings[sd] = dst;
    if (this.side === BLACK) this.full++;
    this.side = (this.side ^ 1) as Side;
  }

  unmake(): void {
    const p = --this.ply;
    const mv = this.stMove[p]!;
    const src = mv & 255;
    const dst = mv >> 8;
    const s = this.squares;
    const pc = s[dst]!;
    const cap = this.stCap[p]!;
    const a = (pc << 8) | src;
    const b = (pc << 8) | dst;
    const sd = pc >> 4;
    this.score[sd] = this.score[sd]! + this.pst[a]! - this.pst[b]!;
    if (cap) this.score[cap >> 4] = this.score[cap >> 4]! + this.pst[(cap << 8) | dst]!;
    s[src] = pc;
    s[dst] = cap;
    if ((pc & 7) === KING) this.kings[sd] = src;
    this.half = this.stHalf[p]!;
    this.keyLo = this.stLo[p]!;
    this.keyHi = this.stHi[p]!;
    this.side = (this.side ^ 1) as Side;
    if (this.side === BLACK) this.full--;
  }

  /** Bỏ lượt (chỉ dùng cho máy tính toán và xét dọa bắt). */
  makeNull(): void {
    const p = this.ply++;
    this.stMove[p] = 0;
    this.stCap[p] = 0;
    this.stHalf[p] = this.half;
    this.stLo[p] = this.keyLo;
    this.stHi[p] = this.keyHi;
    this.keyLo ^= Z_SIDE_LO;
    this.keyHi ^= Z_SIDE_HI;
    this.half++;
    this.side = (this.side ^ 1) as Side;
  }

  unmakeNull(): void {
    const p = --this.ply;
    this.half = this.stHalf[p]!;
    this.keyLo = this.stLo[p]!;
    this.keyHi = this.stHi[p]!;
    this.side = (this.side ^ 1) as Side;
  }

  /** Tướng của `side` có đang bị chiếu không (kể cả lộ mặt Tướng). */
  isChecked(side: Side = this.side): boolean {
    const s = this.squares;
    const k = this.kings[side]!;
    const opp = side === RED ? 16 : 8;
    // Tốt: ô ngay trước mặt và hai ô bên cạnh
    const pawn = opp + PAWN;
    if (s[side === RED ? k - 16 : k + 16] === pawn || s[k - 1] === pawn || s[k + 1] === pawn) return true;
    // Mã
    const knight = opp + KNIGHT;
    for (let i = 0; i < 4; i++) {
      if (s[k + DIAG[i]!] !== 0) continue;
      const t = KNIGHT_CHECK[i]!;
      if (s[k + t[0]!] === knight || s[k + t[1]!] === knight) return true;
    }
    // Xe, Pháo, lộ mặt Tướng
    const rook = opp + ROOK;
    const cannon = opp + CANNON;
    const king = opp + KING;
    for (let i = 0; i < 4; i++) {
      const d = ORTHO[i]!;
      let sq = k + d;
      while (IN_BOARD[sq]) {
        const pc = s[sq]!;
        sq += d;
        if (!pc) continue;
        if (pc === rook || pc === king) return true;
        while (IN_BOARD[sq]) {
          const q = s[sq]!;
          sq += d;
          if (!q) continue;
          if (q === cannon) return true;
          break;
        }
        break;
      }
    }
    return false;
  }

  /**
   * Sinh các nước đi đúng cách đi quân, chưa xét Tướng mình có bị chiếu không.
   * Ghi vào `out` từ vị trí `at`, trả về vị trí kết thúc.
   */
  gen(out: Int32Array, at: number, capturesOnly = false): number {
    const s = this.squares;
    const side = this.side;
    const own = side === RED ? 8 : 16;
    const opp = 24 - own;
    let n = at;
    for (let r = 3; r < 13; r++) {
      for (let src = (r << 4) + 3, end = src + 9; src < end; src++) {
        const pc = s[src]!;
        if (!(pc & own)) continue;
        switch (pc & 7) {
          case KING:
            for (let i = 0; i < 4; i++) {
              const dst = src + ORTHO[i]!;
              if (!IN_FORT[dst]) continue;
              const q = s[dst]!;
              if (capturesOnly ? q & opp : !(q & own)) out[n++] = src | (dst << 8);
            }
            break;
          case ADVISOR:
            for (let i = 0; i < 4; i++) {
              const dst = src + DIAG[i]!;
              if (!IN_FORT[dst]) continue;
              const q = s[dst]!;
              if (capturesOnly ? q & opp : !(q & own)) out[n++] = src | (dst << 8);
            }
            break;
          case BISHOP:
            for (let i = 0; i < 4; i++) {
              const eye = src + DIAG[i]!;
              const dst = eye + DIAG[i]!;
              if (!IN_BOARD[dst] || ((src ^ dst) & 0x80) !== 0 || s[eye]) continue;
              const q = s[dst]!;
              if (capturesOnly ? q & opp : !(q & own)) out[n++] = src | (dst << 8);
            }
            break;
          case KNIGHT:
            for (let i = 0; i < 4; i++) {
              if (s[src + ORTHO[i]!]) continue;
              const t = KNIGHT_TO[i]!;
              for (let j = 0; j < 2; j++) {
                const dst = src + t[j]!;
                if (!IN_BOARD[dst]) continue;
                const q = s[dst]!;
                if (capturesOnly ? q & opp : !(q & own)) out[n++] = src | (dst << 8);
              }
            }
            break;
          case ROOK:
            for (let i = 0; i < 4; i++) {
              const d = ORTHO[i]!;
              for (let dst = src + d; IN_BOARD[dst]; dst += d) {
                const q = s[dst]!;
                if (!q) {
                  if (!capturesOnly) out[n++] = src | (dst << 8);
                  continue;
                }
                if (q & opp) out[n++] = src | (dst << 8);
                break;
              }
            }
            break;
          case CANNON:
            for (let i = 0; i < 4; i++) {
              const d = ORTHO[i]!;
              let dst = src + d;
              for (; IN_BOARD[dst] && !s[dst]; dst += d) if (!capturesOnly) out[n++] = src | (dst << 8);
              for (dst += d; IN_BOARD[dst]; dst += d) {
                const q = s[dst]!;
                if (!q) continue;
                if (q & opp) out[n++] = src | (dst << 8);
                break;
              }
            }
            break;
          default: {
            const fwd = src + (side === RED ? -16 : 16);
            if (IN_BOARD[fwd]) {
              const q = s[fwd]!;
              if (capturesOnly ? q & opp : !(q & own)) out[n++] = src | (fwd << 8);
            }
            if (side === RED ? src < 128 : src >= 128) {
              for (let d = -1; d <= 1; d += 2) {
                const dst = src + d;
                if (!IN_BOARD[dst]) continue;
                const q = s[dst]!;
                if (capturesOnly ? q & opp : !(q & own)) out[n++] = src | (dst << 8);
              }
            }
          }
        }
      }
    }
    return n;
  }

  /** Mọi nước hợp lệ của bên đến lượt. */
  legalMoves(): Move[] {
    const n = this.gen(BUF, 0);
    const pseudo = Array.from(BUF.subarray(0, n));
    const me = this.side;
    return pseudo.filter((mv) => {
      this.make(mv);
      const ok = !this.isChecked(me);
      this.unmake();
      return ok;
    });
  }

  isLegal(mv: Move): boolean {
    return this.legalMoves().includes(mv);
  }

  hasLegalMove(): boolean {
    const n = this.gen(BUF, 0);
    const pseudo = BUF.slice(0, n);
    const me = this.side;
    for (const mv of pseudo) {
      this.make(mv);
      const ok = !this.isChecked(me);
      this.unmake();
      if (ok) return true;
    }
    return false;
  }

  /** Hai bên có còn quân nào đủ sức chiếu hết (Xe, Pháo, Mã, Tốt) không. */
  hasAttackers(): boolean {
    return SQUARES.some((sq) => this.squares[sq]! !== 0 && (this.squares[sq]! & 7) >= KNIGHT);
  }

  /** Khóa nhận dạng thế cờ + bên đến lượt. */
  key(): string {
    return `${this.keyLo >>> 0}:${this.keyHi >>> 0}`;
  }
}

const BUF = new Int32Array(256);

export function sqToText(sq: number): string {
  return 'abcdefghi'[colOf(sq)]! + (10 - rowOf(sq));
}
export function textToSq(t: string): number {
  const c = 'abcdefghi'.indexOf(t[0] ?? '');
  const r = 10 - Number(t.slice(1));
  if (c < 0 || !(r >= 0 && r < 10)) throw new Error(`Tọa độ sai: ${t}`);
  return sqOf(r, c);
}
export const moveToText = (mv: Move): string => sqToText(srcOf(mv)) + sqToText(dstOf(mv));
export function textToMove(t: string): Move {
  const m = /^([a-i](?:10|[1-9]))([a-i](?:10|[1-9]))$/.exec(t);
  if (!m) throw new Error(`Nước đi sai định dạng: ${t}`);
  return moveOf(textToSq(m[1]!), textToSq(m[2]!));
}

export function perft(pos: Position, depth: number, buf = new Int32Array(256 * (depth + 1)), at = 0): number {
  if (depth === 0) return 1;
  const end = pos.gen(buf, at);
  const me = pos.side;
  let n = 0;
  for (let i = at; i < end; i++) {
    pos.make(buf[i]!);
    if (!pos.isChecked(me)) n += depth === 1 ? 1 : perft(pos, depth - 1, buf, end);
    pos.unmake();
  }
  return n;
}
