// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { loadReference } from '../testing/reference.ts';
import { dot, edge, faceMaps, fmt, line, points, project, quad, wave } from './project.ts';
import { rng } from './rng.ts';

const ref = loadReference();
const XY = [-3, 0, 2.15, 29];
const Z = [-1, 0, 1.4, 12];
const U = [18, 30, 58];

const EXPORTS = [
  'ACTOR_BIAS', 'DARK', 'DEFS_ID', 'DEFS_SVG', 'LIGHT', 'SPECIAL_KEYS', 'STYLE_KEYS', 'THEMES', 'actorKey', 'actorSlot',
  'cullHidden', 'depthKey', 'dot', 'edge', 'faceMaps', 'cachedRender', 'escapeXml', 'fmt', 'footY', 'hopHeight', 'hopPoint', 'line', 'points', 'project', 'quad',
  'referenceSquash', 'render', 'rng', 'robot', 'sky', 'skyline', 'sortByDepth', 'squashTransform', 'toElementPoint', 'toSvgString', 'wave',
].sort();

describe('projection and geometry parity with the reference', () => {
  it('matches project, faceMaps, quad, edge, line, dot, points', () => {
    for (const x of XY) for (const y of XY) for (const z of Z) for (const u of U) {
      expect(project(x, y, z, u)).toEqual(ref.P(x, y, z, u));
      const m = faceMaps(x, y, z, u);
      const rm = ref.maps(x, y, z, u);
      for (const face of ['top', 'left', 'right'] as const) {
        expect(m[face](0.3, 0.7)).toEqual(rm[face](0.3, 0.7));
        expect(quad(m[face], 0.1, 0.2, 0.9, 0.8)).toBe(ref.Q(rm[face], 0.1, 0.2, 0.9, 0.8));
        expect(edge(m[face], 0.1, 0.2, 0.9, 0.8, 'a="b"')).toBe(ref.L(rm[face], 0.1, 0.2, 0.9, 0.8, 'a="b"'));
      }
      const a = project(x, y, z, u);
      const b = project(z, x, y, u);
      expect(line(a, b, 'k="v"')).toBe(ref.LN(a, b, 'k="v"'));
      expect(line(a, b)).toBe(ref.LN(a, b));
      expect(dot(a, u * 0.08, 'k="v"')).toBe(ref.DOT(a, u * 0.08, 'k="v"'));
      expect(points([a, b])).toBe(ref.pts([a, b]));
    }
  });

  it('fmt keeps -0.0 like the reference', () => {
    expect(fmt(-0.04)).toBe('-0.0');
    expect(fmt(-0.04)).toBe(ref.f1(-0.04));
  });

  it('wave equals WAVE with a fresh rng on each side', () => {
    const m = faceMaps(2, 1, 8, 30);
    const rm = ref.maps(2, 1, 8, 30);
    expect(wave(m.top, 0.4, rng(2, 1, 8), 'stroke="x"')).toBe(ref.WAVE(rm.top, 0.4, ref.rng(2, 1, 8), 'stroke="x"'));
  });

  it.each([
    [0, 0, 7],
    [2.15, 1.15, 8],
    [0, 0, 6],
    [29, 29, 47],
    [-3, 5, 6],
  ])('rng(%s, %s, %s) matches the reference for 20 values', (x, y, z) => {
    const a = rng(x, y, z);
    const b = ref.rng(x, y, z);
    for (let i = 0; i < 20; i++) expect(a()).toBe(b());
  });
});

describe('public exports', () => {
  it('are DOM-free and match the list', async () => {
    expect(typeof document).toBe('undefined');
    const mod = await import('@/engine');
    expect(Object.keys(mod).sort()).toEqual(EXPORTS);
  });
});
