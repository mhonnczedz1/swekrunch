// @vitest-environment node
import { chmodSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { stringify } from 'yaml';
import type { ContentIssue } from './issues.ts';
import { EXAMPLE_FILES, extractShown } from './examples.ts';
import {
  FIXTURE_PY_SHOWN,
  addLesson,
  choiceQuestion,
  lessonFixture,
  makeContentTree,
  matchQuestion,
  mockFixture,
  puzzleFixture,
  removeFixtureTrees,
  trueFalseQuestion,
} from './fixture-tree.ts';
import { loadContent } from './load.ts';

afterAll(removeFixtureTrees);

// The fixtures are edited into every shape of mistake, so their fields are loose on purpose.
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type Doc = any;

const choiceQuestionAgain = () => ({
  question: 'Which claim holds this time?',
  options: choiceQuestion('again', 'alpha', 1).options,
  answer: 'b',
});

const LESSON = 'courses/c1/u1/l1/lesson.yaml';
const LESSON_FILE = `content/${LESSON}`;
const lesson = (files: Record<string, unknown>, key = LESSON): Doc => files[key];

/** 1-based line of the nth line of `rel` that contains `needle`. */
function lineOf(root: string, rel: string, needle: string, nth = 1): number {
  const lines = readFileSync(join(root, rel), 'utf8').split('\n');
  let seen = 0;
  for (const [i, line] of lines.entries()) {
    if (line.includes(needle) && ++seen === nth) return i + 1;
  }
  throw new Error(`"${needle}" (${nth}) not found in ${rel}`);
}

const TEST_YOURSELF = /^Test yourself: /;
/** Everything except the Test yourself warnings, which any one-lesson fixture gets. */
const real = (issues: ContentIssue[]) => issues.filter((i) => !TEST_YOURSELF.test(i.message));
const issue = (
  severity: ContentIssue['severity'],
  file: string,
  line: number,
  message: string,
  column?: number,
) => ({ severity, file, line, column: column ?? expect.any(Number), message });

function load(edit?: (files: Record<string, unknown>) => void) {
  const root = makeContentTree(edit);
  return { root, ...loadContent(root) };
}

describe('the valid tree', () => {
  it('loads with only the Test yourself warnings', () => {
    const { bundle, issues } = load();
    const warn = (file: string, what: string, id: string) =>
      issue(
        'warning',
        file,
        1,
        `Test yourself: ${what} "${id}" has 15 questions. A 30-question challenge with no repeats needs 60.`,
        1,
      );
    expect(issues).toEqual([
      warn('content/courses/c1/course.yaml', 'course', 'c1'),
      warn('content/courses/c1/u1/unit.yaml', 'unit', 'u1'),
      warn('content/path.yaml', 'path', 'interview-ready'),
    ]);
    expect(bundle).not.toBeNull();
  });

  it('builds the lesson, its question pool, review items, and example code', () => {
    const { bundle } = load();
    expect(bundle?.lessons).toHaveLength(1);
    const built = bundle?.lessons[0];
    expect(built?.courseId).toBe('c1');
    expect(built?.unitId).toBe('u1');
    expect(built?.questionPool).toHaveLength(15);
    expect(built?.questionPool[0]).toMatchObject({ id: 'lf-check-1', from: 'check', lessonId: 'l1' });
    expect(built?.questionPool[0]).not.toHaveProperty('kind');
    expect(built?.questionPool[0]).not.toHaveProperty('again');
    expect(built?.questionPool[1]).toMatchObject({ id: 'lf-pool-1', from: 'pool', lessonId: 'l1' });
    expect(built?.reviewItems).toEqual(['lf-check-1']);
    expect(built?.exampleCode?.python).toBe(FIXTURE_PY_SHOWN);
    expect(built?.exampleCode?.go).toContain('func Solve');
    expect(bundle?.lessonsWithFigures).toEqual(['l1']);
    expect(bundle?.units[0]).toMatchObject({ id: 'u1', courseId: 'c1' });
    expect(bundle?.courses.map((c) => c.id)).toEqual(['c1']);
    expect(bundle?.faq).toEqual([]);
  });

  it('gives every pool entry exactly the question keys, whatever its origin or format', () => {
    const { bundle, issues } = load((files) => {
      const l = lesson(files);
      const step = (q: Doc, id: string) => ({
        ...q,
        id,
        kind: 'check',
        body: 'Step prose.',
        figure: { name: 'coats', caption: 'Fig. 9 · Step figure' },
        again: choiceQuestionAgain(),
        hints: ['A nudge.', 'Another nudge.'],
      });
      l.steps.push(step(trueFalseQuestion('x', 'alpha', 2, true), 'tf-check'));
      l.steps.push(step(matchQuestion('x', 'alpha', 2), 'match-check'));
      l.pool.push({ ...choiceQuestion('p-body', 'alpha', 1), body: 'Pool prose.' });
      l.pool.push({ ...trueFalseQuestion('p-tf', 'beta', 1, true), figure: { name: 'coats', caption: 'Fig. 8 · Pool' } });
    });
    expect(real(issues).filter((i) => i.severity === 'error')).toEqual([]);
    const pool = bundle!.lessons[0]!.questionPool;
    const keysOf = (id: string) => Object.keys(pool.find((q) => q.id === id)!).sort();
    const base = ['concept', 'difficulty', 'format', 'from', 'id', 'lessonId', 'question'];
    expect(keysOf('lf-check-1')).toEqual([...base, 'answer', 'options'].sort());
    expect(keysOf('tf-check')).toEqual([...base, 'answer', 'why'].sort());
    expect(keysOf('match-check')).toEqual([...base, 'pairs', 'why'].sort());
    expect(keysOf('lf-pool-1')).toEqual([...base, 'answer', 'options'].sort());
    expect(keysOf('lf-pool-9')).toEqual([...base, 'answer', 'why'].sort());
    expect(keysOf('lf-pool-12')).toEqual([...base, 'pairs', 'why'].sort());
    // A pool question's own body and figure stay.
    expect(keysOf('p-body')).toEqual([...base, 'answer', 'body', 'options'].sort());
    expect(keysOf('p-tf')).toEqual([...base, 'answer', 'figure', 'why'].sort());
  });

  it('reports a curly quote in an answer once, without a second schema error at that line', () => {
    const { issues } = load((files) => {
      lesson(files).steps[1].answer = '\u201cb\u201d';
    });
    const errors = real(issues).filter((i) => i.severity === 'error');
    expect(errors).toEqual([issue('error', LESSON_FILE, expect.any(Number), 'Curly quote. Use a straight quote (" or \').')]);
  });

  it('warns about a .yml file that would be ignored', () => {
    const msg = 'Use the .yaml extension. This file is ignored.';
    const { issues, bundle } = load((files) => {
      files['mocks/m2.yml'] = mockFixture('m2');
      files['courses/c1/u1/l1/lesson.yml'] = 'id: l1\n';
      files['faq.yml'] = '[]\n';
    });
    expect(bundle).not.toBeNull();
    expect(real(issues)).toEqual([
      issue('warning', 'content/courses/c1/u1/l1/lesson.yml', 1, msg, 1),
      issue('warning', 'content/faq.yml', 1, msg, 1),
      issue('warning', 'content/mocks/m2.yml', 1, msg, 1),
    ]);
  });

  it('uses `review` when the lesson gives one', () => {
    const { bundle } = load((files) => {
      lesson(files).review = ['lf-check-1'];
      lesson(files).steps.push({
        id: 'build-1',
        kind: 'build',
        body: 'Order the blocks.',
        puzzle: puzzleFixture(),
      });
    });
    expect(bundle?.lessons[0]?.reviewItems).toEqual(['lf-check-1']);
  });

  it('lists every check, build, and probe step by default', () => {
    const { bundle } = load((files) => {
      lesson(files).steps.push({ id: 'build-1', kind: 'build', body: 'Order.', puzzle: puzzleFixture() });
    });
    expect(bundle?.lessons[0]?.reviewItems).toEqual(['lf-check-1', 'build-1']);
  });

  it('turns every figure reference into a site, a see step into one per frame', () => {
    const { bundle, root } = load((files) => {
      lesson(files).steps.push({
        id: 'watch',
        kind: 'see',
        title: 'Watch',
        body: 'Watch it change.',
        figure: { name: 'table', caption: 'Fig. 4 · A table', props: { a: 1, keep: true } },
        frames: [
          { note: 'First.', props: { b: 2 } },
          { note: 'Second.', props: { a: 3 } },
        ],
      });
    });
    const sites = bundle?.figureRefs ?? [];
    expect(sites.map((s) => s.name)).toEqual(['coats', 'coats', 'coats', 'table', 'table']);
    expect(sites[3]?.props).toEqual({ a: 1, keep: true, b: 2 });
    expect(sites[4]?.props).toEqual({ a: 3, keep: true });
    expect(sites[0]).toMatchObject({
      lessonId: 'l1',
      file: LESSON_FILE,
      line: lineOf(root, LESSON, 'name: coats'),
    });
    expect(sites[3]?.line).toBe(lineOf(root, LESSON, 'props:', 2));
  });
});

describe('reading files', () => {
  it('reports a tab with that file and leaves no bundle', () => {
    const { bundle, issues } = load((files) => {
      files[LESSON] = stringify(files[LESSON]).replace('title: Lesson one', 'title:\tLesson one');
    });
    expect(bundle).toBeNull();
    expect(real(issues)).toEqual([issue('error', LESSON_FILE, 2, 'Tab character. Indent with spaces.', 7)]);
  });

  it('reports a missing path.yaml', () => {
    const { bundle, issues } = load((files) => {
      delete files['path.yaml'];
    });
    expect(bundle).toBeNull();
    expect(issues).toContainEqual(issue('error', 'content/path.yaml', 1, 'Missing path.yaml.', 1));
  });

  it('reports a lesson folder with no lesson.yaml', () => {
    const { issues } = load((files) => {
      files['courses/c1/u1/l2/notes.txt'] = 'x';
      lesson(files, 'courses/c1/u1/unit.yaml').lessons.push('l2');
    });
    expect(real(issues)).toEqual([
      issue('error', 'content/courses/c1/u1/l2/lesson.yaml', 1, 'Missing lesson.yaml.', 1),
    ]);
  });

  it('reports a schema problem with the file and line', () => {
    const { issues, root } = load((files) => {
      delete lesson(files).steps[0].title;
    });
    expect(real(issues)).toEqual([
      issue('error', LESSON_FILE, lineOf(root, LESSON, 'id: intro'), 'Missing `title`.'),
    ]);
  });
});

describe('check 1: names equal IDs', () => {
  it('flags a folder whose name differs from the ID inside', () => {
    const { bundle, issues } = load((files) => {
      lesson(files, 'courses/c1/u1/unit.yaml').id = 'u2';
    });
    expect(bundle).toBeNull();
    expect(real(issues)).toEqual([
      issue('error', 'content/courses/c1/u1/unit.yaml', 1, `The folder name "u1" doesn't match the unit ID "u2".`, 5),
    ]);
  });

  it('flags a mock file whose name differs from the ID inside', () => {
    const { issues } = load((files) => {
      files['mocks/m1.yaml'] = mockFixture('m2');
    });
    expect(real(issues)).toEqual([
      issue('error', 'content/mocks/m1.yaml', 1, `The file name "m1" doesn't match the mock ID "m2".`, 5),
    ]);
  });
});

describe('check 2: lists match folders', () => {
  it('warns about a course folder that path.yaml does not list, at its course.yaml', () => {
    const { issues, bundle } = load((files) => {
      files['courses/c2/course.yaml'] = { id: 'c2', title: 'Course two', summary: 'The second course.', units: ['u1'] };
    });
    expect(issues).toContainEqual(
      issue('warning', 'content/courses/c2/course.yaml', 1, `Course "c2" isn't in path.yaml, so learners won't see it.`, 1),
    );
    // The rest of this tree is still wrong (c2 has no unit), but the warning itself never blocks.
    expect(issues.filter((i) => i.message.includes("isn't in path.yaml")).every((i) => i.severity === 'warning')).toBe(true);
    expect(bundle).toBeNull();
  });

  it('does not warn when path.yaml lists every course folder', () => {
    const { issues } = load();
    expect(issues.filter((i) => i.message.includes("isn't in path.yaml"))).toEqual([]);
  });

  it('flags a lesson folder that unit.yaml does not list', () => {
    const { issues, root } = load((files) => {
      addLesson(files, 'l2', 'lg');
      lesson(files, 'courses/c1/u1/unit.yaml').lessons = ['l1'];
    });
    expect(real(issues)).toEqual([
      issue(
        'error',
        'content/courses/c1/u1/unit.yaml',
        lineOf(root, 'courses/c1/u1/unit.yaml', 'lessons:'),
        `Lesson folder "l2" isn't listed in unit.yaml.`,
      ),
    ]);
  });

  it('flags a listed lesson with no folder, at its place in the list', () => {
    const { issues, root } = load((files) => {
      lesson(files, 'courses/c1/u1/unit.yaml').lessons.push('l9');
    });
    expect(real(issues)).toEqual([
      issue(
        'error',
        'content/courses/c1/u1/unit.yaml',
        lineOf(root, 'courses/c1/u1/unit.yaml', '- l9'),
        'Lesson "l9" is listed in unit.yaml but has no folder.',
      ),
    ]);
  });

  it('flags a unit folder course.yaml does not list, and a listed unit with no folder', () => {
    const { issues, root } = load((files) => {
      files['courses/c1/u2/notes.txt'] = 'a folder with no unit.yaml';
      lesson(files, 'courses/c1/course.yaml').units = ['u1', 'u9'];
    });
    const file = 'courses/c1/course.yaml';
    expect(real(issues)).toEqual([
      issue('error', `content/${file}`, lineOf(root, file, 'units:'), `Unit folder "u2" isn't listed in course.yaml.`),
      issue('error', `content/${file}`, lineOf(root, file, '- u9'), 'Unit "u9" is listed in course.yaml but has no folder.'),
      issue('error', 'content/courses/c1/u2/unit.yaml', 1, 'Missing unit.yaml.', 1),
    ]);
  });

  it('flags a path course with no folder', () => {
    const { issues, root } = load((files) => {
      lesson(files, 'path.yaml').courses.push('c9');
    });
    expect(real(issues)).toEqual([
      issue(
        'error',
        'content/path.yaml',
        lineOf(root, 'path.yaml', '- c9'),
        'Course "c9" is listed in path.yaml but has no folder.',
      ),
    ]);
  });

  it('flags an ID listed twice', () => {
    const { issues, root } = load((files) => {
      lesson(files, 'courses/c1/u1/unit.yaml').lessons.push('l1');
    });
    expect(real(issues)).toEqual([
      issue(
        'error',
        'content/courses/c1/u1/unit.yaml',
        lineOf(root, 'courses/c1/u1/unit.yaml', '- l1', 2),
        'Lesson "l1" is listed twice.',
      ),
    ]);
  });
});

describe('check 3: IDs unique across all content', () => {
  it('reports a question ID at its second place, naming the first', () => {
    const { issues, root } = load((files) => {
      addLesson(files, 'l2', 'lg');
      lesson(files, 'courses/c1/u1/l2/lesson.yaml').pool[2].id = 'lf-pool-3';
    });
    const first = lineOf(root, LESSON, 'id: lf-pool-3');
    expect(real(issues)).toEqual([
      issue(
        'error',
        'content/courses/c1/u1/l2/lesson.yaml',
        lineOf(root, 'courses/c1/u1/l2/lesson.yaml', 'id: lf-pool-3'),
        `Question ID "lf-pool-3" is also used at ${LESSON_FILE}:${first}.`,
      ),
    ]);
  });

  it('treats a check step ID as a question ID', () => {
    const { issues, root } = load((files) => {
      addLesson(files, 'l2', 'lg');
      lesson(files, 'courses/c1/u1/l2/lesson.yaml').pool[0].id = 'lf-check-1';
    });
    const first = lineOf(root, LESSON, 'id: lf-check-1');
    expect(real(issues)).toEqual([
      issue(
        'error',
        'content/courses/c1/u1/l2/lesson.yaml',
        lineOf(root, 'courses/c1/u1/l2/lesson.yaml', 'id: lf-check-1'),
        `Question ID "lf-check-1" is also used at ${LESSON_FILE}:${first}.`,
      ),
    ]);
  });

  it('reports a rule ID used in two lessons', () => {
    const { issues, root } = load((files) => {
      addLesson(files, 'l2', 'lg');
      for (const id of ['l1', 'l2']) {
        lesson(files, `courses/c1/u1/${id}/lesson.yaml`).steps.push({ id: 'rule-one', kind: 'rule', text: 'Do it.' });
      }
    });
    const first = lineOf(root, LESSON, 'id: rule-one');
    expect(real(issues)).toEqual([
      issue(
        'error',
        'content/courses/c1/u1/l2/lesson.yaml',
        lineOf(root, 'courses/c1/u1/l2/lesson.yaml', 'id: rule-one'),
        `Rule ID "rule-one" is also used at ${LESSON_FILE}:${first}.`,
      ),
    ]);
  });

  it('reports a FAQ ID used twice', () => {
    const entry = { id: 'how', q: 'How?', a: 'Like this.' };
    const { issues, root } = load((files) => {
      files['faq.yaml'] = [entry, { ...entry }];
    });
    expect(real(issues)).toEqual([
      issue('error', 'content/faq.yaml', lineOf(root, 'faq.yaml', 'id: how', 2), 'FAQ ID "how" is also used at content/faq.yaml:1.'),
    ]);
  });
});

describe('check 4: IDs unique in a lesson or mock', () => {
  it('reports a step ID used twice in a lesson', () => {
    const { issues, root } = load((files) => {
      lesson(files).steps.push({ ...lesson(files).steps[0] });
    });
    expect(real(issues)).toEqual([
      issue(
        'error',
        LESSON_FILE,
        lineOf(root, LESSON, 'id: intro', 2),
        `Step ID "intro" is used twice in this lesson. The first is on line ${lineOf(root, LESSON, 'id: intro')}.`,
      ),
    ]);
  });

  it('reports a concept ID used twice', () => {
    const { issues, root } = load((files) => {
      lesson(files).concepts.push({ id: 'alpha', title: 'Alpha again' });
    });
    expect(real(issues)).toEqual([
      issue(
        'error',
        LESSON_FILE,
        lineOf(root, LESSON, 'id: alpha', 2),
        `Concept ID "alpha" is used twice in this lesson. The first is on line ${lineOf(root, LESSON, 'id: alpha')}.`,
      ),
    ]);
  });

  it('reports a step ID used twice in a mock', () => {
    const { issues, root } = load((files) => {
      const mock = mockFixture('m1');
      mock.steps.push({ ...mock.steps[0] } as (typeof mock.steps)[number]);
      mock.minutes = 10; // two 5-minute steps
      files['mocks/m1.yaml'] = mock;
    });
    expect(real(issues)).toEqual([
      issue(
        'error',
        'content/mocks/m1.yaml',
        lineOf(root, 'mocks/m1.yaml', 'id: s1', 2),
        `Step ID "s1" is used twice in this mock. The first is on line ${lineOf(root, 'mocks/m1.yaml', 'id: s1')}.`,
      ),
    ]);
  });
});

describe('check 4: a pool question may not reuse a step ID', () => {
  it('flags a pool question whose ID is a non-check step ID in the same lesson, at the pool entry', () => {
    const { issues, root } = load((files) => {
      lesson(files).pool[0].id = 'intro';
    });
    expect(real(issues)).toEqual([
      issue(
        'error',
        LESSON_FILE,
        lineOf(root, LESSON, 'id: intro', 2),
        `Question ID "intro" is also a step ID in this lesson. The step is on line ${lineOf(root, LESSON, 'id: intro')}.`,
      ),
    ]);
  });

  it('reports a pool question that repeats a check step ID once (as the shared Question ID)', () => {
    const { issues } = load((files) => {
      lesson(files).pool[0].id = 'lf-check-1';
    });
    expect(real(issues).map((i) => i.message)).toEqual([expect.stringMatching(/^Question ID "lf-check-1" is also used at /)]);
  });

  it('allows other cross-kind matches: a pool ID equal to a lesson ID or to a step ID in another lesson', () => {
    const { issues } = load((files) => {
      addLesson(files, 'l2', 'lg');
      lesson(files, 'courses/c1/u1/l2/lesson.yaml').pool[0].id = 'l1';
      lesson(files, 'courses/c1/u1/l2/lesson.yaml').steps[2].id = 'lf-pool-1';
    });
    expect(real(issues).filter((i) => i.severity === 'error')).toEqual([]);
  });
});

describe('check 5: review names reviewable steps', () => {
  it('flags a step ID listed twice in review, at the second one', () => {
    const { issues, root } = load((files) => {
      lesson(files).review = ['lf-check-1', 'lf-check-1'];
    });
    expect(real(issues)).toEqual([
      issue(
        'error',
        LESSON_FILE,
        lineOf(root, LESSON, '- lf-check-1', 2),
        `"lf-check-1" is listed twice in review. The first is on line ${lineOf(root, LESSON, '- lf-check-1')}.`,
      ),
    ]);
  });

  it('flags a review item that is not a check, build, or probe step', () => {
    const { issues, root } = load((files) => {
      lesson(files).review = ['lf-check-1', 'intro'];
    });
    expect(real(issues)).toEqual([
      issue(
        'error',
        LESSON_FILE,
        lineOf(root, LESSON, '- intro'),
        `"intro" isn't a check, build, or probe step in this lesson.`,
      ),
    ]);
  });
});

describe('check 6: the question pool', () => {
  it('flags a lesson with 14 questions, at the pool key', () => {
    const { issues, root } = load((files) => {
      lesson(files).pool.pop();
    });
    expect(real(issues)).toEqual([
      issue(
        'error',
        LESSON_FILE,
        lineOf(root, LESSON, 'pool:'),
        'This lesson has 14 questions (checks plus pool). It needs at least 15.',
      ),
    ]);
  });

  it('flags a lesson with only 2 hard questions', () => {
    const { issues, root } = load((files) => {
      lesson(files).pool[2].difficulty = 2;
    });
    expect(real(issues)).toEqual([
      issue(
        'error',
        LESSON_FILE,
        lineOf(root, LESSON, 'pool:'),
        'Only 2 questions are difficulty 3. A lesson needs at least 3.',
      ),
    ]);
  });

  it('flags a concept with no questions', () => {
    const { issues, root } = load((files) => {
      lesson(files).concepts.push({ id: 'resizing', title: 'Resizing' });
    });
    expect(real(issues)).toEqual([
      issue('error', LESSON_FILE, lineOf(root, LESSON, 'id: resizing'), 'Concept "resizing" has no questions.'),
    ]);
  });

  it('flags a question whose concept is not in the lesson', () => {
    const { issues, root } = load((files) => {
      lesson(files).pool[0].concept = 'hashing';
    });
    expect(real(issues)).toEqual([
      issue(
        'error',
        LESSON_FILE,
        lineOf(root, LESSON, 'concept: hashing'),
        `Concept "hashing" isn't in this lesson's concepts.`,
      ),
    ]);
  });
});

describe('check 7: puzzles', () => {
  const broken = () => ({ ...puzzleFixture(), answer: ['a', 'c', 'b'] });

  it('reports a build step puzzle at its puzzle key', () => {
    const { issues, root } = load((files) => {
      lesson(files).steps.push({ id: 'build-1', kind: 'build', body: 'Order.', puzzle: broken() });
    });
    expect(real(issues)).toEqual([
      issue(
        'error',
        LESSON_FILE,
        lineOf(root, LESSON, 'puzzle:'),
        'The answer breaks rule 2: B has to come before C.',
      ),
    ]);
  });

  it('reports a mock order exercise puzzle at its puzzle key', () => {
    const { issues, root } = load((files) => {
      const mock = mockFixture('m1');
      mock.steps[0]!.exercise = { type: 'order', puzzle: broken() } as never;
      files['mocks/m1.yaml'] = mock;
    });
    expect(real(issues)).toEqual([
      issue(
        'error',
        'content/mocks/m1.yaml',
        lineOf(root, 'mocks/m1.yaml', 'puzzle:'),
        'The answer breaks rule 2: B has to come before C.',
      ),
    ]);
  });
});

describe('check 7: mock api puzzles', () => {
  it('reports an api endpoint puzzle at its puzzle key', () => {
    const { issues, root } = load((files) => {
      const mock = mockFixture('m1');
      const bad = { ...puzzleFixture(), answer: ['a', 'c', 'b'] };
      mock.steps[0]!.exercise = { type: 'api', prompt: 'Order it.', endpoints: [{ id: 'create', puzzle: bad }] } as never;
      files['mocks/m1.yaml'] = mock;
    });
    expect(real(issues)).toEqual([
      issue(
        'error',
        'content/mocks/m1.yaml',
        lineOf(root, 'mocks/m1.yaml', 'puzzle:'),
        'The answer breaks rule 2: B has to come before C.',
      ),
    ]);
  });
});

describe('check 8: markdown', () => {
  /** A lesson file whose hook body is a `|` block that starts at YAML line 20. */
  function lessonWithBlockBody(bodyLines: string[]): string {
    const doc = lessonFixture();
    (doc.steps[0] as Doc).body = 'BODYMARK';
    const lines = stringify(doc).split('\n');
    const at = lines.findIndex((line) => line.includes('body: BODYMARK'));
    const indent = ' '.repeat(lines[at]!.length - lines[at]!.trimStart().length);
    lines.splice(at, 1, `${indent}body: |`, ...bodyLines.map((l) => `${indent}  ${l}`));
    return [...Array<string>(19 - (at + 1)).fill('# padding'), ...lines].join('\n');
  }

  it('places an error inside a block scalar at contentLine + line - 1', () => {
    const text = lessonWithBlockBody(['First line.', 'Second line.', 'Has <b>bold</b> html.']);
    expect(text.split('\n')[18]).toMatch(/body: \|$/);
    const { issues } = load((files) => {
      files[LESSON] = text;
    });
    expect(real(issues)).toEqual([
      issue('error', LESSON_FILE, 22, "Raw HTML isn't allowed. Use **bold** or *italic*.", 11),
    ]);
  });

  it('places an error in a `>` folded block on its first text line, since folding joins the lines', () => {
    const doc = lessonFixture();
    (doc.steps[0] as Doc).body = 'BODYMARK';
    const lines = stringify(doc).split('\n');
    const at = lines.findIndex((line) => line.includes('body: BODYMARK'));
    const indent = ' '.repeat(lines[at]!.length - lines[at]!.trimStart().length);
    lines.splice(at, 1, `${indent}body: >`, `${indent}  First line.`, `${indent}  Has <b>bold</b> html.`);
    const { issues } = load((files) => {
      files[LESSON] = lines.join('\n');
    });
    expect(real(issues)).toEqual([issue('error', LESSON_FILE, at + 2, "Raw HTML isn't allowed. Use **bold** or *italic*.", expect.any(Number))]);
  });

  it('places an inline field error at the value', () => {
    const { issues, root } = load((files) => {
      lesson(files).pool[0].question = 'Which <i>claim</i> holds?';
    });
    expect(real(issues)).toEqual([
      issue(
        'error',
        LESSON_FILE,
        lineOf(root, LESSON, 'Which <i>claim</i> holds?'),
        "Raw HTML isn't allowed. Use **bold** or *italic*.",
      ),
    ]);
  });

  it('reaches fields inside a check step and its again variant', () => {
    const { issues, root } = load((files) => {
      const check = lesson(files).steps[1];
      check.options[0].why = 'Because <b>this</b>.';
      check.again.question = 'Which <i>claim</i> holds this time?';
    });
    expect(real(issues).map((i) => [i.line, i.message])).toEqual([
      [lineOf(root, LESSON, 'Because <b>this</b>.'), "Raw HTML isn't allowed. Use **bold** or *italic*."],
      [lineOf(root, LESSON, 'Which <i>claim</i> holds this time?'), "Raw HTML isn't allowed. Use **bold** or *italic*."],
    ]);
  });

  it('reports a [[figure:key]] with no figures entry', () => {
    const { issues, root } = load((files) => {
      lesson(files).steps[0].body = 'Look.\n\n[[figure:nope]]';
    });
    expect(real(issues)).toEqual([
      issue('error', LESSON_FILE, lineOf(root, LESSON, 'body: |-'), `Figure "nope" isn't listed under figures.`),
    ]);
  });

  it('reports a figures entry that is never placed', () => {
    const { issues, root } = load((files) => {
      lesson(files).steps[0].figures = { extra: { name: 'coats', caption: 'Fig. 9 · Extra' } };
    });
    expect(real(issues)).toEqual([
      issue(
        'error',
        LESSON_FILE,
        lineOf(root, LESSON, 'extra:'),
        'Figure "extra" is listed under figures but never placed. Add [[figure:extra]] to the body.',
      ),
    ]);
  });

  it('reports a figures entry on a step that has no body to place it in', () => {
    const { issues, root } = load((files) => {
      lesson(files).steps.push({
        id: 'rule-one',
        kind: 'rule',
        text: 'Do it.',
        figures: { extra: { name: 'coats', caption: 'Fig. 9 · Extra' } },
      });
    });
    expect(real(issues)).toEqual([
      issue(
        'error',
        LESSON_FILE,
        lineOf(root, LESSON, 'extra:'),
        'Figure "extra" is listed under figures but never placed. Add [[figure:extra]] to the body.',
      ),
    ]);
  });

  it('accepts figures that are each placed once, alongside [[figure]]', () => {
    const { issues } = load((files) => {
      const hook = lesson(files).steps[0];
      hook.figures = { extra: { name: 'coats', caption: 'Fig. 9 · Extra' } };
      hook.body = '[[figure]]\n\nLook.\n\n:::card\n[[figure:extra]]\n:::';
    });
    expect(real(issues)).toEqual([]);
  });

  it('reports a figure placed twice and [[figure]] used twice', () => {
    const { issues, root } = load((files) => {
      const hook = lesson(files).steps[0];
      hook.figures = { extra: { name: 'coats', caption: 'Fig. 9 · Extra' } };
      hook.body = '[[figure]]\n\n[[figure]]\n\n[[figure:extra]]\n\n[[figure:extra]]';
    });
    const line = lineOf(root, LESSON, 'body: |-');
    expect(real(issues)).toEqual([
      issue('error', LESSON_FILE, line, '[[figure]] appears more than once. Use it once, for the main figure.'),
      issue('error', LESSON_FILE, line, 'Figure "extra" is placed more than once.'),
    ]);
  });

  it('reports a figure line where no figure can go', () => {
    const { issues } = load((files) => {
      files['faq.yaml'] = [{ id: 'how', q: 'How?', a: 'See below.\n\n[[figure]]' }];
    });
    expect(real(issues)).toEqual([
      issue('error', 'content/faq.yaml', 3, 'A figure can only be placed in a step or question body.', 6),
    ]);
  });
});

describe('check 9: figures', () => {
  it('flags a lesson that uses figures but has no figures.tsx, at its first reference', () => {
    const { issues, root, bundle } = load((files) => {
      delete files['courses/c1/u1/l1/figures.tsx'];
    });
    expect(bundle).toBeNull();
    expect(real(issues)).toEqual([
      issue(
        'error',
        LESSON_FILE,
        lineOf(root, LESSON, 'name: coats'),
        'This lesson uses figures but has no figures.tsx.',
      ),
    ]);
  });
});

describe('check 9: figures.tsx must be a file', () => {
  it('flags a folder named figures.tsx', () => {
    const root = makeContentTree();
    rmSync(join(root, 'courses/c1/u1/l1/figures.tsx'));
    mkdirSync(join(root, 'courses/c1/u1/l1/figures.tsx'));
    const { bundle, issues } = loadContent(root);
    expect(bundle).toBeNull();
    expect(real(issues).map((i) => `${i.file}:${i.line}:${i.column} ${i.message}`)).toContain(
      'content/courses/c1/u1/l1/figures.tsx:1:1 figures.tsx must be a file.',
    );
  });
});

describe('a folder the loader walks is not a folder', () => {
  it.each([
    ['courses', 'content/courses'],
    ['mocks', 'content/mocks'],
  ])('reports a plain file at %s, without a stack trace', (rel, file) => {
    const root = makeContentTree((files) => {
      files['mocks/m1.yaml'] = mockFixture('m1');
    });
    rmSync(join(root, rel), { recursive: true, force: true });
    writeFileSync(join(root, rel), 'not a folder');
    const { bundle, issues } = loadContent(root);
    expect(bundle).toBeNull();
    const here = issues.filter((i) => i.file === file);
    expect(here).toEqual([{ severity: 'error', file, line: 1, column: 1, message: 'Expected a folder here.' }]);
  });

  it('reports a folder it cannot read (permission denied), and a file it cannot read', () => {
    const root = makeContentTree();
    const unit = join(root, 'courses/c1/u1');
    const yaml = join(root, 'path.yaml');
    chmodSync(unit, 0o000);
    chmodSync(yaml, 0o000);
    try {
      const { bundle, issues } = loadContent(root);
      expect(bundle).toBeNull();
      const denied = "Couldn't read this (permission denied).";
      expect(issues).toContainEqual({ severity: 'error', file: 'content/courses/c1/u1', line: 1, column: 1, message: denied });
      expect(issues).toContainEqual({ severity: 'error', file: 'content/path.yaml', line: 1, column: 1, message: denied });
    } finally {
      chmodSync(unit, 0o755);
      chmodSync(yaml, 0o644);
    }
  });
});

describe('check 10: example files', () => {
  it('flags a second example step', () => {
    const { issues, root } = load((files) => {
      lesson(files).steps.push({ ...lesson(files).steps[2], id: 'code-2' });
    });
    expect(real(issues)).toEqual([
      issue(
        'error',
        LESSON_FILE,
        lineOf(root, LESSON, 'kind: example', 2),
        'A lesson can have at most one example step.',
      ),
    ]);
  });

  it('lists every missing file', () => {
    const { issues, root, bundle } = load((files) => {
      delete files['courses/c1/u1/l1/examples/python/test_solution.py'];
      delete files['courses/c1/u1/l1/examples/go/solution.go'];
    });
    expect(bundle).toBeNull();
    expect(real(issues)).toEqual([
      issue(
        'error',
        LESSON_FILE,
        lineOf(root, LESSON, 'kind: example'),
        'This example step is missing: examples/python/test_solution.py, examples/go/solution.go.',
      ),
    ]);
  });

  it('flags a solution with two region show blocks', () => {
    const { issues, root } = load((files) => {
      files['courses/c1/u1/l1/examples/go/solution.go'] =
        '// region show\na\n// endregion\n// region show\nb\n// endregion\n';
    });
    expect(real(issues)).toEqual([
      issue(
        'error',
        LESSON_FILE,
        lineOf(root, LESSON, 'kind: example'),
        'examples/go/solution.go has more than one "region show" block. Use one.',
      ),
    ]);
  });

  it('flags a region show with no endregion', () => {
    const { issues, root } = load((files) => {
      files['courses/c1/u1/l1/examples/go/solution.go'] = '// region show\na\n';
    });
    expect(real(issues)).toEqual([
      issue(
        'error',
        LESSON_FILE,
        lineOf(root, LESSON, 'kind: example'),
        'examples/go/solution.go has a "region show" block with no "endregion".',
      ),
    ]);
  });

  const dropExampleStep = (files: Record<string, unknown>) => {
    const l = lesson(files);
    l.steps = l.steps.filter((step: Doc) => step.kind !== 'example');
  };

  it('flags an examples folder with no example step', () => {
    const { issues, root, bundle } = load(dropExampleStep);
    expect(bundle).toBeNull();
    expect(real(issues)).toEqual([
      issue(
        'error',
        LESSON_FILE,
        lineOf(root, LESSON, 'steps:'),
        'This lesson has an examples folder but no example step. Add an example step, or remove examples/.',
      ),
    ]);
  });

  it('flags an empty examples folder with no example step', () => {
    const root = makeContentTree((files) => {
      dropExampleStep(files);
      for (const name of Object.values(EXAMPLE_FILES).flat()) delete files[`courses/c1/u1/l1/${name}`];
    });
    mkdirSync(join(root, 'courses/c1/u1/l1/examples'), { recursive: true });
    const { issues, bundle } = loadContent(root);
    expect(bundle).toBeNull();
    expect(real(issues).map((i) => i.message)).toEqual([
      'This lesson has an examples folder but no example step. Add an example step, or remove examples/.',
    ]);
  });

  it('accepts a lesson with no example step and no examples folder', () => {
    const { issues, bundle } = load((files) => {
      dropExampleStep(files);
      for (const name of Object.values(EXAMPLE_FILES).flat()) delete files[`courses/c1/u1/l1/${name}`];
    });
    expect(bundle).not.toBeNull();
    expect(real(issues)).toEqual([]);
  });

  it('does not flag an examples that is a file, not a folder', () => {
    const { issues, bundle } = load((files) => {
      dropExampleStep(files);
      for (const name of Object.values(EXAMPLE_FILES).flat()) delete files[`courses/c1/u1/l1/${name}`];
      files['courses/c1/u1/l1/examples'] = 'not a folder';
    });
    expect(bundle).not.toBeNull();
    expect(real(issues)).toEqual([]);
  });

  it('knows the six example files', () => {
    expect(Object.values(EXAMPLE_FILES).flat()).toHaveLength(6);
  });
});

describe('extractShown', () => {
  it('keeps the lines strictly between region show and endregion', () => {
    expect(extractShown('a\n# region show\nb\nc\n# endregion\nd\n')).toBe('b\nc');
  });

  it('drops blank lines just before the closing marker', () => {
    expect(extractShown('// region show\nb\n}\n\n  \n// endregion\n')).toBe('b\n}');
  });

  it('keeps the whole file when there is no region', () => {
    expect(extractShown('a\nb\n')).toBe('a\nb\n');
  });

  it('runs to the end when the region is never closed', () => {
    expect(extractShown('# region show\nb\n')).toBe('b\n');
  });
});

describe('check 11: workshop mocks', () => {
  const workshop = (ref: string) => ({
    id: 'practice',
    kind: 'workshop',
    title: 'Practice',
    body: 'Try a mock.',
    tool: 'mock',
    ref,
  });

  it('flags a workshop that names a mock that does not exist', () => {
    const { issues, root } = load((files) => {
      lesson(files).steps.push(workshop('nope'));
    });
    expect(real(issues)).toEqual([
      issue('error', LESSON_FILE, lineOf(root, LESSON, 'ref: nope'), `Mock "nope" doesn't exist. Add mocks/nope.yaml.`),
    ]);
  });

  it('accepts a workshop that names an existing mock', () => {
    const { issues } = load((files) => {
      files['mocks/m1.yaml'] = mockFixture('m1');
      lesson(files).steps.push(workshop('m1'));
    });
    expect(real(issues)).toEqual([]);
  });
});

describe('check 12: the diagnostic covers every lesson', () => {
  it('flags a diagnostic with fewer questions than the unit has lessons', () => {
    const { issues, root } = load((files) => {
      addLesson(files, 'l2', 'lg');
      lesson(files, 'courses/c1/u1/unit.yaml').diagnostic = { questions: 1, pass: 1 };
    });
    expect(real(issues)).toEqual([
      issue(
        'error',
        'content/courses/c1/u1/unit.yaml',
        lineOf(root, 'courses/c1/u1/unit.yaml', 'questions: 1'),
        'The diagnostic asks 1 question but the unit has 2 lessons. It needs at least one per lesson.',
      ),
    ]);
  });
});

describe('check 13: Test yourself warnings', () => {
  it('still returns a bundle, and the issues are warnings', () => {
    const { bundle, issues } = load();
    expect(bundle).not.toBeNull();
    expect(issues).toHaveLength(3);
    expect(issues.every((i) => i.severity === 'warning')).toBe(true);
    expect(issues.map((i) => i.message)).toEqual([
      'Test yourself: course "c1" has 15 questions. A 30-question challenge with no repeats needs 60.',
      'Test yourself: unit "u1" has 15 questions. A 30-question challenge with no repeats needs 60.',
      'Test yourself: path "interview-ready" has 15 questions. A 30-question challenge with no repeats needs 60.',
    ]);
  });

  it('adds up questions across lessons and stops warning at 60', () => {
    const { issues } = load((files) => {
      for (const [id, prefix] of [['l2', 'lg'], ['l3', 'lh'], ['l4', 'li']] as const) addLesson(files, id, prefix);
    });
    expect(issues).toEqual([]);
  });
});

describe('check 14: no giveaways', () => {
  /** Keeps `choices` multiple-choice questions (the check plus pool entries) and makes the rest matching. */
  function withChoiceCount(doc: Doc, choices: number) {
    doc.pool = doc.pool.map((q: Doc, i: number) =>
      i < choices - 1 ? choiceQuestion(q.id, q.concept, q.difficulty) : matchQuestion(q.id, q.concept, q.difficulty),
    );
  }
  /** Makes the right option (b) one character longer than the others, or equal to the longest other. */
  const longest = (q: Doc) => {
    q.options[1].text = 'Claim about b+';
  };
  const tie = (q: Doc) => {
    q.options[1].text = 'Claim about b+';
    q.options[0].text = 'Claim about a+';
  };
  const choiceQuestions = (doc: Doc): Doc[] => [doc.steps[1], ...doc.pool.filter((q: Doc) => q.options)];
  const LONGEST_MESSAGE = (n: number) =>
    `The right answer is the longest option in ${n} of 6 multiple-choice questions. Keep it to a third or fewer, so length doesn't give the answer away.`;

  it('fails a lesson where the right option is longest in 3 of 6 choice questions', () => {
    const { issues, root } = load((files) => {
      const doc = lesson(files);
      withChoiceCount(doc, 6);
      choiceQuestions(doc).slice(0, 3).forEach(longest);
    });
    expect(real(issues)).toEqual([
      issue('error', LESSON_FILE, lineOf(root, LESSON, 'pool:'), LONGEST_MESSAGE(3)),
    ]);
  });

  it('passes with 2 of 6', () => {
    const { issues } = load((files) => {
      const doc = lesson(files);
      withChoiceCount(doc, 6);
      choiceQuestions(doc).slice(0, 2).forEach(longest);
    });
    expect(real(issues)).toEqual([]);
  });

  it('does not count a tie for longest', () => {
    const { issues } = load((files) => {
      const doc = lesson(files);
      withChoiceCount(doc, 6);
      choiceQuestions(doc).slice(0, 4).forEach(tie);
    });
    expect(real(issues)).toEqual([]);
  });

  it('warns when the right option is more than 25% longer than every other', () => {
    const { issues, root, bundle } = load((files) => {
      lesson(files).pool[0].options[1].text = 'Claim about b with much more';
    });
    expect(bundle).not.toBeNull();
    expect(real(issues)).toEqual([
      issue(
        'warning',
        LESSON_FILE,
        lineOf(root, LESSON, 'Claim about b with much more'),
        'Question "lf-pool-1": the right answer is much longer than the others, which gives it away.',
      ),
    ]);
  });

  it('flags "All of the above" and "None of the above" in any case', () => {
    const { issues, root } = load((files) => {
      const doc = lesson(files);
      doc.pool[0].options[2].text = 'All of the above';
      doc.pool[1].options[2].text = 'none OF the above.';
      doc.steps[1].again.options[2].text = 'None of the above';
    });
    expect(real(issues)).toEqual([
      issue('error', LESSON_FILE, lineOf(root, LESSON, 'text: None of the above'), `"None of the above" isn't allowed as an option. Name the option instead.`),
      issue('error', LESSON_FILE, lineOf(root, LESSON, 'text: All of the above'), `"All of the above" isn't allowed as an option. Name the option instead.`),
      issue('error', LESSON_FILE, lineOf(root, LESSON, 'text: none OF the above.'), `"none OF the above." isn't allowed as an option. Name the option instead.`),
    ]);
  });

  it('finds "All of the above" through markdown, spacing, case, and trailing punctuation', () => {
    const variants = ['All of the above.', 'all  of the ABOVE!', '**None of the above**', '`none of the above`', '*All of the above*?', '  none\tof  the above  '];
    const { issues } = load((files) => {
      const doc = lesson(files);
      variants.forEach((text, i) => {
        doc.pool[i].options[2].text = text;
      });
    });
    expect(real(issues).filter((i) => i.message.includes("isn't allowed as an option"))).toHaveLength(variants.length);
  });

  it('does not flag an option that merely contains the phrase', () => {
    const { issues } = load((files) => {
      lesson(files).pool[0].options[2].text = 'Both of the above, plus one more';
    });
    expect(real(issues).filter((i) => i.message.includes("isn't allowed as an option"))).toEqual([]);
  });

  it('flags "All of the above" in a mock choice exercise', () => {
    const { issues, root } = load((files) => {
      const mock = mockFixture('m1');
      (mock.steps[0]!.exercise as { options: { text: string }[] }).options[2]!.text = 'All of the above.';
      files['mocks/m1.yaml'] = mock;
    });
    expect(real(issues)).toEqual([
      issue(
        'error',
        'content/mocks/m1.yaml',
        lineOf(root, 'mocks/m1.yaml', 'text: All of the above.'),
        `"All of the above." isn't allowed as an option. Name the option instead.`,
      ),
    ]);
  });

  it('flags "All of the above" in a mock deep-dive option', () => {
    const { issues, root } = load((files) => {
      const mock = mockFixture('m1');
      const opts = (mock.steps[0]!.exercise as { options: { id: string; text: string; why: string }[] }).options;
      opts[2]!.text = 'All of the above.';
      mock.steps[0]!.exercise = {
        type: 'deep-dives',
        prompt: 'Fix each one.',
        items: [{ id: 'hot-key', bottleneck: 'One key is hot.', options: opts, answer: 'b' }],
      } as never;
      files['mocks/m1.yaml'] = mock;
    });
    expect(real(issues)).toEqual([
      issue(
        'error',
        'content/mocks/m1.yaml',
        lineOf(root, 'mocks/m1.yaml', 'text: All of the above.'),
        `"All of the above." isn't allowed as an option. Name the option instead.`,
      ),
    ]);
  });

  it('warns when every question is multiple choice', () => {
    const { issues, root } = load((files) => {
      const doc = lesson(files);
      doc.pool = doc.pool.map((q: Doc) => choiceQuestion(q.id, q.concept, q.difficulty));
    });
    expect(real(issues)).toEqual([
      issue(
        'warning',
        LESSON_FILE,
        lineOf(root, LESSON, 'pool:'),
        'Every question here is multiple choice. Use true or false or matching where they fit better.',
      ),
    ]);
  });

  it('warns when 4 or more true or false questions are mostly one answer', () => {
    const { issues, root } = load((files) => {
      const doc = lesson(files);
      doc.pool = doc.pool.map((q: Doc, i: number) =>
        i >= 8 ? trueFalseQuestion(q.id, q.concept, q.difficulty, false) : q,
      );
    });
    expect(real(issues)).toEqual([
      issue(
        'warning',
        LESSON_FILE,
        lineOf(root, LESSON, 'pool:'),
        '0 of 6 true or false questions are true. Keep it between 30% and 70% true, so guessing one way doesn\'t work.',
      ),
    ]);
  });

  it('leaves a balanced true or false mix alone', () => {
    const { issues } = load((files) => {
      const doc = lesson(files);
      doc.pool = doc.pool.map((q: Doc, i: number) =>
        i >= 8 ? trueFalseQuestion(q.id, q.concept, q.difficulty, i % 2 === 0) : q,
      );
    });
    expect(real(issues)).toEqual([]);
  });
});

describe('files that are folders', () => {
  it('reports a lesson.yaml folder as an error, never a throw', () => {
    const { issues, bundle } = load((files) => {
      delete files[LESSON];
      files['courses/c1/u1/l1/lesson.yaml/keep.txt'] = 'x';
    });
    expect(bundle).toBeNull();
    expect(real(issues)).toContainEqual(
      issue('error', LESSON_FILE, 1, 'lesson.yaml is a folder, not a file.', 1),
    );
  });

  it('reports an example file that is a folder as missing', () => {
    const { issues, bundle } = load((files) => {
      delete files['courses/c1/u1/l1/examples/python/solution.py'];
      files['courses/c1/u1/l1/examples/python/solution.py/keep.txt'] = 'x';
    });
    expect(bundle).toBeNull();
    expect(real(issues).map((i) => i.message)).toEqual([
      'This example step is missing: examples/python/solution.py.',
    ]);
  });

  it('reports faq.yaml, retired.yaml, and released-ids.txt folders as errors', () => {
    for (const name of ['faq.yaml', 'retired.yaml', 'released-ids.txt']) {
      const { issues, bundle } = load((files) => {
        files[`${name}/keep.txt`] = 'x';
      });
      expect(bundle, name).toBeNull();
      expect(real(issues).map((i) => i.message), name).toEqual([`${name} is a folder, not a file.`]);
    }
  });
});

describe('check 8: explicit-indent block scalars', () => {
  it('places an error column inside a |2 block, counting the retained spaces', () => {
    const doc = lessonFixture();
    (doc.steps[0] as Doc).body = 'BODYMARK';
    const lines = stringify(doc).split('\n');
    const at = lines.findIndex((line) => line.includes('body: BODYMARK'));
    const indent = ' '.repeat(lines[at]!.length - lines[at]!.trimStart().length);
    // The content indent is the key's indent plus 2; the extra two spaces are part of the text.
    lines.splice(at, 1, `${indent}body: |2`, `${indent}    Has <b>bold</b> html.`);
    const { issues } = load((files) => {
      files[LESSON] = lines.join('\n');
    });
    const column = indent.length + 4 + 'Has '.length + 1;
    expect(real(issues)).toEqual([
      issue('error', LESSON_FILE, at + 2, "Raw HTML isn't allowed. Use **bold** or *italic*.", column),
    ]);
  });
});

describe('check 10: regions out of order', () => {
  it('flags an endregion that comes before region show', () => {
    const { issues, root } = load((files) => {
      files['courses/c1/u1/l1/examples/go/solution.go'] = '// endregion\n// region show\na\n';
    });
    expect(real(issues)).toEqual([
      issue(
        'error',
        LESSON_FILE,
        lineOf(root, LESSON, 'kind: example'),
        'examples/go/solution.go has a "region show" block with no "endregion".',
      ),
    ]);
  });
});

describe('duplicate step IDs are reported once', () => {
  it('reports a repeated check step ID once, not in both checks 3 and 4', () => {
    const { issues } = load((files) => {
      lesson(files).steps.push({ ...lesson(files).steps[1] });
    });
    const dupes = real(issues).filter((i) => i.message.includes('"lf-check-1"'));
    expect(dupes).toHaveLength(1);
  });

  it('reports a repeated rule step ID once', () => {
    const { issues } = load((files) => {
      const rule = { id: 'r1', kind: 'rule', text: 'Keep it.' };
      lesson(files).steps.push(rule, { ...rule });
    });
    expect(real(issues).filter((i) => i.message.includes('"r1"'))).toHaveLength(1);
  });
});

describe('other loader behavior', () => {
  it('skips dot files and dot folders', () => {
    const { issues, bundle } = load((files) => {
      files['.hidden/lesson.yaml'] = 'nope';
      files['courses/c1/.git/x.txt'] = 'x';
      files['courses/c1/u1/.DS_Store'] = 'x';
      files['courses/c1/u1/.draft/lesson.yaml'] = 'nope: [';
      files['mocks/.m1.yaml'] = 'nope: [';
    });
    expect(bundle).not.toBeNull();
    expect(issues.every((i) => TEST_YOURSELF.test(i.message))).toBe(true);
  });

  it('loads an empty content folder with a missing path.yaml error only', () => {
    const { issues, bundle } = load((files) => {
      for (const key of Object.keys(files)) delete files[key];
    });
    expect(bundle).toBeNull();
    expect(issues.map((i) => i.message)).toEqual(['Missing path.yaml.']);
  });

  it('reports a YAML syntax error in a lesson and skips its schema', () => {
    const { issues, bundle } = load((files) => {
      files[LESSON] = 'id: l1\ntitle: [unclosed\nsteps: x\n';
    });
    expect(bundle).toBeNull();
    const errors = real(issues).filter((i) => i.file === LESSON_FILE);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.every((i) => i.message.startsWith('YAML syntax: '))).toBe(true);
  });

  it('gives only the schema error for an unknown puzzle rule type', () => {
    const { issues } = load((files) => {
      const puzzle = puzzleFixture();
      (puzzle.rules[0] as Doc).type = 'sideways';
      lesson(files).steps.push({ id: 'build-1', kind: 'build', body: 'Order.', puzzle });
    });
    const errors = real(issues);
    expect(errors).toHaveLength(1);
    expect(errors[0]?.message).toMatch(/^Unknown `type` `sideways`/);
  });

  it('gives only the schema error for an unknown puzzle rule type in a mock', () => {
    const { issues } = load((files) => {
      const mock = mockFixture('m1');
      const puzzle = puzzleFixture();
      (puzzle.rules[0] as Doc).type = 'sideways';
      (mock.steps[0] as Doc).exercise = { type: 'order', puzzle };
      files['mocks/m1.yaml'] = mock;
    });
    const errors = real(issues);
    expect(errors).toHaveLength(1);
    expect(errors[0]?.message).toMatch(/^Unknown `type` `sideways`/);
  });

  it('reports a unit listed twice in a course and a course twice in the path', () => {
    const { issues } = load((files) => {
      lesson(files, 'courses/c1/course.yaml').units.push('u1');
      lesson(files, 'path.yaml').courses.push('c1');
    });
    expect(real(issues).map((i) => i.message).sort()).toEqual([
      'Course "c1" is listed twice.',
      'Unit "u1" is listed twice.',
    ]);
  });

  it('removes duplicate identical issues from a reused YAML alias', () => {
    const { issues } = load((files) => {
      const doc = lesson(files);
      const shared = { name: 'coats', caption: 'Fig. 9 · Shared', bogus: 1 };
      doc.steps[0].figure = shared;
      doc.steps[2].figure = shared; // stringify writes the second use as an alias
    });
    expect(real(issues).filter((i) => i.message === 'Unknown field `bogus`.')).toHaveLength(1);
  });
});

