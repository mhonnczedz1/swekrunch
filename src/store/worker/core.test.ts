// @vitest-environment node
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { beforeAll, beforeEach, describe, expect, test } from 'vitest';
import { StoreError } from '../errors';
import { PAYLOAD_MAX_BYTES, newEventId } from '../events';
import type { WireEvent } from '../events';
import { visibleEvents } from '../log';
import { ev, mulberry32, randomEventSets, resetFixtures } from '../testing/fixtures';
import { StoreCore } from './core';
import type { PendingEvent } from './core';
import type { Sqlite3Db } from './migrations';

let sqlite3: Awaited<ReturnType<typeof sqlite3InitModule>>;
beforeAll(async () => {
  sqlite3 = await sqlite3InitModule();
}, 30_000);
beforeEach(() => resetFixtures());

const T = 1767268800000;

function newDb(): Sqlite3Db {
  return new sqlite3.oo1.DB(':memory:');
}

function pending(at: number, lesson = 'l1'): PendingEvent {
  return { id: newEventId(at), type: 'lesson.done', payload: { lesson }, at, day: '2026-01-01' };
}

async function rejection(promise: Promise<unknown>): Promise<StoreError> {
  try {
    await promise;
  } catch (error) {
    return error as StoreError;
  }
  throw new Error('expected a rejection');
}

function rowCount(db: Sqlite3Db): number {
  return Number(db.selectValue('SELECT count(*) FROM events'));
}

describe('open', () => {
  test('creates a device ID, sets user_version 1, and keeps the ID on reopen', () => {
    const db = newDb();
    const a = StoreCore.open(db);
    expect(a.deviceId).toMatch(/^[0-9a-f-]{36}$/);
    expect(Number(db.selectValue('PRAGMA user_version'))).toBe(1);
    const b = StoreCore.open(db);
    expect(b.deviceId).toBe(a.deviceId);
  });
});

describe('append', () => {
  test('three appends get seq 1, 2, 3', async () => {
    const core = StoreCore.open(newDb());
    const seqs: number[] = [];
    for (let i = 0; i < 3; i++) seqs.push((await core.append(pending(T + i))).seq);
    expect(seqs).toEqual([1, 2, 3]);
    expect(core.allRows().every((r) => r.device === core.deviceId)).toBe(true);
  });

  test('a repeated id returns the first copy', async () => {
    const core = StoreCore.open(newDb());
    const first = await core.append(pending(T));
    const again = await core.append({ ...pending(T, 'other'), id: first.id });
    expect(again).toEqual(first);
    expect(core.countUnsynced()).toBe(1);
    expect(core.allRows()).toHaveLength(1);
  });

  describe('envelope checks', () => {
    const cases: [string, Partial<Omit<PendingEvent, 'type'>> & { type?: string }][] = [
      ['a bad day', { day: 'nope' }],
      ['a day that is not a real date', { day: '2026-02-30' }],
      ['a non-integer at', { at: T + 0.5 }],
      ['a negative at', { at: -1 }],
      ['an id that is not a v7 UUID', { id: 'abc' }],
      ['type reset from a caller', { type: 'reset', payload: { cutoff: {} } }],
      ['type constructor', { type: 'constructor' }],
      ['type __proto__', { type: '__proto__' }],
      ['type toString', { type: 'toString' }],
    ];
    for (const [name, patch] of cases) {
      test(`${name} rejects with invalid-event, stores nothing, and seq does not advance`, async () => {
        const db = newDb();
        const core = StoreCore.open(db);
        const bad = { ...pending(T), ...patch } as unknown as PendingEvent;
        const error = await rejection(core.append(bad));
        expect(error).toBeInstanceOf(StoreError);
        expect(error.code).toBe('invalid-event');
        expect(rowCount(db)).toBe(0);
        expect(core.allRows()).toHaveLength(0);
        expect((await core.append(pending(T + 1))).seq).toBe(1);
      });
    }

    test('an accepted event is still there after the database is reopened', async () => {
      const db = newDb();
      const core = StoreCore.open(db);
      const stored = await core.append(pending(T));
      const reopened = StoreCore.open(db);
      expect(reopened.allRows().map((r) => r.id)).toEqual([stored.id]);
      expect(visibleEvents(reopened.allRows()).map((e) => e.id)).toEqual([stored.id]);
    });
  });

  test('an invalid payload rejects with invalid-event and stores nothing', async () => {
    const core = StoreCore.open(newDb());
    const error = await rejection(
      core.append({ id: newEventId(T), type: 'lesson.done', payload: { nope: 1 }, at: T, day: '2026-01-01' }),
    );
    expect(error.code).toBe('invalid-event');
    expect(core.allRows()).toHaveLength(0);
    expect(core.version()).toBe(0);
  });

  test('visible() and version() track appends', async () => {
    const core = StoreCore.open(newDb());
    const v0 = core.version();
    await core.append(pending(T + 5, 'late'));
    await core.append(pending(T, 'early'));
    expect(core.version()).toBeGreaterThan(v0);
    expect(core.visible().map((e) => (e.payload as { lesson: string }).lesson)).toEqual(['early', 'late']);
  });

  test('quota: rolls back, keeps state, and recovers once there is room', async () => {
    const db = newDb();
    const core = StoreCore.open(db);
    const pages = Number(db.selectValue('PRAGMA page_count'));
    db.exec(`PRAGMA max_page_count = ${pages + 2}`);
    const big = 'x'.repeat(2000);
    const storyEvent = (i: number): PendingEvent => ({
      id: newEventId(T + i),
      type: 'story.saved',
      payload: { storyId: `s${i}`, fields: { body: big } },
      at: T + i,
      day: '2026-01-01',
    });
    let stored = 0;
    let failure: StoreError | undefined;
    for (let i = 0; i < 50; i++) {
      const visibleBefore = core.visible();
      const versionBefore = core.version();
      try {
        await core.append(storyEvent(i));
        stored++;
      } catch (error) {
        failure = error as StoreError;
        expect(core.visible()).toBe(visibleBefore);
        expect(core.version()).toBe(versionBefore);
        break;
      }
    }
    expect(failure).toBeInstanceOf(StoreError);
    expect(failure!.code).toBe('quota');
    expect(stored).toBeGreaterThan(0);
    expect(rowCount(db)).toBe(stored);
    const maxSeq = Number(db.selectValue('SELECT max(seq) FROM events'));
    expect(maxSeq).toBe(stored);
    expect(core.getMeta('last_seq')).toBe(String(stored));

    db.exec('PRAGMA max_page_count = 1073741823');
    const next = await core.append(storyEvent(99));
    expect(next.seq).toBe(maxSeq + 1);
  });

  test('afterWrite failure reloads state and rethrows', async () => {
    let fail = false;
    const core = StoreCore.open(newDb(), {
      afterWrite: async () => {
        if (fail) throw new Error('flush failed');
      },
    });
    await core.append(pending(T));
    fail = true;
    await expect(core.append(pending(T + 1))).rejects.toThrow('flush failed');
    expect(core.visible()).toEqual(visibleEvents(core.allRows()));
    expect(core.visible()).toHaveLength(2);
    fail = false;
    expect((await core.append(pending(T + 2))).seq).toBe(3);
  });
});

