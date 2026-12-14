// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { IdSchema } from './common.ts';
import { LessonSchema, PoolQuestionSchema, WorkshopStepSchema } from './lesson.ts';
import { UnitSchema } from './structure.ts';
import { MockExerciseSchema } from './mock.ts';
import { RetiredSchema } from './meta.ts';
import { SourceSchema } from './common.ts';
import { STEP_KINDS, StepSchema } from './lesson.ts';

const fig = { name: 'coats', caption: 'Fig. 1 · Coats on pegs.' };
const opt = (id: string) => ({ id, text: `Option ${id}`, why: `Because ${id}.` });
const options = ['a', 'b', 'c', 'd'].map(opt);

const hook = { id: 'hook', kind: 'hook', title: 'A hook', body: 'Body.', figure: fig };
const explain = { id: 'explain', kind: 'explain', title: 'Explain', body: 'Body.', figure: fig };
const check = {
  id: 'check-1',
  kind: 'check',
  question: 'Which one?',
  body: 'Body.',
  figure: fig,
  options,
  answer: 'b',
  again: { question: 'Again?', options, answer: 'a' },
  hints: ['One.', 'Two.'],
  concept: 'load-factor',
  difficulty: 2,
};
const rule = { id: 'rule-1', kind: 'rule', text: 'Resize at three quarters.' };

function lesson(steps: unknown[], extra: Record<string, unknown> = {}) {
  return {
    id: 'collisions',
    title: 'Collisions',
    sources: [{ title: 'A source', url: 'https://example.com/a' }],
    concepts: [{ id: 'load-factor', title: 'Load factor' }],
    steps,
    ...extra,
  };
}

const minimal = () => lesson([hook, check, rule]);

function paths(result: { success: boolean; error?: { issues: { path: PropertyKey[] }[] } }) {
  return result.error?.issues.map((i) => i.path) ?? [];
}

describe('lesson', () => {
  it('parses a minimal lesson and applies defaults', () => {
    const r = LessonSchema.parse(minimal());
    expect(r.pool).toEqual([]);
    expect(r.questions).toEqual([]);
    const ruleStep = r.steps[2];
    expect(ruleStep?.kind === 'rule' && ruleStep.spot).toBe(false);
    const checkStep = r.steps[1];
    expect(checkStep?.kind === 'check' && checkStep.format).toBe('choice');
  });

  it('parses build and workshop steps without a figure', () => {
    const build = {
      id: 'build-1',
      kind: 'build',
      body: 'Order these.',
      puzzle: {
        prompt: 'Order.',
        blocks: [
          { id: 'a', text: 'one' },
          { id: 'b', text: 'two' },
        ],
        rules: [{ type: 'first', block: 'a', why: 'a is first.' }],
        answer: ['a', 'b'],
        hints: ['One.', 'Two.'],
      },
    };
    const workshop = { id: 'ws', kind: 'workshop', title: 'Try it', body: 'Go.', tool: 'research' };
    const r = LessonSchema.parse(lesson([hook, build, workshop, rule]));
    const b = r.steps[1];
    expect(b?.kind === 'build' && b.puzzle.blocks[0]?.indent).toBe(0);
  });

  it('fails a hook with no figure, at the figure field', () => {
    const noFigure: Record<string, unknown> = { ...hook };
    delete noFigure.figure;
    const r = LessonSchema.safeParse(lesson([noFigure, check, rule]));
    expect(paths(r)).toContainEqual(['steps', 0, 'figure']);
  });

  it('fails a figure with no caption', () => {
    const r = LessonSchema.safeParse(lesson([{ ...hook, figure: { name: 'coats' } }, check, rule]));
    expect(paths(r)).toContainEqual(['steps', 0, 'figure', 'caption']);
  });

  it('fails an unknown kind at the kind field', () => {
    const r = LessonSchema.safeParse(lesson([hook, { ...explain, kind: 'explian' }, check, rule]));
    expect(paths(r)).toContainEqual(['steps', 1, 'kind']);
  });

  it('fails an unknown key with unrecognized_keys', () => {
    const { figure, ...rest } = explain;
    const r = LessonSchema.safeParse(lesson([hook, { ...rest, figur: figure }, check, rule]));
    expect(r.success).toBe(false);
    expect(r.error?.issues.some((i) => i.code === 'unrecognized_keys')).toBe(true);
  });

  it('fails a check answer that is not an option id, at the answer field', () => {
    const r = LessonSchema.safeParse(lesson([hook, explain, { ...check, answer: 'e' }, rule]));
    expect(paths(r)).toContainEqual(['steps', 2, 'answer']);
  });

  it('fails an again variant whose answer is not an option id', () => {
    const again = { ...check.again, answer: 'z' };
    const r = LessonSchema.safeParse(lesson([hook, explain, { ...check, again }, rule]));
    expect(paths(r)).toContainEqual(['steps', 2, 'again', 'answer']);
  });

  it('fails duplicate option ids', () => {
    const dup = [opt('a'), opt('a'), opt('c')];
    const r = LessonSchema.safeParse(lesson([hook, explain, { ...check, options: dup, answer: 'a' }, rule]));
    expect(r.success).toBe(false);
    expect(paths(r).some((p) => p[2] === 'options')).toBe(true);
  });

  it('fails three hints', () => {
    const r = LessonSchema.safeParse(lesson([hook, explain, { ...check, hints: ['1', '2', '3'] }, rule]));
    expect(paths(r)).toContainEqual(['steps', 2, 'hints']);
  });

  it('fails difficulty 4', () => {
    const r = LessonSchema.safeParse(lesson([hook, explain, { ...check, difficulty: 4 }, rule]));
    expect(paths(r)).toContainEqual(['steps', 2, 'difficulty']);
  });

  it('fails Bad_ID and the reserved id all', () => {
    expect(LessonSchema.safeParse({ ...minimal(), id: 'Bad_ID' }).success).toBe(false);
    expect(LessonSchema.safeParse({ ...minimal(), id: 'all' }).success).toBe(false);
    expect(IdSchema.safeParse('a'.repeat(65)).success).toBe(false);
    expect(IdSchema.safeParse('resize-at-three-quarters').success).toBe(true);
  });
});

