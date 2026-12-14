import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { FigureView } from './figure-view.tsx';
import { defineFigures } from './figures.ts';
import type { FigureComponentProps } from './figures.ts';

type Props = { label?: string; tone?: string };

function Fake({ label, tone, alt, caption, number }: FigureComponentProps<Props>) {
  return (
    <figure data-label={label} data-tone={tone} data-number={number}>
      <svg role="img" aria-label={alt} />
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

const figures = defineFigures({
  fake: { props: z.object({ label: z.string().optional(), tone: z.string().optional() }), Component: Fake },
});

describe('FigureView', () => {
  it('passes the caption and renders one figcaption', () => {
    const html = renderToStaticMarkup(
      <FigureView figures={figures} figure={{ name: 'fake', caption: 'Two coats' }} />,
    );
    expect(html.match(/<figcaption/g)).toHaveLength(1);
    expect(html.match(/<figure/g)).toHaveLength(1);
    expect(html).toContain('<figcaption>Two coats</figcaption>');
  });

  it('uses the caption as alt when the ref has none', () => {
    const html = renderToStaticMarkup(
      <FigureView figures={figures} figure={{ name: 'fake', caption: 'Two coats' }} />,
    );
    expect(html).toContain('aria-label="Two coats"');
  });

  it('uses the ref alt when there is one', () => {
    const html = renderToStaticMarkup(
      <FigureView figures={figures} figure={{ name: 'fake', caption: 'Two coats', alt: 'A hook with two coats' }} />,
    );
    expect(html).toContain('aria-label="A hook with two coats"');
  });

  it('lets frame props override figure props', () => {
    const html = renderToStaticMarkup(
      <FigureView
        figures={figures}
        figure={{ name: 'fake', caption: 'c', props: { label: 'figure', tone: 'warm' } }}
        frameProps={{ label: 'frame' }}
      />,
    );
    expect(html).toContain('data-label="frame"');
    expect(html).toContain('data-tone="warm"');
  });

  it('renders nothing for an unknown name', () => {
    const html = renderToStaticMarkup(
      <FigureView figures={figures} figure={{ name: 'nope', caption: 'c' }} />,
    );
    expect(html).toBe('');
  });

  it('passes the number prop to the component', () => {
    const html = renderToStaticMarkup(
      <FigureView figures={figures} figure={{ name: 'fake', caption: 'c' }} number={3} />,
    );
    expect(html).toContain('data-number="3"');
  });

  it('renders the parsed props, so schema defaults apply', () => {
    const withDefault = defineFigures({
      fake: { props: z.object({ label: z.string().default('from-default') }), Component: Fake },
    });
    const html = renderToStaticMarkup(
      <FigureView figures={withDefault} figure={{ name: 'fake', caption: 'c' }} />,
    );
    expect(html).toContain('data-label="from-default"');
  });

  it('merges frame props over figure props before parsing', () => {
    const html = renderToStaticMarkup(
      <FigureView
        figures={figures}
        figure={{ name: 'fake', caption: 'c', props: { label: 'figure' } }}
        frameProps={{ tone: 'cool' }}
      />,
    );
    expect(html).toContain('data-label="figure"');
    expect(html).toContain('data-tone="cool"');
  });

  it('renders nothing when the props fail the schema', () => {
    const strict = defineFigures({ fake: { props: z.object({ label: z.string() }), Component: Fake } });
    const html = renderToStaticMarkup(
      <FigureView figures={strict} figure={{ name: 'fake', caption: 'c', props: { label: 5 } }} />,
    );
    expect(html).toBe('');
  });

  it('does not let frame props override alt or caption', () => {
    const html = renderToStaticMarkup(
      <FigureView
        figures={figures}
        figure={{ name: 'fake', caption: 'Real caption', alt: 'Real alt' }}
        frameProps={{ alt: 'Hijacked alt', caption: 'Hijacked caption' }}
      />,
    );
    expect(html).toContain('aria-label="Real alt"');
    expect(html).toContain('<figcaption>Real caption</figcaption>');
    expect(html).not.toContain('Hijacked');
  });
});
