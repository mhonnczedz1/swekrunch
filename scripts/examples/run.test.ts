// @vitest-environment node
// Unit tests for the runner. No pytest, node, or Go is spawned, and the repo's own .venv is never read.
import { appendFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, test } from 'vitest';
import { makeExampleRepo, removeExampleRepos } from './fixture.ts';
import { formatSummary, goFailures, runExamples } from './run.ts';
import { toolchainProblems, writeStamp } from './toolchains.ts';

const temps: string[] = [];
function tempDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'swk-run-'));
  temps.push(dir);
  return dir;
}
afterAll(() => {
  removeExampleRepos();
  for (const dir of temps.splice(0)) rmSync(dir, { recursive: true, force: true });
});

describe('goFailures', () => {
  test('maps FAIL lines back to folders and ignores ok lines and a bare FAIL', () => {
    const output =
      'FAIL\tm/courses/c1/u1/l1/examples/go [build failed]\nok  \tm/courses/c1/u1/l2/examples/go\t0.1s\nFAIL\n';
    expect(goFailures(output, 'm')).toEqual(['content/courses/c1/u1/l1/examples/go']);
  });

  test('reads the space-separated form with a timing, and lists each folder once', () => {
    const output = 'FAIL m/courses/c1/u1/l1/examples/go 0.1s\nFAIL\tm/courses/c1/u1/l1/examples/go [setup failed]\n--- FAIL: TestX (0.00s)\nFAIL\n';
    expect(goFailures(output, 'm')).toEqual(['content/courses/c1/u1/l1/examples/go']);
  });

  test('ignores packages outside the module', () => {
    expect(goFailures('FAIL\tother/courses/x [build failed]\nFAIL\tmore/courses/y 0.1s\n', 'm')).toEqual([]);
  });
});

describe('formatSummary', () => {
  test('passing runs', () => {
    expect(formatSummary(1, [])).toBe('examples: 1 example, all tests passed in python, javascript, and go.');
    expect(formatSummary(2, [])).toBe('examples: 2 examples, all tests passed in python, javascript, and go.');
  });

  test('failures are listed with padded languages', () => {
    const summary = formatSummary(2, [
      { language: 'go', text: 'content/a/examples/go: tests failed (see the output above).' },
      { language: null, text: 'No examples found under content/courses.' },
    ]);
    expect(summary).toBe(
      [
        'examples: 2 failures',
        '  go         content/a/examples/go: tests failed (see the output above).',
        '  examples   No examples found under content/courses.',
      ].join('\n'),
    );
  });

  test('one failure reads in the singular', () => {
    expect(formatSummary(1, [{ language: 'python', text: 'x' }]).split('\n')[0]).toBe('examples: 1 failure');
  });
});

describe('toolchainProblems', () => {
  const pathWithNoTools = (): NodeJS.ProcessEnv => ({ NODE_ENV: 'test', PATH: tempDir() });

  test('a missing venv gives the python setup message', () => {
    const root = makeExampleRepo();
    const problems = toolchainProblems(root, join(root, '.venv'), pathWithNoTools());
    expect(problems.python).toBe("pytest isn't set up (no .venv). Run: npm run examples:setup");
  });

  test('a venv set up for other requirements is stale', () => {
    const root = makeExampleRepo();
    const venv = join(root, '.venv');
    mkdirSync(join(venv, 'bin'), { recursive: true });
    writeFileSync(join(venv, 'bin/python'), '');
    writeStamp(root, venv);
    expect(toolchainProblems(root, venv, pathWithNoTools()).python).toBeUndefined();
    appendFileSync(join(root, 'requirements-dev.txt'), '# changed\n');
    expect(toolchainProblems(root, venv, pathWithNoTools()).python).toBe(
      '.venv was set up for a different requirements-dev.txt or Python version. Run: npm run examples:setup',
    );
  });

  test('no go on PATH gives the Go message', () => {
    const root = makeExampleRepo();
    const problems = toolchainProblems(root, join(root, '.venv'), pathWithNoTools());
    expect(problems.go).toBe(
      "Go isn't installed or isn't on PATH. Install Go 1.27 or newer (see content/go.mod), then rerun.",
    );
  });
});

describe('runExamples', () => {
  test('a repo with no examples gives one failure and spawns nothing', () => {
    const root = tempDir();
    const logged: string[] = [];
    const result = runExamples({ root, venv: join(root, '.venv'), env: { NODE_ENV: 'test', PATH: tempDir() }, log: (text) => logged.push(text) });
    expect(result).toEqual({
      examples: 0,
      failures: [{ language: null, text: 'No examples found under content/courses.' }],
    });
    expect(logged).toEqual([]);
  });
});
