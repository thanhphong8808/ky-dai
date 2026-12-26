/** Lượng giá thế cờ: giá trị quân theo vị trí (cập nhật dần) cộng các yếu tố động. */
import {
  ADVISOR, BISHOP, CANNON, KING, KNIGHT, PAWN, ROOK,
  Position, SQUARES, colOf, inBoard, rowOf, type Side,
} from '@kydai/rules';

export const VALUE = [0, 120, 120, 430, 1000, 480, 60];

/** Điểm một quân Đỏ loại `t` ở hàng `r` (0 là đáy phía Đen), cột `c`. */
function placed(t: number, r: number, c: number): number {
  const edge = Math.min(c, 8 - c); // 0 ở biên, 4 ở giữa
  switch (t) {
    case KING:
      return (r === 9 ? 0 : r === 8 ? -14 : -30) + (c === 4 ? 6 : 0);
    case ADVISOR:
      return 120 + (r === 8 ? 5 : r === 7 ? -6 : 0);
    case BISHOP:
      return 120 + (r === 7 && c === 4 ? 9 : r === 7 ? -10 : r === 5 ? -4 : 0);
    case KNIGHT: {
      const byRow = [2, 14, 22, 26, 24, 14, 8, 4, -6, -16][r]!;
      const byCol = [-22, -4, 6, 8, 6][edge]!;
      const choke = r === 8 && c === 4 ? -26 : 0; // Mã chắn trước Tướng
      const strong = (r === 2 && (c === 2 || c === 6)) || (r === 1 && (c === 2 || c === 6)) ? 14 : 0;
      return 430 + byRow + byCol + choke + strong;
    }
    case ROOK: {
      const byRow = [8, 18, 12, 14, 16, 12, 8, 4, 2, -8][r]!;
      const byCol = [-6, 2, 0, 8, 6][edge]!;
      return 1000 + byRow + byCol;
    }
    case CANNON: {
      const byRow = [10, 4, 0, -4, 2, 4, 4, 6, 2, 0][r]!;
      const byCol = [2, 2, 0, 2, 12][edge]!;
      return 480 + byRow + byCol;
    }
    default: {
      if (r >= 5) return 60 + (r === 5 ? 8 : 0) + (c === 4 ? 14 : edge === 2 ? 4 : -4);
      const byRow = [40, 128, 134, 122, 104][r]!;
      return byRow + (r === 0 ? 0 : [-26, -10, 10, 28, 36][edge]!);
    }
  }
}

export const PST = new Int16Array(24 * 256);
for (const sq of SQUARES) {
  const r = rowOf(sq);
  const c = colOf(sq);
  for (let t = 0; t < 7; t++) {
    PST[((8 + t) << 8) | sq] = placed(t, r, c);
    PST[((16 + t) << 8) | sq] = placed(t, 9 - r, c);
  }
}

const ORTHO = [-16, -1, 1, 16];
const count = new Int32Array(32);

/** Điểm động của từng bên, viết vào `dyn`. */
const dyn = new Int32Array(2);

export function evaluate(pos: Position): number {
  const s = pos.squares;
  count.fill(0);
  dyn[0] = dyn[1] = 0;
  for (let r = 3; r < 13; r++) {
    for (let sq = (r << 4) + 3, end = sq + 9; sq < end; sq++) {
      const pc = s[sq]!;
      if (!pc) continue;
      count[pc]!++;
      const t = pc & 7;
      const sd = pc >> 4;
      if (t === ROOK) {
        let mob = 0;
        for (let i = 0; i < 4; i++) {
          const d = ORTHO[i]!;
          for (let q = sq + d; inBoard(q) && !s[q]; q += d) mob++;
        }
        dyn[sd] = dyn[sd]! + (mob < 4 ? mob * 6 - 24 : Math.min(mob, 12) * 2 - 8);
      } else if (t === KNIGHT) {
        let free = 0;
        for (let i = 0; i < 4; i++) if (!s[sq + ORTHO[i]!] && inBoard(sq + 2 * ORTHO[i]!)) free++;
        dyn[sd] = dyn[sd]! + free * 7 - 18;
      }
    }
  }
  for (let sd = 0 as Side; sd < 2; sd = (sd + 1) as Side) {
    const own = sd ? 16 : 8;
    const opp = 24 - own;
    const rooks = count[opp + ROOK]!;
    const cannons = count[opp + CANNON]!;
    const knights = count[opp + KNIGHT]!;
    const attackers = rooks * 2 + cannons + knights;
    const adv = count[own + ADVISOR]!;
    const bis = count[own + BISHOP]!;
    let safety = 0;
    // Khuyết Sĩ sợ Xe, khuyết Tượng sợ Pháo
    safety -= (2 - adv) * (rooks * 16 + knights * 6);
    safety -= (2 - bis) * (cannons * 12 + 4);
    if (attackers >= 3) {
      const k = pos.kings[sd]!;
      // Pháo đối phương ngắm Tướng trên cột hoặc hàng
      for (let i = 0; i < 4; i++) {
        const d = ORTHO[i]!;
        let between = 0;
        for (let q = k + d; inBoard(q); q += d) {
          const pc = s[q]!;
          if (!pc) continue;
          if (pc === opp + CANNON) {
            if (between === 0) safety -= 16 * attackers; // Pháo trống
            else if (between === 2) safety -= 5 * attackers;
          } else if (pc === opp + ROOK && between === 1) {
            safety -= 4 * attackers;
          }
          if (++between > 2) break;
        }
      }
      // Tướng rời đáy khi đối phương còn nhiều quân
      const home = sd ? 0 : 9;
      if (rowOf(k) !== home) safety -= attackers * 5;
      if (colOf(k) !== 4) safety -= attackers * 2;
    }
    dyn[sd] = dyn[sd]! + safety;
    // Pháo cần ngòi, càng về cuối càng yếu; Mã ngược lại
    const total = attackers + count[own + ROOK]! * 2 + count[own + CANNON]! + count[own + KNIGHT]!;
    if (total <= 8) dyn[sd] = dyn[sd]! + count[own + KNIGHT]! * 14 - count[own + CANNON]! * 14;
  }
  const me = pos.side;
  const you = me ^ 1;
  let v = pos.score[me]! + dyn[me]! - pos.score[you]! - dyn[you]! + 4;
  // Không còn đủ quân để thắng thì kéo điểm về hòa
  const strong = v > 0 ? (me ? 16 : 8) : me ? 8 : 16;
  const force =
    count[strong + ROOK]! * 4 + count[strong + KNIGHT]! * 2 + count[strong + CANNON]! * 2 + count[strong + PAWN]!;
  if (force <= 2 && !(count[strong + ROOK]!)) v = (v / (force ? 3 : 8)) | 0;
  return v;
}
