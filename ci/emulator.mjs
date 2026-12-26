// Thử app trên máy ảo Android bằng chạm thật (adb input), đọc trạng thái qua WebView.
// Dùng: node --experimental-strip-types ci/emulator.mjs <API> <đường dẫn APK debug>
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { _android as android } from 'playwright-core';
import { LEVELS, Player } from '../packages/engine/src/index.ts';
import { Game, moveToText, textToMove } from '../packages/rules/src/index.ts';

const [api, apk] = process.argv.slice(2);
const PKG = 'com.VexoLabs.KyDai.thu';
const ACT = `${PKG}/com.VexoLabs.KyDai.MainActivity`;
mkdirSync('out', { recursive: true });
const adb = (...a) => execFileSync('adb', a, { encoding: 'utf8', maxBuffer: 1 << 28 });
const sh = (c) => adb('shell', c).trim();
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shot = (name) => writeFileSync(`out/api${api}_${name}.png`, execFileSync('adb', ['exec-out', 'screencap', '-p'], { maxBuffer: 1 << 28 }));
const report = [];
const note = (s) => { report.push(s); console.log(s); };
const until = async (f, what, ms = 30000) => {
  const t = Date.now();
  while (Date.now() - t < ms) {
    const v = await f();
    if (v) return v;
    await sleep(120);
  }
  shot('loi');
  throw new Error(`Chờ quá lâu: ${what}`);
};

adb('install', '-r', '-g', apk);
sh('svc wifi disable; svc data disable'); // app phải chạy được khi không có mạng
sh('logcat -c || true');
sh('settings put system screen_off_timeout 1800000');
note(`Android API ${sh('getprop ro.build.version.sdk')}, WebView ${sh("dumpsys package com.google.android.webview | grep -m1 versionName || true")}`);
const launch = () => sh(`am start -W -n ${ACT}`);
launch();
await sleep(9000);
shot('mo-app');

let device = null;
let page = null;
if (Number(api) <= 27) {
  // Máy ảo Android 8 có WebView quá cũ và không cập nhật được: phải thấy trang hướng dẫn, không phải màn hình trắng
  await until(() => {
    sh('uiautomator dump /sdcard/ui.xml >/dev/null 2>&1 || true');
    return /Cần cập nhật/.test(sh('cat /sdcard/ui.xml || true'));
  }, 'trang hướng dẫn cập nhật WebView', 60000);
  note('Đạt: WebView cũ thì hiện trang hướng dẫn cập nhật');
} else {
  [device] = await android.devices();
  device.setDefaultTimeout(60000);
  const wv = await device.webView({ pkg: PKG });
  page = await wv.page();
  await play();
}
await finish();

