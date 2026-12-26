import { readFileSync } from 'node:fs';
import type { CapacitorConfig } from '@capacitor/cli';

const app = JSON.parse(readFileSync(new URL('../../app.config.json', `file://${process.cwd()}/`), 'utf8')) as {
  name: string;
  applicationId: string;
};

const config: CapacitorConfig = {
  appId: app.applicationId,
  appName: app.name,
  webDir: '../web/dist',
  backgroundColor: '#1c3a2c',
  android: {
    // WebView cũ hơn mức này thì mở trang hướng dẫn cập nhật thay vì màn hình trắng
    minWebViewVersion: 88,
  },
  server: { errorPath: 'webview-cu.html' },
  plugins: {
    SystemBars: { insetsHandling: 'css', initialViewportFitValueHint: 'cover', style: 'DARK' },
  },
};
export default config;
