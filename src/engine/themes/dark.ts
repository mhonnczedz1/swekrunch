// DARK theme: Scrap Garden at night. Style values are the reference's final state after all its Object.assign calls.
import { dot, fmt, line, points, project } from '../core/project.ts';
import type { Special, Style, Theme } from '../core/types.ts';
import { RUST, SCRAP, canopy, grassNoSprout, grassTop, machineTex, metalTex, roadLine, scrapTex, soilTex } from './textures.ts';

const base: Style = {
  top: '#4a3628', left: '#3a2a1f', right: '#3a2a1f', stroke: '#130c08', sw: 0.6,
  texUnder: soilTex(null),
  tex: (M, r, u) => {
    let s = '';
    for (let k = 0; k < 3; k++) s += dot(M.top(0.15 + r() * 0.7, 0.15 + r() * 0.7), u * 0.03, `fill="#6b5240"`);
    return s + line(M.top(r() * 0.4, r()), M.top(0.5 + r() * 0.5, r()), `stroke="#2a1d14" stroke-width=".9"`);
  },
};
const locked: Style = { top: '#6a6052', left: '#4f4a42', right: '#4f4a42', stroke: '#120c09', sw: 0.9, texUnder: scrapTex(SCRAP) };
const rust: Style = { top: '#7a4428', left: '#6e3a22', right: '#6e3a22', stroke: '#120c09', sw: 0.9, texUnder: scrapTex(RUST) };
const learned: Style = { top: '#4f8f34', left: '#3d2c20', right: '#3d2c20', stroke: '#100d08', sw: 0.9, texUnder: soilTex('#467f2e'), tex: grassTop };
const bush: Style = { top: '#5c9c3a', left: '#3f7a2a', right: '#3f7a2a', stroke: '#10180a', sw: 0.8, texUnder: soilTex('#3f7a2a'), tex: grassNoSprout };
const current: Style = { top: '#46b3aa', left: '#2f8a83', right: '#2f8a83', stroke: '#0c2826', sw: 1.1, texUnder: machineTex };
const mastered: Style = { ...learned, tex: (M, r, u, it) => grassNoSprout(M, r, u, it) + canopy(M, u) };
const METAL = { top: '#6a5444', left: '#5c4838', right: '#5c4838', stroke: '#120c09', sw: 0.9 };
const fading: Style = {
  ...METAL, top: '#7a6a34', texUnder: metalTex(0, '#6a5a2a', true),
  tex: (M, r, u) => {
    let s = '';
    for (let k = 0; k < 5; k++) {
      const A = M.top(0.1 + r() * 0.8, 0.1 + r() * 0.8);
      s += line(A, [A[0] + 2.5, A[1] - u * 0.06], `stroke="#a08850" stroke-width=".9"`);
    }
    return s;
  },
};
const floor: Style = { ...METAL, texUnder: metalTex(0.5) };
const roof: Style = { ...METAL, top: '#4f8f34', texUnder: metalTex(0.55, '#467f2e'), tex: grassNoSprout };
const roofM: Style = { ...METAL, top: '#4f8f34', texUnder: metalTex(0.85, '#467f2e'), tex: (M, r, u, it) => grassNoSprout(M, r, u, it) + canopy(M, u) };
const road: Style = {
  top: '#2b2321', left: '#3a2a1f', right: '#3a2a1f', stroke: '#130c08', sw: 0.6, texUnder: soilTex(null), tex: (M, _r, _u, it) => roadLine(M, it, '#f2b23e', 0.8),
};
const park: Style = { ...learned, tex: (M, r, u, it) => grassNoSprout(M, r, u, it) + canopy(M, u) };
const cliff: Style = { top: '#4a3628', left: '#3a2a1f', right: '#2c2017', stroke: 'none', sw: 0 };

const flag: Special = (it, u, track) => {
  const b = project(it.x + 0.5, it.y + 0.5, it.z, u);
  const t = project(it.x + 0.5, it.y + 0.5, it.z + 1.1, u);
  track([b, t]);
  return line(b, t, `stroke="#140d0a" stroke-width="${fmt(u * 0.07)}"`) + dot(t, u * 0.1, `fill="#ffd27a" filter="url(#glowAmber)"`);
};
const slamp: Special = (it, u, track) => {
  const b = project(it.x + 0.5, it.y + 0.5, it.z, u);
  const t = project(it.x + 0.5, it.y + 0.5, it.z + 1.1, u);
  track([b, t]);
  return line(b, t, `stroke="#120c09" stroke-width="${fmt(u * 0.06)}"`) + dot(t, u * 0.07, `fill="#ffe3a0" filter="url(#glowAmber)"`);
};

