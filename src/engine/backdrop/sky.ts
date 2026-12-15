import { fmt } from '../core/project.ts';
import { rng } from '../core/rng.ts';

/** The night sky `<svg>`: horizon light, 46 stars, and optionally a moon. Needs the shared defs on the page. */
export function sky(seed: number, moon: boolean): string {
  const r = rng(seed, 11, 5);
  let st = '';
  for (let i = 0; i < 46; i++) {
    const x = r() * 600;
    const y = r() * 170;
    const big = r() > 0.85;
    st += `<circle cx="${fmt(x)}" cy="${fmt(y)}" r="${big ? 1.3 : 0.7}" fill="${big ? '#ffe9c9' : '#ffffff'}" opacity="${fmt(0.35 + r() * 0.6)}"/>`;
  }
  const m = moon
    ? `<circle cx="520" cy="70" r="46" fill="url(#moonLight)"/><circle cx="520" cy="70" r="19" fill="#f3e2bf"/>
    <circle cx="526" cy="64" r="4" fill="#d8bc8a"/><circle cx="513" cy="77" r="5.5" fill="#d8bc8a"/><circle cx="512" cy="62" r="2.4" fill="#d8bc8a"/>`
    : '';
  return `<svg class="sky" viewBox="0 0 600 400" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
    <ellipse cx="300" cy="420" rx="420" ry="170" fill="url(#horizon)"/>${st}${m}</svg>`;
}

/** The night skyline `<svg>`: two building layers and a crane. Needs the shared defs on the page. */
export function skyline(seed: number): string {
  const r = rng(seed, 3, 9);
  let far = '';
  let near = '';
  let lights = '';
  let x = -10;
  while (x < 620) {
    const w = 22 + r() * 40;
    const h = 50 + r() * 95;
    let y = 200;
    const cx = x;
    while (y > 200 - h) {
      const bw = w * (0.7 + r() * 0.3);
      const bh = 8 + r() * 16;
      far += `<rect x="${fmt(cx + (w - bw) / 2 + (r() - 0.5) * 6)}" y="${fmt(y - bh)}" width="${fmt(bw)}" height="${fmt(bh + 1)}"/>`;
      y -= bh;
    }
    if (r() > 0.55) lights += `<circle cx="${fmt(cx + w / 2)}" cy="${fmt(y - 3)}" r="1.6" fill="#ff7a3a" filter="url(#glowAmber)"/>`;
    x += w + r() * 18;
  }
  x = -10;
  while (x < 620) {
    const w = 30 + r() * 50;
    const h = 18 + r() * 50;
    near += `<polygon points="${fmt(x)},200 ${fmt(x + w * 0.15)},${fmt(200 - h)} ${fmt(x + w * 0.55)},${fmt(200 - h - r() * 14)} ${fmt(x + w * 0.85)},${fmt(200 - h * 0.7)} ${fmt(x + w)},200"/>`;
    x += w * 0.8;
  }
  const crane = `<g stroke="#1d1317" stroke-width="3" fill="none"><line x1="470" y1="200" x2="470" y2="58"/><line x1="430" y1="62" x2="560" y2="62"/><line x1="470" y1="58" x2="430" y2="62"/><line x1="470" y1="58" x2="560" y2="62"/><line x1="540" y1="62" x2="540" y2="100" stroke-width="1.5"/></g><rect x="532" y="100" width="16" height="12" fill="#1d1317"/><circle cx="560" cy="60" r="2" fill="#ff5a3a" filter="url(#glowAmber)"/>`;
  return `<svg class="skyline" viewBox="0 0 600 200" preserveAspectRatio="xMidYMax slice" aria-hidden="true">${crane}<g fill="#22161b">${far}</g>${lights}<g fill="#140d10">${near}</g></svg>`;
}
