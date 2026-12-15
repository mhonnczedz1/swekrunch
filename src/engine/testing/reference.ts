// Runs the reference engine (docs/design/explorations/voxel-engine.js) in a Node VM, for parity tests only.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import vm from 'node:vm';
import type { Item, Point, Rng, ThemeName } from '../core/types.ts';

type RefMaps = Record<'top' | 'left' | 'right', (s: number, t: number) => Point>;

export interface Reference {
  P(x: number, y: number, z: number, u: number): Point;
  f1(n: number): string;
  pts(ps: readonly Point[]): string;
  maps(x: number, y: number, z: number, u: number): RefMaps;
  Q(m: RefMaps['top'], s0: number, t0: number, s1: number, t1: number): string;
  L(m: RefMaps['top'], s0: number, t0: number, s1: number, t1: number, attrs?: string): string;
  LN(a: Point, b: Point, attrs?: string): string;
  DOT(a: Point, r: number, attrs?: string): string;
  WAVE(m: RefMaps['top'], t: number, r: Rng, attrs: string): string;
  rng(x: number, y: number, z: number): Rng;
  depthKey(x: number, y: number, z: number): number;
  robot: (...args: unknown[]) => string;
  placeActor: (...args: unknown[]) => void;
  render: (...args: unknown[]) => void;
  LIGHT: unknown;
  DARK: unknown;
  sky: (...args: unknown[]) => string;
  skyline: (...args: unknown[]) => string;
  /** The `<svg>` of defs the reference inserts into the page, captured. */
  defs: string;
  /** Renders a deep copy of `items` into a stub element. */
  renderStrings(items: readonly Item[], theme: ThemeName | unknown, u: number, o?: object): { viewBox: string; markup: string };
}

let cached: Reference | undefined;

export function loadReference(): Reference {
  if (cached) return cached;
  const src =
    readFileSync(resolve(process.cwd(), 'docs/design/explorations/voxel-engine.js'), 'utf8') +
    '\n;globalThis.__ref = { P, f1, pts, maps, Q, L, LN, DOT, WAVE, rng, depthKey, robot, placeActor, render, LIGHT, DARK, sky, skyline };';
  let defs = '';
  const ctx = vm.createContext({
    document: {
      body: {
        insertAdjacentHTML: (_: string, html: string) => {
          defs = html;
        },
      },
    },
  });
  new vm.Script(src).runInContext(ctx);
  const ref = (ctx as { __ref: Omit<Reference, 'defs' | 'renderStrings'> }).__ref;
  cached = {
    ...ref,
    defs,
    renderStrings(items, theme, u, o = {}) {
      let viewBox = '';
      let markup = '';
      const el = {
        setAttribute: (_: string, v: string) => {
          viewBox = v;
        },
        set innerHTML(v: string) {
          markup = v;
        },
        get innerHTML() {
          return markup;
        },
      };
      const th = typeof theme === 'string' ? (theme === 'dark' ? ref.DARK : ref.LIGHT) : theme;
      ref.render(el, JSON.parse(JSON.stringify(items)), th, u, o);
      return { viewBox, markup };
    },
  };
  return cached;
}
