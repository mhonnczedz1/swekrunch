// Pure rules for dragging a block. The numbers come from the approved lesson mockup (06-lesson.html).

/** Movement under this is a tap. */
export const DRAG_THRESHOLD_PX = 6;
/** How far outside the answer area still counts as over it. */
export const ANSWER_SLOP_PX = 24;
/** Placeholder height for a block dragged from the bank. */
export const BANK_PLACEHOLDER_PX = 44;
/** Auto-scroll band at the viewport's top and bottom. */
export const EDGE_SCROLL_PX = 48;
/** Scroll step per frame inside that band. */
export const EDGE_SCROLL_STEP_PX = 12;

export function passedThreshold(dx: number, dy: number): boolean {
  return Math.hypot(dx, dy) >= DRAG_THRESHOLD_PX;
}

export function isOverAnswer(
  pt: { x: number; y: number },
  rect: { left: number; top: number; right: number; bottom: number },
  slop: number = ANSWER_SLOP_PX,
): boolean {
  return (
    pt.x > rect.left - slop && pt.x < rect.right + slop && pt.y > rect.top - slop && pt.y < rect.bottom + slop
  );
}

/** The first block whose middle is below `y`, else the end. */
export function dropIndex(y: number, rects: readonly { top: number; height: number }[]): number {
  const i = rects.findIndex((r) => y < r.top + r.height / 2);
  return i === -1 ? rects.length : i;
}

/** -12 near the top edge, 12 near the bottom edge, else 0. */
export function edgeScroll(y: number, viewportHeight: number): number {
  if (y < EDGE_SCROLL_PX) return -EDGE_SCROLL_STEP_PX;
  if (y > viewportHeight - EDGE_SCROLL_PX) return EDGE_SCROLL_STEP_PX;
  return 0;
}
