import { describe, expect, it } from 'vitest';
import { content } from '@/content';

describe('real content rules', () => {
  it('loadRules returns a rule for each Hash Maps lesson, with text and a lesson in the catalog', async () => {
    const rules = await content.loadRules();
    const byLesson = new Map(rules.map((r) => [r.lessonId, r]));
    for (const lesson of ['how-hashing-works', 'collisions-and-load-factor', 'sets-counting-and-grouping']) {
      const rule = byLesson.get(lesson);
      expect(rule, lesson).toBeDefined();
      expect(rule!.text.length).toBeGreaterThan(0);
      expect(content.getLesson(lesson)?.title).toBeTruthy();
    }
    expect(new Set(rules.map((r) => r.id)).size).toBe(rules.length);
    expect(rules.find((r) => r.id === 'resize-at-three-quarters')?.text).toBe('More than about 3/4 full? Grow the table.');
  });
});
