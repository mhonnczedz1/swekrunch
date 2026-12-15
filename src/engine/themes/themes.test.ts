// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { render } from '../core/render.ts';
import { DEFS_ID, DEFS_SVG, toSvgString } from '../core/svg.ts';
import type { Item, ItemType, Scene, Theme, ThemeName, Tracker } from '../core/types.ts';
import { SPECIAL_KEYS, STYLE_KEYS } from '../core/types.ts';
import { expectParity } from '../testing/expect-parity.ts';
import { PARITY_CASES, YARD_DIMENSIONS } from '../testing/fixtures.ts';
import { normalizeSvg } from '../testing/normalize.ts';
import { loadReference } from '../testing/reference.ts';
import { DARK, LIGHT, THEMES } from './index.ts';

const ref = loadReference();
const NAMES: ThemeName[] = ['light', 'dark'];
const refTheme = (name: ThemeName): object => (name === 'dark' ? ref.DARK : ref.LIGHT);

interface RefStyle {
  top: string;
  left: string;
  right: string;
  stroke?: string;
  sw?: number;
  dash?: string;
  op?: number;
  tex?: unknown;
  texUnder?: unknown;
}
interface RefTheme {
  styles: Record<string, RefStyle>;
  robot: object;
  tag: { cw: number; draw: (...a: [number, number, number, number, string]) => string };
  decor: (v: Item[], free: (x: number, y: number) => boolean) => void;
  under: (u: number) => string;
  over: (u: number, track: Tracker, full?: boolean) => string;
}
const refOf = (name: ThemeName): RefTheme => refTheme(name) as RefTheme;

const one = (t: ItemType): Scene => ({ items: [{ x: 0, y: 0, z: 0, t }], u: 30 });
const EMPTY_GROUP = '<g data-k="0.0000"></g>';
const collect = (): { track: Tracker; points: number[] } => {
  const points: number[] = [];
  return { track: (ps) => ps.forEach((p) => points.push(...p)), points };
};

describe('parity with the reference, using the ported themes', () => {
  for (const name of NAMES) {
    it.each(PARITY_CASES.map((c) => [c.name, c] as const))(`${name}: %s`, (_, fixture) => {
      expectParity(fixture, name, THEMES[name]);
    });
  }
});

describe('theme registry', () => {
  it('maps each name to its theme, and each theme knows its name', () => {
    expect(THEMES.light).toBe(LIGHT);
    expect(THEMES.dark).toBe(DARK);
    expect(Object.keys(THEMES).sort()).toEqual(['dark', 'light']);
    expect(LIGHT.name).toBe('light');
    expect(DARK.name).toBe('dark');
  });

  it.each(NAMES)('%s defines every style key and every special key, and nothing else', (name) => {
    expect(Object.keys(THEMES[name].styles).sort()).toEqual([...STYLE_KEYS].sort());
    expect(Object.keys(THEMES[name].special).sort()).toEqual([...SPECIAL_KEYS].sort());
    for (const k of STYLE_KEYS) expect(typeof THEMES[name].styles[k].top, `${name}.${k}.top`).toBe('string');
    for (const k of SPECIAL_KEYS) expect(typeof THEMES[name].special[k], `${name}.${k}`).toBe('function');
  });
});

describe('every key renders in both themes (Review focus 4)', () => {
  for (const name of NAMES) {
    it.each([...STYLE_KEYS])(`${name}: style %s draws polygons`, (key) => {
      let markup = '';
      expect(() => (markup = render(one(key), THEMES[name]).markup)).not.toThrow();
      expect(markup).toContain('<polygon');
    });

    it.each([...SPECIAL_KEYS])(`${name}: special %s renders without throwing`, (key) => {
      expect(() => render(one(key), THEMES[name])).not.toThrow();
    });

    it(`${name}: an unknown key still fails loudly, naming the key and the theme`, () => {
      expect(() => render(one('nope' as ItemType), THEMES[name])).toThrow(`Unknown item type "nope" in theme "${name}"`);
    });
  }

  it('dark draws its specials, light draws only its flag', () => {
    for (const key of SPECIAL_KEYS) expect(render(one(key), DARK).markup, `dark ${key}`).not.toContain(EMPTY_GROUP);
    expect(render(one('flag'), LIGHT).markup).toContain('<polygon');
    expect(render(one('slamp'), LIGHT).markup).toBe(EMPTY_GROUP);
    expect(render(one('lamp'), LIGHT).markup).toBe(EMPTY_GROUP);
  });

  it('the light lamp fallback draws nothing and tracks nothing', () => {
    const t = collect();
    expect(LIGHT.special.lamp({ x: 3, y: 4, z: 1, t: 'lamp' }, 30, t.track)).toBe('');
    expect(t.points).toEqual([]);
  });
});

