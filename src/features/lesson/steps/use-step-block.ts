import { useCallback, useRef } from 'react';

/** True while a step's dialog is open. The footer button ignores presses until it closes. */
export function useStepBlock(): { block(on: boolean): void; isBlocked(): boolean } {
  const blocked = useRef(false);
  const block = useCallback((on: boolean) => {
    blocked.current = on;
  }, []);
  const isBlocked = useCallback(() => blocked.current, []);
  return { block, isBlocked };
}
