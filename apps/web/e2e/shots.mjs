// Chụp mọi màn hình ở 3 cỡ, sáng và tối. Dùng: node apps/web/e2e/shots.mjs [thư mục] [lọc theo tên]
import { mkdirSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { preview } from 'vite';

const dir = process.argv[2] ?? 'out/shots';
const only = process.argv[3];
mkdirSync(dir, { recursive: true });
const server = await preview({ root: 'apps/web', preview: { port: 4199, strictPort: true }, logLevel: 'error' });
const url = 'http://localhost:4199/';
const sq = (t) => (10 - Number(t.slice(1)) + 3) * 16 + 'abcdefghi'.indexOf(t[0]) + 3;
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const problems = [];

const SAVED = {
  v: 1, mode: 'bot', level: 4, human: 0, time: '10+5', botScore: 0, clocks: [312000, 24300],
  startFen: 'rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR w - - 0 1',
  moves: 'h3e3 h10g8 h1g3 i10h10 i1h1 b10c8 h1h7 c7c6 b1c3 b8a8 h7g7 a8a9 e3e7 c8e7 g7e7 g10e8 a1b1 f10e9'.split(' '),
};

async function shot(size, theme, name, prep, act) {
  if (only && !`${name}`.includes(only)) return;
  const [w, h] = size;
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, deviceScaleFactor: 2, colorScheme: theme, reducedMotion: 'reduce', hasTouch: w < 900 });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => problems.push(`${name}: ${e.message}`));
  page.on('console', (m) => m.type() === 'error' && problems.push(`${name}: ${m.text()}`));
  await page.addInitScript((s) => { for (const [k, v] of Object.entries(s)) localStorage.setItem('kydai.' + k, JSON.stringify(v)); }, prep);
  await page.goto(url);
  await page.evaluate(() => document.fonts.ready);
  const tap = (t) => page.locator(`[data-sq="${sq(t)}"]`).last().dispatchEvent('click');
  await act?.(page, tap);
  await page.waitForTimeout(350);
  // Không được có chữ tràn khung hay thanh cuộn ngang
  const over = await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1);
  if (over) problems.push(`${name} ${w}x${h}: tràn ngang`);
  await page.screenshot({ path: `${dir}/${name}_${w}x${h}_${theme}.png` });
  await ctx.close();
}

const click = (p, n) => p.getByRole('button', { name: n }).first().click();
const SCREENS = [
  ['home', {}],
  ['home-saved', { session: SAVED, learned: ['xe', 'phao'], settings: { pieces: 'viet' } }],
  ['setup-bot', { setup: { level: 5 } }, (p) => click(p, 'Đấu với máy')],
  ['setup-local', { session: SAVED }, (p) => click(p, 'Hai người một máy')],
  ['settings', {}, (p) => click(p, 'Cài đặt')],
  ['learn', { learned: ['xe', 'phao'] }, (p) => click(p, 'Học luật')],
  ['lesson', {}, async (p, tap) => { await click(p, 'Học luật'); await click(p, 'Mã'); await tap('c3'); }],
  ['lesson-wrong', { settings: { pieces: 'icon' } }, async (p, tap) => { await click(p, 'Học luật'); await click(p, 'Pháo'); await tap('b3'); await tap('c3'); }],
  ['play', { session: SAVED }, async (p, tap) => { await click(p, 'Vào lại ván'); await tap('e7'); }],
  ['play-icon', { session: { ...SAVED, time: 'none' }, settings: { pieces: 'icon' } }, async (p, tap) => { await click(p, 'Vào lại ván'); await tap('c3'); }],
  ['play-hint', { session: SAVED, settings: { pieces: 'viet' } }, async (p) => { await click(p, 'Vào lại ván'); await click(p, 'Gợi ý'); await p.waitForTimeout(2200); }],
  ['play-black', { session: { ...SAVED, human: 1, moves: SAVED.moves.slice(0, 13) } }, async (p) => { await click(p, 'Vào lại ván'); }],
  ['local', { session: { ...SAVED, mode: 'local' } }, (p) => click(p, 'Vào lại ván')],
  ['moves', { session: SAVED }, async (p) => { await click(p, 'Vào lại ván'); await p.getByRole('navigation').getByRole('button', { name: 'Biên bản' }).click(); }],
  ['replay', { session: SAVED }, async (p) => { await click(p, 'Vào lại ván'); await click(p, 'Biên bản'); await p.getByRole('dialog').getByRole('button', { name: 'Xe 2 tiến 6' }).click(); }],
  ['leave', { session: SAVED }, async (p) => { await click(p, 'Vào lại ván'); await click(p, 'Quay lại'); }],
  ['result', { session: SAVED }, async (p) => { await click(p, 'Vào lại ván'); await click(p, 'Xin thua'); await p.getByRole('dialog').getByRole('button', { name: 'Xin thua' }).click(); await p.waitForTimeout(1200); }],
];
for (const size of [[412, 915], [360, 640], [1280, 800]])
  for (const theme of ['light', 'dark']) for (const [name, prep, act] of SCREENS) await shot(size, theme, name, prep, act);
await browser.close();
await server.close();
console.log(problems.length ? `VẤN ĐỀ:\n${problems.join('\n')}` : 'Không có lỗi');
process.exit(problems.length ? 1 : 0);
