// @vitest-environment node
import { expect, test } from 'vitest';
import { localDay } from './day';

test('localDay uses the given time zone', () => {
  const at = Date.UTC(2026, 0, 1, 16, 30);
  expect(localDay(at, 'Asia/Manila')).toBe('2026-01-02');
  expect(localDay(at, 'America/Los_Angeles')).toBe('2026-01-01');
});

test('localDay handles a daylight saving change day', () => {
  expect(localDay(Date.UTC(2026, 2, 8, 10, 0), 'America/Los_Angeles')).toBe('2026-03-08');
});

test('localDay defaults to the device zone', () => {
  expect(localDay(Date.UTC(2026, 5, 15, 12, 0))).toMatch(/^\d{4}-\d{2}-\d{2}$/);
});
