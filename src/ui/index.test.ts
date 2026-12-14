import { describe, expect, it } from 'vitest';
import * as ui from '@/ui';

describe('@/ui barrel', () => {
  it('loads under Vitest and exports the token API', () => {
    expect(ui.breakpoints).toEqual({ stack: 560, dialog: 640, wide: 900 });
    expect(ui.COLOR_TOKENS.length).toBeGreaterThan(0);
    expect(typeof ui.contrastRatio).toBe('function');
  });

  it('does not export fontClassNames (next/font is empty outside a Next build)', () => {
    expect(ui).not.toHaveProperty('fontClassNames');
  });
});
