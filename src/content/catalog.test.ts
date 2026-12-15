import { describe, expect, it } from 'vitest';
import { listCourseParams, listLessonParams, listMockParams, listUnitParams } from './catalog';
import { content } from './index';

describe('catalog', () => {
  it('lists the course', () => {
    expect(listCourseParams()).toEqual([{ course: 'data-structures' }]);
  });

  it('lists the unit', () => {
    expect(listUnitParams()).toEqual([{ course: 'data-structures', unit: 'hash-maps' }]);
  });

  it('lists the lessons in path order', () => {
    expect(listLessonParams()).toEqual(
      ['how-hashing-works', 'collisions-and-load-factor', 'sets-counting-and-grouping'].map((lesson) => ({
        course: 'data-structures',
        unit: 'hash-maps',
        lesson,
      })),
    );
  });

  it('lists no mocks yet', () => {
    expect(listMockParams()).toEqual([]);
  });

  it('loads the reference lesson with its 9 steps', async () => {
    expect((await content.loadLesson('collisions-and-load-factor')).steps).toHaveLength(9);
  });
});
