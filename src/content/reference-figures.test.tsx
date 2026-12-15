// @vitest-environment happy-dom
// The figures for the reference lesson "Collisions and load factor" (docs/content/content-format/content-format.md, Task 9).
// Set SWK_FIGURE_DUMP to a folder under /tmp to also write every figure onto one page for a browser check.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { createElement } from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { DEFS_SVG } from '@/engine';
import { beforeAll, describe, expect, it } from 'vitest';
import figures from '../../content/courses/data-structures/hash-maps/collisions-and-load-factor/figures.tsx';
import { loadIsolatedLessons } from './build/isolated-lessons.ts';
import { checkFigureRefs } from './figure-check.ts';
import type { LessonFigures } from './figures.ts';
import type { FigureRef } from './schema/index.ts';
import type { BuiltLesson, ContentBundle } from './types.ts';

const LESSON_ID = 'collisions-and-load-factor';
const LESSON_DIR = resolve(import.meta.dirname, '../../content/courses/data-structures/hash-maps/collisions-and-load-factor');
const FIGURES_FILE = resolve(LESSON_DIR, 'figures.tsx');
const UI = resolve(import.meta.dirname, '../ui');

const NAMES = ['coats', 'keys', 'loadGauge', 'chain', 'open', 'bucketScene', 'tableCheck', 'trace', 'allInOne', 'chainVsTree', 'resize'];

type Site = { stepId: string; where: string; figure: FigureRef; note?: string; frameProps?: Record<string, unknown> };

let bundle: ContentBundle;
let lesson: BuiltLesson;
let sites: Site[];

const lib = figures as LessonFigures;

function parse(figure: FigureRef, frameProps?: Record<string, unknown>) {
  const parsed = lib[figure.name]!.props.safeParse({ ...figure.props, ...frameProps });
  if (!parsed.success) throw new Error(`${figure.name}: ${parsed.error.message}`);
  return parsed.data as object;
}

function render(figure: FigureRef, frameProps?: Record<string, unknown>): string {
  const def = lib[figure.name]!;
  return renderToStaticMarkup(
    createElement(def.Component, { ...parse(figure, frameProps), alt: figure.alt ?? figure.caption, caption: figure.caption }),
  );
}

