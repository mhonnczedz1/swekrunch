// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { expectParity } from '../testing/expect-parity.ts';
import { FIXTURES, PARITY_CASES, YARD_DIMENSIONS } from '../testing/fixtures.ts';
import { normalizeSvg } from '../testing/normalize.ts';
import { REFERENCE_DIFFS, adaptReferenceTheme } from '../testing/parity.ts';
import { loadReference } from '../testing/reference.ts';
import { actorSlot, sortByDepth } from './depth.ts';
import { project } from './project.ts';
import { cachedRender, escapeXml, render } from './render.ts';
import { robot } from './robot.ts';
import type { Item, ItemType, RenderLayers, RobotColors, Scene, Theme, ThemeName } from './types.ts';

const ref = loadReference();
const NAMES: ThemeName[] = ['light', 'dark'];
const refTheme = (name: ThemeName): object => (name === 'dark' ? ref.DARK : ref.LIGHT);
const adapted = (name: ThemeName): Theme => adaptReferenceTheme(refTheme(name), name);
const RAW = /[&<>"']/;

describe('parity with the reference', () => {
  for (const name of NAMES) {
    it.each(PARITY_CASES.map((c) => [c.name, c] as const))(`${name}: %s`, (_, fixture) => {
      expectParity(fixture, name, adapted(name));
    });
  }

  it.each(NAMES)('robot matches the reference in %s, with the same tracked points', (name) => {
    const colors = (refTheme(name) as { robot: RobotColors }).robot;
    const a: number[] = [];
    const b: number[] = [];
    const mine = robot({ x: 1.5, y: 2, z: 3 }, 30, colors, (ps) => ps.forEach((p) => a.push(...p)));
    const theirs = ref.robot({ x: 1.5, y: 2, z: 3 }, 30, colors, (ps) => ps.forEach((p) => b.push(...p)));
    expect(mine).toBe(theirs);
    expect(a).toEqual(b);
  });
});

describe('REFERENCE_DIFFS guard', () => {
  it('lists exactly the seven differences, each with a reason', () => {
    expect(REFERENCE_DIFFS.map((d) => d.id).sort()).toEqual(
      ['bounds', 'data-id', 'defs-id', 'depth-sort', 'dimension-labels', 'escaped-text', 'style-fallbacks'],
    );
    for (const d of REFERENCE_DIFFS) expect(d.reason.length).toBeGreaterThan(0);
  });

  for (const name of NAMES) {
    it(`no parity case exercises a difference (${name})`, () => {
      const th = adapted(name);
      const raw = refTheme(name) as { styles: object; special?: object; lamp?: unknown };
      const has = (o: object | undefined, k: string): boolean => o !== undefined && Object.hasOwn(o, k);
      expect(RAW.test(YARD_DIMENSIONS.along + YARD_DIMENSIONS.across)).toBe(false);
      for (const c of PARITY_CASES) {
        const { scene, reference } = c.build({ port: th, ref: th });
        for (const it of reference.items) {
          expect(it.id, `${c.name} has an item id`).toBeUndefined();
          const known = it.t === 'robot' || has(raw.styles, it.t) || has(raw.special, it.t) || (it.t === 'lamp' && raw.lamp !== undefined);
          expect(known, `${c.name}: ${it.t} is not in the reference ${name} theme`).toBe(true);
        }
        for (const tg of scene.tags ?? []) expect(RAW.test(tg.text), `${c.name} tag text`).toBe(false);
        for (const tg of reference.o.tags ?? []) expect(RAW.test(tg.text), `${c.name} tag text`).toBe(false);
        const cmp = [...reference.items].sort((a, b) => a.x + a.y + a.z - (b.x + b.y + b.z) || a.z - b.z);
        const mine = sortByDepth(reference.items);
        mine.forEach((it, i) => expect(it, `${c.name} order at ${i}`).toBe(cmp[i]));
      }
    });
  }
});

const light = adapted('light');
const dark = adapted('dark');
const THEMES: [ThemeName, Theme][] = [['light', light], ['dark', dark]];
const base = (extra: Partial<Item> = {}): Item => ({ x: 0, y: 0, z: 0, t: 'base', ...extra });
const dataKeys = (markup: string): number[] => [...markup.matchAll(/<g data-k="([^"]+)"/g)].map((m) => Number(m[1]));
const ids = (markup: string): string => [...markup.matchAll(/data-id="(\w)"/g)].map((m) => m[1]).join('');

describe('render: items', () => {
  it('renders deep-frozen items without throwing and keeps their input order', () => {
    // Keys: (2,2,0) = 4, (0,0,0) = 0, (1,1,1) = 3.001, (1,1,0) = 2.
    const items: Item[] = [
      { x: 2, y: 2, z: 0, t: 'base' },
      { x: 0, y: 0, z: 0, t: 'base' },
      { x: 1, y: 1, z: 1, t: 'floor' },
      { x: 1, y: 1, z: 0, t: 'base' },
    ];
    for (const it of items) Object.freeze(it);
    Object.freeze(items);
    const before = items.map((it) => ({ ...it }));
    const scene: Scene = { items, u: 30 };
    for (const [, th] of THEMES) {
      let r: ReturnType<typeof render> | undefined;
      expect(() => (r = render(scene, th))).not.toThrow();
      expect(r?.keys).toEqual([0, 2, 3.001, 4]);
      expect(dataKeys(r?.markup ?? '')).toEqual([0, 2, 3.001, 4]);
    }
    expect(items.map((it) => ({ ...it }))).toEqual(before);
    expect(scene.items).toBe(items);
  });

  it('draws back to front by depth and writes data-k with four decimals', () => {
    const r = render({ items: [base({ x: 1, y: 1, z: 1, t: 'floor' }), base()], u: 30 }, light);
    expect(r.keys).toEqual([0, 3.001]);
    expect(r.markup).toContain('<g data-k="0.0000">');
    expect(r.markup).toContain('<g data-k="3.0010">');
    expect(r.markup.indexOf('data-k="0.0000"')).toBeLessThan(r.markup.indexOf('data-k="3.0010"'));
  });

  it('keeps items with equal keys in input order', () => {
    const a = base({ x: 1, y: 0, id: 'a' });
    const b = base({ x: 0, y: 1, id: 'b' });
    const c = base({ x: 0.5, y: 0.5, id: 'c' });
    expect(ids(render({ items: [a, b, c], u: 30 }, light).markup)).toBe('abc');
    expect(ids(render({ items: [c, b, a], u: 30 }, light).markup)).toBe('cba');
  });

  it('writes data-id only for items that have an id, and escapes it', () => {
    const { markup } = render({ items: [base({ id: 'L"1' })], u: 30 }, light);
    expect(markup).toContain('<g data-k="0.0000" data-id="L&quot;1">');
    const nasty = render({ items: [base({ id: `a&b<c>d"e'f` })], u: 30 }, dark).markup;
    expect(nasty).toMatch(/data-id="a&amp;b&lt;c&gt;d&quot;e(&#39;|&#x27;|&apos;)f"/);
    expect(nasty).not.toContain('b<c');
    const mixed = render({ items: [base(), base({ x: 1, id: 'k' })], u: 30 }, dark).markup;
    expect(mixed.match(/data-id=/g)).toHaveLength(1);
    expect(mixed).toContain('<g data-k="0.0000"><');
  });

  it('draws the robot from its item position and tracks its antenna', () => {
    const lit = render({ items: [{ x: 0, y: 0, z: 0, t: 'robot' }], u: 30, pad: 0 }, dark);
    expect(lit.viewBox.y).toBeCloseTo(project(0.5, 0.5, 0.78 + 0.42, 30)[1] - 30 * 0.08, -1);
    expect(lit.markup).toContain('filter="url(#glowAmber)"');
    expect(render({ items: [{ x: 0, y: 0, z: 0, t: 'robot' }], u: 30 }, light).markup).not.toContain('glowAmber');
  });
});

describe('render: order, layers, tags, and bounds', () => {
  it('writes under, items, over, then tags', () => {
    const under = vi.fn((u: number) => `<!--under ${u}-->`);
    const over = vi.fn(() => '<!--over-->');
    const th: Theme = { ...light, tag: { cw: 7, draw: () => '<!--tag-->' } };
    const r = render({ items: [base(), base({ x: 1 })], u: 30, tags: [{ x: 0, y: 0, z: 2, text: 'hi' }] }, th, { under, over });
    expect(r.markup.startsWith('<!--under 30-->')).toBe(true);
    expect(r.markup.indexOf('<!--under 30-->')).toBeLessThan(r.markup.indexOf('<g data-k="0.0000"'));
    expect(r.markup.lastIndexOf('<g data-k=')).toBeLessThan(r.markup.indexOf('<!--over-->'));
    expect(r.markup.indexOf('<!--over-->')).toBeLessThan(r.markup.indexOf('<!--tag-->'));
    expect(r.markup.endsWith('<!--tag-->')).toBe(true);
    expect(under).toHaveBeenCalledWith(30);
    expect(over).toHaveBeenCalledWith(30, expect.any(Function));
  });

  it('lets layers.over grow the viewBox through the tracker it is given', () => {
    const plain = render({ items: [base()], u: 30 }, light);
    const grown = render({ items: [base()], u: 30 }, light, { over: (_u, track) => { track([[500, 400]]); return ''; } });
    expect(grown.viewBox.w).toBeGreaterThan(plain.viewBox.w + 400);
    expect(grown.viewBox.h).toBeGreaterThan(plain.viewBox.h + 300);
    expect(grown.viewBox.x).toBe(plain.viewBox.x);
  });

  it('measures a tag box from the raw text length and escapes the text it draws', () => {
    const draw = vi.fn(() => '');
    const th: Theme = { ...dark, tag: { cw: 10, draw } };
    render({ items: [base()], u: 30, tags: [{ x: 1, y: 2, z: 3, text: 'a<b & "c"' }] }, th);
    const [tx, ty] = project(1.5, 2.5, 3, 30);
    expect(draw).toHaveBeenCalledTimes(1);
    expect(draw).toHaveBeenCalledWith(tx, ty, ty - 30 * 1.5, 9 * 10 + 18, 'a&lt;b &amp; &quot;c&quot;');
  });

  it('measures tag text raw, then escapes it', () => {
    const tag = (text: string): Scene => ({ items: [base()], u: 30, tags: [{ x: 0, y: 0, z: 1, text }] });
    for (const [, th] of THEMES) {
      const a = render(tag('a<b & "c"'), th);
      expect(a.markup).toContain('a&lt;b &amp; &quot;c&quot;');
      expect(a.markup).not.toContain('<b');
      expect(a.viewBoxAttr).toBe(render(tag('abcdefghi'), th).viewBoxAttr);
    }
  });

  it('tracks the whole tag box in the viewBox', () => {
    for (const [, th] of THEMES) {
      const text = 'abcdefghij';
      const scene: Scene = { items: [base()], u: 30, tags: [{ x: 0, y: 0, z: 6, text }] };
      const { viewBox } = render(scene, th);
      const [tx, ty] = project(0.5, 0.5, 6, 30);
      const pad = 15;
      expect(viewBox.x + viewBox.w).toBeCloseTo(tx + text.length * th.tag.cw + 18 + pad, 0);
      expect(viewBox.y).toBeCloseTo(ty - 45 - 24 - pad, 0);
      const longer = render({ ...scene, tags: [{ x: 0, y: 0, z: 6, text: text + text }] }, th).viewBox;
      expect(longer.x + longer.w - (viewBox.x + viewBox.w)).toBeCloseTo(text.length * th.tag.cw, 0);
    }
  });

  it('keeps projected bounds inside the viewBox', () => {
    const r = render({ items: [base()], u: 30, bounds: [[0, 0, 5]] }, light);
    expect(r.viewBox.y).toBeLessThanOrEqual(project(0, 0, 5, 30)[1] - 15);
    const wide = render({ items: [base()], u: 20, pad: 0, bounds: [[8, 0, 0], [0, 8, 0]] }, light);
    expect(wide.viewBox.x + wide.viewBox.w).toBeCloseTo(project(8, 0, 0, 20)[0], 0);
    expect(wide.viewBox.x).toBeCloseTo(project(0, 8, 0, 20)[0], 0);
  });

  it('keeps a tall stack inside the viewBox and an actor above it last', () => {
    const items: Item[] = [];
    for (let x = 0; x < 3; x++) for (let y = 0; y < 3; y++) items.push({ x, y, z: 0, t: 'base' });
    for (let z = 1; z <= 12; z++) items.push({ x: 1, y: 1, z, t: 'floor' });
    for (const [, th] of THEMES) {
      const r = render({ items, u: 30 }, th);
      expect(r.viewBox.y).toBeLessThanOrEqual(project(1, 1, 13, 30)[1] - 15);
      expect(actorSlot(r.keys, [1, 1, 13])).toBe(r.keys.length);
    }
  });

  it('pads by u times pad, defaulting to 0.5', () => {
    const one: Item[] = [base()];
    const padded = render({ items: one, u: 30, pad: 0.35 }, light).viewBox;
    const bare = render({ items: one, u: 30, pad: 0 }, light).viewBox;
    expect(padded.w - bare.w).toBeCloseTo(2 * 30 * 0.35, 0);
    expect(render({ items: one, u: 30 }, light).viewBoxAttr).toBe(render({ items: one, u: 30, pad: 0.5 }, light).viewBoxAttr);
  });

  it('writes viewBox numbers equal to the viewBoxAttr numbers, in x y w h order', () => {
    for (const name of NAMES) for (const c of PARITY_CASES) {
      const th = adapted(name);
      const { scene, layers } = c.build({ port: th, ref: th });
      const r = render(scene, th, layers);
      expect(r.viewBoxAttr.split(' ').map(Number), `${name} ${c.name}`).toEqual([r.viewBox.x, r.viewBox.y, r.viewBox.w, r.viewBox.h]);
      expect(r.viewBoxAttr).toMatch(/^-?\d+\.\d -?\d+\.\d \d+\.\d \d+\.\d$/);
    }
  });
});

describe('render: unknown types (Review focus 4)', () => {
  it.each(NAMES)('throws on an unknown type in %s, naming the type and theme', (name) => {
    expect(() => render({ items: [base({ t: 'nope' as ItemType })], u: 30 }, adapted(name))).toThrow(
      `Unknown item type "nope" in theme "${name}"`,
    );
  });

  it('does not mistake an Object.prototype name for a style', () => {
    for (const t of ['toString', 'constructor', '__proto__']) {
      expect(() => render({ items: [base({ t: t as ItemType })], u: 30 }, dark)).toThrow(`Unknown item type "${t}" in theme "dark"`);
    }
  });

  it('fails loudly on a style the theme lacks, instead of drawing a fallback', () => {
    expect(() => render({ items: [base({ t: 'ghost' })], u: 30 }, dark)).toThrow('Unknown item type "ghost" in theme "dark"');
    expect(() => render({ items: [base({ t: 'rust' })], u: 30 }, light)).toThrow('Unknown item type "rust" in theme "light"');
  });
});

describe('escapeXml', () => {
  it('escapes the five characters', () => {
    expect(escapeXml('&')).toBe('&amp;');
    expect(escapeXml('<')).toBe('&lt;');
    expect(escapeXml('>')).toBe('&gt;');
    expect(escapeXml('"')).toBe('&quot;');
    expect(escapeXml("'")).toMatch(/^&(#39|#x27|apos);$/);
    expect(escapeXml(`&<>"'`)).not.toMatch(/[<>"']/);
  });

  it('escapes an ampersand once and leaves plain text alone', () => {
    expect(escapeXml('&lt;')).toBe('&amp;lt;');
    expect(escapeXml('Unit · Hash Maps')).toBe('Unit · Hash Maps');
    expect(escapeXml('')).toBe('');
  });
});

describe('cachedRender', () => {
  const items: Item[] = [base()];
  const layers: RenderLayers = { under: () => '<i/>' };

  it('returns the same object for the same scene, theme, and layers', () => {
    const scene: Scene = { items, u: 30 };
    expect(cachedRender(scene, light)).toBe(cachedRender(scene, light));
    expect(cachedRender(scene, light, undefined)).toBe(cachedRender(scene, light));
    expect(cachedRender(scene, light, layers)).toBe(cachedRender(scene, light, layers));
  });

  it('returns a different, equal-to-fresh result for another theme, layers, or scene object', () => {
    const scene: Scene = { items, u: 30 };
    const a = cachedRender(scene, light);
    expect(a).toEqual(render(scene, light));
    expect(cachedRender(scene, dark)).not.toBe(a);
    expect(cachedRender(scene, dark)).toEqual(render(scene, dark));
    expect(cachedRender(scene, light, layers)).not.toBe(a);
    expect(cachedRender(scene, light, layers)).toEqual(render(scene, light, layers));
    expect(cachedRender(scene, light, { ...layers })).not.toBe(cachedRender(scene, light, layers));
    expect(cachedRender(scene, light, {})).not.toBe(a);
    expect(cachedRender({ items, u: 30 }, light)).not.toBe(a);
  });

  it('renders once per scene, theme, and layers key', () => {
    const under = vi.fn(() => '');
    const spy: RenderLayers = { under };
    const scene: Scene = { items, u: 30 };
    cachedRender(scene, light, spy);
    cachedRender(scene, light, spy);
    cachedRender(scene, light, spy);
    expect(under).toHaveBeenCalledTimes(1);
    cachedRender(scene, dark, spy);
    expect(under).toHaveBeenCalledTimes(2);
    cachedRender({ ...scene }, light, spy);
    expect(under).toHaveBeenCalledTimes(3);
  });

  it('accepts frozen inputs', () => {
    const frozen: Scene = Object.freeze({ items: Object.freeze([Object.freeze(base())]), u: 30 });
    expect(() => cachedRender(frozen, light, Object.freeze({ ...layers }))).not.toThrow();
  });
});

describe('test helpers', () => {
  it('normalizeSvg collapses whitespace and trims the gaps around tags', () => {
    expect(normalizeSvg('  <g  a="1" >\n  <path d="M0 0"\n  />\n</g>  ')).toBe('<g a="1"><path d="M0 0"/></g>');
    expect(normalizeSvg('<text>a   b</text>')).toBe('<text>a b</text>');
  });

  it('lists the eleven fixtures plus 50 random scenes of 30 items', () => {
    expect(FIXTURES.map((f) => f.name)).toEqual([
      'island-hash-maps', 'island-not-started', 'island-due', 'island-landmark', 'district', 'finish', 'see-buckets',
      'feedback-right', 'feedback-wrong', 'yard', 'every-style',
    ]);
    expect(PARITY_CASES).toHaveLength(FIXTURES.length + 50);
    PARITY_CASES.slice(FIXTURES.length).forEach((c, n) => {
      expect(c.name).toBe(`random-${n}`);
      expect(c.build({ port: light, ref: light }).scene.items).toHaveLength(30);
    });
  });

  it('builds the scene and the reference side from one description', () => {
    for (const c of PARITY_CASES) for (const [, th] of THEMES) {
      const { scene, reference } = c.build({ port: th, ref: th });
      expect(reference.items, c.name).toEqual(scene.items);
      expect(reference.u, c.name).toBe(scene.u);
      expect(reference.o.pad, c.name).toBe(scene.pad);
    }
  });

  it('adaptReferenceTheme names the theme, moves lamp into special, and maps over to a boolean', () => {
    expect(light.name).toBe('light');
    expect(dark.name).toBe('dark');
    expect(typeof dark.special.lamp).toBe('function');
    expect(light.special.lamp({ x: 0, y: 0, z: 0, t: 'lamp' }, 30, () => {})).toBe('');
    expect(Object.keys(light.styles)).toEqual(Object.keys((ref.LIGHT as { styles: object }).styles));
    const ink = (t: Theme, dims?: { along: string; across: string }): string => t.over(30, () => {}, dims);
    expect(ink(light)).toBe('');
    expect(ink(light, YARD_DIMENSIONS)).toContain('UNIT 1-5');
    expect(ink(light, YARD_DIMENSIONS)).toContain('COURSE 1 OF 5');
  });

  it('builds the yard fixture with the reference calling over(u, track, true)', () => {
    const { reference } = FIXTURES.find((f) => f.name === 'yard')!.build({ port: light, ref: light });
    expect(reference.o.over?.(34, () => {})).toContain('COURSE 1 OF 5');
    expect(reference.o.tags).toHaveLength(1);
  });
});
