// @vitest-environment node
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import figures from '../../content/courses/data-structures/hash-maps/sets-counting-and-grouping/figures.tsx';
import { loadIsolatedLessons } from './build/isolated-lessons.ts';
import { formatIssue } from './build/issues.ts';
import { checkFigureRefs } from './figure-check.ts';
import type { LessonFigures } from './figures.ts';
import type { BuiltLesson, ContentBundle } from './types.ts';

const LESSON_DIR = resolve(import.meta.dirname, '../../content/courses/data-structures/hash-maps/sets-counting-and-grouping');
const FIGURES_FILE = resolve(LESSON_DIR, 'figures.tsx');
const LESSON_ID = 'sets-counting-and-grouping';
const NAMES = ['bins', 'setVsMap', 'tallyTable', 'wordList', 'groupRows', 'orderRuns', 'trace', 'pointKeys', 'seenSet'];

const loaded = loadIsolatedLessons([LESSON_DIR]);

function getBundle(): ContentBundle {
  if (loaded.bundle === null) {
    throw new Error(`The lesson did not load:\n${loaded.issues.filter((i) => i.severity === 'error').map(formatIssue).join('\n')}`);
  }
  return loaded.bundle;
}

type Placed = { stepId: string; name: string; caption: string; alt: string; props: Record<string, unknown>; note?: string };

/** Every figure the lesson draws, one entry per step and per frame, with the props the player would pass. */
function placedFigures(): Placed[] {
  const lesson = getBundle().lessons[0] as BuiltLesson;
  const out: Placed[] = [];
  for (const step of lesson.steps) {
    const figure = (step as { figure?: { name: string; caption: string; alt?: string; props?: Record<string, unknown> } }).figure;
    if (!figure) continue;
    const frames = (step as { frames?: { note: string; props: Record<string, unknown> }[] }).frames;
    const base = { stepId: step.id, name: figure.name, caption: figure.caption, alt: figure.alt ?? figure.caption };
    if (frames) for (const f of frames) out.push({ ...base, props: { ...figure.props, ...f.props }, note: f.note });
    else out.push({ ...base, props: figure.props ?? {} });
  }
  return out;
}

function render(p: Placed): string {
  const def = (figures as LessonFigures)[p.name];
  if (!def) throw new Error(`No figure ${p.name}`);
  const parsed = def.props.parse(p.props);
  return renderToStaticMarkup(createElement(def.Component, { ...parsed, alt: p.alt, caption: p.caption }));
}

const texts = (markup: string): string[] => [...markup.matchAll(/<text[^>]*>([^<]*)<\/text>/g)].map((m) => m[1] as string);

describe('figures.tsx', () => {
  it('exports exactly the lesson 3 figure names', () => {
    expect(Object.keys(figures).sort()).toEqual([...NAMES].sort());
  });

  it('passes checkFigureRefs for every ref in the lesson', async () => {
    const issues = await checkFigureRefs(getBundle().figureRefs, async () => figures as LessonFigures);
    expect(issues.map(formatIssue)).toEqual([]);
    expect(getBundle().figureRefs.length).toBeGreaterThan(0);
  });

  it('renders no "undefined" or "NaN" text (a prop that never reached the component)', () => {
    for (const p of placedFigures()) {
      expect(texts(render(p)).join(' '), p.name).not.toMatch(/undefined|NaN/);
    }
  });

  it('uses every figure name somewhere in the lesson', () => {
    const used = new Set(placedFigures().map((p) => p.name));
    expect([...used].sort()).toEqual([...NAMES].sort());
  });

  it('renders every placed figure with an aria-label and one figcaption', () => {
    for (const p of placedFigures()) {
      const markup = render(p);
      expect(markup, `${p.stepId} ${p.name}`).toMatch(/aria-label="[^"]+"/);
      expect(markup.match(/<figcaption/g)?.length, `${p.stepId} ${p.name}`).toBe(1);
      expect(texts(markup).length, `${p.stepId} ${p.name} has text`).toBeGreaterThan(0);
    }
  });

  it('stays flat: no raw text, font sizes, or class names in the source', () => {
    const source = readFileSync(FIGURES_FILE, 'utf8');
    for (const banned of ['<text', 'fontSize', 'className']) expect(source).not.toContain(banned);
  });

  it('never uses the keys lesson 2 owns', () => {
    for (const p of placedFigures()) {
      const all = texts(render(p)).join(' ');
      expect(all, `${p.stepId} ${p.name}`).not.toMatch(/\b(cat|dog|owl|elk)\b/);
    }
  });

  it('draws groups that match the JavaScript example, entry by entry', async () => {
    const example = (await import(pathToFileURL(resolve(LESSON_DIR, 'examples/javascript/solution.js')).href)) as {
      groupByLength: (words: string[]) => Map<number, string[]>;
    };
    const frames = placedFigures().filter((p) => p.name === 'groupRows');
    expect(frames.length).toBeGreaterThanOrEqual(5);
    for (const p of frames) {
      const words = p.props.words as string[];
      const entries = [...example.groupByLength(words).entries()].sort(([a], [b]) => a - b);
      // After the two header labels, each group draws its length, then its words in order.
      const drawn = texts(render(p)).slice(2);
      const expected = [...example.groupByLength(words).entries()].flatMap(([len, ws]) => [String(len), ...ws]);
      expect(drawn, p.note).toEqual(expected);
      expect(entries.map(([len]) => len).length).toBeGreaterThan(0);
    }
    // The last frame is the full five-word list from the lesson text.
    const last = frames.at(-1) as Placed;
    expect(last.props.words).toEqual(['fig', 'pear', 'kiwi', 'plum', 'nut']);
  });

  it('draws the tally and trace numbers the example returns', async () => {
    const example = (await import(pathToFileURL(resolve(LESSON_DIR, 'examples/javascript/solution.js')).href)) as {
      tally: (words: string[]) => Map<string, number>;
      groupByLength: (words: string[]) => Map<number, string[]>;
    };
    for (const p of placedFigures().filter((q) => q.name === 'tallyTable' || q.name === 'trace')) {
      const words = p.props.words as string[];
      const counts = p.props.counts as [string, number][];
      expect(counts, p.stepId).toEqual([...example.tally(words).entries()]);
      if (p.name === 'trace') {
        const groups = p.props.groups as [number, string[]][];
        expect(groups).toEqual([...example.groupByLength(p.props.groupWords as string[]).entries()]);
      }
    }
  });

  it('does not show the answer in a check figure', () => {
    for (const p of placedFigures().filter((q) => q.stepId.startsWith('scg-check'))) {
      const all = texts(render(p)).join(' ');
      // check 1 asks for the key count, check 2 for the group, check 3 for the reason.
      expect(all, p.stepId).not.toMatch(/unspecified|on purpose|\btally\b|\bgroup/i);
      if (p.name === 'wordList') expect(all, p.stepId).not.toMatch(/[:=]|\b\d+\b/);
    }
  });
});

