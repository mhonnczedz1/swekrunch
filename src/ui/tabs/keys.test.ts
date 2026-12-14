import { describe, expect, it } from 'vitest';
import { nextTabIndex } from './keys';

describe('nextTabIndex', () => {
  it('ArrowRight wraps from the last tab to the first', () => {
    expect(nextTabIndex('ArrowRight', 3, 4)).toBe(0);
    expect(nextTabIndex('ArrowRight', 0, 4)).toBe(1);
  });
  it('ArrowLeft wraps from the first tab to the last', () => {
    expect(nextTabIndex('ArrowLeft', 0, 4)).toBe(3);
    expect(nextTabIndex('ArrowLeft', 2, 4)).toBe(1);
  });
  it('Home is 0 and End is count - 1', () => {
    expect(nextTabIndex('Home', 2, 4)).toBe(0);
    expect(nextTabIndex('End', 0, 4)).toBe(3);
  });
  it('any other key is null', () => {
    expect(nextTabIndex('a', 1, 4)).toBeNull();
  });
});
