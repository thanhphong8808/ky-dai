/** Một ván đang chơi trên máy: luật, đồng hồ, máy đánh, lưu và khôi phục. */
import { LEVELS, WIN } from '@kydai/engine';
import {
  BLACK, Game, RED, START_FEN, describe, moveToText, other, textToMove, dstOf,
  type GameResult, type Move, type Notation, type Side, Position,
} from '@kydai/rules';
import { Cancelled, ask, cancelAll } from '../engine/client.ts';
import { buzz } from '../device.ts';
import { play as sound } from '../sound.ts';
import { load, remove, save } from '../storage.ts';

export interface TimeControl {
  id: string;
  name: string;
  /** Mili giây cho mỗi bên, 0 là không tính giờ. */
  base: number;
  inc: number;
}
export const TIMES: TimeControl[] = [
  { id: 'none', name: 'Không tính giờ', base: 0, inc: 0 },
  { id: '3+2', name: '3 phút + 2 giây', base: 180_000, inc: 2_000 },
  { id: '10+5', name: '10 phút + 5 giây', base: 600_000, inc: 5_000 },
  { id: '20+10', name: '20 phút + 10 giây', base: 1_200_000, inc: 10_000 },
];

export interface SessionOptions {
  mode: 'bot' | 'local';
  /** Mức máy, 1 đến 6. */
  level: number;
  /** Bên người chơi cầm (chế độ đấu máy). */
  human: Side;
  time: string;
}

interface Saved extends SessionOptions {
  v: 1;
  startFen: string;
  moves: string[];
  clocks: [number, number];
  botScore: number;
}

export interface Snapshot {
  options: SessionOptions;
  startFen: string;
  moves: readonly Move[];
  notations: readonly Notation[];
  side: Side;
  checked: boolean;
  result: GameResult | null;
  thinking: boolean;
  hinting: boolean;
  hint: Move | null;
  hintText: string | null;
  notice: string | null;
  clocks: [number, number];
  /** Bên đang bị trừ giờ, null nếu đồng hồ dừng. */
  running: Side | null;
  canUndo: boolean;
}

const KEY = 'session';
const SIDE_NAME = ['Đỏ', 'Đen'] as const;

/** Đọc ván đang dở. Dữ liệu hỏng hoặc của phiên bản khác thì bỏ, không để app sập. */
function readSaved(): Saved | null {
  const s = load<Saved | null>(KEY, null);
  if (!s) return null;
  try {
    const ok =
      s.v === 1 && (s.mode === 'bot' || s.mode === 'local') && !!LEVELS[s.level - 1] && (s.human === RED || s.human === BLACK) &&
      TIMES.some((t) => t.id === s.time) && s.clocks.length === 2 && s.clocks.every(Number.isFinite) &&
      new Game(s.startFen, s.moves.map(textToMove)).result === null;
    if (ok) return s;
  } catch {
    /* rơi xuống dưới để xóa */
  }
  remove(KEY);
  return null;
}

export class Session {
  readonly options: SessionOptions;
  private game: Game;
  private notations: Notation[] = [];
  private clocks: [number, number];
  private readonly time: TimeControl;
  private since = 0;
  private ticker: ReturnType<typeof setInterval> | undefined;
  private lastTick = -1;
  private botScore = 0;
  private lastDrawAsk = -99;
  private token = 0;
  private thinking = false;
  private hinting = false;
  private hint: Move | null = null;
  private notice: string | null = null;
  private noticeTimer: ReturnType<typeof setTimeout> | undefined;
  private paused = false;
  private closed = false;
  private readonly listeners = new Set<() => void>();
  private snap: Snapshot;

  constructor(options: SessionOptions, saved?: Saved) {
    this.options = options;
    this.time = TIMES.find((t) => t.id === options.time) ?? TIMES[0]!;
    this.game = new Game(saved?.startFen ?? START_FEN);
    this.clocks = saved ? [...saved.clocks] : [this.time.base, this.time.base];
    this.botScore = saved?.botScore ?? 0;
    for (const t of saved?.moves ?? []) {
      const mv = textToMove(t);
      this.notations.push(describe(this.game.pos, mv));
      this.game.play(mv);
    }
    this.snap = this.capture();
    this.persist();
  }

