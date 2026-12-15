import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it } from 'vitest';
import { StepProgress } from './step-progress';

describe('StepProgress', () => {
  it('renders nothing for zero steps', () => {
    expect(renderToStaticMarkup(<StepProgress steps={[]} label="Lesson progress" />)).toBe('');
  });
  it('renders one item per step', () => {
    const html = renderToStaticMarkup(<StepProgress steps={[{ id: 'a', label: 'Hook', state: 'now' }]} label="P" />);
    expect(html).toContain('<li');
  });
});
