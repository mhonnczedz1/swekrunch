/** How far the on-screen keyboard covers the bottom of the layout viewport, in px (never negative). */
export function keyboardInset(innerHeight: number, viewport: { height: number; offsetTop: number }): number {
  return Math.max(0, Math.round(innerHeight - viewport.height - viewport.offsetTop));
}
