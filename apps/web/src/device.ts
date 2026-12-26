/** Các tính năng của điện thoại: rung, giữ màn hình sáng, nút lùi. Trên web tự bỏ qua nếu không có. */
import { App } from '@capacitor/app';
import { KeepAwake } from '@capacitor-community/keep-awake';
import { Capacitor } from '@capacitor/core';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';
import { settings } from './settings.ts';

const quiet = (p: Promise<unknown>): void => void p.catch(() => undefined);

export function buzz(kind: 'move' | 'capture' | 'end'): void {
  if (!settings.get().haptics) return;
  if (kind === 'end') quiet(Haptics.notification({ type: NotificationType.Success }));
  else quiet(Haptics.impact({ style: kind === 'move' ? ImpactStyle.Light : ImpactStyle.Medium }));
}

export function keepAwake(on: boolean): void {
  quiet(on ? KeepAwake.keepAwake() : KeepAwake.allowSleep());
}

/** Trả về true nếu app đã tự xử lý nút lùi, false thì thoát app. */
export function onBack(handler: () => boolean): () => void {
  if (!Capacitor.isNativePlatform()) return () => undefined;
  const sub = App.addListener('backButton', () => {
    if (!handler()) quiet(App.exitApp());
  });
  return () => quiet(sub.then((s) => s.remove()));
}
