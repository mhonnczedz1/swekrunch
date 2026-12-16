import { localDay } from './day';
import { StoreError } from './errors';
import { LIST_UNSYNCED_DEFAULT, newEventId } from './events';
import type { AppendableType, NewEvent, StoredEvent, WireEvent } from './events';
import { fromWireError } from './rpc';
import type { ViewName, ViewResult } from './views';
import type { Args, Method, PageToWorker, Result, StoreChange, StoreStatus, WorkerToPage } from './rpc';

export interface WorkerLike {
  postMessage(msg: PageToWorker): void;
  onmessage: ((e: { data: WorkerToPage }) => void) | null;
  onerror: ((e: unknown) => void) | null;
}

export const FORCE_KEY = 'swk-store-force-backend';

export const STARTING_STATUS: StoreStatus = {
  state: 'starting',
  backend: null,
  usingFallback: false,
  persistent: false,
  role: null,
  error: null,
};

const UNAVAILABLE: StoreStatus = { ...STARTING_STATUS, state: 'error', error: 'unavailable' };

export interface StoreClient {
  start(): void;
  append<T extends AppendableType>(event: NewEvent<T>): Promise<StoredEvent<T>>;
  subscribe(listener: (change: StoreChange) => void): () => void;
  getStatus(): StoreStatus;
  onStatus(listener: (status: StoreStatus) => void): () => void;
  setSignedIn(signedIn: boolean, accountId?: string): Promise<void>;
  deviceId(): Promise<string>;
  listUnsynced(limit?: number): Promise<WireEvent[]>;
  countUnsynced(): Promise<number>;
  markSynced(ids: readonly string[]): Promise<void>;
  mergeEvents(events: readonly unknown[]): Promise<{ added: number; rejected: number }>;
  getMeta(key: `ext.${string}`): Promise<string | null>;
  setMeta(key: `ext.${string}`, value: string): Promise<void>;
  exportAll(): Promise<string>;
  importMerge(file: Pick<Blob, 'size' | 'text'>): Promise<{ added: number }>;
  reset(): Promise<void>;
  clearDevice(): Promise<void>;
  query<K extends ViewName>(name: K): Promise<ViewResult<K>>;
  viewTimings(): Promise<Record<ViewName, number | null>>;
}

interface Waiting {
  resolve(): void;
  reject(error: unknown): void;
}
interface InflightCall {
  resolve(value: unknown): void;
  reject(error: unknown): void;
}

