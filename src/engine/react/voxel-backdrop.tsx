'use client';

import { useLayoutEffect } from 'react';
import type { ReactElement } from 'react';
import { sky, skyline } from '../backdrop/sky.ts';
import { ensureDefs } from '../dom/defs.ts';
import type { ThemeName } from '../core/types.ts';
import { useMounted } from './use-mounted.ts';

/** The night sky and skyline. Nothing in light mode, on the server, or during hydration. The caller styles `.sky` and `.skyline`. */
export function VoxelBackdrop(props: { theme: ThemeName; seed: number; moon?: boolean; className?: string }): ReactElement | null {
  const { theme, seed, moon, className } = props;
  const show = useMounted() && theme === 'dark';
  useLayoutEffect(() => {
    if (show) ensureDefs();
  }, [show]);
  if (!show) return null;
  return <div className={className} aria-hidden="true" dangerouslySetInnerHTML={{ __html: sky(seed, moon ?? false) + skyline(seed) }} />;
}
