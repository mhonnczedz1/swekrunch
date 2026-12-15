import { describe, expect, it } from 'vitest';
import { FIXTURE_MOCK } from '../testing/fixture-mock';
import { deepDivesLogic } from './deep-dives';
import type { AnswerOf, ExerciseOf } from './types';

function divesStep(id: string): ExerciseOf<'deep-dives'> {
  const exercise = FIXTURE_MOCK.steps.find((step) => step.id === id)?.exercise;
  if (exercise?.type !== 'deep-dives') throw new Error(`${id} is not a deep-dives step`);
  return exercise;
}

// dives: busy-list (answer a) and last-copy (answer b), each with options a to c.
const dives = divesStep('dives');
const pickOf = (answer: AnswerOf<'deep-dives'>, itemId: string) => answer.picks[itemId] ?? null;
const item = (id: string) => dives.items.find((i) => i.id === id)!;
const whyOf = (itemId: string, optionId: string) => item(itemId).options.find((o) => o.id === optionId)!.why;

const right: AnswerOf<'deep-dives'> = { picks: { 'busy-list': 'a', 'last-copy': 'b' } };

describe('deepDivesLogic.empty', () => {
  it('starts with no item answered', () => {
    const answer = deepDivesLogic.empty(dives);
    expect(pickOf(answer, 'busy-list')).toBeNull();
    expect(pickOf(answer, 'last-copy')).toBeNull();
    expect(deepDivesLogic.fill(dives, answer)).toBe('empty');
  });
});

describe('deepDivesLogic.check', () => {
  it('is right when every item is right, with one note per item', () => {
    const result = deepDivesLogic.check(dives, right);
    expect(result.verdict).toBe('right');
    expect(result.notes.map((note) => [note.ref, note.ok])).toEqual([
      ['busy-list', true],
      ['last-copy', true],
    ]);
    expect(result.notes[0]!.why).toBe(whyOf('busy-list', 'a'));
    expect(result.notes[1]!.why).toBe(whyOf('last-copy', 'b'));
  });

  it('is partly when some items are right', () => {
    const first = deepDivesLogic.check(dives, { picks: { 'busy-list': 'a', 'last-copy': 'a' } });
    expect(first.verdict).toBe('partly');
    expect(first.notes.map((note) => [note.ref, note.ok])).toEqual([
      ['busy-list', true],
      ['last-copy', false],
    ]);
    const second = deepDivesLogic.check(dives, { picks: { 'busy-list': 'c', 'last-copy': 'b' } });
    expect(second.verdict).toBe('partly');
    expect(second.notes.map((note) => note.ok)).toEqual([false, true]);
  });

  it('is wrong when no item is right', () => {
    const result = deepDivesLogic.check(dives, { picks: { 'busy-list': 'b', 'last-copy': 'a' } });
    expect(result.verdict).toBe('wrong');
    expect(result.notes.every((note) => !note.ok)).toBe(true);
    expect(result.notes.every((note) => note.why.length > 0)).toBe(true);
  });

  it('counts an item with no pick as not right, and does not throw', () => {
    const one = deepDivesLogic.check(dives, { picks: { 'busy-list': 'a', 'last-copy': null } });
    expect(one.verdict).toBe('partly');
    const none = deepDivesLogic.check(dives, deepDivesLogic.empty(dives));
    expect(none.verdict).toBe('wrong');
    expect(none.notes.map((note) => note.ref)).toEqual(['busy-list', 'last-copy']);
    expect(() => deepDivesLogic.check(dives, { picks: {} })).not.toThrow();
  });

  it('is not right for an option that the item does not have', () => {
    expect(deepDivesLogic.check(dives, { picks: { 'busy-list': 'zz', 'last-copy': 'b' } }).verdict).toBe('partly');
  });

  it('judges each item by its own answer, not by a shared letter', () => {
    // Both answers are not the same letter, so picking one letter twice can never be right.
    expect(deepDivesLogic.check(dives, { picks: { 'busy-list': 'a', 'last-copy': 'a' } }).verdict).toBe('partly');
    expect(deepDivesLogic.check(dives, { picks: { 'busy-list': 'b', 'last-copy': 'b' } }).verdict).toBe('partly');
  });
});

