// Checked by `typecheck` only; Vitest does not pick this file up.
import { toSvgString } from '../core/svg.ts';
import type { RenderResult, Theme, ThemeName } from '../core/types.ts';
import { DARK, LIGHT, THEMES } from './index.ts';

declare const noLot: Omit<Theme['styles'], 'lot'>;
declare const noLamp: Omit<Theme['special'], 'lamp'>;
// @ts-expect-error a styles object without lot is not a Theme['styles']
export const missingLot: Theme['styles'] = noLot;
// @ts-expect-error a special object without lamp is not a Theme['special']
export const missingLamp: Theme['special'] = noLamp;

export const light: Theme = LIGHT;
export const dark: Theme = DARK;
export const registry: Record<ThemeName, Theme> = THEMES;

declare const result: RenderResult;
export const standalone: string = toSvgString(result, { attrs: { width: '64' }, withDefs: true });
// @ts-expect-error the withDefs option is a boolean
export const badOption: string = toSvgString(result, { withDefs: 'yes' });
