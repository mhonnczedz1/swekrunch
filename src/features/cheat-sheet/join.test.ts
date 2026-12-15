import { describe, expect, test } from 'vitest';
import { groupRules, joinSaved } from './join';
import { SAMPLE_CATALOG, SAMPLE_RULES, viewOf } from './testing';

describe('joinSaved', () => {
  test('drops a saved ID that content no longer has, and follows place order, not savedAt', () => {
    const view = viewOf(SAMPLE_RULES, ['r3', 'gone-rule', 'r1']);
    const out = joinSaved(view, SAMPLE_RULES);
    expect(out.map((r) => r.id)).toEqual(['r1', 'r3']);
    expect(out[0]!.savedAt).toBe(1002);
  });
  test('odd rule IDs never hit the prototype', () => {
    const view = viewOf(SAMPLE_RULES, ['__proto__', 'constructor', 'r1']);
    expect(joinSaved(view, SAMPLE_RULES).map((r) => r.id)).toEqual(['r1']);
  });
});

describe('groupRules', () => {
  test('two units in one course give one course group with two unit groups, in catalog order', () => {
    const entries = joinSaved(viewOf(SAMPLE_RULES, ['r3', 'r1', 'r2']), SAMPLE_RULES);
    const groups = groupRules(entries, SAMPLE_CATALOG);
    expect(groups).toHaveLength(1);
    expect(groups[0]!.course).toEqual({ id: 'c1', title: 'Core Patterns' });
    expect(groups[0]!.units.map((u) => [u.unit.title, u.rules.map((r) => r.id)])).toEqual([
      ['Hash tables', ['r1', 'r2']],
      ['Two pointers', ['r3']],
    ]);
  });
  test('empty units and courses are left out', () => {
    expect(groupRules([], SAMPLE_CATALOG)).toEqual([]);
  });
});
