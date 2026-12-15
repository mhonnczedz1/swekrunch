// LIGHT theme: Blueprint to Build. Style values are the reference's final state after all its Object.assign calls.
import { escapeXml } from '../core/render.ts';
import { dot, fmt, line, points, project } from '../core/project.ts';
import type { DimensionLabels, FaceMaps, Special, Style, Theme } from '../core/types.ts';
import { blueprintTree, builtTex, centerMark, hidden, HOLO, holoTex, INK, lotTex, roadLine, scaffold, winA } from './textures.ts';

const base: Style = { top: '#f8f5ee', left: 'url(#hA_L)', right: 'url(#hA_R)', stroke: '#1b2a8f66', sw: 0.6, tex: (M) => centerMark(M.top, 0.2) };
const locked: Style = {
  top: 'rgba(140,196,255,.30)', left: 'rgba(96,164,255,.30)', right: 'rgba(62,132,240,.36)', stroke: HOLO, sw: 1.1, tex: holoTex,
};
const learned: Style = { top: '#3d52d6', left: '#2a3cb4', right: '#1b2a8f', stroke: '#0e1866', sw: 1, tex: builtTex('#a8b6ff', '#0e1866') };
const current: Style = { top: '#ff8a3d', left: '#ec6a22', right: '#c24e10', stroke: '#7a2e05', sw: 1.2, tex: builtTex('#ffd6b8', '#7a2e05') };
const ghost: Style = { top: 'none', left: 'none', right: 'none', stroke: INK, sw: 0.8, dash: '2 3', op: 0.55, tex: (_M, _r, u, it) => hidden(it, u, 0.6) };
const masteredTex = (M: FaceMaps): string =>
  builtTex('#a8b6ff', '#0e1866')(M) +
  `<polygon points="${points([M.top(0.5, 0.28), M.top(0.72, 0.5), M.top(0.5, 0.72), M.top(0.28, 0.5)])}" fill="#ff6a1a" stroke="#7a2e05" stroke-width=".8"/>`;
const mastered: Style = { ...learned, tex: masteredTex };
// "Due for review": washed-out ink, dashed outline, with city windows.
const fading: Style = { top: '#b4bdec', left: '#9aa6e2', right: '#8290d4', stroke: '#1b2a8f', sw: 1, dash: '3 2', tex: (M) => winA(M) };
const lot: Style = { top: '#fbf9f3', left: 'url(#hA_L)', right: 'url(#hA_R)', stroke: '#1b2a8f66', sw: 0.6, tex: lotTex };
const floor: Style = { ...learned, tex: (M) => winA(M) };
const roof: Style = { ...learned, tex: (M) => winA(M) + builtTex('#a8b6ff', '#0e1866')(M) };
const roofM: Style = {
  ...learned,
  tex: (M, _r, u) => {
    const A = M.top(0.8, 0.2);
    const tip: [number, number] = [A[0], A[1] - u * 0.5];
    return winA(M) + masteredTex(M) + line(A, tip, `stroke="#1b2a8f" stroke-width="1.4"`) + dot(tip, 2.4, `fill="#ff6a1a"`);
  },
};
const build: Style = { ...current, tex: (M) => builtTex('#ffd6b8', '#7a2e05')(M) + scaffold(M) };
const road: Style = {
  top: '#efe9dc', left: 'url(#hA_L)', right: 'url(#hA_R)', stroke: '#1b2a8f66', sw: 0.6, tex: (M, _r, _u, it) => roadLine(M, it, '#1b2a8f', 0.55),
};
const park: Style = { ...base, tex: (M, _r, u) => blueprintTree(M, u) };
const cliff: Style = { top: '#f8f5ee', left: 'url(#hA_L)', right: 'url(#hA_R)', stroke: 'none', sw: 0 };

const none: Special = () => '';
const flag: Special = (it, u, track) => {
  const b = project(it.x + 0.5, it.y + 0.5, it.z, u);
  const t = project(it.x + 0.5, it.y + 0.5, it.z + 1.3, u);
  track([b, t, [t[0] + u * 0.6, t[1]]]);
  return line(b, t, `stroke="${INK}" stroke-width="${fmt(u * 0.06)}"`) +
    `<polygon points="${points([t, [t[0] + u * 0.55, t[1] + u * 0.16], [t[0], t[1] + u * 0.34]])}" fill="#ff6a1a" stroke="${INK}" stroke-width="1"/>`;
};

