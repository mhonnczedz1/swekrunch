/* SWEKrunch voxel engine (exploration). Shared by design mockups 03+.
   Extracted from 02-light-dark.html, the approved light (Blueprint to Build) and dark (Scrap Garden) styles. */
document.body.insertAdjacentHTML('afterbegin', `<svg width="0" height="0" style="position:absolute" aria-hidden="true">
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
</svg>`);

/* ================= isometric voxel renderer ================= */
const DX = 0.866, DY = 0.5;
const P = (x, y, z, u) => [(x - y) * DX * u, (x + y) * DY * u - z * u];
const f1 = n => n.toFixed(1);
const pts = a => a.map(p => f1(p[0]) + ',' + f1(p[1])).join(' ');
function maps(x, y, z, u) {
  return {
    top:   (s, t) => P(x + s, y + t, z + 1, u),
    left:  (s, t) => P(x + s, y + 1, z + t, u),        // s: left edge -> front edge, t: bottom -> top
    right: (s, t) => P(x + 1, y + 1 - s, z + t, u),    // s: front edge -> right edge, t: bottom -> top
  };
}
const Q = (m, s0, t0, s1, t1) => pts([m(s0, t0), m(s1, t0), m(s1, t1), m(s0, t1)]);
const LN = (A, B, a = '') => `<line x1="${f1(A[0])}" y1="${f1(A[1])}" x2="${f1(B[0])}" y2="${f1(B[1])}" ${a}/>`;
const L = (m, s0, t0, s1, t1, a = '') => LN(m(s0, t0), m(s1, t1), a);
const DOT = (A, r, a = '') => `<circle cx="${f1(A[0])}" cy="${f1(A[1])}" r="${f1(r)}" ${a}/>`;
const WAVE = (m, t, r, a) => { let s = ''; const p = []; for (let k = 0; k <= 5; k++) p.push(m(k / 5, t + (r() - .5) * .08)); return `<polyline points="${pts(p)}" fill="none" ${a}/>`; };
function rng(x, y, z) { let s = (Math.abs((x * 73856093) ^ (y * 19349663) ^ (z * 83492791)) % 2147483646) + 1; return () => (s = s * 16807 % 2147483647) / 2147483647; }

function robot(it, u, c, track) {
  const { x, y, z } = it, p = (a, b, cc) => P(a, b, cc, u);
  const x0 = x + .15, x1 = x + .85, y0 = y + .15, y1 = y + .85, z0 = z, z1 = z + .78;
  const top = [p(x0, y0, z1), p(x1, y0, z1), p(x1, y1, z1), p(x0, y1, z1)];
  const left = [p(x0, y1, z0), p(x1, y1, z0), p(x1, y1, z1), p(x0, y1, z1)];
  const right = [p(x1, y0, z0), p(x1, y1, z0), p(x1, y1, z1), p(x1, y0, z1)];
  const Lf = (s, t) => p(x0 + (x1 - x0) * s, y1, z0 + (z1 - z0) * t);
  const Rf = (s, t) => p(x1, y0 + (y1 - y0) * s, z0 + (z1 - z0) * t);
  const ab = p(x + .5, y + .5, z1), at = p(x + .5, y + .5, z1 + .42);
  track(top); track(left); track(right); track([at]);
  let s = `<g stroke="${c.stroke}" stroke-width="1.2" stroke-linejoin="round">
    <polygon points="${pts(left)}" fill="${c.left}"/><polygon points="${pts(right)}" fill="${c.right}"/><polygon points="${pts(top)}" fill="${c.top}"/>
    <polygon points="${Q(Lf, .1, .42, .9, .88)}" fill="${c.visor}"/></g>
    <g ${c.glow ? 'filter="url(#glowAmber)"' : ''}><polygon points="${Q(Lf, .24, .56, .4, .76)}" fill="${c.eye}"/><polygon points="${Q(Lf, .6, .56, .76, .76)}" fill="${c.eye}"/></g>
    <polygon points="${Q(Lf, .38, .2, .62, .27)}" fill="${c.stroke}" opacity=".6"/>`;
  for (const t of [.22, .42, .62]) s += L(Rf, .12, t, .88, t, `stroke="${c.ridge}" stroke-width="1.4"`);
  s += LN(ab, at, `stroke="${c.stroke}" stroke-width="1.4"`) + DOT(at, u * .08, `fill="${c.ant}" stroke="${c.stroke}" stroke-width="1" ${c.glow ? 'filter="url(#glowAmber)"' : ''}`);
  return s;
}

