import { describe, expect, it } from 'vitest';
import { keyboardInset } from './keyboard-inset';

describe('keyboardInset', () => {
  it('is the space the keyboard covers at the bottom', () => {
    expect(keyboardInset(800, { height: 500, offsetTop: 0 })).toBe(300);
  });
  it('is 0 with no keyboard', () => {
    expect(keyboardInset(800, { height: 800, offsetTop: 0 })).toBe(0);
  });
  it('accounts for the viewport offset', () => {
    expect(keyboardInset(800, { height: 460, offsetTop: 40 })).toBe(300);
  });
  it('never goes negative', () => {
    expect(keyboardInset(800, { height: 900, offsetTop: 0 })).toBe(0);
  });
});