const unescape = (s: string) =>
  s.replace(/&quot;/g, '"').replace(/&#x27;/g, "'").replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>');
const texts = (markup: string) => [...markup.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => unescape(m[1] as string));

beforeAll(() => {
  const loaded = loadIsolatedLessons([LESSON_DIR]);
  if (!loaded.bundle) throw new Error(`lesson did not load: ${JSON.stringify(loaded.issues)}`);
  bundle = loaded.bundle;
  lesson = bundle.lessons.find((l) => l.id === LESSON_ID) as BuiltLesson;
  sites = [];
  for (const step of lesson.steps) {
    const s = step as unknown as {
      id: string;
      figure?: FigureRef;
      figures?: Record<string, FigureRef>;
      frames?: { note: string; props: Record<string, unknown> }[];
      again?: { figure?: FigureRef };
      answerFigure?: FigureRef;
    };
    if (s.figure) {
      sites.push({ stepId: s.id, where: 'figure', figure: s.figure });
      for (const f of s.frames ?? []) sites.push({ stepId: s.id, where: 'frame', figure: s.figure, note: f.note, frameProps: f.props });
    }
    for (const [slot, f] of Object.entries(s.figures ?? {})) sites.push({ stepId: s.id, where: `figures.${slot}`, figure: f });
    if (s.again?.figure) sites.push({ stepId: s.id, where: 'again', figure: s.again.figure });
    if (s.answerFigure) sites.push({ stepId: s.id, where: 'answerFigure', figure: s.answerFigure });
  }
});

/** Mounts a figure on the client in the given theme and returns its markup (the voxel scene draws only after mount). */
async function renderLive(figure: FigureRef, frameProps: Record<string, unknown> | undefined, theme: 'light' | 'dark'): Promise<string> {
  (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;
  document.documentElement.dataset.theme = theme;
  const host = document.createElement('div');
  document.body.append(host);
  const root = createRoot(host);
  const def = lib[figure.name]!;
  await act(async () => {
    root.render(createElement(def.Component, { ...parse(figure, frameProps), alt: figure.alt ?? figure.caption, caption: figure.caption }));
  });
  const html = host.innerHTML;
  await act(async () => root.unmount());
  host.remove();
  return html;
}

const first = (name: string) => sites.find((s) => s.figure.name === name)!;
const frames = () => sites.filter((s) => s.where === 'frame' && s.figure.name === 'bucketScene');

describe('collisions-and-load-factor figures: the registry', () => {
  it('exports exactly the eleven planned figures, each with props and a Component', () => {
    expect(Object.keys(figures).sort()).toEqual([...NAMES].sort());
    for (const def of Object.values(lib)) {
      expect(typeof def.props.safeParse).toBe('function');
      expect(def.Component).toBeTypeOf('function');
    }
  });

  it('passes checkFigureRefs for every ref the lesson makes', async () => {
    const refs = bundle.figureRefs.filter((r) => r.lessonId === LESSON_ID);
    expect(refs.length).toBeGreaterThan(0);
    expect(await checkFigureRefs(refs, async () => lib)).toEqual([]);
  });

  it('keeps the source flat: no raw text, font sizes, or class names', () => {
    const source = readFileSync(FIGURES_FILE, 'utf8');
    for (const banned of ['<text', 'fontSize', 'className']) expect(source, banned).not.toContain(banned);
  });
});

describe('collisions-and-load-factor figures: rendering', () => {
  it('places every one of the 11 figures at least once', () => {
    expect([...new Set(sites.map((s) => s.figure.name))].sort()).toEqual([...NAMES].sort());
  });

  it('renders every figure and frame with an aria-label and one figcaption', () => {
    for (const site of sites) {
      const markup = render(site.figure, site.frameProps);
      const label = /aria-label="([^"]*)"/.exec(markup);
      expect(label?.[1], `${site.figure.name} aria-label`).toBeTruthy();
      expect(markup.match(/<figcaption/g) ?? [], `${site.figure.name} figcaption`).toHaveLength(1);
      expect(markup).toContain('viewBox="0 0 360 ');
      if (site.figure.name === 'bucketScene') continue; // its text is drawn on the client (bucket-scene-voxel.test.tsx)
      expect(texts(markup).length, `${site.figure.name} has text`).toBeGreaterThan(0);
    }
  });

  it('draws a shape beside the words in every figure, with no hard-coded colors', () => {
    for (const site of sites) {
      const markup = render(site.figure, site.frameProps);
      expect(markup, site.figure.name).toMatch(/<rect|<path|<line|<circle/);
      expect(markup, site.figure.name).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgb\(/);
    }
  });

  it('renders no "undefined" or "NaN" text', () => {
    for (const site of sites) {
      const all = texts(render(site.figure, site.frameProps)).join(' ');
      expect(all, site.figure.name).not.toMatch(/undefined|NaN/);
    }
  });

  it('keeps every label at 12.5 units or larger', () => {
    for (const site of sites.filter((x) => x.figure.name !== 'bucketScene')) {
      const sizes = [...render(site.figure, site.frameProps).matchAll(/<text[^>]*font-size="([\d.]+)"/g)].map((m) => Number(m[1]));
      expect(sizes.length).toBeGreaterThan(0);
      for (const s of sizes) expect(s, site.figure.name).toBeGreaterThanOrEqual(12.5);
    }
  });
});

