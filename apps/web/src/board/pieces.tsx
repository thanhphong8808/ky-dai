import { PIECE_NAMES } from '@kydai/rules';
import type { ReactElement } from 'react';
import type { PieceStyle } from '../settings.ts';
import { GLYPHS } from './glyphs.ts';

const HAN = ['帥仕相傌俥炮兵', '將士象馬車砲卒'];

/** Ký hiệu cho người mới: vẽ chính cách đi của quân, trong khung 100 đơn vị quanh gốc. */
const ICONS: ReactElement[] = [
  // Tướng: đi từng ô trong cung
  <g key="k">
    <path d="M-24-24h48v48h-48z" fill="none" strokeWidth="5" />
    <path d="M0-15V15M-15 0H15" strokeWidth="9" />
  </g>,
  // Sĩ: đi chéo từng ô trong cung
  <g key="a">
    <path d="M-24-24h48v48h-48z" fill="none" strokeWidth="5" />
    <path d="M-14-14L14 14M14-14L-14 14" strokeWidth="9" />
  </g>,
  // Tượng: chéo hai ô
  <g key="b">
    <path d="M-25-25L25 25M25-25L-25 25" strokeWidth="6" />
    {[[-25, -25], [25, -25], [-25, 25], [25, 25]].map(([x, y]) => (
      <circle key={`${x}${y}`} cx={x} cy={y} r="8.5" stroke="none" fill="currentColor" />
    ))}
  </g>,
  // Mã: một thẳng một chéo
  <g key="n">
    <path d="M-14 27V-4L14-26" fill="none" strokeWidth="9" />
    <path d="M-4-27H16V-8" fill="none" strokeWidth="9" />
  </g>,
  // Xe: thẳng bao xa cũng được
  <g key="r">
    <path d="M0-30V30M-30 0H30" strokeWidth="8" />
    <path d="M-9-22L0-31L9-22M-9 22L0 31L9 22M-22-9L-31 0L-22 9M22-9L31 0L22 9" fill="none" strokeWidth="7" />
  </g>,
  // Pháo: nhảy qua một quân
  <g key="c">
    <path d="M-29 14A29 29 0 0 1 27 8" fill="none" strokeWidth="8" />
    <path d="M13 7L28 12L31-4" fill="none" strokeWidth="8" />
    <circle cx="0" cy="14" r="10" stroke="none" fill="currentColor" />
  </g>,
  // Tốt: tiến từng ô
  <g key="p">
    <path d="M0 27V-22M-15-9L0-25L15-9" fill="none" strokeWidth="9" />
  </g>,
];

export const pieceLabel = (pc: number): string => `${PIECE_NAMES[pc & 7]} ${pc & 16 ? 'đen' : 'đỏ'}`;

/** Mặt quân cờ, khung 100 x 100. Quân Đỏ mặt gỗ sáng, quân Đen mặt sơn mài tối, nên không cần nhìn màu cũng phân biệt được. */
export function PieceFace({ pc, look, turned = false }: { pc: number; look: PieceStyle; turned?: boolean }): ReactElement {
  const black = (pc & 16) !== 0;
  const t = pc & 7;
  const name = PIECE_NAMES[t]!;
  return (
    <svg viewBox="0 0 100 100" className={black ? 'pc pc-black' : 'pc pc-red'} aria-hidden="true">
      <circle cx="50" cy="53.5" r="44" className="pc-edge" />
      <circle cx="50" cy="49" r="44" className="pc-face" />
      <circle cx="50" cy="49" r={look === 'viet' ? 41 : 37.5} className="pc-ring" />
      <g transform={`translate(50 49)${turned ? ' rotate(180)' : ''}`} className="pc-mark">
        {look === 'han' && <path d={GLYPHS[HAN[black ? 1 : 0]![t]!]} transform="scale(.62)" />}
        {look === 'icon' && <g className="pc-icon" transform="scale(.86)">{ICONS[t]}</g>}
        {look === 'viet' && (
          <text textAnchor="middle" y={name.length > 4 ? 9.5 : 11} fontSize={name.length > 4 ? 27 : name.length > 3 ? 32 : 37}>
            {name}
          </text>
        )}
      </g>
    </svg>
  );
}
