import type { ReactElement } from 'react';
import { PieceFace } from '../board/pieces.tsx';
import { change, settings, type PieceStyle, type Theme } from '../settings.ts';
import { play } from '../sound.ts';
import { useStore } from '../store.ts';
import { Options, Toggle, TopBar } from '../ui/bits.tsx';

const LOOKS: { value: PieceStyle; label: string; note: string }[] = [
  { value: 'han', label: 'Chữ Hán', note: 'Như bộ cờ gỗ' },
  { value: 'viet', label: 'Chữ Việt', note: 'Đọc được ngay' },
  { value: 'icon', label: 'Hướng đi', note: 'Dành cho người mới' },
];

export function SettingsScreen({ onBack }: { onBack: () => void }): ReactElement {
  const s = useStore(settings);
  return (
    <main className="page">
      <TopBar title="Cài đặt" onBack={onBack} />
      <div className="page-body">
        <section>
          <h2>Mặt quân cờ</h2>
          <div className="looks" role="radiogroup" aria-label="Mặt quân cờ">
            {LOOKS.map((l) => (
              <button key={l.value} type="button" role="radio" aria-checked={s.pieces === l.value} className="look" onClick={() => change({ pieces: l.value })}>
                <span className="look-set">
                  {[8, 11, 21].map((pc) => <PieceFace key={pc} pc={pc} look={l.value} />)}
                </span>
                <span className="look-text"><strong>{l.label}</strong>{l.note}</span>
              </button>
            ))}
          </div>
        </section>
        <section>
          <h2>Màu nền</h2>
          <Options<Theme> name="Màu nền" value={s.theme} onChange={(theme) => change({ theme })}
            list={[{ value: 'auto', label: 'Theo máy' }, { value: 'light', label: 'Sáng' }, { value: 'dark', label: 'Tối' }]} />
        </section>
        <section>
          <h2>Khi chơi</h2>
          <Toggle label="Tiếng quân cờ" on={s.sound} onChange={(sound) => { change({ sound }); if (sound) play('move'); }} />
          <Toggle label="Rung nhẹ" on={s.haptics} onChange={(haptics) => change({ haptics })} />
          <Toggle label="Hiện nước đi được" note="Chấm các điểm quân đang chọn tới được" on={s.showMoves} onChange={(showMoves) => change({ showMoves })} />
        </section>
        <p className="credits">
          {__APP__.name} {__APP__.version}. Luật theo Luật Cờ Tướng Việt Nam 2004. Phông chữ Phudu, Be Vietnam Pro và LXGW WenKai TC, giấy phép SIL OFL 1.1.
        </p>
      </div>
    </main>
  );
}
