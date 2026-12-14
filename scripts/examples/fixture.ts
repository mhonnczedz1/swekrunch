// Test helper: a temp repo holding one passing example. Nothing it writes lands in the real repo.
import { copyFileSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';

const REPO = join(import.meta.dirname, '../..');

/** The six files of a passing example, keyed by path under the lesson folder. */
export const GOOD_EXAMPLE: Record<string, string> = {
  'examples/python/solution.py': 'def add_one(x):\n    return x + 1\n',
  'examples/python/test_solution.py': `from solution import add_one


def test_adds_one():
    assert add_one(1) == 2


def test_adds_one_to_zero():
    assert add_one(0) == 1


def test_adds_one_to_a_negative_number():
    assert add_one(-3) == -2
`,
  'examples/javascript/solution.js': 'export const addOne = (x) => x + 1;\n',
  'examples/javascript/solution.test.js': `import assert from 'node:assert/strict';
import test from 'node:test';
import { addOne } from './solution.js';

test('adds one', () => {
  assert.equal(addOne(1), 2);
});

test('adds one to zero', () => {
  assert.equal(addOne(0), 1);
});

test('adds one to a negative number', () => {
  assert.equal(addOne(-3), -2);
});
`,
  'examples/go/solution.go': 'package solution\n\nfunc AddOne(x int) int {\n\treturn x + 1\n}\n',
  'examples/go/solution_test.go': `package solution

import "testing"

func TestAddsOne(t *testing.T) {
	if AddOne(1) != 2 {
		t.Fatal("want 2")
	}
}

func TestAddsOneToZero(t *testing.T) {
	if AddOne(0) != 1 {
		t.Fatal("want 1")
	}
}

func TestAddsOneToANegativeNumber(t *testing.T) {
	if AddOne(-3) != -2 {
		t.Fatal("want -2")
	}
}
`,
};

const created: string[] = [];

/** Removes every repo made so far. Tests call this in `afterAll`, and it also runs on exit. */
export function removeExampleRepos(): void {
  for (const dir of created.splice(0)) rmSync(dir, { recursive: true, force: true });
}
process.on('exit', removeExampleRepos);

function writeFiles(dir: string, files: Record<string, string>): void {
  for (const [name, text] of Object.entries(files)) {
    const file = join(dir, name);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, text);
  }
}

/** Writes an example to `content/courses/c1/u1/<lesson>/` under `root`. `edit` changes the files first. */
export function addExample(root: string, lesson: string, edit?: (files: Record<string, string>) => void): void {
  const files = { ...GOOD_EXAMPLE };
  edit?.(files);
  writeFiles(join(root, 'content/courses/c1/u1', lesson), files);
}

/**
 * A temp repo root with `package.json` (`"type": "module"`), copies of the real `.python-version`,
 * `requirements-dev.txt`, and `content/go.mod`, and the passing example as lesson `l1`. `edit` can
 * change the example's files before they're written. Returns the root.
 */
export function makeExampleRepo(edit?: (files: Record<string, string>) => void): string {
  const root = mkdtempSync(join(tmpdir(), 'swk-examples-'));
  created.push(root);
  writeFileSync(join(root, 'package.json'), '{"type":"module"}\n');
  for (const name of ['.python-version', 'requirements-dev.txt', 'content/go.mod']) {
    mkdirSync(dirname(join(root, name)), { recursive: true });
    copyFileSync(join(REPO, name), join(root, name));
  }
  addExample(root, 'l1', edit);
  return root;
}