  static saved(): SessionOptions & { count: number } | null {
    const s = readSaved();
    return s?.moves.length ? { ...s, count: s.moves.length } : null;
  }
  static resume(): Session | null {
    const s = readSaved();
    return s && new Session({ mode: s.mode, level: s.level, human: s.human, time: s.time }, s);
  }

  // ---- Theo dõi ----
  subscribe = (f: () => void): (() => void) => {
    this.listeners.add(f);
    return () => this.listeners.delete(f);
  };
  get = (): Snapshot => this.snap;

  private emit(): void {
    this.snap = this.capture();
    this.listeners.forEach((f) => f());
  }

  private capture(): Snapshot {
    const { game } = this;
    return {
      options: this.options,
      startFen: game.startFen,
      moves: [...game.moves],
      notations: [...this.notations],
      side: game.side,
      checked: game.pos.isChecked(),
      result: game.result,
      thinking: this.thinking,
      hinting: this.hinting,
      hint: this.hint,
      hintText: this.hint === null ? null : describe(game.pos, this.hint).full,
      notice: this.notice,
      clocks: [this.left(RED), this.left(BLACK)],
      running: this.running(),
      canUndo: this.undoCount() > 0,
    };
  }

  // ---- Vòng đời ----
  start(): void {
    this.closed = false;
    this.resumeClock();
    this.ticker ??= setInterval(() => this.tick(), 100);
    this.next();
    this.emit();
  }
  /** Rời màn hình: dừng đồng hồ và máy, ván vẫn được giữ để vào lại. */
  stop(): void {
    this.closed = true;
    this.pauseClock();
    clearInterval(this.ticker);
    this.ticker = undefined;
    clearTimeout(this.noticeTimer);
    this.token++;
    this.thinking = this.hinting = false;
    cancelAll();
    this.persist();
  }
  /** App chuyển nền rồi quay lại. */
  visible(on: boolean): void {
    if (this.closed) return;
    if (on) this.resumeClock();
    else {
      this.pauseClock();
      this.persist();
    }
    this.emit();
  }

  private persist(): void {
    if (this.game.result) {
      remove(KEY);
      return;
    }
    const s: Saved = {
      v: 1,
      ...this.options,
      startFen: this.game.startFen,
      moves: this.game.moves.map(moveToText),
      clocks: [this.left(RED), this.left(BLACK)],
      botScore: this.botScore,
    };
    save(KEY, s);
  }

  // ---- Đồng hồ ----
  private running(): Side | null {
    // Đồng hồ bắt đầu chạy sau nước đầu tiên của Đỏ
    if (!this.time.base || this.game.result || this.paused || this.closed || !this.game.moves.length) return null;
    return this.game.side;
  }
  private left(side: Side): number {
    const used = this.since && this.running() === side ? performance.now() - this.since : 0;
    return Math.max(0, this.clocks[side] - used);
  }
  private settle(): void {
    const r = this.running();
    if (r !== null && this.since) this.clocks[r] = this.left(r);
    this.since = performance.now();
  }
  private pauseClock(): void {
    this.settle();
    this.paused = true;
  }
  private resumeClock(): void {
    this.paused = false;
    this.since = performance.now();
  }
  private tick(): void {
    const r = this.running();
    if (r === null) return;
    const ms = this.left(r);
    if (ms <= 0) {
      this.settle();
      this.game.end({ winner: other(r), reason: 'timeout' });
      this.finish();
      return;
    }
    const sec = Math.ceil(ms / 1000);
    if (sec !== this.lastTick) {
      this.lastTick = sec;
      if (sec <= 10 && (this.options.mode === 'local' || r === this.options.human)) sound('tick');
      this.emit();
    } else if (ms < 30_000) {
      this.emit();
    }
  }

  // ---- Đi quân ----
  isHumanTurn(): boolean {
    return !this.game.result && (this.options.mode === 'local' || this.game.side === this.options.human);
  }

