import { Position, RED, moveToText, textToMove, textToSq, type Move } from '@kydai/rules';
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { Board } from '../board/Board.tsx';
import { PieceFace } from '../board/pieces.tsx';
import { buzz } from '../device.ts';
import { LESSONS, type Lesson } from '../learn/lessons.ts';
import { defend, lessonMoves, passTurn, reached, winning } from '../learn/solve.ts';
import { settings } from '../settings.ts';
import { play } from '../sound.ts';
import { load, save } from '../storage.ts';
import { useStore } from '../store.ts';
import { TopBar } from '../ui/bits.tsx';

export function LearnList({ onBack, onOpen }: { onBack: () => void; onOpen: (id: string) => void }): ReactElement {
  const { pieces: look } = useStore(settings);
  const done = useMemo(() => new Set(load<string[]>('learned', [])), []);
  return (
    <main className="page">
      <TopBar title="Học luật" onBack={onBack} />
      <ol className="lessons">
        {LESSONS.map((l) => (
          <li key={l.id}>
            <button type="button" className="row" onClick={() => onOpen(l.id)}>
              <span className="row-piece"><PieceFace pc={l.piece} look={look} /></span>
              <span className="row-text"><strong>{l.title}</strong><span>{l.about}</span></span>
              {done.has(l.id) && (
                <svg className="tick" viewBox="0 0 24 24" role="img" aria-label="Đã xong"><path d="M5 12.5l5 5L19.500 7" /></svg>
              )}
            </button>
          </li>
        ))}
      </ol>
    </main>
  );
}

type State = { fen: string; moves: Move[]; used: number; phase: 'do' | 'wrong' | 'done' | 'busy' };
const NO_MOVES: Move[] = [];

