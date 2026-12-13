'use client';
import { useEffect } from 'react';
import * as store from './index';

declare global {
  interface Window {
    __swkStore?: typeof import('./index');
  }
}

/** Starts the store on mount and exposes it to the e2e specs. Renders nothing. */
export function StoreBoot() {
  useEffect(() => {
    window.__swkStore = store;
    store.startStore();
  }, []);
  return null;
}
