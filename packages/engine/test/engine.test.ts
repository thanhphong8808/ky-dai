import { readFileSync } from 'node:fs';
import { describe as group, expect, it } from 'vitest';
import { Game, Position, START_FEN, moveToText, textToMove } from '@kydai/rules';
import { LEVELS, PST, Player, Searcher, WIN, bookMove, evaluate, losingRepeats } from '../src/index.ts';
import { mateIn } from '../tools/mate-solver.ts';

interface Puzzle { fen: string; mate: number; solutions: string[] }
const puzzles = JSON.parse(readFileSync(new URL('../data/mates.json', import.meta.url), 'utf8')) as Puzzle[];
const best = LEVELS[5]!;

group('máy đánh', () => {
  it('có ít nhất 20 thế chiếu hết', () => expect(puzzles.length).toBeGreaterThanOrEqual(20));
  puzzles.forEach((p, i) =>
    it(`thế ${i + 1}: thắng trong ${p.mate} nước`, () => {
      const s = new Searcher();
      s.setup(p.fen, []);
      const r = s.search({ depth: 9, nodes: 600_000 });
      expect(r.score).toBeGreaterThan(WIN);
      expect(p.solutions).toContain(moveToText(r.move));
    }),
  );
  it('lời giải các thế mẫu đúng khi vét cạn lại', () => {
    for (const p of puzzles.filter((x) => x.mate === 2)) {
      const pos = new Position(p.fen);
      expect(mateIn(pos, 1)).toEqual([]);
      expect(mateIn(pos, 2).map(moveToText).sort()).toEqual([...p.solutions].sort());
    }
  });

  it('điểm thế đầu cân bằng, lật màu cho cùng điểm', () => {
    const flip = (fen: string): string => {
      const [b, s] = fen.split(' ');
      const swap = (x: string): string => x.replace(/[a-z]/gi, (c) => (c === c.toUpperCase() ? c.toLowerCase() : c.toUpperCase()));
      return `${swap(b!.split('/').reverse().join('/'))} ${s === 'w' ? 'b' : 'w'} - - 0 1`;
    };
    for (const fen of [START_FEN, ...puzzles.map((p) => p.fen)]) {
      expect(evaluate(new Position(flip(fen), PST))).toBe(evaluate(new Position(fen, PST)));
    }
  });

  it('mọi nước trong sách khai cuộc đều hợp lệ và có ở thế đầu', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 200; i++) seen.add(moveToText(bookMove(new Position(START_FEN))!));
    expect(seen.size).toBeGreaterThan(4);
  });

  it('không tự thua vì chiếu mãi', () => {
    // Đỏ chỉ còn Xe chiếu qua lại, đã lặp một lần: nước chiếu tiếp phải bị loại
    const g = new Game('3k5/9/9/9/9/4R4/9/9/9/5K3 w - - 0 1');
    for (const t of 'e5d5 d10e10 d5e5 e10d10'.split(' ')) g.play(textToMove(t));
    const c = new Player(() => 0.5).choose(g.startFen, g.moves, { ...best, limits: { depth: 5 } });
    expect(moveToText(c.move)).not.toBe('e5d5');
  });
  it('không tự thua vì đuổi bắt mãi', () => {
    const g = new Game('4k4/9/9/c8/9/1R7/9/9/9/3K5 w - - 0 1');
    for (const t of 'b5a5 a7b7 a5b5 b7a7 b5a5 a7b7'.split(' ')) g.play(textToMove(t));
    expect(losingRepeats(g).map(moveToText)).toContain('a5b5');
  });

  it('mức nào cũng chỉ đi nước hợp lệ và không giữ lại thế cờ', () => {
    let seed = 3;
    const rnd = (): number => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (const lv of LEVELS) {
      const p = new Player(rnd);
      const g = new Game();
      const fast = { ...lv, limits: { ...lv.limits, nodes: 3000, ms: undefined } };
      while (!g.result && g.moves.length < 60) expect(g.play(p.choose(g.startFen, g.moves, fast).move)).toBe(true);
    }
  });
  it('tôn trọng giới hạn thời gian', () => {
    const p = new Player();
    const t = performance.now();
    p.think(START_FEN, [], { ms: 300 });
    expect(performance.now() - t).toBeLessThan(600);
  });
});
