// Texture helpers ported from the reference engine (docs/design/explorations/voxel-engine.js).
// Markup, attribute order, and rng call order match the reference exactly, since parity tests compare the output.
import { dot, edge, fmt, line, points, project, quad, wave } from '../core/project.ts';
import type { FaceMap, FaceMaps, Item, Point, Texture } from '../core/types.ts';

export const INK = '#1b2a8f';
export const HOLO = '#2f7de8';

export const hidden = (it: Item, u: number, op = 0.35): string => {
  const { x, y, z } = it;
  const p = (a: number, b: number, c: number) => project(a, b, c, u);
  const a = `stroke="${INK}" stroke-width=".8" stroke-dasharray="1.5 2.5" opacity="${op}"`;
  return line(p(x, y, z), p(x, y, z + 1), a) + line(p(x, y, z), p(x + 1, y, z), a) + line(p(x, y, z), p(x, y + 1, z), a);
};

export const centerMark = (m: FaceMap, op = 0.5): string =>
  edge(m, 0.4, 0.5, 0.6, 0.5, `stroke="${INK}" stroke-width=".8" opacity="${op}"`) +
  edge(m, 0.5, 0.4, 0.5, 0.6, `stroke="${INK}" stroke-width=".8" opacity="${op}"`);

export const builtTex = (light: string, seam: string) => (M: FaceMaps): string =>
  `<polygon points="${quad(M.top, 0.14, 0.14, 0.86, 0.86)}" fill="none" stroke="${light}" stroke-width=".8" opacity=".75"/>` +
  edge(M.top, 0, 1, 1, 1, `stroke="${light}" stroke-width="1.4"`) + edge(M.top, 1, 0, 1, 1, `stroke="${light}" stroke-width="1.4"`) +
  edge(M.left, 1, 0, 1, 1, `stroke="${light}" stroke-width="1" opacity=".6"`) +
  edge(M.left, 0.5, 0.08, 0.5, 0.92, `stroke="${seam}" stroke-width=".8" opacity=".55"`) +
  edge(M.right, 0.5, 0.08, 0.5, 0.92, `stroke="${seam}" stroke-width=".8" opacity=".55"`);

/** Hologram: see-through faces, back edges visible, scanlines, bright leading edge. */
export const holoTex: Texture = (M, _r, u, it) => {
  const { x, y, z } = it;
  const p = (a: number, b: number, c: number) => project(a, b, c, u);
  const back = `stroke="${HOLO}" stroke-width=".9" opacity=".5"`;
  let s = line(p(x, y, z), p(x, y, z + 1), back) + line(p(x, y, z), p(x + 1, y, z), back) + line(p(x, y, z), p(x, y + 1, z), back);
  for (const f of [M.left, M.right]) {
    for (let t = 0.12; t < 0.95; t += 0.11) s += edge(f, 0.04, t, 0.96, t, `stroke="#5fa4ff" stroke-width=".6" opacity=".45"`);
  }
  s += edge(M.left, 1, 0, 1, 1, `stroke="#a9d4ff" stroke-width="1.6"`) + edge(M.top, 0, 1, 1, 1, `stroke="#a9d4ff" stroke-width="1.2"`) +
    edge(M.top, 1, 0, 1, 1, `stroke="#a9d4ff" stroke-width="1.2"`);
  for (const [a, b] of [[0, 0], [1, 0], [0, 1]] as const) s += dot(M.top(a, b), 1.6, `fill="${HOLO}"`);
  return s + `<polygon points="${quad(M.top, 0.3, 0.3, 0.7, 0.7)}" fill="none" stroke="${HOLO}" stroke-width=".7" stroke-dasharray="2 2" opacity=".7"/>`;
};

export const stake = (A: Point, u: number): string =>
  line(A, [A[0], A[1] - u * 0.2], `stroke="#1b2a8f" stroke-width="1.2"`) +
  dot([A[0], A[1] - u * 0.2], u * 0.045, `fill="#ff6a1a" stroke="#7a2e05" stroke-width=".6"`);

