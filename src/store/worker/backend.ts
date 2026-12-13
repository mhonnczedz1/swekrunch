import type { Sqlite3Static } from '@sqlite.org/sqlite-wasm';
import { StoreError } from '../errors';
import { MIGRATIONS, runMigrations } from './migrations';
import type { Sqlite3Db } from './migrations';

export type BackendKind = 'opfs' | 'indexeddb' | 'memory';

export interface Backend {
  readonly kind: BackendKind;
  readonly persistent: boolean;
  readonly db: Sqlite3Db;
  afterWrite(): Promise<void>;
  /** Closes the database; for OPFS it then releases the file handles. */
  close(): Promise<void>;
}

export interface SnapshotStore {
  load(): Promise<Uint8Array | null>;
  save(bytes: Uint8Array): Promise<void>;
  /** Releases the underlying connection, if any. */
  close?(): void;
}

export interface OpenedOpfs {
  db: Sqlite3Db;
  release(): void;
}

export interface BackendDeps {
  force?: BackendKind;
  openOpfs?: () => Promise<OpenedOpfs>;
  openSnapshots?: () => Promise<SnapshotStore>;
  /** Retry delay; tests pass a fake. */
  wait?: (ms: number) => Promise<void>;
}

const IDB_NAME = 'swk-store';
const IDB_STORE = 'snapshot';
const IDB_KEY = 'main';
const OPFS_FILE = '/swekrunch.db';
const HELD_RETRY_DELAYS = [100, 200, 400, 800, 1000];

function errorName(error: unknown): string | undefined {
  return (error as { name?: string } | null)?.name;
}

function describe(error: unknown): string {
  const name = errorName(error);
  const message = error instanceof Error ? error.message : String(error);
  return name && name !== 'Error' ? `${name}${message ? `: ${message}` : ''}` : message;
}

function requestResult<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

/** IndexedDB database "swk-store", object store "snapshot", key "main". */
export async function idbSnapshotStore(): Promise<SnapshotStore> {
  if (typeof indexedDB === 'undefined') throw new Error('indexedDB is not available');
  const open = indexedDB.open(IDB_NAME, 1);
  open.onupgradeneeded = () => {
    if (!open.result.objectStoreNames.contains(IDB_STORE)) open.result.createObjectStore(IDB_STORE);
  };
  const idb = await requestResult(open);
  idb.onversionchange = () => idb.close();
  return {
    async load() {
      const value = await requestResult(idb.transaction(IDB_STORE, 'readonly').objectStore(IDB_STORE).get(IDB_KEY));
      if (value === undefined || value === null) return null;
      return value instanceof Uint8Array ? value : new Uint8Array(value as ArrayBuffer);
    },
    save(bytes) {
      return new Promise<void>((resolve, reject) => {
        let tx: IDBTransaction;
        try {
          tx = idb.transaction(IDB_STORE, 'readwrite');
        } catch (error) {
          reject(error);
          return;
        }
        const t = tx;
        t.oncomplete = () => resolve();
        // A request error reaches the transaction's onerror before tx.error is set, so read the request first.
        t.onerror = (event) => reject((event.target as IDBRequest | null)?.error ?? t.error);
        t.onabort = () => reject(t.error);
        try {
          t.objectStore(IDB_STORE).put(bytes, IDB_KEY);
        } catch (error) {
          reject(error);
        }
      });
    },
    close() {
      idb.close();
    },
  };
}

/** The pool utility is kept for the worker's lifetime. */
type PoolUtil = Awaited<ReturnType<Sqlite3Static['installOpfsSAHPoolVfs']>>;
let poolUtil: PoolUtil | null = null;

async function defaultOpenOpfs(sqlite3: Sqlite3Static): Promise<OpenedOpfs> {
  if (typeof sqlite3.installOpfsSAHPoolVfs !== 'function') throw new Error('OPFS is not available in this build');
  if (poolUtil) {
    if (poolUtil.isPaused()) await poolUtil.unpauseVfs();
  } else {
    // forceReinitIfPreviouslyFailed exists at runtime but is missing from the package's typings.
    poolUtil = await sqlite3.installOpfsSAHPoolVfs({
      name: 'swk',
      initialCapacity: 6,
      preserveOnInitFailure: true,
      forceReinitIfPreviouslyFailed: true,
    } as Parameters<Sqlite3Static['installOpfsSAHPoolVfs']>[0]);
  }
  const pool = poolUtil;
  let db: Sqlite3Db;
  try {
    db = new pool.OpfsSAHPoolDb(OPFS_FILE) as unknown as Sqlite3Db;
  } catch (error) {
    pool.pauseVfs();
    throw error;
  }
  return { db, release: () => void pool.pauseVfs() };
}

