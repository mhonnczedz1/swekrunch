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
});
