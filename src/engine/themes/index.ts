import type { Theme, ThemeName } from '../core/types.ts';
import { DARK } from './dark.ts';
import { LIGHT } from './light.ts';

export { DARK, LIGHT };
export const THEMES: Record<ThemeName, Theme> = { light: LIGHT, dark: DARK };
