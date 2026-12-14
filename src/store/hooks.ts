'use client';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { STARTING_STATUS, getDefaultClient } from './client';
import type { StoreStatus } from './rpc';
import type { ViewName, ViewResult } from './views';

const getServerStatus = (): StoreStatus => STARTING_STATUS;

/** The store's status; the starting status during prerender. */
export function useStoreStatus(): StoreStatus {
  return useSyncExternalStore(
    (listener) => getDefaultClient().onStatus(listener),
    () => getDefaultClient().getStatus(),
    getServerStatus,
  );
}

/** A view's result: undefined until the first answer, then refreshed on every change. */
export function useView<K extends ViewName>(name: K): ViewResult<K> | undefined {
  const [state, setState] = useState<{ name: K; value: ViewResult<K> } | null>(null);
  useEffect(() => {
    const client = getDefaultClient();
    let alive = true;
    let latest = 0;
    const refresh = () => {
      const mine = ++latest;
      client.query(name).then(
        (value) => {
          if (alive && mine === latest) setState({ name, value });
        },
        () => undefined, // a failing view (view-failed) is not in the store status; useView keeps its last value, or undefined
      );
    };
    refresh();
    const unsubscribe = client.subscribe(refresh);
    return () => {
      alive = false;
      unsubscribe();
    };
  }, [name]);
  return state && state.name === name ? state.value : undefined;
}
