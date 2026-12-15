// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { THEMES, project, render } from '@/engine';
import { hitBox } from './hit-box';
import { ISLAND_U, islandScene } from './island-scene';
import type { BuildingState } from './model';
import { makeUnit } from './testing/fixtures';

const built = (level: 1 | 2 | 3): BuildingState => ({ kind: 'built', level, due: false });

describe('hitBox', () => {
  for (const theme of ['light', 'dark'] as const) {
    it(`matches 07's button arithmetic for Hash Maps (${theme})`, () => {
      const unit = makeUnit([['a', built(2)], ['b', built(1)], ['c', { kind: 'in-progress' }]], { id: 'hash-maps' });
      const island = islandScene(unit, theme);
      const { viewBox } = render(island.scene, THEMES[theme]);
      const { x: x0, y: y0, w, h } = viewBox;
      const width = 300;
      const height = (width * h) / w;
      const k = width / w;
      for (const b of island.buildings) {
        const [sx, sy, sz] = b.top;
        // 07: p = P(s.x + .5, s.y + .5, s.z - .4, U); left = (p.x - x0) * k - 23; top = (p.y - y0) * k - 34
        const p = project(sx + 0.5, sy + 0.5, sz - 0.4, ISLAND_U);
        const left07 = (p[0] - x0) * k - 23;
        const top07 = (p[1] - y0) * k - 34;
        const box = hitBox(b.top, viewBox, ISLAND_U);
        expect(Math.abs((box.leftPct * width) / 100 - 23 - left07)).toBeLessThan(0.5);
        expect(Math.abs((box.topPct * height) / 100 - 34 - top07)).toBeLessThan(0.5);
      }
    });
  }

  it('returns percentages of the viewBox', () => {
    const box = hitBox([0, 0, 1], { x: 0, y: 0, w: 100, h: 100 }, 30);
    const p = project(0.5, 0.5, 0.6, 30);
    expect(box.leftPct).toBeCloseTo(p[0], 6);
    expect(box.topPct).toBeCloseTo(p[1], 6);
  });
});
