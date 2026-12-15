import { useEffect, useState, useSyncExternalStore } from 'react';
import type { RefObject } from 'react';
import type { LazyOptions } from './types.ts';

const subscribeNever = (): (() => void) => () => {};
const hasObserver = (): boolean => typeof IntersectionObserver !== 'undefined';

/**
 * True while the element is near the visible area (or the scroller's, with `opts.root`).
 * Always true when `enabled` is false or the browser has no IntersectionObserver.
 */
export function useNearViewport(ref: RefObject<Element | null>, opts: LazyOptions, enabled: boolean): boolean {
  const supported = useSyncExternalStore(subscribeNever, hasObserver, () => true);
  const [near, setNear] = useState(false);
  const { root, rootMargin = '100% 0px' } = opts;
  const observing = enabled && supported;

  useEffect(() => {
    const el = ref.current;
    if (!observing || !el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const last = entries[entries.length - 1];
        if (last) setNear(last.isIntersecting);
      },
      { root: root?.current ?? null, rootMargin },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref, observing, root, rootMargin]);

  return observing ? near : true;
}
