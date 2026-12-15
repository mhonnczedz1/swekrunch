import type { RiseInOptions } from './types.ts';

function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Rises the items with these `data-id`s into place, back to front (by `data-k`). Only `transform` and `opacity` animate,
 * and `fill: 'backwards'` keeps the items hidden until their delay ends. Reduced motion becomes an opacity fade.
 */
export function animateRiseIn(svg: SVGSVGElement, ids: readonly string[], u: number, opts: RiseInOptions): Promise<void> {
  const wanted = new Set(ids);
  const targets = Array.from(svg.children)
    .filter((el) => {
      const id = el.getAttribute('data-id');
      return el.tagName.toLowerCase() === 'g' && id !== null && wanted.has(id);
    })
    .sort((a, b) => Number(a.getAttribute('data-k')) - Number(b.getAttribute('data-k')));
  const reduced = opts.reducedMotion ?? prefersReducedMotion();
  const distance = opts.distance ?? u;
  const finished = targets.map((el, i) =>
    reduced
      ? el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: opts.fadeMs, delay: 0, easing: opts.easing, fill: 'backwards' }).finished
      : el.animate(
          [{ transform: `translateY(${distance}px)`, opacity: 0 }, { transform: 'translateY(0px)', opacity: 1 }],
          { duration: opts.durationMs, delay: i * opts.staggerMs, easing: opts.easing, fill: 'backwards' },
        ).finished,
  );
  return Promise.allSettled(finished).then(() => undefined);
}
