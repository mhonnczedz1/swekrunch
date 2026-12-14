// @vitest-environment node
import sqlite3InitModule from '@sqlite.org/sqlite-wasm';
import { afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';
import { StoreError } from '../errors';
import { newEventId } from '../events';
import { StoreCore } from './core';
import type { PendingEvent } from './core';
import { idbSnapshotStore, openBackend } from './backend';
import type { SnapshotStore } from './backend';
import type { Sqlite3Db } from './migrations';

let sqlite3: Awaited<ReturnType<typeof sqlite3InitModule>>;
beforeAll(async () => {
  // printErr silences sqlite-wasm's own stderr output in tests.
  sqlite3 = await (sqlite3InitModule as (o?: object) => ReturnType<typeof sqlite3InitModule>)({
    print: () => {},
    printErr: () => {},
  });
}, 30_000);

let warn: ReturnType<typeof vi.spyOn>;
beforeEach(() => {
  warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
});
afterEach(() => warn.mockRestore());

const T = 1767268800000;

function pending(at: number): PendingEvent {
  return { id: newEventId(at), type: 'lesson.done', payload: { lesson: 'l1' }, at, day: '2026-01-01' };
}

function fakeSnapshots(): SnapshotStore & { saved: Uint8Array | null; failNext: unknown; saves: number } {
  const store = {
    saved: null as Uint8Array | null,
    failNext: null as unknown,
    saves: 0,
    async load() {
      return store.saved ? store.saved.slice() : null;
    },
    async save(bytes: Uint8Array) {
      store.saves++;
      if (store.failNext) {
        const e = store.failNext;
        store.failNext = null;
        throw e;
      }
      store.saved = bytes.slice();
    },
  };
  return store;
}

function fakeWait() {
  const calls: number[] = [];
  return { calls, wait: async (ms: number) => void calls.push(ms) };
}

function opfsFake() {
  const release = vi.fn();
  const openOpfs = vi.fn(async () => ({ db: new sqlite3.oo1.DB(':memory:') as Sqlite3Db, release }));
  return { release, openOpfs };
}

const dom = (name: string) => new DOMException('', name);

describe('openBackend chain', () => {
  test('Safari private mode: OPFS fails, IndexedDB snapshot takes over', async () => {
    const w = fakeWait();
    const b = await openBackend(sqlite3, {
      openOpfs: async () => {
        throw dom('UnknownError');
      },
      openSnapshots: async () => fakeSnapshots(),
      wait: w.wait,
    });
    expect(b.kind).toBe('indexeddb');
    expect(b.persistent).toBe(true);
    expect(w.calls).toEqual([]);
    expect(warn).toHaveBeenCalledTimes(1);
    await b.close();
  });

  test('IndexedDB also failing falls through to memory without throwing', async () => {
    const b = await openBackend(sqlite3, {
      openOpfs: async () => {
        throw dom('UnknownError');
      },
      openSnapshots: async () => {
        throw dom('InvalidStateError');
      },
    });
    expect(b.kind).toBe('memory');
    expect(b.persistent).toBe(false);
    expect(warn).toHaveBeenCalledTimes(2);
    await b.close();
  });

  test('force starts the chain at that kind', async () => {
    const o = opfsFake();
    const openSnapshots = vi.fn(async () => fakeSnapshots());
    const idb = await openBackend(sqlite3, { force: 'indexeddb', openOpfs: o.openOpfs, openSnapshots });
    expect(idb.kind).toBe('indexeddb');
    expect(o.openOpfs).not.toHaveBeenCalled();
    await idb.close();

    const mem = await openBackend(sqlite3, { force: 'memory', openOpfs: o.openOpfs, openSnapshots });
    expect(mem.kind).toBe('memory');
    expect(o.openOpfs).not.toHaveBeenCalled();
    expect(openSnapshots).toHaveBeenCalledTimes(1);
    await mem.close();
  });

  test('default deps in Node end in memory', async () => {
    const b = await openBackend(sqlite3);
    expect(b.kind).toBe('memory');
    expect(b.persistent).toBe(false);
    await b.close();
  });
});

describe('OPFS held by another worker', () => {
  test('held twice, then free', async () => {
    const w = fakeWait();
    const o = opfsFake();
    let n = 0;
    const openOpfs = vi.fn(async () => {
      if (n++ < 2) throw dom('NoModificationAllowedError');
      return o.openOpfs();
    });
    const b = await openBackend(sqlite3, { openOpfs, wait: w.wait });
    expect(b.kind).toBe('opfs');
    expect(b.persistent).toBe(true);
    expect(openOpfs).toHaveBeenCalledTimes(3);
    expect(w.calls).toEqual([100, 200]);
    await b.close();
  });

  test('still held: unavailable, no fallback', async () => {
    const w = fakeWait();
    const openOpfs = vi.fn(async () => {
      throw dom('NoModificationAllowedError');
    });
    const openSnapshots = vi.fn(async () => fakeSnapshots());
    let error: unknown;
    try {
      await openBackend(sqlite3, { openOpfs, openSnapshots, wait: w.wait });
    } catch (e) {
      error = e;
    }
    expect(error).toBeInstanceOf(StoreError);
    expect((error as StoreError).code).toBe('unavailable');
    expect(openOpfs).toHaveBeenCalledTimes(6);
    expect(w.calls).toEqual([100, 200, 400, 800, 1000]);
    expect(openSnapshots).not.toHaveBeenCalled();
  });

  test('close closes the database, then releases once', async () => {
    const order: string[] = [];
    const db = new sqlite3.oo1.DB(':memory:') as Sqlite3Db;
    const realClose = db.close.bind(db);
    db.close = () => {
      order.push('close');
      realClose();
    };
    const b = await openBackend(sqlite3, {
      openOpfs: async () => ({ db, release: () => void order.push('release') }),
    });
    await b.close();
    expect(order).toEqual(['close', 'release']);
  });
});

describe('IndexedDB snapshot backend', () => {
  test('round trip keeps events and device id', async () => {
    const store = fakeSnapshots();
    const open = () => openBackend(sqlite3, { force: 'indexeddb', openSnapshots: async () => store });

    const b1 = await open();
    const core1 = StoreCore.open(b1.db, { afterWrite: () => b1.afterWrite() });
    await core1.append(pending(T));
    await core1.append(pending(T + 1));
    const device = core1.deviceId;
    await b1.close();

    const b2 = await open();
    const core2 = StoreCore.open(b2.db, { afterWrite: () => b2.afterWrite() });
    expect(core2.allRows()).toHaveLength(2);
    expect(core2.deviceId).toBe(device);
    await b2.close();
  });

  test('save quota failure restores the last good bytes', async () => {
    const store = fakeSnapshots();
    const open = () => openBackend(sqlite3, { force: 'indexeddb', openSnapshots: async () => store });
    const b = await open();
    const core = StoreCore.open(b.db, { afterWrite: () => b.afterWrite() });
    await core.append(pending(T));

    store.failNext = dom('QuotaExceededError');
    let error: unknown;
    try {
      await core.append(pending(T + 1));
    } catch (e) {
      error = e;
    }
    expect((error as StoreError).code).toBe('quota');
    expect(core.countUnsynced()).toBe(1);

    const b2 = await open();
    const reopened = StoreCore.open(b2.db);
    expect(reopened.allRows()).toHaveLength(1);
    await b2.close();

    const next = await core.append(pending(T + 2));
    expect(next.seq).toBe(2);
    await b.close();
  });

  test('other save failures map to unavailable', async () => {
    const store = fakeSnapshots();
    const b = await openBackend(sqlite3, { force: 'indexeddb', openSnapshots: async () => store });
    const core = StoreCore.open(b.db, { afterWrite: () => b.afterWrite() });
    store.failNext = dom('InvalidStateError');
    let error: unknown;
    try {
      await core.append(pending(T));
    } catch (e) {
      error = e;
    }
    expect((error as StoreError).code).toBe('unavailable');
    expect(core.countUnsynced()).toBe(0);
    const ok = await core.append(pending(T + 1));
    expect(ok.seq).toBe(1);
    await b.close();
  });
});

describe('idbSnapshotStore', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  function stubIndexedDb(fail: unknown) {
    const closed = vi.fn();
    const idb: Record<string, unknown> = { close: closed, objectStoreNames: { contains: () => true } };
    const tx: Record<string, unknown> = { error: null };
    const request: Record<string, unknown> = { error: fail };
    tx.objectStore = () => ({
      get: () => {
        const r: Record<string, unknown> = { result: undefined };
        queueMicrotask(() => (r.onsuccess as () => void)());
        return r;
      },
      put: () => {
        // The request error fires on the transaction before tx.error is set.
        queueMicrotask(() => (tx.onerror as (e: unknown) => void)({ target: request }));
        return request;
      },
    });
    idb.transaction = () => tx;
    const open: Record<string, unknown> = { result: idb };
    vi.stubGlobal('indexedDB', {
      open: () => {
        queueMicrotask(() => (open.onsuccess as () => void)());
        return open;
      },
    });
    return { closed, idb };
  }

  test('a request-level QuotaExceededError maps to quota', async () => {
    stubIndexedDb(dom('QuotaExceededError'));
    const store = await idbSnapshotStore();
    const b = await openBackend(sqlite3, { force: 'indexeddb', openSnapshots: async () => store });
    const core = StoreCore.open(b.db, { afterWrite: () => b.afterWrite() });
    let error: unknown;
    try {
      await core.append(pending(T));
    } catch (e) {
      error = e;
    }
    expect((error as StoreError).code).toBe('quota');
    await b.close();
  });

  test('close releases the connection and a version change closes it', async () => {
    const { closed, idb } = stubIndexedDb(null);
    const store = await idbSnapshotStore();
    (idb.onversionchange as () => void)();
    expect(closed).toHaveBeenCalledTimes(1);
    store.close?.();
    expect(closed).toHaveBeenCalledTimes(2);
  });
});
