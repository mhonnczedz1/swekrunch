// @vitest-environment node
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { ImportError } from '../errors';
import { newEventId } from '../events';
import type { WireEvent } from '../events';
import type { StoreChange } from '../rpc';
import { FIXTURE_CATALOG, ev, randomEventSets, resetFixtures } from '../testing/fixtures';
import { buildExport } from '../transfer';
import { VIEWS } from '../views';
import { StoreCore } from './core';
import { createHandlers } from './handlers';
import { createViewCache } from './view-cache';

let sqlite3: Awaited<ReturnType<typeof sqlite3InitModule>>;
beforeAll(async () => {
  sqlite3 = await sqlite3InitModule();
}, 30_000);
beforeEach(() => resetFixtures());

const T = 1767268800000;

function setup() {
  const core = StoreCore.open(new sqlite3.oo1.DB(':memory:'));
  const changes: StoreChange[] = [];
  const cache = createViewCache({ core, views: VIEWS, catalog: FIXTURE_CATALOG, now: () => T, timeZone: 'UTC' });
  const handlers = createHandlers({ core, cache, emit: (c) => changes.push(c), now: () => T });
  return { core, cache, changes, handlers };
}
type Setup = ReturnType<typeof setup>;

const step = (n: number, opts: Parameters<typeof ev>[2] = {}) =>
  ev('lesson.step', { lesson: 'hm-1', stepId: `s${n}`, stepKind: 'read' }, opts);
const pending = (n: number) => ({
  id: newEventId(T + n),
  type: 'lesson.step' as const,
  payload: { lesson: 'hm-1', stepId: `s${n}`, stepKind: 'read' },
  at: T + n,
  day: '2026-01-01',
});
const file = (events: WireEvent[]) => {
  const text = JSON.stringify(buildExport(events, 'x', T));
  return { size: text.length, text: async () => text };
};
const resetIds = (n = 0) => ({ resetId: newEventId(T + 1000 + n), at: T + 1000 + n, day: '2026-01-01', clearToken: `tok-${n}` });
const summary = (s: Setup) => s.cache.query('summary') as { events: number };

async function reason(p: Promise<unknown>): Promise<ImportError> {
  try {
    await p;
  } catch (e) {
    return e as ImportError;
  }
  throw new Error('expected a rejection');
}

describe('import', () => {
  test('a file over the size limit is rejected before it is read', async () => {
    const { handlers } = setup();
    const text = vi.fn(async () => '');
    const error = await reason(handlers.importMerge({ size: 26214401, text }));
    expect(error.reason).toBe('too-large');
    expect(text).not.toHaveBeenCalled();
  });

  test('an invalid file adds nothing', async () => {
    const { handlers, core } = setup();
    const before = core.countUnsynced();
    const bad = [step(1), { ...step(2), seq: -1 }];
    expect((await reason(handlers.importMerge(file(bad)))).reason).toBe('invalid-events');
    expect(core.countUnsynced()).toBe(before);
    expect(core.allRows()).toEqual([]);
  });

  test('importing twice adds once', async () => {
    const { handlers } = setup();
    const f = file([step(1, { device: 'dev-b' }), step(2, { device: 'dev-b' }), step(3, { device: 'dev-b' })]);
    expect(await handlers.importMerge(f)).toEqual({ added: 3 });
    expect(await handlers.importMerge(f)).toEqual({ added: 0 });
  });

  test('import order does not matter', async () => {
    for (let seed = 1; seed <= 50; seed++) {
      const { a, b } = randomEventSets(seed);
      const one = setup();
      const two = setup();
      await one.handlers.importMerge(file(a));
      await one.handlers.importMerge(file(b));
      await two.handlers.importMerge(file(b));
      await two.handlers.importMerge(file(a));
      expect(one.cache.query('lessons'), `seed ${seed}`).toEqual(two.cache.query('lessons'));
      expect(one.cache.query('summary'), `seed ${seed}`).toEqual(two.cache.query('summary'));
      const ids = (s: Setup) => s.core.allRows().map((r) => r.id).sort();
      expect(ids(one), `seed ${seed}`).toEqual(ids(two));
    }
  }, 30_000);
});

describe('reset when signed out', () => {
  test('clears the device and starts a new one', async () => {
    const s = setup();
    for (const n of [1, 2, 3]) await s.handlers.append(pending(n));
    const oldDevice = s.core.deviceId;
    await s.handlers.reset(resetIds());
    expect(s.core.allRows()).toEqual([]);
    expect(s.core.deviceId).not.toBe(oldDevice);
    expect(s.changes.at(-1)?.kind).toBe('clear');
    expect((await s.handlers.append(pending(4))).seq).toBe(1);
  });

  test('an earlier export imports back', async () => {
    const s = setup();
    for (const n of [1, 2, 3]) await s.handlers.append(pending(n));
    const text = await s.handlers.exportAll();
    await s.handlers.reset(resetIds());
    await s.handlers.importMerge({ size: text.length, text: async () => text });
    expect(summary(s).events).toBe(3);
  });

  test('a repeated clear token is skipped', async () => {
    const s = setup();
    await s.handlers.clearDevice('t1');
    const device = s.core.deviceId;
    await s.handlers.append(pending(1));
    await s.handlers.clearDevice('t1');
    expect(s.core.deviceId).toBe(device);
    expect(s.core.allRows()).toHaveLength(1);
  });
});

describe('reset when signed in', () => {
  async function signedIn() {
    const s = setup();
    await s.handlers.setSignedIn(true, 'u1');
    for (const n of [1, 2, 3]) await s.handlers.append(pending(n));
    const other = [step(1, { device: 'dev-b' }), step(2, { device: 'dev-b' })];
    await s.core.merge(other, 'sync');
    await s.handlers.reset(resetIds());
    return { s, other };
  }

  test('keeps only the reset event, with a cutoff over every device', async () => {
    const { s } = await signedIn();
    const rows = s.core.allRows();
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ type: 'reset', seq: 4, payload: { cutoff: { [s.core.deviceId]: 3, 'dev-b': 2 } } });
    expect((await s.handlers.append(pending(9))).seq).toBe(5);
    expect(summary(s).events).toBe(1);
    expect(s.changes.some((c) => c.kind === 'reset')).toBe(true);
  });

  test('re-merged covered events stay hidden', async () => {
    const { s, other } = await signedIn();
    expect(await s.core.merge(other, 'sync')).toMatchObject({ added: 2 });
    expect(summary(s).events).toBe(0);
    await s.handlers.append(pending(9));
    expect(summary(s).events).toBe(1);
  });

  test('an unknown device stays visible', async () => {
    const { s } = await signedIn();
    await s.core.merge([step(1, { device: 'dev-c' })], 'sync');
    expect(summary(s).events).toBe(1);
  });

  test('a merged reset hides by seq, not by clock', async () => {
    const s = setup();
    const own = s.core.deviceId;
    for (const n of [1, 2, 3]) await s.handlers.append(pending(n));
    const future = Date.UTC(2030, 0, 1);
    const reset = ev('reset', { cutoff: { [own]: 2 } }, { device: 'dev-b', at: future });
    await s.core.merge([reset], 'sync');
    expect(summary(s).events).toBe(1);
  });
});
