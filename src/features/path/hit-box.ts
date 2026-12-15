// Where a building's invisible button sits. Pure: no DOM, so no element width is read.
import { project } from '@/engine';
import type { ViewBox } from '@/engine';
import type { Vec3 } from './island-scene';

/**
 * 07's anchor `project(x + 0.5, y + 0.5, z - 0.4, u)` as a percentage of the viewBox. CSS then
 * offsets the 46 by 58 button by `-23px, -34px`.
 */
export function hitBox(top: Vec3, viewBox: ViewBox, u: number): { leftPct: number; topPct: number } {
  const [px, py] = project(top[0] + 0.5, top[1] + 0.5, top[2] - 0.4, u);
  return {
    leftPct: ((px - viewBox.x) / viewBox.w) * 100,
    topPct: ((py - viewBox.y) / viewBox.h) * 100,
  };
}
