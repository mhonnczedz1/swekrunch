import { depthKey, sortByDepth } from './depth.ts';
import { fmt, faceMaps, points, project } from './project.ts';
import { rng } from './rng.ts';
import { robot } from './robot.ts';
import type { Point, RenderLayers, RenderResult, Scene, SpecialKey, Theme, Tracker } from './types.ts';

export const escapeXml = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** Renders a scene to a viewBox, markup, and the sorted depth keys. Pure: touches no DOM and never mutates `scene.items`. */
export function render(scene: Scene, theme: Theme, layers: RenderLayers = {}): RenderResult {
  const { u } = scene;
  const b = [Infinity, Infinity, -Infinity, -Infinity];
  const track: Tracker = (ps) => {
    for (const [x, y] of ps) {
      b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y);
    }
  };
  const keys: number[] = [];
  const groups: string[] = [];
  for (const it of sortByDepth(scene.items)) {
    const key = depthKey(it.x, it.y, it.z);
    keys.push(key);
    let body: string;
    if (it.t === 'robot') body = robot(it, u, theme.robot, track);
    else if (Object.hasOwn(theme.special, it.t)) body = theme.special[it.t as SpecialKey](it, u, track);
    else if (Object.hasOwn(theme.styles, it.t)) {
      const s = theme.styles[it.t as keyof Theme['styles']];
      const M = faceMaps(it.x, it.y, it.z, u);
      const r = rng(it.x, it.y, it.z + 7);
      const T = [M.top(0, 0), M.top(1, 0), M.top(1, 1), M.top(0, 1)];
      const Lf = [M.left(0, 0), M.left(1, 0), M.left(1, 1), M.left(0, 1)];
      const Rf = [M.right(0, 0), M.right(1, 0), M.right(1, 1), M.right(0, 1)];
      track(T); track(Lf); track(Rf);
      const a = `stroke="${s.stroke || 'none'}" stroke-width="${s.sw ?? 1}" ${s.dash ? `stroke-dasharray="${s.dash}"` : ''} stroke-linejoin="round"`;
      const faces = `<polygon points="${points(Lf)}" fill="${s.left}"/><polygon points="${points(Rf)}" fill="${s.right}"/><polygon points="${points(T)}" fill="${s.top}"/>`;
      body = `<g ${s.op ? `opacity="${s.op}"` : ''}>${s.texUnder ? `<g>${faces}</g>${s.texUnder(M, r, u, it)}<g ${a} fill="none">${faces.replace(/fill="[^"]*"/g, 'fill="none"')}</g>` : `<g ${a}>${faces}</g>`}${s.tex ? s.tex(M, r, u, it) : ''}</g>`;
    } else throw new Error(`Unknown item type "${it.t}" in theme "${theme.name}"`);
    groups.push(`<g data-k="${key.toFixed(4)}"${it.id === undefined ? '' : ` data-id="${escapeXml(it.id)}"`}>${body}</g>`);
  }
  for (const [x, y, z] of scene.bounds ?? []) track([project(x, y, z, u)]);
  const under = layers.under ? layers.under(u) : '';
  const over = layers.over ? layers.over(u, track) : '';
  let tags = '';
  for (const tg of scene.tags ?? []) {
    const [tx, ty] = project(tg.x + 0.5, tg.y + 0.5, tg.z, u);
    const ly = ty - u * 1.5;
    const w = tg.text.length * theme.tag.cw + 18;
    track([[tx - 10, ly - 24], [tx + w, ly + 4]] as Point[]);
    tags += theme.tag.draw(tx, ty, ly, w, escapeXml(tg.text));
  }
  if (b[0] === Infinity) { b[0] = 0; b[1] = 0; b[2] = 0; b[3] = 0; }
  const pad = u * (scene.pad ?? 0.5);
  const box = [b[0] - pad, b[1] - pad, b[2] - b[0] + 2 * pad, b[3] - b[1] + 2 * pad].map((n) => fmt(n));
  return {
    viewBox: { x: Number(box[0]), y: Number(box[1]), w: Number(box[2]), h: Number(box[3]) },
    viewBoxAttr: box.join(' '),
    markup: under + groups.join('') + over + tags,
    keys,
  };
}

const NO_LAYERS: RenderLayers = {};
const cache = new WeakMap<Scene, WeakMap<Theme, WeakMap<RenderLayers, RenderResult>>>();

/** `render`, memoized per (scene, theme, layers) object. Callers keep those objects stable to hit the cache. */
export function cachedRender(scene: Scene, theme: Theme, layers?: RenderLayers): RenderResult {
  const key = layers ?? NO_LAYERS;
  let byTheme = cache.get(scene);
  if (!byTheme) cache.set(scene, (byTheme = new WeakMap()));
  let byLayers = byTheme.get(theme);
  if (!byLayers) byTheme.set(theme, (byLayers = new WeakMap()));
  let hit = byLayers.get(key);
  if (!hit) byLayers.set(key, (hit = render(scene, theme, layers)));
  return hit;
}
