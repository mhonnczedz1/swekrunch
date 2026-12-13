// Checks a lesson's figure refs against its figures.tsx. Vitest only: it renders with react-dom/server,
// which Node can't do for TSX, so the content script leaves these checks to the test run.
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import type { ContentIssue } from './build/issues.ts';
import type { LessonFigures } from './figures.ts';
import type { Id } from './schema/index.ts';
import type { FigureRefSite } from './types.ts';

/**
 * Smallest figure text in SVG units, so it renders at 11px or more on a phone. Mirrors the design-system
 * `FIG_TEXT.sm`; switch to that import once design-system Task 10 lands.
 */
const FIG_TEXT_SM = 12.5;

/**
 * `font-size="11"` (React's output for `fontSize`), `font-size:9px` or `font-size:0.5rem` in an inline style.
 * A bare number is in SVG units. `rem` is 16px. Em and % depend on the parent, so they are skipped.
 */
const FONT_SIZE = /font-size(?:=["']|\s*:\s*)\s*(\d+(?:\.\d+)?)(px|rem)?(?![\w%.])/g;

/** The `font` shorthand (`font:10px sans-serif`, `font:italic bold 10px/1.2 Arial`): its size has a unit. */
const FONT_SHORTHAND = /(?<![\w-])font\s*:\s*([^;"]*)/g;
const SHORTHAND_SIZE = /(?<![\w.])(\d+(?:\.\d+)?)(px|rem)(?![\w%.])/;

const REM = 16;
const toUnits = (value: string, unit: string | undefined): number => Number(value) * (unit === 'rem' ? REM : 1);

function smallestFontSize(markup: string): number | null {
  const sizes: number[] = [];
  for (const match of markup.matchAll(FONT_SIZE)) sizes.push(toUnits(match[1] as string, match[2]));
  for (const match of markup.matchAll(FONT_SHORTHAND)) {
    const size = SHORTHAND_SIZE.exec(match[1] as string);
    if (size) sizes.push(toUnits(size[1] as string, size[2]));
  }
  return sizes.length === 0 ? null : Math.min(...sizes);
}

function message(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

export async function checkFigureRefs(
  refs: readonly FigureRefSite[],
  load: (lessonId: Id) => Promise<LessonFigures>,
): Promise<ContentIssue[]> {
  const issues: ContentIssue[] = [];
  const loaded = new Map<Id, { figures: LessonFigures } | { error: string }>();

  for (const site of refs) {
    const at = (text: string): ContentIssue => ({
      severity: 'error',
      file: site.file,
      line: site.line,
      column: site.column,
      message: text,
    });

    let entry = loaded.get(site.lessonId);
    if (!entry) {
      try {
        const figures: unknown = await load(site.lessonId);
        if (typeof figures !== 'object' || figures === null) {
          entry = { error: 'figures.tsx has no default export. Use export default defineFigures({...}).' };
          issues.push(at(entry.error));
        } else {
          entry = { figures: figures as LessonFigures };
        }
      } catch (error) {
        entry = { error: message(error) };
        // One report per lesson, at its first ref.
        issues.push(at(`Couldn't load figures.tsx: ${entry.error}`));
      }
      loaded.set(site.lessonId, entry);
    }
    if ('error' in entry) continue;

    const def = Object.hasOwn(entry.figures, site.name) ? entry.figures[site.name] : undefined;
    if (!def) {
      const defined = Object.keys(entry.figures).sort().join(', ') || '(none)';
      issues.push(at(`Figure "${site.name}" isn't in figures.tsx. Defined: ${defined}.`));
      continue;
    }
    if (typeof def !== 'object' || typeof def.props?.safeParse !== 'function' || def.Component === undefined) {
      issues.push(at(`Figure "${site.name}" is missing props or Component in figures.tsx.`));
      continue;
    }

    const parsed = def.props.safeParse(site.props);
    if (!parsed.success) {
      const first = parsed.error.issues[0];
      const path = first?.path.join('.') ?? '';
      issues.push(at(`Figure "${site.name}" props: ${path ? `${path}: ` : ''}${first?.message ?? 'invalid'}`));
      continue;
    }

    let markup: string;
    try {
      markup = renderToStaticMarkup(createElement(def.Component, { ...parsed.data, alt: '', caption: '' }));
    } catch (error) {
      issues.push(at(`Figure "${site.name}" failed to render: ${message(error)}`));
      continue;
    }

    const smallest = smallestFontSize(markup);
    if (smallest !== null && smallest < FIG_TEXT_SM) {
      issues.push(
        at(
          `Figure "${site.name}" draws text at ${smallest} units. Figure text must be at least ${FIG_TEXT_SM} (FIG_TEXT.sm), so it renders at 11px or more on a phone.`,
        ),
      );
    }
  }
  return issues;
}
