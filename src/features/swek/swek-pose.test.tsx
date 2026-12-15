import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { THEMES, render } from '@/engine';
import { feedbackScene } from './poses';
import type { FeedbackOutcome } from './poses';
import { SwekPose } from './swek-pose';
import styles from './swek-pose.module.css';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLElement;
let root: Root | null;
beforeEach(() => {
  document.head.querySelectorAll('style[data-test]').forEach((s) => s.remove());
  document.body.innerHTML = '';
  delete document.documentElement.dataset.theme;
  container = document.createElement('div');
  document.body.append(container);
  root = null;
});
afterEach(() => {
  if (root) act(() => root!.unmount());
});

const mount = (outcome: FeedbackOutcome): void => {
  root = createRoot(container);
  act(() => root!.render(<SwekPose outcome={outcome} />));
};
const svg = (): SVGSVGElement => container.querySelector('svg')!;
/** The engine's markup string, parsed and re-serialised the way the DOM holds it. */
const parsed = (markup: string): string => {
  const el = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  el.innerHTML = markup;
  return el.innerHTML;
};

describe('SwekPose', () => {
  it('server-renders an svg with no polygons', () => {
    const html = renderToString(<SwekPose outcome="right" />);
    expect(html).toContain('<svg');
    expect(html).not.toContain('<polygon');
  });

  it.each<FeedbackOutcome>(['right', 'wrong'])('mounts the %s pose, hidden from assistive tech', (o) => {
    mount(o);
    expect(svg().getAttribute('aria-hidden')).toBe('true');
    expect(svg().getAttribute('role')).toBeNull();
    expect(svg().querySelectorAll(':scope > g[data-k]')).toHaveLength(2);
    expect(svg().innerHTML).toContain(parsed(render(feedbackScene(o), THEMES.light).markup));
  });

  it('re-renders with the dark robot when the theme switches', async () => {
    mount('right');
    expect(svg().innerHTML).not.toContain('#4fc0b6');
    await act(async () => {
      document.documentElement.dataset.theme = 'dark';
      await Promise.resolve();
    });
    expect(svg().innerHTML).toContain('#4fc0b6');
    expect(svg().innerHTML).toContain(parsed(render(feedbackScene('right'), THEMES.dark).markup));
  });

  it('fills a 72px square parent', () => {
    const css = readFileSync(join(process.cwd(), 'src/features/swek/swek-pose.module.css'), 'utf8').replaceAll('.pose', `.${styles.pose}`);
    const style = document.createElement('style');
    style.dataset.test = '';
    style.textContent = css;
    document.head.append(style);
    container.style.width = '72px';
    container.style.height = '72px';
    mount('wrong');
    const cs = getComputedStyle(svg());
    expect(cs.width).toBe('100%');
    expect(cs.height).toBe('100%');
    expect(cs.display).toBe('block');
  });
});