describe('questions', () => {
  const base = { id: 'q-1', question: 'Which?', concept: 'load-factor', difficulty: 1 };

  it('treats a pool question with no format as choice', () => {
    const r = PoolQuestionSchema.parse({ ...base, options, answer: 'c' });
    expect(r.format).toBe('choice');
  });

  it('fails truefalse with a string answer, at the answer field', () => {
    const r = PoolQuestionSchema.safeParse({ ...base, format: 'truefalse', answer: 'yes', why: 'Because.' });
    expect(paths(r)).toContainEqual(['answer']);
  });

  const pairs = (rights: string[]) => rights.map((right, i) => ({ left: `Left ${i}`, right }));

  it('accepts a match with three pairs', () => {
    const r = PoolQuestionSchema.safeParse({ ...base, format: 'match', pairs: pairs(['x', 'y', 'z']), why: 'Because.' });
    expect(r.success).toBe(true);
  });

  it('fails a match with two pairs', () => {
    const r = PoolQuestionSchema.safeParse({ ...base, format: 'match', pairs: pairs(['x', 'y']), why: 'Because.' });
    expect(paths(r)).toContainEqual(['pairs']);
  });

  it('fails a match that repeats a right side', () => {
    const r = PoolQuestionSchema.safeParse({ ...base, format: 'match', pairs: pairs(['x', 'y', 'x']), why: 'Because.' });
    expect(r.success).toBe(false);
    expect(paths(r)).toContainEqual(['pairs', 2, 'right']);
  });

  it('fails a choice with two options', () => {
    const r = PoolQuestionSchema.safeParse({ ...base, options: options.slice(0, 2), answer: 'a' });
    expect(paths(r)).toContainEqual(['options']);
  });
});

describe('workshop', () => {
  const ws = { id: 'ws', kind: 'workshop', title: 'Try it', body: 'Go.' };

  it('requires ref for mock', () => {
    const r = WorkshopStepSchema.safeParse({ ...ws, tool: 'mock' });
    expect(paths(r)).toContainEqual(['ref']);
  });

  it('requires a story theme for stories', () => {
    expect(WorkshopStepSchema.safeParse({ ...ws, tool: 'stories', ref: 'courage' }).success).toBe(false);
    expect(WorkshopStepSchema.safeParse({ ...ws, tool: 'stories', ref: 'conflict' }).success).toBe(true);
  });

  it('allows research with no ref only', () => {
    expect(WorkshopStepSchema.safeParse({ ...ws, tool: 'research' }).success).toBe(true);
    expect(WorkshopStepSchema.safeParse({ ...ws, tool: 'research', ref: 'x' }).success).toBe(false);
  });
});

describe('unit', () => {
  const unit = { id: 'hashing', title: 'Hashing', lessons: ['collisions'] };

  it('fails a diagnostic pass mark above the question count', () => {
    const r = UnitSchema.safeParse({ ...unit, diagnostic: { questions: 10, pass: 11 } });
    expect(paths(r)).toContainEqual(['diagnostic', 'pass']);
  });

  it('defaults the diagnostic', () => {
    expect(UnitSchema.parse(unit).diagnostic).toEqual({ questions: 10, pass: 9 });
  });
});