// ---------------------------------------------------------------------------
// Optional dump for the browser check: SWK_FIGURE_DUMP=/tmp/swk-shots
// ---------------------------------------------------------------------------

const DUMP = process.env.SWK_FIGURE_DUMP;
const read = (path: string): string => readFileSync(resolve(import.meta.dirname, '..', 'ui', path), 'utf8');

const escapeHtml = (s: string): string => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

describe.skipIf(!DUMP)('figure dump', () => {
  it('writes every figure on one page', () => {
    const dir = resolve(DUMP as string);
    if (!dir.startsWith('/tmp/')) throw new Error('SWK_FIGURE_DUMP must be a path under /tmp');
    mkdirSync(dir, { recursive: true });

    const steps = new Map<string, Placed[]>();
    for (const p of placedFigures()) steps.set(p.stepId, [...(steps.get(p.stepId) ?? []), p]);

    const sections = [...steps.entries()]
      .map(([id, list]) => {
        const cells = list
          .map(
            (p) =>
              `<div class="cell">${p.note ? `<p class="note">${escapeHtml(p.note)}</p>` : ''}${render(p)}</div>`,
          )
          .join('\n');
        return `<section><h2>${escapeHtml(id)} <small>${escapeHtml(list[0]?.name ?? '')}</small></h2><div class="grid">${cells}</div></section>`;
      })
      .join('\n');

    const css = [read('tokens/theme.css'), read('tokens/scale.css'), read('base.css')].join('\n');
    const html = `<!doctype html>
<html lang="en" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${LESSON_ID} figures</title>
<style>
${css}
.page { max-width: 1240px; margin: 0 auto; padding: 16px; }
.bar { display: flex; gap: 12px; align-items: center; margin-bottom: 12px; }
.bar button { font: inherit; color: var(--ink); background: var(--card); border: var(--border-w) solid var(--line); border-radius: var(--radius-card); padding: 6px 12px; }
section { margin-bottom: 28px; }
h2 small { font-family: var(--font-mono); font-size: 0.75em; color: var(--muted); margin-left: 8px; }
.grid { display: grid; grid-template-columns: 1fr; gap: 16px; }
@media (min-width: 900px) { .grid { grid-template-columns: repeat(2, minmax(0, 1fr)); } }
.cell { min-width: 0; background: var(--card); border: var(--border-w) solid var(--line-faint); border-radius: var(--radius-card); padding: 10px 12px; }
.note { margin: 0 0 4px; color: var(--muted); font-size: 0.875rem; }
figure[data-figure] { box-sizing: border-box; margin: 8px auto 4px 0; width: 100%; }
figure[data-figure] svg { display: block; width: 100%; height: auto; overflow: visible; }
figure[data-figure] figcaption { margin-top: 6px; font-family: var(--font-mono); font-size: 0.75rem; text-transform: uppercase; color: var(--muted); overflow-wrap: anywhere; }
</style>
</head>
<body>
<div class="page">
<div class="bar"><strong>${LESSON_ID}</strong><button type="button" id="theme">Switch to dark</button></div>
${sections}
</div>
<script>
const root = document.documentElement;
const button = document.getElementById('theme');
button.addEventListener('click', () => {
  const dark = root.dataset.theme !== 'dark';
  root.dataset.theme = dark ? 'dark' : 'light';
  button.textContent = dark ? 'Switch to light' : 'Switch to dark';
});
</script>
</body>
</html>
`;
    writeFileSync(resolve(dir, 'sets-counting-and-grouping.html'), html);
    expect(html).toContain('<figure');
  });
});
