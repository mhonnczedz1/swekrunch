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
  it('ignores any key with alt, ctrl, meta, or shift held', () => {
    for (const mod of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey'] as const) {
      expect(nextTabIndex('ArrowRight', 1, 4, 'ltr', { [mod]: true })).toBeNull();
      expect(nextTabIndex('ArrowLeft', 1, 4, 'ltr', { [mod]: true })).toBeNull();
      expect(nextTabIndex('Home', 1, 4, 'ltr', { [mod]: true })).toBeNull();
    }
  });
  it('in rtl ArrowRight goes to the previous tab and ArrowLeft to the next', () => {
    expect(nextTabIndex('ArrowRight', 2, 4, 'rtl')).toBe(1);
    expect(nextTabIndex('ArrowRight', 0, 4, 'rtl')).toBe(3);
    expect(nextTabIndex('ArrowLeft', 2, 4, 'rtl')).toBe(3);
    expect(nextTabIndex('ArrowLeft', 3, 4, 'rtl')).toBe(0);
    expect(nextTabIndex('Home', 2, 4, 'rtl')).toBe(0);
  });
});
