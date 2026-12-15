import { useSyncExternalStore } from 'react';

const subscribeNever = (): (() => void) => () => {};

/** False on the server and during hydration, true afterwards. */
export function useMounted(): boolean {
  return useSyncExternalStore(subscribeNever, () => true, () => false);
}