export function createClient(deps: {
  spawn(): WorkerLike | null; // null when there is no window or Worker
  readForce(): string | null; // localStorage 'swk-store-force-backend'; may throw
  isHidden(): boolean;
  onHiddenChange(listener: (hidden: boolean) => void): void;
}): StoreClient {
  let worker: WorkerLike | null = null;
  let started = false;
  let fatal = false;
  let status: StoreStatus = STARTING_STATUS;
  let everReady = false;
  let nextReqId = 1;
  const inflight = new Map<number, InflightCall>();
  let waiting: Waiting[] = [];
  const changeListeners = new Set<(change: StoreChange) => void>();
  const statusListeners = new Set<(status: StoreStatus) => void>();

  function setStatus(next: StoreStatus): void {
    status = next;
    for (const listener of [...statusListeners]) listener(next);
  }

  function failAll(error: StoreError): void {
    const w = waiting;
    waiting = [];
    for (const entry of w) entry.reject(error);
  }

  function breakDown(): void {
    fatal = true;
    setStatus(UNAVAILABLE);
    const error = new StoreError('unavailable', 'the store worker failed');
    failAll(error);
    const calls = [...inflight.values()];
    inflight.clear();
    for (const call of calls) call.reject(error);
  }

  function onMessage(msg: WorkerToPage): void {
    switch (msg.type) {
      case 'answer': {
        const call = inflight.get(msg.reqId);
        if (!call) return;
        inflight.delete(msg.reqId);
        if (msg.ok) call.resolve(msg.value);
        else call.reject(fromWireError(msg.error));
        return;
      }
      case 'change':
        for (const listener of [...changeListeners]) listener(msg.change);
        return;
      case 'status': {
        setStatus(msg.status);
        if (msg.status.state === 'ready') {
          everReady = true;
          const w = waiting;
          waiting = [];
          for (const entry of w) entry.resolve();
        } else if (msg.status.state === 'error') {
          // Anyone still waiting for the first ready is told why; later calls go through and retry.
          failAll(new StoreError(msg.status.error ?? 'unavailable', 'the store is unavailable'));
        }
        return;
      }
    }
  }

  function start(): void {
    if (started) return;
    started = true;
    let spawned: WorkerLike | null = null;
    try {
      spawned = deps.spawn();
    } catch {
      spawned = null;
    }
    if (!spawned) {
      fatal = true;
      setStatus(UNAVAILABLE);
      return;
    }
    worker = spawned;
    worker.onmessage = (e) => onMessage(e.data);
    worker.onerror = (e) => {
      // A worker script that cannot load (offline during the first visit, before the service worker holds it)
      // is handled here as an unavailable store, so it must not also surface as an uncaught page error.
      (e as { preventDefault?: () => void } | null)?.preventDefault?.();
      breakDown();
    };
    let force: string | null = null;
    try {
      force = deps.readForce();
    } catch {
      force = null;
    }
    worker.postMessage({
      type: 'init',
      force: force === 'indexeddb' || force === 'memory' ? force : null,
      hidden: deps.isHidden(),
    });
    deps.onHiddenChange((hidden) => worker?.postMessage({ type: 'hidden', hidden }));
  }

  function whenReady(): Promise<void> {
    if (fatal) return Promise.reject(new StoreError('unavailable', 'the store is unavailable'));
    if (everReady || status.state === 'error') return Promise.resolve();
    return new Promise((resolve, reject) => waiting.push({ resolve, reject }));
  }

  async function call<M extends Method>(method: M, args: Args<M>): Promise<Result<M>> {
    start();
    await whenReady();
    if (fatal || !worker) throw new StoreError('unavailable', 'the store is unavailable');
    const target = worker;
    return new Promise<Result<M>>((resolve, reject) => {
      const reqId = nextReqId++;
      inflight.set(reqId, { resolve: resolve as (v: unknown) => void, reject });
      target.postMessage({ type: 'call', reqId, method, args });
    });
  }

  return {
    start,
    async append<T extends AppendableType>(event: NewEvent<T>): Promise<StoredEvent<T>> {
      const at = Date.now();
      const pending = { id: newEventId(at), type: event.type, payload: event.payload, at, day: localDay(at) };
      return (await call('append', [pending])) as StoredEvent<T>;
    },
    subscribe(listener) {
      changeListeners.add(listener);
      return () => void changeListeners.delete(listener);
    },
    getStatus: () => status,
    onStatus(listener) {
      statusListeners.add(listener);
      return () => void statusListeners.delete(listener);
    },
    setSignedIn: (signedIn, accountId) => call('setSignedIn', accountId === undefined ? [signedIn] : [signedIn, accountId]),
    deviceId: () => call('deviceId', []),
    listUnsynced: (limit = LIST_UNSYNCED_DEFAULT) => call('listUnsynced', [limit]),
    countUnsynced: () => call('countUnsynced', []),
    markSynced: (ids) => call('markSynced', [ids]),
    mergeEvents: (events) => call('mergeEvents', [events]),
    getMeta: (key) => call('getMeta', [key]),
    setMeta: (key, value) => call('setMeta', [key, value]),
    exportAll: () => call('exportAll', []),
    importMerge: (file) => call('importMerge', [file]),
    reset() {
      const at = Date.now();
      return call('reset', [{ resetId: newEventId(at), at, day: localDay(at), clearToken: crypto.randomUUID() }]);
    },
    clearDevice: () => call('clearDevice', [crypto.randomUUID()]),
    query: async (name) => (await call('query', [name])) as never,
    viewTimings: async () => (await call('viewTimings', [])) as Record<ViewName, number | null>,
  };
}

let defaultClient: StoreClient | null = null;

/** The page's one client. In Node (prerender and unit tests) it has no worker, so every call rejects with `unavailable`. */
export function getDefaultClient(): StoreClient {
  defaultClient ??= createClient({
    spawn() {
      if (typeof window === 'undefined' || typeof Worker === 'undefined') return null;
      return new Worker(new URL('./worker/store.worker.ts', import.meta.url), {
        type: 'module',
        name: 'swk-store',
      }) as unknown as WorkerLike;
    },
    readForce: () => localStorage.getItem(FORCE_KEY),
    isHidden: () => document.hidden,
    onHiddenChange(listener) {
      document.addEventListener('visibilitychange', () => listener(document.hidden));
    },
  });
  return defaultClient;
}
