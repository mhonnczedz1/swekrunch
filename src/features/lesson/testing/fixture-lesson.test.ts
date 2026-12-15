// @vitest-environment node
import { describe, expect, test } from 'vitest';
import { parseInline, parseMarkdown } from '@/content/markdown';
import type { MdBlock } from '@/content/markdown';
import { validatePuzzle } from '@/content/puzzle-rules';
import { LessonSchema } from '@/content/schema';
import type { FigureRef, Step } from '@/content/schema';
import { REFERENCE_PUZZLE } from '@/features/puzzle/testing/reference-puzzle';
import { FIXTURE_FIGURES } from './fixture-figures';
import { FIXTURE_LESSON, FIXTURE_LESSON_CATALOG, FIXTURE_UNIT } from './fixture-lesson';

const { courseId, unitId, questionPool, reviewItems, exampleCode, ...RAW } = FIXTURE_LESSON;
void courseId;
void unitId;
void questionPool;
void reviewItems;
void exampleCode;

const step = (id: string): Step => {
  const found = FIXTURE_LESSON.steps.find((s) => s.id === id);
  if (!found) throw new Error(`no step ${id}`);
  return found;
};

/** Every block-markdown and inline field of the fixture, with where it came from. */
function markdownFields(): { where: string; kind: 'md' | 'inline'; text: string }[] {
  const out: { where: string; kind: 'md' | 'inline'; text: string }[] = [];
  const md = (where: string, text: string | undefined) => {
    if (text !== undefined) out.push({ where, kind: 'md', text });
  };
  const inline = (where: string, text: string | undefined) => {
    if (text !== undefined) out.push({ where, kind: 'inline', text });
  };
  for (const s of FIXTURE_LESSON.steps) {
    if ('body' in s) md(`${s.id}.body`, s.body);
    if (s.kind === 'check') {
      inline(`${s.id}.question`, s.question);
      inline(`${s.id}.again.question`, s.again.question);
      md(`${s.id}.again.body`, s.again.body);
    }
    if (s.kind === 'probe') {
      inline(`${s.id}.question`, s.question);
      md(`${s.id}.answer`, s.answer);
      s.points.forEach((p, i) => inline(`${s.id}.points.${i}`, p));
    }
    if (s.kind === 'rule') inline(`${s.id}.text`, s.text);
    if (s.kind === 'see') s.frames.forEach((f, i) => inline(`${s.id}.frames.${i}.note`, f.note));
  }
  FIXTURE_LESSON.questions.forEach((q, i) => {
    inline(`questions.${i}.q`, q.q);
    md(`questions.${i}.a`, q.a);
  });
  return out;
}

