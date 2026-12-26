/** Sách khai cuộc nhỏ, tự soạn từ các hướng phổ biến. Mỗi dòng cũng dùng được khi lật gương trái phải. */
import { Position, START_FEN, textToMove, moveToText, type Move } from '@kydai/rules';

const LINES: string[] = [
  // Pháo đầu đối Bình phong mã
  'h3e3 h10g8 h1g3 i10h10 i1h1 b10c8 g4g5 c7c6 b1a3 b8a8 a1b1 a10b10',
  'h3e3 h10g8 h1g3 i10h10 i1h1 b10c8 h1h7 c7c6 b1c3 c10e8 c4c5 b8b7 h7g7',
  'h3e3 h10g8 h1g3 i10h10 i1h1 b10c8 h1h7 c7c6 b1c3 b8a8 h7g7 a8a9',
  'h3e3 b10c8 h1g3 h10g8 i1h1 i10h10 c4c5 g7g6 b1c3 h8h4 e4e5',
  'h3e3 h10g8 h1g3 b10c8 i1h1 i10h10 b1c3 g7g6 h1h7 c10e8 a4a5',
  // Thuận pháo
  'h3e3 h8e8 h1g3 h10g8 i1h1 i10i9 h1h7 i9d9 b1c3 b10c8',
  'h3e3 h8e8 h1g3 h10g8 i1i2 i10h10 i2d2 h10h4 b1c3 b10c8',
  // Nghịch pháo
  'h3e3 b8e8 h1g3 b10c8 i1h1 a10b10 b1a3 h10g8 c4c5',
  // Phản cung mã
  'h3e3 b10c8 h1g3 h8f8 i1h1 h10g8 g4g5 c7c6 b1c3 c10e8',
  // Phi tượng
  'g1e3 h8e8 h1g3 h10g8 i1h1 i10h10 b1c3 b10c8',
  'g1e3 g7g6 h1i3 h10g8 h3g3 g10e8 i1h1 i10h10',
  'g1e3 b8d8 b1c3 b10c8 a1b1 a10b10 c4c5 h10g8',
  // Tiên nhân chỉ lộ
  'c4c5 g7g6 h1g3 h10g8 b1c3 g10e8 h3h7 b10c8',
  'c4c5 b8c8 h3e3 c10e8 h1g3 h10g8 i1h1 i10h10',
  'c4c5 g10e8 b1c3 h10i8 h1g3 g7g6 h3h7',
  // Khởi mã
  'h1g3 c7c6 g4g5 b10c8 b3e3 a10a9 b1c3 a9f9',
  'h1g3 g7g6 c4c5 h10g8 b1c3 g10e8 h3i3 i10h10',
  // Quá cung pháo, Sĩ giác pháo
  'h3d3 h10g8 h1g3 i10h10 i1h1 g7g6 b1c3 b10c8',
  'h3f3 b10c8 h1g3 a10b10 i1h1 h10g8 c4c5',
];

const mirror = (t: string): string =>
  t.replace(/[a-i]/g, (c) => 'ihgfedcba'['abcdefghi'.indexOf(c)]!);

const book = new Map<string, Map<Move, number>>();

function build(): void {
  for (const line of LINES) {
    for (const variant of [line, mirror(line)]) {
      const pos = new Position(START_FEN);
      for (const t of variant.split(' ')) {
        const mv = textToMove(t);
        if (!pos.isLegal(mv)) throw new Error(`Sách khai cuộc sai ở nước ${moveToText(mv)}: ${line}`);
        const entry = book.get(pos.key()) ?? new Map<Move, number>();
        entry.set(mv, (entry.get(mv) ?? 0) + 1);
        book.set(pos.key(), entry);
        pos.make(mv);
      }
    }
  }
}

/** Chọn ngẫu nhiên có trọng số một nước trong sách, hoặc null nếu đã ra khỏi sách. */
export function bookMove(pos: Position, random: () => number = Math.random): Move | null {
  if (!book.size) build();
  const entry = book.get(pos.key());
  if (!entry) return null;
  let r = random() * [...entry.values()].reduce((a, b) => a + b, 0);
  for (const [mv, w] of entry) if ((r -= w) < 0) return mv;
  return null;
}
