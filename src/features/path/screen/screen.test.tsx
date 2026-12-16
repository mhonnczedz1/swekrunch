import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { PathResumeBar } from './path-resume-bar';
import { PhoneHeader } from './phone-header';
import type { ResumeTarget } from './resume';
import type { PathUnit } from '../model';
import type { LessonStep } from '../steps';

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

let container: HTMLElement;
let root: Root;
beforeEach(() => {
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});
afterEach(() => {
  act(() => root.unmount());
  container.remove();
});
const render = (ui: React.ReactElement) => act(() => root.render(ui));

describe('PhoneHeader', () => {
  it('renders the logo as the h1 only when heading is set', () => {
    render(<PhoneHeader streak={null} daily={null} heading />);
    expect(container.querySelector('h1')?.textContent).toBe('SWEKrunch');
    render(<PhoneHeader streak={null} daily={null} />);
    expect(container.querySelector('h1')).toBeNull();
    expect(container.textContent).toContain('SWEKrunch');
  });

  it('shows the streak as text, and nothing for null', () => {
    render(<PhoneHeader streak={12} daily={null} />);
    expect(container.querySelector('[data-streak]')?.textContent).toBe('Streak: 12 days');
    render(<PhoneHeader streak={null} daily={null} />);
    expect(container.querySelector('[data-streak]')).toBeNull();
  });

  it('has the compact theme toggle', () => {
    render(<PhoneHeader streak={null} daily={null} />);
    expect(container.querySelector('button')?.textContent).toMatch(/^(Dark|Light)$/);
  });
});

const unit = { id: 'tp', title: 'Two pointers', courseId: 'cp', lessons: [] } as unknown as PathUnit;
const target = (reason: 'resume' | 'next'): ResumeTarget => ({ lessonId: 'tp-2', title: 'Collisions', unit, reason });
const nine: readonly LessonStep[] = Array.from({ length: 9 }, (_, i): LessonStep => ({ id: `s${i + 1}`, kind: 'explain' }));
const flush = () => act(async () => { await Promise.resolve(); await Promise.resolve(); });

describe('PathResumeBar', () => {
  it('renders nothing for a null target', () => {
    render(<PathResumeBar target={null} lastStepId={null} steps={() => Promise.resolve(nine)} />);
    expect(container.querySelector('a')).toBeNull();
  });

  it('is named with the step once the steps resolve', async () => {
    const steps = () => Promise.resolve(nine);
    render(<PathResumeBar target={target('resume')} lastStepId="s6" steps={steps} />);
    expect(container.querySelector('a')?.getAttribute('aria-label')).toBe('Resume Collisions');
    await flush();
    expect(container.querySelector('a')?.getAttribute('aria-label')).toBe('Resume Collisions, step 6 of 9');
  });

  it('stays without the step when the steps fail', async () => {
    const steps = () => Promise.reject(new Error('offline'));
    render(<PathResumeBar target={target('resume')} lastStepId="s6" steps={steps} />);
    await flush();
    expect(container.querySelector('a')?.getAttribute('aria-label')).toBe('Resume Collisions');
  });

  it('names an up next target without loading steps', () => {
    render(<PathResumeBar target={target('next')} lastStepId={null} steps={() => Promise.resolve(nine)} />);
    expect(container.querySelector('a')?.getAttribute('aria-label')).toBe('Start Collisions, up next in Two pointers');
  });
});
