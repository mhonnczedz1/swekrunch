// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { THEMES, actorSlot, depthKey, hopPoint, render } from '@/engine';
import type { Scene } from '@/engine';
import { islandScene } from '@/features/path';
import type { BuildingState, Vec3 } from '@/features/path';
import { makeUnit } from '@/features/path/testing/fixtures';
import { hopHeightOver } from './spot';

const T = 'tower';
const built = (level: 1 | 2 | 3): BuildingState => ({ kind: 'built', level, due: false });

describe.each(['light', 'dark'] as const)('depth on the tower unit (%s)', (theme) => {
  const unit = makeUnit([['low', built(1)], [T, built(3)], ['mid', { kind: 'in-progress' }]], { id: 'tower-unit', here: true });
  const island = islandScene(unit, theme);
  const scene: Scene = island.scene;
  const keys = render(scene, THEMES[theme]).keys;
  const slot = (at: Vec3) => actorSlot(keys, at);
  const towerKeys = scene.items.filter((it) => it.id?.startsWith(`b:${T}:`)).map((it) => depthKey(it.x, it.y, it.z));
  const keyOf = (id: string) => {
    const it = scene.items.find((i) => i.id === id)!;
    return keys.indexOf(depthKey(it.x, it.y, it.z));
  };
  const tops = island.buildings.map((b) => b.top);

  it('has a three-block tower between the two buildings', () => {
    expect(towerKeys).toHaveLength(3);
    expect(island.buildings[1]!.top).toEqual([1, 1, 4]);
  });

  it('behind: resting at [0, 1, 2] he draws before the tower blocks at z 2 and z 3', () => {
    expect(slot([0, 1, 2])).toBeLessThanOrEqual(keyOf(`b:${T}:2`));
  });

  it('in front: at home [2, 1, 2] he draws after the tower blocks at z 1 and z 2', () => {
    expect(island.swekHome).toEqual([2, 1, 2]);
    const s = slot([2, 1, 2]);
    expect(s).toBeGreaterThan(keyOf(`b:${T}:1`));
    expect(s).toBeGreaterThan(keyOf(`b:${T}:2`));
  });

  it('over the tower: he clears the roof and draws after every tower block', () => {
    const from: Vec3 = [2, 1, 2];
    const to: Vec3 = [0, 1, 2];
    const h = hopHeightOver(from, to, tops);
    const lastTower = Math.max(...towerKeys.map((k) => keys.indexOf(k)));
    let over = 0;
    for (let i = 0; i <= 60; i++) {
      const p = hopPoint(from, to, i / 60, h);
      if (p[0] < 0.5 || p[0] > 1.5) continue;
      over++;
      expect(p[2]).toBeGreaterThanOrEqual(4.1 - 1e-9);
      expect(slot(p)).toBeGreaterThan(lastTower);
    }
    expect(over).toBeGreaterThan(0);
  });
});
