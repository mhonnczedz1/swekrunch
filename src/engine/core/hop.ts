import { fmt, project } from './project.ts';
import type { Vec3 } from './types.ts';

/** The y of an actor's feet (the middle of its cell's floor) at unit size `u`, relative to the actor's origin. */
export const footY = (u: number): number => project(0.5, 0.5, 0, u)[1];

/** Peak height of a hop, in cells: 0.9, plus half of any climb. */
export const hopHeight = (from: Vec3, to: Vec3): number => 0.9 + Math.max(0, to[2] - from[2]) * 0.5;

/** A point on a hop: linear from `from` to `to`, plus a parabola on z that peaks at `height` when `t` is 0.5. */
export function hopPoint(from: Vec3, to: Vec3, t: number, height: number): Vec3 {
  return [
    from[0] + (to[0] - from[0]) * t,
    from[1] + (to[1] - from[1]) * t,
    from[2] + (to[2] - from[2]) * t + 4 * height * t * (1 - t),
  ];
}

/** The landing squash from the 07 path mockup: none until 88% of the hop, then down to 0.84. */
export const referenceSquash = (t: number): number => (t > 0.88 ? 1 - 0.16 * ((t - 0.88) / 0.12) : 1);

/** A transform suffix that squashes an actor around its feet; empty when `squash` is 1. */
export function squashTransform(u: number, squash: number): string {
  if (squash === 1) return '';
  const f = footY(u);
  return ` translate(0,${fmt(f)}) scale(${fmt(1 + (1 - squash) * 0.6)},${squash.toFixed(3)}) translate(0,${fmt(-f)})`;
}
