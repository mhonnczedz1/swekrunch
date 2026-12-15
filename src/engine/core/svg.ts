import { escapeXml } from './render.ts';
import type { RenderResult } from './types.ts';

export const DEFS_ID = 'swk-voxel-defs';

/** The hidden defs `<svg>` (patterns, glow filter, gradients) that scene markup refers to by `url(#id)`. Mount it once per page. */
export const DEFS_SVG = `<svg id="${DEFS_ID}" width="0" height="0" style="position:absolute" aria-hidden="true">
  <defs>
    <pattern id="hA_L" patternUnits="userSpaceOnUse" width="5" height="5" patternTransform="rotate(45)">
      <rect width="5" height="5" fill="#f6f2e7"/><line x1="0" y1="0" x2="0" y2="5" stroke="#1b2a8f" stroke-width=".8" opacity=".22"/>
    </pattern>
    <pattern id="hA_R" patternUnits="userSpaceOnUse" width="4" height="4" patternTransform="rotate(-45)">
      <rect width="4" height="4" fill="#ece5d3"/><line x1="0" y1="0" x2="0" y2="4" stroke="#1b2a8f" stroke-width=".8" opacity=".28"/>
    </pattern>
    <pattern id="hA_R2" patternUnits="userSpaceOnUse" width="3" height="3" patternTransform="rotate(-45)">
      <rect width="3" height="3" fill="#ece5d3"/><line x1="0" y1="0" x2="0" y2="3" stroke="#1b2a8f" stroke-width=".8" opacity=".55"/>
    </pattern>
    <filter id="glowAmber" x="-200%" y="-200%" width="500%" height="500%">
      <feGaussianBlur stdDeviation="2.2" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
    </filter>
    <radialGradient id="lampGlow"><stop offset="0" stop-color="#ffcf73" stop-opacity=".55"/><stop offset=".45" stop-color="#f2a23e" stop-opacity=".16"/><stop offset="1" stop-color="#f2a23e" stop-opacity="0"/></radialGradient>
    <radialGradient id="groundGlow"><stop offset="0" stop-color="#e0893e" stop-opacity=".28"/><stop offset="1" stop-color="#e0893e" stop-opacity="0"/></radialGradient>
    <linearGradient id="cone" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffd27a" stop-opacity=".30"/><stop offset="1" stop-color="#ffd27a" stop-opacity="0"/></linearGradient>
    <radialGradient id="moonLight"><stop offset=".35" stop-color="#f6dcae" stop-opacity=".22"/><stop offset="1" stop-color="#f6dcae" stop-opacity="0"/></radialGradient>
    <radialGradient id="horizon"><stop offset="0" stop-color="#6a361d" stop-opacity=".95"/><stop offset=".55" stop-color="#3a2019" stop-opacity=".6"/><stop offset="1" stop-color="#3a2019" stop-opacity="0"/></radialGradient>
  </defs>
</svg>`;

// The inner defs, without the hidden wrapper, for embedding in a standalone document.
const DEFS_INNER = DEFS_SVG.slice(DEFS_SVG.indexOf('<defs>'), DEFS_SVG.lastIndexOf('</svg>'));

/**
 * A standalone `<svg>` document for a rendered scene, for build-time use such as the app icon.
 * `withDefs` (default false) embeds the shared patterns, filter, and gradients so the file renders on its own.
 */
export function toSvgString(result: RenderResult, opts: { attrs?: Record<string, string>; withDefs?: boolean } = {}): string {
  const extra = Object.entries(opts.attrs ?? {}).map(([k, v]) => ` ${k}="${escapeXml(v)}"`).join('');
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${result.viewBoxAttr}"${extra}>${opts.withDefs ? DEFS_INNER : ''}${result.markup}</svg>`;
}
