// Sinh ngẫu nhiên các thế ít quân có chu kỳ lặp 4 lượt, in kết quả phân xử để đối chiếu với pyffish.
import { Game, Position, SQUARES, dstOf, moveOf, moveToText, pieceOf, srcOf, crossedRiver, judgeCycle } from '../src/index.ts';
let s = Number(process.argv[2] ?? 1);
const want = Number(process.argv[3] ?? 2000);
const rnd = () => ((s = (Math.imul(s, 1103515245) + 12345) >>> 0) >>> 8) / 0x1000000;
const pick = <T,>(a: T[]): T => a[Math.floor(rnd() * a.length)]!;
const fort = (side: number) => SQUARES.filter((q) => { const c = (q & 15) - 3, r = (q >> 4) - 3; return c >= 3 && c <= 5 && (side ? r <= 2 : r >= 7); });
let made = 0;
const quota: Record<string, number> = {};
while (made < want) {
  const pos = new Position('4k4/9/9/9/9/9/9/9/9/3K5 w - - 0 1');
  pos.squares.fill(0);
  const put = (side: 0 | 1, t: number, list: number[]) => { const f = list.filter((q) => !pos.squares[q]); pos.squares[pick(f)] = pieceOf(side, t); };
  put(0, 0, fort(0)); put(1, 0, fort(1));
  for (const side of [0, 1] as const) {
    const n = 1 + Math.floor(rnd() * 4);
    for (let i = 0; i < n; i++) {
      const t = pick([1, 3, 3, 4, 4, 5, 5, 6]);
      if (t === 1) { const adv = (side ? [[0,3],[0,5],[1,4],[2,3],[2,5]] : [[9,3],[9,5],[8,4],[7,3],[7,5]]).map(([r, c]) => ((r! + 3) << 4) + c! + 3).filter((q) => !pos.squares[q]); if (adv.length) pos.squares[pick(adv)] = pieceOf(side, 1); }
      else if (t === 6) put(side, 6, SQUARES.filter((q) => crossedRiver(q, side) || (((q & 15) - 3) % 2 === 0 && (side ? (q >> 4) - 3 >= 3 : (q >> 4) - 3 <= 6))));
      else put(side, t, SQUARES);
    }
  }
  const p = new Position(pos.fen());
  if (p.isChecked(1) ) continue; // Đen đang bị chiếu mà Đỏ đi: thế không hợp lệ
  const fen = p.fen();
  const cyc: number[][] = [];
  for (const a of p.legalMoves()) {
    if (p.squares[dstOf(a)]) continue;
    p.make(a);
    for (const b of p.legalMoves()) {
      if (p.squares[dstOf(b)]) continue;
      p.make(b);
      const a2 = moveOf(dstOf(a), srcOf(a));
      if (p.squares[srcOf(a)] === 0 && p.isLegal(a2)) {
        p.make(a2);
        const b2 = moveOf(dstOf(b), srcOf(b));
        if (p.squares[srcOf(b)] === 0 && p.isLegal(b2)) { p.make(b2); cyc.push([a, b, a2, b2]); p.unmake(); }
        p.unmake();
      }
      p.unmake();
    }
    p.unmake();
  }
  if (!cyc.length) continue;
  const interesting = cyc.filter((c) => judgeCycle(fen, c).loser !== null);
  const take = [...(interesting.length ? [pick(interesting)] : []), pick(cyc)];
  for (const c of take) {
    const g = new Game(fen);
    for (let i = 0; i < 8 && !g.result; i++) if (!g.play(c[i % 4]!)) throw new Error('lỗi chu kỳ');
    const r = g.result!;
    const tag = `${r.reason}/${r.winner}`;
    quota[tag] = (quota[tag] ?? 0) + 1;
    if (quota[tag]! > want / 4 && r.reason === 'repetition_draw') continue;
    console.log(JSON.stringify({ fen, c: c.map(moveToText), n: g.moves.length, winner: r.winner, reason: r.reason }));
    made++;
  }
}
