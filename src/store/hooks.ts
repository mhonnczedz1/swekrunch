'use client';
import { useSyncExternalStore } from 'react';
import { STARTING_STATUS, getDefaultClient } from './client';
import type { StoreStatus } from './rpc';

const getServerStatus = (): StoreStatus => STARTING_STATUS;

/** The store's status; the starting status during prerender. */
export function useStoreStatus(): StoreStatus {
  return useSyncExternalStore(
    (listener) => getDefaultClient().onStatus(listener),
    () => getDefaultClient().getStatus(),
    getServerStatus,
  );
}
