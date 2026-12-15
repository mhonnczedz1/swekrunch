import { createElement, type ReactNode } from 'react';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { StoreError } from '@/store';
import { localDay } from '@/store/day';
import { FIXTURE_CATALOG } from '@/store/testing/fixtures';
import { LessonIOProvider, storeIO, useLessonIO } from './io';
import type { LessonIO } from './io';
import { createMemoryIO } from './memory-io';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLElement;
let root: Root;

beforeEach(() => {
  sessionStorage.clear();
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  sessionStorage.clear();
});

const NOW = 1767355200000; // 2026-01-02 12:00 UTC
const step = (lesson: string, stepId: string) =>
  ({ type: 'lesson.step', payload: { lesson, stepId, stepKind: 'hook' } }) as const;

/** Renders `pick(io)` as JSON text inside a provider, so a test can read what a view hook returned. */
function show(io: LessonIO, pick: (io: LessonIO) => unknown) {
  function Probe(): ReactNode {
    const lio = useLessonIO();
    return createElement('output', null, JSON.stringify(pick(lio) ?? null));
  }
  act(() => root.render(createElement(LessonIOProvider, { io }, createElement(Probe))));
}
const text = () => container.querySelector('output')?.textContent ?? '';

describe('createMemoryIO', () => {
  test('an appended lesson.step shows in the lessons view as in-progress, and the view re-renders', async () => {
    const io = createMemoryIO({ catalog: FIXTURE_CATALOG, now: () => NOW });
    show(io, (i) => i.useView('lessons')?.lessons['hm-1']?.status);
    expect(text()).toBe('"not-started"');
    await act(async () => {
      await io.append(step('hm-1', 's1'));
    });
    expect(text()).toBe('"in-progress"');
  });

  test('a lesson.check shows up in the lessonRuns view', async () => {
    const io = createMemoryIO({ catalog: FIXTURE_CATALOG, now: () => NOW });
    show(io, (i) => i.useView('lessonRuns')?.runs['hm-1']?.checks['c1']?.correct);
    await act(async () => {
      await io.append({
        type: 'lesson.check',
        payload: { lesson: 'hm-1', checkId: 'c1', correct: false, attempt: 1, again: false },
      });
    });
    expect(text()).toBe('false');
  });

  test('events are stored with the memory device, an increasing seq, unique ids, at, and day', async () => {
    let t = NOW;
    const io = createMemoryIO({ catalog: FIXTURE_CATALOG, now: () => t });
    await io.append(step('hm-1', 's1'));
    t += 5000;
    await io.append(step('hm-1', 's2'));
    const [a, b] = io.events();
    expect(io.events()).toHaveLength(2);
    expect(a).toMatchObject({ type: 'lesson.step', device: 'memory', seq: 1, at: NOW, day: localDay(NOW) });
    expect(b).toMatchObject({ device: 'memory', seq: 2, at: NOW + 5000 });
    expect(a!.id).not.toBe(b!.id);
    expect(a!.payload).toEqual({ lesson: 'hm-1', stepId: 's1', stepKind: 'hook' });
  });

  test('an invalid payload rejects with invalid-event and stores nothing', async () => {
    const io = createMemoryIO({ catalog: FIXTURE_CATALOG, now: () => NOW });
    const bad = { type: 'lesson.step', payload: { lesson: 'Not Kebab!!', stepKind: 'hook' } } as never;
    await expect(io.append(bad)).rejects.toMatchObject({ code: 'invalid-event' });
    await expect(io.append(bad)).rejects.toBeInstanceOf(StoreError);
    expect(io.events()).toEqual([]);
  });

  test("fail: 'quota' makes every append reject with quota", async () => {
    const io = createMemoryIO({ catalog: FIXTURE_CATALOG, now: () => NOW, fail: 'quota' });
    await expect(io.append(step('hm-1', 's1'))).rejects.toMatchObject({ code: 'quota' });
    await expect(io.append(step('hm-1', 's2'))).rejects.toBeInstanceOf(StoreError);
    expect(io.events()).toEqual([]);
  });

  test("fail: 'unavailable' rejects with unavailable", async () => {
    const io = createMemoryIO({ catalog: FIXTURE_CATALOG, fail: 'unavailable' });
    await expect(io.append(step('hm-1', 's1'))).rejects.toMatchObject({ code: 'unavailable' });
  });

  test('meta round trips, and an unknown key is null', async () => {
    const io = createMemoryIO({ catalog: FIXTURE_CATALOG });
    expect(await io.getMeta('ext.lesson-draft.hm-1')).toBeNull();
    await io.setMeta('ext.lesson-draft.hm-1', '{"v":1}');
    expect(await io.getMeta('ext.lesson-draft.hm-1')).toBe('{"v":1}');
    expect(io.meta()).toEqual({ 'ext.lesson-draft.hm-1': '{"v":1}' });
  });

  test('with persistKey, a second memory IO with the same key sees the events and meta', async () => {
    const first = createMemoryIO({ catalog: FIXTURE_CATALOG, now: () => NOW, persistKey: 'swk-test-lab' });
    await first.append(step('hm-1', 's1'));
    await first.setMeta('ext.lesson-draft.hm-1', 'saved');
    const second = createMemoryIO({ catalog: FIXTURE_CATALOG, now: () => NOW, persistKey: 'swk-test-lab' });
    expect(second.events()).toHaveLength(1);
    expect(second.events()[0]!.payload).toMatchObject({ lesson: 'hm-1', stepId: 's1' });
    expect(await second.getMeta('ext.lesson-draft.hm-1')).toBe('saved');
    show(second, (i) => i.useView('lessons')?.lessons['hm-1']?.status);
    expect(text()).toBe('"in-progress"');
  });

  test('with persistKey, the next append continues the sequence', async () => {
    const first = createMemoryIO({ catalog: FIXTURE_CATALOG, now: () => NOW, persistKey: 'swk-test-lab' });
    await first.append(step('hm-1', 's1'));
    const second = createMemoryIO({ catalog: FIXTURE_CATALOG, now: () => NOW, persistKey: 'swk-test-lab' });
    await second.append(step('hm-1', 's2'));
    expect(second.events().map((e) => e.seq)).toEqual([1, 2]);
  });

  test('without persistKey, nothing is shared between instances', async () => {
    const first = createMemoryIO({ catalog: FIXTURE_CATALOG, now: () => NOW });
    await first.append(step('hm-1', 's1'));
    const second = createMemoryIO({ catalog: FIXTURE_CATALOG, now: () => NOW });
    expect(second.events()).toEqual([]);
  });

  test('a different persistKey starts empty', async () => {
    const first = createMemoryIO({ catalog: FIXTURE_CATALOG, now: () => NOW, persistKey: 'swk-a' });
    await first.append(step('hm-1', 's1'));
    const other = createMemoryIO({ catalog: FIXTURE_CATALOG, now: () => NOW, persistKey: 'swk-b' });
    expect(other.events()).toEqual([]);
  });
});

describe('LessonIOProvider and useLessonIO', () => {
  test('useLessonIO returns the provided io', () => {
    const io = createMemoryIO({ catalog: FIXTURE_CATALOG });
    let got: LessonIO | null = null;
    function Probe(): null {
      got = useLessonIO();
      return null;
    }
    act(() => root.render(createElement(LessonIOProvider, { io }, createElement(Probe))));
    expect(got).toBe(io);
  });

  test('without a provider, useLessonIO returns storeIO', () => {
    let got: LessonIO | null = null;
    function Probe(): null {
      got = useLessonIO();
      return null;
    }
    act(() => root.render(createElement(Probe)));
    expect(got).toBe(storeIO);
    expect(typeof storeIO.append).toBe('function');
    expect(typeof storeIO.getMeta).toBe('function');
    expect(typeof storeIO.setMeta).toBe('function');
    expect(typeof storeIO.useView).toBe('function');
  });
});
