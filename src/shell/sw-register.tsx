'use client';
import { useEffect, useSyncExternalStore } from 'react';

type SwState = { ready: boolean; updateWaiting: boolean };

const SW_URL = '/serwist/sw.js';
let state: SwState = { ready: false, updateWaiting: false };
let registration: ServiceWorkerRegistration | null = null;
let started = false;
const listeners = new Set<() => void>();

function set(next: Partial<SwState>): void {
  state = { ...state, ...next };
  for (const l of listeners) l();
}

function watch(reg: ServiceWorkerRegistration): void {
  // A worker already waiting means a new build was installed behind the running one.
  if (reg.waiting && navigator.serviceWorker.controller) set({ updateWaiting: true });
  reg.addEventListener('updatefound', () => {
    const next = reg.installing;
    next?.addEventListener('statechange', () => {
      if (next.state === 'installed' && navigator.serviceWorker.controller) set({ updateWaiting: true });
    });
  });
}

function start(): void {
  if (started || typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
  started = true;
  navigator.serviceWorker.addEventListener('message', (e) => {
    if (e.data?.type === 'PRECACHE_DONE') set({ ready: true });
  });
  navigator.serviceWorker.register(SW_URL, { scope: '/' }).then(
    (reg) => {
      registration = reg;
      watch(reg);
    },
    () => {
      // Registration can fail offline or in a private window. The app works without a worker.
    },
  );
}

/** Registers the worker in production builds only (the gallery build never registers one). */
export function SwRegister() {
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && process.env.NEXT_PUBLIC_SWK_GALLERY !== '1') start();
  }, []);
  return null;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** `ready` is true once the whole app is precached. `updateWaiting` is true when a newer build is installed and waiting. */
export function useServiceWorker(): SwState & { applyUpdate(): void } {
  const snapshot = useSyncExternalStore(subscribe, () => state, () => state);
  return {
    ...snapshot,
    applyUpdate() {
      const waiting = registration?.waiting;
      if (!waiting) return;
      navigator.serviceWorker.addEventListener('controllerchange', () => window.location.reload(), { once: true });
      waiting.postMessage({ type: 'SKIP_WAITING' });
    },
  };
}
