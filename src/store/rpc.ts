// Shared request and response types. Imports from worker modules are `import type` only, so the page bundle never pulls in SQLite.
import { ImportError, StoreError } from './errors';
import type { StoreErrorCode } from './errors';
import type { StoredEvent, WireEvent } from './events';
import type { BackendKind } from './worker/backend';
import type { PendingEvent } from './worker/core';
import type { ViewName } from './views';

export interface CallMap {
  append: { args: [event: PendingEvent]; result: StoredEvent };
  setSignedIn: { args: [signedIn: boolean, accountId?: string]; result: void };
  deviceId: { args: []; result: string };
  listUnsynced: { args: [limit: number]; result: WireEvent[] };
  countUnsynced: { args: []; result: number };
  markSynced: { args: [ids: readonly string[]]; result: void };
  mergeEvents: { args: [events: readonly unknown[]]; result: { added: number; rejected: number } };
  getMeta: { args: [key: `ext.${string}`]; result: string | null };
  setMeta: { args: [key: `ext.${string}`, value: string]; result: void };
  exportAll: { args: []; result: string }; // the export file as JSON text
  importMerge: { args: [file: Pick<Blob, 'size' | 'text'>]; result: { added: number } };
  reset: { args: [ids: { resetId: string; at: number; day: string; clearToken: string }]; result: void };
  clearDevice: { args: [token: string]; result: void };
  query: { args: [name: ViewName]; result: unknown };
  viewTimings: { args: []; result: Record<string, number | null> };
}
export type Method = keyof CallMap;
export type Args<M extends Method> = CallMap[M]['args'];
export type Result<M extends Method> = CallMap[M]['result'];

export interface StoreStatus {
  state: 'starting' | 'ready' | 'error';
  backend: BackendKind | null;
  usingFallback: boolean; // backend is not 'opfs' (false while starting)
  persistent: boolean;
  role: 'owner' | 'forwarder' | null;
  error: StoreErrorCode | null; // the last failure; 'quota' clears on the next successful write
}

export interface StoreChange {
  kind: 'append' | 'merge' | 'reset' | 'clear';
  types: readonly string[];
}

export interface WireError {
  code: StoreErrorCode;
  message: string;
  reason?: ImportError['reason'];
  invalidCount?: number;
}

export type PageToWorker =
  | { type: 'init'; force: BackendKind | null; hidden: boolean } // always the first message
  | { type: 'call'; reqId: number; method: Method; args: unknown[] }
  | { type: 'hidden'; hidden: boolean }; // on every visibilitychange

export type WorkerToPage =
  | { type: 'answer'; reqId: number; ok: true; value: unknown }
  | { type: 'answer'; reqId: number; ok: false; error: WireError }
  | { type: 'change'; change: StoreChange }
  | { type: 'status'; status: StoreStatus };

/** A StoreError keeps its fields; anything else is `unavailable`. */
export function toWireError(e: unknown): WireError {
  if (e instanceof ImportError) {
    return { code: e.code, message: e.message, reason: e.reason, invalidCount: e.invalidCount };
  }
  if (e instanceof StoreError) return { code: e.code, message: e.message };
  const message = e instanceof Error ? e.message : String(e);
  return { code: 'unavailable', message };
}

/** `import-invalid` becomes an ImportError. */
export function fromWireError(e: WireError): StoreError {
  if (e.code === 'import-invalid') {
    return new ImportError(e.reason ?? 'wrong-format', e.invalidCount ?? 0, e.message);
  }
  return new StoreError(e.code, e.message);
}
