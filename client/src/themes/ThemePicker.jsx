import './theme-picker.css';

const storageKey = 'quizblitz-theme';

export function getTheme() {
  const requested = new URLSearchParams(window.location.search).get('theme');
  if (requested === 'classic' || requested === 'arcade') return requested;

  try {
    return localStorage.getItem(storageKey) === 'classic' ? 'classic' : 'arcade';
  } catch {
    return 'arcade';
  }
}

function changeTheme(theme) {
  const url = new URL(window.location.href);
  try {
    localStorage.setItem(storageKey, theme);
  } catch {
    // The URL still carries the selected theme if storage is unavailable.
  }
  url.searchParams.set('theme', theme);
  window.location.replace(url.href);
}

export function ThemePicker() {
  const theme = getTheme();
  return (
    <div className="qb-theme-picker" role="group" aria-label="Color theme">
      <button type="button" aria-pressed={theme === 'classic'}
        onClick={() => theme !== 'classic' && changeTheme('classic')}>
        Classic
      </button>
      <button type="button" aria-pressed={theme === 'arcade'}
        onClick={() => theme !== 'arcade' && changeTheme('arcade')}>
        Arcade
      </button>
    </div>
  );
}
