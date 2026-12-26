import {
  BLACK, Position, RED, SQUARES, colOf, dstOf, moveOf, rowOf, sqOf, srcOf, type Move, type Side,
} from '@kydai/rules';
import {
  memo, useCallback, useEffect, useMemo, useRef, useState,
  type KeyboardEvent, type PointerEvent as ReactPointerEvent, type ReactElement,
} from 'react';
import type { PieceStyle } from '../settings.ts';
import { GLYPHS } from './glyphs.ts';
import { PieceFace, pieceLabel } from './pieces.tsx';

interface Tracked {
  id: number;
  pc: number;
  sq: number;
  /** Nước thứ mấy thì bị ăn, -1 nếu còn trên bàn. */
  gone: number;
}

/** Theo dõi từng quân qua các nước để quân trượt mượt khi đi, khi đi lại và khi tua ván. */
export function trackPieces(startFen: string, moves: readonly Move[]): Tracked[] {
  const at = new Map<number, Tracked>();
  const all: Tracked[] = [];
  const pos = new Position(startFen);
  for (const sq of SQUARES) {
    const pc = pos.squares[sq]!;
    if (!pc) continue;
    const t = { id: all.length, pc, sq, gone: -1 };
    all.push(t);
    at.set(sq, t);
  }
  moves.forEach((mv, i) => {
    const t = at.get(srcOf(mv));
    const hit = at.get(dstOf(mv));
    if (hit) hit.gone = i;
    if (!t) return;
    at.delete(srcOf(mv));
    at.set(dstOf(mv), t);
    t.sq = dstOf(mv);
  });
  return all;
}

export interface BoardProps {
  startFen: string;
  moves: readonly Move[];
  look: PieceStyle;
  /** Lật bàn: bên Đen ở dưới. */
  flip?: boolean;
  /** Quân bên trên quay ngược, cho hai người ngồi đối diện. */
  turnTop?: boolean;
  /** Bên được phép cầm quân, null nếu chỉ xem. */
  movable?: Side | null;
  onMove?: (mv: Move) => boolean;
  showMoves?: boolean;
  hint?: Move | null;
  checked?: Side | null;
  /** Đánh dấu ô đích cho bài học. */
  marks?: readonly number[];
  /** Chỉ những nước này được đi (bài học). Không truyền thì theo luật. */
  allowed?: readonly Move[];
  label?: string;
}

const X = (c: number): number => 50 + 100 * c;

const Grid = memo(function Grid({ look, flip }: { look: PieceStyle; flip: boolean }): ReactElement {
  const v: string[] = [];
  for (let r = 0; r < 10; r++) v.push(`M50 ${X(r)}H850`);
  for (let c = 0; c < 9; c++) v.push(c === 0 || c === 8 ? `M${X(c)} 50V950` : `M${X(c)} 50V450M${X(c)} 550V950`);
  v.push('M350 50L550 250M550 50L350 250M350 750L550 950M550 750L350 950');
  // Dấu đặt Pháo và Tốt
  const spots: [number, number][] = [[2, 1], [2, 7], [7, 1], [7, 7]];
  for (const r of [3, 6]) for (let c = 0; c < 9; c += 2) spots.push([r, c]);
  const m: string[] = [];
  for (const [r, c] of spots) {
    for (const dx of [-1, 1]) {
      if ((c === 0 && dx < 0) || (c === 8 && dx > 0)) continue;
      for (const dy of [-1, 1]) {
        const x = X(c) + dx * 9;
        const y = X(r) + dy * 9;
        m.push(`M${x + dx * 17} ${y}H${x}V${y + dy * 17}`);
      }
    }
  }
  // Vân gỗ: những đường cong thưa, cố định
  const grain: string[] = [];
  for (let i = 0; i < 15; i++) {
    const y = 20 + i * 68 + ((i * 37) % 23);
    const a = 10 + ((i * 53) % 19);
    grain.push(`M-10 ${y}C200 ${y - a} 330 ${y + a} 480 ${y + a * 0.4}S780 ${y - a} 910 ${y + a * 0.7}`);
  }
  return (
    <svg viewBox="0 0 900 1000" className="board-grid" aria-hidden="true">
      <path d={grain.join('')} className="bg-grain" />
      <rect x="38" y="38" width="824" height="924" className="bg-frame" />
      <path d={v.join('')} className="bg-line" />
      <path d={m.join('')} className="bg-line" />
      <g className="bg-river" transform={flip ? 'rotate(180 450 500)' : undefined}>
        {look === 'han' ? (
          <>
            <path d={GLYPHS['楚']} transform="translate(205 500) scale(.62)" />
            <path d={GLYPHS['河']} transform="translate(305 500) scale(.62)" />
            <path d={GLYPHS['界']} transform="translate(595 500) rotate(180) scale(.62)" />
            <path d={GLYPHS['漢']} transform="translate(695 500) rotate(180) scale(.62)" />
          </>
        ) : (
          <>
            <text x="255" y="517" textAnchor="middle">Sở Hà</text>
            <text transform="translate(645 483) rotate(180)" textAnchor="middle">Hán Giới</text>
          </>
        )}
      </g>
    </svg>
  );
});

