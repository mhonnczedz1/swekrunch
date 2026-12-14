// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { z } from 'zod';
import { LessonSchema, STEP_KINDS } from '../schema/index.ts';
import { formatIssue } from './issues.ts';
import { parseWith, readYaml, zodMessage } from './yaml.ts';

const FILE = 'content/courses/c1/u1/l1/lesson.yaml';

describe('formatIssue', () => {
  it('prints file:line:column severity: message', () => {
    expect(
      formatIssue({ severity: 'error', file: FILE, line: 12, column: 5, message: 'Missing `body`.' }),
    ).toBe('content/courses/c1/u1/l1/lesson.yaml:12:5 error: Missing `body`.');
  });
});

describe('readYaml raw scan', () => {
  it('flags a tab at its line and column, once per line', () => {
    const doc = readYaml(FILE, 'id: a\ntitle: b\n\tx: 1\nk:\t\t"v"\n');
    expect(doc.issues).toEqual([
      { severity: 'error', file: FILE, line: 3, column: 1, message: 'Tab character. Indent with spaces.' },
      { severity: 'error', file: FILE, line: 4, column: 3, message: 'Tab character. Indent with spaces.' },
    ]);
  });

  it('flags a curly quote at its column', () => {
    const text = 'a: 1\nb: 2\nc: 3\nd: 4\ne: 5\nf: 6\nanswer: “b”\n';
    const doc = readYaml(FILE, text);
    expect(doc.issues).toEqual([
      {
        severity: 'error',
        file: FILE,
        line: 7,
        column: 9,
        message: 'Curly quote. Use a straight quote (" or \').',
      },
    ]);
  });

  it('reports one error per line, at the first bad column, when a tab and a curly quote share a line', () => {
    const doc = readYaml(FILE, 'a: ‘x’\tb\n');
    expect(doc.issues).toHaveLength(1);
    expect(doc.issues[0]).toMatchObject({ line: 1, column: 4, message: expect.stringContaining('Curly quote') });
  });

  it('counts columns the same way on CRLF files', () => {
    const doc = readYaml(FILE, 'a: 1\r\nb: “x”\r\n');
    expect(doc.issues).toMatchObject([{ line: 2, column: 4 }]);
    expect(doc.data).toEqual({ a: 1, b: '“x”' });
  });
});

describe('readYaml YAML errors', () => {
  it('reports a duplicate key at the second key', () => {
    const doc = readYaml(FILE, 'id: a\ntitle: one\nsummary: x\ntitle: two\n');
    expect(doc.issues).toEqual([
      { severity: 'error', file: FILE, line: 4, column: 1, message: 'Duplicate key "title".' },
    ]);
  });

  it('reports a quoted duplicate key by its name', () => {
    const doc = readYaml(FILE, '"title": a\n"title": b\n');
    expect(doc.issues).toMatchObject([{ line: 2, message: 'Duplicate key "title".' }]);
  });

  it('reports an unclosed [ as one YAML syntax error with a line', () => {
    const doc = readYaml(FILE, 'id: a\nlist: [1, 2\nnext: 3\n');
    expect(doc.issues).toHaveLength(1);
    expect(doc.issues[0]).toMatchObject({ severity: 'error', file: FILE, line: 3 });
    expect(doc.issues[0]?.message).toMatch(/^YAML syntax: /);
    expect(doc.issues[0]?.message).not.toMatch(/\n| at line \d/);
  });

  it('does not add a YAML error on a line the raw scan already flagged', () => {
    const doc = readYaml(FILE, 'a: 1\nb:\n\tc: 2\n');
    expect(doc.issues).toHaveLength(1);
    expect(doc.issues[0]?.message).toBe('Tab character. Indent with spaces.');
  });

  it('reports a file with several documents', () => {
    const doc = readYaml(FILE, 'a: 1\n---\nb: 2\n');
    expect(doc.issues).toMatchObject([{ line: 2, message: expect.stringMatching(/^YAML syntax: /) }]);
  });

  it('has no issues for clean text', () => {
    const doc = readYaml(FILE, 'a: 1\nb: [x, y]\n');
    expect(doc.issues).toEqual([]);
    expect(doc.data).toEqual({ a: 1, b: ['x', 'y'] });
  });
});