async function openOpfsWithRetry(open: () => Promise<OpenedOpfs>, wait: (ms: number) => Promise<void>): Promise<OpenedOpfs> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await open();
    } catch (error) {
      if (errorName(error) !== 'NoModificationAllowedError') throw error;
      const delay = HELD_RETRY_DELAYS[attempt];
      if (delay === undefined) {
        throw new StoreError('unavailable', 'storage is held by another tab', { cause: error });
      }
      await wait(delay);
    }
  }
}

function openMemory(sqlite3: Sqlite3Static): Sqlite3Db {
  return new sqlite3.oo1.DB(':memory:') as unknown as Sqlite3Db;
}

/** Replaces the whole content of `db` with `bytes`. The database can still grow afterwards. */
function loadBytes(sqlite3: Sqlite3Static, db: Sqlite3Db, bytes: Uint8Array): void {
  const { capi, wasm } = sqlite3;
  const ptr = wasm.allocFromTypedArray(bytes);
  const rc = capi.sqlite3_deserialize(
    db.pointer!,
    'main',
    ptr,
    bytes.byteLength,
    bytes.byteLength,
    capi.SQLITE_DESERIALIZE_FREEONCLOSE | capi.SQLITE_DESERIALIZE_RESIZEABLE,
  );
  if (rc !== 0) throw new Error(`sqlite3_deserialize failed (${rc})`);
}

/** A freshly migrated database that has only the device ID, for a first write that fails to save. */
function freshBytes(sqlite3: Sqlite3Static, device: string | null): Uint8Array {
  const db = openMemory(sqlite3);
  try {
    runMigrations(db, MIGRATIONS);
    if (device !== null) db.exec({ sql: 'INSERT INTO meta (key, value) VALUES (?, ?)', bind: ['device', device] });
    return sqlite3.capi.sqlite3_js_db_export(db.pointer!);
  } finally {
    db.close();
  }
}

async function openSnapshotBackend(sqlite3: Sqlite3Static, store: SnapshotStore): Promise<Backend> {
  const saved = await store.load();
  const db = openMemory(sqlite3);
  let lastGood: Uint8Array | null = null;
  try {
    if (saved && saved.byteLength > 0) {
      loadBytes(sqlite3, db, saved);
      lastGood = saved;
    }
  } catch (error) {
    db.close();
    throw error;
  }
  return {
    kind: 'indexeddb',
    persistent: true,
    db,
    async afterWrite() {
      const bytes = sqlite3.capi.sqlite3_js_db_export(db.pointer!);
      try {
        await store.save(bytes);
      } catch (error) {
        let base = lastGood;
        if (!base) {
          // Nothing was ever saved, so the last good state is the migrated database plus the device ID.
          let device: string | null = null;
          try {
            const value = db.selectValue("SELECT value FROM meta WHERE key = 'device'");
            device = value === undefined ? null : String(value);
          } catch {
            device = null;
          }
          base = freshBytes(sqlite3, device);
          lastGood = base;
        }
        loadBytes(sqlite3, db, base);
        if (errorName(error) === 'QuotaExceededError') {
          throw new StoreError('quota', 'storage is full', { cause: error });
        }
        throw new StoreError('unavailable', 'could not save the database snapshot', { cause: error });
      }
      lastGood = bytes;
    },
    async close() {
      try {
        db.close();
      } finally {
        store.close?.();
      }
    },
  };
}

export async function openBackend(sqlite3: Sqlite3Static, deps: BackendDeps = {}): Promise<Backend> {
  const force = deps.force ?? 'opfs';
  const wait = deps.wait ?? ((ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms)));

  if (force === 'opfs') {
    const open = deps.openOpfs ?? (() => defaultOpenOpfs(sqlite3));
    try {
      const { db, release } = await openOpfsWithRetry(open, wait);
      return {
        kind: 'opfs',
        persistent: true,
        db,
        async afterWrite() {},
        async close() {
          try {
            db.close();
          } finally {
            release();
          }
        },
      };
    } catch (error) {
      // Held files mean the progress lives in OPFS: never hide it behind an empty fallback.
      if (error instanceof StoreError) throw error;
      console.warn(`[store] OPFS storage unavailable, trying IndexedDB: ${describe(error)}`);
    }
  }

  if (force !== 'memory') {
    try {
      const store = await (deps.openSnapshots ?? idbSnapshotStore)();
      return await openSnapshotBackend(sqlite3, store);
    } catch (error) {
      console.warn(`[store] IndexedDB storage unavailable, using memory: ${describe(error)}`);
    }
  }

  const db = openMemory(sqlite3);
  return {
    kind: 'memory',
    persistent: false,
    db,
    async afterWrite() {},
    async close() {
      db.close();
    },
  };
}
