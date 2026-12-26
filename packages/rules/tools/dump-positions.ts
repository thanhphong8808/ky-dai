// In ra các thế cờ ngẫu nhiên kèm tập nước hợp lệ, để ci/doi_chieu_pyffish.py so sánh.
import { Game, moveToText } from '../src/index.ts';
let s = Number(process.argv[3] ?? 2026);
const rnd = (): number => {
  s = (s + 0x6d2b79f5) | 0;
  let t = Math.imul(s ^ (s >>> 15), 1 | s);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
let left = Number(process.argv[2] ?? 10000);
while (left > 0) {
  const g = new Game();
  while (!g.result && left > 0) {
    const moves = g.pos.legalMoves();
    console.log(`${g.pos.fen()}|${moves.map(moveToText).sort().join(' ')}`);
    left--;
    // Ưu tiên ăn quân để sớm gặp thế ít quân
    const caps = moves.filter((m) => g.pos.squares[m >> 8]);
    const pool = caps.length && rnd() < 0.35 ? caps : moves;
    g.play(pool[Math.floor(rnd() * pool.length)]!);
  }
}
