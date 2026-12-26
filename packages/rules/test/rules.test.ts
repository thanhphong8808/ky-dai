import { describe as group, expect, it } from 'vitest';
import {
  Game, Position, START_FEN, describe, moveToText, perft, textToMove, textToSq, srcOf,
} from '../src/index.ts';

const nightly = !!process.env.KYDAI_NIGHTLY;

group('perft', () => {
  const cases: [string, number[]][] = [
    [START_FEN, [44, 1920, 79666, 3290240, ...(nightly ? [133312995] : [])]],
    ['r1ba1a3/4kn3/2n1b4/pNp1p1p1p/4c4/6P2/P1P2R2P/1CcC5/9/2BAKAB2 w - - 0 1', [38, 1128, 43929]],
    ['1cbak4/9/n2a5/2p1p3p/5cp2/2n2N3/6PCP/3AB4/2C6/3A1K1N1 w - - 0 1', [7, 281, 8620, 326201]],
    ['4k4/4a4/3a5/9/4r4/4R4/9/4B4/4A4/4K4 w - - 0 1', [20, 321, 6953, 119957]],
  ];
  for (const [fen, want] of cases) {
    it(fen, () => {
      const pos = new Position(fen);
      want.forEach((n, i) => expect(perft(pos, i + 1), `độ sâu ${i + 1}`).toBe(n));
      expect(pos.fen()).toBe(fen);
    }, 600_000);
  }
});

const movesFrom = (fen: string, from?: string): string[] => {
  const all = new Position(fen).legalMoves();
  return all.filter((m) => !from || srcOf(m) === textToSq(from)).map(moveToText).sort();
};

group('cách đi từng quân', () => {
  const cases: [string, string, string, string[]][] = [
    ['cản chân Mã', '4k4/9/9/9/9/9/9/1p7/1N7/5K3 w - - 0 1', 'b2', ['b2d1', 'b2d3']],
    ['cản mắt Tượng', '4k4/9/9/9/9/9/9/9/3p5/2B2K3 w - - 0 1', 'c1', ['c1a3']],
    ['Tượng không qua sông', '4k4/9/9/9/9/2B6/9/9/9/5K3 w - - 0 1', 'c5', ['c5a3', 'c5e3']],
    ['Tốt chưa qua sông', '4k4/9/9/9/9/2P6/9/9/9/5K3 w - - 0 1', 'c5', ['c5c6']],
    ['Tốt đã qua sông', '4k4/9/9/9/2P6/9/9/9/9/5K3 w - - 0 1', 'c6', ['c6b6', 'c6c7', 'c6d6']],
    ['Tốt ở hàng cuối', '2P1k4/9/9/9/9/9/9/9/9/5K3 w - - 0 1', 'c10', ['c10b10', 'c10d10']],
    ['Mã bị ghim vì lộ mặt Tướng', '4k4/9/9/9/4N4/9/9/9/9/4K4 w - - 0 1', 'e6', []],
  ];
  for (const [name, fen, from, want] of cases) it(name, () => expect(movesFrom(fen, from)).toEqual(want));

  it('lộ mặt Tướng: chỉ còn ba nước Tướng', () =>
    expect(movesFrom('4k4/9/9/9/4N4/9/9/9/9/4K4 w - - 0 1')).toEqual(['e1d1', 'e1e2', 'e1f1']));
  it('Pháo ăn qua đúng một ngòi', () => {
    const m = movesFrom('3k5/9/9/4r4/9/4p4/9/4C4/9/5K3 w - - 0 1', 'e3');
    expect(m).toContain('e3e7');
    expect(m).not.toContain('e3e5');
    expect(m).not.toContain('e3e6');
  });
});

