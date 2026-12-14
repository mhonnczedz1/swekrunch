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
