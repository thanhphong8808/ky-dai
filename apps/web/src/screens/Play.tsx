import { BLACK, RED, other, type Move, type Side } from '@kydai/rules';
import { useEffect, useMemo, useRef, useState, useSyncExternalStore, type ReactElement, type RefObject } from 'react';
import { Board } from '../board/Board.tsx';
import { PieceFace } from '../board/pieces.tsx';
import { keepAwake } from '../device.ts';
import { Session, captured, explain, type Snapshot } from '../play/session.ts';
import { settings } from '../settings.ts';
import { useStore } from '../store.ts';
import { Sheet, TopBar } from '../ui/bits.tsx';
import { Position } from '@kydai/rules';

type Panel = 'none' | 'moves' | 'resign' | 'draw' | 'leave' | 'result';

export function clockText(ms: number): string {
  const s = Math.ceil(ms / 1000);
  if (ms < 30_000) return (Math.floor(ms / 100) / 10).toFixed(1).replace('.', ',');
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

export function Play({ session, guard, onLeave, onAgain, onNew }: {
  session: Session;
  guard: RefObject<(() => boolean) | null>;
  onLeave: () => void;
  onAgain: () => void;
  onNew: () => void;
}): ReactElement {
  const g = useSyncExternalStore(session.subscribe, session.get);
  const prefs = useStore(settings);
  const [panel, setPanel] = useState<Panel>('none');
  /** Đang xem lại nước thứ mấy, null là xem thế hiện tại. */
  const [at, setAt] = useState<number | null>(null);
  const { options } = g;
  const bot = options.mode === 'bot';
  const total = g.moves.length;
  const over = g.result !== null;

  useEffect(() => {
    session.start();
    keepAwake(true);
    const vis = (): void => session.visible(!document.hidden);
    document.addEventListener('visibilitychange', vis);
    return () => {
      document.removeEventListener('visibilitychange', vis);
      keepAwake(false);
      session.stop();
    };
  }, [session]);

  useEffect(() => {
    if (!over) return;
    keepAwake(false);
    const t = setTimeout(() => setPanel('result'), 900);
    return () => clearTimeout(t);
  }, [over]);

  const leave = (): void => (over || !total ? onLeave() : setPanel('leave'));
  const handler = useRef<() => boolean>(() => false);
  handler.current = () => {
    if (panel !== 'none') setPanel('none');
    else if (at !== null && !over) setAt(null);
    else leave();
    return true;
  };
  useEffect(() => {
    guard.current = () => handler.current();
    return () => {
      guard.current = null;
    };
  }, [guard]);

  const shown = Math.min(at ?? total, total);
  const moves = useMemo(() => (shown === total ? g.moves : g.moves.slice(0, shown)), [g.moves, shown, total]);
  const pos = useMemo(() => {
    const p = new Position(g.startFen);
    moves.forEach((m) => p.make(m));
    return p;
  }, [g.startFen, moves]);
  const taken = useMemo(() => captured(g.startFen, pos.fen()), [g.startFen, pos]);

  const flip = bot ? options.human === BLACK : prefs.facing === 'turn' && !over && at === null ? g.side === BLACK : false;
  const bottom: Side = flip ? BLACK : RED;
  const top = other(bottom);
  const across = !bot && prefs.facing === 'across';
  const live = at === null && !over;
  const movable = live && session.isHumanTurn() ? g.side : null;

  const name = (s: Side): string => {
    if (!bot) return s === RED ? 'Bên Đỏ' : 'Bên Đen';
    return s === options.human ? 'Bạn' : `Máy, mức ${session.levelName()}`;
  };
  const strip = (s: Side): ReactElement => (
    <Strip side={s} name={name(s)} g={g} taken={taken[other(s)]} look={prefs.pieces}
      turned={across && s === top} live={live} note={bot && s !== options.human && g.thinking ? 'Đang nghĩ' : ''} />
  );

  const lastText = shown > 0 ? g.notations[shown - 1]!.full : null;
  const mover = shown > 0 ? (pos.side === RED ? 'Đen' : 'Đỏ') : '';
  let status: string;
  if (g.notice && live) status = g.notice;
  else if (g.hintText && live) status = `Gợi ý: ${g.hintText}`;
  else if (g.hinting) status = 'Đang tìm nước hay';
  else if (pos.isChecked() && live) status = `Chiếu! ${mover} vừa đi ${lastText}`;
  else if (lastText) status = `${mover} đi ${lastText}`;
  else status = bot && options.human === BLACK ? 'Máy đi trước' : 'Đỏ đi trước';

  return (
    <main className={bot ? 'play' : 'play local'}>
      <TopBar title={bot ? 'Đấu với máy' : 'Hai người một máy'} onBack={leave} />
      <div className="play-side top">{strip(top)}</div>
      <div className="play-board">
        <Board startFen={g.startFen} moves={moves} look={prefs.pieces} flip={flip} turnTop={across} movable={movable}
          onMove={(m: Move) => session.humanMove(m)} showMoves={prefs.showMoves} hint={live ? g.hint : null}
          checked={pos.isChecked() ? pos.side : null} />
      </div>
      <div className="play-side bottom">{strip(bottom)}</div>
      <p className={g.notice && live ? 'status warn' : 'status'} role="status">{status}</p>
      {at !== null || over ? (
        <div className="replay">
          <div className="replay-steps">
            <Nav label="Về đầu ván" d="M18 6l-7 6 7 6M7 6v12" off={shown === 0} go={() => setAt(0)} />
            <Nav label="Nước trước" d="M15 5l-8 7 8 7" off={shown === 0} go={() => setAt(shown - 1)} />
            <button type="button" className="replay-count" onClick={() => setPanel('moves')}>{shown} / {total}</button>
            <Nav label="Nước sau" d="M9 5l8 7-8 7" off={shown === total} go={() => setAt(shown + 1)} />
            <Nav label="Về cuối ván" d="M6 6l7 6-7 6M17 6v12" off={shown === total} go={() => setAt(over ? total : null)} />
          </div>
          {over ? (
            <button type="button" className="primary small" onClick={() => setPanel('result')}>Kết quả</button>
          ) : (
            <button type="button" className="primary small" onClick={() => setAt(null)}>Về ván đấu</button>
          )}
        </div>
      ) : (
        <nav className="actions" aria-label="Trong ván">
          <Action label="Đi lại" d="M8 5L4 9l4 4M4 9h10a5 5 0 010 10h-3" off={!g.canUndo} go={() => session.undo()} />
          {bot && <Action label="Gợi ý" d="M9 18h6M10 21h4M12 3a6 6 0 00-3.5 10.9V15h7v-1.1A6 6 0 0012 3z" off={movable === null || g.hinting} go={() => session.askHint()} />}
          <Action label="Xin thua" d="M6 21V4M6 5h11l-3 4 3 4H6" off={!total} go={() => setPanel('resign')} />
          <Action label="Cầu hòa" d="M5 9h14M5 15h14" off={!total || g.thinking} go={() => (bot ? session.offerDraw() : setPanel('draw'))} />
          <Action label="Biên bản" d="M7 4h10v16H7zM10 9h4M10 13h4" off={!total} go={() => setPanel('moves')} />
        </nav>
      )}
      <aside className="side-moves" aria-label="Biên bản">
        {total > 0 && <MoveList g={g} at={shown} pick={(n) => setAt(n === total && !over ? null : n)} />}
      </aside>
      {panel === 'moves' && (
        <Sheet title="Biên bản" onClose={() => setPanel('none')}>
          <MoveList g={g} at={shown} pick={(n) => { setAt(n === total && !over ? null : n); setPanel('none'); }} />
        </Sheet>
      )}
      {panel === 'resign' && (
        <Sheet title={bot ? 'Xin thua ván này?' : `${g.side === RED ? 'Đỏ' : 'Đen'} xin thua?`} onClose={() => setPanel('none')}>
          <Two yes="Xin thua" no="Đánh tiếp" onYes={() => { setPanel('none'); session.resign(); }} onNo={() => setPanel('none')} />
        </Sheet>
      )}
      {panel === 'draw' && (
        <Sheet title="Cả hai bên đồng ý hòa?" onClose={() => setPanel('none')}>
          <Two yes="Đồng ý hòa" no="Đánh tiếp" onYes={() => { setPanel('none'); session.offerDraw(); }} onNo={() => setPanel('none')} />
        </Sheet>
      )}
      {panel === 'leave' && (
        <Sheet title="Rời ván đấu?" onClose={() => setPanel('none')}>
          <p>Ván được giữ lại. Bạn vào lại từ màn hình chính lúc nào cũng được.</p>
          <Two yes="Rời ván" no="Ở lại" onYes={onLeave} onNo={() => setPanel('none')} />
        </Sheet>
      )}
      {panel === 'result' && g.result && (
        <Sheet title={verdict(g, bot)} onClose={() => setPanel('none')}>
          <p>{explain(g.result)}</p>
          <div className="stack">
            <button type="button" className="primary" onClick={onAgain}>Đấu lại</button>
            <button type="button" className="secondary" onClick={() => { setPanel('none'); setAt(total); }}>Xem lại ván</button>
            {bot && <button type="button" className="secondary" onClick={() => { setPanel('none'); setAt(null); session.undo(); }}>Đi lại nước cuối</button>}
            <button type="button" className="plain" onClick={onNew}>Đổi trình độ hoặc thời gian</button>
          </div>
        </Sheet>
      )}
    </main>
  );
}

function verdict(g: Snapshot, bot: boolean): string {
  const w = g.result!.winner;
  if (w === null) return 'Ván cờ hòa';
  if (bot) return w === g.options.human ? 'Bạn thắng' : 'Máy thắng';
  return w === RED ? 'Đỏ thắng' : 'Đen thắng';
}

function Strip({ side, name, note, g, taken, look, turned, live }: {
  side: Side; name: string; note: string; g: Snapshot; taken: number[]; look: 'han' | 'viet' | 'icon'; turned: boolean; live: boolean;
}): ReactElement {
  const timed = g.options.time !== 'none';
  const ms = g.clocks[side];
  const cls = ['strip'];
  if (live && g.side === side) cls.push('on');
  if (turned) cls.push('turned');
  return (
    <div className={cls.join(' ')}>
      <span className="strip-king"><PieceFace pc={side === RED ? 8 : 16} look={look} /></span>
      <span className="strip-name"><b>{name}</b>{note && <small className="thinking">{note}</small>}</span>
      <span className="strip-taken" aria-label={taken.length ? `Đã ăn ${taken.length} quân` : undefined}>
        {taken.map((pc, i) => <PieceFace key={i} pc={pc} look={look} />)}
      </span>
      {timed && <span className={ms < 30_000 ? 'clock low' : 'clock'} role="timer">{clockText(ms)}</span>}
    </div>
  );
}

function Action({ label, d, off, go }: { label: string; d: string; off: boolean; go: () => void }): ReactElement {
  return (
    <button type="button" className="action" disabled={off} onClick={go}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>
      {label}
    </button>
  );
}
function Nav({ label, d, off, go }: { label: string; d: string; off: boolean; go: () => void }): ReactElement {
  return (
    <button type="button" className="icon-btn" aria-label={label} disabled={off} onClick={go}>
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>
    </button>
  );
}
function Two({ yes, no, onYes, onNo }: { yes: string; no: string; onYes: () => void; onNo: () => void }): ReactElement {
  return (
    <div className="two">
      <button type="button" className="secondary" onClick={onYes}>{yes}</button>
      <button type="button" className="primary" onClick={onNo}>{no}</button>
    </div>
  );
}

function MoveList({ g, at, pick }: { g: Snapshot; at: number; pick: (n: number) => void }): ReactElement {
  const ref = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    ref.current?.scrollIntoView({ block: 'nearest' });
  }, [at]);
  const rows: ReactElement[] = [];
  const cell = (i: number): ReactElement => {
    const n = g.notations[i];
    if (!n) return <span />;
    return (
      <button type="button" ref={at === i + 1 ? ref : undefined} className={at === i + 1 ? 'mv on' : 'mv'} onClick={() => pick(i + 1)}>
        {n.full}
      </button>
    );
  };
  for (let i = 0; i < g.notations.length; i += 2) rows.push(<li key={i}><b>{i / 2 + 1}</b>{cell(i)}{cell(i + 1)}</li>);
  return <ol className="moves">{rows}</ol>;
}
