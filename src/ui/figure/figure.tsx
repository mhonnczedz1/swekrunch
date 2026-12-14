'use client';

import { createContext, useId, type ReactNode } from 'react';
import styles from './figure.module.css';

export type FigMarkers = { ink: string; accent: string };

/** Marker ids of the enclosing Figure, so Arrow can point at them. */
export const FigureMarkers = createContext<FigMarkers>({ ink: 'fig-ah', accent: 'fig-ah-accent' });

export function Figure({
  width = 360,
  height,
  alt,
  caption,
  number,
  mini = false,
  children,
}: {
  width?: number;
  height: number;
  alt: string;
  caption: string;
  number?: number;
  mini?: boolean;
  children: ReactNode;
}) {
  const uid = useId().replace(/[^A-Za-z0-9_-]/g, '');
  const markers: FigMarkers = { ink: `fig-ah-${uid}`, accent: `fig-aha-${uid}` };
  const text = number === undefined ? caption : `Fig. ${number} · ${caption}`;
  return (
    <figure
      data-figure=""
      className={[styles.figure, mini && styles.mini].filter(Boolean).join(' ')}
      style={{ maxWidth: `${Math.round(width * 1.25)}px` }}
    >
      <svg className={styles.svg} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={alt}>
        <defs>
          <marker id={markers.ink} viewBox="0 0 10 10" refX={9} refY={5} markerWidth={7} markerHeight={7} orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" style={{ fill: 'var(--ink)' }} />
          </marker>
          <marker id={markers.accent} viewBox="0 0 10 10" refX={9} refY={5} markerWidth={7} markerHeight={7} orient="auto-start-reverse">
            <path d="M0,0 L10,5 L0,10 z" style={{ fill: 'var(--accent)' }} />
          </marker>
        </defs>
        <FigureMarkers.Provider value={markers}>{children}</FigureMarkers.Provider>
      </svg>
      <figcaption className={styles.caption}>{text}</figcaption>
    </figure>
  );
}
