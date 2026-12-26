import { load, save } from './storage.ts';
import { Store } from './store.ts';

export type PieceStyle = 'han' | 'viet' | 'icon';
export type Theme = 'auto' | 'light' | 'dark';
export type Facing = 'across' | 'turn' | 'fixed';

export interface Settings {
  pieces: PieceStyle;
  theme: Theme;
  sound: boolean;
  haptics: boolean;
  showMoves: boolean;
  /** Hai người một máy: quân Đen quay về phía người ngồi đối diện, xoay bàn theo lượt, hay giữ nguyên. */
  facing: Facing;
}

const DEFAULTS: Settings = {
  pieces: 'han', theme: 'auto', sound: true, haptics: true, showMoves: true, facing: 'across',
};

export const settings = new Store<Settings>({ ...DEFAULTS, ...load<Partial<Settings>>('settings', {}) });

export function change(patch: Partial<Settings>): void {
  settings.set({ ...settings.get(), ...patch });
  save('settings', settings.get());
}

export function applyTheme(): void {
  const { theme } = settings.get();
  let dark = theme === 'dark';
  // __night do vỏ Android đặt khi máy đổi sáng/tối lúc app đang mở
  if (theme === 'auto') dark = window.__night ?? (typeof matchMedia === 'function' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
}
