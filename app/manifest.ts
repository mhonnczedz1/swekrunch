import type { MetadataRoute } from 'next';
import { THEME_COLOR_LIGHT } from '@/shell/theme';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'SWEKrunch',
    short_name: 'SWEKrunch',
    description: 'Interview prep for software engineers, one small step at a time.',
    start_url: '/',
    display: 'standalone',
    background_color: THEME_COLOR_LIGHT,
    theme_color: THEME_COLOR_LIGHT,
    icons: [
      { src: '/icons/icon-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icons/icon-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icons/icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
  };
}
