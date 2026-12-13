import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import {
  THEME_COLOR_DARK,
  THEME_COLOR_LIGHT,
  THEME_KEY,
  applyTheme,
  readThemePref,
  resolveTheme,
  writeThemePref,
} from './theme';
import { THEME_BOOT_SCRIPT } from './theme-boot';

const root = document.documentElement;

function themeColor(): string | null {
  return document.head.querySelector('meta[name="theme-color"]')?.getAttribute('content') ?? null;
}

/** A controllable stand-in for matchMedia('(prefers-color-scheme: dark)'). */
function mockSystemScheme(initialDark: boolean) {
  let dark = initialDark;
  const listeners = new Set<() => void>();
  const mql = {
    get matches() {
      return dark;
    },
    media: '(prefers-color-scheme: dark)',
    addEventListener: (_type: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_type: string, fn: () => void) => listeners.delete(fn),
  };
  vi.stubGlobal(
    'matchMedia',
    vi.fn(() => mql),
  );
  return {
    setDark(next: boolean) {
      dark = next;
      listeners.forEach((fn) => fn());
    },
    listenerCount: () => listeners.size,
  };
}

function runBootScript() {
  new Function(THEME_BOOT_SCRIPT)();
}

function breakStorage() {
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new DOMException('blocked', 'SecurityError');
  });
}

beforeEach(() => {
  localStorage.clear();
  root.removeAttribute('data-theme');
  document.head.querySelectorAll('meta[name="theme-color"]').forEach((m) => m.remove());
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('resolveTheme', () => {
  test('system follows the OS', () => {
    expect(resolveTheme('system', true)).toBe('dark');
    expect(resolveTheme('system', false)).toBe('light');
  });

  test('an explicit preference wins over the OS', () => {
    expect(resolveTheme('light', true)).toBe('light');
    expect(resolveTheme('dark', false)).toBe('dark');
  });
});

describe('readThemePref and writeThemePref', () => {
  test('uses the swk-theme key', () => {
    expect(THEME_KEY).toBe('swk-theme');
  });

  test('defaults to system when nothing is stored', () => {
    expect(readThemePref()).toBe('system');
  });

  test('round-trips every preference', () => {
    for (const pref of ['light', 'dark', 'system'] as const) {
      writeThemePref(pref);
      expect(localStorage.getItem(THEME_KEY)).toBe(pref);
      expect(readThemePref()).toBe(pref);
    }
  });

  test('falls back to system when storage throws', () => {
    breakStorage();
    expect(readThemePref()).toBe('system');
  });

  test('falls back to system for a stored value it does not know', () => {
    localStorage.setItem(THEME_KEY, 'nonsense');
    expect(readThemePref()).toBe('system');
  });

  test('writing does not throw when storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('quota', 'QuotaExceededError');
    });
    expect(() => writeThemePref('dark')).not.toThrow();
  });
});

describe('applyTheme', () => {
  test('sets data-theme and creates the theme-color tag when it is missing', () => {
    applyTheme('dark');
    expect(root.dataset.theme).toBe('dark');
    expect(themeColor()).toBe(THEME_COLOR_DARK);
    expect(document.head.querySelectorAll('meta[name="theme-color"]')).toHaveLength(1);
  });

  test('updates an existing theme-color tag instead of adding another', () => {
    applyTheme('dark');
    applyTheme('light');
    expect(root.dataset.theme).toBe('light');
    expect(themeColor()).toBe(THEME_COLOR_LIGHT);
    expect(document.head.querySelectorAll('meta[name="theme-color"]')).toHaveLength(1);
  });

  test('uses the design system background colors', () => {
    expect(THEME_COLOR_LIGHT).toBe('#f4f1e8');
    expect(THEME_COLOR_DARK).toBe('#17111d');
  });
});

describe('THEME_BOOT_SCRIPT', () => {
  test('a stored dark preference sets data-theme and the theme-color tag', () => {
    mockSystemScheme(false);
    localStorage.setItem(THEME_KEY, 'dark');
    runBootScript();
    expect(root.dataset.theme).toBe('dark');
    expect(themeColor()).toBe(THEME_COLOR_DARK);
  });

  test('a stored preference wins over the OS in both directions', () => {
    mockSystemScheme(true);
    localStorage.setItem(THEME_KEY, 'light');
    runBootScript();
    expect(root.dataset.theme).toBe('light');
    expect(themeColor()).toBe(THEME_COLOR_LIGHT);
  });

  test('with nothing stored it follows the OS', () => {
    mockSystemScheme(true);
    runBootScript();
    expect(root.dataset.theme).toBe('dark');
  });

  test('with storage throwing it does not throw and follows the OS', () => {
    breakStorage();
    mockSystemScheme(true);
    expect(runBootScript).not.toThrow();
    expect(root.dataset.theme).toBe('dark');

    root.removeAttribute('data-theme');
    mockSystemScheme(false);
    expect(runBootScript).not.toThrow();
    expect(root.dataset.theme).toBe('light');
  });

  test('without matchMedia it falls back to light without throwing', () => {
    vi.stubGlobal('matchMedia', undefined);
    expect(runBootScript).not.toThrow();
    expect(root.dataset.theme).toBe('light');
  });

  test('while the preference is system, OS changes re-apply the theme', () => {
    const system = mockSystemScheme(false);
    runBootScript();
    expect(root.dataset.theme).toBe('light');
    expect(system.listenerCount()).toBe(1);

    system.setDark(true);
    expect(root.dataset.theme).toBe('dark');
    expect(themeColor()).toBe(THEME_COLOR_DARK);

    system.setDark(false);
    expect(root.dataset.theme).toBe('light');
    expect(themeColor()).toBe(THEME_COLOR_LIGHT);
  });

  test('the OS listener checks the preference at change time', () => {
    const system = mockSystemScheme(false);
    runBootScript();

    writeThemePref('dark');
    system.setDark(false);
    system.setDark(true);
    expect(root.dataset.theme).toBe('light');

    writeThemePref('system');
    system.setDark(false);
    expect(root.dataset.theme).toBe('light');
    system.setDark(true);
    expect(root.dataset.theme).toBe('dark');
  });

  test('an explicit preference ignores OS changes', () => {
    const system = mockSystemScheme(false);
    localStorage.setItem(THEME_KEY, 'light');
    runBootScript();
    system.setDark(true);
    expect(root.dataset.theme).toBe('light');
  });
});
