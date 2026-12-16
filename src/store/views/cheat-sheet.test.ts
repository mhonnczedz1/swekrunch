import { beforeEach, describe, expect, test } from 'vitest';
import { ev, resetFixtures, runView } from '../testing/fixtures';
import { cheatSheetView } from './cheat-sheet';

beforeEach(resetFixtures);

const saved = (lesson: string, ruleId: string, opts: Parameters<typeof ev>[2] = {}) =>
  ev('heuristic.saved', { lesson, ruleId }, opts);

describe('cheatSheetView', () => {
  test('no events', () => {
    expect(runView(cheatSheetView, [])).toEqual({ rules: [], latest: null });
  });

  test('a rule saved twice is listed once, dated by its first save', () => {
    const a = saved('hm-1', 'r1', { device: 'dev-a', at: 1000 });
    const b = saved('hm-2', 'r2', { device: 'dev-a', at: 2000 });
    const c = saved('hm-1', 'r1', { device: 'dev-b', at: 3000 });
    const v = runView(cheatSheetView, [c, b, a]);
    expect(v.rules).toEqual([
      { ruleId: 'r1', lesson: 'hm-1', savedAt: 1000 },
      { ruleId: 'r2', lesson: 'hm-2', savedAt: 2000 },
    ]);
    expect(v.latest).toEqual({ ruleId: 'r2', lesson: 'hm-2', savedAt: 2000 });
  });

  test('a save for a lesson not in the catalog is skipped', () => {
    const v = runView(cheatSheetView, [saved('nope', 'rx'), saved('constructor', 'ry'), saved('hm-1', 'r1')]);
    expect(v.rules.map((r) => r.ruleId)).toEqual(['r1']);
  });

  test('rule IDs that look like object keys are kept apart', () => {
    const v = runView(cheatSheetView, [saved('hm-1', '__proto__'), saved('hm-1', 'constructor')]);
    expect(v.rules.map((r) => r.ruleId)).toEqual(['__proto__', 'constructor']);
  });

  test('a save hidden by a reset is gone', () => {
    const a = saved('hm-1', 'r1', { device: 'dev-a' });
    const reset = ev('reset', { cutoff: { 'dev-a': a.seq } }, { device: 'dev-a' });
    const b = saved('hm-2', 'r2', { device: 'dev-a' });
    const v = runView(cheatSheetView, [a, reset, b]);
    expect(v.rules.map((r) => r.ruleId)).toEqual(['r2']);
    expect(v.latest?.ruleId).toBe('r2');
  });
});
