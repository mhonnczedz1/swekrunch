import { dot, edge, line, points, project, quad } from './project.ts';
import type { RobotColors, Tracker } from './types.ts';

/** Swek, drawn at world position `at` (ported verbatim from the reference, attribute order included). */
export function robot(at: { x: number; y: number; z: number }, u: number, c: RobotColors, track: Tracker): string {
  const { x, y, z } = at;
  const p = (a: number, b: number, cc: number) => project(a, b, cc, u);
  const x0 = x + 0.15, x1 = x + 0.85, y0 = y + 0.15, y1 = y + 0.85, z0 = z, z1 = z + 0.78;
  const top = [p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1)];
  const left = [p(x0, y1, z0), p(x1, y1, z0), p(x1, y1, z1), p(x0, y1, z1)];
  const right = [p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1), p(x1, y0, z1)];
  const Lf = (s: number, t: number) => p(x0 + (x1 - x0) * s, y1, z0 + (z1 - z0) * t);
  const Rf = (s: number, t: number) => p(x1, y0 + (y1 - y0) * s, z0 + (z1 - z0) * t);
  const ab = p(x + 0.5, y + 0.5, z1), at2 = p(x + 0.5, y + 0.5, z1 + 0.42);
  track(top); track(left); track(right); track([at2]);
  let s = `<g stroke="${c.stroke}" stroke-width="1.2" stroke-linejoin="round">
    <polygon points="${points(left)}" fill="${c.left}"/><polygon points="${points(right)}" fill="${c.right}"/><polygon points="${points(top)}" fill="${c.top}"/>
    <polygon points="${quad(Lf, 0.1, 0.42, 0.9, 0.88)}" fill="${c.visor}"/></g>
    <g ${c.glow ? 'filter="url(#glowAmber)"' : ''}><polygon points="${quad(Lf, 0.24, 0.56, 0.4, 0.76)}" fill="${c.eye}"/><polygon points="${quad(Lf, 0.6, 0.56, 0.76, 0.76)}" fill="${c.eye}"/></g>
    <polygon points="${quad(Lf, 0.38, 0.2, 0.62, 0.27)}" fill="${c.stroke}" opacity=".6"/>`;
  for (const t of [0.22, 0.42, 0.62]) s += edge(Rf, 0.12, t, 0.88, t, `stroke="${c.ridge}" stroke-width="1.4"`);
  s += line(ab, at2, `stroke="${c.stroke}" stroke-width="1.4"`) +
    dot(at2, u * 0.08, `fill="${c.ant}" stroke="${c.stroke}" stroke-width="1" ${c.glow ? 'filter="url(#glowAmber)"' : ''}`);
  return s;
}
