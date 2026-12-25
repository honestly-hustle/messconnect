const KEY = 'mc-return-to';

/** Remembers where to go after login. Kept in localStorage because an email link opens a new tab. */
export function rememberPath(path: string) {
  if (path === '/' || path.startsWith('/profile')) return;
  try { localStorage.setItem(KEY, path); } catch { /* private mode */ }
}

export function returnPath() {
  try {
    const path = localStorage.getItem(KEY);
    return path?.startsWith('/') && !path.startsWith('//') ? path : '/';
  } catch {
    return '/';
  }
}

export function clearReturnPath() {
  try { localStorage.removeItem(KEY); } catch { /* private mode */ }
}