describe('collisions-and-load-factor figures: numbers agree with the lesson', () => {
  it('coats: Ana, Ben, and hook 2 are drawn, and Ana and Ben share a hook', () => {
    const t = texts(render(first('coats').figure));
    for (const word of ['Ana', 'Ben', 'hook 2']) expect(t).toContain(word);
    for (let i = 0; i < 5; i++) expect(t).toContain(`hook ${i}`);
    const props = parse(first('coats').figure) as { hooks: number; coats: [string, number][] };
    expect(props.coats.find((c) => c[0] === 'Ana')![1]).toBe(2);
    expect(props.coats.find((c) => c[0] === 'Ben')![1]).toBe(2);
  });

  it('keys: the seven hashes mod 5 give 2, 2, 3, 2, 4, 0, 4', () => {
    const props = parse(first('keys').figure) as { size: number; keys: [string, number][] };
    expect(props.keys.map(([, h]) => h % props.size)).toEqual([2, 2, 3, 2, 4, 0, 4]);
    expect(props.keys.map(([k, h]) => `${k} → ${h}`)).toEqual(['cat → 7', 'dog → 12', 'owl → 3', 'elk → 22', 'ant → 9', 'bee → 15', 'yak → 4']);
    const t = texts(render(first('keys').figure));
    for (const [k, h] of props.keys) expect(t).toContain(`${k} → ${h}`);
    expect(t).toContain('empty');
  });

  it('chain and open: the same keys, chained in bucket 2 or probed on to 3 and 4', () => {
    const chain = parse(first('chain').figure) as { items: [string, number][]; hot: number };
    expect(chain.items.filter((i) => i[1] === chain.hot).map((i) => i[0])).toEqual(['cat', 'dog', 'elk']);
    const open = parse(first('open').figure) as { items: [string, number][]; hot: number[]; note: string };
    expect(open.items.map((i) => i[1])).toEqual([0, 2, 3, 4]);
    expect(open.hot).toEqual([3, 4]);
    expect(texts(render(first('open').figure)).join(' ')).toContain(open.note);
  });

  it('loadGauge: 0.8 is past the 0.75 line and labeled 4 ÷ 5 = 0.8', () => {
    const t = texts(render(first('loadGauge').figure));
    expect(t.join(' ')).toContain('4 ÷ 5 = 0.8');
    expect(t.join(' ')).toContain('0.75');
  });

  it('bucketScene: six frames, items match the lesson, and the last one has 10 buckets', () => {
    const fs = frames();
    expect(fs).toHaveLength(6);
    const parsed = fs.map((f) => parse(f.figure, f.frameProps) as { size: number; items: [string, number][]; hot?: number });
    expect(parsed.map((p) => p.items)).toEqual([
      [],
      [['cat', 2]],
      [['cat', 2], ['dog', 2]],
      [['cat', 2], ['dog', 2], ['owl', 3]],
      [['cat', 2], ['dog', 2], ['owl', 3], ['elk', 2]],
      [['cat', 7], ['dog', 2], ['owl', 3], ['elk', 2]],
    ]);
    expect(parsed.map((p) => p.size)).toEqual([5, 5, 5, 5, 5, 10]);
    expect(parsed.map((p) => p.hot)).toEqual([undefined, undefined, 2, undefined, 2, undefined]);
    const alt = /aria-label="([^"]*)"/.exec(render(fs[0]!.figure, fs[0]!.frameProps));
    expect(alt?.[1]).toBe('Hash table buckets with stacked items');
  });

  // The voxel scene's markup is drawn on the client; src/content/bucket-scene-voxel.test.tsx covers keys, bucket numbers, and the chrome.

  it('trace: the chain of cat, dog, elk is walked to elk in bucket 2', () => {
    const props = parse(first('trace').figure) as { bucket: number; chain: string[]; target: string };
    expect([props.bucket, props.chain, props.target]).toEqual([2, ['cat', 'dog', 'elk'], 'elk']);
    const t = texts(render(first('trace').figure));
    for (const k of props.chain) expect(t).toContain(k);
    expect(t).toContain('elk? yes');
    expect(t).toContain('cat? no');
  });

  it('allInOne: six keys in bucket 2 of 5 leave four buckets empty', () => {
    const props = parse(first('allInOne').figure) as { size: number; bucket: number; keys: string[] };
    expect(props.keys).toHaveLength(6);
    const t = texts(render(first('allInOne').figure));
    for (const k of props.keys) expect(t).toContain(k);
    expect(t.join(' ')).toContain('4 buckets empty');
    expect(t.join(' ')).toContain('6 items');
  });

  it('chainVsTree: seven keys as a chain and as a balanced tree', () => {
    const t = texts(render(first('chainVsTree').figure));
    for (let k = 1; k <= 7; k++) expect(t.filter((x) => x === `k${k}`)).toHaveLength(2);
  });

  it('resize: five buckets with a chain of three become ten with a chain of two', () => {
    const props = parse(first('resize').figure) as {
      threshold: number;
      before: { size: number; items: [string, number][] };
      after: { size: number; items: [string, number][] };
    };
    expect(props.before.size).toBe(5);
    expect(props.after.size).toBe(10);
    const longest = (items: [string, number][]) => Math.max(...Object.values(Object.groupBy(items, (i) => i[1])).map((g) => g!.length));
    expect(longest(props.before.items)).toBe(3);
    expect(longest(props.after.items)).toBe(2);
    const t = texts(render(first('resize').figure)).join(' ');
    expect(t).toContain('before: 5 buckets, 4 items');
    expect(t).toContain('after: 10 buckets, load 0.4');
    expect(t).toContain('load 0.8');
  });
});