export const lotTex: Texture = (M, _r, u) =>
  `<polygon points="${quad(M.top, 0.14, 0.14, 0.86, 0.86)}" fill="#1b2a8f" fill-opacity=".05" stroke="#1b2a8f" stroke-width="1" stroke-dasharray="4 3"/>` +
  edge(M.top, 0.14, 0.5, 0.86, 0.5, `stroke="#1b2a8f" stroke-width=".6" stroke-dasharray="1.5 3" opacity=".6"`) +
  edge(M.top, 0.5, 0.14, 0.5, 0.86, `stroke="#1b2a8f" stroke-width=".6" stroke-dasharray="1.5 3" opacity=".6"`) +
  ([[0.14, 0.14], [0.86, 0.14], [0.14, 0.86], [0.86, 0.86]] as const).map(([a, b2]) => stake(M.top(a, b2), u)).join('');

export const winA = (M: FaceMaps): string =>
  ([[M.left, 0.9], [M.right, 0.6]] as const).map(([f, op]) =>
    `<polygon points="${quad(f, 0.16, 0.3, 0.4, 0.72)}" fill="#e3e8ff" opacity="${op}" stroke="#0e1866" stroke-width=".6"/><polygon points="${quad(f, 0.6, 0.3, 0.84, 0.72)}" fill="#e3e8ff" opacity="${op}" stroke="#0e1866" stroke-width=".6"/>` +
    edge(f, 0, 0.12, 1, 0.12, `stroke="#0e1866" stroke-width=".6" opacity=".5"`)).join('');

export const scaffold = (M: FaceMaps): string =>
  [M.left, M.right].map((f) =>
    [0.08, 0.92].map((s) => edge(f, s, 0, s, 1.25, `stroke="#1b2a8f" stroke-width="1.1"`)).join('') +
    [0.35, 0.7, 1.05].map((t) => edge(f, 0.08, t, 0.92, t, `stroke="#1b2a8f" stroke-width=".9"`)).join('') +
    edge(f, 0.08, 0.35, 0.92, 0.7, `stroke="#1b2a8f" stroke-width=".6" opacity=".6"`)).join('');

export const blueprintTree = (M: FaceMaps, u: number): string => {
  const A = M.top(0.5, 0.5);
  const T: Point = [A[0], A[1] - u * 0.42];
  return line(A, T, `stroke="#1b2a8f" stroke-width="1.2"`) +
    dot([T[0], T[1] - u * 0.16], u * 0.24, `fill="#fffdf8" stroke="#1b2a8f" stroke-width="1.1"`) +
    dot([T[0], T[1] - u * 0.16], u * 0.12, `fill="none" stroke="#1b2a8f" stroke-width=".6" stroke-dasharray="2 2"`);
};

export const roadLine = (M: FaceMaps, it: Item, color: string, op: number): string =>
  it.dir === 'x' ? edge(M.top, 0.05, 0.5, 0.95, 0.5, `stroke="${color}" stroke-width="1.2" stroke-dasharray="5 4" opacity="${op}"`)
  : it.dir === 'y' ? edge(M.top, 0.5, 0.05, 0.5, 0.95, `stroke="${color}" stroke-width="1.2" stroke-dasharray="5 4" opacity="${op}"`) : '';

// ---- dark ----

export const SCRAP = ['#5e5244', '#6e3a2c', '#3f5a57', '#7a6a55', '#4e3528', '#38464c', '#80502f', '#5a5a4e'];
export const RUST = ['#7a3b24', '#8e4a28', '#5e2e1d', '#6e5040', '#9a5a30'];