  /** Người chơi đi. Trả về false nếu nước đi sai luật. */
  humanMove(mv: Move): boolean {
    if (!this.isHumanTurn() || !this.game.pos.isLegal(mv)) return false;
    this.token++;
    if (this.hinting) cancelAll();
    this.hinting = false;
    this.commit(mv);
    return true;
  }

  private commit(mv: Move): void {
    const mover = this.game.side;
    const text = describe(this.game.pos, mv);
    const capture = this.game.pos.squares[dstOf(mv)] !== 0;
    this.settle();
    if (!this.game.play(mv)) return;
    this.notations.push(text);
    this.hint = null;
    if (this.time.base && this.game.moves.length > 1) this.clocks[mover] += this.time.inc;
    this.since = performance.now();
    if (this.game.result) {
      this.finish();
      return;
    }
    sound(this.game.pos.isChecked() ? 'check' : capture ? 'capture' : 'move');
    buzz(capture ? 'capture' : 'move');
    this.warnRepeat();
    this.persist();
    this.next();
    this.emit();
  }

  private warnRepeat(): void {
    if (this.game.repetitions() < 2) {
      this.notice = null;
      return;
    }
    const r = this.game.repetitionPreview();
    if (!r) return;
    const what =
      r.loser === null
        ? 'ván cờ sẽ hòa'
        : `${SIDE_NAME[r.loser]} sẽ thua vì ${r.reason === 'perpetual_check' ? 'chiếu mãi' : 'đuổi bắt mãi'}`;
    this.say(`Thế cờ lặp lần 2. Lặp thêm lần nữa thì ${what}.`, 7000);
  }

  private say(text: string, ms = 3500): void {
    this.notice = text;
    clearTimeout(this.noticeTimer);
    this.noticeTimer = setTimeout(() => {
      this.notice = null;
      this.emit();
    }, ms);
  }

  /** Đến lượt máy thì cho máy nghĩ. */
  private next(): void {
    const { game, options } = this;
    if (options.mode !== 'bot' || game.result || game.side === options.human || this.thinking || this.closed) return;
    const token = ++this.token;
    this.thinking = true;
    const began = performance.now();
    ask({ kind: 'play', level: options.level, startFen: game.startFen, moves: [...game.moves] }).then(
      (c) => {
        // Đi quá nhanh thì khó theo dõi, nên chờ cho đủ một nhịp
        const wait = Math.max(0, 550 - (performance.now() - began));
        setTimeout(() => {
          if (token !== this.token) return;
          this.thinking = false;
          if (!c.fromBook) this.botScore = c.score;
          this.commit(c.move);
        }, wait);
      },
      (e: unknown) => {
        if (e instanceof Cancelled || token !== this.token) return;
        this.thinking = false;
        this.say('Máy gặp trục trặc. Bấm Đi lại để thử tiếp.', 8000);
        this.emit();
      },
    );
  }

  private finish(): void {
    const { result } = this.game;
    this.token++;
    this.thinking = this.hinting = false;
    this.hint = null;
    this.notice = null;
    cancelAll();
    this.persist();
    const mine = this.options.mode === 'local' || result?.winner === this.options.human;
    sound(result?.winner === null ? 'draw' : mine ? 'win' : 'lose');
    buzz('end');
    this.emit();
  }

  // ---- Các nút trong ván ----
  private undoCount(): number {
    const { game, options } = this;
    const n = game.moves.length;
    if (options.mode === 'local') return Math.min(n, 1);
    // Lùi về lượt gần nhất của người chơi
    const back = game.side === options.human && !this.thinking ? 2 : 1;
    const first = options.human === RED ? 0 : 1; // cầm Đen thì không lùi nước mở đầu của máy
    return n - back >= first ? back : 0;
  }

  undo(): void {
    const n = this.undoCount();
    if (!n) return;
    this.token++;
    this.thinking = this.hinting = false;
    cancelAll();
    this.settle();
    for (let i = 0; i < n; i++) {
      this.game.undo();
      this.notations.pop();
    }
    // Hết giờ rồi mà đi lại thì cho thêm một phút để chơi tiếp
    if (this.time.base) this.clocks = this.clocks.map((c) => Math.max(c, 60_000)) as [number, number];
    this.since = performance.now();
    this.hint = null;
    this.notice = null;
    sound('move');
    this.persist();
    this.next();
    this.emit();
  }

