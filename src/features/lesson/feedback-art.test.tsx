import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { expect, test } from 'vitest';
import { FeedbackArt } from './seams';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const items = (tone: 'ok' | 'bad') => {
  const el = document.createElement('div');
  document.body.append(el);
  const root = createRoot(el);
  act(() => root.render(<FeedbackArt tone={tone} />));
  const svg = el.querySelector('svg')!;
  const out = { hidden: svg.getAttribute('aria-hidden'), groups: svg.querySelectorAll(':scope > g[data-k]').length, html: svg.innerHTML };
  act(() => root.unmount());
  el.remove();
  return out;
};

test('ok draws Swek on a built block and bad on an empty lot, both decorative', () => {
  const ok = items('ok');
  const bad = items('bad');
  expect(ok.hidden).toBe('true');
  expect(bad.hidden).toBe('true');
  expect(ok.groups).toBe(2);
  expect(bad.groups).toBe(2);
  expect(ok.html).not.toBe(bad.html);
});