export const scrapTex = (pal: readonly string[]): Texture => (M, r, u) => {
  let s = '';
  for (const [f, shade] of [[M.left, 0.08], [M.right, 0.3]] as const) {
    let t = 0;
    while (t < 0.999) {
      const t1 = Math.min(1, t + 0.14 + r() * 0.2);
      s += `<polygon points="${quad(f, 0, t, 1, t1)}" fill="${pal[Math.floor(r() * pal.length)]}" stroke="#120c09" stroke-width=".7"/>`;
      t = t1;
    }
    const s0 = 0.15 + r() * 0.55;
    s += `<polygon points="${quad(f, s0, 0.12, s0 + 0.09, 0.86)}" fill="#1e0f08" opacity=".35"/>`;
    const d0 = r() * 0.6, dt = r() * 0.5;
    s += `<polygon points="${quad(f, d0, dt, d0 + 0.25, dt + 0.18)}" fill="#000" opacity=".18"/>`;
    s += `<polygon points="${quad(f, 0, 0, 1, 1)}" fill="#000" opacity="${shade}"/>`;
    for (const [a, b] of [[0.08, 0.9], [0.92, 0.9], [0.08, 0.1], [0.92, 0.1]] as const) s += dot(f(a, b), u * 0.028, `fill="#a8967e" opacity=".7"`);
  }
  s += `<polygon points="${quad(M.top, 0.15 + r() * 0.3, 0.2 + r() * 0.3, 0.55 + r() * 0.3, 0.6 + r() * 0.3)}" fill="${pal[1]}" opacity=".55"/>`;
  s += edge(M.top, 0, 0.2 + r() * 0.6, 1, 0.2 + r() * 0.6, `stroke="#1c1510" stroke-width=".8" opacity=".8"`) +
    edge(M.top, 0.2 + r() * 0.6, 0, 0.2 + r() * 0.6, 1, `stroke="#1c1510" stroke-width=".8" opacity=".6"`);
  return s;
};

export const soilTex = (lip: string | null): Texture => (M, r, u) => {
  let s = '';
  for (const [f, shade] of [[M.left, 0.05], [M.right, 0.28]] as const) {
    s += wave(f, 0.42, r, `stroke="#1c140e" stroke-width=".8" opacity=".7"`);
    for (let k = 0; k < 3; k++) s += dot(f(0.1 + r() * 0.8, 0.1 + r() * 0.6), u * 0.025, `fill="#6a5240"`);
    if (lip) {
      s += `<polygon points="${quad(f, 0, 0.8, 1, 1)}" fill="${lip}"/>`;
      for (let k = 0; k < 5; k++) {
        const a = k / 5;
        s += `<polygon points="${points([f(a, 0.8), f(a + 0.1, 0.66 + r() * 0.06), f(a + 0.2, 0.8)])}" fill="${lip}"/>`;
      }
    }
    s += `<polygon points="${quad(f, 0, 0, 1, 1)}" fill="#000" opacity="${shade}"/>`;
  }
  return s;
};

export const grassTop: Texture = (M, r, u, it) => {
  let s = '';
  for (let k = 0; k < 6; k++) {
    const A = M.top(0.1 + r() * 0.8, 0.1 + r() * 0.8);
    s += `<path d="M${fmt(A[0] - 2.5)},${fmt(A[1])} L${fmt(A[0] - 1)},${fmt(A[1] - u * 0.11)} L${fmt(A[0])},${fmt(A[1])} L${fmt(A[0] + 1.6)},${fmt(A[1] - u * 0.09)} L${fmt(A[0] + 2.6)},${fmt(A[1])}" fill="none" stroke="#9ad66a" stroke-width=".9" opacity=".85"/>`;
  }
  if (it.sprout ?? r() > 0.4) {
    const A = M.top(0.5, 0.5), h = u * 0.48;
    const T: Point = [A[0], A[1] - h];
    s += line(A, T, `stroke="#7fc256" stroke-width="1.6"`);
    s += `<ellipse cx="${fmt(T[0] - u * 0.1)}" cy="${fmt(T[1] + u * 0.02)}" rx="${fmt(u * 0.12)}" ry="${fmt(u * 0.055)}" fill="#8fd05a" transform="rotate(-28 ${fmt(T[0] - u * 0.1)} ${fmt(T[1])})"/>`;
    s += `<ellipse cx="${fmt(T[0] + u * 0.1)}" cy="${fmt(T[1] - u * 0.02)}" rx="${fmt(u * 0.12)}" ry="${fmt(u * 0.055)}" fill="#a4e06c" transform="rotate(28 ${fmt(T[0] + u * 0.1)} ${fmt(T[1])})"/>`;
    if (r() > 0.55) s += dot([T[0], T[1] - u * 0.06], u * 0.06, `fill="${r() > 0.5 ? '#f2b23e' : '#e8708a'}"`);
  }
  return s;
};

