/// <reference lib="webworker" />
import { Serwist } from 'serwist';
import type { PrecacheEntry, SerwistGlobalConfig } from 'serwist';

declare global {
  interface WorkerGlobalScope extends SerwistGlobalConfig {
    __SW_MANIFEST: (PrecacheEntry | string)[] | undefined;
  }
}
declare const self: ServiceWorkerGlobalScope;

const NETWORK_TIMEOUT_MS = 3000;

const serwist = new Serwist({
  precacheEntries: self.__SW_MANIFEST,
  skipWaiting: false,
  clientsClaim: true,
  navigationPreload: false,
  disableDevLogs: true,
});

/** The precached key for a page: no query string, no hash, no trailing slash. */
function pageKey(url: URL): string {
  const path = url.pathname.length > 1 ? url.pathname.replace(/\/+$/, '') : url.pathname;
  return path || '/';
}

async function networkWithTimeout(request: Request): Promise<Response> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), NETWORK_TIMEOUT_MS);
  try {
    return await fetch(request, { signal: controller.signal });
  } finally {
    clearTimeout(timer);
  }
}

// Navigations: network first with a 3 second timeout, then the precached page.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.mode !== 'navigate' || url.origin !== self.location.origin || url.pathname.startsWith('/api/')) return;
  event.respondWith(
    networkWithTimeout(request).then(
      (response) => (response.ok || response.status === 404 ? response : fallback(request, url, response)),
      () => fallback(request, url),
    ),
  );
});

async function fallback(request: Request, url: URL, original?: Response): Promise<Response> {
  const cached = (await serwist.matchPrecache(pageKey(url))) ?? (await serwist.matchPrecache(new Request(pageKey(url), request)));
  return cached ?? original ?? Response.error();
}

async function notifyClients(): Promise<void> {
  const clients = await self.clients.matchAll({ includeUncontrolled: true, type: 'window' });
  for (const client of clients) client.postMessage({ type: 'PRECACHE_DONE' });
}

self.addEventListener('install', (event) => {
  event.waitUntil(serwist.handleInstall(event).then(notifyClients));
});
self.addEventListener('activate', (event) => {
  event.waitUntil(serwist.handleActivate(event).then(notifyClients));
});
self.addEventListener('message', (event) => {
  if (event.data?.type === 'SKIP_WAITING') void self.skipWaiting();
});
