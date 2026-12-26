// Cho hai mức tự đấu, đổi bên đều nhau. Dùng: ladder.ts <mức thấp> <mức cao> <số ván> <hạt giống> [nút cho mức 6]
import { Game, moveToText } from '@kydai/rules';
import { LEVELS, Player, bookMove, type Level } from '../src/index.ts';

const [lo, hi, games, seed0, nodes6] = process.argv.slice(2).map(Number) as [number, number, number, number, number?];
let s = seed0 || 1;
const rnd = (): number => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const level = (id: number): Level => {
  const l = LEVELS[id - 1]!;
  // Mức 6 giới hạn theo thời gian; khi thử thì đổi sang số nút để kết quả lặp lại được
  return { ...l, book: false, limits: id === 6 && nodes6 ? { nodes: nodes6 } : { ...l.limits, ms: undefined } };
};
const a = new Player(rnd);
const b = new Player(rnd);
let score = 0;
const why: Record<string, number> = {};
let slowest = 0;
for (let g = 0; g < games; g++) {
  const game = new Game();
  a.newGame();
  b.newGame();
  for (let i = 0; i < 4 + (g >> 1) % 3; i++) {
    const m = bookMove(game.pos, rnd);
    if (m === null) break;
    game.play(m);
  }
  const hiSide = g & 1;
  while (!game.result && game.moves.length < 240) {
    const mine = game.side === hiSide;
    const t = performance.now();
    const c = (mine ? b : a).choose(game.startFen, game.moves, level(mine ? hi : lo));
    if (mine) slowest = Math.max(slowest, performance.now() - t);
    if (!game.play(c.move)) throw new Error(`Máy đi sai luật: ${moveToText(c.move)} ở ${game.pos.fen()}`);
  }
  const r = game.result;
  const pt = !r || r.winner === null ? 0.5 : r.winner === hiSide ? 1 : 0;
  score += pt;
  const k = `${pt}:${r?.reason ?? 'quá dài'}`;
  why[k] = (why[k] ?? 0) + 1;
}
console.log(JSON.stringify({ lo, hi, games, diem: score, tiLe: +((100 * score) / games).toFixed(1), why, chamNhatMs: Math.round(slowest) }));
