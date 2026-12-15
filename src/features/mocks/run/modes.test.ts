import { describe, expect, it } from 'vitest';
import { MODES } from './modes';

describe('MODES', () => {
  it('Practice has hints and Check, and no timer', () => {
    expect(MODES.practice).toEqual({ hints: true, check: true, timer: false });
  });

  it('Mock mode has only the timer', () => {
    expect(MODES.mock).toEqual({ hints: false, check: false, timer: true });
  });
});
