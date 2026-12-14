# Code examples

Part of **Content**. The real-language versions of each worked example, and the tests that keep them correct.

## Spec

- Each lesson with an `example` step has exactly these six files (fixed by content-format): `examples/python/solution.py` and `test_solution.py`, `examples/javascript/solution.js` and `solution.test.js`, and `examples/go/solution.go` and `solution_test.go`. The pseudo version sits inline in `lesson.yaml`.
- The lesson shows the solution file. One optional `region show` / `endregion` block limits what is shown. Test files are never shown. The content build copies the shown code into the lesson data, so the tabs work offline and never read files at runtime.
- Standard library only, idiomatic style, and comments only where a learner would get stuck. **(my call)**
- All three languages solve the same problem with the same approach and the same names where the language allows, so switching tabs compares like with like.
- CI runs `pytest`, `node --test`, and `go test ./...` over every example. Version pins live in the repo (for example `.python-version`, `.nvmrc`, `go.mod`).
- The tab chosen last is remembered across lessons (see `foundation/app-shell` settings).

## Acceptance

- A broken example fails `npm run verify` locally and in CI.
- The content build fails if a lesson's example step is missing any language.
- Each example's tests cover the normal case and at least two edge cases (empty input, duplicates, and so on).

## Left to the builder

Test runner configuration, the folder for shared test helpers, and the syntax highlighter.

## Implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** every lesson's Python, JavaScript, and Go example is tested by one command (`npm run examples:test`), locally and in CI, and a broken example, a missing toolchain, or a thin test file fails `npm run verify` with the file path. The Hash Maps `lookup` example lands on `main` in all three languages, ready for content-format Task 9.

