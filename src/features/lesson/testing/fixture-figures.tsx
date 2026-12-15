import { z } from 'zod';
import { defineFigures } from '@/content/figures';
import type { FigureComponentProps } from '@/content/figures';

// Test data: plain figures with no design-system parts, so tests don't depend on a lesson's real figures.

function FxBox({ label, alt, caption }: FigureComponentProps<{ label?: string }>) {
  return (
    <figure data-fixture="fxBox">
      <svg role="img" aria-label={alt} viewBox="0 0 120 40">
        <rect x="2" y="2" width="116" height="36" />
        {label ? <text x="60" y="24">{label}</text> : null}
      </svg>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

function FxFrames({ n, alt, caption }: FigureComponentProps<{ n: number }>) {
  return (
    <figure data-fixture="fxFrames" data-n={n}>
      <svg role="img" aria-label={alt} viewBox="0 0 120 40">
        <text x="60" y="24">{`Frame ${n}`}</text>
      </svg>
      <figcaption>{caption}</figcaption>
    </figure>
  );
}

export const FIXTURE_FIGURES = defineFigures({
  fxBox: { props: z.object({ label: z.string().optional() }), Component: FxBox },
  fxFrames: { props: z.object({ n: z.number() }), Component: FxFrames },
});
