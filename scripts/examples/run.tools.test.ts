// @vitest-environment node
// Spawns the real runner, and through it pytest, node, and Go. Needs `npm run examples:setup` and
// Go. `npm test` never collects this file; `examples:test` runs it.
import { spawnSync } from 'node:child_process';
import { appendFileSync, existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { addExample, makeExampleRepo, removeExampleRepos } from './fixture.ts';
import { runTool } from './run.ts';

const REPO = join(import.meta.dirname, '../..');
const REPO_VENV = join(REPO, '.venv');
const REL = 'content/courses/c1/u1/l1/examples';
const temps: string[] = [];
afterAll(() => {
  removeExampleRepos();
  for (const dir of temps.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function run(root: string, options: { venv?: string; env?: NodeJS.ProcessEnv } = {}) {
  const result = spawnSync(
    process.execPath,
    ['scripts/examples/run.ts', '--root', root, '--venv', options.venv ?? REPO_VENV],
    { cwd: REPO, env: options.env ?? process.env, encoding: 'utf8', timeout: 55_000 },
  );
  return { status: result.status, out: `${result.stdout}${result.stderr}` };
}

/** The summary's failure lines (the ones that start with two spaces after the `examples:` line). */
function failureLines(out: string): string[] {
  const at = out.lastIndexOf('\nexamples: ');
  return out.slice(at + 1).split('\n').slice(1).filter((line) => line.startsWith('  '));
}

/** A PATH with `node` and nothing else, so `go` can't be found even though node and go share a folder. */
function pathWithOnlyNode(): string {
  const dir = mkdtempSync(join(tmpdir(), 'swk-bin-'));
  temps.push(dir);
  symlinkSync(process.execPath, join(dir, 'node'));
  return dir;
}

function find(dir: string, names: string[]): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (names.includes(entry.name)) return [path];
    return entry.isDirectory() ? find(path, names) : [];
  });
}

describe('the runner with real tools', () => {
  it('passes a good example, prints the three headers, and leaves no caches', { timeout: 60_000 }, () => {
    const root = makeExampleRepo();
    const { status, out } = run(root);
    expect(out).toContain(`-- python  ${REL}/python`);
    expect(out).toContain(`-- javascript  ${REL}/javascript`);
    expect(out).toMatch(/^-- go {2}/m);
    expect(out.trim().split('\n').at(-1)).toBe('examples: 1 example, all tests passed in python, javascript, and go.');
    expect(status).toBe(0);
    expect(find(root, ['__pycache__', '.pytest_cache'])).toEqual([]);
  });

  const broken: Record<string, string> = {
    python: 'def add_one(x):\n    return x + 2\n',
    javascript: 'export const addOne = (x) => x + 2;\n',
    go: 'package solution\n\nfunc AddOne(x int) int {\n\treturn x + 2\n}\n',
  };
  const solutionFile: Record<string, string> = {
    python: 'examples/python/solution.py',
    javascript: 'examples/javascript/solution.js',
    go: 'examples/go/solution.go',
  };
  it.each(['python', 'javascript', 'go'])('a broken %s solution is one failure', { timeout: 60_000 }, (lang) => {
    const root = makeExampleRepo((files) => {
      files[solutionFile[lang] as string] = broken[lang] as string;
    });
    const { status, out } = run(root);
    expect(status).toBe(1);
    expect(failureLines(out)).toEqual([`  ${lang.padEnd(11)}${REL}/${lang}: tests failed (see the output above).`]);
  });

  it('does not pass the parent environment to example code', { timeout: 60_000 }, () => {
    const root = makeExampleRepo((files) => {
      files['examples/python/test_solution.py'] = 'import os\n' + (files['examples/python/test_solution.py'] as string) +
        "\n\ndef test_does_not_see_the_secret():\n    assert 'SWK_SECRET' not in os.environ\n";
      files['examples/javascript/solution.test.js'] += "\ntest('does not see the secret', () => {\n  assert.equal(process.env.SWK_SECRET, undefined);\n});\n";
      files['examples/go/solution_test.go'] = (files['examples/go/solution_test.go'] as string).replace('import "testing"', 'import (\n\t"os"\n\t"testing"\n)') +
        '\nfunc TestDoesNotSeeTheSecret(t *testing.T) {\n\tif _, set := os.LookupEnv("SWK_SECRET"); set {\n\t\tt.Fatal("SWK_SECRET is visible")\n\t}\n}\n';
    });
    const { status, out } = run(root, { env: { ...process.env, SWK_SECRET: 'top-secret' } });
    expect(failureLines(out)).toEqual([]);
    expect(status).toBe(0);
  });

  it('gives two examples with the same module name their own solutions', { timeout: 60_000 }, () => {
    const root = makeExampleRepo();
    addExample(root, 'l2', (files) => {
      files['examples/python/solution.py'] += 'which = "l2"\n';
      files['examples/python/test_solution.py'] = (files['examples/python/test_solution.py'] as string)
        .replace('import add_one', 'import add_one, which') + '\n\ndef test_knows_which_lesson_it_is():\n    assert which == "l2"\n';
      files['examples/javascript/solution.js'] += "export const which = 'l2';\n";
      files['examples/javascript/solution.test.js'] = (files['examples/javascript/solution.test.js'] as string)
        .replace('{ addOne }', '{ addOne, which }') + "\ntest('knows which lesson it is', () => {\n  assert.equal(which, 'l2');\n});\n";
      files['examples/go/solution.go'] += '\nconst Which = "l2"\n';
      files['examples/go/solution_test.go'] += '\nfunc TestKnowsWhichLessonItIs(t *testing.T) {\n\tif Which != "l2" {\n\t\tt.Fatal("want l2")\n\t}\n}\n';
    });
    const { status, out } = run(root);
    expect(out.trim().split('\n').at(-1)).toBe('examples: 2 examples, all tests passed in python, javascript, and go.');
    expect(status).toBe(0);
    expect(find(root, ['__pycache__', '.pytest_cache'])).toEqual([]);
  });

  it('fails a non-standard Go import offline, fast, and names the folder', { timeout: 60_000 }, () => {
    const root = makeExampleRepo((files) => {
      files['examples/go/solution.go'] = 'package solution\n\nimport _ "github.com/example/nope"\n\nfunc AddOne(x int) int {\n\treturn x + 1\n}\n';
    });
    const started = Date.now();
    const { status, out } = run(root);
    expect(Date.now() - started).toBeLessThan(30_000);
    expect(status).toBe(1);
    expect(failureLines(out)).toEqual([`  go         ${REL}/go: tests failed (see the output above).`]);
  });

  it('fails a Go file that is not gofmt-formatted', { timeout: 60_000 }, () => {
    const root = makeExampleRepo((files) => {
      files['examples/go/solution.go'] = 'package solution\n\nfunc AddOne(x int) int {\n    return x + 1\n}\n';
    });
    const { status, out } = run(root);
    expect(status).toBe(1);
    expect(failureLines(out)).toEqual([
      `  go         ${REL}/go/solution.go isn't gofmt-formatted. Run: gofmt -w ${REL}/go/solution.go`,
    ]);
  });

  it('says Go is missing and still runs python and javascript', { timeout: 60_000 }, () => {
    const root = makeExampleRepo();
    const { status, out } = run(root, { env: { ...process.env, PATH: pathWithOnlyNode() } });
    expect(status).toBe(1);
    expect(out).toContain(`-- python  ${REL}/python`);
    expect(out).toContain(`-- javascript  ${REL}/javascript`);
    expect(failureLines(out)).toEqual([
      "  go         Go isn't installed or isn't on PATH. Install Go 1.27 or newer (see content/go.mod), then rerun.",
    ]);
  });

  it('says pytest is not set up when the venv is missing, and still runs javascript and go', { timeout: 60_000 }, () => {
    const root = makeExampleRepo();
    const missing = join(root, 'no-venv');
    const { status, out } = run(root, { venv: missing });
    expect(status).toBe(1);
    expect(out).toContain(`-- javascript  ${REL}/javascript`);
    expect(out).toMatch(/^-- go {2}/m);
    expect(failureLines(out)).toEqual(["  python     pytest isn't set up (no .venv). Run: npm run examples:setup"]);
  });

  it('says the venv is stale when requirements-dev.txt changed', { timeout: 60_000 }, () => {
    const root = makeExampleRepo();
    appendFileSync(join(root, 'requirements-dev.txt'), '# changed\n');
    const { status, out } = run(root);
    expect(status).toBe(1);
    expect(failureLines(out)).toEqual([
      '  python     .venv was set up for a different requirements-dev.txt or Python version. Run: npm run examples:setup',
    ]);
  });

  it('reports a test file with too few tests and still runs the tools', { timeout: 60_000 }, () => {
    const root = makeExampleRepo((files) => {
      files['examples/python/test_solution.py'] = 'from solution import add_one\n\n\ndef test_adds_one():\n    assert add_one(1) == 2\n\n\ndef test_adds_one_to_zero():\n    assert add_one(0) == 1\n';
    });
    const { status, out } = run(root);
    expect(status).toBe(1);
    expect(out).toContain(`-- python  ${REL}/python`);
    expect(failureLines(out).join('\n')).toContain(
      `${REL}/python/test_solution.py has 2 tests. Each example needs at least 3 (the normal case and two edge cases).`,
    );
  });

  describe('runTool', () => {
    const alive = (pid: number): boolean => {
      try {
        process.kill(pid, 0);
        return true;
      } catch {
        return false;
      }
    };
    const waitUntilGone = (pid: number): boolean => {
      const until = Date.now() + 3000;
      while (alive(pid) && Date.now() < until) spawnSync('sleep', ['0.05']);
      return !alive(pid);
    };
    const pidFile = (): string => {
      const dir = mkdtempSync(join(tmpdir(), 'swk-pid-'));
      temps.push(dir);
      return join(dir, 'pid');
    };

    it('kills a process the tool left running after it exited', { timeout: 60_000 }, () => {
      const file = pidFile();
      const script = `const c = require('node:child_process').spawn('sleep', ['600'], { stdio: 'ignore' }); c.unref(); require('node:fs').writeFileSync(${JSON.stringify(file)}, String(c.pid));`;
      const result = runTool(process.execPath, ['-e', script], REPO, process.env);
      expect(result.status).toBe(0);
      const pid = Number(readFileSync(file, 'utf8'));
      expect(waitUntilGone(pid)).toBe(true);
    });

    it('stops a tool that outlives the timeout, kills its child, and reports a failure', { timeout: 60_000 }, () => {
      const file = pidFile();
      const script = `const c = require('node:child_process').spawn('sleep', ['600'], { stdio: 'inherit' }); require('node:fs').writeFileSync(${JSON.stringify(file)}, String(c.pid)); setTimeout(() => {}, 600000);`;
      const started = Date.now();
      const result = runTool(process.execPath, ['-e', script], REPO, process.env, 1000);
      expect(Date.now() - started).toBeLessThan(10_000);
      expect(result.status).toBeNull();
      expect(result.error).toMatch(/ETIMEDOUT/);
      expect(existsSync(file)).toBe(true);
      expect(waitUntilGone(Number(readFileSync(file, 'utf8')))).toBe(true);
    });
  });
});
