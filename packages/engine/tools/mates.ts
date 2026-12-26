// Tìm thế chiếu hết sau 2 hoặc 3 nước từ các ván máy tự đấu, xác minh bằng vét cạn.
import { writeFileSync } from 'node:fs';
import { Game, moveToText, type Move, Position } from '@kydai/rules';
import { LEVELS, Player } from '../src/index.ts';
import { mateIn } from './mate-solver.ts';

let s = 20261226;
const rnd = (): number => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) >>> 0) / 4294967296;
const p = new Player(rnd);
const found: { fen: string; mate: number; solutions: string[] }[] = [];
const need: Record<number, number> = { 2: 12, 3: 12 };
for (let g = 0; Object.values(need).some((n) => n > 0) && g < 400; g++) {
  const game = new Game();
  p.newGame();
  while (!game.result && game.moves.length < 200) {
    const lv = LEVELS[game.side === (g & 1) ? 2 : 3]!;
    game.play(p.choose(game.startFen, game.moves, { ...lv, book: false }).move);
  }
  if (game.result?.reason !== 'checkmate') continue;
  const n = game.moves.length;
  for (const mate of [3, 2]) {
    if (!need[mate]) continue;
    const at = n - (mate * 2 - 1);
    if (at < 10) continue;
    const fen = game.fenAt(at);
    const pos = new Position(fen);
    if (mateIn(pos, mate - 1).length) continue; // có đường nhanh hơn
    const sol: Move[] = mateIn(pos, mate);
    if (sol.length === 0 || sol.length > 2) continue; // chỉ lấy thế có lời giải gần như duy nhất
    found.push({ fen: fen.replace(/ \d+ \d+$/, ' 0 1'), mate, solutions: sol.map(moveToText) });
    need[mate]!--;
    break;
  }
}
writeFileSync(new URL('../data/mates.json', import.meta.url), JSON.stringify(found, null, 1) + '\n');
console.log(found.length, 'thế');
