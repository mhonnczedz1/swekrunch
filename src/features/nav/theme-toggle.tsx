'use client';

import { applyTheme, writeThemePref, type ResolvedTheme } from '@/shell/theme';
import { useDocumentTheme } from '@/shell/use-document-theme';

export function nextTheme(current: ResolvedTheme): ResolvedTheme {
  return current === 'dark' ? 'light' : 'dark';
}

/**
 * One button that switches to the other resolved theme and stores it as an explicit preference, so a later
 * system change no longer flips it. It names the theme it switches to. Settings keeps Light, Dark, and System.
 */
export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  const next = nextTheme(useDocumentTheme());
  const word = next === 'dark' ? 'Dark' : 'Light';
  return (
    <button
      type="button"
      onClick={() => {
        writeThemePref(next);
        applyTheme(next);
      }}
    >
      {compact ? word : `${word} mode`}
    </button>
  );
}
