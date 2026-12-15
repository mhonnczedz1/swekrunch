import { actorKey } from '../core/depth.ts';
import { fmt, project } from '../core/project.ts';
import type { Vec3 } from '../core/types.ts';

/**
 * Moves the actor group `g` to its depth slot among the direct `g[data-k]` children of `svg` (only if it isn't there
 * already), then positions it at `at` with an optional extra transform such as `squashTransform`.
 *
 * It compares the rounded `data-k` (4 decimals), while `actorSlot` uses unrounded keys. The two agree on every tie and
 * differ only for keys within 5e-5 of `actorKey`.
 */
export function placeActor(svg: SVGSVGElement, g: SVGGElement, at: Vec3, u: number, extraTransform = ''): void {
  const k = actorKey(at);
  let before: Element | null = null;
  for (const n of Array.from(svg.children)) {
    if (n === g || n.tagName.toLowerCase() !== 'g') continue;
    const dk = n.getAttribute('data-k');
    if (dk !== null && Number(dk) > k) {
      before = n;
      break;
    }
  }
  if (g.nextSibling !== before || g.parentNode !== svg) svg.insertBefore(g, before);
  const p = project(at[0], at[1], at[2], u);
  g.setAttribute('transform', `translate(${fmt(p[0])},${fmt(p[1])})${extraTransform}`);
}
