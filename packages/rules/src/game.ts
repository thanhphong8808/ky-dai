/** Một ván cờ: lịch sử nước đi và trạng thái kết thúc. */
import { BLACK, Position, RED, START_FEN, type Move, type Side } from './position.ts';
import { judgeCycle, type RepetitionReason } from './repetition.ts';

export type EndReason =
  | 'checkmate'
  | 'stalemate'
  | 'fifty_moves'
  | 'no_attackers'
  | RepetitionReason
  | 'resign'
  | 'timeout'
  | 'agreement';

export interface GameResult {
  /** Bên thắng, hoặc null nếu hòa. */
  winner: Side | null;
  reason: EndReason;
}

export const other = (s: Side): Side => (s === RED ? BLACK : RED);
/** 50 nước mỗi bên không ăn quân. */
export const NO_CAPTURE_LIMIT = 100;

export class Game {
  readonly startFen: string;
  readonly moves: Move[] = [];
  readonly pos: Position;
  /** Khóa thế cờ trước mỗi nước, phần tử cuối là thế hiện tại. */
  private readonly keys: string[];
  private readonly fens: string[];
  result: GameResult | null = null;

  constructor(startFen: string = START_FEN, moves: Move[] = []) {
    this.startFen = startFen;
    this.pos = new Position(startFen);
    this.keys = [this.pos.key()];
    this.fens = [this.pos.fen()];
    this.result = this.evaluate();
    for (const m of moves) if (!this.play(m)) throw new Error('Danh sách nước đi có nước sai luật');
  }

  get side(): Side {
    return this.pos.side;
  }

  /** Thế cờ sau `n` nước đầu tiên. */
  fenAt(n: number): string {
    return this.fens[n]!;
  }

  /** Đi một nước. Trả về false nếu sai luật hoặc ván đã xong. */
  play(mv: Move): boolean {
    if (this.result || !this.pos.isLegal(mv)) return false;
    this.pos.make(mv);
    this.moves.push(mv);
    this.keys.push(this.pos.key());
    this.fens.push(this.pos.fen());
    this.result = this.evaluate();
    return true;
  }

  undo(): boolean {
    if (!this.moves.length) return false;
    this.pos.unmake();
    this.moves.pop();
    this.keys.pop();
    this.fens.pop();
    this.result = null;
    return true;
  }

  /** Thế hiện tại đã xuất hiện bao nhiêu lần trong ván (tính cả lần này). */
  repetitions(): number {
    const k = this.keys[this.keys.length - 1];
    return this.keys.reduce((n, x) => n + (x === k ? 1 : 0), 0);
  }

  /** Nếu lặp thế này thêm một lần nữa thì xử thế nào. Dùng để cảnh báo. */
  repetitionPreview(): ReturnType<typeof judgeCycle> | null {
    const last = this.keys.length - 1;
    const first = this.keys.indexOf(this.keys[last]!);
    if (first === last) return null;
    return judgeCycle(this.fens[first]!, this.moves.slice(first));
  }

  end(result: GameResult): void {
    this.result ??= result;
  }

  private evaluate(): GameResult | null {
    const { pos } = this;
    if (!pos.hasLegalMove()) {
      return { winner: other(pos.side), reason: pos.isChecked() ? 'checkmate' : 'stalemate' };
    }
    const last = this.keys.length - 1;
    const same: number[] = [];
    this.keys.forEach((k, i) => k === this.keys[last] && same.push(i));
    if (same.length >= 3) {
      const from = same[same.length - 3]!;
      const r = judgeCycle(this.fens[from]!, this.moves.slice(from));
      return { winner: r.loser === null ? null : other(r.loser), reason: r.reason };
    }
    if (!pos.hasAttackers()) return { winner: null, reason: 'no_attackers' };
    if (pos.half >= NO_CAPTURE_LIMIT) return { winner: null, reason: 'fifty_moves' };
    return null;
  }
}
