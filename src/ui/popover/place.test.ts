import { describe, expect, it } from 'vitest';
import { placePopover } from './place';

const size = { width: 250, height: 120 };
const viewport = { width: 1280, height: 800 };
const at = (left: number, top: number) => ({ left, top, width: 46, height: 58 });

describe('placePopover', () => {
  it('sits above the anchor, centered on it', () => {
    expect(placePopover({ anchor: at(500, 400), size, viewport })).toEqual({
      left: 398,
      top: 274,
      placement: 'above',
      originX: 125,
    });
  });

  it('clamps to 12px from the right edge', () => {
    const r = placePopover({ anchor: at(1250, 400), size, viewport });
    expect(r.left).toBe(1018);
    expect(r.originX).toBe(1250 + 23 - 1018);
  });

  it('clamps to 12px from the left edge', () => {
    expect(placePopover({ anchor: at(0, 400), size, viewport }).left).toBe(12);
  });

  it('flips below when there is no room above', () => {
    const r = placePopover({ anchor: at(500, 60), size, viewport });
    expect(r.placement).toBe('below');
    expect(r.top).toBe(124);
  });
});