export const LIGHT = {
  name: 'light',
  styles: {
    base,
    locked,
    rust: locked, // fallback (Rulings, 2): the reference has no light rust
    bush: park, // fallback (Rulings, 2): the reference has no light bush
    learned,
    current,
    ghost,
    mastered,
    fading,
    lot,
    floor,
    roof,
    roofM,
    build,
    road,
    park,
    cliff,
  },
  special: {
    flag,
    slamp: none,
    lamp: none, // fallback (Rulings, 2): the reference has no light lamp
  },
  robot: { top: '#ffffff', left: '#f4f1e8', right: '#e3dcc6', stroke: INK, visor: INK, eye: '#ff8a3d', ridge: INK, ant: '#ff6a1a' },
  tag: {
    cw: 6.7,
    draw: (tx, ty, ly, w, t) => `${line([tx, ty], [tx, ly], `stroke="${INK}" stroke-dasharray="2 2"`)}<circle cx="${tx}" cy="${ty}" r="2.6" fill="#ff6a1a"/>
    <rect x="${tx}" y="${ly - 19}" width="${w}" height="21" fill="#fffdf8" stroke="${INK}" stroke-width="1.2"/><rect x="${tx}" y="${ly - 19}" width="4" height="21" fill="#ff6a1a"/>
    <text x="${tx + 11}" y="${ly - 4.5}" font-family="IBM Plex Mono" font-size="11" fill="${INK}">${t}</text>`,
  },
  decor(into, free) {
    for (const [x, y, z] of [[0, 5, 1], [0, 5, 2], [5, 0, 1], [5, 1, 1], [5, 0, 2], [4, 5, 1], [5, 5, 1]] as const) {
      if (free(x, y)) into.push({ x, y, z, t: 'ghost' });
    }
  },
  under(u) {
    let s = '';
    for (let i = -3; i <= 9; i++) {
      s += line(project(i, -4, 0, u), project(i, 10, 0, u), `stroke="${INK}" stroke-width=".6" opacity=".05"`);
      s += line(project(-4, i, 0, u), project(10, i, 0, u), `stroke="${INK}" stroke-width=".6" opacity=".05"`);
    }
    return s;
  },
  over(u, track, dimensions?: DimensionLabels) {
    if (!dimensions) return '';
    const a = `stroke="${INK}" stroke-width=".9"`;
    const p = (x: number, y: number) => project(x, y, 0, u);
    const A = p(0, 6.9), B = p(6, 6.9);
    const ang = (Math.atan2(B[1] - A[1], B[0] - A[0]) * 180) / Math.PI;
    const mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2] as const;
    let s = line(p(0, 6.15), p(0, 7.2), a) + line(p(6, 6.15), p(6, 7.2), a) + line(A, B, a);
    s += dot(A, 2, `fill="${INK}"`) + dot(B, 2, `fill="${INK}"`);
    s += `<text transform="translate(${fmt(mid[0])},${fmt(mid[1] + 14)}) rotate(${fmt(ang)})" text-anchor="middle" font-family="IBM Plex Mono" font-size="10.5" fill="${INK}">${escapeXml(dimensions.along)}</text>`;
    const R1 = project(6.9, 0, 0, u), R2 = project(6.9, 6, 0, u);
    const ang2 = (Math.atan2(R2[1] - R1[1], R2[0] - R1[0]) * 180) / Math.PI + 180;
    const mid2 = [(R1[0] + R2[0]) / 2, (R1[1] + R2[1]) / 2] as const;
    s += line(project(6.15, 0, 0, u), project(7.2, 0, 0, u), a) + line(project(6.15, 6, 0, u), project(7.2, 6, 0, u), a) + line(R1, R2, a) +
      dot(R1, 2, `fill="${INK}"`) + dot(R2, 2, `fill="${INK}"`);
    s += `<text transform="translate(${fmt(mid2[0] + 6)},${fmt(mid2[1] + 14)}) rotate(${fmt(ang2)})" text-anchor="middle" font-family="IBM Plex Mono" font-size="10.5" fill="${INK}">${escapeXml(dimensions.across)}</text>`;
    const o = project(-1.8, 8.4, 0, u);
    const ax = [[project(-1.0, 8.4, 0, u), 'x'], [project(-1.8, 9.2, 0, u), 'y'], [project(-1.8, 8.4, 0.8, u), 'z']] as const;
    track([o, ...ax.map((q) => q[0]), A, B, R1, R2, [mid[0], mid[1] + 20], [mid2[0] + 20, mid2[1] + 20]]);
    s += ax.map(([q, l]) => line(o, q, `stroke="${l === 'z' ? '#ff6a1a' : INK}" stroke-width="1.3"`) +
      `<text x="${fmt(q[0] + (l === 'y' ? -10 : 4))}" y="${fmt(q[1] + (l === 'z' ? -3 : 10))}" font-family="IBM Plex Mono" font-size="10" fill="${INK}">${l}</text>`).join('') +
      dot(o, 2.2, `fill="${INK}"`);
    return s;
  },
} satisfies Theme;
