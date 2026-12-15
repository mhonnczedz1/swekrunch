// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { footY, hopHeight, hopPoint, referenceSquash, squashTransform } from './hop.ts';
import { project } from './project.ts';
import type { Vec3 } from './types.ts';

describe('hop math', () => {
  it('footY is the projected middle of the cell floor', () => {
    expect(footY(30)).toBe(project(0.5, 0.5, 0, 30)[1]);
    expect(footY(30)).toBe(15);
  });

  it('hopHeight adds half of any climb and ignores a drop', () => {
    expect(hopHeight([0, 0, 1], [0, 0, 3])).toBeCloseTo(1.9, 10);
    expect(hopHeight([0, 0, 3], [0, 0, 1])).toBe(0.9);
    expect(hopHeight([0, 0, 1], [1, 0, 1])).toBe(0.9);
  });

  it('hopPoint starts at from, ends at to, and peaks by height at the middle', () => {
    const a: Vec3 = [0, 0, 1];
    const b: Vec3 = [2, 4, 3];
    const h = hopHeight(a, b);
    expect(hopPoint(a, b, 0, h)).toEqual(a);
    expect(hopPoint(a, b, 1, h)).toEqual(b);
    const mid = hopPoint(a, b, 0.5, h);
    expect(mid[0]).toBe(1);
    expect(mid[1]).toBe(2);
    expect(mid[2]).toBeCloseTo(2 + h, 10);
  });

  it('referenceSquash is 1 until 0.88, then falls to 0.84', () => {
    expect(referenceSquash(0.5)).toBe(1);
    expect(referenceSquash(0.88)).toBe(1);
    expect(referenceSquash(0.94)).toBeCloseTo(0.92, 10);
    expect(referenceSquash(1)).toBeCloseTo(0.84, 10);
  });

  it('squashTransform is empty at 1 and squashes around the feet otherwise', () => {
    expect(squashTransform(30, 1)).toBe('');
    expect(squashTransform(30, 0.92)).toBe(' translate(0,15.0) scale(1.0,0.920) translate(0,-15.0)');
  });
});
