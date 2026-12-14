// The worker entry: wires ownership, the backend, the core and the handlers to postMessage.
import type { Sqlite3Static } from '@sqlite.org/sqlite-wasm';
import type { StoreErrorCode } from '../errors';
import { listLessonParams } from '../../content/catalog';
import { toWireError } from '../rpc';
import type { PageToWorker, WorkerToPage } from '../rpc';
import { openBackend } from './backend';
import { StoreCore } from './core';
import { VIEWS } from '../views';
import { createHandlers } from './handlers';
import { createViewCache } from './view-cache';
import { startOwnership } from './tabs';
import type { OwnerHandle, Tabs } from './tabs';

const scope = self as unknown as {
  postMessage(msg: WorkerToPage): void;
  onmessage: ((e: MessageEvent<PageToWorker>) => void) | null;
};

let tabs: Tabs | null = null;
let sqlite3Promise: Promise<Sqlite3Static> | null = null;

/** Loaded on first use, so a tab that only forwards never downloads the wasm. */
function loadSqlite(): Promise<Sqlite3Static> {
  sqlite3Promise ??= import('@sqlite.org/sqlite-wasm').then((m) => m.default());
  return sqlite3Promise;
}

function start(force: PageToWorker & { type: 'init' }): Tabs {
  return startOwnership({
    id: crypto.randomUUID(),
    locks: typeof navigator !== 'undefined' ? navigator.locks : undefined,
    channel: new BroadcastChannel('swk-store'), // exactly one per worker
    hidden: force.hidden,
    async open(emit): Promise<OwnerHandle> {
      const sqlite3 = await loadSqlite();
      const backend = await openBackend(sqlite3, force.force ? { force: force.force } : {});
      try {
        const core = StoreCore.open(backend.db, { afterWrite: () => backend.afterWrite() });
        const cache = createViewCache({
          core,
          views: VIEWS,
          catalog: { lessons: listLessonParams() },
          now: () => Date.now(),
        });
        const handlers = createHandlers({ core, cache, emit, now: () => Date.now() });
        let lastError: StoreErrorCode | null = null; // 'quota' stays until a call succeeds
        return {
          async call(method, args) {
            try {
              const value = await (handlers[method] as (...a: unknown[]) => Promise<never>)(...args);
              lastError = null;
              return value;
            } catch (error) {
              if (toWireError(error).code === 'quota') lastError = 'quota';
              throw error;
            }
          },
          status: () => ({
            state: 'ready',
            backend: backend.kind,
            usingFallback: backend.kind !== 'opfs',
            persistent: backend.persistent,
            error: lastError,
          }),
          close: () => backend.close(),
        };
      } catch (error) {
        await backend.close().catch(() => undefined);
        throw error;
      }
    },
    onChange: (change) => scope.postMessage({ type: 'change', change }),
    onStatus: (status) => scope.postMessage({ type: 'status', status }),
  });
}

scope.onmessage = (e) => {
  const msg = e.data;
  switch (msg.type) {
    case 'init':
      tabs ??= start(msg);
      return;
    case 'hidden':
      void tabs?.setHidden(msg.hidden);
      return;
    case 'call': {
      const { reqId } = msg;
      if (!tabs) {
        scope.postMessage({ type: 'answer', reqId, ok: false, error: { code: 'unavailable', message: 'not initialised' } });
        return;
      }
      tabs.call(msg.method, msg.args as never).then(
        (value) => scope.postMessage({ type: 'answer', reqId, ok: true, value }),
        (error: unknown) => scope.postMessage({ type: 'answer', reqId, ok: false, error: toWireError(error) }),
      );
      return;
    }
  }
};
