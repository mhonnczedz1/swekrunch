// @vitest-environment node
import { renameSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { makeContentTree, mockFixture, removeFixtureTrees } from './fixture-tree.ts';
import { collectIds, diffIds, ledgerRemovals, mergeLedger, parseLedger } from './ids.ts';
import type { ContentIssue } from './issues.ts';
import { loadContent } from './load.ts';
import type { LoadOptions } from './load.ts';
import type { LedgerKey } from '../schema/meta.ts';

afterAll(removeFixtureTrees);

const key = (text: string): LedgerKey => text;
const keys = (...texts: string[]): LedgerKey[] => texts.map(key);

const TEST_YOURSELF = /^Test yourself: /;
const real = (issues: ContentIssue[]) => issues.filter((i) => !TEST_YOURSELF.test(i.message));

/** Every ID the plain fixture tree holds, sorted. */
const FIXTURE_IDS = [
  'course:c1',
  'lesson:l1',
  ...Array.from({ length: 14 }, (_, i) => `question:lf-pool-${i + 1}`),
  'question:lf-check-1',
  'step:l1#code',
  'step:l1#intro',
  'unit:u1',
].sort();

const LEDGER_FILE = 'content/released-ids.txt';
const RETIRED_FILE = 'content/retired.yaml';

function load(files: Record<string, unknown>, opts?: LoadOptions) {
  const root = makeContentTree((tree) => Object.assign(tree, files));
  return loadContent(root, opts);
}

const ledger = (...lines: string[]) => `${lines.join('\n')}\n`;

describe('collectIds', () => {
  it('lists every ID of the fixture tree, sorted and unique', () => {
    const { bundle } = load({});
    expect(bundle).not.toBeNull();
    expect(collectIds(bundle!)).toEqual(FIXTURE_IDS);
  });

  it('has one entry per kind: rule steps, mocks, mock steps, and FAQ entries too', () => {
    const { bundle } = load({
      'courses/c1/u1/l1/lesson.yaml': (() => {
        const lesson = makeLesson();
        lesson.steps.push({ id: 'one-rule', kind: 'rule', text: 'A rule to keep.' });
        return lesson;
      })(),
      'mocks/m1.yaml': mockFixture('m1'),
      'faq.yaml': [{ id: 'why-this', q: 'Why this?', a: 'Because it helps.' }],
    });
    expect(bundle).not.toBeNull();
    const ids = collectIds(bundle!);
    for (const expected of ['rule:one-rule', 'mock:m1', 'mock-step:m1#s1', 'faq:why-this', 'step:l1#intro']) {
      expect(ids).toContain(expected);
    }
    expect(ids).not.toContain('step:l1#one-rule');
    expect(ids).toEqual([...new Set(ids)].sort());
  });
});

// The fixture lesson, taken out of a throwaway tree so a test can add to it.
function makeLesson() {
  let lesson: { steps: Record<string, unknown>[] } | undefined;
  makeContentTree((files) => {
    lesson = files['courses/c1/u1/l1/lesson.yaml'] as typeof lesson;
  });
  return lesson!;
}

describe('parseLedger and mergeLedger', () => {
  it('reads one key per line and ignores blank lines', () => {
    expect(parseLedger('course:c1\n\nlesson:l1\n')).toEqual(keys('course:c1', 'lesson:l1'));
  });

  it('keeps a line that is no longer in content, and its output is sorted', () => {
    const merged = mergeLedger(keys('lesson:old', 'course:c1'), keys('unit:u1', 'course:c1'));
    expect(merged).toBe('course:c1\nlesson:old\nunit:u1\n');
  });
});

describe('diffIds', () => {
  const retired = { retired: [{ id: key('lesson:old'), reason: 'Merged into another lesson.' }] };

  it('finds gone, reused, and unreleased IDs', () => {
    const result = diffIds({
      current: keys('course:c1', 'lesson:old', 'unit:u1'),
      released: keys('course:c1', 'lesson:old', 'question:q-9'),
      retired,
    });
    expect(result).toEqual({ gone: ['question:q-9'], reused: ['lesson:old'], unreleased: ['unit:u1'] });
  });

  it('lets a retired ID that never shipped be used', () => {
    const result = diffIds({ current: keys('lesson:old'), released: [], retired });
    expect(result.reused).toEqual([]);
  });

  it('does not call a retired, shipped, removed ID gone', () => {
    const result = diffIds({ current: [], released: keys('lesson:old'), retired });
    expect(result).toEqual({ gone: [], reused: [], unreleased: [] });
  });
});

describe('ledgerRemovals', () => {
  it('lists lines that were in the previous ledger and are not in the next', () => {
    expect(ledgerRemovals('a\nb\n', 'a\n')).toEqual(['b']);
  });
});

describe('the ledger checks in loadContent', () => {
  it('stays quiet when there is no ledger and strict is off (nothing has shipped)', () => {
    const { bundle, issues } = load({}, { strict: false });
    expect(real(issues)).toEqual([]);
    expect(bundle).not.toBeNull();
  });

  it('accepts a complete ledger, and a blank line in it', () => {
    const { bundle, issues } = load({ 'released-ids.txt': `${FIXTURE_IDS.join('\n')}\n\n` }, { strict: true });
    expect(real(issues)).toEqual([]);
    expect(bundle).not.toBeNull();
  });

  it('reports a shipped ID that is gone, at its ledger line', () => {
    const { bundle, issues } = load({ 'released-ids.txt': ledger(...FIXTURE_IDS, 'question:lf-pool-99') });
    const line = FIXTURE_IDS.length + 1;
    expect(real(issues)).toContainEqual({
      severity: 'error',
      file: LEDGER_FILE,
      line,
      column: 1,
      message: '"question:lf-pool-99" shipped and is gone. Restore it, or list it in content/retired.yaml.',
    });
    expect(bundle).toBeNull();
  });

  it('is happy when a gone ID is listed in retired.yaml', () => {
    const { bundle, issues } = load({
      'released-ids.txt': ledger(...[...FIXTURE_IDS, 'question:lf-pool-99'].sort()),
      'retired.yaml': { retired: [{ id: 'question:lf-pool-99', reason: 'Replaced by a better question.' }] },
    });
    expect(real(issues)).toEqual([]);
    expect(bundle).not.toBeNull();
  });

  it('reports a retired ID that is used again, at its retired.yaml line', () => {
    const { issues } = load({
      'released-ids.txt': ledger(...FIXTURE_IDS),
      'retired.yaml': [
        'retired:',
        '  - id: lesson:other',
        '    reason: Gone.',
        '  - id: question:lf-pool-9',
        '    reason: Dropped long ago.',
        '',
      ].join('\n'),
    });
    expect(real(issues)).toEqual([
      {
        severity: 'error',
        file: RETIRED_FILE,
        line: 4,
        column: 9,
        message: '"question:lf-pool-9" is retired. IDs are never reused, so pick a new one.',
      },
    ]);
  });

  it('allows a retired ID that never shipped', () => {
    const { issues } = load({
      'released-ids.txt': ledger(...FIXTURE_IDS.filter((id) => id !== 'question:lf-pool-9')),
      'retired.yaml': { retired: [{ id: 'question:lf-pool-9', reason: 'Tried and dropped before release.' }] },
    });
    expect(real(issues).filter((i) => i.severity === 'error')).toEqual([]);
  });

  it('counts IDs that are not in the ledger yet: a warning, and an error with strict', () => {
    const text = ledger(...FIXTURE_IDS.slice(3));
    const [a, b, c] = FIXTURE_IDS;
    const message = `3 new IDs aren't in content/released-ids.txt yet (${a}, ${b}, ${c}). Run npm run content:lock.`;
    const lax = load({ 'released-ids.txt': text });
    expect(real(lax.issues)).toEqual([{ severity: 'warning', file: LEDGER_FILE, line: 1, column: 1, message }]);
    expect(lax.bundle).not.toBeNull();

    const strict = load({ 'released-ids.txt': text }, { strict: true });
    expect(real(strict.issues)).toEqual([{ severity: 'error', file: LEDGER_FILE, line: 1, column: 1, message }]);
    expect(strict.bundle).toBeNull();
  });

  it('says "1 new ID isn\'t" for a single new ID', () => {
    const { issues } = load({ 'released-ids.txt': ledger(...FIXTURE_IDS.slice(1)) });
    expect(real(issues).map((i) => i.message)).toEqual([
      `1 new ID isn't in content/released-ids.txt yet (${FIXTURE_IDS[0]}). Run npm run content:lock.`,
    ]);
  });

  it('names the first 5 new IDs and counts the rest', () => {
    const { issues } = load({ 'released-ids.txt': ledger(...FIXTURE_IDS.slice(7)) });
    const named = FIXTURE_IDS.slice(0, 5).join(', ');
    expect(real(issues).map((i) => i.message)).toEqual([
      `7 new IDs aren't in content/released-ids.txt yet (${named}, and 2 more). Run npm run content:lock.`,
    ]);
  });

  it('names the ledger by the root folder it was given', () => {
    const root = makeContentTree();
    const other = join(dirname(root), 'lessons-src');
    renameSync(root, other);
    writeFileSync(join(other, 'released-ids.txt'), ledger(...FIXTURE_IDS.filter((id) => id !== 'unit:u1'), 'lesson:old'));
    const { issues } = loadContent(other, { previousLedger: ledger(...FIXTURE_IDS, 'lesson:old', 'lesson:older') });
    const messages = real(issues).map((i) => i.message);
    expect(messages).toContain('"lesson:older" was deleted from lessons-src/released-ids.txt. Lines are never removed. Retire the ID instead.');
    expect(messages).toContain('1 new ID isn\'t in lessons-src/released-ids.txt yet (unit:u1). Run npm run content:lock.');
    expect(messages.join('\n')).not.toContain('content/released-ids.txt');
  });

  it('reports a line that is not an ID, at that line', () => {
    const { issues, bundle } = load({ 'released-ids.txt': ledger(...FIXTURE_IDS, 'nonsense') });
    const bad = real(issues).filter((i) => i.severity === 'error');
    expect(bad).toHaveLength(1);
    expect(bad[0]).toMatchObject({ file: LEDGER_FILE, line: FIXTURE_IDS.length + 1, column: 1 });
    expect(bad[0]?.message).toContain('nonsense');
    expect(bundle).toBeNull();
  });

  it('reports each deleted line when given the previous ledger, and skips it when not', () => {
    const files = { 'released-ids.txt': ledger(...FIXTURE_IDS) };
    const previous = ledger('lesson:old', ...FIXTURE_IDS);
    const { issues, bundle } = load(files, { previousLedger: previous });
    expect(real(issues)).toEqual([
      {
        severity: 'error',
        file: LEDGER_FILE,
        line: 1,
        column: 1,
        message: '"lesson:old" was deleted from content/released-ids.txt. Lines are never removed. Retire the ID instead.',
      },
    ]);
    expect(bundle).toBeNull();
    for (const previousLedger of [null, undefined]) {
      expect(real(load(files, { previousLedger }).issues)).toEqual([]);
    }
  });

  it('errors in strict mode when IDs exist but there is no ledger', () => {
    const { issues, bundle } = load({}, { strict: true });
    expect(real(issues)).toEqual([
      {
        severity: 'error',
        file: LEDGER_FILE,
        line: 1,
        column: 1,
        message: 'content/released-ids.txt is missing. Run npm run content:lock.',
      },
    ]);
    expect(bundle).toBeNull();
  });

  it('stays silent without strict when there is no ledger', () => {
    const { issues, bundle } = load({});
    expect(real(issues)).toEqual([]);
    expect(bundle).not.toBeNull();
  });

  it('reports the deleted lines when previousLedger is given and the ledger is missing', () => {
    const { issues } = load({}, { previousLedger: ledger('lesson:old') });
    expect(real(issues).map((i) => i.message)).toEqual([
      '"lesson:old" was deleted from content/released-ids.txt. Lines are never removed. Retire the ID instead.',
    ]);
  });

  describe('ledger format', () => {
    const sorted = FIXTURE_IDS;
    const find = (issues: ContentIssue[], text: string) => issues.filter((i) => i.message.includes(text));

    it('warns about an unsorted ledger at the first line out of order, and errors with strict', () => {
      const lines = [...sorted];
      [lines[2], lines[3]] = [lines[3]!, lines[2]!];
      const text = ledger(...lines);
      const lax = load({ 'released-ids.txt': text });
      expect(real(lax.issues)).toEqual([
        { severity: 'warning', file: LEDGER_FILE, line: 4, column: 1, message: "content/released-ids.txt isn't sorted. Run npm run content:lock." },
      ]);
      expect(lax.bundle).not.toBeNull();
      const strict = load({ 'released-ids.txt': text }, { strict: true });
      expect(find(strict.issues, "isn't sorted")).toEqual([
        { severity: 'error', file: LEDGER_FILE, line: 4, column: 1, message: "content/released-ids.txt isn't sorted. Run npm run content:lock." },
      ]);
      expect(strict.bundle).toBeNull();
    });

    it('warns about a duplicate line at its second occurrence, and errors with strict', () => {
      const text = ledger(...sorted.slice(0, 3), sorted[2]!, ...sorted.slice(3));
      const lax = load({ 'released-ids.txt': text });
      expect(real(lax.issues)).toEqual([
        { severity: 'warning', file: LEDGER_FILE, line: 4, column: 1, message: 'content/released-ids.txt has a duplicate line. Run npm run content:lock.' },
      ]);
      const strict = load({ 'released-ids.txt': text }, { strict: true });
      expect(find(strict.issues, 'duplicate')[0]?.severity).toBe('error');
    });

    it('warns about CRLF line endings at the first such line, and errors with strict', () => {
      const text = `${sorted.join('\r\n')}\r\n`;
      const lax = load({ 'released-ids.txt': text });
      expect(real(lax.issues)).toEqual([
        { severity: 'warning', file: LEDGER_FILE, line: 1, column: 1, message: 'content/released-ids.txt has CRLF line endings. Run npm run content:lock.' },
      ]);
      expect(lax.bundle).not.toBeNull();
      expect(find(load({ 'released-ids.txt': text }, { strict: true }).issues, 'CRLF')[0]?.severity).toBe('error');
    });

    it('stays quiet for a sorted, unique, LF ledger with blank lines', () => {
      expect(real(load({ 'released-ids.txt': `${sorted.join('\n')}\n\n` }, { strict: true }).issues)).toEqual([]);
    });
  });

  describe('retired.yaml', () => {
    it('flags a duplicate ID at its second occurrence', () => {
      const { issues } = load({
        'retired.yaml': ['retired:', '  - id: lesson:old', '    reason: One.', '  - id: lesson:old', '    reason: Two.', ''].join('\n'),
      });
      expect(real(issues)).toEqual([
        {
          severity: 'error',
          file: RETIRED_FILE,
          line: 4,
          column: 9,
          message: '"lesson:old" is listed twice in retired.yaml. The first is on line 2.',
        },
      ]);
    });

    it('checks the reason as inline markdown, at its line', () => {
      const { issues, bundle } = load({
        'retired.yaml': ['retired:', '  - id: lesson:old', '    reason: Used <b>bold</b> html.', ''].join('\n'),
      });
      expect(real(issues)).toEqual([
        { severity: 'error', file: RETIRED_FILE, line: 3, column: expect.any(Number), message: "Raw HTML isn't allowed. Use **bold** or *italic*." },
      ]);
      expect(bundle).toBeNull();
    });
  });
});