const NONE: readonly Move[] = [];

export function Board(props: BoardProps): ReactElement {
  const {
    startFen, moves, look, flip = false, turnTop = false, movable = null, onMove,
    showMoves = true, hint = null, checked = null, marks = [], allowed, label = 'Bàn cờ',
  } = props;
  const box = useRef<HTMLDivElement>(null);
  const [picked, setPicked] = useState<number | null>(null);
  const [drag, setDrag] = useState<{ sq: number; x: number; y: number } | null>(null);
  const press = useRef<{ sq: number; x: number; y: number; was: boolean; moved: boolean; id: number } | null>(null);
  const [focus, setFocus] = useState(() => sqOf(flip ? 0 : 9, 4));

  const pieces = useMemo(() => trackPieces(startFen, moves), [startFen, moves]);
  const pos = useMemo(() => {
    const p = new Position(startFen);
    moves.forEach((m) => p.make(m));
    return p;
  }, [startFen, moves]);
  const legal = useMemo(
    () => (movable === null ? NONE : allowed ?? (pos.side === movable ? pos.legalMoves() : NONE)),
    [pos, movable, allowed],
  );
  useEffect(() => {
    setPicked(null);
    setDrag(null);
    press.current = null;
  }, [startFen, moves, movable]);

  const last = moves.length ? moves[moves.length - 1]! : null;
  const targets = picked === null ? [] : legal.filter((m) => srcOf(m) === picked).map(dstOf);

  const view = (sq: number): [number, number] => (flip ? [8 - colOf(sq), 9 - rowOf(sq)] : [colOf(sq), rowOf(sq)]);
  const place = (sq: number): { transform: string } => {
    const [c, r] = view(sq);
    return { transform: `translate(${c * 100}%, ${r * 100}%)` };
  };
  const locate = (e: { clientX: number; clientY: number }): number | null => {
    const b = box.current!.getBoundingClientRect();
    let c = Math.floor(((e.clientX - b.left) / b.width) * 9);
    let r = Math.floor(((e.clientY - b.top) / b.height) * 10);
    if (c < 0 || c > 8 || r < 0 || r > 9) return null;
    if (flip) [c, r] = [8 - c, 9 - r];
    return sqOf(r, c);
  };
  const mine = (sq: number): boolean => {
    const pc = pos.squares[sq]!;
    return pc !== 0 && movable !== null && (pc >> 4 ? BLACK : RED) === movable && legal !== NONE;
  };

  const go = useCallback(
    (from: number, to: number): boolean => {
      const mv = moveOf(from, to);
      if (!legal.includes(mv)) return false;
      setPicked(null);
      return onMove?.(mv) ?? false;
    },
    [legal, onMove],
  );

  /** Chạm vào một điểm: chọn quân, đổi quân, đi quân hoặc bỏ chọn. */
  const tap = (sq: number): void => {
    if (picked !== null && picked !== sq && go(picked, sq)) return;
    setPicked(mine(sq) && picked !== sq ? sq : null);
  };

  const down = (e: ReactPointerEvent): void => {
    if (movable === null || e.button > 0 || press.current) return;
    const sq = locate(e);
    if (sq === null) return;
    if (mine(sq)) {
      press.current = { sq, x: e.clientX, y: e.clientY, was: picked === sq, moved: false, id: e.pointerId };
      setPicked(sq);
      try {
        box.current!.setPointerCapture(e.pointerId);
      } catch {
        /* con trỏ đã nhả */
      }
    } else tap(sq);
  };
  const moving = (e: ReactPointerEvent): void => {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    if (!p.moved && Math.hypot(e.clientX - p.x, e.clientY - p.y) < 8) return;
    p.moved = true;
    const b = box.current!.getBoundingClientRect();
    setDrag({ sq: p.sq, x: ((e.clientX - b.left) / b.width) * 900 - 50, y: ((e.clientY - b.top) / b.height) * 1000 - 50 });
  };
  const up = (e: ReactPointerEvent): void => {
    const p = press.current;
    if (!p || p.id !== e.pointerId) return;
    press.current = null;
    setDrag(null);
    if (p.moved) {
      const to = locate(e);
      if (to !== null && to !== p.sq) go(p.sq, to);
    } else if (p.was) setPicked(null);
  };
  const cancel = (): void => {
    press.current = null;
    setDrag(null);
  };

  const keys = (e: KeyboardEvent): void => {
    const step: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    const d = step[e.key];
    if (!d) return;
    e.preventDefault();
    const s = flip ? -1 : 1;
    const r = Math.min(9, Math.max(0, rowOf(focus) + d[0] * s));
    const c = Math.min(8, Math.max(0, colOf(focus) + d[1] * s));
    setFocus(sqOf(r, c));
    box.current?.querySelector<HTMLElement>(`[data-sq="${sqOf(r, c)}"]`)?.focus();
  };

  const describePoint = (sq: number): string => {
    const [c, r] = view(sq);
    const pc = pos.squares[sq]!;
    const where = `cột ${9 - c} hàng ${10 - r}`;
    const extra = targets.includes(sq) ? ', đi được tới đây' : picked === sq ? ', đang chọn' : '';
    return `${pc ? pieceLabel(pc) : 'Trống'}, ${where}${extra}`;
  };

  const lastPly = moves.length - 1;
  return (
    <div className="board" ref={box} onPointerDown={down} onPointerMove={moving} onPointerUp={up} onPointerCancel={cancel}
      role="group" aria-label={label} onKeyDown={keys}>
      <Grid look={look} flip={flip} />
      {last !== null && <span className="cell trail" style={place(srcOf(last))} />}
      {marks.map((sq) => <span key={`m${sq}`} className="cell mark" style={place(sq)} />)}
      {pieces.map((p) => {
        // Quân vừa bị ăn mờ dần dưới quân đang trượt tới
        if (p.gone >= 0 && p.gone !== lastPly) return null;
        const held = drag?.sq === p.sq && p.gone < 0;
        const top = flip ? RED : BLACK;
        const cls = ['cell', 'piece'];
        if (p.gone >= 0) cls.push('gone');
        else if (held) cls.push('held');
        else if (last !== null && dstOf(last) === p.sq) cls.push('moved');
        if (p.gone < 0 && picked === p.sq) cls.push('picked');
        if (p.gone < 0 && checked !== null && (p.pc & 7) === 0 && (p.pc >> 4 ? BLACK : RED) === checked) cls.push('checked');
        const style = held ? { transform: `translate(${drag.x}%, ${drag.y}%) scale(1.14)` } : place(p.sq);
        return (
          <span key={p.id} className={cls.join(' ')} style={style}>
            <PieceFace pc={p.pc} look={look} turned={(turnTop || look === 'icon') && (p.pc >> 4 ? BLACK : RED) === top} />
          </span>
        );
      })}
      {showMoves && targets.map((sq) => (
        <span key={`t${sq}`} className={pos.squares[sq] ? 'cell target hit' : 'cell target'} style={place(sq)} />
      ))}
      {hint !== null && (
        <>
          <span className="cell hint from" style={place(srcOf(hint))} />
          <span className="cell hint" style={place(dstOf(hint))} />
        </>
      )}
      <div className="points">
        {SQUARES.map((sq) => (
          <button key={sq} type="button" className="cell point" data-sq={sq} style={place(sq)} aria-label={describePoint(sq)}
            tabIndex={sq === focus ? 0 : -1} onFocus={() => setFocus(sq)} onClick={() => movable !== null && tap(sq)} />
        ))}
      </div>
    </div>
  );
}
