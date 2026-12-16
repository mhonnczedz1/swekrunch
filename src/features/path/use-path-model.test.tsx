import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ViewResult } from '@/store';
import type { PathModel } from './model';
import { fixtureContent, lessonsFixture } from './testing/fixtures';
import { usePathModel } from './use-path-model';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let view: ViewResult<'lessons'> | undefined;
vi.mock('@/store/hooks', () => ({ useView: () => view }));

const content = fixtureContent();
const seen: (PathModel | undefined)[] = [];

function Probe() {
  seen.push(usePathModel(content));
  return null;
}

let container: HTMLElement;
let root: Root;
beforeEach(() => {
  seen.length = 0;
  view = undefined;
  container = document.createElement('div');
  root = createRoot(container);
});
afterEach(() => act(() => root.unmount()));

const view_ = (events: Parameters<typeof lessonsFixture>[0]) => lessonsFixture(events) as unknown as ViewResult<'lessons'>;

describe('usePathModel', () => {
  it('is undefined until the view answers', () => {
    act(() => root.render(<Probe />));
    expect(seen.at(-1)).toBeUndefined();
  });

  it('builds a model whose units follow the catalog', () => {
    view = view_([]);
    act(() => root.render(<Probe />));
    const model = seen.at(-1)!;
    const catalogUnits = content.catalog.courses
      .flatMap((c) => content.unitsOf(c.id))
      .filter((u) => content.lessonsOf(u.id).length > 0)
      .map((u) => u.id);
    expect(catalogUnits.length).toBeGreaterThan(0);
    expect(model.units.map((u) => u.id)).toEqual(catalogUnits);
  });

  it('keeps the model for the same view and builds a new one for a new view', () => {
    view = view_([]);
    act(() => root.render(<Probe />));
    act(() => root.render(<Probe />));
    const [a, b] = seen.slice(-2);
    expect(a).toBe(b);
    view = view_([]);
    act(() => root.render(<Probe />));
    expect(seen.at(-1)).not.toBe(a);
  });
});
