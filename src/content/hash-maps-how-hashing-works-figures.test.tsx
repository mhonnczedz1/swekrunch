// @vitest-environment node
// The figures for Hash Maps lesson 1, "How hashing works" (docs/content/hash-maps/hash-maps.md, Task 7).
// Set SWK_FIGURE_DUMP to a folder under /tmp to also write every figure onto one page for a browser check.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { beforeAll, describe, expect, it } from 'vitest';
import figures from '../../content/courses/data-structures/hash-maps/how-hashing-works/figures.tsx';
import { loadIsolatedLessons } from './build/isolated-lessons.ts';
import { checkFigureRefs } from './figure-check.ts';
import type { LessonFigures } from './figures.ts';
import type { FigureRef } from './schema/index.ts';
import type { BuiltLesson, ContentBundle } from './types.ts';

const LESSON_DIR = resolve(import.meta.dirname, '../../content/courses/data-structures/hash-maps/how-hashing-works');
const FIGURES_FILE = resolve(LESSON_DIR, 'figures.tsx');
const EXAMPLE_JS = pathToFileURL(resolve(LESSON_DIR, 'examples/javascript/solution.js')).href;
const UI = resolve(import.meta.dirname, '../ui');

const NAMES = ['drawers', 'hashSteps', 'bucketRow', 'modCheck', 'spread', 'keyRow', 'movedKey', 'trace', 'listVsTuple', 'hashThenMod'];

type Example = { hashKey: (key: string) => number; bucketOf: (key: string, size: number) => number };
type Site = { stepId: string; where: string; figure: FigureRef; note?: string; frameProps?: Record<string, unknown> };

let bundle: ContentBundle;
let lesson: BuiltLesson;
let example: Example;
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

beforeAll(async () => {
  const loaded = loadIsolatedLessons([LESSON_DIR]);
  if (!loaded.bundle) throw new Error(`lesson did not load: ${JSON.stringify(loaded.issues)}`);
  bundle = loaded.bundle;
  lesson = bundle.lessons.find((l) => l.id === 'how-hashing-works') as BuiltLesson;
  example = (await import(EXAMPLE_JS)) as Example;
  sites = [];
  for (const step of lesson.steps) {
    const s = step as unknown as {
      id: string;
      figure?: FigureRef;
      frames?: { note: string; props: Record<string, unknown> }[];
      again?: { figure?: FigureRef };
    };
    if (s.figure) {
      sites.push({ stepId: s.id, where: 'figure', figure: s.figure });
      for (const f of s.frames ?? []) sites.push({ stepId: s.id, where: 'frame', figure: s.figure, note: f.note, frameProps: f.props });
    }
    if (s.again?.figure) sites.push({ stepId: s.id, where: 'again', figure: s.again.figure });
  }
});

const first = (name: string) => sites.find((s) => s.figure.name === name)!;

describe('how-hashing-works figures: the registry', () => {
  it('exports exactly the ten planned figures, each with props and a Component', () => {
    expect(Object.keys(figures).sort()).toEqual([...NAMES].sort());
    for (const def of Object.values(lib)) {
      expect(typeof def.props.safeParse).toBe('function');
      expect(def.Component).toBeTypeOf('function');
    }
  });

  it('passes checkFigureRefs for every ref the lesson makes', async () => {
    const refs = bundle.figureRefs.filter((r) => r.lessonId === 'how-hashing-works');
    expect(refs.length).toBeGreaterThan(0);
    expect(await checkFigureRefs(refs, async () => lib)).toEqual([]);
  });

  it('keeps the source flat: no raw text, font sizes, or class names', () => {
    const source = readFileSync(FIGURES_FILE, 'utf8');
    for (const banned of ['<text', 'fontSize', 'className']) expect(source, banned).not.toContain(banned);
  });
});