  askHint(): void {
    if (!this.isHumanTurn() || this.hinting) return;
    const token = ++this.token;
    this.hinting = true;
    this.hint = null;
    this.emit();
    ask({ kind: 'hint', level: 6, startFen: this.game.startFen, moves: [...this.game.moves] }).then(
      (c) => {
        if (token !== this.token) return;
        this.hinting = false;
        this.hint = c.move;
        this.emit();
      },
      () => {
        if (token !== this.token) return;
        this.hinting = false;
        this.emit();
      },
    );
  }

  resign(): void {
    if (this.game.result) return;
    const loser = this.options.mode === 'bot' ? this.options.human : this.game.side;
    this.settle();
    this.game.end({ winner: other(loser), reason: 'resign' });
    this.finish();
  }

  /** Đấu máy: máy cân nhắc. Hai người: người gọi đã xác nhận cả hai đồng ý. */
  offerDraw(): void {
    const { game } = this;
    if (game.result) return;
    if (this.options.mode === 'bot') {
      const n = game.moves.length;
      if (n - this.lastDrawAsk < 10) {
        this.say('Máy vừa từ chối. Hãy đánh thêm vài nước rồi hỏi lại.');
        this.emit();
        return;
      }
      this.lastDrawAsk = n;
      const winning = Math.abs(this.botScore) > WIN || this.botScore > 25;
      if (n < 40 || winning) {
        this.say(n < 40 ? 'Máy chưa muốn hòa, ván mới bắt đầu.' : 'Máy từ chối hòa.');
        this.emit();
        return;
      }
    }
    this.settle();
    game.end({ winner: null, reason: 'agreement' });
    this.finish();
  }

  levelName(): string {
    return LEVELS[this.options.level - 1]!.name;
  }
}

/** Câu giải thích kết quả, dùng chung cho mọi màn hình. */
export function explain(r: GameResult): string {
  const lose = r.winner === null ? '' : SIDE_NAME[other(r.winner)];
  switch (r.reason) {
    case 'checkmate':
      return `${lose} bị chiếu hết.`;
    case 'stalemate':
      return `${lose} hết nước đi nên bị xử thua.`;
    case 'perpetual_check':
      return `${lose} thua vì chiếu mãi 3 lần không đổi nước.`;
    case 'perpetual_chase':
      return `${lose} thua vì đuổi bắt mãi một quân 3 lần không đổi nước.`;
    case 'repetition_draw':
      return 'Thế cờ lặp lại 3 lần mà không bên nào phạm luật.';
    case 'fifty_moves':
      return 'Mỗi bên đã đi 50 nước liên tiếp không ăn quân.';
    case 'no_attackers':
      return 'Hai bên không còn quân nào đủ sức chiếu hết.';
    case 'timeout':
      return `${lose} hết giờ.`;
    case 'resign':
      return `${lose} xin thua.`;
    case 'agreement':
      return 'Hai bên đồng ý hòa.';
  }
}

/** Quân đã bị ăn của mỗi bên ở thế `fen`, tính từ thế đầu. */
export function captured(startFen: string, fen: string): [number[], number[]] {
  const count = (f: string): number[] => {
    const c = new Array<number>(24).fill(0);
    for (const pc of new Position(f).squares) if (pc) c[pc]!++;
    return c;
  };
  const a = count(startFen);
  const b = count(fen);
  const out: [number[], number[]] = [[], []];
  // Xe, Pháo, Mã trước, rồi Tượng, Sĩ, Tốt
  for (const side of [RED, BLACK] as const)
    for (const t of [4, 5, 3, 2, 1, 6]) {
      const pc = (side === RED ? 8 : 16) + t;
      for (let i = a[pc]! - b[pc]!; i > 0; i--) out[side].push(pc);
    }
  return out;
}
