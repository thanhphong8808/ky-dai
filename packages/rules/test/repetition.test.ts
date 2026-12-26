import { describe as group, expect, it } from 'vitest';
import { Game, START_FEN, judgeCycle, textToMove, type EndReason, type Side } from '../src/index.ts';

const K = 'perpetual_check';
const C = 'perpetual_chase';
const D = 'repetition_draw';
type Row = [name: string, fen: string, cycle: string, winner: Side | null, reason: EndReason];

const rows: Row[] = [
  ['Xe chiếu mãi', '3k5/9/9/9/9/4R4/9/9/9/5K3 w - - 0 1', 'e5d5 d10e10 d5e5 e10d10', 1, K],
  ['Xe đuổi Pháo không căn', '4k4/9/9/c8/9/1R7/9/9/9/3K5 w - - 0 1', 'b5a5 a7b7 a5b5 b7a7', 1, C],
  ['Xe đuổi Pháo có căn', '4k4/9/9/c7r/9/1R7/9/9/9/3K5 w - - 0 1', 'b5a5 a7b7 a5b5 b7a7', null, D],
  ['Tốt đuổi Pháo', '4k4/9/c8/1P7/9/9/9/9/9/3K5 w - - 0 1', 'b7a7 a8b8 a7b7 b8a8', null, D],
  ['hai bên đi qua đi lại', START_FEN, 'b1c3 b10c8 c3b1 c8b10', null, D],
  // Các ngoại lệ còn lại của mục 4.3
  ['Đen chiếu mãi thì Đen thua', '9/3k5/9/3C5/9/9/9/9/9/1r2K4 w - - 0 1', 'e1e2 b1b2 e2e1 b2b1', 0, K],
  ['Mã đuổi Xe có căn vẫn thua', '9/9/4k4/9/9/r5r2/9/4N4/9/3K5 w - - 0 1', 'e3c4 a5f5 c4e3 f5a5', 1, C],
  ['Pháo đuổi Xe có căn vẫn thua', '6r2/c2k5/9/6r2/n2C5/9/9/9/9/5K3 w - - 0 1', 'd6g6 g10d10 g6d6 d10g10', 1, C],
  ['căn giả: Tướng giữ nhưng không ăn lại được', '5k3/2RR5/9/2C6/9/9/9/4K4/9/5c3 w - - 0 1', 'd9d1 f1f9 d1d9 f9f1', 1, C],
  ['đuổi Tốt đã qua sông', '4k4/4a4/9/9/9/6p2/9/7R1/9/4K4 w - - 0 1', 'h3g3 g5h5 g3h3 h5g5', 1, C],
  ['Tướng đuổi quân', '5k3/9/9/9/9/9/9/3c5/4K4/9 w - - 0 1', 'e2e3 d3d2 e3e2 d2d3', null, D],
  ['một quân luân phiên đuổi hai quân', '4k4/9/9/c1n6/9/2R6/9/9/9/3K5 w - - 0 1', 'c5a5 e10e9 a5c5 e9e10', null, D],
  ['lúc chiếu lúc dọa bắt', '1C7/5k3/9/9/3C5/9/9/3K1r3/9/9 w - - 0 1', 'd3d2 f3f6 d2d3 f6f3', null, D],
  ['Xe mời đổi Xe', '4k4/9/9/r8/9/1R7/9/9/9/3K5 w - - 0 1', 'b5a5 a7b7 a5b5 b7a7', null, D],
  ['Xe đuổi Xe đang bị ghim', '4k4/4a4/9/4r4/R8/9/9/4C4/9/3K5 w - - 0 1', 'a6a7 e7e6 a7a6 e6e7', 1, C],
  ['Đỏ chiếu mãi, Đen đuổi mãi', '3k1N3/9/9/9/9/9/9/r2A2N2/4K4/9 w - - 0 1', 'f10e8 d10d9 e8f10 d9d10', 1, K],
  ['Đỏ đuổi mãi, Đen chiếu mãi', '4c4/3k5/9/9/9/9/9/4R2n1/5K3/9 w - - 0 1', 'f2f3 h3g1 f3f2 g1h3', 0, K],
];

group('lặp nước', () => {
  for (const [name, fen, cycle, winner, reason] of rows) {
    it(name, () => {
      const g = new Game(fen);
      const c = cycle.split(' ').map(textToMove);
      for (let i = 0; i < 8; i++) {
        expect(g.result, `chưa được kết thúc ở lượt ${i}`).toBeNull();
        expect(g.play(c[i % 4]!), `nước ${cycle.split(' ')[i % 4]}`).toBe(true);
        if (i === 3) expect(g.repetitions()).toBe(2);
      }
      expect(g.result).toEqual({ winner, reason });
    });
  }

  it('cảnh báo trước ở lần lặp thứ hai', () => {
    const g = new Game(rows[0]![1]);
    for (const t of rows[0]![2].split(' ')) g.play(textToMove(t));
    expect(g.repetitionPreview()).toMatchObject({ loser: 0, reason: K });
  });
  it('ghi rõ cả hai bên phạm lỗi gì', () => {
    const [, fen, cycle] = rows[15]!;
    const r = judgeCycle(fen, cycle.split(' ').map(textToMove));
    expect(r.check).toEqual([true, false]);
    expect(r.chase).toEqual([false, true]);
  });
});