describe('merge', () => {
  test('adds new events once and counts bad envelopes', async () => {
    const core = StoreCore.open(newDb());
    const three = [
      ev('lesson.done', { lesson: 'a' }, { device: 'other' }),
      ev('lesson.done', { lesson: 'b' }, { device: 'other' }),
      ev('lesson.done', { lesson: 'c' }, { device: 'other' }),
    ];
    expect(await core.merge(three, 'sync')).toEqual({ added: 3, rejected: 0 });
    expect(await core.merge(three, 'sync')).toEqual({ added: 0, rejected: 0 });
    const four = [ev('lesson.done', { lesson: 'd' }, { device: 'other' }), { id: 'bad' }, ...three.slice(0, 2)];
    expect(await core.merge(four, 'sync')).toEqual({ added: 1, rejected: 1 });
  });

  test('a (device, seq) already stored under another id is rejected', async () => {
    const core = StoreCore.open(newDb());
    await core.merge([ev('lesson.done', { lesson: 'a' }, { device: 'other', seq: 5 })], 'sync');
    const clash = ev('lesson.done', { lesson: 'b' }, { device: 'other', seq: 5 });
    expect(await core.merge([clash], 'sync')).toEqual({ added: 0, rejected: 1 });
    expect(core.allRows()).toHaveLength(1);
  });

  test('a duplicate (device, seq) inside one batch counts one as rejected', async () => {
    const core = StoreCore.open(newDb());
    const a = ev('lesson.done', { lesson: 'a' }, { device: 'other', seq: 5 });
    const b = ev('lesson.done', { lesson: 'b' }, { device: 'other', seq: 5 });
    expect(await core.merge([a, b], 'sync')).toEqual({ added: 1, rejected: 1 });
  });

  test('an oversized payload is rejected and not stored', async () => {
    const core = StoreCore.open(newDb());
    const huge = ev('story.saved', { storyId: 's', fields: { body: 'x'.repeat(PAYLOAD_MAX_BYTES) } }, { device: 'other' });
    const fine = ev('lesson.done', { lesson: 'a' }, { device: 'other' });
    expect(await core.merge([huge, fine], 'sync')).toEqual({ added: 1, rejected: 1 });
    expect(core.allRows().map((r) => r.id)).toEqual([fine.id]);
  });

  test('payload size is measured in UTF-8 bytes', async () => {
    const core = StoreCore.open(newDb());
    // 6000 three-byte characters: 6000 UTF-16 units but 18000 bytes.
    const wide = ev('story.saved', { storyId: 's', fields: { body: '€'.repeat(6000) } }, { device: 'other' });
    expect(await core.merge([wide], 'sync')).toEqual({ added: 0, rejected: 1 });
  });

  test('sync leaves countUnsynced alone and import raises it', async () => {
    const core = StoreCore.open(newDb());
    await core.merge([ev('lesson.done', { lesson: 'a' }, { device: 'other' })], 'sync');
    expect(core.countUnsynced()).toBe(0);
    await core.merge([ev('lesson.done', { lesson: 'b' }, { device: 'other' })], 'import');
    expect(core.countUnsynced()).toBe(1);
  });

  test("merging this device's seq 10 makes the next append seq 11", async () => {
    const core = StoreCore.open(newDb());
    await core.merge([ev('lesson.done', { lesson: 'a' }, { device: core.deviceId, seq: 10 })], 'sync');
    expect((await core.append(pending(T))).seq).toBe(11);
  });

  test('a merged reset hides events and shows in visible()', async () => {
    const core = StoreCore.open(newDb());
    const old = ev('lesson.done', { lesson: 'a' }, { device: 'other', seq: 1 });
    await core.merge([old], 'sync');
    expect(core.visible()).toHaveLength(1);
    const reset = ev('reset', { cutoff: { other: 1 } }, { device: 'other', seq: 2 });
    await core.merge([reset], 'sync');
    expect(core.visible()).toHaveLength(0);
    // An append from a device covered by the cutoff stays hidden.
    await core.merge([ev('reset', { cutoff: { [core.deviceId]: 100 } }, { device: 'other', seq: 3 })], 'sync');
    await core.append(pending(T));
    expect(core.visible()).toHaveLength(0);
    expect(core.visible()).toEqual(visibleEvents(core.allRows()));
  });

  test('a failed merge changes nothing', async () => {
    const db = newDb();
    const core = StoreCore.open(db);
    await core.merge([ev('lesson.done', { lesson: 'a' }, { device: 'other' })], 'sync');
    const before = core.visible();
    const version = core.version();
    const pages = Number(db.selectValue('PRAGMA page_count'));
    db.exec(`PRAGMA max_page_count = ${pages}`);
    const many = Array.from({ length: 40 }, (_, i) =>
      ev('story.saved', { storyId: `s${i}`, fields: { body: 'x'.repeat(2000) } }, { device: 'other' }),
    );
    const error = await rejection(core.merge(many, 'sync'));
    expect(error.code).toBe('quota');
    expect(core.visible()).toBe(before);
    expect(core.version()).toBe(version);
    expect(rowCount(db)).toBe(1);
  });
});

