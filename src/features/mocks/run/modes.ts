export type MockMode = 'practice' | 'mock';

export interface ModePolicy {
  hints: boolean;
  check: boolean;
  timer: boolean;
}

/** Practice teaches (hints and Check, no clock). Mock mode simulates the interview (clock only). */
export const MODES: Record<MockMode, ModePolicy> = {
  practice: { hints: true, check: true, timer: false },
  mock: { hints: false, check: false, timer: true },
};
