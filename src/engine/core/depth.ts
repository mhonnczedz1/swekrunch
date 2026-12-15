import type { Vec3 } from './types.ts';

/** Painter's order key: back to front by x+y+z, lower z first on ties. */
export const depthKey = (x: number, y: number, z: number): number => x + y + z + z * 0.001;

/** An actor on an exact tie draws in front of equal keys. */
export const ACTOR_BIAS = 0.0005;

export const actorKey = (at: Vec3): number => depthKey(at[0], at[1], at[2]) + ACTOR_BIAS;

/** Index of the first key strictly greater than the actor's key, else `keys.length`. */
export function actorSlot(keys: readonly number[], at: Vec3): number {
  const k = actorKey(at);
  const i = keys.findIndex((key) => key > k);
  return i === -1 ? keys.length : i;
}

/** A stable, ascending copy ordered by `depthKey`. */
export function sortByDepth<T extends { x: number; y: number; z: number }>(items: readonly T[]): T[] {
  return items.map((it, i) => ({ it, i, k: depthKey(it.x, it.y, it.z) }))
    .sort((a, b) => a.k - b.k || a.i - b.i)
    .map((e) => e.it);
}
