/** WCAG contrast helpers for the token tests. Colors are #rgb, #rrggbb, or #rrggbbaa hex strings. */

type Rgba = { r: number; g: number; b: number; a: number };

function parse(hex: string): Rgba {
  let h = hex.trim().replace(/^#/, '');
  if (h.length === 3 || h.length === 4) h = [...h].map((c) => c + c).join('');
  if (h.length !== 6 && h.length !== 8) throw new Error(`not a hex color: ${hex}`);
  const n = (i: number) => parseInt(h.slice(i, i + 2), 16);
  return { r: n(0), g: n(2), b: n(4), a: h.length === 8 ? n(6) / 255 : 1 };
}

function channel(v: number): number {
  const s = v / 255;
  return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
}

function luminance({ r, g, b }: Rgba): number {
  return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
}

/** Contrast ratio between two opaque colors (alpha is ignored; use `composite` first). */
export function contrastRatio(fg: string, bg: string): number {
  const a = luminance(parse(fg));
  const b = luminance(parse(bg));
  return (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
}

/** Lays a color with alpha over an opaque color and returns a 6-digit hex. */
export function composite(fg: string, bg: string): string {
  const f = parse(fg);
  const b = parse(bg);
  const mix = (x: number, y: number) =>
    Math.round(x * f.a + y * (1 - f.a))
      .toString(16)
      .padStart(2, '0');
  return `#${mix(f.r, b.r)}${mix(f.g, b.g)}${mix(f.b, b.b)}`;
}
