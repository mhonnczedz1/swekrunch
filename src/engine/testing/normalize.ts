export const normalizeSvg = (s: string): string =>
  s.replace(/\s+/g, ' ').replace(/>\s+</g, '><').replace(/\s+(\/?>)/g, '$1').trim();
