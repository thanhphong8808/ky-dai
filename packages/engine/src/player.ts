/** Máy đánh theo mức: chọn nước từ kết quả tìm kiếm. */
import { Game, other, type Move } from '@kydai/rules';
import { bookMove } from './book.ts';
import { Searcher, WIN, type Limits, type SearchResult } from './search.ts';

export interface Level {
  id: number;
  name: string;
  hint: string;
  limits: Limits;
  /** Được chọn nước kém nước tốt nhất tối đa bấy nhiêu điểm (một Tốt khoảng 60, Mã 430). */
  margin: number;
  /** Tỉ lệ lơ đễnh: lượt đó khoảng cho phép rộng gấp đôi. */
  slip: number;
  book: boolean;
}

export const LEVELS: Level[] = [
  { id: 1, name: 'Tập chơi', hint: 'Mới biết cách đi quân', limits: { depth: 1, all: true }, margin: 260, slip: 0.3, book: false },
  { id: 2, name: 'Dễ', hint: 'Hay bỏ sót nước', limits: { depth: 2, all: true }, margin: 230, slip: 0.3, book: false },
  { id: 3, name: 'Vừa', hint: 'Biết phối hợp quân', limits: { depth: 2, all: true }, margin: 85, slip: 0.1, book: true },
  { id: 4, name: 'Khá', hint: 'Tính trước vài nước', limits: { depth: 3, all: true }, margin: 45, slip: 0, book: true },
  { id: 5, name: 'Giỏi', hint: 'Ít khi mắc lỗi', limits: { depth: 5, nodes: 40_000, ms: 2500 }, margin: 0, slip: 0, book: true },
  { id: 6, name: 'Cao thủ', hint: 'Nghĩ tối đa 4 giây', limits: { ms: 4000 }, margin: 0, slip: 0, book: true },
];

export interface Choice {
  move: Move;
  /** Điểm theo góc nhìn bên vừa chọn nước. */
  score: number;
  depth: number;
  nodes: number;
  pv: Move[];
  fromBook: boolean;
}

/**
 * Những nước làm lặp thế và dẫn tới thua theo luật lặp nước
 * (kể cả đuổi bắt mãi, là thứ cây tìm kiếm không xét).
 */
export function losingRepeats(game: Game): Move[] {
  const me = game.side;
  const out: Move[] = [];
  if (game.pos.half < 3) return out;
  for (const mv of game.pos.legalMoves()) {
    if (!game.play(mv)) continue;
    const over = game.result;
    const preview = over ? null : game.repetitionPreview();
    if (preview?.loser === me || (over && over.winner === other(me) && over.reason.startsWith('perpetual'))) out.push(mv);
    game.undo();
  }
  return out;
}

export class Player {
  readonly searcher = new Searcher();
  private readonly random: () => number;

  constructor(random: () => number = Math.random) {
    this.random = random;
  }

  newGame(): void {
    this.searcher.clear();
  }

  think(startFen: string, moves: Move[], limits: Limits): SearchResult {
    const exclude = losingRepeats(new Game(startFen, moves));
    this.searcher.setup(startFen, moves);
    return this.searcher.search({ ...limits, exclude });
  }

  choose(startFen: string, moves: Move[], level: Level): Choice {
    this.searcher.setup(startFen, moves);
    if (level.book) {
      const mv = bookMove(this.searcher.pos, this.random);
      if (mv !== null) return { move: mv, score: 0, depth: 0, nodes: 0, pv: [mv], fromBook: true };
    }
    const r = this.think(startFen, moves, level.limits);
    let { move, score } = r;
    if (level.margin > 0 && r.root.length > 1 && Math.abs(score) < WIN) {
      const margin = level.margin * (this.random() < level.slip ? 2 : 1);
      // Nước càng kém càng ít được chọn
      const pool = r.root.filter((m) => m.score >= score - margin && m.score > -WIN);
      const weights = pool.map((m) => Math.exp((m.score - score) / (margin * 0.6)));
      let x = this.random() * weights.reduce((a, b) => a + b, 0);
      for (let i = 0; i < pool.length; i++) {
        x -= weights[i]!;
        if (x <= 0) {
          ({ move, score } = pool[i]!);
          break;
        }
      }
    }
    return { move, score, depth: r.depth, nodes: r.nodes, pv: move === r.move ? r.pv : [move], fromBook: false };
  }
}
