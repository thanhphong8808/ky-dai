import { LEVELS } from '@kydai/engine';
import { START_FEN, textToMove, type Move } from '@kydai/rules';
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { Board } from '../board/Board.tsx';
import { PieceFace } from '../board/pieces.tsx';
import { LESSONS } from '../learn/lessons.ts';
import { Session } from '../play/session.ts';
import { settings } from '../settings.ts';
import { load } from '../storage.ts';
import { useStore } from '../store.ts';

/** Ván biểu diễn ở màn hình chính: khai cuộc Pháo đầu đối Bình phong mã. */
const SHOW: Move[] = (
  'h3e3 h10g8 h1g3 i10h10 i1h1 b10c8 h1h7 c7c6 b1c3 b8a8 h7g7 a8a9 e4e5 g10e8 a1b1 a9g9 ' +
  'g7f7 g8h6 f7f5 g7g6 f5d5 a10b10 b1b10 c8b10 c3e4 g9g7'
).split(' ').map(textToMove);

const calm = (): boolean => typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

export function Home(p: {
  onBot: () => void; onLocal: () => void; onLearn: () => void; onSettings: () => void; onResume: () => void;
}): ReactElement {
  const { pieces: look } = useStore(settings);
  const [n, setN] = useState(() => (calm() ? 12 : 4));
  useEffect(() => {
    if (calm()) return;
    const t = setInterval(() => !document.hidden && setN((x) => (x >= SHOW.length + 2 ? 0 : x + 1)), 2200);
    return () => clearInterval(t);
  }, []);
  const moves = useMemo(() => SHOW.slice(0, n), [n]);
  const saved = useMemo(() => Session.saved(), []);
  const learned = useMemo(() => load<string[]>('learned', []).length, []);

  return (
    <main className="home">
      <div className="hero" aria-hidden="true">
        <div className="hero-board">
          <Board startFen={START_FEN} moves={moves} look={look} label="Ván biểu diễn" />
        </div>
        <p className="hero-name">{__APP__.name}</p>
      </div>
      <h1 className="sr">{__APP__.name}, cờ tướng</h1>
      <nav className="menu">
        {saved && (
          <button type="button" className="resume" onClick={p.onResume}>
            <strong>Vào lại ván đang đấu</strong>
            <span>
              {saved.mode === 'bot' ? `Với máy, mức ${LEVELS[saved.level - 1]!.name}` : 'Hai người một máy'}, {saved.count} lượt đã đi
            </span>
          </button>
        )}
        <Row pc={12} title="Đấu với máy" note="6 mức, từ tập chơi đến cao thủ" onClick={p.onBot} />
        <Row pc={8} title="Hai người một máy" note="Đặt điện thoại giữa hai người" onClick={p.onLocal} />
        <Row pc={14} title="Học luật" note={learned ? `Đã xong ${learned} trên ${LESSONS.length} bài` : `${LESSONS.length} bài, vừa đọc vừa đi quân`} onClick={p.onLearn} />
        <button type="button" className="menu-end" onClick={p.onSettings}>Cài đặt</button>
      </nav>
    </main>
  );
}

function Row({ pc, title, note, onClick }: { pc: number; title: string; note: string; onClick: () => void }): ReactElement {
  const { pieces: look } = useStore(settings);
  return (
    <button type="button" className="row" onClick={onClick}>
      <span className="row-piece"><PieceFace pc={pc} look={look} /></span>
      <span className="row-text">
        <strong>{title}</strong>
        <span>{note}</span>
      </span>
    </button>
  );
}