describe('style values match the reference final state', () => {
  for (const name of NAMES) {
    it(`${name}: every reference style key has the same colors, stroke, dash, opacity, and textures`, () => {
      const styles = refOf(name).styles;
      const keys = Object.keys(styles);
      expect(keys.length).toBeGreaterThanOrEqual(14);
      for (const k of keys) {
        const mine = THEMES[name].styles[k as keyof Theme['styles']];
        const theirs = styles[k]!;
        for (const f of ['top', 'left', 'right', 'stroke', 'sw', 'dash', 'op'] as const) {
          expect(mine[f], `${name}.${k}.${f}`).toBe(theirs[f]);
        }
        expect(typeof mine.tex, `${name}.${k}.tex`).toBe(typeof theirs.tex);
        expect(typeof mine.texUnder, `${name}.${k}.texUnder`).toBe(typeof theirs.texUnder);
      }
    });

    it(`${name}: robot colors, tag width, and tag markup match`, () => {
      const r = refOf(name);
      expect(THEMES[name].robot).toEqual(r.robot);
      expect(THEMES[name].tag.cw).toBe(r.tag.cw);
      expect(THEMES[name].tag.draw(120, 80, 35, 130, 'Unit · Maps')).toBe(r.tag.draw(120, 80, 35, 130, 'Unit · Maps'));
    });

    it(`${name}: under matches at several sizes`, () => {
      for (const u of [18, 30, 58]) expect(normalizeSvg(THEMES[name].under(u))).toBe(normalizeSvg(refOf(name).under(u)));
    });
  }

  it('shares style objects the way the reference does (final state, after the Object.assign calls)', () => {
    expect(DARK.styles.lot).toBe(DARK.styles.base);
    expect(DARK.styles.build).toBe(DARK.styles.current);
    expect(LIGHT.styles.fading).not.toBe(LIGHT.styles.learned);
    expect(LIGHT.styles.fading.dash).toBe('3 2');
    expect(LIGHT.styles.fading.tex).toBeTypeOf('function');
    expect(LIGHT.styles.lot).not.toBe(LIGHT.styles.base);
  });
});

describe('fallbacks (Rulings, 2)', () => {
  it('are the same objects as the styles they fall back to', () => {
    expect(DARK.styles.lot).toBe(DARK.styles.base);
    expect(LIGHT.styles.rust).toBe(LIGHT.styles.locked);
    expect(LIGHT.styles.bush).toBe(LIGHT.styles.park);
    expect(DARK.styles.ghost).toBe(DARK.styles.locked);
  });

  it('are exactly the keys the reference lacks (so parity never exercises them)', () => {
    const missing = (name: ThemeName): string[] => STYLE_KEYS.filter((k) => !Object.hasOwn(refOf(name).styles, k));
    expect(missing('light')).toEqual(['rust', 'bush']);
    expect(missing('dark')).toEqual(['ghost']);
    expect((refTheme('light') as { lamp?: unknown }).lamp).toBeUndefined();
  });

  it('draw the same markup as the style they point at', () => {
    const at = (t: ItemType, th: Theme): string => render({ items: [{ x: 1, y: 2, z: 0, t }], u: 30 }, th).markup;
    expect(at('rust', LIGHT)).toBe(at('locked', LIGHT));
    expect(at('bush', LIGHT)).toBe(at('park', LIGHT));
    expect(at('ghost', DARK)).toBe(at('locked', DARK));
    expect(at('lot', DARK)).toBe(at('base', DARK));
  });
});