describe('locate', () => {
  const text = [
    'id: lesson-one', // 1
    'title: A title', // 2
    'steps:', // 3
    '  - kind: hook', // 4
    '    id: h', // 5
    '    body: |', // 6
    '      First line.', // 7
    '      Second line.', // 8
    '    note: >-', // 9
    '      Folded.', // 10
    '    figure:', // 11
    '      name: coats', // 12
    '    tags: [a, b]', // 13
    '  - kind: explain', // 14
    '    body: "quoted"', // 15
  ].join('\n');
  const doc = readYaml(FILE, text);

  it('finds a scalar value', () => {
    expect(doc.locate(['title'])).toEqual({ line: 2, column: 8, contentLine: 2 });
    expect(doc.locate(['steps', 0, 'id'])).toEqual({ line: 5, column: 9, contentLine: 5 });
    expect(doc.locate(['steps', 1, 'body'])).toEqual({ line: 15, column: 11, contentLine: 15 });
  });

  it('gives the line after the | or > for block scalars as contentLine', () => {
    expect(doc.locate(['steps', 0, 'body'])).toEqual({ line: 6, column: 11, contentLine: 7 });
    expect(doc.locate(['steps', 0, 'note'])).toEqual({ line: 9, column: 11, contentLine: 10 });
  });

  it('points at the key for a map or list value', () => {
    expect(doc.locate(['steps'])).toMatchObject({ line: 3, column: 1 });
    expect(doc.locate(['steps', 0, 'figure'])).toMatchObject({ line: 11, column: 5 });
  });

  it('points at the first key of a list item that is a map', () => {
    expect(doc.locate(['steps', 0])).toMatchObject({ line: 4, column: 5 });
    expect(doc.locate(['steps', 1])).toMatchObject({ line: 14, column: 5 });
  });

  it('finds items of a flow list', () => {
    expect(doc.locate(['steps', 0, 'tags', 1])).toMatchObject({ line: 13, column: 15 });
  });

  it('falls back to the nearest existing parent for a missing key', () => {
    expect(doc.locate(['steps', 1, 'nope'])).toMatchObject({ line: 14, column: 5 });
    expect(doc.locate(['steps', 5, 'body'])).toMatchObject({ line: 3, column: 1 });
    expect(doc.locate(['missing', 'deeper'])).toMatchObject({ line: 1, column: 1 });
  });

  it('locates the root', () => {
    expect(doc.locate([])).toMatchObject({ line: 1, column: 1 });
  });

  it('locates a key itself on request', () => {
    expect(doc.locate(['steps', 0, 'figure'], 'key')).toMatchObject({ line: 11, column: 5 });
    expect(doc.locate(['title'], 'key')).toMatchObject({ line: 2, column: 1 });
  });

  it('falls back to 1:1 for an empty document', () => {
    expect(readYaml(FILE, '').locate(['a'])).toEqual({ line: 1, column: 1, contentLine: 1 });
  });
});

const hookStep = (extra = '') =>
  [
    '  - id: h',
    '    kind: hook',
    '    title: A hook',
    '    figure: { name: coats, caption: Cap }',
    extra,
  ]
    .filter(Boolean)
    .join('\n');

function lessonText(steps: string) {
  return [
    'id: lesson-one',
    'title: A lesson',
    'sources:',
    '  - { title: Src, url: "https://example.com" }',
    'concepts:',
    '  - { id: c, title: C }',
    'steps:',
    steps,
    '',
  ].join('\n');
}

