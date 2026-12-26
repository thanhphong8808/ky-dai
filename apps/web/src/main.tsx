import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { AppRoot } from './app.tsx';
import { applyTheme, settings } from './settings.ts';
import './styles.css';

applyTheme();
settings.subscribe(applyTheme);
matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', applyTheme);
window.addEventListener('kydai-night', applyTheme);

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <AppRoot />
  </StrictMode>,
);
