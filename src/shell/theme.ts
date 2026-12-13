export type ThemePref = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';

export const THEME_KEY = 'swk-theme';

/**
 * Browser chrome colors, the same as the design system's `--bg` tokens. This is the one place in
 * src/ and app/ where color literals are allowed; the boot script and applyTheme both read them here.
 */
export const THEME_COLOR_LIGHT = '#f4f1e8';
export const THEME_COLOR_DARK = '#17111d';

const PREFS: readonly ThemePref[] = ['light', 'dark', 'system'];

export function readThemePref(): ThemePref {
  try {
    const stored = localStorage.getItem(THEME_KEY);
    return PREFS.find((p) => p === stored) ?? 'system';
  } catch {
    return 'system';
  }
}

export function writeThemePref(pref: ThemePref): void {
  try {
    localStorage.setItem(THEME_KEY, pref);
  } catch {
    // Storage blocked or full: the preference just doesn't persist.
  }
}

export function resolveTheme(pref: ThemePref, prefersDark: boolean): ResolvedTheme {
  if (pref === 'system') return prefersDark ? 'dark' : 'light';
  return pref;
}

export function applyTheme(theme: ResolvedTheme): void {
  const root = document.documentElement;
  if (root.dataset.theme !== theme) root.dataset.theme = theme;

  let meta = document.head.querySelector<HTMLMetaElement>('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement('meta');
    meta.name = 'theme-color';
    document.head.append(meta);
  }
  meta.content = theme === 'dark' ? THEME_COLOR_DARK : THEME_COLOR_LIGHT;
}
