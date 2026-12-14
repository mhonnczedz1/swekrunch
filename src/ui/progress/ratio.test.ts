import { describe, expect, it } from 'vitest';
import { clampRatio } from './ratio';

describe('clampRatio', () => {
  it('returns value over max', () => expect(clampRatio(4, 7)).toBe(4 / 7));
  it('caps at 1', () => expect(clampRatio(9, 7)).toBe(1));
  it('floors at 0', () => expect(clampRatio(-1, 7)).toBe(0));
  it('is 0 when max is 0', () => expect(clampRatio(0, 0)).toBe(0));
});
