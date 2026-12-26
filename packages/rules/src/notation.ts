/** Ký hiệu nước đi kiểu Việt Nam: "Pháo 2 bình 5" và "P2-5". */
import {
  ADVISOR, BISHOP, KNIGHT, PAWN, RED, SQUARES,
  colOf, dstOf, rowOf, srcOf, typeOf,
  type Move, type PieceType, type Position, type Side,
} from './position.ts';

export const PIECE_NAMES = ['Tướng', 'Sĩ', 'Tượng', 'Mã', 'Xe', 'Pháo', 'Tốt'] as const;
const SHORT = ['Tg', 'S', 'T', 'M', 'X', 'P', 'B'] as const;

/** Cột 1 đến 9, đếm từ phải sang trái theo góc nhìn của bên đi. */
export const fileOf = (sq: number, side: Side): number => (side === RED ? 9 - colOf(sq) : colOf(sq) + 1);

export interface Notation {
  short: string;
  full: string;
}

export function describe(pos: Position, mv: Move): Notation {
  const src = srcOf(mv);
  const dst = dstOf(mv);
  const pc = pos.squares[src]!;
  const side: Side = pc & 16 ? 1 : 0;
  const type = typeOf(pc);
  const forward = (sq: number): number => (side === RED ? -rowOf(sq) : rowOf(sq));

  // Các quân cùng loại trên cùng cột, quân gần phía đối phương nhất đứng đầu
  const sameCol = SQUARES.filter((sq) => pos.squares[sq] === pc && colOf(sq) === colOf(src)).sort(
    (a, b) => forward(b) - forward(a),
  );
  const [tagS, tagF] = label(pos, pc, type, side, src, sameCol);

  const dr = forward(dst) - forward(src);
  const [opS, opF] = dr > 0 ? ['.', 'tiến'] : dr < 0 ? ['/', 'thoái'] : ['-', 'bình'];
  const diagonal = type === KNIGHT || type === ADVISOR || type === BISHOP;
  const num = dr === 0 || diagonal ? fileOf(dst, side) : Math.abs(dr);
  return {
    short: `${SHORT[type]}${tagS}${opS}${num}`,
    full: `${PIECE_NAMES[type]} ${tagF} ${opF} ${num}`,
  };
}

function label(
  pos: Position, pc: number, type: PieceType, side: Side, src: number, sameCol: number[],
): [string, string] {
  const file = fileOf(src, side);
  if (sameCol.length < 2) return [String(file), String(file)];
  const i = sameCol.indexOf(src);
  // Hai cột khác nhau đều có từ hai Tốt trở lên: phải ghi thêm cột
  const crowded = new Map<number, number>();
  if (type === PAWN) {
    for (const sq of SQUARES) if (pos.squares[sq] === pc) crowded.set(colOf(sq), (crowded.get(colOf(sq)) ?? 0) + 1);
  }
  const needFile = [...crowded.values()].filter((n) => n > 1).length > 1;
  const suffixS = needFile ? String(file) : '';
  const suffixF = needFile ? ` cột ${file}` : '';
  if (sameCol.length > 3) return [`(${i + 1})${suffixS}`, `thứ ${i + 1}${suffixF}`];
  if (i === 0) return [`t${suffixS}`, `trước${suffixF}`];
  if (i === sameCol.length - 1) return [`s${suffixS}`, `sau${suffixF}`];
  return [`g${suffixS}`, `giữa${suffixF}`];
}
