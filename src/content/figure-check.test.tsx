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

function Edge({ size }: { size: number }) {
  return (
    <svg>
      <text fontSize={size}>edge</text>
    </svg>
  );
}

function PxAndEm() {
  return (
    <svg>
      <text fontSize="11px">px</text>
    </svg>
  );
}

function EmSizes() {
  return (
    <svg>
      <text fontSize="0.5em">em</text>
      <text style={{ fontSize: '50%' }}>pct</text>
    </svg>
  );
}

/** One text node per case, so the test reads the smallest size the check finds. */
const SIZE_CASES: Record<string, () => React.JSX.Element> = {
  shorthand: () => <text style={{ font: '10px sans-serif' }}>x</text>,
  shorthandFull: () => <text style={{ font: 'italic bold 10px/1.2 Arial' }}>x</text>,
  rem: () => <text style={{ fontSize: '0.5rem' }}>x</text>,
  remAttr: () => <text fontSize="0.5rem">x</text>,
  unitlessStyle: () => <text style={{ fontSize: 10 }}>x</text>,
  unitlessAttr: () => <text fontSize={10}>x</text>,
  svgAttr: () => <text fontSize="10">x</text>,
};

function SizeCase({ which }: { which: string }) {
  const Case = SIZE_CASES[which] as () => React.JSX.Element;
  return (
    <svg>
      <Case />
    </svg>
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
  edge: { props: z.object({ size: z.number() }), Component: Edge },
  px: { props: z.object({}), Component: PxAndEm },
  em: { props: z.object({}), Component: EmSizes },
  size: { props: z.object({ which: z.string() }), Component: SizeCase },
  noProps: { Component: Coats } as never,
  noComponent: { props: z.object({}) } as never,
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
        message: 'Figure "coatz" isn\'t in figures.tsx. Defined: broken, coats, edge, em, keys, noComponent, noProps, px, size, tableCheck.',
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

  it('says (none) when figures.tsx defines nothing', async () => {
    const issues = await checkFigureRefs([site('coats')], async () => ({}));
    expect(issues[0]?.message).toBe('Figure "coats" isn\'t in figures.tsx. Defined: (none).');
  });

  it('reports px sizes under the minimum', async () => {
    const issues = await checkFigureRefs([site('px')], load);
    expect(issues[0]?.message).toMatch(/draws text at 11 units/);
  });

  it('does not flag exactly 12.5, and flags just under it', async () => {
    expect(await checkFigureRefs([site('edge', { size: 12.5 })], load)).toEqual([]);
    const issues = await checkFigureRefs([site('edge', { size: 12.4 })], load);
    expect(issues[0]?.message).toMatch(/draws text at 12.4 units/);
  });

  it.each([
    ['shorthand', 10],
    ['shorthandFull', 10],
    ['rem', 8],
    ['remAttr', 8],
    ['unitlessStyle', 10],
    ['unitlessAttr', 10],
    ['svgAttr', 10],
  ])('reads %s sizes (%s units)', async (which, units) => {
    const issues = await checkFigureRefs([site('size', { which })], load);
    expect(issues[0]?.message).toMatch(new RegExp(`draws text at ${units} units`));
  });

  it('accepts big enough shorthand and rem sizes', async () => {
    const big: Record<string, () => React.JSX.Element> = {
      a: () => <text style={{ font: '14px sans-serif' }}>x</text>,
      b: () => <text style={{ fontSize: '1rem' }}>x</text>,
      c: () => <text style={{ font: 'bold 1.2em sans-serif' }}>x</text>,
    };
    for (const [key, Case] of Object.entries(big)) {
      const defs = defineFigures({ f: { props: z.object({}), Component: () => <svg><Case /></svg> } });
      expect(await checkFigureRefs([site('f')], async () => defs), key).toEqual([]);
    }
  });

  it('ignores em and percent sizes', async () => {
    expect(await checkFigureRefs([site('em')], load)).toEqual([]);
  });

  it('reports a module with no default export once, at the first ref', async () => {
    for (const bad of [undefined, null, 'x']) {
      const issues = await checkFigureRefs([site('coats'), site('keys')], async () => bad as never);
      expect(issues).toEqual([
        {
          severity: 'error',
          file: 'content/les-a/lesson.yaml',
          line: 12,
          column: 7,
          message: 'figures.tsx has no default export. Use export default defineFigures({...}).',
        },
      ]);
    }
  });

  it('reports a def missing props or Component, never a TypeError', async () => {
    for (const name of ['noProps', 'noComponent']) {
      const issues = await checkFigureRefs([site(name)], load);
      expect(issues).toEqual([
        {
          severity: 'error',
          file: 'content/les-a/lesson.yaml',
          line: 12,
          column: 7,
          message: `Figure "${name}" is missing props or Component in figures.tsx.`,
        },
      ]);
    }
  });
});
