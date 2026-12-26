/**
 * Phân xử khi lặp thế cờ, theo mục 4.3 của tài liệu dự án
 * (dựa trên Điều 23 Luật Cờ Tướng Việt Nam 2004).
 */
import {
  BLACK, CANNON, KING, KNIGHT, PAWN, RED, ROOK,
  Position, crossedRiver, dstOf, moveOf, srcOf, typeOf,
  type Move, type Side,
} from './position.ts';

export type RepetitionReason = 'perpetual_check' | 'perpetual_chase' | 'repetition_draw';
export interface RepetitionResult {
  /** Bên thua, hoặc null nếu hòa. */
  loser: Side | null;
  reason: RepetitionReason;
  /** Từng bên (Đỏ, Đen) có chiếu mãi, có đuổi bắt mãi trong chu kỳ không. */
  check: [boolean, boolean];
  chase: [boolean, boolean];
}

/** Các nước ăn quân hợp lệ của `side` ở thế `pos`, bất kể đang đến lượt ai. */
function captureThreats(pos: Position, side: Side): Move[] {
  if (pos.side === side) return pos.legalMoves().filter((mv) => pos.squares[dstOf(mv)] !== 0);
  pos.makeNull();
  const list = pos.legalMoves().filter((mv) => pos.squares[dstOf(mv)] !== 0);
  pos.unmakeNull();
  return list;
}

/** Bên kia có ăn lại được ở ô `sq` ngay sau khi `mv` ăn quân ở đó không. */
function canRecapture(pos: Position, mv: Move, attacker: Side): boolean {
  const flip = pos.side !== attacker;
  if (flip) pos.makeNull();
  pos.make(mv);
  const sq = dstOf(mv);
  const yes = pos.legalMoves().some((m) => dstOf(m) === sq);
  pos.unmake();
  if (flip) pos.unmakeNull();
  return yes;
}

/**
 * Sau nước vừa đi của `side`, những ô có quân đối phương đang bị đuổi bắt.
 * `before` là các cặp dọa bắt đã có ngay trước nước đó, tính theo danh tính quân.
 */
function chasedSquares(pos: Position, side: Side, before: Set<string>, id: Uint8Array): number[] {
  if (pos.isChecked(pos.side)) return []; // nước chiếu, không phải nước đuổi
  const opp = (side ^ 1) as Side;
  const threats = captureThreats(pos, side);
  const byKingOrPawn = new Set<number>();
  for (const mv of threats) {
    const t = typeOf(pos.squares[srcOf(mv)]!);
    if (t === KING || t === PAWN) byKingOrPawn.add(dstOf(mv));
  }
  const replies = new Set(pos.side === opp ? pos.legalMoves() : []);
  const out = new Set<number>();
  for (const mv of threats) {
    const src = srcOf(mv);
    const dst = dstOf(mv);
    const attacker = typeOf(pos.squares[src]!);
    const target = typeOf(pos.squares[dst]!);
    if (target === KING || byKingOrPawn.has(dst)) continue;
    if (target === PAWN && !crossedRiver(dst, opp)) continue;
    if (before.has(`${id[src]}>${id[dst]}`)) continue;
    // Cùng loại quân và ăn trả lại được: là mời đổi quân, không phải đuổi
    if (attacker === target && replies.has(moveOf(dst, src))) continue;
    const minorOnRook = target === ROOK && (attacker === KNIGHT || attacker === CANNON);
    if (!minorOnRook && canRecapture(pos, mv, side)) continue;
    out.add(dst);
  }
  return [...out];
}

/**
 * Phân xử chu kỳ gồm các nước `moves` bắt đầu từ thế `startFen`,
 * trong đó thế đầu và thế cuối giống nhau.
 */
export function judgeCycle(startFen: string, moves: Move[]): RepetitionResult {
  const pos = new Position(startFen);
  const id = new Uint8Array(256);
  let next = 1;
  for (let sq = 0; sq < 256; sq++) if (pos.squares[sq]) id[sq] = next++;

  const count = [0, 0];
  const checks = [0, 0];
  const chased: (Set<number> | null)[] = [null, null];

  for (const mv of moves) {
    const side = pos.side;
    const before = new Set(captureThreats(pos, side).map((m) => `${id[srcOf(m)]}>${id[dstOf(m)]}`));
    pos.make(mv);
    id[dstOf(mv)] = id[srcOf(mv)]!;
    id[srcOf(mv)] = 0;
    count[side]!++;
    if (pos.isChecked(pos.side)) checks[side]!++;
    const now = new Set(chasedSquares(pos, side, before, id).map((sq) => id[sq]!));
    const prev = chased[side];
    chased[side] = prev ? new Set([...prev].filter((x) => now.has(x))) : now;
  }

  const by = (f: (s: Side) => boolean): [boolean, boolean] => [f(RED), f(BLACK)];
  const check = by((s) => count[s]! > 0 && checks[s] === count[s]);
  const chase = by((s) => (chased[s]?.size ?? 0) > 0);
  const verdict = (loser: Side | null, reason: RepetitionReason): RepetitionResult => ({ loser, reason, check, chase });

  if (check[RED] !== check[BLACK]) return verdict(check[RED] ? RED : BLACK, 'perpetual_check');
  if (check[RED]) return verdict(null, 'repetition_draw');
  if (chase[RED] !== chase[BLACK]) return verdict(chase[RED] ? RED : BLACK, 'perpetual_chase');
  return verdict(null, 'repetition_draw');
}
