import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { MotionConfig } from 'framer-motion';
import lobbyStyles from './themes/lobby-bubbles.css?inline';
import { getTheme } from './themes/ThemePicker.jsx';

// A tab left open during a deploy may still reference a deleted route chunk.
window.addEventListener('vite:preloadError', event => {
  const key = 'quizblitz-last-chunk-reload';
  try {
    const lastReload = Number(sessionStorage.getItem(key) || 0);
    if (Date.now() - lastReload < 30000) return;
    sessionStorage.setItem(key, String(Date.now()));
  } catch {
    return;
  }
  event.preventDefault();
  window.location.reload();
});

const theme = getTheme();
const appModule = theme === 'arcade'
  ? import('./themes/arcade/entry.jsx')
  : import('./themes/classic.jsx');

appModule.then(({ default: App, styles }) => {
  const themeStyles = document.createElement('style');
  themeStyles.dataset.quizblitzTheme = theme;
  themeStyles.textContent = [styles, lobbyStyles].join('\n');
  document.head.append(themeStyles);

  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <MotionConfig reducedMotion="user">
        <App />
      </MotionConfig>
    </StrictMode>
  );
});
