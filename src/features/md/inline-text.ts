import { parseInline } from '@/content/markdown';
import type { MdInline } from '@/content/markdown';

function flatten(nodes: readonly MdInline[]): string {
  return nodes
    .map((node) => {
      if ('v' in node) return node.v;
      return flatten(node.c);
    })
    .join('');
}

/** Flattens bold, italic, code, and link text. Returns `src` unchanged if it doesn't parse. */
export function inlineText(src: string): string {
  const { inline, errors } = parseInline(src);
  if (errors.length > 0) return src;
  return flatten(inline);
}
