import { describe, expect, it } from 'vitest';
import { MockSchema } from '@/content/schema';
import { FIXTURE_MOCK } from './fixture-mock';

const STEP_IDS = ['needs', 'qualities', 'math-yes', 'math-no', 'nouns', 'shape', 'dives'];

describe('FIXTURE_MOCK', () => {
  it('parses with MockSchema', () => {
    const result = MockSchema.safeParse(structuredClone(FIXTURE_MOCK));
    expect(result.success).toBe(true);
  });

  it('has the seven step IDs in order', () => {
    expect(FIXTURE_MOCK.steps.map((step) => step.id)).toEqual(STEP_IDS);
  });

  it('has the exercise types the logic tests rely on', () => {
    expect(FIXTURE_MOCK.steps.map((step) => step.exercise.type)).toEqual([
      'pick',
      'targets',
      'numeric',
      'numeric',
      'pick',
      'choice',
      'deep-dives',
    ]);
  });

  it('has step minutes of 5, 5, 4, 3, 4, 12, and 12 that add up to 45', () => {
    expect(FIXTURE_MOCK.steps.map((step) => step.minutes)).toEqual([5, 5, 4, 3, 4, 12, 12]);
    expect(FIXTURE_MOCK.steps.reduce((sum, step) => sum + step.minutes, 0)).toBe(45);
    expect(FIXTURE_MOCK.minutes).toBe(45);
  });

  it('is a system design mock with a summary, a reference, and one source', () => {
    expect(FIXTURE_MOCK.kind).toBe('system-design');
    expect(FIXTURE_MOCK.summary.length).toBeGreaterThan(0);
    expect(FIXTURE_MOCK.reference?.length).toBeGreaterThan(0);
    expect(FIXTURE_MOCK.sources).toHaveLength(1);
  });

  it('gives every step two hints and a three-level rubric', () => {
    for (const step of FIXTURE_MOCK.steps) {
      expect(step.hints, step.id).toHaveLength(2);
      expect(step.rubric, step.id).toHaveLength(3);
    }
  });

  it('shapes the pick, targets, and deep dive steps the way the logic tests expect', () => {
    const byId = Object.fromEntries(FIXTURE_MOCK.steps.map((step) => [step.id, step.exercise]));

    const needs = byId['needs'];
    if (needs?.type !== 'pick') throw new Error('needs must be a pick step');
    expect(needs.options).toHaveLength(8);
    expect(needs.options.filter((option) => option.correct)).toHaveLength(3);
    expect([needs.min, needs.max]).toEqual([3, 3]);

    const qualities = byId['qualities'];
    if (qualities?.type !== 'targets') throw new Error('qualities must be a targets step');
    expect(qualities.options).toHaveLength(6);
    expect(qualities.options.filter((option) => option.correct)).toHaveLength(3);
    expect([qualities.min, qualities.max]).toEqual([3, 5]);

    const nouns = byId['nouns'];
    if (nouns?.type !== 'pick') throw new Error('nouns must be a pick step');
    expect([nouns.min, nouns.max]).toEqual([2, 4]);

    const dives = byId['dives'];
    if (dives?.type !== 'deep-dives') throw new Error('dives must be a deep-dives step');
    expect(dives.items).toHaveLength(2);
  });

  it('has one numeric step where the math matters and one where it does not', () => {
    const byId = Object.fromEntries(FIXTURE_MOCK.steps.map((step) => [step.id, step.exercise]));
    const yes = byId['math-yes'];
    const no = byId['math-no'];
    if (yes?.type !== 'numeric' || no?.type !== 'numeric') throw new Error('both math steps must be numeric');
    expect(yes.worthIt.answer).toBe(true);
    expect(typeof yes.answer).toBe('number');
    expect(no.worthIt.answer).toBe(false);
    expect(no.answer).toBeUndefined();
  });
});