describe('FIXTURE_LESSON', () => {
  test('the lesson (without the built fields) passes LessonSchema', () => {
    const result = LessonSchema.safeParse(RAW);
    expect(result.success, result.success ? '' : JSON.stringify(result.error.issues)).toBe(true);
  });

  test('ids: fx-lesson in fx-course and fx-unit', () => {
    expect(FIXTURE_LESSON).toMatchObject({ id: 'fx-lesson', courseId: 'fx-course', unitId: 'fx-unit' });
  });

  test('the steps cover every kind, in the plan order', () => {
    expect(FIXTURE_LESSON.steps.map((s) => [s.id, s.kind])).toEqual([
      ['fx-hook', 'hook'],
      ['fx-explain', 'explain'],
      ['fx-see', 'see'],
      ['fx-check-choice', 'check'],
      ['fx-check-tf', 'check'],
      ['fx-check-match', 'check'],
      ['fx-build', 'build'],
      ['fx-example', 'example'],
      ['fx-probe', 'probe'],
      ['fx-rule', 'rule'],
      ['fx-workshop', 'workshop'],
    ]);
  });

  test('the build puzzle is REFERENCE_PUZZLE and validates clean', () => {
    const build = step('fx-build');
    if (build.kind !== 'build') throw new Error('expected a build step');
    expect(build.puzzle).toEqual(REFERENCE_PUZZLE);
    expect(validatePuzzle(build.puzzle)).toEqual([]);
  });

  test('every body, answer, question, and note parses with no markdown errors', () => {
    const fields = markdownFields();
    expect(fields.length).toBeGreaterThan(20);
    for (const f of fields) {
      const errors = f.kind === 'md' ? parseMarkdown(f.text).errors : parseInline(f.text).errors;
      expect(errors, f.where).toEqual([]);
    }
  });

  test('the hook has an analogy card; the explain step has two cards and an extra figure', () => {
    const hook = step('fx-hook');
    const explain = step('fx-explain');
    if (hook.kind !== 'hook' || explain.kind !== 'explain') throw new Error('wrong kinds');
    const tones = (src: string) =>
      parseMarkdown(src)
        .blocks.filter((b: MdBlock) => b.t === 'card')
        .map((b) => (b.t === 'card' ? b.tone : null));
    expect(tones(hook.body)).toEqual(['analogy']);
    expect(tones(explain.body)).toEqual(['card', 'card']);
    expect(Object.keys(explain.figures ?? {})).toEqual(['chain']);
  });

  test('every [[figure:key]] line points at a figures entry of its step', () => {
    for (const s of FIXTURE_LESSON.steps) {
      if (!('body' in s) || s.body === undefined) continue;
      for (const block of parseMarkdown(s.body).blocks) {
        if (block.t !== 'figure' || block.key === null) continue;
        const figures = 'figures' in s ? (s.figures ?? {}) : {};
        expect(Object.keys(figures), `${s.id} uses [[figure:${block.key}]]`).toContain(block.key);
      }
    }
  });

  test('the see step has 3 frames, each with an n prop', () => {
    const see = step('fx-see');
    if (see.kind !== 'see') throw new Error('expected a see step');
    expect(see.frames).toHaveLength(3);
    expect(see.frames.map((f) => f.props)).toEqual([{ n: 1 }, { n: 2 }, { n: 3 }]);
  });

  test('the checks: choice has 4 options and a 3-option again, true or false, and match with 3 pairs', () => {
    const choice = step('fx-check-choice');
    const tf = step('fx-check-tf');
    const match = step('fx-check-match');
    if (choice.kind !== 'check' || choice.format !== 'choice' || choice.again.format !== 'choice') {
      throw new Error('choice');
    }
    expect(choice.options).toHaveLength(4);
    expect(choice.again.options).toHaveLength(3);
    if (tf.kind !== 'check' || tf.format !== 'truefalse') throw new Error('tf');
    expect(tf.again.format).toBe('truefalse');
    if (match.kind !== 'check' || match.format !== 'match') throw new Error('match');
    expect(match.pairs).toHaveLength(3);
    expect(match.again.format).toBe('match');
  });

  test('the worked example has code for every language, with the "for each" keyword in its pseudo', () => {
    const example = step('fx-example');
    if (example.kind !== 'example') throw new Error('expected an example step');
    expect(example.pseudo).toContain('for each');
    expect(FIXTURE_LESSON.exampleCode).not.toBeNull();
    expect(Object.keys(FIXTURE_LESSON.exampleCode!).sort()).toEqual(['go', 'javascript', 'python']);
  });

  test('the probe has an answer figure and 2 points; the workshop is the research tool', () => {
    const probe = step('fx-probe');
    const workshop = step('fx-workshop');
    if (probe.kind !== 'probe' || workshop.kind !== 'workshop') throw new Error('wrong kinds');
    expect(probe.answerFigure).toBeDefined();
    expect(probe.points).toHaveLength(2);
    expect(workshop.tool).toBe('research');
  });

  test('there is one rule step and 2 common questions', () => {
    expect(FIXTURE_LESSON.steps.filter((s) => s.kind === 'rule')).toHaveLength(1);
    expect(FIXTURE_LESSON.questions).toHaveLength(2);
  });

  test('every step except Build and Workshop draws a figure, and every figure name is registered', () => {
    const refs: FigureRef[] = [];
    for (const s of FIXTURE_LESSON.steps) {
      const figure = 'figure' in s ? s.figure : undefined;
      if (s.kind === 'build' || s.kind === 'workshop') {
        expect(figure, s.id).toBeUndefined();
        continue;
      }
      expect(figure, s.id).toBeDefined();
      refs.push(figure!);
      if ('figures' in s) refs.push(...Object.values(s.figures ?? {}));
      if (s.kind === 'probe' && s.answerFigure) refs.push(s.answerFigure);
      if (s.kind === 'check' && s.again.figure) refs.push(s.again.figure);
    }
    for (const ref of refs) expect(Object.keys(FIXTURE_FIGURES)).toContain(ref.name);
  });
});

describe('FIXTURE_UNIT and FIXTURE_LESSON_CATALOG', () => {
  test('the unit holds fx-lesson and fx-lesson-2', () => {
    expect(FIXTURE_UNIT).toEqual({
      courseId: 'fx-course',
      id: 'fx-unit',
      title: 'Fixture unit',
      lessonIds: ['fx-lesson', 'fx-lesson-2'],
    });
  });

  test('the catalog lists the same two lessons in order', () => {
    expect(FIXTURE_LESSON_CATALOG.lessons).toEqual([
      { course: 'fx-course', unit: 'fx-unit', lesson: 'fx-lesson' },
      { course: 'fx-course', unit: 'fx-unit', lesson: 'fx-lesson-2' },
    ]);
  });
});

describe('FIXTURE_FIGURES', () => {
  test('has fxBox and fxFrames with their props', () => {
    expect(Object.keys(FIXTURE_FIGURES).sort()).toEqual(['fxBox', 'fxFrames']);
    expect(FIXTURE_FIGURES['fxBox']!.props.safeParse({ label: 'x' }).success).toBe(true);
    expect(FIXTURE_FIGURES['fxBox']!.props.safeParse({}).success).toBe(true);
    expect(FIXTURE_FIGURES['fxFrames']!.props.safeParse({ n: 2 }).success).toBe(true);
    expect(FIXTURE_FIGURES['fxFrames']!.props.safeParse({}).success).toBe(false);
  });
});