/* painter's order: back-to-front by x+y+z, lower z first on ties */
const depthKey = (x, y, z) => x + y + z + z * .001;
/* slot an actor <g> (drawn at the origin) into the scene at world position (x, y, z), at its correct depth */
function placeActor(svg, g, x, y, z, u, extra = '') {
  const k = depthKey(x, y, z) + .0005;
  let before = null;
  for (const n of svg.querySelectorAll(':scope > g[data-k]')) { if (n !== g && +n.dataset.k > k) { before = n; break; } }
  if (g.nextSibling !== before || g.parentNode !== svg) svg.insertBefore(g, before);
  const p = P(x, y, z, u);
  g.setAttribute('transform', `translate(${f1(p[0])},${f1(p[1])})${extra}`);
}
function render(svg, items, th, u, o = {}) {
  const out = [], keys = []; let b = [1e9, 1e9, -1e9, -1e9];
  const track = a => a.forEach(([x, y]) => { b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); });
  items.sort((a, c) => (a.x + a.y + a.z) - (c.x + c.y + c.z) || a.z - c.z);
  for (const it of items) {
    keys.push(depthKey(it.x, it.y, it.z));
    if (it.t === 'robot') { out.push(robot(it, u, th.robot, track)); continue; }
    if (it.t === 'lamp') { out.push(th.lamp(it, u, track)); continue; }
    if (th.special && th.special[it.t]) { out.push(th.special[it.t](it, u, track)); continue; }
    const s = th.styles[it.t], M = maps(it.x, it.y, it.z, u), r = rng(it.x, it.y, it.z + 7);
    const T = [M.top(0, 0), M.top(1, 0), M.top(1, 1), M.top(0, 1)];
    const Lf = [M.left(0, 0), M.left(1, 0), M.left(1, 1), M.left(0, 1)];
    const Rf = [M.right(0, 0), M.right(1, 0), M.right(1, 1), M.right(0, 1)];
    track(T); track(Lf); track(Rf);
    const a = `stroke="${s.stroke || 'none'}" stroke-width="${s.sw ?? 1}" ${s.dash ? `stroke-dasharray="${s.dash}"` : ''} stroke-linejoin="round"`;
    const faces = `<polygon points="${pts(Lf)}" fill="${s.left}"/><polygon points="${pts(Rf)}" fill="${s.right}"/><polygon points="${pts(T)}" fill="${s.top}"/>`;
    out.push(`<g ${s.op ? `opacity="${s.op}"` : ''}>${s.texUnder ? `<g>${faces}</g>${s.texUnder(M, r, u, it)}<g ${a} fill="none">${faces.replace(/fill="[^"]*"/g, 'fill="none"')}</g>` : `<g ${a}>${faces}</g>`}${s.tex ? s.tex(M, r, u, it) : ''}</g>`);
  }
  const under = o.under ? o.under(u) : '';
  const over = o.over ? o.over(u, track) : '';
  let tags = '';
  for (const tg of o.tags || []) {
    const [tx, ty] = P(tg.x + .5, tg.y + .5, tg.z, u), ly = ty - u * 1.5, w = tg.text.length * th.tag.cw + 18;
    track([[tx - 10, ly - 24], [tx + w, ly + 4]]);
    tags += th.tag.draw(tx, ty, ly, w, tg.text);
  }
  const pad = u * (o.pad ?? .5);
  svg.setAttribute('viewBox', `${f1(b[0] - pad)} ${f1(b[1] - pad)} ${f1(b[2] - b[0] + 2 * pad)} ${f1(b[3] - b[1] + 2 * pad)}`);
  svg.innerHTML = under + out.map((o, i) => `<g data-k="${keys[i].toFixed(4)}">${o}</g>`).join('') + over + tags;
}

/* ================= LIGHT theme: Blueprint to Build ================= */
const INK = '#1b2a8f';
const hidden = (it, u, op = .35) => {
  const { x, y, z } = it, p = (a, b, c) => P(a, b, c, u), a = `stroke="${INK}" stroke-width=".8" stroke-dasharray="1.5 2.5" opacity="${op}"`;
  return LN(p(x, y, z), p(x, y, z + 1), a) + LN(p(x, y, z), p(x + 1, y, z), a) + LN(p(x, y, z), p(x, y + 1, z), a);
};
const centerMark = (m, op = .5) => L(m, .4, .5, .6, .5, `stroke="${INK}" stroke-width=".8" opacity="${op}"`) + L(m, .5, .4, .5, .6, `stroke="${INK}" stroke-width=".8" opacity="${op}"`);
const builtTex = (light, seam) => (M) =>
  `<polygon points="${Q(M.top, .14, .14, .86, .86)}" fill="none" stroke="${light}" stroke-width=".8" opacity=".75"/>` +
  L(M.top, 0, 1, 1, 1, `stroke="${light}" stroke-width="1.4"`) + L(M.top, 1, 0, 1, 1, `stroke="${light}" stroke-width="1.4"`) +
  L(M.left, 1, 0, 1, 1, `stroke="${light}" stroke-width="1" opacity=".6"`) +
  L(M.left, .5, .08, .5, .92, `stroke="${seam}" stroke-width=".8" opacity=".55"`) + L(M.right, .5, .08, .5, .92, `stroke="${seam}" stroke-width=".8" opacity=".55"`);

const HOLO = '#2f7de8';
/* hologram: see-through faces, back edges visible, scanlines, bright leading edge */
const holoTex = (M, r, u, it) => {
  const { x, y, z } = it, p = (a, b, c) => P(a, b, c, u), back = `stroke="${HOLO}" stroke-width=".9" opacity=".5"`;
  let s = LN(p(x, y, z), p(x, y, z + 1), back) + LN(p(x, y, z), p(x + 1, y, z), back) + LN(p(x, y, z), p(x, y + 1, z), back);
  for (const f of [M.left, M.right]) for (let t = .12; t < .95; t += .11) s += L(f, .04, t, .96, t, `stroke="#5fa4ff" stroke-width=".6" opacity=".45"`);
  s += L(M.left, 1, 0, 1, 1, `stroke="#a9d4ff" stroke-width="1.6"`) + L(M.top, 0, 1, 1, 1, `stroke="#a9d4ff" stroke-width="1.2"`) + L(M.top, 1, 0, 1, 1, `stroke="#a9d4ff" stroke-width="1.2"`);
  for (const [a, b] of [[0, 0], [1, 0], [0, 1]]) { const c = M.top(a, b); s += DOT(c, 1.6, `fill="${HOLO}"`); }
  return s + `<polygon points="${Q(M.top, .3, .3, .7, .7)}" fill="none" stroke="${HOLO}" stroke-width=".7" stroke-dasharray="2 2" opacity=".7"/>`;
};
const LIGHT = {
  styles: {
    base:    { top: '#f8f5ee', left: 'url(#hA_L)', right: 'url(#hA_R)', stroke: '#1b2a8f66', sw: .6, tex: M => centerMark(M.top, .2) },
    locked:  { top: 'rgba(140,196,255,.30)', left: 'rgba(96,164,255,.30)', right: 'rgba(62,132,240,.36)', stroke: HOLO, sw: 1.1, tex: holoTex },

    learned: { top: '#3d52d6', left: '#2a3cb4', right: '#1b2a8f', stroke: '#0e1866', sw: 1, tex: builtTex('#a8b6ff', '#0e1866') },
    current: { top: '#ff8a3d', left: '#ec6a22', right: '#c24e10', stroke: '#7a2e05', sw: 1.2, tex: builtTex('#ffd6b8', '#7a2e05') },
    ghost:   { top: 'none', left: 'none', right: 'none', stroke: INK, sw: .8, dash: '2 3', op: .55, tex: (M, r, u, it) => hidden(it, u, .6) },
  },
  robot: { top: '#ffffff', left: '#f4f1e8', right: '#e3dcc6', stroke: INK, visor: INK, eye: '#ff8a3d', ridge: INK, ant: '#ff6a1a' },
  tag: { cw: 6.7, draw: (tx, ty, ly, w, t) => `${LN([tx, ty], [tx, ly], `stroke="${INK}" stroke-dasharray="2 2"`)}<circle cx="${tx}" cy="${ty}" r="2.6" fill="#ff6a1a"/>
    <rect x="${tx}" y="${ly - 19}" width="${w}" height="21" fill="#fffdf8" stroke="${INK}" stroke-width="1.2"/><rect x="${tx}" y="${ly - 19}" width="4" height="21" fill="#ff6a1a"/>
    <text x="${tx + 11}" y="${ly - 4.5}" font-family="IBM Plex Mono" font-size="11" fill="${INK}">${t}</text>` },
  decor(v, free) { [[0, 5, 1], [0, 5, 2], [5, 0, 1], [5, 1, 1], [5, 0, 2], [4, 5, 1], [5, 5, 1]].forEach(([x, y, z]) => free(x, y) && v.push({ x, y, z, t: 'ghost' })); },
  under(u) {
    let s = '';
    for (let i = -3; i <= 9; i++) {
      s += LN(P(i, -4, 0, u), P(i, 10, 0, u), `stroke="${INK}" stroke-width=".6" opacity=".05"`);
      s += LN(P(-4, i, 0, u), P(10, i, 0, u), `stroke="${INK}" stroke-width=".6" opacity=".05"`);
    }
    return s;
  },
  over(u, track, full) {
    if (!full) return '';
    const a = `stroke="${INK}" stroke-width=".9"`, p = (x, y) => P(x, y, 0, u);
    const A = p(0, 6.9), B = p(6, 6.9), ang = Math.atan2(B[1] - A[1], B[0] - A[0]) * 180 / Math.PI, mid = [(A[0] + B[0]) / 2, (A[1] + B[1]) / 2];
    let s = LN(p(0, 6.15), p(0, 7.2), a) + LN(p(6, 6.15), p(6, 7.2), a) + LN(A, B, a);
    s += DOT(A, 2, `fill="${INK}"`) + DOT(B, 2, `fill="${INK}"`);
    s += `<text transform="translate(${f1(mid[0])},${f1(mid[1] + 14)}) rotate(${f1(ang)})" text-anchor="middle" font-family="IBM Plex Mono" font-size="10.5" fill="${INK}">UNIT 1-5 · 14 LESSONS · 6 BUILT</text>`;
    const R1 = P(6.9, 0, 0, u), R2 = P(6.9, 6, 0, u), ang2 = Math.atan2(R2[1] - R1[1], R2[0] - R1[0]) * 180 / Math.PI + 180, mid2 = [(R1[0] + R2[0]) / 2, (R1[1] + R2[1]) / 2];
    s += LN(P(6.15, 0, 0, u), P(7.2, 0, 0, u), a) + LN(P(6.15, 6, 0, u), P(7.2, 6, 0, u), a) + LN(R1, R2, a) + DOT(R1, 2, `fill="${INK}"`) + DOT(R2, 2, `fill="${INK}"`);
    s += `<text transform="translate(${f1(mid2[0] + 6)},${f1(mid2[1] + 14)}) rotate(${f1(ang2)})" text-anchor="middle" font-family="IBM Plex Mono" font-size="10.5" fill="${INK}">COURSE 1 OF 5</text>`;
    const o = P(-1.8, 8.4, 0, u), ax = [[P(-1.0, 8.4, 0, u), 'x'], [P(-1.8, 9.2, 0, u), 'y'], [P(-1.8, 8.4, .8, u), 'z']];
    track([o, ...ax.map(q => q[0]), A, B, R1, R2, [mid[0], mid[1] + 20], [mid2[0] + 20, mid2[1] + 20]]);
    s += ax.map(([q, l]) => LN(o, q, `stroke="${l === 'z' ? '#ff6a1a' : INK}" stroke-width="1.3"`) + `<text x="${f1(q[0] + (l === 'y' ? -10 : 4))}" y="${f1(q[1] + (l === 'z' ? -3 : 10))}" font-family="IBM Plex Mono" font-size="10" fill="${INK}">${l}</text>`).join('') + DOT(o, 2.2, `fill="${INK}"`);
    return s;
  },
};

/* ================= DARK theme: Scrap Garden at night ================= */
const SCRAP = ['#5e5244', '#6e3a2c', '#3f5a57', '#7a6a55', '#4e3528', '#38464c', '#80502f', '#5a5a4e'];
const RUST = ['#7a3b24', '#8e4a28', '#5e2e1d', '#6e5040', '#9a5a30'];
const scrapTex = pal => (M, r, u) => {
  let s = '';
  for (const [f, shade] of [[M.left, .08], [M.right, .3]]) {
    let t = 0;
    while (t < .999) { const t1 = Math.min(1, t + .14 + r() * .2); s += `<polygon points="${Q(f, 0, t, 1, t1)}" fill="${pal[Math.floor(r() * pal.length)]}" stroke="#120c09" stroke-width=".7"/>`; t = t1; }
    const s0 = .15 + r() * .55; s += `<polygon points="${Q(f, s0, .12, s0 + .09, .86)}" fill="#1e0f08" opacity=".35"/>`;
    const d0 = r() * .6, dt = r() * .5; s += `<polygon points="${Q(f, d0, dt, d0 + .25, dt + .18)}" fill="#000" opacity=".18"/>`;
    s += `<polygon points="${Q(f, 0, 0, 1, 1)}" fill="#000" opacity="${shade}"/>`;
    for (const [a, b] of [[.08, .9], [.92, .9], [.08, .1], [.92, .1]]) s += DOT(f(a, b), u * .028, `fill="#a8967e" opacity=".7"`);
  }
  s += `<polygon points="${Q(M.top, .15 + r() * .3, .2 + r() * .3, .55 + r() * .3, .6 + r() * .3)}" fill="${pal[1]}" opacity=".55"/>`;
  s += L(M.top, 0, .2 + r() * .6, 1, .2 + r() * .6, `stroke="#1c1510" stroke-width=".8" opacity=".8"`) + L(M.top, .2 + r() * .6, 0, .2 + r() * .6, 1, `stroke="#1c1510" stroke-width=".8" opacity=".6"`);
  return s;
};
const soilTex = (lip) => (M, r, u, it) => {
  let s = '';
  for (const [f, shade] of [[M.left, .05], [M.right, .28]]) {
    s += WAVE(f, .42, r, `stroke="#1c140e" stroke-width=".8" opacity=".7"`);
    for (let k = 0; k < 3; k++) s += DOT(f(.1 + r() * .8, .1 + r() * .6), u * .025, `fill="#6a5240"`);
    if (lip) {
      s += `<polygon points="${Q(f, 0, .8, 1, 1)}" fill="${lip}"/>`;
      for (let k = 0; k < 5; k++) { const a = k / 5; s += `<polygon points="${pts([f(a, .8), f(a + .1, .66 + r() * .06), f(a + .2, .8)])}" fill="${lip}"/>`; }
    }
    s += `<polygon points="${Q(f, 0, 0, 1, 1)}" fill="#000" opacity="${shade}"/>`;
  }
  return s;
};
const grassTop = (M, r, u, it) => {
  let s = '';
  for (let k = 0; k < 6; k++) { const A = M.top(.1 + r() * .8, .1 + r() * .8); s += `<path d="M${f1(A[0] - 2.5)},${f1(A[1])} L${f1(A[0] - 1)},${f1(A[1] - u * .11)} L${f1(A[0])},${f1(A[1])} L${f1(A[0] + 1.6)},${f1(A[1] - u * .09)} L${f1(A[0] + 2.6)},${f1(A[1])}" fill="none" stroke="#9ad66a" stroke-width=".9" opacity=".85"/>`; }
  if (it.sprout ?? r() > .4) {
    const A = M.top(.5, .5), h = u * .48, T = [A[0], A[1] - h];
    s += LN(A, T, `stroke="#7fc256" stroke-width="1.6"`);
    s += `<ellipse cx="${f1(T[0] - u * .1)}" cy="${f1(T[1] + u * .02)}" rx="${f1(u * .12)}" ry="${f1(u * .055)}" fill="#8fd05a" transform="rotate(-28 ${f1(T[0] - u * .1)} ${f1(T[1])})"/>`;
    s += `<ellipse cx="${f1(T[0] + u * .1)}" cy="${f1(T[1] - u * .02)}" rx="${f1(u * .12)}" ry="${f1(u * .055)}" fill="#a4e06c" transform="rotate(28 ${f1(T[0] + u * .1)} ${f1(T[1])})"/>`;
    if (r() > .55) s += DOT([T[0], T[1] - u * .06], u * .06, `fill="${r() > .5 ? '#f2b23e' : '#e8708a'}"`);
  }
  return s;
};
const machineTex = (M, r, u) => {
  let s = '';
  for (const [f, shade] of [[M.left, 0], [M.right, .25]]) {
    s += `<polygon points="${Q(f, 0, 0, 1, .2)}" fill="#1b1712"/>`;
    for (let k = 0; k < 6; k++) s += `<polygon points="${pts([f(k / 6, 0), f(k / 6 + 1 / 12, 0), f(k / 6 + 1 / 12 + .06, .2), f(k / 6 + .06, .2)])}" fill="#f2b23e"/>`;
    s += L(f, .5, .2, .5, 1, `stroke="#0c2826" stroke-width="1"`);
    for (const t of [.5, .62, .74]) s += L(f, .62, t, .88, t, `stroke="#0c2826" stroke-width="1"`);
    s += `<polygon points="${Q(f, .1, .3, .38, .9)}" fill="none" stroke="#7fd8cf" stroke-width=".7" opacity=".55"/>`;
    s += `<polygon points="${Q(f, 0, 0, 1, 1)}" fill="#000" opacity="${shade}"/>`;
  }
  s += DOT(M.top(.16, .16), u * .07, `fill="#ffd27a" filter="url(#glowAmber)"`);
  s += L(M.top, 0, 1, 1, 1, `stroke="#8fe6dc" stroke-width="1.2" opacity=".8"`) + L(M.top, 1, 0, 1, 1, `stroke="#8fe6dc" stroke-width="1.2" opacity=".8"`);
  return s;
};
const LAMP = [5, 0, 1];
const lampHead = u => { const t = P(LAMP[0] + .5, LAMP[1] + .5, LAMP[2] + 2.5, u); return [t[0] - u * .42, t[1] + u * .1]; };

const DARK = {
  styles: {
    base:    { top: '#4a3628', left: '#3a2a1f', right: '#3a2a1f', stroke: '#130c08', sw: .6,
               texUnder: soilTex(null),
               tex: (M, r, u) => { let s = ''; for (let k = 0; k < 3; k++) s += DOT(M.top(.15 + r() * .7, .15 + r() * .7), u * .03, `fill="#6b5240"`); return s + L(M.top, r() * .4, r(), .5 + r() * .5, r(), `stroke="#2a1d14" stroke-width=".9"`); } },
    locked:  { top: '#6a6052', left: '#4f4a42', right: '#4f4a42', stroke: '#120c09', sw: .9, texUnder: scrapTex(SCRAP) },
    rust:    { top: '#7a4428', left: '#6e3a22', right: '#6e3a22', stroke: '#120c09', sw: .9, texUnder: scrapTex(RUST) },
    learned: { top: '#4f8f34', left: '#3d2c20', right: '#3d2c20', stroke: '#100d08', sw: .9, texUnder: soilTex('#467f2e'), tex: grassTop },
    bush:    { top: '#5c9c3a', left: '#3f7a2a', right: '#3f7a2a', stroke: '#10180a', sw: .8, texUnder: soilTex('#3f7a2a'), tex: (M, r, u, it) => grassTop(M, r, u, { ...it, sprout: false }) },
    current: { top: '#46b3aa', left: '#2f8a83', right: '#2f8a83', stroke: '#0c2826', sw: 1.1, texUnder: machineTex },
  },
  robot: { top: '#4fc0b6', left: '#2f8a83', right: '#226b65', stroke: '#0a2321', visor: '#0f1615', eye: '#ffc95a', ridge: '#0a2321', ant: '#ffc95a', glow: true },
  tag: { cw: 7, draw: (tx, ty, ly, w, t) => `${LN([tx, ty], [tx, ly], `stroke="#f2b23e" stroke-width="1" opacity=".7"`)}${DOT([tx, ty], 2.6, `fill="#f2b23e" filter="url(#glowAmber)"`)}
    <rect x="${tx}" y="${ly - 20}" width="${w}" height="22" rx="3" fill="#241915" stroke="#f2b23e99"/><circle cx="${tx + 6}" cy="${ly - 9}" r="1.6" fill="#7a604c"/>
    <text x="${tx + 13}" y="${ly - 4.5}" font-family="IBM Plex Mono" font-weight="600" font-size="11" fill="#f2b23e">${t}</text>` },
  decor(v, free) {
    [[0, 3, 1, 'locked'], [0, 4, 1, 'rust'], [0, 4, 2, 'locked'], [0, 5, 1, 'locked'], [0, 5, 2, 'rust'], [0, 5, 3, 'locked'],
     [5, 3, 1, 'rust'], [5, 4, 1, 'locked'], [5, 4, 2, 'locked'], [3, 5, 1, 'rust'], [2, 3, 1, 'locked'], [4, 0, 1, 'rust']]
      .forEach(([x, y, z, t]) => free(x, y) && v.push({ x, y, z, t }));
    [[2, 1], [1, 1], [4, 1]].forEach(([x, y]) => free(x, y) && v.push({ x, y, z: 1, t: 'bush' }));
    v.push({ x: LAMP[0], y: LAMP[1], z: LAMP[2], t: 'lamp' });
  },
  lamp(it, u, track) {
    const b = P(it.x + .5, it.y + .5, it.z, u), t = P(it.x + .5, it.y + .5, it.z + 2.5, u), h = lampHead(u);
    track([b, t, h]);
    return LN(b, t, `stroke="#140d0a" stroke-width="${f1(u * .1)}"`) + LN(t, [h[0], h[1] - u * .1], `stroke="#140d0a" stroke-width="${f1(u * .07)}"`) +
      `<path d="M${f1(h[0] - u * .18)},${f1(h[1] - u * .02)} L${f1(h[0] + u * .18)},${f1(h[1] - u * .02)} L${f1(h[0] + u * .1)},${f1(h[1] - u * .16)} L${f1(h[0] - u * .1)},${f1(h[1] - u * .16)} Z" fill="#2a1d16" stroke="#0c0806"/>` +
      DOT([h[0], h[1] + u * .02], u * .08, `fill="#ffe3a0" filter="url(#glowAmber)"`);
  },
  under(u) {
    const c = P(3, 3, 1, u), h = lampHead(u), g = P(3.3, 1.3, 1, u);
    return `<ellipse cx="${f1(c[0])}" cy="${f1(c[1])}" rx="${f1(u * 5.4)}" ry="${f1(u * 3)}" fill="url(#groundGlow)"/>` +
      `<circle cx="${f1(h[0])}" cy="${f1(h[1])}" r="${f1(u * 3.2)}" fill="url(#lampGlow)"/>`;
  },
  over(u, track) {
    const h = lampHead(u), g1 = P(2.2, 0, 2, u), g2 = P(4.6, .2, 2, u);
    let s = `<polygon points="${pts([[h[0] - u * .14, h[1]], [h[0] + u * .14, h[1]], [g2[0], g2[1] + u * .8], [g1[0], g1[1] + u * .8]])}" fill="url(#cone)" style="mix-blend-mode:screen"/>`;
    for (const [x, y, z] of [[1.4, .6, 2.1], [2.6, .3, 2.6], [.4, 1.1, 2.4], [3.9, 1.6, 2.2], [1.9, 1.7, 2.9], [3.2, .2, 3.1]])
      s += DOT(P(x, y, z, u), 1.7, `fill="#d9ff8f" filter="url(#glowAmber)" opacity=".9"`);
    return s;
  },
};
const TH = { A: LIGHT, B: DARK };

/* ================= night sky (dark only): stars, moon, horizon light ================= */
function sky(seed, moon) {
  const r = rng(seed, 11, 5); let st = '';
  for (let i = 0; i < 46; i++) { const x = r() * 600, y = r() * 170, big = r() > .85; st += `<circle cx="${f1(x)}" cy="${f1(y)}" r="${big ? 1.3 : .7}" fill="${big ? '#ffe9c9' : '#ffffff'}" opacity="${f1(.35 + r() * .6)}"/>`; }
  const m = moon ? `<circle cx="520" cy="70" r="46" fill="url(#moonLight)"/><circle cx="520" cy="70" r="19" fill="#f3e2bf"/>
    <circle cx="526" cy="64" r="4" fill="#d8bc8a"/><circle cx="513" cy="77" r="5.5" fill="#d8bc8a"/><circle cx="512" cy="62" r="2.4" fill="#d8bc8a"/>` : '';
  return `<svg class="sky" viewBox="0 0 600 400" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
    <ellipse cx="300" cy="420" rx="420" ry="170" fill="url(#horizon)"/>${st}${m}</svg>`;
}

/* ================= skyline (dark only) ================= */
function skyline(seed) {
  const r = rng(seed, 3, 9); let far = '', near = '', lights = '';
  let x = -10;
  while (x < 620) { const w = 22 + r() * 40, h = 50 + r() * 95; let y = 200, cx = x;
    while (y > 200 - h) { const bw = w * (.7 + r() * .3), bh = 8 + r() * 16; far += `<rect x="${f1(cx + (w - bw) / 2 + (r() - .5) * 6)}" y="${f1(y - bh)}" width="${f1(bw)}" height="${f1(bh + 1)}"/>`; y -= bh; }
    if (r() > .55) lights += `<circle cx="${f1(cx + w / 2)}" cy="${f1(y - 3)}" r="1.6" fill="#ff7a3a" filter="url(#glowAmber)"/>`;
    x += w + r() * 18; }
  x = -10;
  while (x < 620) { const w = 30 + r() * 50, h = 18 + r() * 50; near += `<polygon points="${f1(x)},200 ${f1(x + w * .15)},${f1(200 - h)} ${f1(x + w * .55)},${f1(200 - h - r() * 14)} ${f1(x + w * .85)},${f1(200 - h * .7)} ${f1(x + w)},200"/>`; x += w * .8; }
  const crane = `<g stroke="#1d1317" stroke-width="3" fill="none"><line x1="470" y1="200" x2="470" y2="58"/><line x1="430" y1="62" x2="560" y2="62"/><line x1="470" y1="58" x2="430" y2="62"/><line x1="470" y1="58" x2="560" y2="62"/><line x1="540" y1="62" x2="540" y2="100" stroke-width="1.5"/></g><rect x="532" y="100" width="16" height="12" fill="#1d1317"/><circle cx="560" cy="60" r="2" fill="#ff5a3a" filter="url(#glowAmber)"/>`;
  return `<svg class="skyline" viewBox="0 0 600 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${crane}<g fill="#22161b">${far}</g>${lights}<g fill="#140d10">${near}</g></svg>`;
}


/* ================= progression additions (exploration 03) ================= */
const flagPole = (it, u, track, pole, cloth) => {
  const b = P(it.x + .5, it.y + .5, it.z, u), t = P(it.x + .5, it.y + .5, it.z + 1.3, u);
  track([b, t, [t[0] + u * .6, t[1]]]);
  return LN(b, t, `stroke="${pole}" stroke-width="${f1(u * .06)}"`) +
    `<polygon points="${pts([t, [t[0] + u * .55, t[1] + u * .16], [t[0], t[1] + u * .34]])}" fill="${cloth}" stroke="${pole}" stroke-width="1"/>`;
};
Object.assign(LIGHT.styles, {
  mastered: { ...LIGHT.styles.learned, tex: (M, r, u, it) => builtTex('#a8b6ff', '#0e1866')(M) + `<polygon points="${pts([M.top(.5, .28), M.top(.72, .5), M.top(.5, .72), M.top(.28, .5)])}" fill="#ff6a1a" stroke="#7a2e05" stroke-width=".8"/>` },
  fading:   { top: 'rgba(61,82,214,.5)', left: 'rgba(42,60,180,.45)', right: 'rgba(27,42,143,.5)', stroke: HOLO, sw: 1.1, dash: '3 2', tex: holoTex },
});
LIGHT.special = { flag: (it, u, track) => flagPole(it, u, track, INK, '#ff6a1a') };
const canopy = (M, u) => { const A = M.top(.5, .5); return LN(A, [A[0], A[1] - u * .55], `stroke="#5a3a22" stroke-width="${f1(u * .07)}"`) +
  [[-.14, -.62, .2, '#3f8a2c'], [.15, -.66, .19, '#4f9e36'], [0, -.82, .22, '#6cbf45']].map(([dx, dy, rr, c]) => DOT([A[0] + dx * u, A[1] + dy * u], rr * u, `fill="${c}" stroke="#1d3a12" stroke-width=".8"`)).join('') +
  DOT([A[0] + u * .08, A[1] - u * .86], u * .045, `fill="#f2b23e"`); };
Object.assign(DARK.styles, {
  mastered: { ...DARK.styles.learned, tex: (M, r, u, it) => grassTop(M, r, u, { ...it, sprout: false }) + canopy(M, u) },
  fading:   { top: '#7a6a34', left: '#3d2c20', right: '#3d2c20', stroke: '#100d08', sw: .9, texUnder: soilTex('#6a5a2a'),
              tex: (M, r, u) => { let s = ''; for (let k = 0; k < 5; k++) { const A = M.top(.1 + r() * .8, .1 + r() * .8); s += LN(A, [A[0] + 2.5, A[1] - u * .06], `stroke="#a08850" stroke-width=".9"`); }
                for (let k = 0; k < 3; k++) s += `<polygon points="${Q(M.left, .1 + r() * .6, .2 + r() * .4, .25 + r() * .6, .3 + r() * .4)}" fill="#8e4a28" opacity=".55"/>`; return s; } },
});
DARK.special = { flag: (it, u, track) => { const b = P(it.x + .5, it.y + .5, it.z, u), t = P(it.x + .5, it.y + .5, it.z + 1.1, u); track([b, t]);
  return LN(b, t, `stroke="#140d0a" stroke-width="${f1(u * .07)}"`) + DOT(t, u * .1, `fill="#ffd27a" filter="url(#glowAmber)"`); } };

/* ================= surveyed lot: light-mode "not learned yet" (exploration 04b) ================= */
const stake = (A, u) => LN(A, [A[0], A[1] - u * .2], `stroke="#1b2a8f" stroke-width="1.2"`) + DOT([A[0], A[1] - u * .2], u * .045, `fill="#ff6a1a" stroke="#7a2e05" stroke-width=".6"`);
LIGHT.styles.lot = { top: '#fbf9f3', left: 'url(#hA_L)', right: 'url(#hA_R)', stroke: '#1b2a8f66', sw: .6,
  tex: (M, r, u) => `<polygon points="${Q(M.top, .14, .14, .86, .86)}" fill="#1b2a8f" fill-opacity=".05" stroke="#1b2a8f" stroke-width="1" stroke-dasharray="4 3"/>` +
    L(M.top, .14, .5, .86, .5, `stroke="#1b2a8f" stroke-width=".6" stroke-dasharray="1.5 3" opacity=".6"`) + L(M.top, .5, .14, .5, .86, `stroke="#1b2a8f" stroke-width=".6" stroke-dasharray="1.5 3" opacity=".6"`) +
    [[.14, .14], [.86, .14], [.14, .86], [.86, .86]].map(([a, b2]) => stake(M.top(a, b2), u)).join('') };
/* light-mode "due for review": washed-out ink, dashed outline (replaces the see-through hologram) */
LIGHT.styles.fading = { top: '#b4bdec', left: '#9aa6e2', right: '#8290d4', stroke: '#1b2a8f', sw: 1, dash: '3 2' };

/* ================= city styles ================= */
const winA = M => [[M.left, .9], [M.right, .6]].map(([f, op]) =>
  `<polygon points="${Q(f, .16, .3, .4, .72)}" fill="#e3e8ff" opacity="${op}" stroke="#0e1866" stroke-width=".6"/><polygon points="${Q(f, .6, .3, .84, .72)}" fill="#e3e8ff" opacity="${op}" stroke="#0e1866" stroke-width=".6"/>` +
  L(f, 0, .12, 1, .12, `stroke="#0e1866" stroke-width=".6" opacity=".5"`)).join('');
const scaffold = M => [M.left, M.right].map(f => [.08, .92].map(s => L(f, s, 0, s, 1.25, `stroke="#1b2a8f" stroke-width="1.1"`)).join('') +
  [.35, .7, 1.05].map(t => L(f, .08, t, .92, t, `stroke="#1b2a8f" stroke-width=".9"`)).join('') + L(f, .08, .35, .92, .7, `stroke="#1b2a8f" stroke-width=".6" opacity=".6"`)).join('');
const blueprintTree = (M, u) => { const A = M.top(.5, .5), T = [A[0], A[1] - u * .42];
  return LN(A, T, `stroke="#1b2a8f" stroke-width="1.2"`) + DOT([T[0], T[1] - u * .16], u * .24, `fill="#fffdf8" stroke="#1b2a8f" stroke-width="1.1"`) + DOT([T[0], T[1] - u * .16], u * .12, `fill="none" stroke="#1b2a8f" stroke-width=".6" stroke-dasharray="2 2"`); };
const roadLine = (M, it, color, op) => it.dir === 'x' ? L(M.top, .05, .5, .95, .5, `stroke="${color}" stroke-width="1.2" stroke-dasharray="5 4" opacity="${op}"`)
  : it.dir === 'y' ? L(M.top, .5, .05, .5, .95, `stroke="${color}" stroke-width="1.2" stroke-dasharray="5 4" opacity="${op}"`) : '';

Object.assign(LIGHT.styles, {
  floor:   { ...LIGHT.styles.learned, tex: M => winA(M) },
  roof:    { ...LIGHT.styles.learned, tex: M => winA(M) + builtTex('#a8b6ff', '#0e1866')(M) },
  roofM:   { ...LIGHT.styles.learned, tex: (M, r, u, it) => winA(M) + LIGHT.styles.mastered.tex(M, r, u, it) + LN(M.top(.8, .2), [M.top(.8, .2)[0], M.top(.8, .2)[1] - u * .5], `stroke="#1b2a8f" stroke-width="1.4"`) + DOT([M.top(.8, .2)[0], M.top(.8, .2)[1] - u * .5], 2.4, `fill="#ff6a1a"`) },
  build:   { ...LIGHT.styles.current, tex: (M, r, u, it) => builtTex('#ffd6b8', '#7a2e05')(M) + scaffold(M) },
  road:    { top: '#efe9dc', left: 'url(#hA_L)', right: 'url(#hA_R)', stroke: '#1b2a8f66', sw: .6, tex: (M, r, u, it) => roadLine(M, it, '#1b2a8f', .55) },
  park:    { ...LIGHT.styles.base, tex: (M, r, u) => blueprintTree(M, u) },
  fading:  { ...LIGHT.styles.fading, tex: M => winA(M) },
});

const metalTex = (litP, lip, dark) => (M, r, u) => {
  let s = '';
  for (const [f, shade] of [[M.left, 0], [M.right, .28]]) {
    s += L(f, 0, .12, 1, .12, `stroke="#22180f" stroke-width=".8"`);
    for (const [a, b] of [[.16, .4], [.6, .84]]) {
      const lit = !dark && r() < litP;
      s += `<polygon points="${Q(f, a, .3, b, .74)}" fill="${lit ? '#ffcf6e' : '#17110e'}" stroke="#1a120d" stroke-width=".7"/>`;
      if (lit) s += `<polygon points="${Q(f, a, .3, b, .42)}" fill="#fff0c2" opacity=".55"/>`;
    }
    if (r() > .55) { const s0 = .2 + r() * .6; s += `<polygon points="${Q(f, s0, .02, s0 + .05, .26)}" fill="#8e4a28" opacity=".55"/>`; }
    if (lip) { s += `<polygon points="${Q(f, 0, .88, 1, 1)}" fill="${lip}"/>`; for (let k = 0; k < 5; k++) { const a = k / 5; s += `<polygon points="${pts([f(a, .88), f(a + .1, .78 + r() * .05), f(a + .2, .88)])}" fill="${lip}"/>`; } }
    s += `<polygon points="${Q(f, 0, 0, 1, 1)}" fill="#000" opacity="${shade}"/>`;
  }
  return s;
};
const METAL = { top: '#6a5444', left: '#5c4838', right: '#5c4838', stroke: '#120c09', sw: .9 };
const lampPost = (it, u, track) => { const b = P(it.x + .5, it.y + .5, it.z, u), t = P(it.x + .5, it.y + .5, it.z + 1.1, u); track([b, t]);
  return LN(b, t, `stroke="#120c09" stroke-width="${f1(u * .06)}"`) + DOT(t, u * .07, `fill="#ffe3a0" filter="url(#glowAmber)"`); };

Object.assign(DARK.styles, {
  floor:   { ...METAL, texUnder: metalTex(.5) },
  roof:    { ...METAL, top: '#4f8f34', texUnder: metalTex(.55, '#467f2e'), tex: (M, r, u, it) => grassTop(M, r, u, { ...it, sprout: false }) },
  roofM:   { ...METAL, top: '#4f8f34', texUnder: metalTex(.85, '#467f2e'), tex: (M, r, u, it) => grassTop(M, r, u, { ...it, sprout: false }) + canopy(M, u) },
  fading:  { ...METAL, top: '#7a6a34', texUnder: metalTex(0, '#6a5a2a', true), tex: (M, r, u) => { let s = ''; for (let k = 0; k < 5; k++) { const A = M.top(.1 + r() * .8, .1 + r() * .8); s += LN(A, [A[0] + 2.5, A[1] - u * .06], `stroke="#a08850" stroke-width=".9"`); } return s; } },
  build:   DARK.styles.current,
  road:    { top: '#2b2321', left: '#3a2a1f', right: '#3a2a1f', stroke: '#130c08', sw: .6, texUnder: soilTex(null), tex: (M, r, u, it) => roadLine(M, it, '#f2b23e', .8) },
  park:    { ...DARK.styles.learned, tex: (M, r, u, it) => grassTop(M, r, u, { ...it, sprout: false }) + canopy(M, u) },
});
DARK.special.slamp = lampPost;
LIGHT.special.slamp = () => '';

/* dark mode has no surveyed lot (unlearned is a scrap cube); as a ground tile, 'lot' falls back to yard soil */
DARK.styles.lot = DARK.styles.base;

/* island underside and stair blocks (exploration 05+) */
Object.assign(LIGHT.styles, { cliff: { top: '#f8f5ee', left: 'url(#hA_L)', right: 'url(#hA_R)', stroke: 'none', sw: 0 } });
Object.assign(DARK.styles, { cliff: { top: '#4a3628', left: '#3a2a1f', right: '#2c2017', stroke: 'none', sw: 0 } });
