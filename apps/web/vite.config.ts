import { readFileSync } from 'node:fs';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

const app = JSON.parse(readFileSync(new URL('../../app.config.json', import.meta.url), 'utf8')) as Record<string, string>;

export default defineConfig(({ mode }) => {
  const single = mode === 'single'; // một file HTML duy nhất, để xem thử nhanh
  return {
    base: './',
    define: { __APP__: JSON.stringify(app), __SINGLE__: JSON.stringify(single) },
    plugins: [
      react(),
      { name: 'ten-app', transformIndexHtml: (html: string) => html.replaceAll('%APP_NAME%', app.name!) },
      ...(single ? [viteSingleFile()] : []),
    ],
    worker: { format: 'es' as const },
    build: {
      target: 'chrome88',
      outDir: single ? 'dist-single' : 'dist',
      assetsInlineLimit: single ? 100_000_000 : 0,
      emptyOutDir: true,
    },
  };
});