describe('mock and meta', () => {
  it('fails a pick exercise with min above max', () => {
    const pick = {
      type: 'pick',
      prompt: 'Pick.',
      options: ['a', 'b', 'c'].map((id) => ({ ...opt(id), correct: id === 'a' })),
      min: 4,
      max: 3,
    };
    expect(MockExerciseSchema.safeParse(pick).success).toBe(false);
    expect(MockExerciseSchema.safeParse({ ...pick, min: 1, max: 2 }).success).toBe(true);
  });

  it('fails a retired entry with an unknown ledger kind', () => {
    const r = RetiredSchema.safeParse({ retired: [{ id: 'widget:x', reason: 'x' }] });
    expect(r.success).toBe(false);
    expect(r.error?.issues[0]?.message).toMatch(/unknown ledger kind "widget"/);
    expect(RetiredSchema.safeParse({ retired: [{ id: 'lesson:x', reason: 'Merged.' }] }).success).toBe(true);
    expect(RetiredSchema.parse({})).toEqual({ retired: [] });
  });

  it('fails retired step keys with a missing or unexpected #', () => {
    const noHash = RetiredSchema.safeParse({ retired: [{ id: 'step:abc', reason: 'x' }] });
    expect(noHash.success).toBe(false);
    expect(noHash.error?.issues[0]?.message).toMatch(/step:<parentId>#<id>/);
    const extraHash = RetiredSchema.safeParse({ retired: [{ id: 'lesson:a#b', reason: 'x' }] });
    expect(extraHash.success).toBe(false);
    expect(extraHash.error?.issues[0]?.message).toMatch(/no #/);
    expect(RetiredSchema.safeParse({ retired: [{ id: 'step:abc#def', reason: 'x' }] }).success).toBe(true);
  });

  it('reads a YAML-null retired as an empty list', () => {
    expect(RetiredSchema.parse({ retired: null })).toEqual({ retired: [] });
  });

  it('requires a lowercase https:// source URL', () => {
    const ok = (url: string) => SourceSchema.safeParse({ title: 'T', url }).success;
    expect(ok('https://example.com/a')).toBe(true);
    expect(ok('HTTPS://example.com/a')).toBe(false);
    expect(ok('http://example.com/a')).toBe(false);
  });

  it('requires a correct option in a pick exercise', () => {
    const pick = {
      type: 'pick',
      prompt: 'Pick.',
      options: ['a', 'b', 'c'].map((id) => ({ ...opt(id), correct: false })),
      min: 1,
      max: 2,
    };
    const r = MockExerciseSchema.safeParse(pick);
    expect(r.success).toBe(false);
    expect(r.error?.issues.map((i) => i.message).join()).toMatch(/at least one option/);
    const fixed = { ...pick, options: pick.options.map((o, i) => ({ ...o, correct: i === 0 })) };
    expect(MockExerciseSchema.safeParse(fixed).success).toBe(true);
  });

  it('requires at least two options in a choice exercise', () => {
    const choice = { type: 'choice', prompt: 'Which?', options: [opt('a')], answer: 'a' };
    expect(MockExerciseSchema.safeParse(choice).success).toBe(false);
    expect(MockExerciseSchema.safeParse({ ...choice, options: [opt('a'), opt('b')] }).success).toBe(true);
  });
});

describe('figures record keys and step kinds', () => {
  const withFigures = (key: string) => ({ ...explain, figures: { [key]: fig } });

  it('accepts only keys that [[figure:key]] accepts', () => {
    expect(StepSchema.safeParse(withFigures('coats-1')).success).toBe(true);
    expect(StepSchema.safeParse(withFigures('Coats_1')).success).toBe(true);
    for (const bad of ['', '-x', 'a b', 'a.b', 'a/b']) {
      const r = StepSchema.safeParse(withFigures(bad));
      expect(r.success, bad).toBe(false);
    }
  });

  it('lists each step kind once', () => {
    expect(new Set(STEP_KINDS).size).toBe(STEP_KINDS.length);
  });
});

describe('schema barrel', () => {
  it('re-exports schemas and constants from every module', async () => {
    const barrel = await import('./index.ts');
    expect(barrel.IdSchema).toBe(IdSchema);
    expect(barrel.LessonSchema).toBe(LessonSchema);
    expect(barrel.STEP_KINDS).toContain('hook');
  });
});
