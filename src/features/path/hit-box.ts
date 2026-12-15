// Where a building's invisible button sits. Pure: no DOM, so no element width is read.
import { project } from '@/engine';
import type { ViewBox } from '@/engine';
import type { Vec3 } from './island-scene';

/**
 * 07's anchor `project(x + 0.5, y + 0.5, z - 0.4, u)` as a percentage of the viewBox. CSS then
 * offsets the button so the anchor is its horizontal center (half its width) and 34px down from
 * its top. The button is as wide as the building pitch (see the islands Decisions), not 46px.
 */
export function hitBox(top: Vec3, viewBox: ViewBox, u: number): { leftPct: number; topPct: number } {
  const [px, py] = project(top[0] + 0.5, top[1] + 0.5, top[2] - 0.4, u);
  return {
    leftPct: ((px - viewBox.x) / viewBox.w) * 100,
    topPct: ((py - viewBox.y) / viewBox.h) * 100,
  };
}