export function LessonScreen({ id, onBack, onOpen }: { id: string; onBack: () => void; onOpen: (id: string) => void }): ReactElement {
  const index = LESSONS.findIndex((l) => l.id === id);
  const lesson: Lesson = LESSONS[index]!;
  const { pieces: look, showMoves } = useStore(settings);
  const [step, setStep] = useState(0);
  const s = lesson.steps[step]!;
  const fresh = (n: number): State => {
    const x = lesson.steps[n]!;
    return { fen: x.fen, moves: NO_MOVES, used: 0, phase: x.goal.kind === 'read' ? 'done' : 'do' };
  };
  const [st, setSt] = useState<State>(() => fresh(0));
  const goal = s.goal;

  // Bài "Xem": tự chạy từng nước
  const [showing, setShowing] = useState(false);
  useEffect(() => {
    if (!showing || goal.kind !== 'show') return;
    const list = goal.moves.split(' ').map(textToMove);
    if (st.moves.length >= list.length) {
      setShowing(false);
      setSt((x) => ({ ...x, phase: 'done' }));
      return;
    }
    const t = setTimeout(() => {
      play('move');
      setSt((x) => ({ ...x, moves: list.slice(0, x.moves.length + 1), phase: 'busy' }));
    }, 750);
    return () => clearTimeout(t);
  }, [showing, st.moves, goal]);

  const pos = useMemo(() => {
    const p = new Position(st.fen);
    st.moves.forEach((m) => p.make(m));
    return p;
  }, [st.fen, st.moves]);
  const allowed = useMemo(
    () => (st.phase !== 'do' ? undefined : goal.kind === 'win' ? undefined : lessonMoves(pos.fen())),
    [pos, st.phase, goal.kind],
  );

  const finishStep = (next: Partial<State>): void => {
    play('win');
    buzz('end');
    setSt({ ...st, ...next, phase: 'done' });
    if (step === lesson.steps.length - 1) {
      const all = new Set(load<string[]>('learned', []));
      all.add(lesson.id);
      save('learned', [...all]);
    }
  };

  const onMove = (mv: Move): boolean => {
    const here = pos.fen();
    const moves = [...st.moves, mv];
    const used = st.used + 1;
    if (goal.kind === 'win') {
      const after = new Position(here);
      const good = winning(after, goal.within - st.used).includes(mv);
      after.make(mv);
      if (!good) {
        play('move');
        setSt({ ...st, moves, used, phase: 'wrong' });
      } else if (!after.hasLegalMove()) finishStep({ moves, used });
      else {
        play('check');
        setSt({ ...st, moves, used, phase: 'busy' });
        const reply = defend(after);
        setTimeout(() => {
          play('move');
          setSt((x) => (x.moves === moves ? { ...x, moves: [...moves, reply], phase: 'do' } : x));
        }, 700);
      }
      return true;
    }
    if (reached(goal, here, mv)) {
      finishStep({ moves, used });
      return true;
    }
    play('move');
    if (goal.kind === 'move' || (goal.kind !== 'read' && goal.kind !== 'show' && used >= goal.within)) {
      setSt({ ...st, moves, used, phase: 'wrong' });
      return true;
    }
    // Đen đứng yên: chờ quân trượt xong rồi trả lượt cho Đỏ
    setSt({ ...st, moves, used, phase: 'busy' });
    const after = new Position(here);
    after.make(mv);
    const fen = passTurn(after);
    setTimeout(() => setSt((x) => (x.moves === moves ? { fen, moves: NO_MOVES, used, phase: 'do' } : x)), 260);
    return true;
  };

  const retry = (): void => {
    setShowing(false);
    setSt(fresh(step));
  };
  const forward = (): void => {
    if (step < lesson.steps.length - 1) {
      setStep(step + 1);
      setSt(fresh(step + 1));
    } else if (index < LESSONS.length - 1) onOpen(LESSONS[index + 1]!.id);
    else onBack();
  };
  const isLast = step === lesson.steps.length - 1;
  // Bài chỉ đọc ở bước cuối cũng được tính là đã xong
  useEffect(() => {
    if (!isLast || st.phase !== 'done') return;
    const all = new Set(load<string[]>('learned', []));
    if (!all.has(lesson.id)) save('learned', [...all, lesson.id]);
  }, [isLast, st.phase, lesson.id]);

  const marks = goal.kind === 'reach' ? [textToSq(goal.at)] : goal.kind === 'move' && lesson.id === 'ban-co' ? [textToSq(goal.moves[0]!.slice(2))] : [];
  const feedback =
    st.phase === 'wrong' ? `Chưa đúng. ${s.tip ?? ''}`
    : st.phase === 'done' && goal.kind !== 'read' ? (goal.kind === 'show' ? 'Thế cờ lặp lần thứ 3, Đỏ bị xử thua.' : `Đúng rồi. ${s.done ?? ''}`)
    : 'within' in goal && goal.within > 1 && st.phase === 'do' ? `Còn ${goal.within - st.used} nước` : '';

  // Máy nhỏ: lời nhắc có thể nằm dưới mép, kéo nó vào tầm nhìn
  const note = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    const box = note.current?.parentElement;
    if (box) box.scrollTop = st.phase === 'wrong' || st.phase === 'done' ? box.scrollHeight : 0;
  }, [st.phase, step]);

  return (
    <main className="page lesson">
      <TopBar title={lesson.title} onBack={onBack}>
        <span className="steps" aria-label={`Bước ${step + 1} trên ${lesson.steps.length}`}>{step + 1}/{lesson.steps.length}</span>
      </TopBar>
      <div className="play-board">
        <Board key={`${step}`} startFen={st.fen} moves={st.moves} look={look} movable={st.phase === 'do' && goal.kind !== 'show' ? RED : null}
          onMove={onMove} showMoves={showMoves} marks={marks} allowed={allowed} checked={pos.isChecked() ? pos.side : null} />
      </div>
      <div className="lesson-text">
        <p>{s.text}</p>
        <p ref={note} className={st.phase === 'wrong' ? 'feedback bad' : 'feedback'} role="status" data-last={st.moves.length ? moveToText(st.moves[st.moves.length - 1]!) : ''}>{feedback}</p>
      </div>
      <footer className="page-foot">
        {st.phase === 'wrong' && <button type="button" className="primary" onClick={retry}>Thử lại</button>}
        {st.phase === 'done' && (
          <button type="button" className="primary" onClick={forward}>
            {!isLast ? 'Tiếp' : index < LESSONS.length - 1 ? `Bài sau: ${LESSONS[index + 1]!.title}` : 'Xong'}
          </button>
        )}
        {goal.kind === 'show' && st.phase === 'do' && !showing && <button type="button" className="primary" onClick={() => setShowing(true)}>Xem</button>}
        {(st.phase === 'do' || st.phase === 'busy') && goal.kind !== 'show' && (
          <button type="button" className="secondary" disabled={!st.used} onClick={retry}>Làm lại từ đầu</button>
        )}
      </footer>
    </main>
  );
}