describe('how-hashing-works figures: rendering', () => {
  it('renders every figure, frame, and again-figure with an aria-label and one figcaption', () => {
    expect(sites.length).toBeGreaterThanOrEqual(NAMES.length);
    for (const site of sites) {
      const markup = render(site.figure, site.frameProps);
      const label = /aria-label="([^"]*)"/.exec(markup);
      expect(label?.[1], `${site.figure.name} aria-label`).toBeTruthy();
      expect(markup.match(/<figcaption/g) ?? [], `${site.figure.name} figcaption`).toHaveLength(1);
      expect(markup).toContain('viewBox="0 0 360 ');
      expect(texts(markup).length, `${site.figure.name} has text`).toBeGreaterThan(0);
    }
  });

  it('draws a shape beside the words in every figure (not text boxes only)', () => {
    for (const site of sites) {
      const markup = render(site.figure, site.frameProps);
      expect(markup, site.figure.name).toMatch(/<rect|<path|<line|<circle/);
      expect(markup, site.figure.name).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgb\(/);
    }
  });

  it('renders no "undefined" or "NaN" text (a prop that never reached the component)', () => {
    for (const site of sites) {
      const all = texts(render(site.figure, site.frameProps)).join(' ');
      expect(all, site.figure.name).not.toMatch(/undefined|NaN/);
    }
  });

  it('never uses the keys lesson 2 owns', () => {
    for (const site of sites) {
      const all = texts(render(site.figure, site.frameProps)).join(' ');
      for (const key of ['cat', 'dog', 'owl', 'elk']) expect(all, `${site.figure.name} ${key}`).not.toMatch(new RegExp(`\\b${key}\\b`));
    }
  });
});

describe('how-hashing-works figures: numbers agree with the lesson and the example code', () => {
  it('bucketRow: every frame matches hashKey and bucketOf, and marks the newest key', () => {
    const frames = sites.filter((s) => s.where === 'frame' && s.figure.name === 'bucketRow');
    expect(frames).toHaveLength(4);
    const seen: string[] = [];
    for (const frame of frames) {
      const props = parse(frame.figure, frame.frameProps) as { size: number; placed: [string, number, number][]; hot?: number };
      expect(props.size).toBe(8);
      for (const [key, hash, bucket] of props.placed) {
        expect(hash, `hash of ${key}`).toBe(example.hashKey(key));
        expect(bucket, `bucket of ${key}`).toBe(example.bucketOf(key, props.size));
      }
      const newest = props.placed[props.placed.length - 1]!;
      expect(props.hot).toBe(newest[2]);
      seen.push(newest[0]);
      const t = texts(render(frame.figure, frame.frameProps));
      for (const [key] of props.placed) expect(t, `${key} drawn`).toContain(key);
      expect(t.join(' ')).toContain(`${newest[1]} mod ${props.size} = ${newest[2]}`);
      for (let i = 0; i < props.size; i++) expect(t).toContain(String(i));
    }
    expect(seen).toEqual(['ab', 'ba', 'sun', 'pig']);
  });

  it('bucketRow: the starting figure shows 8 empty buckets', () => {
    const base = first('bucketRow');
    const t = texts(render(base.figure));
    for (let i = 0; i < 8; i++) expect(t).toContain(String(i));
  });

  it('hashSteps: ab hashes to 97 then 3105, step by step', () => {
    const props = parse(first('hashSteps').figure) as { word: string; steps: [string, number, number][] };
    let h = 0;
    for (const [i, [ch, code, next]] of props.steps.entries()) {
      expect(ch).toBe(props.word[i]);
      expect(code).toBe(props.word.charCodeAt(i));
      h = (h * 31 + code) % 2 ** 32;
      expect(next).toBe(h);
    }
    expect(h).toBe(example.hashKey(props.word));
    const t = texts(render(first('hashSteps').figure)).join(' ');
    expect(t).toContain('0 × 31 + 97');
    expect(t).toContain('97 × 31 + 98');
    expect(t).toContain('3105');
  });

  it('drawers: three parts, each in its own numbered drawer', () => {
    const props = parse(first('drawers').figure) as { parts: [string, number][] };
    expect(props.parts).toHaveLength(3);
    const t = texts(render(first('drawers').figure));
    for (const [name, n] of props.parts) {
      expect(t).toContain(name);
      expect(t).toContain(String(n));
    }
  });

  it('trace: ba goes from hash 3135 to bucket 7 of 8', () => {
    const props = parse(first('trace').figure) as { word: string; hash: number; size: number; bucket: number };
    expect(props.hash).toBe(example.hashKey(props.word));
    expect(props.bucket).toBe(example.bucketOf(props.word, props.size));
    expect([props.word, props.hash, props.size, props.bucket]).toEqual(['ba', 3135, 8, 7]);
    const t = texts(render(first('trace').figure)).join(' ');
    expect(t).toContain('3135');
    expect(t).toContain('mod 8');
  });

  it('hashThenMod: ab becomes 3105, then bucket 1', () => {
    const props = parse(first('hashThenMod').figure) as { word: string; hash: number; size: number; bucket: number };
    expect(props.hash).toBe(example.hashKey(props.word));
    expect(props.bucket).toBe(example.bucketOf(props.word, props.size));
    const t = texts(render(first('hashThenMod').figure));
    expect(t).toContain('3105');
    expect(t).toContain('mod 8');
  });

  it('movedKey: ab sits in bucket 1, and ba looks in bucket 7', () => {
    const props = parse(first('movedKey').figure) as { size: number; before: [string, number]; after: [string, number] };
    expect(props.before[1]).toBe(example.bucketOf(props.before[0], props.size));
    expect(props.after[1]).toBe(example.bucketOf(props.after[0], props.size));
    expect(props.before[1]).not.toBe(props.after[1]);
  });

  it('spread: both rows hold the same 8 keys over the same buckets', () => {
    const props = parse(first('spread').figure) as { buckets: number; even: number[]; piled: number[] };
    expect(props.even).toHaveLength(props.buckets);
    expect(props.piled).toHaveLength(props.buckets);
    const sum = (a: number[]) => a.reduce((x, y) => x + y, 0);
    expect(sum(props.even)).toBe(8);
    expect(sum(props.piled)).toBe(8);
  });

  it('listVsTuple: the same items in both', () => {
    const props = parse(first('listVsTuple').figure) as { list: number[]; tuple: number[] };
    expect(props.list).toEqual(props.tuple);
  });
});

