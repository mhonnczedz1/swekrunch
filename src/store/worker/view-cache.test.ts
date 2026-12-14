// @vitest-environment node
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { newEventId } from '../events';
import type { ViewEvent } from '../events';
import { unionById } from '../log';
import { FIXTURE_CATALOG, ev, randomEventSets, resetFixtures, runView } from '../testing/fixtures';
import { summaryView } from '../views/basics';
import { defineView } from '../views/define';
import type { ViewContext, ViewDef } from '../views/define';
import { StoreCore } from './core';
import type { PendingEvent } from './core';
import { createViewCache } from './view-cache';

let sqlite3: Awaited<ReturnType<typeof sqlite3InitModule>>;
beforeAll(async () => {
  sqlite3 = await sqlite3InitModule();
}, 30_000);
beforeEach(() => resetFixtures());

const T = 1767268800000;

function pending(at: number): PendingEvent {
  return { id: newEventId(at), type: 'lesson.done', payload: { lesson: 'l1' }, at, day: '2026-01-01' };
}

function setup(views: readonly ViewDef[], opts: { timeZone?: string } = {}) {
  const core = StoreCore.open(new sqlite3.oo1.DB(':memory:'));
  const clock = { now: T };
  const cache = createViewCache({ core, views, catalog: FIXTURE_CATALOG, now: () => clock.now, ...opts });
  return { core, clock, cache };
}

function spy(name = 'spy') {
  const calls: { events: readonly ViewEvent[]; ctx: ViewContext }[] = [];
  const view = defineView({
    name,
    compute(events, ctx) {
      calls.push({ events, ctx });
      return events.length;
    },
  });
  return { view, calls };
}

describe('view cache', () => {
  test('computes once per version, again after an append', async () => {
    const { view, calls } = spy();
    const { core, cache } = setup([view]);
    cache.query('spy');
    cache.query('spy');
    expect(calls).toHaveLength(1);
    await core.append(pending(T));
    expect(cache.query('spy')).toBe(1);
    expect(calls).toHaveLength(2);
  });

  test('computes again when the day changes', () => {
    const { view, calls } = spy();
    const { cache, clock } = setup([view], { timeZone: 'UTC' });
    clock.now = Date.UTC(2026, 0, 1, 23, 59);
    cache.query('spy');
    expect(calls[0]!.ctx.today).toBe('2026-01-01');
    clock.now = Date.UTC(2026, 0, 2, 0, 1);
    cache.query('spy');
    expect(calls).toHaveLength(2);
    expect(calls[1]!.ctx.today).toBe('2026-01-02');
    expect(calls[1]!.ctx.now).toBe(clock.now);
  });

  test('ctx.view shares the cache', () => {
    const a = spy('a');
    const b = defineView({ name: 'b', compute: (_e, ctx) => ctx.view(a.view) + 1 });
    const { cache } = setup([a.view, b]);
    expect(cache.query('b')).toBe(1);
    cache.query('a');
    expect(a.calls).toHaveLength(1);
  });

  test('views that use each other reject, naming both', () => {
    const a: ViewDef = { name: 'a', compute: (_e, ctx) => ctx.view(b) };
    const b: ViewDef = { name: 'b', compute: (_e, ctx) => ctx.view(a) };
    const { cache } = setup([a, b]);
    expect(() => cache.query('a')).toThrowError(expect.objectContaining({ code: 'view-failed', message: expect.stringMatching(/a.*b|b.*a/) }));
  });

  test('a throwing view fails only its own query', async () => {
    const bad = defineView({
      name: 'bad',
      compute: (): number => {
        throw new Error('boom');
      },
    });
    const good = spy('good');
    const { core, cache } = setup([bad, good.view]);
    expect(() => cache.query('bad')).toThrowError(expect.objectContaining({ code: 'view-failed', message: expect.stringContaining('bad') }));
    expect(cache.query('good')).toBe(0);
    await core.append(pending(T));
    expect(cache.query('good')).toBe(1);
    expect(() => cache.query('nope')).toThrowError(expect.objectContaining({ code: 'view-failed', message: expect.stringContaining('nope') }));
  });

  test('a view sees only visible events in (at, id) order', () => {
    const { view, calls } = spy();
    const { core, cache } = setup([view]);
    const later = ev('lesson.done', { lesson: 'l2' }, { at: T + 5000 });
    const earlier = ev('lesson.done', { lesson: 'l1' }, { at: T + 1000, device: 'dev-b' });
    const reset = ev('reset', { cutoff: { 'dev-z': 1 } }, { at: T + 9000, device: 'dev-b' });
    const hidden = ev('lesson.done', { lesson: 'l3' }, { at: T, device: 'dev-z', seq: 1 });
    const unknown = { ...ev('lesson.done', { lesson: 'x' }, { at: T + 2000 }), type: 'future.thing' };
    return core.merge([later, earlier, reset, hidden, unknown], 'sync').then(() => {
      cache.query('spy');
      const seen = calls[0]!.events;
      expect(seen.map((e) => e.id)).toEqual([earlier.id, later.id]);
      expect(seen.every((e) => e.type === 'lesson.done')).toBe(true);
    });
  });

  test('summary counts visible events', async () => {
    const { core, cache } = setup([summaryView]);
    expect(cache.query('summary')).toEqual({ events: 0, lastAt: null });
    await core.append(pending(T));
    const second = await core.append(pending(T + 1000));
    expect(cache.query('summary')).toEqual({ events: 2, lastAt: second.at });
  });

  test.each(Array.from({ length: 20 }, (_, i) => i + 1))('summary matches runView for seed %i', async (seed) => {
    const { a, b } = randomEventSets(seed);
    const { core, cache } = setup([summaryView]);
    await core.merge(a, 'sync');
    await core.merge(b, 'sync');
    expect(cache.query('summary')).toEqual(runView(summaryView, unionById(a, b)));
  });

  test('timings has every view, null until first query', () => {
    const a = spy('a');
    const b = spy('b');
    const { cache } = setup([a.view, b.view]);
    expect(cache.timings()).toEqual({ a: null, b: null });
    cache.query('a');
    const t = cache.timings();
    expect(typeof t.a).toBe('number');
    expect(t.b).toBeNull();
  });
});
