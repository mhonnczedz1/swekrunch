import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { checkFigureRefs } from './figure-check.ts';
import { defineFigures } from './figures.ts';
import type { LessonFigures } from './figures.ts';
import type { FigureRefSite } from './types.ts';

function Coats({ caption }: { caption: string }) {
  return (
    <figure>
      <svg>
        <text fontSize="13.5">coats</text>
      </svg>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

function SmallKeys({ caption }: { caption: string }) {
  return (
    <figure>
      <svg>
        <text fontSize="14">big</text>
        <text fontSize="11">small</text>
        <text style={{ fontSize: '9px' }}>smaller</text>
      </svg>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

function TableCheck({ caption }: { caption: string }) {
  return (
    <figure>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

function Broken(): never {
  throw new Error('boom');
}

const figures: LessonFigures = defineFigures({
  coats: { props: z.object({}), Component: Coats },
  keys: { props: z.object({}), Component: SmallKeys },
  tableCheck: { props: z.object({ buckets: z.number() }), Component: TableCheck },
  broken: { props: z.object({}), Component: Broken },
});

function site(name: string, props: Record<string, unknown> = {}): FigureRefSite {
  return { lessonId: 'les-a', name, props, file: 'content/les-a/lesson.yaml', line: 12, column: 7 };
}

const load = async () => figures;

describe('checkFigureRefs', () => {
  it('reports nothing for a valid ref', async () => {
    expect(await checkFigureRefs([site('coats')], load)).toEqual([]);
  });

  it('reports an unknown name with the defined ones', async () => {
    const issues = await checkFigureRefs([site('coatz')], load);
    expect(issues).toEqual([
      {
        severity: 'error',
        file: 'content/les-a/lesson.yaml',
        line: 12,
        column: 7,
        message: 'Figure "coatz" isn\'t in figures.tsx. Defined: broken, coats, keys, tableCheck.',
      },
    ]);
  });

  it('reports bad props with the first failing prop', async () => {
    const issues = await checkFigureRefs([site('tableCheck', { buckets: 'many' })], load);
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ severity: 'error', line: 12, column: 7 });
    expect(issues[0]?.message).toMatch(/^Figure "tableCheck" props: buckets: .+/);
  });

  it('reports a missing required prop by name', async () => {
    const issues = await checkFigureRefs([site('tableCheck')], load);
    expect(issues[0]?.message).toMatch(/^Figure "tableCheck" props: buckets: /);
  });

  it('accepts good props', async () => {
    expect(await checkFigureRefs([site('tableCheck', { buckets: 3 })], load)).toEqual([]);
  });

  it('reports text under the minimum once, with the smallest size', async () => {
    const issues = await checkFigureRefs([site('keys')], load);
    expect(issues).toEqual([
      {
        severity: 'error',
        file: 'content/les-a/lesson.yaml',
        line: 12,
        column: 7,
        message:
          'Figure "keys" draws text at 9 units. Figure text must be at least 12.5 (FIG_TEXT.sm), so it renders at 11px or more on a phone.',
      },
    ]);
  });

  it('reports a figures.tsx that will not load, once per lesson', async () => {
    const failing = async () => {
      throw new Error('Cannot find module');
    };
    const issues = await checkFigureRefs([site('coats'), site('keys')], failing);
    expect(issues).toEqual([
      {
        severity: 'error',
        file: 'content/les-a/lesson.yaml',
        line: 12,
        column: 7,
        message: "Couldn't load figures.tsx: Cannot find module",
      },
    ]);
  });

  it('loads each lesson once', async () => {
    let loads = 0;
    await checkFigureRefs([site('coats'), site('keys'), site('coats')], async () => {
      loads += 1;
      return figures;
    });
    expect(loads).toBe(1);
  });

  it('reports a figure that throws while rendering', async () => {
    const issues = await checkFigureRefs([site('broken')], load);
    expect(issues[0]?.message).toBe('Figure "broken" failed to render: boom');
  });
});