/** Grass top without the sprout. */
export const grassNoSprout: Texture = (M, r, u, it) => grassTop(M, r, u, { ...it, sprout: false });

export const machineTex: Texture = (M, _r, u) => {
  let s = '';
  for (const [f, shade] of [[M.left, 0], [M.right, 0.25]] as const) {
    s += `<polygon points="${quad(f, 0, 0, 1, 0.2)}" fill="#1b1712"/>`;
    for (let k = 0; k < 6; k++) s += `<polygon points="${points([f(k / 6, 0), f(k / 6 + 1 / 12, 0), f(k / 6 + 1 / 12 + 0.06, 0.2), f(k / 6 + 0.06, 0.2)])}" fill="#f2b23e"/>`;
    s += edge(f, 0.5, 0.2, 0.5, 1, `stroke="#0c2826" stroke-width="1"`);
    for (const t of [0.5, 0.62, 0.74]) s += edge(f, 0.62, t, 0.88, t, `stroke="#0c2826" stroke-width="1"`);
    s += `<polygon points="${quad(f, 0.1, 0.3, 0.38, 0.9)}" fill="none" stroke="#7fd8cf" stroke-width=".7" opacity=".55"/>`;
    s += `<polygon points="${quad(f, 0, 0, 1, 1)}" fill="#000" opacity="${shade}"/>`;
  }
  s += dot(M.top(0.16, 0.16), u * 0.07, `fill="#ffd27a" filter="url(#glowAmber)"`);
  s += edge(M.top, 0, 1, 1, 1, `stroke="#8fe6dc" stroke-width="1.2" opacity=".8"`) + edge(M.top, 1, 0, 1, 1, `stroke="#8fe6dc" stroke-width="1.2" opacity=".8"`);
  return s;
};

export const metalTex = (litP: number, lip?: string, dark?: boolean): Texture => (M, r) => {
  let s = '';
  for (const [f, shade] of [[M.left, 0], [M.right, 0.28]] as const) {
    s += edge(f, 0, 0.12, 1, 0.12, `stroke="#22180f" stroke-width=".8"`);
    for (const [a, b] of [[0.16, 0.4], [0.6, 0.84]] as const) {
      const lit = !dark && r() < litP;
      s += `<polygon points="${quad(f, a, 0.3, b, 0.74)}" fill="${lit ? '#ffcf6e' : '#17110e'}" stroke="#1a120d" stroke-width=".7"/>`;
      if (lit) s += `<polygon points="${quad(f, a, 0.3, b, 0.42)}" fill="#fff0c2" opacity=".55"/>`;
    }
    if (r() > 0.55) {
      const s0 = 0.2 + r() * 0.6;
      s += `<polygon points="${quad(f, s0, 0.02, s0 + 0.05, 0.26)}" fill="#8e4a28" opacity=".55"/>`;
    }
    if (lip) {
      s += `<polygon points="${quad(f, 0, 0.88, 1, 1)}" fill="${lip}"/>`;
      for (let k = 0; k < 5; k++) {
        const a = k / 5;
        s += `<polygon points="${points([f(a, 0.88), f(a + 0.1, 0.78 + r() * 0.05), f(a + 0.2, 0.88)])}" fill="${lip}"/>`;
      }
    }
    s += `<polygon points="${quad(f, 0, 0, 1, 1)}" fill="#000" opacity="${shade}"/>`;
  }
  return s;
};

export const canopy = (M: FaceMaps, u: number): string => {
  const A = M.top(0.5, 0.5);
  return line(A, [A[0], A[1] - u * 0.55], `stroke="#5a3a22" stroke-width="${fmt(u * 0.07)}"`) +
    ([[-0.14, -0.62, 0.2, '#3f8a2c'], [0.15, -0.66, 0.19, '#4f9e36'], [0, -0.82, 0.22, '#6cbf45']] as const)
      .map(([dx, dy, rr, c]) => dot([A[0] + dx * u, A[1] + dy * u], rr * u, `fill="${c}" stroke="#1d3a12" stroke-width=".8"`)).join('') +
    dot([A[0] + u * 0.08, A[1] - u * 0.86], u * 0.045, `fill="#f2b23e"`);
};

