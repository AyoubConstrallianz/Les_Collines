export type Theme = 'system' | 'dark' | 'light';

const media = typeof window !== 'undefined' && window.matchMedia ? window.matchMedia('(prefers-color-scheme: light)') : null;

export function lireTheme(): Theme {
  try {
    const t = localStorage.getItem('xs-theme');
    if (t === 'dark' || t === 'light' || t === 'system') return t;
  } catch {
    /* stockage indisponible */
  }
  return 'system';
}

export function appliquerTheme(t: Theme = lireTheme()) {
  const clair = t === 'light' || (t === 'system' && !!media?.matches);
  document.documentElement.setAttribute('data-mode', clair ? 'light' : 'dark');
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', clair ? '#F4F5EF' : '#0B0C0A');
}

export function choisirTheme(t: Theme) {
  try {
    localStorage.setItem('xs-theme', t);
  } catch {
    /* stockage indisponible */
  }
  appliquerTheme(t);
}

media?.addEventListener?.('change', () => {
  if (lireTheme() === 'system') appliquerTheme('system');
});
