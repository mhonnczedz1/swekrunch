'use client';

import type { ReactElement } from 'react';
import type { FigureRef } from './schema/index.ts';
import type { LessonFigures } from './figures.ts';

/**
 * Draws one figure from a lesson's registry. It renders only the component: the design-system `Figure`
 * inside it already renders the `<figure>` and `<figcaption>`. An unknown name renders nothing (the
 * content build reports it).
 */
export function FigureView({
  figures,
  figure,
  frameProps,
  number,
}: {
  figures: LessonFigures;
  figure: FigureRef;
  /** Per-frame props of a `see` step; they win over `figure.props`. */
  frameProps?: Record<string, unknown>;
  /** The figure's number, passed to the component. */
  number?: number;
}): ReactElement | null {
  const def = Object.hasOwn(figures, figure.name) ? figures[figure.name] : undefined;
  if (!def) return null;
  const { Component } = def;
  // Parse with the figure's own schema, as the content build does, so defaults match. The content
  // build has already validated the props, so a failure here draws nothing.
  const parsed = def.props.safeParse({ ...figure.props, ...frameProps });
  if (!parsed.success) return null;
  return (
    <Component
      {...(parsed.data as object)}
      alt={figure.alt ?? figure.caption}
      caption={figure.caption}
      number={number}
    />
  );
}