describe('check 14 boundaries', () => {
  const textOf = (n: number) => 'Claim about '.padEnd(n, 'x');
  /** Every option 16 characters long, then the right one (b) set to `rightLength`. */
  function withRightLength(doc: Doc, rightLength: number) {
    for (const q of [doc.pool[0]]) {
      q.options[0].text = textOf(16);
      q.options[2].text = textOf(16);
      q.options[1].text = textOf(rightLength);
    }
  }

  it('does not warn at exactly 25% longer, and warns one character past', () => {
    const at = load((files) => withRightLength(lesson(files), 20));
    expect(real(at.issues)).toEqual([]);
    const past = load((files) => withRightLength(lesson(files), 21));
    expect(real(past.issues).map((i) => i.message)).toEqual([
      'Question "lf-pool-1": the right answer is much longer than the others, which gives it away.',
    ]);
  });

  /** 10 true or false questions, `trues` of them true. */
  function withTrues(doc: Doc, trues: number) {
    doc.pool = doc.pool.map((q: Doc, i: number) =>
      i >= 4 ? trueFalseQuestion(q.id, q.concept, q.difficulty, i - 4 < trues) : q,
    );
  }

  it('stays quiet at 30% and 70% true, and warns at 20% and 80%', () => {
    for (const trues of [3, 7]) {
      const { issues } = load((files) => withTrues(lesson(files), trues));
      expect(real(issues), String(trues)).toEqual([]);
    }
    for (const trues of [2, 8]) {
      const { issues } = load((files) => withTrues(lesson(files), trues));
      expect(real(issues).map((i) => i.message), String(trues)).toEqual([
        `${trues} of 10 true or false questions are true. Keep it between 30% and 70% true, so guessing one way doesn't work.`,
      ]);
    }
  });
});