const LAMP = [5, 0, 1] as const;
const lampHead = (u: number): [number, number] => {
  const t = project(LAMP[0] + 0.5, LAMP[1] + 0.5, LAMP[2] + 2.5, u);
  return [t[0] - u * 0.42, t[1] + u * 0.1];
};
const lamp: Special = (it, u, track) => {
  const b = project(it.x + 0.5, it.y + 0.5, it.z, u);
  const t = project(it.x + 0.5, it.y + 0.5, it.z + 2.5, u);
  const h = lampHead(u);
  track([b, t, h]);
  return line(b, t, `stroke="#140d0a" stroke-width="${fmt(u * 0.1)}"`) + line(t, [h[0], h[1] - u * 0.1], `stroke="#140d0a" stroke-width="${fmt(u * 0.07)}"`) +
    `<path d="M${fmt(h[0] - u * 0.18)},${fmt(h[1] - u * 0.02)} L${fmt(h[0] + u * 0.18)},${fmt(h[1] - u * 0.02)} L${fmt(h[0] + u * 0.1)},${fmt(h[1] - u * 0.16)} L${fmt(h[0] - u * 0.1)},${fmt(h[1] - u * 0.16)} Z" fill="#2a1d16" stroke="#0c0806"/>` +
    dot([h[0], h[1] + u * 0.02], u * 0.08, `fill="#ffe3a0" filter="url(#glowAmber)"`);
};

const over: Theme['over'] = (u) => {
  const h = lampHead(u);
  const g1 = project(2.2, 0, 2, u), g2 = project(4.6, 0.2, 2, u);
  let s = `<polygon points="${points([[h[0] - u * 0.14, h[1]], [h[0] + u * 0.14, h[1]], [g2[0], g2[1] + u * 0.8], [g1[0], g1[1] + u * 0.8]])}" fill="url(#cone)" style="mix-blend-mode:screen"/>`;
  for (const [x, y, z] of [[1.4, 0.6, 2.1], [2.6, 0.3, 2.6], [0.4, 1.1, 2.4], [3.9, 1.6, 2.2], [1.9, 1.7, 2.9], [3.2, 0.2, 3.1]] as const) {
    s += dot(project(x, y, z, u), 1.7, `fill="#d9ff8f" filter="url(#glowAmber)" opacity=".9"`);
  }
  return s;
};

export const DARK = {
  name: 'dark',
  styles: {
    base,
    locked,
    rust,
    bush,
    learned,
    current,
    ghost: locked, // fallback (Rulings, 2): the reference has no dark ghost
    mastered,
    fading,
    lot: base, // the reference: dark has no surveyed lot, so 'lot' falls back to yard soil
    floor,
    roof,
    roofM,
    build: current,
    road,
    park,
    cliff,
  },
  special: { flag, slamp, lamp },
  robot: { top: '#4fc0b6', left: '#2f8a83', right: '#226b65', stroke: '#0a2321', visor: '#0f1615', eye: '#ffc95a', ridge: '#0a2321', ant: '#ffc95a', glow: true },
  tag: {
    cw: 7,
    draw: (tx, ty, ly, w, t) => `${line([tx, ty], [tx, ly], `stroke="#f2b23e" stroke-width="1" opacity=".7"`)}${dot([tx, ty], 2.6, `fill="#f2b23e" filter="url(#glowAmber)"`)}
    <rect x="${tx}" y="${ly - 20}" width="${w}" height="22" rx="3" fill="#241915" stroke="#f2b23e99"/><circle cx="${tx + 6}" cy="${ly - 9}" r="1.6" fill="#7a604c"/>
    <text x="${tx + 13}" y="${ly - 4.5}" font-family="IBM Plex Mono" font-weight="600" font-size="11" fill="#f2b23e">${t}</text>`,
  },
  decor(into, free) {
    for (const [x, y, z, t] of [
      [0, 3, 1, 'locked'], [0, 4, 1, 'rust'], [0, 4, 2, 'locked'], [0, 5, 1, 'locked'], [0, 5, 2, 'rust'], [0, 5, 3, 'locked'],
      [5, 3, 1, 'rust'], [5, 4, 1, 'locked'], [5, 4, 2, 'locked'], [3, 5, 1, 'rust'], [2, 3, 1, 'locked'], [4, 0, 1, 'rust'],
    ] as const) {
      if (free(x, y)) into.push({ x, y, z, t });
    }
    for (const [x, y] of [[2, 1], [1, 1], [4, 1]] as const) if (free(x, y)) into.push({ x, y, z: 1, t: 'bush' });
    into.push({ x: LAMP[0], y: LAMP[1], z: LAMP[2], t: 'lamp' });
  },
  under(u) {
    const c = project(3, 3, 1, u);
    const h = lampHead(u);
    return `<ellipse cx="${fmt(c[0])}" cy="${fmt(c[1])}" rx="${fmt(u * 5.4)}" ry="${fmt(u * 3)}" fill="url(#groundGlow)"/>` +
      `<circle cx="${fmt(h[0])}" cy="${fmt(h[1])}" r="${fmt(u * 3.2)}" fill="url(#lampGlow)"/>`;
  },
  over,

} satisfies Theme;
