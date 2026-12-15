import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { THEME_COLOR_DARK, THEME_COLOR_LIGHT } from '@/shell/theme';
import { COLOR_TOKENS, breakpoints } from './index';
import { composite, contrastRatio } from './contrast';

const here = import.meta.dirname;
const themeCss = readFileSync(join(here, 'theme.css'), 'utf8');
const scaleCss = readFileSync(join(here, 'scale.css'), 'utf8');

function block(css: string, theme: 'light' | 'dark'): Record<string, string> {
  const re = new RegExp(`html\\[data-theme="${theme}"\\]\\s*\\{([^}]*)\\}`);
  const body = re.exec(css)?.[1];
  if (body === undefined) throw new Error(`no ${theme} block in theme.css`);
  const out: Record<string, string> = {};
  for (const m of body.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[m[1]!] = m[2]!.trim();
  return out;
}

const light = block(themeCss, 'light');
const dark = block(themeCss, 'dark');

/** Every solid color a token can resolve to behind text: one entry, or each stop of the dark gradient. */
function bgStops(theme: Record<string, string>, isDark: boolean): string[] {
  if (!isDark) return [theme['--bg']!];
  return [...theme['--bg-image']!.matchAll(/#[0-9a-f]{6}\b/gi)].map((m) => m[0]);
}

describe('theme.css', () => {
  it('light and dark define the same names', () => {
    expect(Object.keys(dark).sort()).toEqual(Object.keys(light).sort());
  });

  it('both blocks contain every color token', () => {
    for (const name of COLOR_TOKENS) {
      expect(light, name).toHaveProperty([name]);
      expect(dark, name).toHaveProperty([name]);
    }
  });

  it('browser bar colors match --bg', () => {
    expect(light['--bg']).toBe(THEME_COLOR_LIGHT);
    expect(dark['--bg']).toBe(THEME_COLOR_DARK);
  });
});

describe('contrast helpers', () => {
  it('computes known ratios', () => {
    expect(contrastRatio('#ffffff', '#000000')).toBeCloseTo(21, 5);
    expect(contrastRatio('#1b2a8f', '#f4f1e8').toFixed(2)).toBe('10.48');
    expect(composite('#1b2a8f14', '#fffdf8')).toBe('#edecf0');
  });
});

describe.each([
  ['light', light, false],
  ['dark', dark, true],
] as const)('%s contrast (AA)', (_name, t, isDark) => {
  const card = t['--card']!;
  const surfaces = [...bgStops(t, isDark), card, t['--code-bg']!, composite(t['--soft']!, card)];

  it.each(['--ink', '--muted', '--accent-text'])('%s text is at least 4.5:1', (token) => {
    for (const s of surfaces) expect(contrastRatio(t[token]!, s), `${token} on ${s}`).toBeGreaterThanOrEqual(4.5);
  });

  it('--accent-ink on --accent', () => {
    expect(contrastRatio(t['--accent-ink']!, t['--accent']!)).toBeGreaterThanOrEqual(4.5);
  });

  it('--ok and --bad on their backgrounds and the card', () => {
    for (const [fg, bg] of [
      ['--ok', '--ok-bg'],
      ['--ok', '--card'],
      ['--bad', '--bad-bg'],
      ['--bad', '--card'],
    ] as const) {
      expect(contrastRatio(t[fg]!, t[bg]!), `${fg} on ${bg}`).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('--focus and --line-control are at least 3:1', () => {
    for (const token of ['--focus', '--line-control']) {
      for (const s of [...bgStops(t, isDark), card]) {
        expect(contrastRatio(t[token]!, s), `${token} on ${s}`).toBeGreaterThanOrEqual(3);
      }
    }
  });
});

describe('scale.css', () => {
  it('defines the public font names on top of next/font variables', () => {
    expect(scaleCss).toMatch(/--font-display:\s*var\(--nf-display, system-ui\)/);
    expect(scaleCss).toMatch(/--font-body:\s*var\(--nf-body, system-ui\)/);
    expect(scaleCss).toMatch(/--font-mono:\s*var\(--nf-mono, ui-monospace\)/);
  });
});

describe('breakpoints in CSS', () => {
  function cssFiles(dir: string): string[] {
    return readdirSync(dir).flatMap((f) => {
      const p = join(dir, f);
      if (statSync(p).isDirectory()) return cssFiles(p);
      return p.endsWith('.css') ? [p] : [];
    });
  }

  it('every px value in an @media prelude is a breakpoint', () => {
    const allowed = new Set<number>(Object.values(breakpoints));
    const bad: string[] = [];
    for (const file of cssFiles(join(here, '..', '..'))) {
      for (const m of readFileSync(file, 'utf8').matchAll(/@media([^{]*)\{/g)) {
        for (const px of m[1]!.matchAll(/(\d+(?:\.\d+)?)px/g)) {
          if (!allowed.has(Number(px[1]))) bad.push(`${file}: ${px[0]}`);
        }
      }
    }
    expect(bad).toEqual([]);
  });
});
