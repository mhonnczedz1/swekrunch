import { Fragment } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { Arrow } from './arrow';
import { Box } from './box';
import { Buckets } from './buckets';
import { Figure } from './figure';
import { Gauge } from './gauge';
import { Label } from './label';
import { Tree } from './tree';
import { FIG_TEXT } from '../tokens';

const html = (el: React.ReactElement) => renderToStaticMarkup(el);
const count = (s: string, re: RegExp) => (s.match(re) ?? []).length;

describe('Figure', () => {
  const out = html(
    <Figure height={66} alt="Load factor gauge" caption="Load factor, with the resize line" number={3}>
      <Box x={0} y={0} w={10} h={10} />
    </Figure>,
  );
  it('renders the svg, role, label, caption and max width', () => {
    expect(out).toContain('viewBox="0 0 360 66"');
    expect(out).toContain('role="img"');
    expect(out).toContain('aria-label="Load factor gauge"');
    expect(out).toContain('<figcaption');
    expect(out).toContain('Fig. 3 · Load factor, with the resize line');
    expect(out).toMatch(/max-width:\s*450px/);
  });
  it('gives two figures in one tree different marker ids', () => {
    const two = html(
      <Fragment>
        <Figure height={20} alt="a" caption="a">
          <Arrow from={[0, 0]} to={[10, 10]} />
        </Figure>
        <Figure height={20} alt="b" caption="b">
          <Arrow from={[0, 0]} to={[10, 10]} />
        </Figure>
      </Fragment>,
    );
    const ids = [...two.matchAll(/<marker id="([^"]+)"/g)].map((m) => m[1]);
    expect(ids).toHaveLength(4);
    expect(new Set(ids).size).toBe(4);
    for (const id of ids) expect(id).toMatch(/^[A-Za-z0-9_-]+$/);
    const refs = [...two.matchAll(/marker-end="url\(#([^)]+)\)"/g)].map((m) => m[1]);
    expect(refs).toHaveLength(2);
    for (const r of refs) expect(ids).toContain(r);
    expect(refs[0]).not.toBe(refs[1]);
  });
  it('omits the figure number when not set', () => {
    expect(html(<Figure height={10} alt="a" caption="Just a caption"><g /></Figure>)).toContain('>Just a caption<');
  });
  it('requires alt and caption', () => {
    // @ts-expect-error alt is required
    void (<Figure height={10} caption="c"><g /></Figure>);
    // @ts-expect-error caption is required
    void (<Figure height={10} alt="a"><g /></Figure>);
  });
});

describe('Label', () => {
  it('sm is 12.5 units', () => {
    expect(FIG_TEXT.sm).toBe(12.5);
    expect(html(<svg><Label x={1} y={2} size="sm">hi</Label></svg>)).toContain('font-size="12.5"');
  });
  it('accent tone fills with accent-text', () => {
    expect(html(<svg><Label x={1} y={2} tone="accent">hi</Label></svg>)).toContain('fill:var(--accent-text)');
  });
  it('halo adds a stroke', () => {
    const s = html(<svg><Label x={1} y={2} halo>hi</Label></svg>);
    expect(s).toContain('stroke:var(--fig-halo)');
    expect(s).toContain('paint-order:stroke');
  });
});

describe('Buckets', () => {
  const s = html(<svg><Buckets x={0} y={0} count={5} size={40} hot={[2]} items={{ 2: ['cat', 'dog', 'elk'] }} /></svg>);
  it('draws 5 bucket rects plus 2 chained boxes and 2 connectors', () => {
    expect(count(s, /<rect /g)).toBe(7);
    expect(count(s, /<line /g)).toBe(2);
  });
  it('hot bucket has accent stroke at 2.2', () => {
    expect(s).toContain('stroke:var(--accent);stroke-width:2.2');
  });
});

describe('Gauge', () => {
  it('draws the fill and threshold', () => {
    const s = html(<svg><Gauge x={8} y={24} width={344} value={0.8} threshold={0.75} thresholdLabel="resize above 0.75" /></svg>);
    expect(s).toContain('width="275.2"');
    expect(s).toContain('fill:var(--accent)');
    expect(s).toContain('x1="266"');
    expect(s).toContain('resize above 0.75');
  });
  it('uses ink when under the threshold', () => {
    const s = html(<svg><Gauge x={0} y={0} width={100} value={0.5} threshold={0.75} thresholdLabel="t" /></svg>);
    expect(s).toContain('width="50"');
    expect(s).not.toContain('width="50" height="12" rx="6" style="fill:var(--accent)');
  });
  it('null value draws no fill rect', () => {
    const s = html(<svg><Gauge x={8} y={24} width={344} value={null} threshold={0.75} thresholdLabel="t" /></svg>);
    expect(count(s, /<rect /g)).toBe(1);
  });
});

describe('Tree', () => {
  it('draws 7 circles and 6 lines', () => {
    const nodes = Array.from({ length: 7 }, (_, i) => ({ x: 20 * i, y: 10, label: `k${i}`, hot: i === 0 }));
    const edges = [[0, 1], [0, 2], [1, 3], [1, 4], [2, 5], [2, 6]] as const;
    const s = html(<svg><Tree nodes={nodes} edges={edges} /></svg>);
    expect(count(s, /<circle /g)).toBe(7);
    expect(count(s, /<line /g)).toBe(6);
    expect(s).toContain('r="16"');
  });
});