describe('collisions-and-load-factor figures: the check sets up the question and never shows the answer', () => {
  it('tableCheck shows 8 buckets and 7 items, with no ratio and no verdict', () => {
    const props = parse(first('tableCheck').figure) as { buckets: number; items: number };
    expect([props.buckets, props.items]).toEqual([8, 7]);
    const markup = render(first('tableCheck').figure);
    const t = texts(markup);
    for (let b = 0; b < 8; b++) expect(t).toContain(String(b));
    expect(t.filter((x) => x === '●')).toHaveLength(7);
    expect(markup, 'no hot bucket').not.toContain('stroke-width:2.2');
    const all = t.join(' ');
    expect(all).not.toMatch(/0\.875|1\.14|=\s*\d|÷|yes|no\b|resizes/i);
  });
});

describe('collisions-and-load-factor figures: page for the browser check', () => {
  const dir = process.env.SWK_FIGURE_DUMP;
  it.skipIf(!dir)('writes every figure onto one page under SWK_FIGURE_DUMP', async () => {
    expect(dir!.startsWith('/tmp/')).toBe(true);
    mkdirSync(dir!, { recursive: true });
    const css = ['tokens/scale.css', 'tokens/theme.css', 'base.css']
      .map((f) => readFileSync(resolve(UI, f), 'utf8'))
      .join('\n');
    const figureCss = readFileSync(resolve(UI, 'figure/figure.module.css'), 'utf8')
      .replace(/\.mini[^{]*\{[^}]*\}/g, '')
      .replace(/\.figure\b/g, 'figure[data-figure]')
      .replace(/\.svg\b/g, 'figure[data-figure] svg')
      .replace(/\.caption\b/g, 'figure[data-figure] figcaption');
    // The voxel figure draws only on the client, so mount it for each theme and keep both versions; CSS shows the live one.
    const live = new Map<Site, string>();
    for (const s of sites.filter((x) => x.figure.name === 'bucketScene')) {
      const light = await renderLive(s.figure, s.frameProps, 'light');
      const dark = await renderLive(s.figure, s.frameProps, 'dark');
      live.set(s, `<div class="v-light">${light}</div><div class="v-dark">${dark}</div>`);
    }
    delete document.documentElement.dataset.theme;
    const cards = lesson.steps
      .map((step) => {
        const group = sites.filter((s) => s.stepId === step.id);
        if (group.length === 0) return '';
        const body = group
          .map((s) => {
            const label = s.where === 'figure' ? 'figure' : s.where === 'frame' ? 'frame' : 'again';
            return `<div class="item"><p class="meta">${label}${s.note ? `: ${s.note}` : ''}</p>${live.get(s) ?? render(s.figure, s.frameProps)}</div>`;
          })
          .join('\n');
        return `<section class="step"><h2>${step.id} <small>${(step as { kind: string }).kind}</small></h2><div class="items">${body}</div></section>`;
      })
      .join('\n');
    const page = `<!doctype html>
<html lang="en" data-theme="light"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Collisions and load factor: figures</title>
<style>
${css}
${figureCss}
.bar{position:sticky;top:0;z-index:2;display:flex;gap:8px;padding:8px 12px;background:var(--bg);border-bottom:1px solid var(--line)}
.bar button{font:inherit;padding:4px 10px;border:1px solid var(--line-control);background:var(--card);color:var(--ink);border-radius:6px;cursor:pointer}
.wrap{margin:0 auto;padding:12px;width:100%}
.step{margin:0 0 24px}
.step h2{font-size:18px;margin-bottom:6px}
.step small{font:12px var(--font-mono);color:var(--muted);margin-left:6px}
.items{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(100%,340px),1fr));gap:8px 20px}
.item{min-width:0}
html[data-theme=dark] .v-light,html:not([data-theme=dark]) .v-dark{display:none}
.meta{margin:8px 0 0;font:12px var(--font-mono);color:var(--muted)}
</style></head>
<body>
${DEFS_SVG}
<div class="bar"><button data-theme-set="light">Light</button><button data-theme-set="dark">Dark</button><button data-width="360">360</button><button data-width="1280">1280</button><button data-width="">Fit</button></div>
<div class="wrap" id="wrap">${cards}</div>
<script>
document.querySelectorAll('[data-theme-set]').forEach(function(b){b.onclick=function(){document.documentElement.dataset.theme=b.dataset.themeSet}});
document.querySelectorAll('[data-width]').forEach(function(b){b.onclick=function(){document.getElementById('wrap').style.maxWidth=b.dataset.width?b.dataset.width+'px':''}});
if(matchMedia('(prefers-color-scheme: dark)').matches)document.documentElement.dataset.theme='dark';
</script>
</body></html>`;
    writeFileSync(resolve(dir!, 'collisions-and-load-factor.html'), page);
  });
});
