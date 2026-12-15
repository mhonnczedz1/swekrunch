import type { FaceMap, FaceMaps, Point, Rng } from './types.ts';

const DX = 0.866;
const DY = 0.5;

export const project = (x: number, y: number, z: number, u: number): Point => [
  (x - y) * DX * u,
  (x + y) * DY * u - z * u,
];

export const fmt = (n: number): string => n.toFixed(1);

export const points = (ps: readonly Point[]): string => ps.map((p) => fmt(p[0]) + ',' + fmt(p[1])).join(' ');

export function faceMaps(x: number, y: number, z: number, u: number): FaceMaps {
  return {
    top: (s, t) => project(x + s, y + t, z + 1, u),
    // s: left edge to front edge, t: bottom to top
    left: (s, t) => project(x + s, y + 1, z + t, u),
    // s: front edge to right edge, t: bottom to top
    right: (s, t) => project(x + 1, y + 1 - s, z + t, u),
  };
}

export const quad = (m: FaceMap, s0: number, t0: number, s1: number, t1: number): string =>
  points([m(s0, t0), m(s1, t0), m(s1, t1), m(s0, t1)]);

export const line = (a: Point, b: Point, attrs = ''): string =>
  `<line x1="${fmt(a[0])}" y1="${fmt(a[1])}" x2="${fmt(b[0])}" y2="${fmt(b[1])}" ${attrs}/>`;

export const edge = (m: FaceMap, s0: number, t0: number, s1: number, t1: number, attrs = ''): string =>
  line(m(s0, t0), m(s1, t1), attrs);

export const dot = (a: Point, r: number, attrs = ''): string =>
  `<circle cx="${fmt(a[0])}" cy="${fmt(a[1])}" r="${fmt(r)}" ${attrs}/>`;

export function wave(m: FaceMap, t: number, r: Rng, attrs: string): string {
  const p: Point[] = [];
  for (let k = 0; k <= 5; k++) p.push(m(k / 5, t + (r() - 0.5) * 0.08));
  return `<polyline points="${points(p)}" fill="none" ${attrs}/>`;
}
