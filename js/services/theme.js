(function (AG) {
  'use strict';

  const KEY = 'farolingo_theme_v1'; // 'light' | 'dark' | 'system'
  const media = window.matchMedia('(prefers-color-scheme: dark)');
  const listeners = new Set();

  function getPreference() {
    try {
      const saved = localStorage.getItem(KEY);
      if (saved === 'light' || saved === 'dark' || saved === 'system') return saved;
    } catch {}
    return 'system';
  }

  function resolve(pref) {
    return pref === 'system' ? (media.matches ? 'dark' : 'light') : pref;
  }

  function apply(pref = getPreference()) {
    const theme = resolve(pref);
    const root = document.documentElement;
    root.classList.toggle('dark', theme === 'dark');
    root.style.colorScheme = theme;
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) meta.setAttribute('content', theme === 'dark' ? '#0b0f17' : '#f6f7f9');
    listeners.forEach((fn) => fn({ preference: pref, theme }));
  }

  function setPreference(pref) {
    try {
      localStorage.setItem(KEY, pref);
    } catch {}
    apply(pref);
  }

  media.addEventListener?.('change', () => {
    if (getPreference() === 'system') apply('system');
  });

  function subscribe(fn) {
    listeners.add(fn);
    return () => listeners.delete(fn);
  }

  apply();
  AG.themeService = { getPreference, setPreference, resolve, subscribe };
})((window.AG = window.AG || {}));