describe('decor matches the reference', () => {
  const FREE: [string, (x: number, y: number) => boolean][] = [
    ['every cell free', () => true],
    ['x = 0 blocked', (x) => x !== 0],
  ];
  for (const name of NAMES) {
    it.each(FREE)(`${name}: pushes the same items when %s`, (_, free) => {
      const mine: Item[] = [];
      const theirs: Item[] = [];
      THEMES[name].decor(mine, free);
      refOf(name).decor(theirs, free);
      expect(mine).toEqual(theirs);
      expect(mine.length).toBeGreaterThan(0);
    });

    it(`${name}: blocking cells removes items, and existing items are kept in front`, () => {
      const all: Item[] = [];
      const some: Item[] = [];
      THEMES[name].decor(all, () => true);
      THEMES[name].decor(some, (x) => x !== 0);
      expect(some.length).toBeLessThan(all.length);
      const sentinel: Item = { x: 9, y: 9, z: 9, t: 'base' };
      const withSentinel: Item[] = [sentinel];
      THEMES[name].decor(withSentinel, () => true);
      expect(withSentinel[0]).toBe(sentinel);
      expect(withSentinel.slice(1)).toEqual(all);
    });
  }

  it('dark decor adds its lamp even when every cell is blocked; light adds nothing', () => {
    const d: Item[] = [];
    DARK.decor(d, () => false);
    expect(d.map((i) => i.t)).toEqual(['lamp']);
    const l: Item[] = [];
    LIGHT.decor(l, () => false);
    expect(l).toEqual([]);
  });
});

