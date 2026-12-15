import type { DimensionLabels, Theme, ThemeName, Tag, Tracker } from '../core/types.ts';

/** The reference `render`'s `o` argument. */
export interface ReferenceOptions {
  pad?: number;
  tags?: Tag[];
  under?: (u: number) => string;
  over?: (u: number, track: Tracker) => string;
}

export type ReferenceDiffId =
  | 'escaped-text'
  | 'data-id'
  | 'depth-sort'
  | 'bounds'
  | 'defs-id'
  | 'style-fallbacks'
  | 'dimension-labels';

/** Every intended difference from the reference. The guard test proves no parity case exercises an output difference. */
export const REFERENCE_DIFFS: readonly { id: ReferenceDiffId; reason: string }[] = [
  { id: 'escaped-text', reason: 'Tag text, dimension labels, and item IDs are XML-escaped; the reference writes them raw.' },
  { id: 'data-id', reason: 'An item with an id gets a data-id attribute, which rise-in uses; the reference has none.' },
  { id: 'depth-sort', reason: 'Items sort by depthKey (stable); the reference two-part comparator can leave fractional scenes out of order.' },
  { id: 'bounds', reason: 'Scene bounds replace the over callbacks that only grew the viewBox; the output is the same.' },
  { id: 'defs-id', reason: 'The defs svg carries an id so it can be inserted once; the reference inserts it anonymously.' },
  { id: 'style-fallbacks', reason: 'Every theme defines every style key (light rust, bush, lamp and dark ghost fall back); the reference lacks them.' },
  { id: 'dimension-labels', reason: 'The light over layer takes its dimension labels as input; the reference hard-codes its text.' },
];

type RefTheme = Partial<Pick<Theme, 'styles' | 'special' | 'robot' | 'tag' | 'decor' | 'under'>> & {
  lamp?: Theme['special']['lamp'];
  over?: (u: number, track: Tracker, full?: boolean) => string;
};

/**
 * Adds `name`, moves `lamp` into `special` (or `() => ''`), and maps `over(u, track, dimensions)` to the
 * reference's `over(u, track, !!dimensions)`. Typed `Theme` but holds only the keys the reference has, so code
 * that needs the reference's own key list reads `Object.keys(ref.styles)`.
 */
export function adaptReferenceTheme(ref: object, name: ThemeName): Theme {
  const { lamp, over, ...rest } = ref as RefTheme;
  return {
    ...rest,
    name,
    special: { ...rest.special, lamp: lamp ?? (() => '') },
    over: (u: number, track: Tracker, dimensions?: DimensionLabels): string => (over ? over(u, track, !!dimensions) : ''),
  } as unknown as Theme;
}
