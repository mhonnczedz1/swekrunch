import { afterEach, beforeEach, expect, test } from 'vitest';
import { DISMISS_KEY, detectEnv, dismissInstallTip, shouldShowInstallTip } from './install-tip';

const bools = [false, true];
const combos = bools.flatMap((isIosSafari) =>
  bools.flatMap((isStandalone) => bools.map((dismissed) => ({ isIosSafari, isStandalone, dismissed }))),
);

test.each(combos)('shouldShowInstallTip(%o)', (env) => {
  expect(shouldShowInstallTip(env)).toBe(env.isIosSafari && !env.isStandalone && !env.dismissed);
});

test('covers all 8 combinations', () => {
  expect(combos).toHaveLength(8);
});

const IPHONE_SAFARI =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const IPHONE_CHROME =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/120.0 Mobile/15E148 Safari/604.1';
const ANDROID_CHROME = 'Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 Chrome/120.0 Mobile Safari/537.36';

beforeEach(() => localStorage.clear());
afterEach(() => localStorage.clear());

test('detectEnv recognises iOS Safari only', () => {
  expect(detectEnv({ userAgent: IPHONE_SAFARI }).isIosSafari).toBe(true);
  expect(detectEnv({ userAgent: IPHONE_CHROME }).isIosSafari).toBe(false);
  expect(detectEnv({ userAgent: ANDROID_CHROME }).isIosSafari).toBe(false);
});

test('detectEnv reads standalone from navigator.standalone', () => {
  expect(detectEnv({ userAgent: IPHONE_SAFARI, standalone: true }).isStandalone).toBe(true);
  expect(detectEnv({ userAgent: IPHONE_SAFARI }).isStandalone).toBe(false);
});

test('dismissal is stored and read back', () => {
  expect(detectEnv({ userAgent: IPHONE_SAFARI }).dismissed).toBe(false);
  dismissInstallTip();
  expect(localStorage.getItem(DISMISS_KEY)).toBe('1');
  expect(detectEnv({ userAgent: IPHONE_SAFARI }).dismissed).toBe(true);
});

test('storage that throws counts as not dismissed and does not throw', () => {
  const original = Storage.prototype.getItem;
  Storage.prototype.getItem = () => {
    throw new Error('blocked');
  };
  try {
    expect(detectEnv({ userAgent: IPHONE_SAFARI }).dismissed).toBe(false);
  } finally {
    Storage.prototype.getItem = original;
  }
});