async function play() {
  const { width, height } = await page.evaluate(() => ({ width: innerWidth, height: innerHeight }));
  // Đo độ lệch giữa điểm chạm thật và tọa độ trong trang (thanh trạng thái, viền)
  const size = /(\d+)x(\d+)\s*$/.exec(sh('wm size'))?.slice(1).map(Number);
  await page.evaluate(() => {
    const stop = (e) => { e.stopPropagation(); e.preventDefault(); };
    window.addEventListener('pointerdown', (e) => { window.__at = [e.clientX, e.clientY]; stop(e); }, { capture: true, once: true });
    window.addEventListener('click', stop, { capture: true, once: true });
  });
  const px = [Math.round(size[0] / 2), Math.round(size[1] / 2)];
  sh(`input tap ${px[0]} ${px[1]}`);
  const at = await until(() => page.evaluate(() => window.__at ?? null), 'đo điểm chạm');
  const dpr = await page.evaluate(() => devicePixelRatio);
  const off = [px[0] - at[0] * dpr, px[1] - at[1] * dpr];
  await sleep(400);
  note(`Màn hình ${size.join('x')}, trang ${width}x${height}, dpr ${dpr}, lệch ${off.map(Math.round)}`);
  const tap = (x, y) => sh(`input tap ${Math.round(x * dpr + off[0])} ${Math.round(y * dpr + off[1])}`);

  const press = async (name, scope = page) => {
    const b = scope.getByRole('button', { name }).first();
    await b.waitFor({ timeout: 20000 });
    await b.scrollIntoViewIfNeeded();
    const r = await b.boundingBox();
    tap(r.x + r.width / 2, r.y + r.height / 2);
    await sleep(350);
  };
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('kydai.session') ?? 'null'));
  const move = async (mv) => {
    const b = await page.locator('.play-board .board').boundingBox();
    for (const t of /^([a-i]\d+)([a-i]\d+)$/.exec(mv).slice(1)) {
      tap(b.x + (('abcdefghi'.indexOf(t[0]) + 0.5) * b.width) / 9, b.y + ((10 - Number(t.slice(1)) + 0.5) * b.height) / 10);
      await sleep(90);
    }
  };

  // Bàn cờ phải nằm trọn trong màn hình, không bị thanh hệ thống che
  shot('chinh');
  await press('Đấu với máy');
  await page.getByRole('radio', { name: 'Tập chơi' }).evaluate((e) => e.click());
  shot('chon-muc');
  await press('Vào ván');
  shot('vao-van');
  const inset = await page.evaluate(() => {
    const b = document.querySelector('.actions').getBoundingClientRect();
    const t = document.querySelector('.topbar').getBoundingClientRect();
    return { top: t.top, bottom: innerHeight - b.bottom };
  });
  note(`Lề trên ${inset.top.toFixed(1)}, lề dưới ${inset.bottom.toFixed(1)}`);

  const brain = new Player(() => 0.4);
  let n = 0;
  let mid = false;
  for (;;) {
    const s = await until(async () => {
      if (await page.getByRole('dialog').count()) return 'xong';
      const x = await saved();
      return (!x && n === 0) || (x && x.moves.length % 2 === 0 && x.moves.length >= n) ? x ?? { moves: [] } : null;
    }, 'lượt của người chơi', 60000);
    if (s === 'xong') break;
    const g = new Game(s.startFen, s.moves.map(textToMove));
    const c = brain.choose(g.startFen, g.moves, { ...LEVELS[5], book: false, limits: { nodes: 80000 } });
    n = s.moves.length + 1;
    assert(n < 240, 'ván quá dài');
    await sleep(120);
    await move(moveToText(c.move));
    await until(async () => (await page.getByRole('dialog').count()) || ((await saved())?.moves.length ?? 0) >= n, `nước ${moveToText(c.move)}`);
    if (!mid && n > 10) {
      mid = true;
      shot('giua-van');
      // Chuyển app xuống nền 30 giây rồi quay lại
      const before = await until(async () => { const x = await saved(); return x && x.moves.length % 2 === 0 ? x : null; }, 'máy đáp', 60000);
      sh('input keyevent KEYCODE_HOME');
      await sleep(30000);
      launch();
      await sleep(1500);
      assert.deepEqual((await saved()).moves, before.moves);
      note('Đạt: xuống nền 30 giây rồi quay lại, ván còn nguyên');
    }
  }
  const text = await page.getByRole('dialog').innerText();
  assert.match(text, /Bạn thắng/i);
  await sleep(500);
  shot('ket-qua');
  note(`Đạt: chạm tay thật, thắng máy sau ${n} lượt (${text.split('\n').filter(Boolean)[1]})`);

  // Nút lùi: đóng bảng, hỏi trước khi rời ván, rồi về màn hình chính
  sh('input keyevent KEYCODE_BACK');
  await until(async () => !(await page.getByRole('dialog').count()), 'nút lùi đóng bảng');
  sh('input keyevent KEYCODE_BACK');
  await until(() => page.getByRole('button', { name: 'Học luật' }).count(), 'nút lùi về màn hình chính');

  // Mức cao nhất: đo thời gian nghĩ
  await press('Đấu với máy');
  await page.getByRole('radio', { name: 'Cao thủ' }).evaluate((e) => e.click());
  await press('Vào ván');
  await move('a1a2'); // ra khỏi sách khai cuộc
  const t0 = Date.now();
  await until(async () => (await saved())?.moves.length === 2, 'Cao thủ đáp', 40000);
  note(`Cao thủ nghĩ ${((Date.now() - t0) / 1000).toFixed(1)} giây`);
  sh('input keyevent KEYCODE_BACK');
  await until(() => page.getByRole('dialog').count(), 'nút lùi hỏi trước khi rời ván');
  await sleep(400);
  shot('roi-van');
  await press('Rời ván', page.getByRole('dialog'));

  // Các màn còn lại, sáng và tối
  for (const dark of [false, true]) {
    sh(`cmd uimode night ${dark ? 'yes' : 'no'}`);
    await sleep(1200);
    const k = dark ? 'toi' : 'sang';
    assert.equal(await page.evaluate(() => document.documentElement.dataset.theme), dark ? 'dark' : 'light', 'giao diện phải đổi sáng/tối theo máy');
    await press('Vào lại ván');
    await sleep(500);
    shot(`van-${k}`);
    sh('input keyevent KEYCODE_BACK');
    await sleep(500);
    await press('Rời ván', page.getByRole('dialog'));
    await press('Học luật');
    shot(`hoc-${k}`);
    await press('Mã');
    await sleep(400);
    shot(`bai-${k}`);
    sh('input keyevent KEYCODE_BACK');
    await sleep(500);
    sh('input keyevent KEYCODE_BACK');
    await sleep(500);
    await press('Cài đặt');
    shot(`caidat-${k}`);
    sh('input keyevent KEYCODE_BACK');
    await sleep(500);
  }
  note('Đạt: đi qua mọi màn hình, sáng và tối');
}

async function finish() {
  await device?.close();
  if (Number(api) > 27) {
    // Tắt hẳn app rồi mở lại (máy đang ở nền tối): ván dở vẫn còn
    sh(`am force-stop ${PKG}`);
    launch();
    await sleep(6000);
    shot('mo-lai');
  }
  const log = adb('logcat', '-d');
  writeFileSync(`out/api${api}_logcat.txt`, log);
  const bad = log.split('\n').filter((l) => /FATAL EXCEPTION|ANR in com\.VexoLabs|Fatal signal.*VexoLabs|Capacitor\/Console.*(Uncaught|E Capacitor)/.test(l));
  if (bad.length) throw new Error(`Logcat có lỗi:\n${bad.slice(0, 10).join('\n')}`);
  note('Đạt: logcat không có crash hay ANR');
  writeFileSync(`out/api${api}_bao-cao.txt`, report.join('\n') + '\n');
  process.exit(0);
}
