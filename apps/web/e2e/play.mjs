// Chơi thật trên trình duyệt: chạm, kéo thả, trọn ván đến chiếu hết, đi lại, gợi ý, hòa, xin thua, hết giờ, lặp nước, vào lại.
import assert from 'node:assert/strict';
import { chromium } from '@playwright/test';
import { preview } from 'vite';
import { LEVELS, Player } from '../../../packages/engine/src/index.ts';
import { Game, START_FEN, moveToText, textToMove } from '../../../packages/rules/src/index.ts';

const base = process.env.KYDAI_URL ?? 'http://localhost:4198/';
const server = process.env.KYDAI_URL ? null : await preview({ root: 'apps/web', preview: { port: 4198, strictPort: true }, logLevel: 'error' });
const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const errors = [];
let passed = 0;

async function open(prep = {}, opts = {}) {
  const ctx = await browser.newContext({ viewport: { width: 412, height: 915 }, hasTouch: true, ...opts });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  // Chỉ nạp dữ liệu ở lần mở đầu, để thử được việc tải lại trang
  await page.addInitScript((s) => {
    if (sessionStorage.getItem('x')) return;
    sessionStorage.setItem('x', '1');
    for (const [k, v] of Object.entries(s)) localStorage.setItem('kydai.' + k, JSON.stringify(v));
  }, prep);
  await page.goto(base);
  const btn = (n) => page.getByRole('button', { name: n, exact: false }).first();
  const point = async (t, flip = false) => {
    const b = await page.locator('.play-board .board').boundingBox();
    let c = 'abcdefghi'.indexOf(t[0]);
    let r = 10 - Number(t.slice(1));
    if (flip) [c, r] = [8 - c, 9 - r];
    return [b.x + ((c + 0.5) * b.width) / 9, b.y + ((r + 0.5) * b.height) / 10];
  };
  const split = (mv) => /^([a-i]\d+)([a-i]\d+)$/.exec(mv).slice(1);
  const move = async (mv, flip) => {
    for (const t of split(mv)) await page.touchscreen.tap(...(await point(t, flip)));
  };
  const drag = async (mv) => {
    const [a, b] = split(mv);
    const [x, y] = await point(a);
    const [u, v] = await point(b);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move((x + u) / 2, (y + v) / 2, { steps: 4 });
    await page.mouse.move(u, v, { steps: 4 });
    await page.mouse.up();
  };
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('kydai.session') ?? 'null'));
  const until = async (f, what, ms = 20000) => {
    const t = Date.now();
    while (Date.now() - t < ms) {
      const v = await f();
      if (v) return v;
      await page.waitForTimeout(40);
    }
    throw new Error(`Chờ quá lâu: ${what}`);
  };
  return { ctx, page, btn, move, drag, saved, until, status: () => page.locator('.status').innerText() };
}
async function test(name, f) {
  if (process.env.ONLY && !name.includes(process.env.ONLY)) return;
  const t = Date.now();
  try {
    await f();
    passed++;
    console.log(`  đạt  ${name} (${((Date.now() - t) / 1000).toFixed(1)} giây)`);
  } catch (e) {
    errors.push(`${name}: ${e.message}`);
    console.log(`  HỎNG ${name}: ${e.message}`);
  }
}
const session = (o) => ({ v: 1, mode: 'local', level: 1, human: 0, time: 'none', botScore: 0, clocks: [0, 0], startFen: START_FEN, moves: [], ...o });

for (const side of ['red', 'black']) {
  await test(`trọn ván với máy, cầm ${side === 'red' ? 'Đỏ' : 'Đen'}, đến khi thắng`, async () => {
    const t = await open({ setup: { level: 1, side } });
    await t.btn('Đấu với máy').click();
    await t.btn('Vào ván').click();
    const brain = new Player(() => 0.4);
    const me = side === 'red' ? 0 : 1;
    let n = 0;
    for (;;) {
      const s = await t.until(async () => {
        if (await t.page.getByRole('dialog').count()) return 'xong';
        const x = await t.saved();
        return x && x.moves.length % 2 === me && x.moves.length >= n ? x : null;
      }, 'lượt của người chơi');
      if (s === 'xong') break;
      const g = new Game(s.startFen, s.moves.map(textToMove));
      const c = brain.choose(g.startFen, g.moves, { ...LEVELS[5], book: false, limits: { nodes: 60000 } });
      n = s.moves.length + 1;
      await t.page.waitForTimeout(60); // chờ bàn cờ vẽ xong nước của máy
      assert(n < 300, 'ván quá dài');
      await t.move(moveToText(c.move), me === 1);
      await t.until(async () => ((await t.saved())?.moves.length ?? 999) >= n, `nước ${moveToText(c.move)} được ghi`);
    }
    assert.match(await t.page.getByRole('dialog').innerText(), /BẠN THẮNG|Bạn thắng/i);
    assert.match(await t.page.getByRole('dialog').innerText(), /chiếu hết|hết nước đi/);
    assert.equal(await t.saved(), null, 'ván xong thì không còn ván dở');
    await t.btn('Xem lại ván').click();
    await t.btn('Về đầu ván').click();
    await t.btn('Nước sau').click();
    assert.match(await t.status(), /^Đỏ đi/);
    await t.ctx.close();
  });
}

