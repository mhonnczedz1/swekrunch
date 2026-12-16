// @vitest-environment node
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

const css = readFileSync(new URL('./app-frame.module.css', import.meta.url), 'utf8').replace(
  /\/\*[\s\S]*?\*\//g,
  '',
);

type Block = { selector: string; body: string };

/** Split CSS into top-level blocks; at-rule bodies are returned raw for a second pass. */
function blocks(source: string): Block[] {
  const out: Block[] = [];
  let depth = 0;
  let start = 0;
  let selector = '';
  for (let i = 0; i < source.length; i++) {
    const ch = source[i];
    if (ch === '{') {
      if (depth === 0) {
        selector = source.slice(start, i).trim();
        start = i + 1;
      }
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        out.push({ selector, body: source.slice(start, i) });
        start = i + 1;
      }
    }
  }
  return out;
}

function declaration(body: string, prop: string): string | undefined {
  const match = body.match(new RegExp(`(?:^|[;\\s])${prop}\\s*:\\s*([^;]+)`));
  return match?.[1];
}

const topLevel = (selector: string) => blocks(css).find((b) => b.selector === selector);

describe('app frame safe-area insets', () => {
  it('pads .frame on the physical left and right', () => {
    const frame = topLevel('.frame');
    expect(declaration(frame!.body, 'padding-left')).toContain('env(safe-area-inset-left)');
    expect(declaration(frame!.body, 'padding-right')).toContain('env(safe-area-inset-right)');
  });

  it('pads .frame at the top only in the installed app', () => {
    const media = topLevel('@media (display-mode: standalone)');
    const frame = blocks(media!.body).find((b) => b.selector === '.frame');
    expect(declaration(frame!.body, 'padding-top')).toContain('env(safe-area-inset-top)');
    expect(declaration(topLevel('.frame')!.body, 'padding-top')).toBeUndefined();
  });

  it('pads the fixed .tabs on the physical left and right', () => {
    const tabs = topLevel('.tabs');
    expect(declaration(tabs!.body, 'padding-left')).toContain('env(safe-area-inset-left)');
    expect(declaration(tabs!.body, 'padding-right')).toContain('env(safe-area-inset-right)');
  });
});

describe('app frame tab bar room', () => {
  it('defines --tabbar-h on .frame, from the tab bar height', () => {
    const value = declaration(topLevel('.frame')!.body, '--tabbar-h');
    expect(value).toBeDefined();
    expect(value).toContain('var(--tap-min)');
    expect(value).toContain('env(safe-area-inset-bottom)');
  });

  it('reserves --tabbar-h at the end of .content', () => {
    expect(declaration(topLevel('.content')!.body, 'padding-block-end')?.trim()).toBe('var(--tabbar-h)');
  });

  it('has no .tabs > ul block, and .tabs has no bottom padding (TabBar owns both)', () => {
    expect(css).not.toMatch(/\.tabs\s*>\s*ul/);
    expect(declaration(topLevel('.tabs')!.body, 'padding-block-end')).toBeUndefined();
  });

  it('is 200px wide for the nav column at 900px and wider', () => {
    const media = topLevel('@media (min-width: 900px)');
    const frame = blocks(media!.body).find((b) => b.selector === '.frame');
    expect(declaration(frame!.body, 'grid-template-columns')?.trim()).toBe('200px minmax(0, 1fr)');
  });
});