**Architecture:** a Node script (`scripts/examples/run.ts`, run with Node 26's type stripping, like `scripts/content/build.ts`) finds every `content/courses/<course>/<unit>/<lesson>/examples/` folder, runs static checks on it, then runs pytest once per example (from a project-local `.venv/`), `node --test` once per example, and `go test ./...` once over a single Go module rooted at `content/`. It prints each tool's output under a header, ends with a summary that lists every failure with its path, and exits 1 on any failure. `npm run examples:setup` builds `.venv/` from exact, hashed pins on pypi.org.

**Tech stack:** Node 26 (`node:test`, `node:child_process`), Python 3.15 with pytest 9.2.0, Go 1.27 (`testing`, `gofmt`), Vitest 5.1.2 for the runner's own tests, yaml 2.9.1 for the CI test.

**Spec:** this document, plus `CLAUDE.md`, content-format's "Example files" and "Build output" decisions and its Task 9 (`docs/content/content-format/content-format.md`), `src/content/build/examples.ts`, and the worked example in `docs/design/explorations/06-lesson.html`.

### Decisions made while planning

- **pytest (my call):** pytest, as the spec says, installed into a gitignored `.venv/` at the repo root by `npm run examples:setup`. `requirements-dev.txt` pins pytest and every dependency exactly, with wheel hashes, and pip runs with `--isolated --index-url https://pypi.org/simple/ --require-hashes --only-binary :all:` (this machine's pip config points at another index, the same trap as `NPM_CONFIG_REGISTRY`). Setup writes `.venv/swekrunch-stamp.json` (the Python pin and the sha256 of `requirements-dev.txt`). `examples:test` never touches the network: when the stamp is missing or differs, it fails and says to run `npm run examples:setup`. CI runs setup after `npm ci`. Stdlib `unittest` was rejected because the spec names pytest and plain `assert` tests read better for learners. The example code itself stays standard library only.
- **Version pins (my call):** `.python-version` holds `3.15` (pyenv resolves it to 3.15.2 here, and `actions/setup-python` reads it), `content/go.mod` holds `go 1.27`, and `.nvmrc` already holds `26`. CI reads the first two files instead of hard-coding versions.
- **Go module (my call):** one module, `content/go.mod`, with module path `swekrunch.build-with-mhonn.dev/content`. `go test ./...` runs from `content/`, so it never walks `node_modules`. Each example is its own package: the folder is `examples/go`, the package clause is `package solution`, and kebab-case folder names are fine in import paths (checked with Go 1.27.4). The runner sets `GOTOOLCHAIN=local`, `GOPROXY=off`, and `GOWORK=off`, so Go never downloads anything and a non-standard import fails. Stdlib only means no `go.sum`, so CI keeps `cache: false`.
- **Where the reference files live before Task 9 (my call):** at their final path, `content/courses/data-structures/hash-maps/collisions-and-load-factor/examples/`, with no YAML around them. Task 9 adds `lesson.yaml`, `unit.yaml`, `course.yaml`, and `path.yaml` around the folder and moves nothing. This is safe in the meantime:
  - `node scripts/content/build.ts` on the real tree already fails today (`content/path.yaml:1:1 error: Missing path.yaml.`). With the folder it also reports the missing `course.yaml`, `unit.yaml`, and `lesson.yaml`.
  - Neither `content:build` nor `content:check` runs in `verify` or any npm pre-hook until content-format Task 10, which runs after Task 9.
  - No test loads the real `content/` folder before Task 9 (every loader test uses `makeContentTree`).
  - The loader only reads `path.yaml`, `courses/`, `mocks/`, and `faq.yaml`, so `content/go.mod` is invisible to it.
  - A staging folder outside `courses/` was rejected: it needs a move in Task 9 and a second place for the runner to look.
- **Orphan examples (my call):** the loader does not yet check that an `examples/` folder belongs to a lesson with an example step (check 10 only runs when the step exists). Task 5 adds that error, so an example that's tested but never shown can't slip in.
- **Runner (my call):** one process per example for Python, because every example's module is called `solution` and one pytest run would reuse the first one it imported. The same per-example split for JavaScript gives clean failure attribution. Go runs once, and the runner maps each `FAIL <package>` line back to its folder. `gofmt -l` runs over `content/courses` too. Static checks run before any tool: the six files, at least 3 tests per language, the same test names in all three languages, and standard-library-only imports in JavaScript (Node would otherwise resolve `zod` from the root `node_modules`). Finding no examples at all is an error, never a silent pass.
- **Test names (my call):** tests are top-level `def test_...` functions in Python, top-level `test('...', ...)` calls in JavaScript, and one `func Test...(t *testing.T)` per case in Go (no table-driven tests), so the runner can count and compare them. Names are compared as lowercase words: `test_get_walks_a_chain`, `test('get walks a chain')`, and `TestGetWalksAChain` all read `get walks a chain`.
- **Shared test helpers (my call):** none. Each example's tests are self-contained, since helpers can't be shared across three languages anyway.
- **Syntax highlighting:** left to Lessons. It doesn't affect these files: the build ships the shown code as plain text, the region starts at column 0 (so nothing needs dedenting), and Go keeps gofmt's tabs.
- **Tests that need toolchains (the user's decision):** plain `npm test` never needs `.venv`, pytest, or Go, so it passes in every worktree without `npm run examples:setup`. The runner's pure logic (discovery, static checks, test-name extraction and comparison, Go `FAIL`-line mapping, summary formatting, the stamp check, and the toolchain messages) is unit-tested in Vitest with no toolchains. The tests that spawn real pytest, node, or Go live in `scripts/examples/run.tools.test.ts`, which `vitest.config.ts` excludes. A separate `vitest.examples.config.ts` includes only `scripts/examples/**/*.tools.test.ts`, and the `examples:test` script runs it after the runner: `node scripts/examples/run.ts && vitest run --config vitest.examples.config.ts`. `verify` and CI already run `examples:test`, so they still exercise the real tools.
- **License (the user's decision):** the code examples under `content/**/examples/` are MIT, like the app code. Lesson text and everything else under `content/` stays CC BY 4.0. Task 6 updates CLAUDE.md's "Licenses" section and adds a note to `content/LICENSE`.

### Global constraints

- Public registries only: every npm command is prefixed with `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/`; pip uses `--isolated --index-url https://pypi.org/simple/`; Go uses no network (`GOPROXY=off`).
- Exact pins: pytest 9.2.0, iniconfig 2.3.1, packaging 26.4, pluggy 1.7.0, pygments 2.21.0, each with its wheel's sha256. Python 3.15, Go 1.27, Node 26. No new npm packages.
- The six file names come from `EXAMPLE_FILES` in `src/content/build/examples.ts`. Never retype them.
- Example code: standard library only, idiomatic, comments only where a learner would get stuck, written originally against the mockup's pseudo-code. All three languages solve the same problem with the same approach and the same names where the language allows.
- Each example has at least 3 tests per language (the normal case and two edge cases), with the same test names in all three.
- `scripts/examples/` runs on Node 26 type stripping: relative imports with the `.ts` extension, `import type` for types, erasable syntax only.
- Node-only tests start with `// @vitest-environment node`. Tests that spawn pytest, node, or Go go only in `*.tools.test.ts` files (run by `examples:test`, never by `npm test`) and use `{ timeout: 60_000 }`. Every other test file passes with no `.venv`, no pytest, and no Go, and never reads the repo's `.venv`.
- macOS and Linux only (the venv's interpreter is `.venv/bin/python`).
- Examples are trusted code. The runner passes them a minimal environment (an allowlist in `exampleEnv`) and runs Go offline, but it does not sandbox them: they can still write files and open sockets. Reviewers must read example code as code. A static-check failure (such as a symlink) does not stop that example's tests from running.
- `.venv/`, `__pycache__/`, and `.pytest_cache/` are never committed. Check what is staged before every commit.

### Review focus

1. **A toolchain that's missing or out of date** (no `go` on PATH, no `.venv`, a `requirements-dev.txt` changed since setup): expected a plain message naming the fix, exit 1, and the other languages still run (Task 3 test).
2. **A test file with no tests, too few, or different names per language:** expected a failure with the file path, never a pass with 0 tests (`node --test` counts an empty file as 1 passing test) (Task 2 test).
3. **Two examples whose Python modules are both `solution`:** expected each example to test its own solution, and no `__pycache__` or `.pytest_cache` left in `content/` (Task 3 test).
4. **A JavaScript example that imports a package from the root `node_modules`** (`zod`), or reaches outside its folder (`../`): expected a failure at the file and line, since the tests would otherwise pass (Task 2 test).
5. **A Go example with a non-standard import or a slow toolchain download:** expected an offline failure naming the folder, not a download or a hang (Task 3 test).
6. **Plain `npm test` on a machine with no `.venv`, no pytest, and no Go:** expected PASS, with no `*.tools.test.ts` file collected; the toolchain tests run only in `npm run examples:test` (Task 6 boundary).

### File structure

```
.python-version                        3.15
requirements-dev.txt                   pytest and its dependencies, exact pins with hashes
content/go.mod                         one Go module for every examples/go package
scripts/examples/toolchains.ts         pins, the .venv stamp, toolchain checks
scripts/examples/setup.ts              CLI: npm run examples:setup
scripts/examples/checks.ts             findExamples, listTests, checkExample
scripts/examples/run.ts                runExamples and the CLI (examples:test runs it, then the tools suite)
scripts/examples/fixture.ts            test helper: a temp repo with one passing example
scripts/examples/toolchains.test.ts, checks.test.ts, run.test.ts, reference.test.ts, ci.test.ts
                                       unit tests, no toolchains (part of npm test)
scripts/examples/run.tools.test.ts     tests that spawn real pytest, node, and Go (only in examples:test)
vitest.examples.config.ts              the tools suite: includes only scripts/examples/**/*.tools.test.ts
content/courses/data-structures/hash-maps/collisions-and-load-factor/examples/
  python/solution.py, python/test_solution.py
  javascript/solution.js, javascript/solution.test.js
  go/solution.go, go/solution_test.go
src/content/build/examples.ts, src/content/build/load.test.ts      (modified) the orphan examples check
vitest.config.ts                       (modified) excludes scripts/examples/**/*.tools.test.ts
CLAUDE.md, content/LICENSE             (modified) the examples are MIT
package.json, .gitignore, eslint.config.mjs, .github/workflows/ci.yml   (modified)
```

Checked and left alone: `tsconfig.json` (`allowJs: false`, and it includes only `.ts` and `.tsx`, so example `.js` files are never typechecked). Checked: `vitest.config.ts` includes only `src/**/*.test.{ts,tsx}` and `scripts/**/*.test.ts`, so `solution.test.js` is never a Vitest test; Task 3 adds only the `*.tools.test.ts` exclude.

### Task 1: Version pins and the pytest environment

**Files:** create `.python-version`, `requirements-dev.txt`, `content/go.mod`, `scripts/examples/toolchains.ts`, `scripts/examples/setup.ts`, and `scripts/examples/toolchains.test.ts`. Modify `package.json`, `.gitignore`, and `eslint.config.mjs`.

**Interfaces:**
- Produces in `toolchains.ts`:

```ts
type Pins = { python: string; go: string; goModule: string };   // '3.15', '1.27', 'swekrunch.build-with-mhonn.dev/content'
function readPins(root: string): Pins;   // throws Error('Missing .python-version.'), Error('Missing content/go.mod.'), Error('content/go.mod has no go line.')
type Stamp = { python: string; requirements: string };   // requirements: sha256 hex of requirements-dev.txt
function expectedStamp(root: string): Stamp;
function venvState(root: string, venv: string): 'ready' | 'missing' | 'stale';   // missing: no <venv>/bin/python; stale: no stamp, or it differs
function writeStamp(root: string, venv: string): void;   // <venv>/swekrunch-stamp.json
const SETUP_HINT = 'Run: npm run examples:setup';
```

- [x] **Step 1: Write the failing tests** in `toolchains.test.ts` (node environment):
  - `readPins` on a temp root with `.python-version` = `3.15\n` and `content/go.mod` = `module m\n\ngo 1.27\n` returns `{ python: '3.15', go: '1.27', goModule: 'm' }`. Each missing file throws its message.
  - `venvState`: no venv folder gives `missing`; a `bin/python` file with no stamp gives `stale`; after `writeStamp` it's `ready`; appending a comment to `requirements-dev.txt` makes it `stale`; changing `.python-version` to `3.14` makes it `stale`.
  - The repo's own files: `readPins(repoRoot)` is `{ python: '3.15', go: '1.27', goModule: 'swekrunch.build-with-mhonn.dev/content' }`. Every non-comment, non-blank line of `requirements-dev.txt` matches `^[a-z0-9-]+==\d+(\.\d+)+ --hash=sha256:[0-9a-f]{64}$`, the names are exactly pytest, iniconfig, packaging, pluggy, and pygments, and pytest is `9.2.0`.
- [x] **Step 2:** `npx vitest run scripts/examples/toolchains.test.ts`. Expected: FAIL (no module).
- [x] **Step 3:** write the pin files and `toolchains.ts`. `requirements-dev.txt` starts with a two-line comment (what it's for, that `examples:setup` installs it) and then:

```
pytest==9.2.0 --hash=sha256:07acdcf88ec174f907dc01af70bf52d49b014bbab03faeeade31c96b18c2e588
iniconfig==2.3.1 --hash=sha256:9121e2c1fdb355232495be3194c8dfe87ccc2d5dee45947b78e68f499790d7a7
packaging==26.4 --hash=sha256:81383611a09c1bc0b08b76e0fd5829d7c6824c65b27a6aee339da133f4233ea2
pluggy==1.7.0 --hash=sha256:7dd7b0d8832ba3cb632c306926ded123429211b83641b35dc5c41ad2d34f9bec
pygments==2.21.0 --hash=sha256:2363c69b61c4a97c838da3b130dcd6468f4848992b21a82f2a63ec34377137d9
```

  These are the newest releases on pypi.org when this plan was written, and they install cleanly on Python 3.15.2 with the flags below. If a newer pytest is out at build time, pin it and its dependencies the same way (hashes from `https://pypi.org/pypi/<name>/<version>/json`) and note it here.
- [x] **Step 4:** write `setup.ts` (CLI, `--root` defaults to the repo root, the venv is `<root>/.venv`):
  - `venvState` is `ready`: print `examples:setup: .venv is up to date.` and exit 0.
  - Check `python3` with `python3 -c "import sys; print('%d.%d' % sys.version_info[:2])"` run in the root. Not found: `Python 3.15 isn't installed or python3 isn't on PATH (see .python-version).` Wrong version: `python3 is 3.13, but .python-version pins 3.15.` Both exit 1.
  - `python3 -m venv --clear .venv`, then `.venv/bin/python -m pip install --isolated --disable-pip-version-check --no-input --index-url https://pypi.org/simple/ --require-hashes --only-binary :all: -r requirements-dev.txt`, then `writeStamp`, then print `examples:setup: pytest 9.2.0 ready in .venv/` (the version read from the pins).
  - Add `"examples:setup": "node scripts/examples/setup.ts"` to `package.json`. Add `.venv/`, `__pycache__/`, and `.pytest_cache/` to `.gitignore` (under "Dependencies and build output"). Add `.venv/**` and `content/**/examples/**` to ESLint's `globalIgnores` (the examples are guarded by their own tests and Task 2's checks; Next and React rules don't fit them, while `figures.tsx` under `content/` stays linted).
- [x] **Step 5:** `npx vitest run scripts/examples/toolchains.test.ts`. Expected: PASS.
- [x] **Step 6:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run examples:setup`. Expected: `examples:setup: pytest 9.2.0 ready in .venv/`. Run it again. Expected: `examples:setup: .venv is up to date.` Then `.venv/bin/python -m pytest --version`. Expected: `pytest 9.2.0`.
- [x] **Step 7:** `git status --short`: no `.venv/`. Commit: `build(examples): pin Python, Go, and pytest; add examples:setup`.

### Task 2: Finding examples and static checks

**Files:** create `scripts/examples/checks.ts` and `scripts/examples/checks.test.ts`.

**Interfaces:**
- Consumes `EXAMPLE_FILES` from `src/content/build/examples.ts`.
- Produces in `checks.ts`:

```ts
const LANGUAGES = ['python', 'javascript', 'go'] as const;
type Language = (typeof LANGUAGES)[number];
type Example = { lessonDir: string; rel: string };   // absolute lesson folder; posix path from the repo root, e.g. content/courses/c1/u1/l1
type Failure = { language: Language | null; text: string };   // null: not tied to one language
const MIN_TESTS = 3;
function findExamples(root: string): Example[];       // lesson folders under <root>/content/courses/*/*/* that hold an examples/ folder, sorted, dot folders skipped; [] when content/courses is missing
function listTests(language: Language, source: string): string[];   // normalized test names, in file order
function checkExample(example: Example): Failure[];
```

- `listTests` counts only top-level definitions, at column 0: Python `def test_<name>(`, JavaScript `test('<name>'` or `test("<name>"`, Go `func Test<Name>(t *testing.T)`. Names normalize to lowercase words joined by one space: Python drops `test_` and splits on `_`; Go drops `Test` and splits camelCase with `/(?<=[a-z0-9])(?=[A-Z])|(?<=[A-Z])(?=[A-Z][a-z])/` (so `TestUTF8Key` reads `utf8 key` and `TestGetWalksAChain` reads `get walks a chain`); JavaScript lowercases and turns each run of non-alphanumerics into one space, trimmed.
- `checkExample` messages, each `text` starting with the file or folder path from the repo root:
  - `<rel>/examples/python/test_solution.py is missing.` (one per missing file, and the other checks skip that language)
  - `<rel>/examples/go/solution_test.go has 2 tests. Each example needs at least 3 (the normal case and two edge cases).`
  - `<rel>/examples: test names differ between languages. Missing in javascript: "get walks a chain". Missing in go: "put replaces an existing key".` (for each language, the names some other language has and it doesn't, quoted, comma-separated; reported once with `language` set to the first language that is missing a name)
  - `<rel>/examples/javascript/solution.js:2: imports "zod". Examples use only the standard library ("node:" modules) and files in their own folder ("./").` (static `import ... from`, `export ... from`, bare `import '...'`, `import('...')`, and `require('...')`; allowed specifiers start with `node:` or `./`)

- [x] **Step 1: Write the failing tests** in `checks.test.ts` (node environment), with example files written to temp folders:
  - `findExamples` returns only lesson-depth folders (an `examples/` at unit depth is ignored), sorted, skips `.hidden` lessons, and gives `[]` for a root with no `content/courses`.
  - `listTests` gives the normalized names above for each language, ignores an indented `    def test_x` and a `test(` that isn't at column 0, and gives `[]` for an empty file.
  - `checkExample` on a complete example with three matching tests per language gives `[]`; with two files deleted it lists both; with two Python tests it gives the count message; with a Go test renamed it gives the names message; with `import { z } from 'zod';` on line 2 of `solution.js` it gives the import message at line 2; `import x from '../other.js'` is flagged; `import assert from 'node:assert/strict'` and `import { get } from './solution.js'` are not.
- [x] **Step 2:** `npx vitest run scripts/examples/checks.test.ts`. Expected: FAIL.
- [x] **Step 3:** implement `checks.ts`.
- [x] **Step 4:** run it. Expected: PASS.
- [x] **Step 5:** commit: `feat(examples): find examples and check their files, tests, and imports`.

### Task 3: The runner

**Files:** create `scripts/examples/run.ts`, `scripts/examples/fixture.ts`, `scripts/examples/run.test.ts`, `scripts/examples/run.tools.test.ts`, and `vitest.examples.config.ts`. Modify `scripts/examples/toolchains.ts` and `vitest.config.ts`.

**Interfaces:**
- Consumes Task 1 (`readPins`, `venvState`, `SETUP_HINT`) and Task 2 (`findExamples`, `checkExample`, `Failure`, `LANGUAGES`).
- Produces in `toolchains.ts`: `toolchainProblems(root: string, venv: string, env: NodeJS.ProcessEnv): Partial<Record<Language, string>>`, with these messages:
  - python missing: `pytest isn't set up (no .venv). Run: npm run examples:setup`
  - python stale: `.venv was set up for a different requirements-dev.txt or Python version. Run: npm run examples:setup`
  - go not found (`go version` fails to spawn): `Go isn't installed or isn't on PATH. Install Go 1.27 or newer (see content/go.mod), then rerun.`
- Produces in `run.ts`:

```ts
function runExamples(opts: { root: string; venv: string; env: NodeJS.ProcessEnv; log: (text: string) => void }): { examples: number; failures: Failure[] };
function goFailures(output: string, goModule: string): string[];   // `content/...` folders from lines matching /^FAIL[ \t]+(\S+)/gm under goModule
function formatSummary(examples: number, failures: Failure[]): string;
// CLI: node scripts/examples/run.ts [--root <dir>] [--venv <dir>]   (defaults: the repo root and <root>/.venv)
```

- Produces in `fixture.ts`: `GOOD_EXAMPLE: Record<string, string>` (the six files, keyed by path under the lesson folder: `add_one(x)` / `addOne(x)` / `AddOne(x int) int`, with the tests `adds one`, `adds one to zero`, and `adds one to a negative number` in each language), `makeExampleRepo(edit?: (files: Record<string, string>) => void): string` (a temp root holding `package.json` `{"type":"module"}`, copies of the repo's `.python-version`, `requirements-dev.txt`, and `content/go.mod`, and `GOOD_EXAMPLE` under `content/courses/c1/u1/l1/`; returns the root), and `removeExampleRepos(): void`, called on `exit` like `fixture-tree.ts`.
- `runExamples` order:
  1. `findExamples`. None: one failure, `No examples found under content/courses.` (language `null`), and stop.
  2. `checkExample` for each example; collect the failures.
  3. `toolchainProblems`; each problem is one failure for its language, and that language is skipped.
  4. Python, per example with both Python files: `<venv>/bin/python -m pytest -q -p no:cacheprovider test_solution.py`, cwd the example's `python/` folder, env plus `PYTHONDONTWRITEBYTECODE=1`. Header `-- python  <rel>/examples/python`. Non-zero exit: `<rel>/examples/python: tests failed (see the output above).`
  5. JavaScript, per example: `process.execPath --test <rel>/examples/javascript/solution.test.js`, cwd the root. Same header and failure shapes.
  6. Go, once: `gofmt -l courses` and then `go test ./...`, cwd `<root>/content`, env plus `GOTOOLCHAIN=local`, `GOPROXY=off`, `GOWORK=off`. Each file gofmt lists: `content/<file> isn't gofmt-formatted. Run: gofmt -w content/<file>`. Each folder from `goFailures`: `<folder>: tests failed (see the output above).` A non-zero exit with no `FAIL <package>` line: `go test ./... failed in content/ (see the output above).`
  - Tool output is captured and passed to `log` under its header. The CLI prints `formatSummary` last and exits 1 when there's any failure.
- `formatSummary`: with no failures, `examples: 1 example, all tests passed in python, javascript, and go.` (`2 examples` when plural). Otherwise `examples: 1 failure` (or `2 failures`) followed by one line per failure, `  ${(language ?? 'examples').padEnd(11)}${text}`.

- [x] **Step 1: Write the failing tests and the tools-suite config.**
  - `vitest.examples.config.ts`: a standalone `defineConfig` with `environment: 'node'`, `include: ['scripts/examples/**/*.tools.test.ts']`, and `testTimeout: 60_000`. In `vitest.config.ts`, add `'scripts/examples/**/*.tools.test.ts'` to `exclude`.
  - `run.test.ts` (node environment, unit tests only, no toolchains, never the repo's `.venv`):
    - `goFailures` (pure): given `FAIL\tm/courses/c1/u1/l1/examples/go [build failed]\nok  \tm/courses/c1/u1/l2/examples/go\t0.1s\nFAIL\n` and module `m`, returns `['content/courses/c1/u1/l1/examples/go']`.
    - `formatSummary`: `0` failures with 1 and 2 examples give the two pass lines; two failures (one `go`, one `null`) give `examples: 2 failures` and the two padded lines.
    - `toolchainProblems` on a `makeExampleRepo` root: a missing venv folder gives the python missing message; a temp venv with an empty `bin/python` file and `writeStamp`, then `# changed` appended to the repo's `requirements-dev.txt`, gives the stale message; `PATH` set to an empty temp folder gives the Go not-found message (the spawn fails, so no Go is needed).
    - `runExamples` on a repo with no examples returns one failure, `No examples found under content/courses.`, and spawns nothing.
  - `run.tools.test.ts` (node environment, each spawning `node scripts/examples/run.ts --root <tmp> --venv <repo>/.venv`, `{ timeout: 60_000 }`; needs `npm run examples:setup` and Go, and runs only in `examples:test`):
    - The good repo exits 0, prints the three headers, and ends with `examples: 1 example, all tests passed in python, javascript, and go.` Afterwards, no `__pycache__` or `.pytest_cache` exists anywhere under the temp root.
    - For each language (`it.each`), breaking its solution (`return x + 2`) exits 1 with exactly one failure line, `<lang>  content/courses/c1/u1/l1/examples/<lang>: tests failed (see the output above).` (padded as above).
    - Two examples, `l1` and `l2`, where `l2`'s solution in every language also exports a `which` value of `"l2"` and its tests add `knows which lesson it is`: exits 0 (each pytest run imports its own `solution`).
    - A Go solution that imports `github.com/example/nope` exits 1 with a go failure naming `content/courses/c1/u1/l1/examples/go`, and finishes in under 30 seconds (nothing downloads).
    - A Go file with spaces instead of tabs gives the gofmt failure.
    - `PATH` set to only `dirname(process.execPath)`: exits 1 with the Go not-found message, and the python and javascript headers still print.
    - `--venv` pointing at a missing folder gives the python missing message, and the javascript and go tests still run. Appending `# changed` to the temp repo's `requirements-dev.txt` gives the stale message.
    - A test file with only two tests exits 1 with Task 2's count message, and the tools still run.
- [x] **Step 2:** `npx vitest run scripts/examples/run.test.ts` and `npx vitest run --config vitest.examples.config.ts`. Expected: both FAIL. `npx vitest list --filesOnly` does not list `run.tools.test.ts`.
- [x] **Step 3:** write `fixture.ts`, add `toolchainProblems`, and implement `run.ts`. The `examples:test` npm script waits for Task 4, so `verify` doesn't fail on "No examples found" in between.
- [x] **Step 4:** run both again. Expected: PASS. Then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm test`. Expected: PASS, with `run.test.ts` collected and `run.tools.test.ts` not.
- [x] **Step 5:** `git status --short`: only `run.ts`, `fixture.ts`, `run.test.ts`, `run.tools.test.ts`, and `vitest.examples.config.ts` new, and `toolchains.ts` and `vitest.config.ts` modified. Commit: `feat(examples): run every example in Python, JavaScript, and Go`.
  - **Result (Task 3):** the tools suite passes (11 tests, about 40s once Go's build cache is warm). The Go-missing tests can't use `PATH=dirname(process.execPath)`, because Homebrew puts `go` next to `node` (both in `/opt/homebrew/bin`). They build a temp folder holding only a `node` symlink and use it as `PATH`. Task 6 Step 6's no-toolchain boundary checks need the same trick on this machine.
  - **Known limits (minor, accepted):** a lesson folder name with a space or `[` isn't supported by `go test` output mapping or `node --test` globbing (lesson slugs are kebab-case, so this never happens). A tool that hangs is stopped after 300 seconds, but a grandchild process holding a handle may linger.

### Task 4: Port the Hash Maps `lookup` example

**Files:** create the six files under `content/courses/data-structures/hash-maps/collisions-and-load-factor/examples/` and `scripts/examples/reference.test.ts`. Modify `package.json`.

**Interfaces:**
- Consumes `checkExample` and `findExamples` (Task 2), the runner (Task 3), and `extractShown` from `src/content/build/examples.ts`.
- Produces the API that the tests and content-format Task 9 rely on:

| | Python | JavaScript | Go |
| --- | --- | --- | --- |
| table | `class Table` with `__init__(self, size=8)` and `buckets`: a list of lists of `(key, value)` tuples | `class Table` with `constructor(size = 8)` and `buckets`: an array of arrays of `[key, value]` | `type Table struct{ buckets [][]entry }`, `type entry struct{ key string; value int }`, `func NewTable(size int) *Table` |
| hash | the built-in `hash` | `function hash(key)`: a non-negative 32-bit integer (for example `h = Math.imul(h, 31) + code` over the key's code units, then `>>> 0`) | `func hash(key string) uint32` with `hash/fnv` (`New32a`) |
| put | `put(table, key, value)`: replaces the value of an existing key, otherwise appends to the bucket. No resizing. | `put(table, key, value)`, same | `func (t *Table) Put(key string, value int)`, same |
| get | `get(table, key)`: the value, or `None` | `get(table, key)`: the value, or `undefined` | `func (t *Table) Get(key string) (int, bool)`: the value and `true`, or `0, false` |

  JavaScript exports with one `export { Table, hash, put, get };` line after the region, so the shown function reads exactly like the mockup.
- The `region show` block in each solution holds exactly the mockup's tab for that language (`CODE.Python`, `CODE.JavaScript`, and `CODE.Go` in `06-lesson.html`, with the `<span class="cm">` wrappers removed): the comment `look up a key in a table that uses chaining`, the JavaScript and Go note about `hash`, and the `get` function, starting at column 0. The markers are `# region show` / `# endregion` in Python and `// region show` / `// endregion` in JavaScript and Go.
- Five tests per language, with these names (Python `test_<words>`, JavaScript the words, Go `Test<Words>`):

| Name | Table | Then |
| --- | --- | --- |
| get returns the stored value | size 8; put cat 1, dog 2 | get cat is 1, get dog is 2 |
| get misses on an empty table | size 8, empty | get cat is missing (`None`, `undefined`, `0, false`) |
| get walks a chain | size 1; put cat 1, dog 2, elk 3 | get elk is 3, and the one bucket holds 3 entries |
| get misses a key not in the chain | size 1; put cat 1, dog 2 | get owl is missing |
| put replaces an existing key | size 8; put cat 1, then cat 5 | get cat is 5, and all buckets together hold 1 entry |

- [x] **Step 1: Write the failing tests:** the three test files per the table, and `reference.test.ts` (node environment): `findExamples(repoRoot)` includes `content/courses/data-structures/hash-maps/collisions-and-load-factor`, `checkExample` on it gives `[]`, and `extractShown` of each solution equals that language's mockup tab text exactly (the expected strings inline in the test).
- [x] **Step 2:** `node scripts/examples/run.ts`. Expected: exit 1, with the three missing solution files listed. `npx vitest run scripts/examples/reference.test.ts`. Expected: FAIL.
- [x] **Step 3:** write the three solutions per the API table, with the shown region verbatim from the mockup.
- [x] **Step 4:** add `"examples:test": "node scripts/examples/run.ts && vitest run --config vitest.examples.config.ts"` to `package.json` (the runner over the real examples first, then the tools suite). Run `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run examples:test` and `npx vitest run scripts/examples/reference.test.ts`. Expected: `examples: 1 example, all tests passed in python, javascript, and go.`, then the tools suite passes, and `reference.test.ts` passes (it spawns nothing, so it stays in `npm test`).
- [x] **Step 5: Break it.** One language at a time, change `get` to return the first entry of the bucket regardless of key, run `npm run examples:test` (prefixed), and confirm exit 1 with `get walks a chain` failing and the summary naming that language's folder. Revert each, and record the result under the tracker.
- [x] **Step 6:** `git status --short`: the six example files, `reference.test.ts`, and `package.json` only (no `__pycache__`). Commit: `content: port the Hash Maps lookup example in Python, JavaScript, and Go`.
  - **Result (Task 4):** Step 2 failed as expected (the runner listed the three missing solutions, `reference.test.ts` failed 4 of 4). Step 4 passes: `examples: 1 example, all tests passed in python, javascript, and go.`, the tools suite 11 of 11, and `reference.test.ts` 4 of 4. Break it: making `get` return the first entry of the bucket regardless of key exits 1 in each language, with `get walks a chain` failing (Python `assert 1 == 3`, JavaScript `✖ get walks a chain`, Go `--- FAIL: TestGetWalksAChain`) and exactly one summary line naming that language's `examples/<lang>` folder. Each change was reverted byte for byte.
  - **Fix (Go shown text):** gofmt forces a blank line between `Get`'s closing brace and the `// endregion` comment, so the Go region ended with an extra blank line. `extractShown` now drops blank lines just before a closing marker (content-format code, with a test in `load.test.ts`), and `reference.test.ts` expects the mockup tab text exactly for all three languages.

### Task 5: Flag an examples folder without an example step

**Files:** modify `src/content/build/examples.ts` and `src/content/build/load.test.ts`.

**Interfaces:**
- Changes `checkLessonExamples`: when the lesson has no example step but `<lessonDir>/examples` is a folder, it reports at `['steps']`: `This lesson has an examples folder but no example step. Add an example step, or remove examples/.` It still returns null.

- [x] **Step 1: Write the failing test** in `load.test.ts`'s check 10 block: a fixture that filters the example step out of `l1`'s steps and keeps the six files gives exactly that error, in `LESSON_FILE`, at `lineOf(root, LESSON, 'steps:')`, and the bundle is null. A second fixture that also deletes the six files gives no issue.
- [x] **Step 2:** `npx vitest run src/content/build/load.test.ts`. Expected: FAIL on the new test only.
- [x] **Step 3:** implement it with `statSync(...).isDirectory()` in a try, like `isFile`.
- [x] **Step 4:** `npx vitest run src/content scripts/content`. Expected: PASS. If an existing test drops the example step but keeps the files, delete the files in that test's fixture, and note it here.
- [x] **Step 5:** commit: `feat(content): an examples folder needs an example step`.
  - **Result (Task 5):** Step 2 failed on the two new tests only (the examples-folder-without-step case and its empty-folder twin); the no-folder and `examples`-is-a-file cases passed already. Step 4 passes (`src/content scripts/content` 435 of 435, `npm test` 554 of 554, lint and typecheck clean, `reference.test.ts` 4 of 4). No existing test dropped the example step while keeping the files, so none needed its fixture changed. A folder with no read permission still counts as a folder (stat works on it), so it gets the same error.

### Task 6: CI, verify, licenses, and hand-off

**Files:** create `scripts/examples/ci.test.ts`. Modify `.github/workflows/ci.yml`, `CLAUDE.md` (the "Licenses" section only), `content/LICENSE`, this doc's tracker, `docs/content/PROGRESS.md`, and the Content row of the root `PROGRESS.md` Status table.

**Interfaces:**
- Consumes `npm run examples:setup` (Task 1) and `npm run examples:test` (Task 4). `scripts/verify.mjs` already lists `examples:test` after `content:check`, so it needs no change.

- [x] **Step 1: Write the failing test** `ci.test.ts` (node environment, parses `ci.yml` with `yaml`): the `actions/setup-python` step has `python-version-file: .python-version` and no `python-version`; the `actions/setup-go` step has `go-version-file: content/go.mod` and no `go-version`; a step runs `npm run examples:setup`, after `npm ci` and before `npm run verify`.
- [x] **Step 2:** `npx vitest run scripts/examples/ci.test.ts`. Expected: FAIL.
- [x] **Step 3:** edit `ci.yml` to match (keep the pinned action SHAs, keep `cache: false` on setup-go, and change its comment to `# stdlib only, so no go.sum`).
- [x] **Step 4:** run it. Expected: PASS.
- [x] **Step 5:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run verify`. Expected: every step passes, `examples:test` runs (not skipped) and prints the summary line, and `content:check` is still skipped (content-format Task 10 adds it).
- [x] **Step 6: Boundaries.** `npx vitest list --filesOnly` lists nothing under `content/` and no `*.tools.test.ts`. `npm run lint` and `npm run typecheck` (prefixed) pass. With `PATH` set to a temp folder holding only a `node` symlink (not `dirname "$(which node)"`, since Homebrew keeps `go` beside `node`), `npm run examples:test` exits 1 with the Go not-found message. **No toolchains:** `git worktree add --detach /tmp/swk-no-tools HEAD`, then in it `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm ci` and `PATH` set the same way `npm test` (no `.venv`, no pytest, no Go). Expected: PASS. Then `git worktree remove --force /tmp/swk-no-tools`. Record the results under the tracker.
- [x] **Step 7: Licenses (the user's decision).** In `CLAUDE.md`, change the "Licenses" section's line to: `Code is MIT, including the code examples under content/**/examples/. Everything else under content/ is CC BY 4.0.` (code spans around the paths). Touch nothing else in `CLAUDE.md`. In `content/LICENSE`, after the opening paragraph and its URL and before the copyright line, add: `The code examples in the examples/ folders (content/courses/<course>/<unit>/<lesson>/examples/) are not covered by this license. They are licensed under the MIT License, like the app code: see ../LICENSE.` Leave the CC BY 4.0 text itself unchanged. `git diff CLAUDE.md content/LICENSE`: only those two changes.
- [x] **Step 8:** tick this tracker. In `docs/content/PROGRESS.md`, set the Code examples row to `done`, the header's Next to `content-format Task 9`, and its Waiting on to `design-system Task 10 and voxel-engine Task 6 on main`, then copy the header into the root Status table. `npm run progress:check` (prefixed). Expected: PASS.
- [x] **Step 9:** `git status --short`: `CLAUDE.md` and `content/LICENSE` among the changes, and no `.venv/`, `__pycache__/`, or `.pytest_cache/` staged. Commit: `ci(examples): set up pytest, read version pins, and license the examples MIT; mark code-examples done`.
- [x] **Step 10:** rebase on `main`, rerun `verify`, and send the hand-off to the lead session (branch, commits, verify output, what changed, deviations, the hand-offs below including the shared `CLAUDE.md` change, and what to try to break: Review focus 1 to 6).

### Hand-offs

- **Lessons (the code tabs, old tracker item 4):** the tabs read `BuiltLesson.exampleCode` (`python`, `javascript`, `go`, already filled by the loader) and the step's `pseudo`, so nothing reads files at runtime. The remembered tab is app-shell's "example language" setting, stored by local-store as `pref.example_lang`. Highlighting is Lessons' choice: the code is plain text starting at column 0, and Go uses tabs (set `tab-size`).
- **content-format Task 9:** the six files are already at `content/courses/data-structures/hash-maps/collisions-and-load-factor/examples/`. Task 9 writes the YAML around them, and its `lookup` step makes the loader copy the `get` regions. Its reference-lesson test can assert that `exampleCode.python` starts with `# look up a key in a table that uses chaining`.
- **content-format Task 11 (authoring guide):** cover the example rules: the six files, one `region show` block at column 0, standard library only, at least 3 tests with the same names in every language, one Go `Test` function per case, `npm run examples:setup` once, and `npm run examples:test`.
- **Lead:** CI now runs `npm run examples:setup`, and every local checkout needs it once before `verify` (whose `examples:test` step runs the real tools). Plain `npm test` needs no setup, no pytest, and no Go, so other worktrees' `npm test` is unaffected.
- **Lead (shared file):** this PR edits `CLAUDE.md`, a file every session reads: its "Licenses" section now says code, including the code examples under `content/**/examples/`, is MIT, and everything else under `content/` is CC BY 4.0 (the user's decision). It also adds an MIT note for the `examples/` folders to `content/LICENSE`. Watch for conflicts with other branches that touch `CLAUDE.md`.

## Tracker

- [x] Task 1: Version pins and the pytest environment
- [x] Task 2: Finding examples and static checks
- [x] Task 3: The runner
- [x] Task 4: Port the Hash Maps `lookup` example (break-it results recorded here)
- [x] Task 5: Flag an examples folder without an example step
- [x] Task 6: CI, verify, licenses, and hand-off (boundary results recorded here)
  - **Result (Task 6, Steps 1 to 9):** Step 2 failed all 3 new tests in `ci.test.ts`; Step 4 passes them. Step 5: `verify` passed every step; `examples:test` ran (1 example, all tests passed in python, javascript, and go), `content:check` was skipped, `test` 557 of 557, e2e 234 of 234. Step 6 boundaries:
    - `npx vitest list --filesOnly` lists nothing under the top-level `content/` and no `*.tools.test.ts`. `lint` and `typecheck` are clean.
    - Node-only PATH (a temp folder with symlinks for `node` and `/bin/sh`, since npm cannot spawn scripts without `sh`; `go` is not in it): `node /opt/homebrew/lib/node_modules/npm/bin/npm-cli.js run examples:test` exits 1 with `Go isn't installed or isn't on PATH. Install Go 1.27 or newer (see content/go.mod), then rerun.`, and the python and javascript headers still print.
    - No toolchains: a detached worktree at `/tmp/swk-no-tools` (no `.venv`; `go`, `pytest`, and `python3` not found on its PATH), `npm ci`, then `npm test` with PATH holding only `node`, `sh`, and `git` (several tests drive `git`, which is not a toolchain from this plan). 554 of 554 pass with `SWK_PORT=4999`. Without it, 2 tests in `scripts/playwright-config.test.ts` fail only because the folder name `swk-no-tools` has no port block in `scripts/ports.mjs` (the known folder-name issue in the Foundation resume list), not because of a missing toolchain. The worktree was removed and `git worktree list` is back to normal.
  - **PR #15 review fixes:** (1) `exampleEnv` in `run.ts` passes example code only an allowlist (`PATH`, `HOME`, `LANG`, `LC_ALL`, `LC_CTYPE`, `TMPDIR`, `TZ`, `TERM`, `GOROOT`, `GOPATH`, `GOCACHE`, `GOMODCACHE`, `GOENV`), applied to pytest, `node --test`, `gofmt`, `go test`, and the `go version` check; a tools test runs the CLI with `SWK_SECRET` set and each language's example asserts it is invisible. (2) `findImports` treats a template literal without `${` as a specifier and scans regex literals (a `/` where an expression may start); division after a word, number, string, `)`, `]`, or `++`/`--` is not a regex; the remaining limit is a regex the heuristic misjudges (such as one right after `)` or `}`) and run-time specifiers. (3) `runTool` runs each tool as its own process group leader and kills the group afterwards, with a timeout parameter (default 300 s); tools tests cover a leftover grandchild and a timeout. (4) `goFailures` keeps spaces in folder names. (5) `checkExample` flags any symlink in an examples folder (including the folder itself), walking with no link followed, so a loop can't hang it; `findExamples` also lists a lesson whose `examples` is a symlink.
