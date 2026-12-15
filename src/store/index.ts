import { getDefaultClient } from './client';
import type { AppendableType, NewEvent, StoredEvent, WireEvent } from './events';
import type { StoreChange, StoreStatus } from './rpc';
import type { ViewName, ViewResult } from './views';

export { useStoreStatus, useView } from './hooks';
export type { StoreStatus, StoreChange } from './rpc';
export { exportFileName } from './transfer';
export { StoreError, ImportError } from './errors';
export type { StoreErrorCode, ImportErrorReason } from './errors';
export * from './events';
export type { ViewName, ViewResult } from './views';

/** Starts the worker. `<StoreBoot />` calls it on mount; any call below starts it too. */
export function startStore(): void {
  getDefaultClient().start();
}
export function append<T extends AppendableType>(event: NewEvent<T>): Promise<StoredEvent<T>> {
  return getDefaultClient().append(event);
}
export function subscribe(listener: (change: StoreChange) => void): () => void {
  return getDefaultClient().subscribe(listener);
}
export function getStatus(): StoreStatus {
  return getDefaultClient().getStatus();
}
export function onStatus(listener: (status: StoreStatus) => void): () => void {
  return getDefaultClient().onStatus(listener);
}
export function setSignedIn(signedIn: boolean, accountId?: string): Promise<void> {
  return getDefaultClient().setSignedIn(signedIn, accountId);
}
export function deviceId(): Promise<string> {
  return getDefaultClient().deviceId();
}
export function listUnsynced(limit?: number): Promise<WireEvent[]> {
  return getDefaultClient().listUnsynced(limit);
}
export function countUnsynced(): Promise<number> {
  return getDefaultClient().countUnsynced();
}
export function markSynced(ids: readonly string[]): Promise<void> {
  return getDefaultClient().markSynced(ids);
}
export function mergeEvents(events: readonly unknown[]): Promise<{ added: number; rejected: number }> {
  return getDefaultClient().mergeEvents(events);
}
export function getMeta(key: `ext.${string}`): Promise<string | null> {
  return getDefaultClient().getMeta(key);
}
export function setMeta(key: `ext.${string}`, value: string): Promise<void> {
  return getDefaultClient().setMeta(key, value);
}
/** One view's current result. Computed lazily in the worker and cached until the log changes. */
export function query<K extends ViewName>(name: K): Promise<ViewResult<K>> {
  return getDefaultClient().query(name);
}
/** Every registered view: ms of its last compute, null before the first. */
export function viewTimings(): Promise<Record<ViewName, number | null>> {
  return getDefaultClient().viewTimings();
}
/** Every stored row, reset events included, as a JSON file. */
export async function exportAll(): Promise<Blob> {
  return new Blob([await getDefaultClient().exportAll()], { type: 'application/json' });
}
export function importMerge(file: Blob): Promise<{ added: number }> {
  return getDefaultClient().importMerge(file);
}
/** Signed in: resets the account (the reset event syncs). Signed out: clears this device. */
export function reset(): Promise<void> {
  return getDefaultClient().reset();
}
export function clearDevice(): Promise<void> {
  return getDefaultClient().clearDevice();
}
