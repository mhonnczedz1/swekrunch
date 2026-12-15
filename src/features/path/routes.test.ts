// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { diagnosticHref, lessonHref, reviewHref } from './routes';

const unit = { courseId: 'ds', id: 'hash-maps' };

describe('routes', () => {
  it('builds the lesson, diagnostic, and review hrefs', () => {
    expect(lessonHref(unit, 'hm-1')).toBe('/learn/ds/hash-maps/hm-1');
    expect(diagnosticHref(unit)).toBe('/diagnostic/ds/hash-maps');
    expect(reviewHref('hm-1')).toBe('/review?lesson=hm-1');
  });

  it('encodes each part', () => {
    expect(lessonHref({ courseId: 'a b', id: 'c/d' }, 'e f')).toBe('/learn/a%20b/c%2Fd/e%20f');
    expect(diagnosticHref({ courseId: 'a b', id: 'c' })).toBe('/diagnostic/a%20b/c');
    expect(reviewHref('e f&g')).toBe('/review?lesson=e%20f%26g');
  });
});