await test('kéo thả, nước sai luật bị từ chối, chọn lại quân', async () => {
  const t = await open();
  await t.btn('Hai người một máy').click();
  await t.btn('Vào ván').click();
  await t.drag('h3e3');
  assert.deepEqual((await t.saved()).moves, ['h3e3']);
  await t.drag('h10h8'); // Mã không đi thẳng, lại vướng Pháo mình
  await t.move('h10h9');
  assert.equal((await t.saved()).moves.length, 1);
  await t.move('h3h4'); // Đỏ đi khi chưa tới lượt
  assert.equal((await t.saved()).moves.length, 1);
  await t.page.locator('.topbar h1').click();
  await t.move('b10c8');
  assert.equal((await t.saved()).moves.at(-1), 'b10c8');
  assert.match(await t.status(), /Đen đi Mã 2 tiến 3/);
  await t.ctx.close();
});

await test('đi lại và gợi ý khi đấu máy', async () => {
  const t = await open({ setup: { level: 2 } });
  await t.btn('Đấu với máy').click();
  await t.btn('Vào ván').click();
  await t.move('h3e3');
  await t.until(async () => (await t.saved())?.moves.length === 2, 'máy đáp');
  await t.btn('Gợi ý').click();
  await t.until(async () => /Gợi ý:/.test(await t.status()), 'gợi ý');
  assert.equal(await t.page.locator('.hint').count(), 2);
  await t.btn('Đi lại').click();
  assert.equal((await t.saved()).moves.length, 0);
  // Đi lại ngay lúc máy đang nghĩ: máy không được đi muộn
  await t.move('h1g3');
  await t.btn('Đi lại').click();
  await t.page.waitForTimeout(1500);
  assert.equal((await t.saved()).moves.length, 0);
  await t.move('b3e3');
  await t.until(async () => (await t.saved())?.moves.length === 2, 'máy đáp sau khi đi lại');
  await t.ctx.close();
});

await test('tải lại trang vẫn vào lại được ván, máy tự đi tiếp', async () => {
  const t = await open({ setup: { level: 4 } });
  await t.btn('Đấu với máy').click();
  await t.btn('Vào ván').click();
  await t.move('h3e3');
  await t.page.reload();
  await t.btn('Vào lại ván').click();
  await t.until(async () => (await t.saved())?.moves.length === 2, 'máy đi tiếp');
  await t.btn('Quay lại').click();
  await t.btn('Rời ván').click();
  await t.btn('Vào lại ván').click();
  assert.equal((await t.saved()).moves.length, 2);
  await t.ctx.close();
});

await test('chiếu mãi: cảnh báo ở lần 2, xử thua ở lần 3', async () => {
  const c = 'e5d5 d10e10 d5e5 e10d10'.split(' ');
  const t = await open({ session: session({ startFen: '3k5/9/9/9/9/4R4/9/9/9/5K3 w - - 0 1', moves: c.slice(0, 1) }) });
  await t.btn('Vào lại ván').click();
  for (const m of c.slice(1)) await t.move(m);
  assert.match(await t.status(), /lần 2.*Đỏ sẽ thua vì chiếu mãi/s);
  for (const m of c) await t.move(m);
  await t.until(() => t.page.getByRole('dialog').count(), 'bảng kết quả');
  const text = await t.page.getByRole('dialog').innerText();
  assert.match(text, /Đen thắng/i);
  assert.match(text, /Đỏ thua vì chiếu mãi/);
  await t.ctx.close();
});

