// @vitest-environment node
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, describe, expect, test } from 'vitest';
import { EXAMPLE_FILES } from '../../src/content/build/examples.ts';
import { checkExample, findExamples, listTests } from './checks.ts';
import type { Example } from './checks.ts';

const temps: string[] = [];

function makeRoot(): string {
  const root = mkdtempSync(join(tmpdir(), 'swk-checks-'));
  temps.push(root);
  return root;
}

afterEach(() => {
  for (const dir of temps.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function put(path: string, text = ''): void {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
}

const PY = 'def test_get_walks_a_chain():\n    pass\n\ndef test_put_replaces_an_existing_key():\n    pass\n\ndef test_missing_key_is_none():\n    pass\n';
const JS = "test('get walks a chain', () => {});\ntest('put replaces an existing key', () => {});\ntest('missing key is none', () => {});\n";
const GO = 'package solution\n\nfunc TestGetWalksAChain(t *testing.T) {}\nfunc TestPutReplacesAnExistingKey(t *testing.T) {}\nfunc TestMissingKeyIsNone(t *testing.T) {}\n';

/** A lesson folder holding a complete, passing example. `over` replaces the content of named files. */
function makeExample(over: Record<string, string | null> = {}): Example {
  const root = makeRoot();
  const rel = 'content/courses/c1/u1/l1';
  const lessonDir = join(root, rel);
  const defaults: Record<string, string> = {
    [EXAMPLE_FILES.python[0]]: 'x = 1\n',
    [EXAMPLE_FILES.python[1]]: PY,
    [EXAMPLE_FILES.javascript[0]]: 'export const x = 1;\n',
    [EXAMPLE_FILES.javascript[1]]: JS,
    [EXAMPLE_FILES.go[0]]: 'package solution\n',
    [EXAMPLE_FILES.go[1]]: GO,
  };
  for (const [name, text] of Object.entries({ ...defaults, ...over })) {
    if (text !== null) put(join(lessonDir, name), text);
  }
  return { lessonDir, rel };
}

describe('findExamples', () => {
  test('returns only lesson-depth folders, sorted, skipping dot folders', () => {
    const root = makeRoot();
    const base = join(root, 'content/courses');
    put(join(base, 'b/u1/l1/examples/x'));
    put(join(base, 'a/u2/l1/examples/x'));
    put(join(base, 'a/u1/l2/examples/x'));
    put(join(base, 'a/u1/l1/examples/x'));
    put(join(base, 'a/u1/.hidden/examples/x'));
    put(join(base, 'a/u1/l3/lesson.yaml'));
    put(join(base, 'a/examples/x'));
    put(join(base, 'a/u1/examples/x'));
    expect(findExamples(root).map((e) => e.rel)).toEqual([
      'content/courses/a/u1/l1',
      'content/courses/a/u1/l2',
      'content/courses/a/u2/l1',
      'content/courses/b/u1/l1',
    ]);
    expect(findExamples(root)[0]?.lessonDir).toBe(join(base, 'a/u1/l1'));
  });

  test('gives [] when there is no content/courses', () => {
    expect(findExamples(makeRoot())).toEqual([]);
  });
});

describe('symlinks in an examples folder', () => {
  const message = (path: string) => `content/courses/c1/u1/l1/${path}: is a symlink. Examples can't contain symbolic links.`;
  const symlinkFailures = (ex: Example) => checkExample(ex).filter((failure) => failure.text.includes('is a symlink'));

  test('flags a file symlink, to a file inside or outside the folder', () => {
    const ex = makeExample();
    const outside = join(makeRoot(), 'secret.txt');
    writeFileSync(outside, 'x');
    symlinkSync(outside, join(ex.lessonDir, 'examples/python/outside.txt'));
    symlinkSync(join(ex.lessonDir, 'examples/python/solution.py'), join(ex.lessonDir, 'examples/python/inside.py'));
    expect(symlinkFailures(ex).map((f) => f.text)).toEqual([message('examples/python/inside.py'), message('examples/python/outside.txt')]);
  });

  test('flags a folder symlink, and does not look through it', () => {
    const ex = makeExample();
    const outside = makeRoot();
    writeFileSync(join(outside, 'inner.txt'), 'x');
    symlinkSync(outside, join(ex.lessonDir, 'examples/go/linked'));
    expect(symlinkFailures(ex).map((f) => f.text)).toEqual([message('examples/go/linked')]);
  });

  test('flags the examples folder itself when it is a symlink', () => {
    const real = makeExample();
    const root = makeRoot();
    const lessonDir = join(root, 'content/courses/c1/u1/l1');
    mkdirSync(lessonDir, { recursive: true });
    symlinkSync(join(real.lessonDir, 'examples'), join(lessonDir, 'examples'));
    expect(findExamples(root).map((e) => e.rel)).toEqual(['content/courses/c1/u1/l1']);
    const found = findExamples(root)[0] as Example;
    expect(symlinkFailures(found).map((f) => f.text)).toEqual([message('examples')]);
  });

  test('a symlink loop cannot hang the walk', () => {
    const ex = makeExample();
    symlinkSync(join(ex.lessonDir, 'examples'), join(ex.lessonDir, 'examples/python/loop'));
    expect(symlinkFailures(ex).map((f) => f.text)).toEqual([message('examples/python/loop')]);
  });

  test('a folder without symlinks has none', () => {
    expect(symlinkFailures(makeExample())).toEqual([]);
  });
});

describe('listTests', () => {
  test('python: top-level def test_ names, normalized', () => {
    expect(listTests('python', PY)).toEqual(['get walks a chain', 'put replaces an existing key', 'missing key is none']);
  });

  test('python ignores indented defs and non-test defs', () => {
    expect(listTests('python', 'class T:\n    def test_x(self):\n        pass\ndef helper():\n    pass\n')).toEqual([]);
  });

  test('javascript: top-level test() with either quote', () => {
    expect(listTests('javascript', "test('Get walks, a chain!', () => {});\ntest(\"two  words\", () => {});\n")).toEqual([
      'get walks a chain',
      'two words',
    ]);
  });

  test('javascript: an escaped quote stays inside the name, and empty names are dropped', () => {
    expect(listTests('javascript', "test('it\\'s ok', () => {});\ntest('', () => {});\n")).toEqual(['it s ok']);
    expect(listTests('python', 'def test_():\n    pass\n')).toEqual([]);
  });

  test('javascript ignores indented or nested test( calls and other callees', () => {
    expect(listTests('javascript', "describe('x', () => {\n  test('inner', () => {});\n});\n// test('c')\nxtest('y', () => {});\n")).toEqual([]);
  });

  test('go: func Test... splits camelCase and acronyms', () => {
    expect(
      listTests('go', 'func TestGetWalksAChain(t *testing.T) {}\nfunc TestUTF8Key(t *testing.T) {}\nfunc helper(t *testing.T) {}\n  func TestIndented(t *testing.T) {}\n'),
    ).toEqual(['get walks a chain', 'utf8 key']);
  });

  test('an empty file has no tests', () => {
    for (const lang of ['python', 'javascript', 'go'] as const) expect(listTests(lang, '')).toEqual([]);
  });

  test('CRLF line endings count the same', () => {
    expect(listTests('python', PY.replaceAll('\n', '\r\n'))).toHaveLength(3);
    expect(listTests('javascript', JS.replaceAll('\n', '\r\n'))).toHaveLength(3);
    expect(listTests('go', GO.replaceAll('\n', '\r\n'))).toHaveLength(3);
  });
});

describe('checkExample', () => {
  test('a complete example has no failures', () => {
    expect(checkExample(makeExample())).toEqual([]);
  });

  test('CRLF files pass too', () => {
    const crlf = (s: string) => s.replaceAll('\n', '\r\n');
    const ex = makeExample({
      [EXAMPLE_FILES.python[1]]: crlf(PY),
      [EXAMPLE_FILES.javascript[1]]: crlf(JS),
      [EXAMPLE_FILES.go[1]]: crlf(GO),
    });
    expect(checkExample(ex)).toEqual([]);
  });

  test('lists every missing file and skips that language otherwise', () => {
    const ex = makeExample({ [EXAMPLE_FILES.python[1]]: null, [EXAMPLE_FILES.go[0]]: null });
    const failures = checkExample(ex);
    expect(failures.map((f) => f.text)).toEqual([
      `${ex.rel}/${EXAMPLE_FILES.python[1]} is missing.`,
      `${ex.rel}/${EXAMPLE_FILES.go[0]} is missing.`,
    ]);
    expect(failures.map((f) => f.language)).toEqual(['python', 'go']);
  });

  test('a test file with zero tests fails, never passes', () => {
    const ex = makeExample({ [EXAMPLE_FILES.javascript[1]]: '' });
    const texts = checkExample(ex).map((f) => f.text);
    expect(texts).toContain(
      `${ex.rel}/${EXAMPLE_FILES.javascript[1]} has 0 tests. Each example needs at least 3 (the normal case and two edge cases).`,
    );
  });

  test('too few tests reports the count', () => {
    const ex = makeExample({
      [EXAMPLE_FILES.python[1]]: 'def test_get_walks_a_chain():\n    pass\ndef test_put_replaces_an_existing_key():\n    pass\n',
    });
    const failures = checkExample(ex);
    expect(failures[0]).toEqual({
      language: 'python',
      text: `${ex.rel}/${EXAMPLE_FILES.python[1]} has 2 tests. Each example needs at least 3 (the normal case and two edge cases).`,
    });
  });

  test('a renamed Go test reports the names that differ', () => {
    const ex = makeExample({ [EXAMPLE_FILES.go[1]]: GO.replace('TestGetWalksAChain', 'TestGetWalksTheChain') });
    const failures = checkExample(ex);
    expect(failures).toHaveLength(1);
    expect(failures[0]?.language).toBe('python');
    expect(failures[0]?.text).toBe(
      `${ex.rel}/examples: test names differ between languages. Missing in python: "get walks the chain". Missing in javascript: "get walks the chain". Missing in go: "get walks a chain".`,
    );
  });

  describe('JavaScript imports', () => {
    const jsFile = EXAMPLE_FILES.javascript[0];
    const flagged = (source: string, file: string = jsFile) => {
      const ex = makeExample({ [file]: source });
      return checkExample(ex).map((f) => f.text.replace(`${ex.rel}/`, ''));
    };
    test('an unterminated quote does not throw the line count off', () => {
      expect(flagged("const r = /'/;\nimport x from 'zod';\n")).toEqual([message(jsFile, 2, 'zod')]);
    });

    const message = (file: string, line: number, spec: string) =>
      `${file}:${line}: imports "${spec}". Examples use only the standard library ("node:" modules) and files in their own folder ("./").`;

    test('flags a package import at its line', () => {
      expect(flagged("// header\nimport { z } from 'zod';\n")).toEqual([message(jsFile, 2, 'zod')]);
    });

    test('flags the test file too', () => {
      const testFile = EXAMPLE_FILES.javascript[1];
      expect(flagged(`import { z } from 'zod';\n${JS}`, testFile)).toEqual([message(testFile, 1, 'zod')]);
    });

    test('flags ../ and ./.. paths, allows node: and ./', () => {
      expect(flagged("import x from '../other.js';\n")).toEqual([message(jsFile, 1, '../other.js')]);
      expect(flagged("import x from './../other.js';\n")).toEqual([message(jsFile, 1, './../other.js')]);
      expect(flagged("import assert from 'node:assert/strict';\nimport { get } from './solution.js';\n")).toEqual([]);
    });

    test('flags a bare node builtin without the node: prefix', () => {
      expect(flagged("import fs from 'fs';\n")).toEqual([message(jsFile, 1, 'fs')]);
    });

    test('uses the line of the specifier for a multi-line import', () => {
      expect(flagged("import {\n  a,\n  b,\n} from\n  'zod';\n")).toEqual([message(jsFile, 5, 'zod')]);
    });

    test('flags export ... from, bare import, import(), and require()', () => {
      expect(flagged("export { a } from 'a-pkg';\nexport * from \"b-pkg\";\nimport 'c-pkg';\n")).toEqual([
        message(jsFile, 1, 'a-pkg'),
        message(jsFile, 2, 'b-pkg'),
        message(jsFile, 3, 'c-pkg'),
      ]);
      expect(flagged("const m = await import('d-pkg');\nconst r = require(\"e-pkg\");\n")).toEqual([
        message(jsFile, 1, 'd-pkg'),
        message(jsFile, 2, 'e-pkg'),
      ]);
    });

    test('reports each bad import, in file order', () => {
      expect(flagged("import a from 'zod';\nconst x = require('yaml');\n")).toEqual([
        message(jsFile, 1, 'zod'),
        message(jsFile, 2, 'yaml'),
      ]);
    });

    test('counts lines the same with CRLF', () => {
      expect(flagged("// a\r\n// b\r\nimport {\r\n  a,\r\n} from 'zod';\r\n")).toEqual([message(jsFile, 5, 'zod')]);
    });

    test('ignores imports in comments and strings', () => {
      const source = [
        "// import x from 'zod';",
        "/* import y from 'zod';",
        "   require('zod') */",
        "const a = \"import z from 'zod'\";",
        "const b = 'require(\"zod\")';",
        'const c = `import("zod") ${1} require("zod")`;',
        "const d = 'it\\'s import(\"zod\")';",
        "import ok from './solution.js'; // import no from 'zod'",
        '',
      ].join('\n');
      expect(flagged(source)).toEqual([]);
    });

    test('does not mistake method calls or identifiers for require/import', () => {
      expect(flagged("obj.require('zod');\nconst required = 1;\nmyimport('zod');\n")).toEqual([]);
    });

    test('treats a template literal without ${} as a specifier', () => {
      expect(flagged('const r = require(`zod`);\n')).toEqual([message(jsFile, 1, 'zod')]);
      expect(flagged('const m = await import(`zod`);\n')).toEqual([message(jsFile, 1, 'zod')]);
      expect(flagged('const r = require(`./solution.js`);\nconst n = require(`node:fs`);\n')).toEqual([]);
    });

    test('skips a template literal with ${} (a specifier built at run time is a known limit)', () => {
      expect(flagged('const r = require(`${name}`);\nconst s = `a ${1} b`;\n')).toEqual([]);
    });

    test('reads a regex literal as a regex, not as quotes', () => {
      expect(flagged("const r = /'/; require('zod');\n")).toEqual([message(jsFile, 1, 'zod')]);
      expect(flagged('const r = /[`\'"]/g;\nimport x from \'zod\';\n')).toEqual([message(jsFile, 2, 'zod')]);
      expect(flagged("const r = /a\\/'b/;\nrequire('zod');\n")).toEqual([message(jsFile, 2, 'zod')]);
      expect(flagged("if (x) {}\nconst ok = s.replace(/\"/g, '');\nrequire('zod');\n")).toEqual([message(jsFile, 3, 'zod')]);
      expect(flagged("/'/.test(s);\nrequire('zod');\n")).toEqual([message(jsFile, 2, 'zod')]);
      expect(flagged("const r = typeof /'/;\nreturn_ = 1; require('zod');\n")).toEqual([message(jsFile, 2, 'zod')]);
    });

    test('division is not read as a regex', () => {
      expect(flagged("const q = a / b; const t = 'x'; require('zod');\n")).toEqual([message(jsFile, 1, 'zod')]);
      expect(flagged("x = 6 / 2 / 1;\nrequire('zod');\n")).toEqual([message(jsFile, 2, 'zod')]);
      expect(flagged("let a = 1; a++ / 2;\nrequire('zod');\n")).toEqual([message(jsFile, 2, 'zod')]);
      expect(flagged("const v = (a + b) / 2 / (c) / arr[0] / 3;\nrequire('zod');\n")).toEqual([message(jsFile, 2, 'zod')]);
    });

    test('a realistic test file with a regex still finds its imports', () => {
      const source = [
        "import assert from 'node:assert/strict';",
        "import test from 'node:test';",
        "import { parse } from 'zod';",
        '',
        "test('rejects bad input', () => {",
        "  assert.throws(() => parse('x'), /bad 'input'/);",
        "  assert.match('a-b', /^[a-z]+-[a-z]+$/);",
        '});',
        '',
      ].join('\n');
      expect(flagged(source, EXAMPLE_FILES.javascript[1]).filter((text) => text.includes(' imports '))).toEqual([message(EXAMPLE_FILES.javascript[1], 3, 'zod')]);
    });
  });
});
