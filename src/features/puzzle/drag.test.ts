import { describe, expect, test } from 'vitest';
import { dropIndex, edgeScroll, isOverAnswer, passedThreshold } from './drag';

describe('passedThreshold', () => {
  test('stays a tap under 6px and becomes a drag past it', () => {
    expect(passedThreshold(3, 4)).toBe(false);
    expect(passedThreshold(4, 5)).toBe(true);
  });
});

describe('dropIndex', () => {
  const rects = [
    { top: 0, height: 20 },
    { top: 20, height: 20 },
  ];
  test('is the first block whose middle is below the pointer', () => {
    expect(dropIndex(5, rects)).toBe(0);
    expect(dropIndex(25, rects)).toBe(1);
    expect(dropIndex(45, rects)).toBe(2);
    expect(dropIndex(5, [])).toBe(0);
  });
});

describe('isOverAnswer', () => {
  const rect = { left: 100, top: 100, right: 300, bottom: 300 };
  test('allows 24px of slop around the answer', () => {
    expect(isOverAnswer({ x: 200, y: 200 }, rect)).toBe(true);
    expect(isOverAnswer({ x: 200, y: 320 }, rect)).toBe(true);
    expect(isOverAnswer({ x: 200, y: 330 }, rect)).toBe(false);
    expect(isOverAnswer({ x: 70, y: 200 }, rect)).toBe(false);
    expect(isOverAnswer({ x: 70, y: 200 }, rect, 40)).toBe(true);
  });
});

describe('edgeScroll', () => {
  test('scrolls up near the top, down near the bottom, and not in the middle', () => {
    expect(edgeScroll(10, 800)).toBe(-12);
    expect(edgeScroll(790, 800)).toBe(12);
    expect(edgeScroll(400, 800)).toBe(0);
  });
});
