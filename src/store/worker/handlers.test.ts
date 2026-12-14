// @vitest-environment node
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { newEventId } from '../events';
import type { WireEvent } from '../events';
import type { StoreChange } from '../rpc';
import { FIXTURE_CATALOG, ev, resetFixtures } from '../testing/fixtures';
import { StoreCore } from './core';
import type { PendingEvent } from './core';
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
  const cache = createViewCache({ core, views: [], catalog: FIXTURE_CATALOG, now: () => T });
  const handlers = createHandlers({ core, cache, emit: (c) => changes.push(c), now: () => T });
  return { core, changes, handlers };
}

function pending(at: number, step = 1): PendingEvent {
  return { id: newEventId(at), type: 'lesson.step', payload: { lesson: 'l1', stepId: `s${step}`, stepKind: 'read' }, at, day: '2026-01-01' };
}

describe('handlers', () => {
  test('append returns seq 1 and emits an append change', async () => {
    const { handlers, changes } = setup();
    const stored = await handlers.append(pending(T));
    expect(stored.seq).toBe(1);
    expect(changes).toEqual([{ kind: 'append', types: ['lesson.step'] }]);
  });

  test('mergeEvents adds events as synced and emits a merge change', async () => {
    const { handlers, changes } = setup();
    await handlers.append(pending(T));
    const before = await handlers.countUnsynced();
    const events: WireEvent[] = [
      ev('lesson.step', { lesson: 'l1', stepId: 's1', stepKind: 'read' }, { device: 'dev-b' }),
      ev('lesson.step', { lesson: 'l1', stepId: 's2', stepKind: 'read' }, { device: 'dev-b' }),
    ];
    expect(await handlers.mergeEvents(events)).toEqual({ added: 2, rejected: 0 });
    expect(await handlers.countUnsynced()).toBe(before);
    expect(changes.at(-1)?.kind).toBe('merge');
  });

  test('a new account makes every event unsynced again', async () => {
    const { handlers, core } = setup();
    const events = [];
    for (let i = 1; i <= 3; i++) events.push(await handlers.append(pending(T + i, i)));
    await handlers.markSynced(events.map((e) => e.id));
    expect(await handlers.countUnsynced()).toBe(0);

    await handlers.setSignedIn(true, 'u1');
    expect(await handlers.countUnsynced()).toBe(3);
    expect(core.getMeta('signed_in')).toBe('1');

    await handlers.markSynced(events.map((e) => e.id));
    await handlers.setSignedIn(false);
    expect(core.getMeta('signed_in')).toBe('0');
    expect(core.getMeta('account')).toBe('u1');
    await handlers.setSignedIn(true, 'u1');
    expect(await handlers.countUnsynced()).toBe(0);

    await handlers.setSignedIn(true, 'u2');
    expect(await handlers.countUnsynced()).toBe(3);
  });

  test('meta, deviceId and listUnsynced', async () => {
    const { handlers, core } = setup();
    await handlers.append(pending(T));
    await handlers.setMeta('ext.x', 'y');
    expect(await handlers.getMeta('ext.x')).toBe('y');
    expect(await handlers.getMeta('ext.none')).toBeNull();
    expect(await handlers.deviceId()).toBe(core.deviceId);
    expect(await handlers.listUnsynced(500)).toHaveLength(1);
  });

  test('getMeta and setMeta only take ext. keys', async () => {
    const { handlers, core } = setup();
    const device = core.deviceId;
    for (const call of [
      () => handlers.setMeta('device' as never, 'x'),
      () => handlers.setMeta('last_seq' as never, '99'),
      () => handlers.getMeta('device' as never),
    ]) {
      await expect(call()).rejects.toMatchObject({ name: 'StoreError', code: 'invalid-event' });
    }
    await handlers.setMeta('ext.foo', 'bar');
    expect(await handlers.getMeta('ext.foo')).toBe('bar');
    expect(await handlers.deviceId()).toBe(device);
    expect(core.getMeta('device')).toBe(device);
    expect(core.getMeta('last_seq')).not.toBe('99');
  });
});