describe('unsynced and meta', () => {
  test('listUnsynced orders by (device, seq); markSynced and markAllUnsynced adjust counts', async () => {
    const core = StoreCore.open(newDb());
    const rows = [
      ev('lesson.done', { lesson: 'a' }, { device: 'z-dev', seq: 2 }),
      ev('lesson.done', { lesson: 'b' }, { device: '-a-dev', seq: 2 }),
      ev('lesson.done', { lesson: 'c' }, { device: '-a-dev', seq: 1 }),
    ];
    await core.merge(rows, 'import');
    await core.append(pending(T));
    expect(core.countUnsynced()).toBe(4);
    const two = core.listUnsynced(2);
    expect(two.map((e) => [e.device, e.seq])).toEqual([
      ['-a-dev', 1],
      ['-a-dev', 2],
    ]);
    await core.markSynced(two.map((e) => e.id));
    expect(core.countUnsynced()).toBe(2);
    await core.markSynced(core.allRows().map((e) => e.id));
    expect(core.countUnsynced()).toBe(0);
    await core.markAllUnsynced();
    expect(core.countUnsynced()).toBe(core.allRows().length);
  });

  test('meta round-trips', async () => {
    const core = StoreCore.open(newDb());
    expect(core.getMeta('ext.sync.cursor')).toBeNull();
    await core.setMeta('ext.sync.cursor', 'c1');
    expect(core.getMeta('ext.sync.cursor')).toBe('c1');
    await core.setMeta('ext.sync.cursor', 'c2');
    expect(core.getMeta('ext.sync.cursor')).toBe('c2');
  });
});

describe('in-memory view', () => {
  for (let seed = 1; seed <= 20; seed++) {
    test(`matches visibleEvents(allRows()) after every step, seed ${seed}`, async () => {
      const core = StoreCore.open(newDb());
      const sets = randomEventSets(seed);
      const random = mulberry32(seed);
      const check = (): void => expect(core.visible()).toEqual(visibleEvents(core.allRows()));
      await core.merge(sets.a, 'sync');
      check();
      for (let i = 0; i < 30; i++) {
        const at = T + Math.floor(random() * 20) * 60_000;
        await core.append(pending(at, `l${i}`));
        check();
        if (i === 15) {
          await core.merge(sets.b, 'sync');
          check();
        }
      }
    });
  }
});

describe('rows', () => {
  test('allRows returns wire events with parsed payloads', async () => {
    const core = StoreCore.open(newDb());
    const stored = await core.append(pending(T));
    const rows: WireEvent[] = core.allRows();
    expect(rows).toEqual([stored]);
    expect(rows[0]!.payload).toEqual({ lesson: 'l1' });
  });
});
