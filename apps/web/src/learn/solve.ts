/** Các phép kiểm tra dùng cho bài học: nước nào được đi, xong chưa, Đen chống đỡ thế nào. */
import { KING, Position, SQUARES, moveOf, dstOf, moveToText, textToSq, type Move } from '@kydai/rules';
import type { Goal } from './lessons.ts';

/** Đen đứng yên nên sau nước của Đỏ lại đến lượt Đỏ. */
export function passTurn(pos: Position): string {
  return pos.fen().replace(/ b - - .*/, ' w - - 0 1');
}
/** Trong bài Đen đứng yên thì không cho ăn Tướng. */
export function lessonMoves(fen: string): Move[] {
  const pos = new Position(fen);
  return pos.legalMoves().filter((m) => (pos.squares[dstOf(m)]! & 7) !== KING || pos.squares[dstOf(m)] === 0);
}
export const blackLeft = (pos: Position): number =>
  SQUARES.filter((sq) => pos.squares[sq]! >= 16 && (pos.squares[sq]! & 7) !== KING).length;

/** Mục tiêu đã đạt sau khi đi `mv` từ `fen` chưa (cho các bài Đen đứng yên). */
export function reached(goal: Goal, fen: string, mv: Move): boolean {
  if (goal.kind === 'move') return goal.moves.includes(moveToText(mv));
  if (goal.kind === 'reach') return dstOf(mv) === textToSq(goal.at);
  if (goal.kind === 'eat') {
    const pos = new Position(fen);
    pos.make(mv);
    return blackLeft(pos) === 0;
  }
  return false;
}

/** Số nước ít nhất để đạt mục tiêu khi Đen đứng yên, Infinity nếu không được trong `max` nước. */
export function fewest(goal: Goal, fen: string, max: number): number {
  let layer = [fen];
  const seen = new Set(layer);
  for (let n = 1; n <= max; n++) {
    const next: string[] = [];
    for (const f of layer) {
      for (const mv of lessonMoves(f)) {
        if (reached(goal, f, mv)) return n;
        const pos = new Position(f);
        pos.make(mv);
        const g = passTurn(pos);
        if (!seen.has(g)) {
          seen.add(g);
          next.push(g);
        }
      }
    }
    layer = next;
  }
  return Infinity;
}

/** Các nước của bên đến lượt thắng chắc trong `n` nước. */
export function winning(pos: Position, n: number): Move[] {
  if (n <= 0) return [];
  return pos.legalMoves().filter((mv) => {
    pos.make(mv);
    const ok = lost(pos, n);
    pos.unmake();
    return ok;
  });
}
function lost(pos: Position, n: number): boolean {
  const replies = pos.legalMoves();
  if (!replies.length) return true;
  if (n <= 1) return false;
  return replies.every((mv) => {
    pos.make(mv);
    const ok = winning(pos, n - 1).length > 0;
    pos.unmake();
    return ok;
  });
}
/** Nước chống đỡ của Đen: ưu tiên nước ăn quân, tránh bị thua ngay. */
export function defend(pos: Position): Move {
  const replies = pos.legalMoves();
  const score = (mv: Move): number => {
    const cap = pos.squares[dstOf(mv)] ? 1 : 0;
    pos.make(mv);
    const bad = winning(pos, 1).length ? 0 : 2;
    pos.unmake();
    return cap + bad;
  };
  return replies.reduce((a, b) => (score(b) > score(a) ? b : a), replies[0] ?? moveOf(0, 0));
}
