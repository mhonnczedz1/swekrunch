// The figure registry types. Client-safe: zod and React types only.
import type { ComponentType } from 'react';
import type { z } from 'zod';

/**
 * What a figure component receives: its own props plus `alt` (the ref's `alt`, else its caption) and
 * `caption`. The component renders the design-system `<Figure alt caption number>` itself.
 */
export type FigureComponentProps<P> = P & { alt: string; caption: string; number?: number };

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- each figure has its own props type
export type FigureDef<P = any> = {
  props: z.ZodType<P>;
  Component: ComponentType<FigureComponentProps<P>>;
};

/** What a lesson's `figures.tsx` exports as default: figure name to definition. */
export type LessonFigures = Record<string, FigureDef>;

/** Identity. It only gives each figure's props and component the same type. */
export function defineFigures<T extends LessonFigures>(figures: T): T {
  return figures;
}
