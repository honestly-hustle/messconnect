import { useState } from 'react';

/** The initial class is set by the inline script in index.html. */
export function useDarkMode() {
  const [isDark, setIsDark] = useState(() => document.documentElement.classList.contains('dark'));

  function toggle() {
    const next = !isDark;
    document.documentElement.classList.toggle('dark', next);
    try { localStorage.setItem('mc-theme', next ? 'dark' : 'light'); } catch { /* private mode */ }
    setIsDark(next);
  }

  return { isDark, toggle };
}
