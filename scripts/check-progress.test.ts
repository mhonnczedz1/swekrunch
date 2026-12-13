// @vitest-environment node
import { afterEach, beforeEach, describe, expect, test } from 'vitest';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { checkProgress, readHeader } from './check-progress.mjs';

const featureDoc = (fields: { status: string; active: string; next: string; waitingOn: string }) => `# Feature progress

<!-- progress-header: the root PROGRESS.md copies these four lines -->
- **Status:** ${fields.status}
- **Active:** ${fields.active}
- **Next:** ${fields.next}
- **Waiting on:** ${fields.waitingOn}

Body text.
`;

const foundation = { status: 'ready to start', active: 'yes (stage 1)', next: 'app-shell Task 1', waitingOn: 'nothing' };
const content = { status: 'planned', active: 'no', next: 'content-format Task 1', waitingOn: 'app-shell Task 1 on `main` (Foundation)' };

const esc = (value: string) => value.replaceAll('|', '\\|');
const row = (name: string, slug: string, f: typeof foundation) =>
  `| [${name}](docs/${slug}/PROGRESS.md) | ${[f.status, f.active, f.next, f.waitingOn].map(esc).join(' | ')} |`;

const rootDoc = (rows: string[]) => `# Progress

## Status

| Overarching feature | Status | Active | Next | Waiting on |
| --- | --- | --- | --- | --- |
${rows.join('\n')}
`;

let root: string;

function writeFeature(slug: string, markdown: string) {
  mkdirSync(join(root, 'docs', slug), { recursive: true });
  writeFileSync(join(root, 'docs', slug, 'PROGRESS.md'), markdown);
}

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'swk-progress-'));
  writeFileSync(
    join(root, 'PROGRESS.md'),
    rootDoc([row('Foundation', 'foundation', foundation), row('Content', 'content', content)]),
  );
  writeFeature('foundation', featureDoc(foundation));
  writeFeature('content', featureDoc(content));
});

afterEach(() => {
  rmSync(root, { recursive: true, force: true });
});

describe('readHeader', () => {
  test('reads the four fields after the progress-header comment', () => {
    expect(readHeader(featureDoc(content))).toEqual({
      status: 'planned',
      active: 'no',
      next: 'content-format Task 1',
      waitingOn: 'app-shell Task 1 on `main` (Foundation)',
    });
  });
});

describe('checkProgress', () => {
  test('matching headers and rows give no messages', () => {
    expect(checkProgress(root)).toEqual([]);
  });

  test('a changed Next gives exactly one mismatch message', () => {
    writeFeature('content', featureDoc({ ...content, next: 'content-format Task 2' }));
    expect(checkProgress(root)).toEqual([
      'docs/content/PROGRESS.md: Next is "content-format Task 2" but the root Status table says "content-format Task 1".',
    ]);
  });

  test('a feature file with no header gives one message naming the file', () => {
    writeFeature('content', '# Content progress\n\nNo header here.\n');
    const messages = checkProgress(root);
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('docs/content/PROGRESS.md');
  });

  test('a feature with no root row gives one message naming the file', () => {
    writeFileSync(join(root, 'PROGRESS.md'), rootDoc([row('Foundation', 'foundation', foundation)]));
    const messages = checkProgress(root);
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('docs/content/PROGRESS.md');
  });

  test('the real repo agrees with itself', () => {
    expect(checkProgress(resolve(import.meta.dirname, '..'))).toEqual([]);
  });

  test('a header field that is not among the four lines after the comment is an error, even if the bullet appears lower down', () => {
    writeFeature(
      'content',
      `# Content progress

<!-- progress-header: copied by the root -->
- **Status:** planned
- **Active:** no
- **Next:** content-format Task 1

Body.

- **Waiting on:** ${content.waitingOn}
`,
    );
    const messages = checkProgress(root);
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('docs/content/PROGRESS.md');
  });

  test('header fields out of order are an error', () => {
    writeFeature(
      'content',
      `<!-- progress-header: x -->
- **Active:** ${content.active}
- **Status:** ${content.status}
- **Next:** ${content.next}
- **Waiting on:** ${content.waitingOn}
`,
    );
    const messages = checkProgress(root);
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('docs/content/PROGRESS.md');
  });

  test('a root row linking a feature file that does not exist is an error', () => {
    writeFileSync(
      join(root, 'PROGRESS.md'),
      rootDoc([row('Foundation', 'foundation', foundation), row('Content', 'content', content), row('Ghost', 'ghost', content)]),
    );
    const messages = checkProgress(root);
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('docs/ghost/PROGRESS.md');
  });

  test('a row with other than 5 cells is an error naming the file', () => {
    const extra = `${row('Content', 'content', content)} extra |`;
    writeFileSync(join(root, 'PROGRESS.md'), rootDoc([row('Foundation', 'foundation', foundation), extra]));
    const messages = checkProgress(root);
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('docs/content/PROGRESS.md');
    expect(messages[0]).toContain('6 cells');
  });

  test('an escaped pipe in the root row matches a plain pipe in the header', () => {
    const piped = { ...content, status: 'plan|ned' };
    writeFeature('content', featureDoc(piped));
    writeFileSync(
      join(root, 'PROGRESS.md'),
      rootDoc([row('Foundation', 'foundation', foundation), row('Content', 'content', piped)]),
    );
    expect(readHeader(featureDoc(piped)).status).toBe('plan|ned');
    expect(checkProgress(root)).toEqual([]);
  });

  test('two rows linking the same file are a duplicate row error, not a field mismatch', () => {
    writeFileSync(
      join(root, 'PROGRESS.md'),
      rootDoc([
        row('Foundation', 'foundation', foundation),
        row('Content', 'content', content),
        row('Content again', 'content', { ...content, next: 'something else' }),
      ]),
    );
    const messages = checkProgress(root);
    expect(messages).toHaveLength(1);
    expect(messages[0]).toBe('docs/content/PROGRESS.md: duplicate row in the root Status table.');
  });
});
