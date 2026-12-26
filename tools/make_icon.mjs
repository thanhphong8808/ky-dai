// Vẽ icon app từ quân Tướng đỏ. Chạy: CHROME=<đường dẫn chrome> node --experimental-strip-types tools/make_icon.mjs
import { mkdirSync, writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';
import { GLYPHS } from '../apps/web/src/board/glyphs.ts';

const RES = 'apps/android/android/app/src/main/res';
const g = GLYPHS['帥'];
const wood = `<rect width="108" height="108" fill="#dca94f"/>
  <path d="M-5 14C20 8 45 20 70 14S100 10 115 16M-5 88C25 80 50 96 78 88S100 84 115 90M-5 40C10 36 22 44 34 40M76 66C88 60 100 70 115 64" fill="none" stroke="#b9822d" stroke-width="2.4" opacity=".4"/>
  <path d="M0 54H108M54 0V108M0 12H108M0 96H108M12 0V108M96 0V108M54 54L96 96M54 54L12 96M54 54L96 12M54 54L12 12" fill="none" stroke="#4b2d12" stroke-width="1.5"/>`;
const piece = (r) => `<circle cx="54" cy="${54 + r * 0.09}" r="${r}" fill="#5d3a12" opacity=".55"/>
  <circle cx="54" cy="${54 + r * 0.05}" r="${r}" fill="#a87a33"/><circle cx="54" cy="${54 - r * 0.03}" r="${r}" fill="#f6e2b3"/>
  <circle cx="54" cy="${54 - r * 0.03}" r="${r * 0.85}" fill="none" stroke="#a8201a" stroke-width="${r * 0.06}"/>
  <path d="${g}" transform="translate(54 ${54 - r * 0.03}) scale(${(r * 1.36) / 100})" fill="#a8201a"/>`;
const svg = (body) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108" width="100%" height="100%">${body}</svg>`;

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
async function png(path, size, body) {
  const page = await browser.newPage({ viewport: { width: size, height: size } });
  await page.setContent(`<style>*{margin:0}svg{display:block}</style>${svg(body)}`);
  await page.screenshot({ path, omitBackground: true });
  await page.close();
}
for (const [d, k] of Object.entries({ mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 })) {
  mkdirSync(`${RES}/mipmap-${d}`, { recursive: true });
  await png(`${RES}/mipmap-${d}/ic_launcher_foreground.png`, 108 * k, piece(29));
  await png(`${RES}/mipmap-${d}/ic_launcher_background.png`, 108 * k, wood);
}
mkdirSync('docs/store', { recursive: true });
await png('docs/store/icon-512.png', 512, wood + piece(41));
await browser.close();

writeFileSync(`${RES}/drawable/ic_launcher_monochrome.xml`, `<?xml version="1.0" encoding="utf-8"?>
<!-- Tạo bằng tools/make_icon.mjs -->
<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="108dp" android:height="108dp" android:viewportWidth="108" android:viewportHeight="108">
    <path android:pathData="M54,25a29,29 0 1,0 0,58a29,29 0 1,0 0,-58z" android:strokeColor="#000000" android:strokeWidth="3.4"/>
    <group android:translateX="54" android:translateY="54" android:scaleX="0.38" android:scaleY="0.38">
        <path android:fillColor="#000000" android:pathData="${g}"/>
    </group>
</vector>
`);