describe('how-hashing-works figures: checks set up the question and never show the answer', () => {
  it('modCheck (and its again) shows the hash and the table, with no highlighted bucket', () => {
    const checks = sites.filter((s) => s.figure.name === 'modCheck');
    expect(checks.length).toBeGreaterThanOrEqual(1);
    for (const site of checks) {
      const props = parse(site.figure) as { hash: number; buckets: number };
      const markup = render(site.figure);
      expect(markup, 'no hot bucket').not.toContain('stroke-width:2.2');
      const t = texts(markup);
      expect(t.join(' ')).toContain(String(props.hash));
      expect(t).not.toContain(`${props.hash} mod ${props.buckets} = ${props.hash % props.buckets}`);
      expect(t.join(' ')).not.toMatch(/=\s*\d/);
    }
  });

  it('keyRow shows the six names and no rule or result', () => {
    const site = first('keyRow');
    const props = parse(site.figure) as { keys: string[] };
    const markup = render(site.figure);
    expect(markup, 'no hot bucket').not.toContain('stroke-width:2.2');
    const t = texts(markup);
    for (const k of props.keys) expect(t).toContain(k);
    expect(t.join(' ')).not.toMatch(/length|first letter|sum|31|same/i);
  });
});

describe('how-hashing-works figures: page for the browser check', () => {
  const dir = process.env.SWK_FIGURE_DUMP;
  it.skipIf(!dir)('writes every figure onto one page under SWK_FIGURE_DUMP', () => {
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
    const cards = lesson.steps
      .map((step) => {
        const group = sites.filter((s) => s.stepId === step.id);
        if (group.length === 0) return '';
        const body = group
          .map((s) => {
            const label = s.where === 'figure' ? 'figure' : s.where === 'frame' ? 'frame' : 'again';
            return `<div class="item"><p class="meta">${label}${s.note ? `: ${s.note}` : ''}</p>${render(s.figure, s.frameProps)}</div>`;
          })
          .join('\n');
        return `<section class="step"><h2>${step.id} <small>${(step as { kind: string }).kind}</small></h2><div class="items">${body}</div></section>`;
      })
      .join('\n');
    const page = `<!doctype html>
<html lang="en" data-theme="light"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>How hashing works: figures</title>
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
.meta{margin:8px 0 0;font:12px var(--font-mono);color:var(--muted)}
</style></head>
<body>
<div class="bar"><button data-theme-set="light">Light</button><button data-theme-set="dark">Dark</button><button data-width="360">360</button><button data-width="1280">1280</button><button data-width="">Fit</button></div>
<div class="wrap" id="wrap">${cards}</div>
<script>
document.querySelectorAll('[data-theme-set]').forEach(function(b){b.onclick=function(){document.documentElement.dataset.theme=b.dataset.themeSet}});
document.querySelectorAll('[data-width]').forEach(function(b){b.onclick=function(){document.getElementById('wrap').style.maxWidth=b.dataset.width?b.dataset.width+'px':''}});
if(matchMedia('(prefers-color-scheme: dark)').matches)document.documentElement.dataset.theme='dark';
</script>
</body></html>`;
    writeFileSync(resolve(dir!, 'how-hashing-works.html'), page);
  });
});