describe('parseWith', () => {
  it('reports a step with no body at that step line', () => {
    const doc = readYaml(FILE, lessonText(hookStep()));
    const { value, issues } = parseWith(LessonSchema, doc);
    expect(value).toBeNull();
    expect(issues).toEqual([
      { severity: 'error', file: FILE, line: 8, column: 5, message: 'Missing `body`.' },
    ]);
  });

  it('reports an unknown field at its own line', () => {
    const doc = readYaml(FILE, lessonText(hookStep('    body: Hi.\n    figur: oops')));
    const { issues } = parseWith(LessonSchema, doc);
    expect(issues).toEqual([
      { severity: 'error', file: FILE, line: 13, column: 5, message: 'Unknown field `figur`.' },
    ]);
  });

  it('reports each unknown field separately', () => {
    const doc = readYaml(FILE, lessonText(hookStep('    body: Hi.\n    aaa: 1\n    bbb:\n      x: 1')));
    const { issues } = parseWith(LessonSchema, doc);
    expect(issues.map((i) => [i.line, i.column, i.message])).toEqual([
      [13, 5, 'Unknown field `aaa`.'],
      [14, 5, 'Unknown field `bbb`.'],
    ]);
  });

  it('reports an unknown step kind at its line', () => {
    const text = lessonText(hookStep('    body: Hi.').replace('kind: hook', 'kind: explian'));
    const { issues } = parseWith(LessonSchema, readYaml(FILE, text));
    expect(issues).toEqual([
      {
        severity: 'error',
        file: FILE,
        line: 9,
        column: 11,
        message:
          'Unknown step kind `explian`. Use one of: hook, explain, see, check, build, example, probe, rule, workshop.',
      },
    ]);
  });

  it('words size errors against the real lesson schema', () => {
    const text = [
      'id: lesson-one',
      'title: A lesson',
      'sources: []',
      'concepts:',
      '  - { id: c, title: C }',
      'steps:',
      '  - id: b',
      '    kind: build',
      '    body: Hi.',
      '    puzzle:',
      '      prompt: P',
      '      blocks: [{ id: a, text: A }, { id: b, text: B }]',
      '      rules: [{ type: first, block: a, why: W }]',
      '      answer: [a, b]',
      '      hints: [only one]',
      '',
    ].join('\n');
    const { issues } = parseWith(LessonSchema, readYaml(FILE, text));
    expect(issues.map((i) => [i.line, i.column, i.message])).toEqual([
      [3, 1, '`sources` needs at least 1 item.'],
      [15, 7, '`hints` needs exactly 2 items.'],
    ]);
  });

  it('returns the value for a valid lesson', () => {
    const doc = readYaml(FILE, lessonText(hookStep('    body: Hi.')));
    const { value, issues } = parseWith(LessonSchema, doc);
    expect(issues).toEqual([]);
    expect(value?.steps).toHaveLength(1);
  });

  it('keeps the raw-scan issues next to the schema result', () => {
    const text = lessonText(hookStep('    body: “Hi”.'));
    const { value, issues } = parseWith(LessonSchema, readYaml(FILE, text));
    expect(value).not.toBeNull();
    expect(issues).toMatchObject([{ line: 12, column: 11, message: expect.stringContaining('Curly quote') }]);
  });

  it('merges raw-scan and schema issues in file order', () => {
    const text = lessonText(hookStep('    figur: “x”').replace('title: A hook', 'title: “A hook”'));
    const { issues } = parseWith(LessonSchema, readYaml(FILE, text));
    expect(issues.map((i) => [i.line, i.message.split('.')[0]])).toEqual([
      [8, 'Missing `body`'],
      [10, 'Curly quote'],
      [12, 'Curly quote'],
    ]);
  });

  it('keeps a missing-field error that lands on a line with a curly quote or tab', () => {
    const text = lessonText(hookStep().replace('  - id: h', '  - id: h # “note”'));
    const { issues } = parseWith(LessonSchema, readYaml(FILE, text));
    const onLine = (line: number) => issues.filter((i) => i.line === line).map((i) => i.message.split('.')[0]);
    expect(issues.map((i) => i.message.split('.')[0])).toContain('Missing `body`');
    expect(onLine(8)).toEqual(expect.arrayContaining(['Missing `body`', expect.stringContaining('Curly quote')]));
  });

  it('skips the schema and returns the YAML errors when the text does not parse', () => {
    const doc = readYaml(FILE, 'id: a\nlist: [1, 2\nnext: 3\n');
    const { value, issues } = parseWith(LessonSchema, doc);
    expect(value).toBeNull();
    expect(issues).toEqual(doc.issues);
    expect(issues).toHaveLength(1);
  });

  it('reports an empty file in plain words', () => {
    const { value, issues } = parseWith(LessonSchema, readYaml(FILE, ''));
    expect(value).toBeNull();
    expect(issues).toHaveLength(1);
    expect(issues[0]).toMatchObject({ line: 1, column: 1 });
    expect(issues[0]?.message).not.toMatch(/zod/i);
  });

  it('works with a non-lesson schema', () => {
    const schema = z.strictObject({ n: z.number() });
    expect(parseWith(schema, readYaml(FILE, 'n: 3\n')).value).toEqual({ n: 3 });
    expect(parseWith(schema, readYaml(FILE, 'n: x\n')).issues).toMatchObject([
      { line: 1, column: 4, message: expect.stringMatching(/^`n`: /) },
    ]);
  });
});

describe('zodMessage', () => {
  function issuesOf(schema: z.ZodType, data: unknown) {
    const result = schema.safeParse(data);
    return result.success ? [] : result.error.issues;
  }

  it('words array sizes', () => {
    const one = issuesOf(z.object({ steps: z.array(z.string()).min(1) }), { steps: [] });
    expect(zodMessage(one[0]!)).toBe('`steps` needs at least 1 item.');
    const three = issuesOf(z.object({ options: z.array(z.string()).min(3) }), { options: [] });
    expect(zodMessage(three[0]!)).toBe('`options` needs at least 3 items.');
    const max = issuesOf(z.object({ options: z.array(z.string()).max(6) }), { options: Array(7).fill('x') });
    expect(zodMessage(max[0]!)).toBe('`options` needs at most 6 items.');
  });

  it('says hints need exactly 2 items, too few or too many', () => {
    const hints = z.object({ hints: z.tuple([z.string(), z.string()]) });
    expect(zodMessage(issuesOf(hints, { hints: ['a'] })[0]!)).toBe('`hints` needs exactly 2 items.');
    expect(zodMessage(issuesOf(hints, { hints: ['a', 'b', 'c'] })[0]!)).toBe('`hints` needs exactly 2 items.');
  });

  it('falls back to the field name and the Zod message', () => {
    const [issue] = issuesOf(z.object({ title: z.string() }), { title: 5 });
    expect(zodMessage(issue!)).toBe('`title`: Invalid input: expected string, received number');
  });

  it('names a list item by its place', () => {
    const [issue] = issuesOf(z.object({ points: z.array(z.string()) }), { points: ['a', 5] });
    expect(zodMessage(issue!)).toBe('`points` item 2: Invalid input: expected string, received number');
  });

  it('builds the unknown-kind list from STEP_KINDS', () => {
    const result = LessonSchema.safeParse({ steps: [{ kind: 'nope' }] });
    const issue = result.success ? undefined : result.error.issues.find((i) => i.code === 'invalid_union');
    expect(issue).toBeDefined();
    expect(zodMessage(issue!, { steps: [{ kind: 'nope' }] })).toBe(
      `Unknown step kind \`nope\`. Use one of: ${STEP_KINDS.join(', ')}.`,
    );
  });
});
