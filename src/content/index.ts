// The one place the app reads content from: `import { content } from '@/content'`.
import { createContentApi } from './api.ts';
import catalog from './generated/catalog.ts';
import { loaders } from './generated/loaders.ts';

export const content = createContentApi(catalog, loaders);

export { ContentNotFoundError } from './api.ts';
export { checkOrder } from './puzzle-rules.ts';
export { parseInline, parseMarkdown } from './markdown.ts';
export type { MdBlock, MdInline } from './markdown.ts';
export { defineFigures } from './figures.ts';
export type { FigureComponentProps, FigureDef, LessonFigures } from './figures.ts';
export * from './schema/index.ts';
export type * from './types.ts';