describe('over (dimension labels)', () => {
  const U = [18, 30, 34];

  it('light draws nothing without dimensions, and nothing is tracked', () => {
    for (const u of U) {
      const t = collect();
      expect(LIGHT.over(u, t.track)).toBe('');
      expect(t.points).toEqual([]);
    }
  });

  it('light with the reference labels equals the reference full overlay', () => {
    for (const u of U) {
      const a = collect();
      const b = collect();
      expect(normalizeSvg(LIGHT.over(u, a.track, YARD_DIMENSIONS))).toBe(normalizeSvg(refOf('light').over(u, b.track, true)));
      expect(a.points).toEqual(b.points);
    }
  });

  it('light puts the given labels in place of the fixed text, and only the text changes', () => {
    const labels = { along: 'ALONG LABEL', across: 'ACROSS LABEL' };
    const custom = LIGHT.over(34, () => {}, labels);
    const fixed = LIGHT.over(34, () => {}, YARD_DIMENSIONS);
    expect(custom).toContain('>ALONG LABEL</text>');
    expect(custom).toContain('>ACROSS LABEL</text>');
    expect(custom).not.toContain(YARD_DIMENSIONS.along);
    expect(custom).not.toContain(YARD_DIMENSIONS.across);
    expect(custom.replace('ALONG LABEL', YARD_DIMENSIONS.along).replace('ACROSS LABEL', YARD_DIMENSIONS.across)).toBe(fixed);
  });

  it('light escapes both labels', () => {
    const out = LIGHT.over(34, () => {}, { along: 'a<b & "c"', across: "x'y>z" });
    expect(out).toContain('>a&lt;b &amp; &quot;c&quot;</text>');
    expect(out).toMatch(/>x(&#39;|&#x27;|&apos;)y&gt;z<\/text>/);
    expect(out).not.toContain('a<b');
    expect(out).not.toContain('y>z');
  });

  it('dark ignores dimensions and matches the reference overlay', () => {
    for (const u of U) {
      const plain = collect();
      const labelled = collect();
      const theirs = collect();
      const withoutLabels = DARK.over(u, plain.track);
      expect(DARK.over(u, labelled.track, { along: 'ALONG LABEL', across: 'ACROSS LABEL' })).toBe(withoutLabels);
      expect(withoutLabels).not.toContain('LABEL');
      expect(normalizeSvg(withoutLabels)).toBe(normalizeSvg(refOf('dark').over(u, theirs.track)));
      expect(labelled.points).toEqual(plain.points);
      expect(plain.points).toEqual(theirs.points);
    }
  });
});

describe('defs', () => {
  it('has the id the app inserts it under', () => {
    expect(DEFS_ID).toBe('swk-voxel-defs');
  });

  it('is the reference defs svg with the id inserted right after <svg', () => {
    expect(ref.defs.startsWith('<svg')).toBe(true);
    expect(normalizeSvg(DEFS_SVG)).toBe(normalizeSvg(ref.defs.replace('<svg', '<svg id="swk-voxel-defs"')));
    expect(DEFS_SVG.startsWith('<svg id="swk-voxel-defs" ')).toBe(true);
    expect(DEFS_SVG.match(/id="swk-voxel-defs"/g)).toHaveLength(1);
  });

  it('defines every pattern, filter, and gradient the themes reference', () => {
    const wanted = new Set<string>();
    for (const name of NAMES) for (const c of PARITY_CASES) {
      const { scene, layers } = c.build({ port: THEMES[name], ref: THEMES[name] });
      for (const m of render(scene, THEMES[name], layers).markup.matchAll(/url\(#([^)]+)\)/g)) wanted.add(m[1]!);
    }
    for (const id of ['hA_L', 'hA_R', 'glowAmber', 'lampGlow', 'groundGlow', 'cone']) {
      expect(wanted.has(id), `${id} is used by some parity case`).toBe(true);
    }
    for (const id of wanted) expect(DEFS_SVG, `defs lacks #${id}`).toContain(`id="${id}"`);
  });
});

describe('toSvgString', () => {
  const result = render(
    { items: [{ x: 0, y: 0, z: 0, t: 'base' }, { x: 1, y: 0, z: 0, t: 'current' }], u: 30 },
    LIGHT,
  );
  const opening = (s: string): string => s.slice(0, s.indexOf('>') + 1);

  it('writes a standalone svg with the viewBox and the markup', () => {
    const s = toSvgString(result);
    expect(s.startsWith(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${result.viewBoxAttr}"`)).toBe(true);
    expect(s).toContain(result.markup);
    expect(s.endsWith('</svg>')).toBe(true);
    expect(s).not.toContain(DEFS_ID);
    expect(s).not.toContain('<pattern');
  });

  it('adds the defs when asked, so patterns resolve inside the file', () => {
    const s = toSvgString(result, { withDefs: true });
    expect(s.startsWith(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${result.viewBoxAttr}"`)).toBe(true);
    expect(s).toContain('<pattern id="hA_L"');
    expect(s).toContain(result.markup);
    expect(s.endsWith('</svg>')).toBe(true);
    expect(s.match(/<svg/g)?.length).toBe(s.match(/<\/svg>/g)?.length);
    const used = [...result.markup.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]!);
    expect(used.length).toBeGreaterThan(0);
    for (const id of used) expect(s).toContain(`id="${id}"`);
  });

  it('does not add the defs for withDefs: false', () => {
    expect(toSvgString(result, { withDefs: false })).toBe(toSvgString(result));
  });

  it('puts the given attributes on the root element', () => {
    const s = toSvgString(result, { attrs: { width: '64', height: '32', 'aria-hidden': 'true' } });
    const tag = opening(s);
    expect(tag.startsWith(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="${result.viewBoxAttr}"`)).toBe(true);
    expect(tag).toContain(' width="64"');
    expect(tag).toContain(' height="32"');
    expect(tag).toContain(' aria-hidden="true"');
    expect(s).toContain(result.markup);
  });

  it('works for a dark scene with its glow filter', () => {
    const dark = render({ items: [{ x: 0, y: 0, z: 0, t: 'robot' }], u: 30 }, DARK);
    expect(dark.markup).toContain('url(#glowAmber)');
    expect(toSvgString(dark, { withDefs: true })).toContain('<filter id="glowAmber"');
  });
});
