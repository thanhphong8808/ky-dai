import { type Move, type Position } from '@kydai/rules';

/** Vét cạn: các nước đầu giúp bên đến lượt chắc chắn thắng (chiếu hết hoặc hết nước) trong `n` nước. */
export function mateIn(pos: Position, n: number): Move[] {
  return n <= 0 ? [] : pos.legalMoves().filter((mv) => {
    pos.make(mv);
    const ok = defenderLoses(pos, n);
    pos.unmake();
    return ok;
  });
}
function attackerWins(pos: Position, n: number): boolean {
  if (n <= 0) return false;
  for (const mv of pos.legalMoves()) {
    pos.make(mv);
    const ok = defenderLoses(pos, n);
    pos.unmake();
    if (ok) return true;
  }
  return false;
}
function defenderLoses(pos: Position, n: number): boolean {
  const replies = pos.legalMoves();
  if (!replies.length) return true;
  if (n === 1) return false;
  for (const mv of replies) {
    pos.make(mv);
    const ok = attackerWins(pos, n - 1);
    pos.unmake();
    if (!ok) return false;
  }
  return true;
}
