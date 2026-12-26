import { describe as group, expect, it } from 'vitest';
import { Game, Position, textToMove, moveToText } from '@kydai/rules';
import { LESSONS } from '../src/learn/lessons.ts';
import { fewest, winning } from '../src/learn/solve.ts';

group('bài học', () => {
  for (const l of LESSONS) {
    l.steps.forEach((s, i) => {
      it(`${l.title}, bước ${i + 1}`, () => {
        const pos = new Position(s.fen);
        expect(pos.isChecked(1), 'Đen không được đang bị chiếu khi tới lượt Đỏ').toBe(false);
        const g = s.goal;
        if (g.kind === 'eat' || g.kind === 'reach') expect(fewest(g, s.fen, g.within + 1)).toBe(g.within);
        if (g.kind === 'move') for (const m of g.moves) expect(pos.isLegal(textToMove(m)), m).toBe(true);
        if (g.kind === 'win') {
          expect(winning(pos, g.within - 1).map(moveToText)).toEqual([]);
          expect(winning(pos, g.within).length).toBeGreaterThan(0);
        }
        if (g.kind === 'show') {
          const game = new Game(s.fen);
          for (const m of g.moves.split(' ')) expect(game.play(textToMove(m))).toBe(true);
          expect(game.result?.winner).toBe(1);
        }
      });
    });
  }
});
