export { composite, contrastRatio } from './contrast';

/** Every color token defined in both theme blocks of theme.css. */
export const COLOR_TOKENS: readonly string[] = [
  '--bg',
  '--grid-major',
  '--grid-minor',
  '--bg-image',
  '--ink',
  '--muted',
  '--card',
  '--code-bg',
  '--soft',
  '--line',
  '--line-faint',
  '--line-control',
  '--accent',
  '--accent-ink',
  '--accent-text',
  '--focus',
  '--ok',
  '--ok-bg',
  '--bad',
  '--bad-bg',
  '--progress-fill',
  '--backdrop',
  '--bar-bg',
  '--panel-bg',
  '--fig-halo',
];

/** The three layout breakpoints in px. CSS media queries repeat these numbers; a test checks them. */
export const breakpoints = { stack: 560, dialog: 640, wide: 900 } as const;

/** Figure text sizes in SVG units. sm renders at 11px or more on a 360px phone with a 360-unit viewBox. */
export const FIG_TEXT = { sm: 12.5, md: 13.5, lg: 15 } as const;
