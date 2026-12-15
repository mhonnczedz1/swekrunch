// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { IdSchema } from './common.ts';
import { LessonSchema, PoolQuestionSchema, WorkshopStepSchema } from './lesson.ts';
import { UnitSchema } from './structure.ts';
import { MockExerciseSchema, MockSchema } from './mock.ts';
import { RetiredSchema } from './meta.ts';
import { SourceSchema } from './common.ts';
import { STEP_KINDS, StepSchema } from './lesson.ts';
import { mockFixture, puzzleFixture } from '../build/fixture-tree.ts';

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

describe('mock exercise types', () => {
  /** [path, message] of every issue a parse reports, so a test can pin both. */
  const issuesOf = (schema: { safeParse: (v: unknown) => { success: boolean; error?: { issues: { path: PropertyKey[]; message: string }[] } } }, value: unknown) => {
    const r = schema.safeParse(value);
    return r.success ? [] : (r.error?.issues.map((i) => [i.path.join('.'), i.message]) ?? []);
  };
  const ex = (value: unknown) => issuesOf(MockExerciseSchema, value);
  const target = { label: 'Writes per second', unit: 'writes/s', min: 100, max: 200, why: 'About this many.' };
  const targetsEx = () => ({
    type: 'targets',
    prompt: 'Pick the numbers that matter.',
    options: ['a', 'b', 'c'].map((id, i) => ({ ...opt(id), correct: i < 2, target })),
    min: 1,
    max: 2,
  });
  const numericEx = (extra: Record<string, unknown> = {}) => ({
    type: 'numeric',
    prompt: 'How much storage?',
    worthIt: { answer: true, why: 'It sizes the store.' },
    answer: 1000,
    tolerance: 0.2,
    unit: 'GB',
    working: 'Rows times row size.',
    ...extra,
  });
  const apiEx = () => ({
    type: 'api',
    prompt: 'Order each call.',
    endpoints: [
      { id: 'create', puzzle: puzzleFixture() },
      { id: 'read', puzzle: puzzleFixture() },
    ],
  });
  const diveEx = () => ({
    type: 'deep-dives',
    prompt: 'Pick a fix for each bottleneck.',
    items: [
      { id: 'hot-key', bottleneck: 'One key is hot.', options: [opt('a'), opt('b')], answer: 'a' },
      { id: 'slow-write', bottleneck: 'Writes are slow.', options: [opt('a'), opt('b')], answer: 'b' },
    ],
  });

  it('accepts one example of each new type', () => {
    expect(ex(targetsEx())).toEqual([]);
    expect(ex(numericEx())).toEqual([]);
    expect(ex(numericEx({ worthIt: { answer: false, why: 'Skip it.' }, answer: undefined, tolerance: undefined, unit: undefined, working: undefined }))).toEqual([]);
    expect(ex(apiEx())).toEqual([]);
    expect(ex(diveEx())).toEqual([]);
  });

  it('fails when fewer options are correct than min, for pick and targets', () => {
    const pick = {
      type: 'pick',
      prompt: 'Pick.',
      options: ['a', 'b', 'c'].map((id, i) => ({ ...opt(id), correct: i < 2 })),
      min: 3,
      max: 3,
    };
    expect(ex(pick)).toEqual([['min', "only 2 options are correct, so min (3) can't be met"]]);
    const t = { ...targetsEx(), min: 3, max: 3 };
    expect(ex(t)).toEqual([['min', "only 2 options are correct, so min (3) can't be met"]]);
  });

  it('needs three options in a targets exercise', () => {
    const t = targetsEx();
    expect(ex({ ...t, options: t.options.slice(0, 2), max: 2 }).length).toBeGreaterThan(0);
  });

  it('fails a target whose min is more than its max', () => {
    const t = targetsEx();
    t.options[1]!.target = { ...target, min: 500, max: 200 };
    expect(ex(t)).toEqual([['options.1.target.min', 'target min (500) is more than max (200)']]);
  });

  it('requires the math fields exactly when the math changes the design', () => {
    const missing = numericEx({ answer: undefined, tolerance: undefined, unit: undefined, working: undefined });
    expect(ex(missing)).toEqual([
      ['answer', 'required when the math changes the design'],
      ['tolerance', 'required when the math changes the design'],
      ['unit', 'required when the math changes the design'],
      ['working', 'required when the math changes the design'],
    ]);
    const extra = numericEx({ worthIt: { answer: false, why: 'Skip it.' } });
    expect(ex(extra)).toEqual([
      ['answer', "leave this out when the math doesn't change the design"],
      ['tolerance', "leave this out when the math doesn't change the design"],
      ['unit', "leave this out when the math doesn't change the design"],
      ['working', "leave this out when the math doesn't change the design"],
    ]);
  });

  it('fails a numeric answer of 0', () => {
    expect(ex(numericEx({ answer: 0 }))).toEqual([['answer', "answer can't be 0, because tolerance is a share of it"]]);
  });

  it('fails a repeated endpoint or item ID', () => {
    const a = apiEx();
    a.endpoints[1]!.id = 'create';
    expect(ex(a)).toEqual([['endpoints.1.id', 'endpoint ID "create" is used twice']]);
    const d = diveEx();
    d.items[1]!.id = 'hot-key';
    expect(ex(d)).toEqual([['items.1.id', 'item ID "hot-key" is used twice']]);
  });

  it('bounds the endpoint and item counts', () => {
    const a = apiEx();
    expect(ex({ ...a, endpoints: [] }).length).toBeGreaterThan(0);
    const many = Array.from({ length: 7 }, (_, i) => ({ id: `e${i}`, puzzle: puzzleFixture() }));
    expect(ex({ ...a, endpoints: many }).length).toBeGreaterThan(0);
    const d = diveEx();
    expect(ex({ ...d, items: [] }).length).toBeGreaterThan(0);
    const items = Array.from({ length: 6 }, (_, i) => ({ ...d.items[0]!, id: `i${i}` }));
    expect(ex({ ...d, items }).length).toBeGreaterThan(0);
  });

  it('runs the choice check on each deep-dive item, relative to the item', () => {
    const d = diveEx();
    d.items[1]!.answer = 'z';
    expect(ex(d)).toEqual([['items.1.answer', 'answer "z" is not one of the option IDs (a, b)']]);
    d.items[1]!.answer = 'a';
    d.items[1]!.options = [opt('a')];
    expect(ex(d).length).toBeGreaterThan(0);
  });

  describe('Mock', () => {
    const mock = () => mockFixture() as Record<string, unknown> & { steps: Record<string, unknown>[] };
    const issues = (m: unknown) => issuesOf(MockSchema, m);

    it('accepts the fixture', () => {
      expect(issues(mock())).toEqual([]);
    });

    it('needs a reference design for a system design mock only', () => {
      const m = mock();
      delete m.reference;
      expect(issues(m)).toEqual([['reference', 'a system design mock needs a reference design']]);
      expect(issues({ ...m, kind: 'coding' })).toEqual([]);
    });

    it('needs step minutes to add up to the mock minutes', () => {
      expect(issues({ ...mock(), minutes: 45 })).toEqual([['minutes', 'step minutes add up to 5, but the mock is 45 minutes']]);
      const m = mock();
      m.steps = [{ ...m.steps[0]!, minutes: 0.1 }, { ...m.steps[0]!, id: 's2', minutes: 0.2 }];
      expect(issues({ ...m, minutes: 0.3 })).toEqual([]);
    });

    it('needs a summary and a three-level rubric on each step', () => {
      const m = mock();
      delete m.summary;
      expect(issues(m).map(([path]) => path)).toEqual(['summary']);
      const noRubric = mock();
      delete noRubric.steps[0]!.rubric;
      expect(issues(noRubric).map(([path]) => path)).toEqual(['steps.0.rubric']);
      const short = mock();
      short.steps[0]!.rubric = ['One.', 'Two.'];
      expect(issues(short).length).toBeGreaterThan(0);
    });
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
