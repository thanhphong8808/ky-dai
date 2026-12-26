import { LEVELS } from '@kydai/engine';
import { BLACK, RED, type Side } from '@kydai/rules';
import { useMemo, useState, type ReactElement } from 'react';
import { PieceFace } from '../board/pieces.tsx';
import { Session, TIMES, type SessionOptions } from '../play/session.ts';
import { change, settings, type Facing } from '../settings.ts';
import { load, save } from '../storage.ts';
import { useStore } from '../store.ts';
import { Options, TopBar } from '../ui/bits.tsx';

interface Last { level: number; side: 'red' | 'black' | 'random'; time: string; localTime: string }

/** Quân đại diện cho sáu mức, từ Tốt lên Tướng. */
const RANK = [14, 9, 11, 13, 12, 8];

export function Setup({ mode, onBack, onStart }: {
  mode: 'bot' | 'local'; onBack: () => void; onStart: (o: SessionOptions) => void;
}): ReactElement {
  const [last, setLast] = useState<Last>(() => ({
    level: 2, side: 'red', time: 'none', localTime: 'none', ...load<Partial<Last>>('setup', {}),
  }));
  const { pieces: look, facing } = useStore(settings);
  const pending = useMemo(() => Session.saved(), []);
  const set = (p: Partial<Last>): void => setLast({ ...last, ...p });
  const level = LEVELS[last.level - 1]!;

  const go = (): void => {
    save('setup', last);
    const human: Side = last.side === 'red' ? RED : last.side === 'black' ? BLACK : Math.random() < 0.5 ? RED : BLACK;
    onStart({ mode, level: last.level, human: mode === 'bot' ? human : RED, time: mode === 'bot' ? last.time : last.localTime });
  };

  return (
    <main className="page">
      <TopBar title={mode === 'bot' ? 'Đấu với máy' : 'Hai người một máy'} onBack={onBack} />
      <div className="page-body">
        {mode === 'bot' && (
          <>
            <section>
              <h2>Trình độ của máy</h2>
              <div className="ranks" role="radiogroup" aria-label="Trình độ của máy">
                {LEVELS.map((l) => (
                  <button key={l.id} type="button" role="radio" aria-checked={l.id === last.level} aria-label={l.name}
                    className="rank" onClick={() => set({ level: l.id })}>
                    <PieceFace pc={RANK[l.id - 1]!} look={look} />
                  </button>
                ))}
              </div>
              <p className="rank-name"><strong>{level.name}</strong> {level.hint}</p>
            </section>
            <section>
              <h2>Bạn cầm quân</h2>
              <Options name="Bạn cầm quân" value={last.side} onChange={(side) => set({ side })}
                list={[
                  { value: 'red', label: 'Đỏ', note: 'Đi trước' },
                  { value: 'black', label: 'Đen', note: 'Đi sau' },
                  { value: 'random', label: 'Bốc thăm' },
                ]} />
            </section>
          </>
        )}
        {mode === 'local' && (
          <section>
            <h2>Cách ngồi</h2>
            <Options<Facing> name="Cách ngồi" wide value={facing} onChange={(f) => change({ facing: f })}
              list={[
                { value: 'across', label: 'Ngồi đối diện', note: 'Quân bên kia quay về phía họ' },
                { value: 'turn', label: 'Chuyền tay', note: 'Bàn tự xoay theo lượt' },
                { value: 'fixed', label: 'Ngồi cùng phía', note: 'Bàn giữ nguyên' },
              ]} />
          </section>
        )}
        <section>
          <h2>Thời gian mỗi bên</h2>
          <Options name="Thời gian mỗi bên" value={mode === 'bot' ? last.time : last.localTime}
            onChange={(t) => set(mode === 'bot' ? { time: t } : { localTime: t })}
            list={TIMES.map((t) => ({ value: t.id, label: t.base ? `${t.base / 60000} phút` : 'Không tính giờ', note: t.inc ? `cộng ${t.inc / 1000} giây` : 'nghĩ thoải mái' }))} />
        </section>
      </div>
      <footer className="page-foot">
        {pending && <p>Ván đang đấu dở sẽ được thay bằng ván mới.</p>}
        <button type="button" className="primary" onClick={go}>Vào ván</button>
      </footer>
    </main>
  );
}
