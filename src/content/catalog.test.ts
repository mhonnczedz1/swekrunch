import { describe, expect, it } from 'vitest';
import { listCourseParams, listLessonParams, listMockParams, listUnitParams } from './catalog';

describe('catalog stub', () => {
  it('lists the one course', () => {
    expect(listCourseParams()).toEqual([{ course: 'data-structures' }]);
  });

  it('lists the one unit', () => {
    expect(listUnitParams()).toEqual([{ course: 'data-structures', unit: 'hash-maps' }]);
  });

  it('lists the one lesson', () => {
    expect(listLessonParams()).toEqual([
      { course: 'data-structures', unit: 'hash-maps', lesson: 'collisions-and-load-factor' },
    ]);
  });

  it('lists the one mock', () => {
    expect(listMockParams()).toEqual([{ mock: 'url-shortener' }]);
  });
});
