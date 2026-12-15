import type { Point, ViewBox } from './types.ts';

/** A scene point in element pixels: scaled by `elementWidth / viewBox.w` from the viewBox origin. */
export function toElementPoint(viewBox: ViewBox, elementWidth: number, p: Point): Point {
  const s = elementWidth / viewBox.w;
  return [(p[0] - viewBox.x) * s, (p[1] - viewBox.y) * s];
}
