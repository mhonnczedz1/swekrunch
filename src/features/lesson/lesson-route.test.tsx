import { describe, expect, it } from 'vitest';
import { content } from '@/content';
import { lessonHref } from '../links';
import { exitTarget } from './lesson-route';

describe('exitTarget', () => {
  it('goes home when there is no history, back otherwise', () => {
    expect(exitTarget(1)).toBe('home');
    expect(exitTarget(0)).toBe('home');
    expect(exitTarget(3)).toBe('back');
  });
});

describe('lessonHref', () => {
  it('builds /learn/<course>/<unit>/<lesson>', () => {
    expect(lessonHref({ courseId: 'c', unitId: 'u', id: 'l' })).toBe('/learn/c/u/l');
  });
  it('matches the real Collisions lesson route', () => {
    const l = content.getLesson('collisions-and-load-factor')!;
    expect(lessonHref(l)).toBe('/learn/data-structures/hash-maps/collisions-and-load-factor');
  });
});
