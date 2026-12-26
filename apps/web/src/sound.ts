/** Tiếng gỗ tổng hợp bằng WebAudio, không cần file âm thanh. */
import { settings } from './settings.ts';

let ctx: AudioContext | null = null;
let noise: AudioBuffer | null = null;

function audio(): AudioContext | null {
  if (!settings.get().sound || typeof AudioContext === 'undefined') return null;
  if (!ctx) {
    ctx = new AudioContext();
    noise = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate);
    const d = noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended') void ctx.resume();
  return ctx;
}

function knock(at: number, freq: number, gain: number, decay: number): void {
  const a = ctx!;
  const src = a.createBufferSource();
  src.buffer = noise;
  const band = a.createBiquadFilter();
  band.type = 'bandpass';
  band.frequency.value = freq * 2.6;
  band.Q.value = 3;
  const g = a.createGain();
  g.gain.setValueAtTime(gain, at);
  g.gain.exponentialRampToValueAtTime(0.0008, at + decay * 0.5);
  src.connect(band).connect(g).connect(a.destination);
  src.start(at);
  src.stop(at + decay);

  const osc = a.createOscillator();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(freq * 1.25, at);
  osc.frequency.exponentialRampToValueAtTime(freq, at + 0.03);
  const og = a.createGain();
  og.gain.setValueAtTime(gain * 0.7, at);
  og.gain.exponentialRampToValueAtTime(0.0008, at + decay);
  osc.connect(og).connect(a.destination);
  osc.start(at);
  osc.stop(at + decay);
}

export type Sound = 'move' | 'capture' | 'check' | 'tick' | 'win' | 'lose' | 'draw';

export function play(kind: Sound): void {
  try {
    const a = audio();
    if (!a) return;
    const t = a.currentTime + 0.005;
    switch (kind) {
      case 'move':
        return knock(t, 330, 0.5, 0.11);
      case 'capture':
        knock(t, 240, 0.7, 0.14);
        return knock(t + 0.055, 380, 0.35, 0.09);
      case 'check':
        knock(t, 330, 0.5, 0.11);
        knock(t + 0.1, 520, 0.4, 0.2);
        return knock(t + 0.2, 520, 0.4, 0.3);
      case 'tick':
        return knock(t, 900, 0.12, 0.04);
      case 'win':
        [392, 494, 587, 784].forEach((f, i) => knock(t + i * 0.11, f, 0.4, 0.4));
        return;
      case 'lose':
        [392, 330, 262].forEach((f, i) => knock(t + i * 0.16, f, 0.4, 0.4));
        return;
      case 'draw':
        [392, 392].forEach((f, i) => knock(t + i * 0.18, f, 0.35, 0.35));
    }
  } catch {
    /* máy không phát được âm thanh thì thôi */
  }
}
