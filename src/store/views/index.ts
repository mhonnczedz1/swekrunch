import { prefsView, summaryView } from './basics';
import { lessonsView } from './lessons';

/** The extension point: a feature adds its view by appending it here. */
export const VIEWS = [summaryView, prefsView, lessonsView] as const;
export type ViewName = (typeof VIEWS)[number]['name'];
export type ViewResult<K extends ViewName> = ReturnType<Extract<(typeof VIEWS)[number], { name: K }>['compute']>;