describe('deepDivesLogic.fill', () => {
  it('is empty with no picks', () => {
    expect(deepDivesLogic.fill(dives, { picks: {} })).toBe('empty');
    expect(deepDivesLogic.fill(dives, { picks: { 'busy-list': null, 'last-copy': null } })).toBe('empty');
  });

  it('is partial with some items picked, whichever', () => {
    expect(deepDivesLogic.fill(dives, { picks: { 'busy-list': 'a' } })).toBe('partial');
    expect(deepDivesLogic.fill(dives, { picks: { 'busy-list': null, 'last-copy': 'c' } })).toBe('partial');
  });

  it('is complete with every item picked, right or not', () => {
    expect(deepDivesLogic.fill(dives, right)).toBe('complete');
    expect(deepDivesLogic.fill(dives, { picks: { 'busy-list': 'c', 'last-copy': 'a' } })).toBe('complete');
  });
});

describe('deepDivesLogic.restore', () => {
  it('keeps known picks', () => {
    const restored = deepDivesLogic.restore(dives, { picks: { 'busy-list': 'c', 'last-copy': 'a' } });
    expect(pickOf(restored, 'busy-list')).toBe('c');
    expect(pickOf(restored, 'last-copy')).toBe('a');
  });

  it('drops an option ID the item does not have', () => {
    const restored = deepDivesLogic.restore(dives, { picks: { 'busy-list': 'zz', 'last-copy': 'b' } });
    expect(pickOf(restored, 'busy-list')).toBeNull();
    expect(pickOf(restored, 'last-copy')).toBe('b');
    expect(deepDivesLogic.fill(dives, restored)).toBe('partial');
  });

  it('drops an option that belongs to a different item', () => {
    const odd: ExerciseOf<'deep-dives'> = {
      ...dives,
      items: [dives.items[0]!, { ...dives.items[1]!, options: dives.items[1]!.options.filter((o) => o.id !== 'c') }],
    };
    const restored = deepDivesLogic.restore(odd, { picks: { 'busy-list': 'c', 'last-copy': 'c' } });
    expect(pickOf(restored, 'busy-list')).toBe('c');
    expect(pickOf(restored, 'last-copy')).toBeNull();
  });

  it('drops item IDs the exercise does not have', () => {
    const restored = deepDivesLogic.restore(dives, { picks: { 'busy-list': 'a', gone: 'a' } });
    expect(Object.keys(restored.picks)).not.toContain('gone');
    expect(pickOf(restored, 'busy-list')).toBe('a');
  });

  it('gives empty for a bad shape', () => {
    const empty = deepDivesLogic.empty(dives);
    for (const raw of ['nonsense', 4, null, undefined, [], ['a', 'b'], {}, { picks: 'a' }, { picks: null }, { picks: ['a', 'b'] }, { option: 'a' }]) {
      expect(deepDivesLogic.restore(dives, raw), JSON.stringify(raw)).toEqual(empty);
    }
  });

  it('turns a pick that is not a string into no pick', () => {
    const restored = deepDivesLogic.restore(dives, { picks: { 'busy-list': 1, 'last-copy': ['b'] } });
    expect(pickOf(restored, 'busy-list')).toBeNull();
    expect(pickOf(restored, 'last-copy')).toBeNull();
  });

  it('does not change what it is given', () => {
    const raw = { picks: { 'busy-list': 'zz', gone: 'a' } };
    deepDivesLogic.restore(dives, raw);
    expect(raw).toEqual({ picks: { 'busy-list': 'zz', gone: 'a' } });
  });

  it('gives back what the answer was saved as', () => {
    const restored = deepDivesLogic.restore(dives, JSON.parse(JSON.stringify(right)));
    expect(pickOf(restored, 'busy-list')).toBe('a');
    expect(pickOf(restored, 'last-copy')).toBe('b');
  });
});

describe('deepDivesLogic.reveal', () => {
  it('picks the answer of every item', () => {
    const answer = deepDivesLogic.reveal(dives);
    expect(pickOf(answer, 'busy-list')).toBe('a');
    expect(pickOf(answer, 'last-copy')).toBe('b');
  });

  it('passes its own check, and is complete', () => {
    const answer = deepDivesLogic.reveal(dives);
    expect(deepDivesLogic.check(dives, answer).verdict).toBe('right');
    expect(deepDivesLogic.fill(dives, answer)).toBe('complete');
  });

  it('survives a restore', () => {
    const answer = deepDivesLogic.reveal(dives);
    const restored = deepDivesLogic.restore(dives, JSON.parse(JSON.stringify(answer)));
    expect(deepDivesLogic.check(dives, restored).verdict).toBe('right');
  });
});
