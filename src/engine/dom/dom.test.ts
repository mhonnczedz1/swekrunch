import { beforeEach, describe, expect, it, vi } from 'vitest';
import { actorSlot } from '../core/depth.ts';
import { render } from '../core/render.ts';
import { squashTransform } from '../core/hop.ts';
import { FIXTURES } from '../testing/fixtures.ts';
import { loadReference } from '../testing/reference.ts';
import { LIGHT } from '../themes/index.ts';
import { ensureDefs, placeActor } from './index.ts';
import type { Vec3 } from '../core/types.ts';

const NS = 'http://www.w3.org/2000/svg';
const ref = loadReference();

function sceneSvg(): { svg: SVGSVGElement; keys: readonly number[] } {
  const fixture = FIXTURES.find((f) => f.name === 'finish')!;
  const { scene } = fixture.build({ port: LIGHT, ref: LIGHT });
  const result = render({ ...scene, items: scene.items.filter((it) => it.t !== 'robot') }, LIGHT);
  const svg = document.createElementNS(NS, 'svg') as SVGSVGElement;
  svg.innerHTML = result.markup;
  document.body.append(svg);
  return { svg, keys: result.keys };
}
const actor = (): SVGGElement => document.createElementNS(NS, 'g') as SVGGElement;
const index = (svg: SVGSVGElement, g: Element): number =>
  Array.from(svg.children).filter((c) => c.matches('g[data-k]')).findIndex((c) => c === g);
const before = (svg: SVGSVGElement, g: Element): number =>
  Array.from(svg.children).slice(0, Array.from(svg.children).indexOf(g)).filter((c) => c.matches('g[data-k]') && c !== g).length;

beforeEach(() => {
  document.body.innerHTML = '';
});

describe('placeActor', () => {
  it('slots the actor at actorSlot among the data-k siblings', () => {
    const { svg, keys } = sceneSvg();
    const g = actor();
    placeActor(svg, g, [0, 1, 2], 40);
    expect(before(svg, g)).toBe(actorSlot(keys, [0, 1, 2]));
  });

  it('puts the actor after a tied key (Review focus 1)', () => {
    const svg = document.createElementNS(NS, 'svg') as SVGSVGElement;
    svg.innerHTML = '<g data-k="1.0000"></g><g data-k="2.0025"></g><g data-k="3.0000"></g>';
    const g = actor();
    placeActor(svg, g, [0, 0, 2], 40);
    expect(Array.from(svg.children).indexOf(g)).toBe(2);
  });

  it('sets the transform, with an optional extra', () => {
    const { svg } = sceneSvg();
    const g = actor();
    placeActor(svg, g, [1, 0, 0], 30);
    expect(g.getAttribute('transform')).toBe('translate(26.0,15.0)');
    placeActor(svg, g, [1, 0, 0], 30, squashTransform(30, 0.92));
    expect(g.getAttribute('transform')).toBe('translate(26.0,15.0) translate(0,15.0) scale(1.0,0.920) translate(0,-15.0)');
  });

  it('does not move the actor again when it is already in place', () => {
    const { svg } = sceneSvg();
    const g = actor();
    placeActor(svg, g, [1, 1, 1], 30);
    const spy = vi.spyOn(svg, 'insertBefore');
    placeActor(svg, g, [1, 1, 1], 30);
    expect(spy).not.toHaveBeenCalled();
  });

  it('matches the reference placeActor on 20 positions, some fractional', () => {
    const positions: Vec3[] = [];
    for (let i = 0; i < 20; i++) positions.push([(i % 4) + (i % 3 === 0 ? 0.15 : 0), (i % 3) + (i % 5 === 0 ? 0.5 : 0), i % 4]);
    const a = sceneSvg();
    const b = sceneSvg();
    const ga = actor();
    const gb = actor();
    for (const p of positions) {
      placeActor(a.svg, ga, p, 40);
      ref.placeActor(b.svg, gb, p[0], p[1], p[2], 40);
      expect(index(a.svg, ga), String(p)).toBe(index(b.svg, gb));
      expect(ga.getAttribute('transform')).toBe(gb.getAttribute('transform'));
    }
  });
});

describe('ensureDefs', () => {
  it('inserts the defs once', () => {
    ensureDefs(document);
    ensureDefs(document);
    expect(document.querySelectorAll('#swk-voxel-defs')).toHaveLength(1);
    expect(document.querySelector('#swk-voxel-defs pattern#hA_L')).not.toBeNull();
    expect(document.body.firstElementChild?.id).toBe('swk-voxel-defs');
  });

  it('defaults to the global document, read at call time', () => {
    ensureDefs();
    expect(document.getElementById('swk-voxel-defs')).not.toBeNull();
  });
});

describe('public path', () => {
  it('exports exactly ensureDefs and placeActor', async () => {
    expect(Object.keys(await import('@/engine/dom')).sort()).toEqual(['ensureDefs', 'placeActor']);
  });
});
