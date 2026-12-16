import { createSerwistRoute } from '@serwist/turbopack';
import { precacheRoutes } from '@/shell/precache-routes';

// One revision per build, so every page is fetched again after a deploy. Static assets under
// _next/static carry their own content hash and need none.
const revision = process.env.NEXT_PUBLIC_BUILD_ID ?? String(Date.now());

// The default patterns leave out fonts and .wasm, and the store needs sqlite3.wasm offline.
const distDir = process.env.SWK_DIST_DIR ?? (process.env.SWK_GALLERY === '1' ? '.next-gallery' : '.next');

// Serves /serwist/sw.js (the worker, bundled from app/sw.ts with the precache manifest injected).
// The manifest holds everything under .next/static (fonts, the engine, the store worker chunk and
// sqlite3.wasm), public/, and the HTML of every generated route.
export const { dynamic, dynamicParams, revalidate, generateStaticParams, GET } = createSerwistRoute({
  swSrc: 'app/sw.ts',
  useNativeEsbuild: false,
  globPatterns: [`${distDir}/static/**/*.{js,css,json,woff2,wasm,png,svg,ico,webmanifest}`, 'public/**/*'],
  maximumFileSizeToCacheInBytes: 10 * 1024 * 1024,
  additionalPrecacheEntries: precacheRoutes().map((url) => ({ url, revision })),
});
