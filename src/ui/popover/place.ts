export type Placement = 'above' | 'below';

/** Where a popover goes: above its anchor and centered on it, clamped to the viewport, flipped below when cramped. */
export function placePopover({
  anchor,
  size,
  viewport,
  gap = 6,
  margin = 12,
}: {
  anchor: { left: number; top: number; width: number; height: number };
  size: { width: number; height: number };
  viewport: { width: number; height: number };
  gap?: number;
  margin?: number;
}): { left: number; top: number; placement: Placement; originX: number } {
  const center = anchor.left + anchor.width / 2;
  const maxLeft = viewport.width - margin - size.width;
  const left = Math.max(margin, Math.min(center - size.width / 2, maxLeft));
  const aboveTop = anchor.top - gap - size.height;
  const placement: Placement = aboveTop < margin ? 'below' : 'above';
  const top = placement === 'above' ? aboveTop : anchor.top + anchor.height + gap;
  return { left, top, placement, originX: center - left };
}
