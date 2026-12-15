import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { useLessonSteps } from './use-lesson-steps';
import type { LessonStep, StepsLookup } from './steps';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLElement;
let root: Root;
let seen: (readonly LessonStep[] | null | undefined)[];

function Probe({ id, lookup }: { id: string | null; lookup: StepsLookup }) {
  const steps = useLessonSteps(id, lookup);
  seen.push(steps);
  return <p>{steps === undefined ? 'loading' : steps === null ? 'none' : steps.map((s) => s.id).join(',')}</p>;
}

beforeEach(() => {
  seen = [];
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});

const steps = (...ids: string[]): LessonStep[] => ids.map((id) => ({ id, kind: 'hook' as const }));
function deferred<T>() {
  let resolve!: (v: T) => void;
  const promise = new Promise<T>((r) => (resolve = r));
  return { promise, resolve };
}

test('undefined while pending, then the steps', async () => {
  const d = deferred<readonly LessonStep[]>();
  const lookup: StepsLookup = () => d.promise;
  await act(async () => root.render(<Probe id="p1" lookup={lookup} />));
  expect(container.textContent).toBe('loading');
  await act(async () => d.resolve(steps('a', 'b')));
  expect(container.textContent).toBe('a,b');
});

test('null when the lookup rejects', async () => {
  const lookup: StepsLookup = () => Promise.reject(new Error('offline'));
  await act(async () => root.render(<Probe id="r1" lookup={lookup} />));
  expect(container.textContent).toBe('none');
});

test('null for a null id, and the lookup is never called', async () => {
  const lookup = vi.fn<StepsLookup>();
  await act(async () => root.render(<Probe id={null} lookup={lookup} />));
  expect(container.textContent).toBe('none');
  expect(lookup).not.toHaveBeenCalled();
});

test('a stale answer for an earlier id is ignored', async () => {
  const a = deferred<readonly LessonStep[]>();
  const b = deferred<readonly LessonStep[]>();
  const lookup: StepsLookup = (id) => (id === 'sa' ? a.promise : b.promise);
  await act(async () => root.render(<Probe id="sa" lookup={lookup} />));
  await act(async () => root.render(<Probe id="sb" lookup={lookup} />));
  await act(async () => b.resolve(steps('b1')));
  expect(container.textContent).toBe('b1');
  await act(async () => a.resolve(steps('a1')));
  expect(container.textContent).toBe('b1');
});

test('one lookup per id across c1, c2, c1', async () => {
  const lookup = vi.fn<StepsLookup>(() => Promise.resolve(steps('x')));
  await act(async () => root.render(<Probe id="c1" lookup={lookup} />));
  await act(async () => root.render(<Probe id="c2" lookup={lookup} />));
  await act(async () => root.render(<Probe id="c1" lookup={lookup} />));
  expect(container.textContent).toBe('x');
  expect(lookup.mock.calls.filter(([id]) => id === 'c1')).toHaveLength(1);
});

test('a rejected lookup is retried on a later mount', async () => {
  const lookup = vi
    .fn<StepsLookup>()
    .mockRejectedValueOnce(new Error('offline'))
    .mockResolvedValueOnce(steps('ok'));
  await act(async () => root.render(<Probe id="rt1" lookup={lookup} />));
  expect(container.textContent).toBe('none');
  act(() => root.unmount());
  root = createRoot(container);
  await act(async () => root.render(<Probe id="rt1" lookup={lookup} />));
  expect(container.textContent).toBe('ok');
  expect(lookup).toHaveBeenCalledTimes(2);
});

test('a stable lookup does not re-render endlessly', async () => {
  const lookup: StepsLookup = () => Promise.resolve(steps('s'));
  await act(async () => root.render(<Probe id="st1" lookup={lookup} />));
  await act(async () => {
    await Promise.resolve();
  });
  expect(container.textContent).toBe('s');
  expect(seen.length).toBeLessThanOrEqual(4);
});

test('moving from an id with steps to null returns null and drops a late answer', async () => {
  const d = deferred<readonly LessonStep[]>();
  const lookup: StepsLookup = () => d.promise;
  await act(async () => root.render(<Probe id="n1" lookup={lookup} />));
  expect(container.textContent).toBe('loading');
  await act(async () => root.render(<Probe id={null} lookup={lookup} />));
  expect(container.textContent).toBe('none');
  seen.length = 0;
  await act(async () => d.resolve(steps('late')));
  expect(container.textContent).toBe('none');
  expect(seen.every((v) => v === null)).toBe(true);
});

test('from an id that already has steps to null returns null', async () => {
  const lookup: StepsLookup = () => Promise.resolve(steps('h'));
  await act(async () => root.render(<Probe id="n2" lookup={lookup} />));
  expect(container.textContent).toBe('h');
  await act(async () => root.render(<Probe id={null} lookup={lookup} />));
  expect(container.textContent).toBe('none');
});