await test('hết giờ thì thua, đồng hồ đứng khi rời app', async () => {
  const t = await open({ session: session({ time: '3+2', moves: ['h3e3'], clocks: [100000, 4000] }) });
  await t.btn('Vào lại ván').click();
  const clock = async () => (await t.page.locator('.strip.on .clock').innerText()).replace(',', '.');
  await t.page.waitForTimeout(700);
  await t.page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: true, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  const a = (await t.saved()).clocks[1];
  await t.page.waitForTimeout(1500);
  await t.page.evaluate(() => { Object.defineProperty(document, 'hidden', { value: false, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); });
  const b = Number(await clock()) * 1000;
  assert(Math.abs(a - b) < 350, `đồng hồ lệch ${a} và ${b}`);
  await t.until(() => t.page.getByRole('dialog').count(), 'bảng kết quả');
  assert.match(await t.page.getByRole('dialog').innerText(), /Đen hết giờ/);
  await t.ctx.close();
});

await test('cộng giờ sau mỗi nước, đồng hồ chạy sau nước đầu', async () => {
  const t = await open({ setup: { localTime: '3+2' } });
  await t.btn('Hai người một máy').click();
  await t.btn('Vào ván').click();
  await t.page.waitForTimeout(1200);
  assert.deepEqual(await t.page.locator('.clock').allInnerTexts(), ['3:00', '3:00']);
  await t.move('h3e3');
  await t.page.waitForTimeout(500);
  await t.move('h10g8');
  const [red, black] = (await t.saved()).clocks;
  assert(red > 179000 && red <= 180000 && black > 181000 && black < 181900, `${red} ${black}`);
  await t.ctx.close();
});

await test('cầu hòa và xin thua', async () => {
  const t = await open({ session: session({ moves: ['h3e3', 'b10c8'] }) });
  await t.btn('Vào lại ván').click();
  await t.btn('Cầu hòa').click();
  await t.btn('Đánh tiếp').click();
  await t.btn('Cầu hòa').click();
  await t.btn('Đồng ý hòa').click();
  await t.until(() => t.page.getByRole('dialog').count(), 'kết quả');
  assert.match(await t.page.getByRole('dialog').innerText(), /hòa/i);
  await t.btn('Đấu lại').click();
  await t.move('h3e3');
  assert.equal((await t.saved()).moves.length, 1);
  await t.btn('Xin thua').click();
  await t.page.getByRole('dialog').getByRole('button', { name: 'Xin thua' }).click();
  await t.until(() => t.page.getByRole('dialog').count(), 'kết quả');
  assert.match(await t.page.getByRole('dialog').innerText(), /Đỏ thắng[\s\S]*Đen xin thua/i);
  await t.ctx.close();
});

await test('dữ liệu lưu bị hỏng không làm sập app', async () => {
  const t = await open({ session: { v: 1, mode: 'bot', level: 99, human: 0, time: 'x', clocks: [1, 1], startFen: 'hỏng', moves: ['a1a9'] }, settings: { pieces: 'viet' }, learned: ['xe'] });
  assert(await t.btn('Đấu với máy').isVisible());
  assert.equal(await t.btn('Vào lại ván').count(), 0);
  await t.btn('Đấu với máy').click();
  await t.btn('Vào ván').click();
  await t.move('h3e3');
  assert.equal((await t.saved()).moves.length, 1);
  await t.ctx.close();
});

await test('học luật: làm hết cả 12 bài', async () => {
  const { LESSONS } = await import('../src/learn/lessons.ts');
  const { lessonMoves, passTurn, reached, fewest, winning } = await import('../src/learn/solve.ts');
  const { Position } = await import('../../../packages/rules/src/index.ts');
  const t = await open();
  await t.btn('Học luật').click();
  await t.btn('Bàn cờ').click();
  for (const l of LESSONS) {
    for (const s of l.steps) {
      const g = s.goal;
      if (g.kind === 'show') {
        await t.btn('Xem').click();
        await t.until(async () => /xử thua/.test(await t.page.locator('.feedback').innerText()), 'tự chạy xong', 12000);
      } else if (g.kind === 'move') await t.move(g.moves[0]);
      else if (g.kind === 'win') {
        let moves = [];
        for (let left = g.within; left > 0; left--) {
          const p = new Position(s.fen);
          for (const m of moves) p.make(textToMove(m));
          const best = moveToText(winning(p, left)[0]);
          await t.move(best);
          await t.page.waitForTimeout(1000);
          if (left > 1) moves = [...moves, best, await t.page.locator('.feedback').getAttribute('data-last')];
        }
      } else if (g.kind !== 'read') {
        let fen = s.fen;
        for (let left = g.within; left > 0; left--) {
          const pick = lessonMoves(fen).find((m) => {
            if (left === 1) return reached(g, fen, m);
            const p = new Position(fen);
            p.make(m);
            return fewest(g, passTurn(p), left - 1) === left - 1;
          });
          await t.move(moveToText(pick));
          const p = new Position(fen);
          p.make(pick);
          fen = passTurn(p);
          await t.page.waitForTimeout(450);
        }
      }
      const next = t.page.locator('.page-foot .primary');
      await t.until(async () => (await next.count()) && !/Thử lại|Xem/i.test(await next.innerText()), `${l.title}: ${s.text.slice(0, 40)}`, 6000);
      await next.click();
    }
  }
  assert.equal(await t.page.locator('.tick').count(), LESSONS.length);
  await t.ctx.close();
});

await browser.close();
await server?.close();
console.log(errors.length ? `\nHỎNG:\n${errors.join('\n')}` : `\nĐạt ${passed} bài kiểm tra trên trình duyệt`);
process.exit(errors.length ? 1 : 0);
