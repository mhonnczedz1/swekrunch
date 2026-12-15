// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { lessonFixture } from './build/fixture-tree.ts';
import { countWords, lessonTextIssues } from './lesson-text.ts';
import { LessonSchema } from './schema/index.ts';
import type { Lesson } from './schema/index.ts';

const words = (n: number) => Array.from({ length: n }, (_, i) => `word${i}`).join(' ');

/** A valid lesson whose counted text holds exactly `n` words, put in the hook body. */
function lessonWith(n: number, edit?: (lesson: Lesson) => void): Lesson {
  const lesson = LessonSchema.parse(lessonFixture());
  for (const step of lesson.steps) {
    if (step.kind === 'hook') step.body = words(n);
    if (step.kind === 'check') {
      step.body = 'x';
      step.question = 'y';
    }
    if (step.kind === 'example') step.body = 'x';
    if ('title' in step) step.title = 'z';
  }
  edit?.(lesson);
  return lesson;
}

describe('lessonTextIssues', () => {
  it('passes a lesson inside the budget', () => {
    expect(lessonTextIssues(lessonWith(600))).toEqual([]);
    expect(lessonTextIssues(lessonWith(1295))).toEqual([]);
  });

  it('flags a word count outside 600 to 1,300', () => {
    expect(lessonTextIssues(lessonWith(100))).toEqual([expect.stringContaining('word count')]);
    expect(lessonTextIssues(lessonWith(1400))).toEqual([expect.stringContaining('word count')]);
  });

  it('flags step-count and time lines anywhere in the lesson', () => {
    const step = lessonWith(700, (l) => void (l.questions = [{ q: 'Step 2 of 5', a: 'About 12 minutes.' }]));
    const found = lessonTextIssues(step);
    expect(found).toHaveLength(2);
    expect(found[0]).toContain('questions[0].q');
    expect(found[0]).toContain('step-count');
    expect(found[1]).toContain('time line');
  });

  it('flags em and en dashes', () => {
    const em = lessonWith(700, (l) => void (l.questions = [{ q: 'a — b', a: 'a – b' }]));
    expect(lessonTextIssues(em)).toEqual([expect.stringContaining('questions[0].q'), expect.stringContaining('questions[0].a')]);
  });
});

describe('countWords', () => {
  it('skips figure lines, fences, and bare symbols', () => {
    expect(countWords(':::analogy\nOne two three.\n[[figure]]\n:::\n- four')).toBe(4);
    expect(countWords('a = b')).toBe(2);
  });
});
