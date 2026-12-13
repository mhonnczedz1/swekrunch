// @vitest-environment node
import { describe, expect, test } from 'vitest';
import { PORT_BLOCKS, portsFor } from './ports.mjs';

const fixed = {
  swekrunch: 4100,
  'swekrunch-foundation': 4110,
  'swekrunch-content': 4120,
  'swekrunch-lessons': 4130,
  'swekrunch-path-home': 4140,
  'swekrunch-accounts-and-sync': 4150,
  'swekrunch-mock-interviews': 4160,
};

describe('portsFor', () => {
  test.each(Object.entries(fixed))('%s maps to its block', (name, start) => {
    expect(PORT_BLOCKS[name]).toBe(start);
    expect(portsFor(`/work/${name}`, {})).toEqual({ app: start, gallery: start + 1 });
  });

  test('uses the last folder name, ignoring a trailing slash', () => {
    expect(portsFor('/a/b/swekrunch-content/', {}).app).toBe(4120);
  });

  test('review worktrees: review-1 is 4170, review-3 is 4190', () => {
    expect(portsFor('/x/swekrunch-review-1', {})).toEqual({ app: 4170, gallery: 4171 });
    expect(portsFor('/x/swekrunch-review-3', {}).app).toBe(4190);
  });

  test('blocks of 10 never overlap, including review-1 to review-9', () => {
    const starts = [...Object.values(PORT_BLOCKS), ...Array.from({ length: 9 }, (_, i) => 4170 + 10 * i)];
    expect(new Set(starts).size).toBe(starts.length);
    const sorted = [...starts].sort((a, b) => a - b);
    for (let i = 1; i < sorted.length; i++) expect(sorted[i] - sorted[i - 1]).toBeGreaterThanOrEqual(10);
  });

  test('SWK_PORT overrides the app port, gallery is +1', () => {
    expect(portsFor('/x/swekrunch-content', { SWK_PORT: '5000' })).toEqual({ app: 5000, gallery: 5001 });
  });

  test('CI uses 4173 and 4174', () => {
    expect(portsFor('/x/anything', { CI: 'true' })).toEqual({ app: 4173, gallery: 4174 });
  });

  test('an unknown folder outside CI throws, naming the folder and scripts/ports.mjs', () => {
    expect(() => portsFor('/x/random-folder', {})).toThrow(/random-folder/);
    expect(() => portsFor('/x/random-folder', {})).toThrow(/scripts\/ports\.mjs/);
  });
});
