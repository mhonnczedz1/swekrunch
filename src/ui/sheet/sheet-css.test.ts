import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const css = readFileSync(join(__dirname, 'sheet.module.css'), 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');

/** Every `{ ... }` body whose selector list includes the given class. */
function rulesFor(selector: string): string[] {
  const out: string[] = [];
  const re = /([^{}]+)\{([^{}]*)\}/g;
  for (const m of css.matchAll(re)) {
    if (m[1].split(',').some((s) => s.trim() === selector)) out.push(m[2]);
  }
  return out;
}

describe('sheet.module.css', () => {
  it('pads the footer above the home indicator', () => {
    const hit = rulesFor('.footer').some((body) =>
      /(^|[;\s])(padding|padding-bottom|padding-block-end)\s*:[^;]*env\(safe-area-inset-bottom\)/.test(body),
    );
    expect(hit).toBe(true);
  });
  it('lifts the phone sheet by the keyboard inset', () => {
    const hit = rulesFor('.dialog').some((body) => /inset\s*:[^;]*var\(--kb-inset/.test(body));
    expect(hit).toBe(true);
  });
  it('resets the UA max-width and padding on the dialog', () => {
    const body = rulesFor('.dialog').join('\n');
    expect(body).toMatch(/max-width\s*:\s*none/);
    expect(body).toMatch(/padding\s*:\s*0/);
  });
});