group('kết thúc ván', () => {
  it('chiếu hết', () =>
    expect(new Game('3k5/3R5/9/9/9/9/9/9/9/3RK4 b - - 0 1').result).toEqual({ winner: 0, reason: 'checkmate' }));
  it('hết nước đi thì thua dù không bị chiếu', () =>
    expect(new Game('3k5/4P4/4P4/9/9/9/9/9/9/4K4 b - - 0 1').result).toEqual({ winner: 0, reason: 'stalemate' }));
  it('không bên nào còn quân tấn công', () =>
    expect(new Game('3aka3/9/4b4/9/9/9/9/4B4/9/3K1A3 w - - 0 1').result).toEqual({ winner: null, reason: 'no_attackers' }));
  it('100 lượt không ăn quân', () => {
    const g = new Game('4k4/9/9/9/9/9/9/9/9/R4K3 w - - 98 60');
    expect(g.play(textToMove('a1a2'))).toBe(true);
    expect(g.result).toBeNull();
    expect(g.play(textToMove('e10d10'))).toBe(true);
    expect(g.result).toEqual({ winner: null, reason: 'fifty_moves' });
  });
  it('ăn quân thì đếm lại từ đầu', () => {
    const g = new Game('4k4/9/9/9/9/9/9/9/r8/R4K3 w - - 99 60');
    g.play(textToMove('a1a2'));
    expect(g.result).toBeNull();
    expect(g.pos.half).toBe(0);
  });
  it('đi lại xóa kết quả và trả đúng thế cờ', () => {
    const g = new Game('3k5/9/4R4/9/9/9/9/9/9/3RK4 b - - 0 1');
    const before = g.pos.fen();
    const mv = g.pos.legalMoves()[0];
    if (mv !== undefined) {
      g.play(mv);
      g.undo();
      expect(g.pos.fen()).toBe(before);
    }
  });
});

group('ký hiệu', () => {
  it('khai cuộc mẫu', () => {
    const g = new Game();
    const out: string[] = [];
    for (const t of 'h3e3 h10g8 h1g3 i10h10 i1h1 b10c8 c4c5 g7g6'.split(' ')) {
      const mv = textToMove(t);
      out.push(describe(g.pos, mv).short);
      expect(g.play(mv)).toBe(true);
    }
    expect(out.join(' ')).toBe('P2-5 M8.7 M2.3 X9-8 X1-2 M2.3 B7.1 B7.1');
  });
  const one = (fen: string, mv: string) => describe(new Position(fen), textToMove(mv));
  it('dạng đầy đủ', () => {
    expect(one(START_FEN, 'h3e3').full).toBe('Pháo 2 bình 5');
    expect(one(START_FEN, 'h1g3').full).toBe('Mã 2 tiến 3');
    expect(one(START_FEN, 'e1e2').full).toBe('Tướng 5 tiến 1');
  });
  it('hai quân cùng cột: trước, sau', () => {
    const fen = '3k5/9/9/4R4/9/4R4/9/9/9/5K3 w - - 0 1';
    expect(one(fen, 'e7e6').short).toBe('Xt/1');
    expect(one(fen, 'e5e4').full).toBe('Xe sau thoái 1');
    const black = '3k5/9/9/4r4/9/4r4/9/9/9/5K3 b - - 0 1';
    expect(one(black, 'e5e4').short).toBe('Xt.1');
    expect(one(black, 'e7d7').short).toBe('Xs-4');
  });
  it('ba, bốn Tốt cùng cột và hai cột đều đông Tốt', () => {
    const three = '3k5/9/9/4P4/4P4/4P4/9/9/9/5K3 w - - 0 1';
    expect(one(three, 'e7e8').short).toBe('Bt.1');
    expect(one(three, 'e6d6').short).toBe('Bg-6');
    const four = '3k5/9/4P4/4P4/4P4/4P4/9/9/9/5K3 w - - 0 1';
    expect(one(four, 'e7d7').short).toBe('B(2)-6');
    const two = '3k5/9/9/2P1P4/2P1P4/9/9/9/9/5K3 w - - 0 1';
    expect(one(two, 'e7e8').short).toBe('Bt5.1');
    expect(one(two, 'c6b6').full).toBe('Tốt sau cột 7 bình 8');
  });
});
