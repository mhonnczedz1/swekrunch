// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { loadReference } from '../testing/reference.ts';
import { ACTOR_BIAS, actorKey, actorSlot, depthKey, sortByDepth } from './depth.ts';
import { rng } from './rng.ts';
import type { Vec3 } from './types.ts';

const ref = loadReference();

interface Cell { x: number; y: number; z: number; n?: string }

describe('depth keys', () => {
  it('depthKey(1, 2, 3) is 6.003', () => {
    expect(depthKey(1, 2, 3)).toBeCloseTo(6.003, 10);
  });

  it('an actor on an exact tie draws in front of the equal key', () => {
    const k = actorKey([0, 0, 2]);
    expect(k).toBeCloseTo(depthKey(0, 0, 2) + ACTOR_BIAS, 12);
    expect(actorSlot([1, k, 3], [0, 0, 2])).toBe(2);
    expect(actorSlot([], [0, 0, 0])).toBe(0);
  });

  it('equal keys keep input order', () => {
    const a = { x: 1, y: 0, z: 1, n: 'a' };
    const b = { x: 0, y: 1, z: 1, n: 'b' };
    expect(sortByDepth([a, b]).map((i) => i.n)).toEqual(['a', 'b']);
    expect(sortByDepth([b, a]).map((i) => i.n)).toEqual(['b', 'a']);
    const lowZ = { x: 1, y: 0, z: 11, n: 'low' };
    const highZ = { x: 0, y: 0, z: 12, n: 'high' };
    expect(sortByDepth([highZ, lowZ]).map((i) => i.n)).toEqual(['low', 'high']);
  });

  it('does not mutate its input', () => {
    const input = [{ x: 2, y: 0, z: 0 }, { x: 0, y: 0, z: 0 }];
    const copy = [...input];
    sortByDepth(input);
    expect(input).toEqual(copy);
  });

  it('a 12-floor tower: behind, on the roof, and in front', () => {
    const floors = Array.from({ length: 12 }, (_, i) => depthKey(1, 1, i + 1));
    const behind = actorKey([0, 0, 1]);
    expect(floors.every((k) => behind < k)).toBe(true);
    const roof = actorKey([1, 1, 13]);
    expect(floors.every((k) => roof > k)).toBe(true);
    const front = actorKey([2, 2, 1]);
    expect(front).toBeGreaterThan(floors[0]!);
    expect(front).toBeGreaterThan(floors[1]!);
  });

  it('actorSlot matches a brute-force count on fractional scenes', () => {
    let reorderedScenes = 0;
    for (let n = 0; n < 500; n++) {
      const r = rng(n, 0, 0);
      const coord = () => -3 + Math.floor(r() * 181) * 0.05;
      const items: Cell[] = Array.from({ length: 40 }, () => ({
        x: coord(), y: coord(), z: -1 + Math.floor(r() * 42),
      }));
      const keys = sortByDepth(items).map((it) => depthKey(it.x, it.y, it.z));
      for (let a = 0; a < 20; a++) {
        const at: Vec3 = [coord(), coord(), -1 + Math.floor(r() * 420) * 0.1];
        const brute = items.filter((it) => depthKey(it.x, it.y, it.z) <= actorKey(at)).length;
        expect(actorSlot(keys, at)).toBe(brute);
      }
      const refOrder = [...items].sort((a, c) => (a.x + a.y + a.z) - (c.x + c.y + c.z) || a.z - c.z);
      const rk = refOrder.map((it) => depthKey(it.x, it.y, it.z));
      if (rk.some((k, i) => i > 0 && k < rk[i - 1]!)) reorderedScenes++;
    }
    expect(reorderedScenes).toBeGreaterThanOrEqual(1);
  });

  it('matches the reference comparator on integer scenes', () => {
    for (let n = 0; n < 200; n++) {
      const r = rng(n, 1, 1);
      const items: Cell[] = Array.from({ length: 30 }, (_, i) => ({
        x: Math.floor(r() * 10), y: Math.floor(r() * 10), z: Math.floor(r() * 12), n: String(i),
      }));
      const expected = [...items].sort((a, c) => (a.x + a.y + a.z) - (c.x + c.y + c.z) || a.z - c.z);
      expect(sortByDepth(items).map((i) => i.n)).toEqual(expected.map((i) => i.n));
    }
  });

  it('depthKey matches the reference', () => {
    expect(depthKey(2.15, -3, 12)).toBe(ref.depthKey(2.15, -3, 12));
  });
});
