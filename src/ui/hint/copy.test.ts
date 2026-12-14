import { describe, expect, it } from 'vitest';
import { hintButtonLabel } from './copy';

describe('hintButtonLabel', () => {
  it('walks the three labels', () => {
    expect(hintButtonLabel(0)).toBe('Need a hint?');
    expect(hintButtonLabel(1)).toBe('Another hint');
    expect(hintButtonLabel(2)).toBe('Show the answer');
  });
  it('has no button at level 3', () => {
    expect(hintButtonLabel(3)).toBeNull();
  });
});
