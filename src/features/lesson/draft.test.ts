// @vitest-environment node
import { afterEach, beforeEach, describe, expect, test, vi } from 'vitest';
import { EMPTY_RESULTS } from './run';
import { createDraftSaver, draftKey, emptyDraft, parseDraft } from './draft';
import type { LessonDraft } from './draft';

const FULL: LessonDraft = {
  v: 1,
  picks: { 'fx-check-choice': 'b', 'fx-check-tf': true, 'fx-check-match': { '0': '1', '1': '0' } },
  placed: { 'fx-build': ['a', 'b', 'c'] },
  hints: { 'fx-check-choice': 2, 'fx-build': 3 },
  revealedProbes: ['fx-probe'],
  seeFrames: { 'fx-see': 2 },
  seeDone: ['fx-see'],
  practice: {
    ...EMPTY_RESULTS,
    checks: { 'fx-check-tf': { correct: false, response: true, hintsUsed: 1, revealed: false } },
    puzzles: { 'fx-build': { solved: true, attempts: 2, hintsUsed: 0, revealed: false } },
    probes: { 'fx-probe': 'partly' },
    startedAt: 1767355200000,
  },
};

describe('emptyDraft and draftKey', () => {
  test('emptyDraft is version 1 with every part empty', () => {
    expect(emptyDraft()).toEqual({
      v: 1,
      picks: {},
      placed: {},
      hints: {},
      revealedProbes: [],
      seeFrames: {},
      seeDone: [],
      practice: null,
    });
  });

  test('emptyDraft returns a fresh object each time', () => {
    const a = emptyDraft();
    a.picks['x'] = 'a';
    a.revealedProbes.push('p');
    expect(emptyDraft().picks).toEqual({});
    expect(emptyDraft().revealedProbes).toEqual([]);
  });

  test('draftKey is ext.lesson-draft.<lesson>', () => {
    expect(draftKey('fx-lesson')).toBe('ext.lesson-draft.fx-lesson');
  });
});

describe('parseDraft', () => {
  test('null, an empty string, bad JSON, and another version give an empty draft', () => {
    expect(parseDraft(null)).toEqual(emptyDraft());
    expect(parseDraft('')).toEqual(emptyDraft());
    expect(parseDraft('{')).toEqual(emptyDraft());
    expect(parseDraft('{"v":2}')).toEqual(emptyDraft());
  });

  test('JSON that is not an object gives an empty draft', () => {
    for (const text of ['null', '[]', '"draft"', '7', 'true']) {
      expect(parseDraft(text)).toEqual(emptyDraft());
    }
  });

  test('a bad shape gives an empty draft, never a throw', () => {
    for (const bad of [
      { ...FULL, picks: 5 },
      { ...FULL, placed: { 'fx-build': 'abc' } },
      { ...FULL, placed: { 'fx-build': [1, 2] } },
      { ...FULL, hints: { 'fx-build': 9 } },
      { ...FULL, revealedProbes: 'fx-probe' },
      { ...FULL, seeFrames: { 'fx-see': 'two' } },
      { ...FULL, practice: { startedAt: 'now' } },
    ]) {
      expect(() => parseDraft(JSON.stringify(bad))).not.toThrow();
      expect(parseDraft(JSON.stringify(bad))).toEqual(emptyDraft());
    }
  });

  test('a full draft survives a JSON round trip', () => {
    expect(parseDraft(JSON.stringify(FULL))).toEqual(FULL);
  });

  test('an empty draft survives a JSON round trip', () => {
    expect(parseDraft(JSON.stringify(emptyDraft()))).toEqual(emptyDraft());
  });
});

describe('createDraftSaver', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const saver = (setMeta = vi.fn(async () => {}), extra: { delayMs?: number; onError?: (e: unknown) => void } = {}) => ({
    setMeta,
    saver: createDraftSaver({ setMeta, ...extra }),
  });
  const written = (setMeta: ReturnType<typeof vi.fn>, call = 0) => {
    const [key, value] = setMeta.mock.calls[call] as [string, string];
    return { key, draft: parseDraft(value) };
  };

  test('three saves within 300 ms make one setMeta with the last draft', async () => {
    const { setMeta, saver: s } = saver();
    const d1 = { ...emptyDraft(), seeDone: ['one'] };
    const d2 = { ...emptyDraft(), seeDone: ['two'] };
    s.save('fx-lesson', d1);
    await vi.advanceTimersByTimeAsync(100);
    s.save('fx-lesson', d2);
    await vi.advanceTimersByTimeAsync(100);
    s.save('fx-lesson', FULL);
    await vi.advanceTimersByTimeAsync(299);
    expect(setMeta).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1000);
    expect(setMeta).toHaveBeenCalledTimes(1);
    expect(written(setMeta)).toEqual({ key: 'ext.lesson-draft.fx-lesson', draft: FULL });
  });

  test('a save writes 300 ms after the last save', async () => {
    const { setMeta, saver: s } = saver();
    s.save('fx-lesson', FULL);
    await vi.advanceTimersByTimeAsync(299);
    expect(setMeta).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(setMeta).toHaveBeenCalledTimes(1);
  });

  test('delayMs changes the delay', async () => {
    const { setMeta, saver: s } = saver(undefined, { delayMs: 50 });
    s.save('fx-lesson', FULL);
    await vi.advanceTimersByTimeAsync(49);
    expect(setMeta).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(setMeta).toHaveBeenCalledTimes(1);
  });

  test('flush writes at once, and the timer does not write it again', async () => {
    const { setMeta, saver: s } = saver();
    s.save('fx-lesson', FULL);
    await s.flush();
    expect(setMeta).toHaveBeenCalledTimes(1);
    expect(written(setMeta)).toEqual({ key: 'ext.lesson-draft.fx-lesson', draft: FULL });
    await vi.advanceTimersByTimeAsync(5000);
    expect(setMeta).toHaveBeenCalledTimes(1);
  });

  test('flush with nothing pending writes nothing and resolves', async () => {
    const { setMeta, saver: s } = saver();
    await expect(s.flush()).resolves.toBeUndefined();
    expect(setMeta).not.toHaveBeenCalled();
  });

  test('separate lessons keep their own last draft', async () => {
    const { setMeta, saver: s } = saver();
    s.save('fx-lesson', FULL);
    s.save('fx-lesson-2', emptyDraft());
    await vi.advanceTimersByTimeAsync(1000);
    expect(setMeta).toHaveBeenCalledTimes(2);
    const keys = [written(setMeta, 0).key, written(setMeta, 1).key].sort();
    expect(keys).toEqual(['ext.lesson-draft.fx-lesson', 'ext.lesson-draft.fx-lesson-2']);
  });

  test('a failing setMeta calls onError and never throws out of the timer or flush', async () => {
    const failure = new Error('quota');
    const setMeta = vi.fn(async () => {
      throw failure;
    });
    const onError = vi.fn();
    const { saver: s } = saver(setMeta, { onError });
    s.save('fx-lesson', FULL);
    await vi.advanceTimersByTimeAsync(1000);
    expect(onError).toHaveBeenCalledWith(failure);
    s.save('fx-lesson', FULL);
    await expect(s.flush()).resolves.toBeUndefined();
    expect(onError).toHaveBeenCalledTimes(2);
  });
});
