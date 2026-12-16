import { withSerwist } from '@serwist/turbopack';
import type { NextConfig } from 'next';

// The gallery exists only in dev and in a build with SWK_GALLERY=1. Production builds leave out
// app/(learn)/gallery/page.gallery.tsx (no page extension matches it) and use the normal .next folder.
const gallery = process.env.SWK_GALLERY === '1' || process.env.NODE_ENV === 'development';

const nextConfig: NextConfig = {
  pageExtensions: ['tsx', 'ts', ...(gallery ? ['gallery.tsx'] : [])],
  // SWK_DIST_DIR lets the update test build two versions side by side without touching .next.
  distDir: process.env.SWK_DIST_DIR ?? (gallery ? '.next-gallery' : '.next'),
  // The gallery build never registers the service worker.
  env: { NEXT_PUBLIC_SWK_GALLERY: gallery ? '1' : '0' },
};

export default withSerwist(nextConfig);
