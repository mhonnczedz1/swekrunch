# Content format

Part of **Content**. The file format for courses, lessons, puzzles, and mocks, its schema checks, and the figure library. This is a shared contract: Lessons, Path home, review, and mocks all read it.

## Spec

### Files

```
content/
  path.yaml                                  the "Interview ready" path: ordered course IDs
  courses/<course>/course.yaml               title, summary, district theme, ordered unit IDs
  courses/<course>/<unit>/unit.yaml          title, ordered lesson IDs, diagnostic settings
  courses/<course>/<unit>/<lesson>/lesson.yaml
  courses/<course>/<unit>/<lesson>/figures.tsx     figures used by this lesson
  courses/<course>/<unit>/<lesson>/examples/       see code-examples
  mocks/<mock>.yaml
  faq.yaml                                   app questions (lesson questions live in lessons)
```

YAML holds the words and the structure. Figures are React components, because each lesson needs its own drawings. A YAML step refers to a figure by name and passes it props. Shared primitives come from the design system. **(my call)**

### Lesson

```yaml
id: collisions-and-load-factor
title: Collisions and load factor
sources:                       # public sources the lesson was checked against
  - { title: "...", url: "https://..." }
steps:
  - kind: hook                 # analogy
    title: ...
    body: ...                  # short markdown: paragraphs, bold, inline code, lists
    figure: { name: coats }
  - kind: explain
  - kind: see                  # voxel or flat scene, with labels on the blocks
  - kind: check
    question: ...
    options: [ { id, text, why } ]   # "why" shows in the feedback modal
    answer: b
    again:                           # a variant with new numbers, shown once at the end if missed
      question: ...
      options: [ ... ]
      answer: a
    hints: [ "...", "..." ]          # two nudges; the third level shows the answer
  - kind: build
    puzzle:
      prompt: ...
      blocks: [ { id, text, indent, distractor } ]
      rules:                         # every valid order passes
        - { type: first, block: a }
        - { type: before, a: b, b: e }
        - { type: adjacent, a: c, b: d }
        - { type: last, block: f }
      answer: [a, b, c, d, e, g, f]  # one valid order, used by "Show the answer"
      hints: [ "...", "..." ]
  - kind: example              # code tabs; pseudo inline, real languages from examples/
    pseudo: |
      ...
  - kind: probe                # interviewer question
    question: ...
    answer: ...                # model answer, revealed on demand
    points: [ ... ]            # what a strong answer covers, used for self-rating
  - kind: rule                 # rule of thumb, saved to the cheat sheet
    id: resize-at-three-quarters
    text: ...
pool:                          # extra quiz questions for review, diagnostics, daily quiz, Test yourself
  - id: lf-pool-1                # format: choice is the default (multiple choice)
    question: ...
    options: [ { id, text, why } ]
    answer: c
    concept: load-factor         # groups questions that test the same idea
    difficulty: 2                # 1 easy, 2 medium, 3 hard
    figure: { name: ... }        # optional
  - id: lf-pool-2
    format: truefalse
    question: "A resize keeps every item in the same bucket."   # a statement
    answer: false
    why: ...
    concept: resizing
    difficulty: 1
  - id: lf-pool-3
    format: match
    question: Match each strategy to what it does.
    pairs: [ { left: Chaining, right: Keeps a list in each bucket }, ... ]   # 3 to 6 pairs
    why: ...
    concept: chaining
    difficulty: 2
questions:                     # in-lesson common questions, also listed on the FAQ page
  - { q: ..., a: ... }
review: [check-1, build-1, probe-1]   # optional; defaults to every check, build, and probe
```

- Every step has a stable `id` (unique in the lesson). Progress refers to step, check, puzzle, and probe IDs, never to positions.
- Every step except `rule` needs both a `body` and a `figure`: words with a visual, always.
- **Question formats (the user's decision):** multiple choice (`choice`, the default), true or false (`truefalse`), and matching (`match`). Authors pick whichever fits the idea best. Checks, pool questions, and `again` variants can use any format.
- **No giveaways (the user's decision):** the right answer must not stand out by length. The build warns on a question whose right option is much longer than the others, and fails a lesson where the right option is the longest in more than a third of its multiple-choice questions. "All of the above" and "None of the above" aren't allowed. Options and matching sides are shuffled on screen, so the order in the file never gives the answer away. **(the thresholds are my call)**
- **The question pool** is the lesson's `check` steps plus its `pool` list. Every lesson needs at least 15 pool questions in total (so a 4-lesson unit can fill a 30-question Test yourself twice), covering every concept it teaches, with at least 3 at difficulty 3. **(my call)** Question IDs are unique across all content.
- `kind: workshop` embeds a tool inside a lesson: `{ tool: mock | stories | research, ref: <mock ID or story theme> }`. Finishing the tool finishes the step.
- Rule types for v1: `first`, `last`, `before`, `adjacent`, `indent` (block X sits inside block Y). Distractors must stay out of the answer. A puzzle needs at least one rule per non-distractor block.

### Mocks

`mocks/<mock>.yaml` holds the problem, the mode timings, and one entry per framework step, with that step's exercise type and answer data. See `mock-interviews/system-design-mock` and `mock-interviews/coding-mock`.

### Changing content after people have progress

- IDs never change and are never reused. Renaming a title is fine; changing an ID is treated as deleting and adding.
- **Added lessons, units, steps, or items:** built lessons stay built. A new lesson in a finished unit simply appears as not started.
- **Removed items** drop out of review. Events that refer to them are kept but ignored.
- **Resuming** a lesson whose steps changed goes to the first step not yet completed, by ID.
- The content build compares IDs with the previous release and fails if an ID disappears without being listed in `content/retired.yaml`.

### Build

A build step reads every content file, validates it against a Zod schema, checks cross-references (IDs exist, figures exist, example files exist, `answer` satisfies `rules`, distractors are excluded), and emits typed data the routes are generated from.

### Decisions made while planning

- **IDs (my call):** IDs are kebab-case (`^[a-z0-9]+(-[a-z0-9]+)*$`, at most 64 characters), and `all` is reserved for the course-wide diagnostic route. Course, unit, lesson, question, rule, mock, and FAQ IDs are unique across all content. A `check` step's ID is its question ID, so it is unique across all content too. Other step IDs only need to be unique in their lesson. Folder and file names equal the IDs.
- **Puzzle data (my call):** every rule has a `why`, the plain sentence shown when it breaks. A block is a distractor when it has `distractor: <why it doesn't belong>`. `adjacent` means b comes directly after a. `indent` is `{ type: indent, block, parent }`: the block comes after its parent, and every block from the parent up to it is indented deeper than the parent. A block's `indent` is fixed content; the learner only orders blocks. Blocks are listed in the order the bank shows them.
- **Figures (my call):** a figure reference is `{ name, caption, alt?, props? }`. The caption is required (the design-system `Figure` always shows one), and the text alternative is `alt`, else the caption. Captions are written in full ("Fig. 1 · ..."). A step places its main figure with a `[[figure]]` line in its body (or right under the title when there is none), and can add more under `figures:`, placed with `[[figure:<key>]]`.
- **Steps without a figure (the user confirmed):** `build` and `workshop` steps don't need a figure (the blocks or the tool is the visual), and a check's `again` variant may skip one. The approved mockup's Build and Again steps have none. This narrows "every step except rule needs a figure".
- **Body markdown (my call):** paragraphs, `##` and `###` headings, `**bold**`, `*italic*`, inline code, `-` and `1.` lists, `https` links, `:::card [title]` and `:::analogy` containers (one level, closed by `:::`), and figure lines. No raw HTML, images, or `#` headings. Short fields (questions, options, `why`, hints, notes, rule text) take inline markup only.
- **Lesson extras (my call):** a lesson lists its `concepts` (`{ id, title }`), and each concept needs at least one question. The titles feed the Test yourself breakdown. Every check has two hints and an `again` variant, and the variant isn't part of the pool. A lesson has at most one `example` step. A `rule` step can set `spot: true` for "how to spot it" rules.
- **Example files (my call, shared with code-examples):** an example step needs `examples/python/solution.py` and `test_solution.py`, `examples/javascript/solution.js` and `solution.test.js`, and `examples/go/solution.go` and `solution_test.go`. The build copies each solution (only its `region show` block, if it has one) into the lesson data, so the code tabs work offline.
- **Build output (my call):** `scripts/content/build.ts` runs on Node 26's built-in type stripping, so it needs no extra tool. It writes TypeScript modules to the gitignored `src/content/generated/`: a small catalog, one module per lesson, one question pool per course, one module per mock, the FAQ index, and `loaders.ts`. `loaders.ts` registers each lesson's `figures.tsx` with a literal `import()`, so Next bundles each lesson's figures as their own chunk and Serwist precaches it. npm pre-hooks regenerate the folder before `dev`, `build`, `lint`, `typecheck`, and `test`.
- **Released IDs (my call):** `content/released-ids.txt` is a sorted, append-only list of every ID that has shipped (`question:lf-pool-1`, `step:collisions-and-load-factor#hook`, and so on). `npm run content:lock` adds new IDs. `npm run content:check` fails when a listed ID is gone and isn't in `content/retired.yaml`, when a retired ID is used again, when a new ID isn't listed yet, or when a line was deleted compared with `origin/main`.
- **Quotes and tabs (my call):** curly quotes and tab characters are errors anywhere in content YAML.
- **FAQ and mocks (my call):** `faq.yaml` is optional until the FAQ feature adds it. The mock schema has the envelope and four exercise types (`choice`, `pick`, `numeric`, `order`). The mock and design board plans add their own types to it.
- **Port fix (my call):** the mockup's puzzle rules accept appending after the resize, which loses the new entry (the bucket picked earlier belongs to the old table). The port adds the rule "append before resize".

## Acceptance

- A bad lesson fails `npm run verify` with the file, line, and a plain message.
- The `answer` of every puzzle passes its own rules, and every puzzle also rejects at least one wrong order (both auto-checked).
- The Hash Maps lesson from `06-lesson.html` is ported as the first real lesson and renders the same.

## Left to the builder

YAML parser, the markdown subset renderer, and how figure components are registered.

## Implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** content lives in YAML and `figures.tsx` files, every content mistake fails `npm run verify` with its file, line, and a plain message, and the app gets typed, code-split content data and one shared puzzle rule checker, with "Collisions and load factor" as the first real lesson.

**Architecture:** a Node script (`scripts/content/build.ts`, run with Node 26's type stripping) reads `content/` with `yaml`, validates it with Zod schemas the app also imports, runs the cross-checks, and writes TypeScript modules to the gitignored `src/content/generated/`. The app reads them through `src/content/index.ts`. Figure components are checked in a Vitest pass that imports each lesson's `figures.tsx`, because Node can't load TSX.

**Tech stack:** Zod 4.6.7, yaml 2.9.1, TypeScript 7.0.2, Vitest 5.1.2, Next.js 16.5.1, React 19.3.1, Node 26.

**Spec:** this document, plus `docs/overview.md`, `CLAUDE.md`, `docs/foundation/app-shell/app-shell.md` (repo layout, scripts, test setup), and `docs/content/code-examples/code-examples.md`.

### Global constraints

- Everything in app-shell's Global constraints applies: public registries only (`registry.npmjs.org`), Node 26, npm, exact pins, committed `package-lock.json`.
- Pin `zod` 4.6.7 as a dependency (figure props schemas ship to the client) and `yaml` 2.9.1 as a devDependency. TypeScript 7.0.2, Vitest 5.1.2, Next.js 16.5.1, and React 19.3.1 stay pinned as app-shell sets them.
- `src/content/generated/` and everything else the build writes is never committed.
- Code the Node script loads (`scripts/content/`, `src/content/schema/`, `src/content/build/`, `src/content/markdown.ts`, `src/content/puzzle-rules.ts`, `src/content/types.ts`) uses relative imports with the `.ts` extension, `import type` for types, and erasable syntax only (no enums, namespaces, or parameter properties). `tsconfig.json` sets `allowImportingTsExtensions`, `verbatimModuleSyntax`, and `erasableSyntaxOnly`.
- Node-only code (`node:fs`, `node:path`, `node:child_process`) stays in `src/content/build/` and `scripts/content/`. App code never imports it.
- Every issue prints as `<file>:<line>:<column> <error|warning>: <message>`, with the file relative to the repo root. Errors fail the build. Warnings never do.
- Lesson text, pool questions, and figures are original and pass the fact-check step from `course-outline` before merge.
- Node-only tests start with `// @vitest-environment node` (app-shell's default is happy-dom).
- If `next build` or TypeScript 7 rejects `.ts` extension imports, pin the newest `tsx` release as a devDependency, run the script with it, drop the extensions, and note it here.
  - **Applied (Task 1):** TypeScript stays at 6.0.3, as app-shell pins it (`eslint-config-next` and `typescript-eslint` need `<6.1.0`). `allowImportingTsExtensions`, `verbatimModuleSyntax`, and `erasableSyntaxOnly` all work on 6.
- **Applied (Task 6):** the CI "Fetch main" step came with app-shell Task 2's workflow, so this task didn't edit `ci.yml`. Locally, `--strict` falls back to `main`. If neither `origin/main` nor `main` resolves, `--strict` fails with a clear error instead of skipping the history check. With `--strict`, content with no `content/released-ids.txt` is an error (run `npm run content:lock`). Without it, a missing ledger is silent.
- **Applied (Task 7):** design-system `FIG_TEXT` isn't on `main` yet, so `figure-check.ts` keeps a local `FIG_TEXT_SM = 12.5` until design-system Task 10 lands. `FigureView` parses props with the figure's schema (so defaults match the check) and renders nothing if they don't parse.
- **Applied (Task 8):** ESLint also blocks relative `./build` imports and inline `import { type X }` from build paths under `app/` and `src/`. Top-level `import type` stays allowed, and so do tests and `*.check.tsx`. `emitContent` refuses an out folder that is, holds, or sits inside the content root, compared by real path.
- **Applied (review hardening):** the markdown subset now rejects tables, block quotes, rules, `~~strike~~`, underscore emphasis, reference links, task lists, indented code, closing `##`, and mistyped figure lines. Inline markup nested more than 32 levels deep is an error. Identifiers and symbols such as `__init__` or `O(n*m)` go in code spans. Error columns count UTF-16 code units. Pool entries built from check steps don't carry the step's `body` or `figure`.

### Review focus

1. **The same question or rule ID in two lessons:** expected that the build fails and names both places (Task 5 test).
2. **A puzzle whose rules accept a wrong order or a distractor** (a rule that names a distractor, a distractor in `answer`, rules so loose the reversed answer passes, the mockup's append-after-resize gap): expected that the build fails and names the puzzle and the reason (Task 3 and Task 9 tests).
3. **A figure name that doesn't exist, or props that don't fit** (`coatz`, figure refs but no `figures.tsx`, `buckets: "8"`): expected that `content:check` fails at the step's line and lists the names that do exist (Task 5 and Task 7 tests).
4. **YAML with a tab, a curly quote (`answer: “b”`), or a duplicate key:** expected an error at the exact line and column in plain words, not a Zod dump or a silently wrong answer (Task 4 test).
5. **A shipped ID that disappears without a line in `content/retired.yaml`,** a retired ID used again, or a line deleted from the ledger: expected that `content:check` fails and names the ID (Task 6 test).
6. **Answers that give themselves away** (the right option always the longest, "All of the above", true or false answers all `true`): expected the giveaway errors and warnings from cross-check 14 (Task 5 test).

### File structure

```
package.json, tsconfig.json, .gitignore, eslint.config.mjs, .github/workflows/ci.yml   (modified)
vitest.content.config.ts             runs the *.check.tsx files for content:check
scripts/content/build.ts             CLI: load, report, emit; --strict, --lock, --root, --out
src/content/schema/common.ts         Id, Inline, Md, FigureRef, Option, Source, Concept, CommonQuestion, Hints
src/content/schema/lesson.ts         step kinds, Puzzle, PuzzleRule, Question, PoolQuestion, Lesson
src/content/schema/structure.ts      Path, Course, Unit
src/content/schema/mock.ts           Mock, MockStep, MockExercise
src/content/schema/meta.ts           Faq, Retired, ledger key format
src/content/schema/index.ts          re-exports every schema and type
src/content/types.ts                 built types (BuiltLesson, Catalog, LessonQuestion, ContentApi, ...)
src/content/markdown.ts              body markdown subset parser
src/content/puzzle-rules.ts          checkOrder and validatePuzzle (shared with the puzzle feature)
src/content/build/issues.ts          ContentIssue, formatIssue
src/content/build/yaml.ts            YAML with line numbers, tab and quote scan, Zod issues to lines
src/content/build/load.ts            loadContent: walk the tree, parse, cross-check
src/content/build/cross-checks.ts    one function per cross-check
src/content/build/examples.ts        example files check, extractShown
src/content/build/ids.ts             ID ledger and retired.yaml rules
src/content/build/emit.ts            writes src/content/generated/
src/content/build/fixture-tree.ts    test helper: a minimal valid content tree on disk
src/content/figures.ts               defineFigures and figure types (client-safe)
src/content/figure-check.ts          checkFigureRefs (Vitest only)
src/content/figure-view.tsx          <FigureView>
src/content/api.ts                   createContentApi
src/content/index.ts                 the app's content API over the generated modules
src/content/use-lesson-figures.ts    useLessonFigures
src/content/catalog.ts               (modified) app-shell's route params, real bodies
src/content/figure-refs.check.tsx    the content:check pass over every figure ref
content/path.yaml, content/retired.yaml, content/released-ids.txt
content/courses/data-structures/course.yaml
content/courses/data-structures/hash-maps/unit.yaml
content/courses/data-structures/hash-maps/collisions-and-load-factor/lesson.yaml, figures.tsx
content/README.md, content/templates/lesson.yaml
tests/e2e/route-list.ts              route URLs from the catalog, shared by the routes and offline specs
```

### Task 1: Schemas and types

**Files:** create `src/content/schema/*.ts` and `src/content/schema/schema.test.ts`. Modify `package.json` and `tsconfig.json`.

**Interfaces:**
- Produces a Zod schema `<Name>Schema` and `export type <Name> = z.infer<typeof <Name>Schema>` for each shape below. Every object is strict (unknown keys fail). `?` is optional, `= x` is a default.

```ts
// common.ts
Id = string                        // kebab-case, max 64, not 'all'
Inline = string                    // non-empty, inline markdown (Task 2)
Md = string                        // non-empty, body markdown (Task 2)
FigureRef = { name: string; caption: Inline; alt?: string; props?: Record<string, unknown> }
Option = { id: string /* one lowercase letter */; text: Inline; why: Inline }
Source = { title: string; url: string /* https */ }
Concept = { id: Id; title: string }
CommonQuestion = { q: Inline; a: Md }
Hints = [Inline, Inline]
// lesson.ts
PuzzleBlock = { id: string /* [a-z0-9]+ */; text: string; indent: number = 0 /* 0..6 */; distractor?: Inline }
PuzzleRule =
  | { type: 'first' | 'last'; block: string; why: Inline }
  | { type: 'before' | 'adjacent'; a: string; b: string; why: Inline }
  | { type: 'indent'; block: string; parent: string; why: Inline }
Puzzle = { prompt: Inline; blocks: PuzzleBlock[] /* min 2 */; rules: PuzzleRule[] /* min 1 */; answer: string[]; hints: Hints }
QuestionBase = { question: Inline; body?: Md; figure?: FigureRef }
Question =                         // discriminated on `format`, which defaults to 'choice'
  | QuestionBase & { format: 'choice'; options: Option[] /* 3..6 */; answer: string }
  | QuestionBase & { format: 'truefalse'; answer: boolean; why: Inline }                       // `question` is a statement
  | QuestionBase & { format: 'match'; pairs: { left: Inline; right: Inline }[] /* 3..6 */; why: Inline }
QuestionFormat = Question['format']
PoolQuestion = Question & { id: Id; concept: Id; difficulty: 1 | 2 | 3 }
HookStep     = { id: Id; kind: 'hook'; title: string; body: Md; figure: FigureRef; figures?: Record<string, FigureRef> }
ExplainStep  = HookStep with kind 'explain'
SeeStep      = { id: Id; kind: 'see'; title: string; body: Md; figure: FigureRef; frames: { note: Inline; props: Record<string, unknown> }[] /* min 1 */ }
CheckStep    = Question & { id: Id; kind: 'check'; body: Md; figure: FigureRef; again: Question; hints: Hints; concept: Id; difficulty: 1 | 2 | 3 }
BuildStep    = { id: Id; kind: 'build'; body: Md; figure?: FigureRef; puzzle: Puzzle }
ExampleStep  = { id: Id; kind: 'example'; title: string; body: Md; figure: FigureRef; figures?: Record<string, FigureRef>; pseudo: string }
ProbeStep    = { id: Id; kind: 'probe'; question: Inline; body: Md; figure: FigureRef; answer: Md; answerFigure?: FigureRef; points: Inline[] /* min 1 */ }
RuleStep     = { id: Id; kind: 'rule'; text: Inline; body?: Md; figure?: FigureRef; figures?: Record<string, FigureRef>; spot: boolean = false }
WorkshopStep = { id: Id; kind: 'workshop'; title: string; body: Md; figure?: FigureRef; tool: 'mock' | 'stories' | 'research'; ref?: string }
Step = discriminated union on 'kind';  StepKind = Step['kind']
Lesson = { id: Id; title: string; summary?: string; sources: Source[] /* min 1 */; concepts: Concept[] /* min 1 */;
           steps: Step[] /* min 1 */; pool: PoolQuestion[] = []; questions: CommonQuestion[] = []; review?: Id[] }
// structure.ts
Path = { id: Id; title: string; courses: Id[] /* min 1 */ }
Course = { id: Id; title: string; summary: string; district: 'city' = 'city'; units: Id[] /* min 1 */ }
Unit = { id: Id; title: string; summary?: string; lessons: Id[] /* min 1 */; diagnostic: { questions: number; pass: number } = { questions: 10, pass: 9 } }
// mock.ts
MockExercise =
  | { type: 'choice'; prompt: Inline; options: Option[]; answer: string }
  | { type: 'pick'; prompt: Inline; options: (Option & { correct: boolean })[]; min: number; max: number }
  | { type: 'numeric'; prompt: Inline; worthIt: { answer: boolean; why: Inline }; answer: number; tolerance: number /* relative, 0..1 */; unit: string }
  | { type: 'order'; puzzle: Puzzle }
MockStep = { id: Id; title: string; body: Md; minutes: number; hints: Hints; exercise: MockExercise }
Mock = { id: Id; title: string; kind: 'system-design' | 'coding' | 'incident'; problem: Md; minutes: number = 45; steps: MockStep[] /* min 1 */;
         reference?: Md; practiceLink?: Source; sources: Source[] /* min 1 */ }
// meta.ts
FaqEntry = { id: Id; q: Inline; a: Md };  Faq = FaqEntry[]
LEDGER_KINDS = ['course', 'unit', 'lesson', 'step', 'question', 'rule', 'mock', 'mock-step', 'faq'] as const
LedgerKey = string                 // `${kind}:${id}`, or `${kind}:${parentId}#${id}` for step and mock-step
Retired = { retired: { id: LedgerKey; reason: string }[] = [] }
```

- Produces constants `STEP_KINDS` and `STORY_THEMES = ['conflict', 'failure', 'leading-without-authority', 'ambiguity', 'impact', 'learning-fast', 'why-software-engineering'] as const`.
- Refinements inside the schemas (issue paths point at the field): for `choice`, `answer` is one of the option IDs, and option IDs are unique (questions, checks, `again`, and the mock `choice` exercise); for `match`, every `left` and every `right` is unique within the question; a workshop `ref` is required for `mock`, must be a `STORY_THEMES` value for `stories`, and is absent for `research`; `pick` has `1 <= min <= max <= options.length`; `diagnostic.pass <= diagnostic.questions`. Checks that span files are Task 5's.

- [x] **Step 1: Write the failing tests** in `src/content/schema/schema.test.ts`:
  - A minimal lesson (one hook, one check, one rule) parses, and `pool`, `questions`, and `spot` get their defaults.
  - A build step and a workshop step with no `figure` parse. A hook with no `figure` fails at `['steps', 0, 'figure']`. A figure with no `caption` fails.
  - `kind: explian` fails at `['steps', 1, 'kind']`. A step with `figur:` fails with an `unrecognized_keys` issue.
  - A check with options a to d and `answer: e` fails at `['steps', 2, 'answer']`. Three `hints` fail. `difficulty: 4` fails.
  - `id: Bad_ID` and `id: all` fail.
  - A pool question with no `format` parses as `choice`. `format: truefalse` with `answer: 'yes'` fails. A `match` with 2 pairs fails, and so does one with the same `right` text twice. A `choice` with 2 options fails.
  - `{ tool: mock }` with no `ref` fails, `{ tool: stories, ref: courage }` fails, and `{ tool: research }` passes.
  - A unit with `diagnostic: { questions: 10, pass: 11 }` fails. A unit with no `diagnostic` gets `{ questions: 10, pass: 9 }`.
  - A `pick` exercise with `min: 4, max: 3` fails. A retired entry `{ id: 'widget:x' }` fails.
- [x] **Step 2:** `npx vitest run src/content/schema`. Expected: FAIL, the module isn't found.
- [x] **Step 3:** `npm install --save-exact zod@4.6.7` and `npm install --save-exact --save-dev yaml@2.9.1`. Set the three `tsconfig.json` flags. Implement the schemas with `z.strictObject`, `z.discriminatedUnion('kind', ...)`, and `.check()` refinements.
- [x] **Step 4:** `npx vitest run src/content/schema && npm run typecheck`. Expected: PASS.
- [x] **Step 5:** commit: `feat(content): Zod schemas and types for every content file`.

### Task 2: Body markdown subset

**Files:** create `src/content/markdown.ts` and `src/content/markdown.test.ts`.

**Interfaces:**
- Produces (pure, no dependencies; the lesson player, FAQ, and cheat sheet render the AST):

```ts
type MdInline = { t: 'text' | 'code'; v: string } | { t: 'strong' | 'em'; c: MdInline[] } | { t: 'link'; href: string; c: MdInline[] };
type MdBlock =
  | { t: 'p'; c: MdInline[] } | { t: 'h'; level: 2 | 3; c: MdInline[] }
  | { t: 'list'; ordered: boolean; items: MdInline[][] }
  | { t: 'card'; tone: 'card' | 'analogy'; title: string | null; blocks: MdBlock[] }
  | { t: 'figure'; key: string | null };                 // [[figure]] has key null
type MdError = { line: number; column: number; message: string };  // 1-based, inside the source string
parseMarkdown(src: string): { blocks: MdBlock[]; errors: MdError[] }
parseInline(src: string): { inline: MdInline[]; errors: MdError[] }
```

- [x] **Step 1: Write the failing tests:**
  - ``'A **bold** and `code` line'`` gives one `p` with text, strong, text, and code.
  - `':::card Chaining\nEach bucket holds a list.\n[[figure:chain]]\n:::'` gives a card titled `Chaining` holding a `p` and `{ t: 'figure', key: 'chain' }`. Two cards in a row give two card blocks. `:::analogy` gives tone `analogy` and title null.
  - These give one error each, with exactly this message: `<b>hi</b>` (line 1, column 1): `Raw HTML isn't allowed. Use **bold** or *italic*.`; `# Title`: `Use ## or ### for headings. The step title is the top heading.`; `![x](https://a.png)`: `Images aren't allowed. Use a figure.`; `[x](http://a.com)`: `Links must start with https://.`; an unclosed `:::card` (at its own line): `This card isn't closed. End it with a ::: line.`; a card inside a card: `Cards can't be nested.`; `parseInline('- item')`: `Only inline markup is allowed here.`; `**open`: `This ** isn't closed.`
- [x] **Step 2:** `npx vitest run src/content/markdown.test.ts`. Expected: FAIL.
- [x] **Step 3:** implement a line-based block parser and a small inline tokenizer. No markdown library.
- [x] **Step 4:** run it. Expected: PASS.
- [x] **Step 5:** commit: `feat(content): body markdown subset parser`.

### Task 3: Puzzle rule checker

**Files:** create `src/content/puzzle-rules.ts` and `src/content/puzzle-rules.test.ts`.

**Interfaces:**
- Consumes `Puzzle`, `PuzzleBlock`, `PuzzleRule` (Task 1, types only).
- Produces (client-safe, no runtime imports; the puzzle feature imports this module as is):

```ts
type PuzzleShape = { blocks: readonly PuzzleBlock[]; rules: readonly PuzzleRule[] };
type OrderResult =
  | { ok: true }
  | { ok: false; reason: 'distractor'; highlight: string; message: string }
  | { ok: false; reason: 'missing'; highlight: null; missing: string; message: string }
  | { ok: false; reason: 'rule'; ruleIndex: number; rule: PuzzleRule; highlight: string; message: string };
checkOrder(puzzle: PuzzleShape, placed: readonly string[]): OrderResult
validatePuzzle(puzzle: Puzzle): string[]          // plain messages, [] when valid
```

- `checkOrder` checks in this order, and the first failure decides:
  1. The first placed distractor (in placed order): highlight it, and the message is its `distractor` text.
  2. The first non-distractor block (in `blocks` order) that isn't placed: highlight null, message `Something's missing: "<text>".`
  3. The rules in file order. The first broken rule decides: highlight `block` for `first`, `last`, and `indent`, and `b` for `before` and `adjacent`. The message is the rule's `why`.
- `checkOrder` throws an `Error` for an unknown or repeated ID in `placed` (a caller bug, not a learner mistake).
- `validatePuzzle` messages (rules numbered from 1): `Block ID "a" is used twice.`, `Rule 3 names unknown block "q".`, `Rule 3 names distractor "x". Rules can only name blocks that belong in the answer.`, `Rule 4: "d" must be indented deeper than "c".`, `Block "e" isn't named by any rule.`, `The answer includes distractor "x".`, `The answer must use every other block exactly once (missing "g").`, `The answer breaks rule 2: <why>`, and `The rules accept the answer in reverse, so they don't pin the order.`

- [x] **Step 1: Write the failing tests.** The fixture is the mockup's `put(key, value)` puzzle with the port's seven rules: before a b, before b c, adjacent c d, before d e, before d g, before g f, before e f.
  - `[a,b,c,d,e,g,f]` passes, and so does `[a,b,c,d,g,e,f]` (a valid order other than the answer).
  - `[a,b,c,d,g,f,e]` fails on rule 7 (`before e f`) and highlights `f`.
  - `[a,x,b,c,d,e,g,f]` fails as `distractor`, highlights `x`, and shows x's text. It still does when a rule is also broken.
  - Leaving out `g` fails as `missing`, highlight null, message `Something's missing: "set count = count + 1".`
  - `[b,a,c,d,e,g,f]` fails on rule 1 and highlights `b`. `[a,b,c,g,d,e,f]` breaks rules 3 and 5, and rule 3 decides (highlight `d`).
  - `first`, `last`, and `indent` each have a small fixture. For indent with blocks p (0), q (1), r (0) and `indent q in p`: `[p,q,r]` passes, and `[p,r,q]` fails and highlights `q`.
  - An unknown ID in `placed` throws.
  - `validatePuzzle` returns each message above from a fixture made to trigger it, and `[]` for the port fixture.
- [x] **Step 2:** `npx vitest run src/content/puzzle-rules.test.ts`. Expected: FAIL.
- [x] **Step 3:** implement both functions. The reverse check runs `checkOrder` on the reversed answer.
- [x] **Step 4:** run it. Expected: PASS.
- [x] **Step 5:** commit: `feat(content): shared puzzle rule checker`.

### Task 4: YAML with line numbers

**Files:** create `src/content/build/issues.ts`, `src/content/build/yaml.ts`, and `src/content/build/yaml.test.ts`.

**Interfaces:**

```ts
// issues.ts
type ContentIssue = { severity: 'error' | 'warning'; file: string; line: number; column: number; message: string };
formatIssue(issue: ContentIssue): string      // `${file}:${line}:${column} ${severity}: ${message}`
// yaml.ts
type YamlPath = readonly (string | number)[];
type YamlDoc = { file: string; data: unknown; issues: ContentIssue[];
                 locate(path: YamlPath): { line: number; column: number; contentLine: number } };
readYaml(file: string, text: string): YamlDoc
parseWith<T>(schema: z.ZodType<T>, doc: YamlDoc): { value: T | null; issues: ContentIssue[] }
zodMessage(issue: z.core.$ZodIssue): string
```

- `readYaml` scans the raw text first: one error per line that holds a tab (`Tab character. Indent with spaces.`) or a curly quote ‘ ’ “ ” (`Curly quote. Use a straight quote (" or ').`), at the first such column. Then it parses with `parseDocument` (`uniqueKeys: true`) and a `LineCounter`, and turns YAML errors into issues: `YAML syntax: <yaml message>`, or `Duplicate key "<key>".`
- `locate` returns the node at `path`, or its nearest existing parent when the key is missing. `contentLine` is the first line of a scalar's text (the line after `|` for block scalars), so Task 5 can place markdown errors.
- `zodMessage` wording: ``Missing `body`.``, ``Unknown field `figur`.``, ``Unknown step kind `explian`. Use one of: hook, explain, see, check, build, example, probe, rule, workshop.``, ``` `hints` needs exactly 2 items.```, ``` `steps` needs at least 1 item.```, and otherwise ``` `<field>`: <Zod's message>```.

- [x] **Step 1: Write the failing tests:**
  - A tab at line 3, column 1 gives `{ severity: 'error', line: 3, column: 1, message: 'Tab character. Indent with spaces.' }`.
  - `answer: “b”` on line 7 gives the curly quote error at column 9.
  - A second `title:` key gives `Duplicate key "title".` at the second key's line. An unclosed `[` gives one `YAML syntax:` error with a line.
  - `parseWith(LessonSchema, ...)`: a step with no `body` gives ``Missing `body`.`` at the line of that step's `- kind: hook`. `figur:` gives ``Unknown field `figur`.`` at its own line. `kind: explian` gives the unknown kind message at its line.
  - `formatIssue` gives ``content/courses/c1/u1/l1/lesson.yaml:12:5 error: Missing `body`.``
- [x] **Step 2:** `npx vitest run src/content/build/yaml.test.ts`. Expected: FAIL.
- [x] **Step 3:** implement.
- [x] **Step 4:** run it. Expected: PASS.
- [x] **Step 5:** commit: `feat(content): YAML reader with exact lines and plain messages`.

### Task 5: Loader and cross-checks

**Files:** create `src/content/types.ts`, `src/content/build/load.ts`, `src/content/build/cross-checks.ts`, `src/content/build/examples.ts`, `src/content/build/fixture-tree.ts`, and `src/content/build/load.test.ts`.

**Interfaces:**
- Consumes Tasks 1 to 4.
- Produces in `src/content/types.ts`:

```ts
type LessonQuestion = PoolQuestion & { lessonId: Id; from: 'check' | 'pool' };
type ExampleCode = { python: string; javascript: string; go: string };
type BuiltLesson = Lesson & { courseId: Id; unitId: Id; questionPool: LessonQuestion[]; reviewItems: Id[]; exampleCode: ExampleCode | null };
type BuiltUnit = Unit & { courseId: Id };
type FigureRefSite = { lessonId: Id; name: string; props: Record<string, unknown>; file: string; line: number; column: number };
type ContentBundle = { path: Path; courses: Course[]; units: BuiltUnit[]; lessons: BuiltLesson[]; mocks: Mock[]; faq: Faq;
                       figureRefs: FigureRefSite[]; lessonsWithFigures: Id[] };
```

- Produces `loadContent(root: string, opts?: { strict?: boolean; previousLedger?: string | null }): { bundle: ContentBundle | null; issues: ContentIssue[] }`. `root` is the `content/` folder, and issue files are relative to its parent. `bundle` is null when any error exists. Task 6 fills in the `opts`.
- `questionPool` is the check steps (`from: 'check'`, `id` = step ID) and then `pool` (`from: 'pool'`), in file order. `reviewItems` is `review`, or else every check, build, and probe step ID in order.
- Produces `extractShown(source: string): string` in `examples.ts`: the lines strictly between a line containing `region show` and the next line containing `endregion`, or the whole file when there's no region.
- Produces `makeContentTree(edit?: (files: Record<string, unknown>) => void): string` in `fixture-tree.ts`. It writes a minimal valid tree to a temp folder and returns the `content/` path: a path, course `c1`, unit `u1`, lesson `l1` with 15 questions (3 at difficulty 3), an example step with all six example files, and a stub `figures.tsx`. Object values are written as YAML, string values as is.
- Cross-checks, all errors unless marked:
  1. Folder and file names equal the IDs inside them.
  2. Lists match folders: path courses exist; a course's `units` and a unit's `lessons` match their subfolders exactly (`Lesson folder "l2" isn't listed in unit.yaml.`).
  3. Unique across all content: course, unit, lesson, question (check step and pool IDs), rule, mock, and FAQ IDs. Reported at the second place: `Question ID "lf-pool-3" is also used at content/courses/c1/u1/l1/lesson.yaml:88.`
  4. Unique in a lesson: step and concept IDs. Unique in a mock: step IDs.
  5. `review` names check, build, or probe steps of this lesson.
  6. Pool: `This lesson has 14 questions (checks plus pool). It needs at least 15.`, `Only 2 questions are difficulty 3. A lesson needs at least 3.`, `Concept "resizing" has no questions.`, `Concept "hashing" isn't in this lesson's concepts.`
  7. Every `validatePuzzle` message for build steps and mock `order` exercises, at the `puzzle` key.
  8. Markdown: every `Md` field goes through `parseMarkdown` and every `Inline` field through `parseInline`, with errors placed at `contentLine + line - 1`. Every `[[figure:key]]` has a `figures` entry, each entry is placed exactly once, and `[[figure]]` appears at most once.
  9. Figures: a lesson with any figure ref needs a `figures.tsx` (`This lesson uses figures but has no figures.tsx.`). Each ref becomes a `FigureRefSite` (a see step gives one per frame, with frame props over figure props) for Task 7.
  10. Examples: at most one example step. With one, all six files exist (the message lists the missing paths), and each solution has at most one `region show` block.
  11. A workshop `ref` with `tool: mock` names an existing mock.
  12. A unit's `diagnostic.questions` is at least its lesson count.
  13. Warnings: each unit, course, and the path with fewer than 60 questions, at line 1 of its YAML file: `Test yourself: unit "hash-maps" has 17 questions. A 30-question challenge with no repeats needs 60.` (then `course "..."` and `path "..."`).
  14. Giveaways (Review focus 6): a `choice` option whose text is "All of the above" or "None of the above" (any case) is an error. Per question, a warning when the right option is more than 25% longer (in characters) than every other option: `Question "lf-pool-4": the right answer is much longer than the others, which gives it away.` Per lesson, an error when the right option is the longest in more than a third of its `choice` questions (ties don't count): `The right answer is the longest option in 3 of 6 multiple-choice questions. Keep it to a third or fewer, so length doesn't give the answer away.` A warning when every question in the pool is `choice`: `Every question here is multiple choice. Use true or false or matching where they fit better.` A warning when a lesson has 4 or more `truefalse` questions and fewer than 30% or more than 70% are true.

- [x] **Step 1: Write the failing tests** in `load.test.ts` (node environment), each built with `makeContentTree`:
  - The valid tree gives no issues, one lesson, 15 questions with the check first and `from: 'check'`, the default `reviewItems`, and `exampleCode.python` equal to the fixture's region text.
  - One fixture per numbered check above, asserting the exact message, file, and line. For check 14: a lesson where the right option is longest in 3 of 6 choice questions fails, 2 of 6 passes, and a tie for longest doesn't count. The duplicate ID case puts the same pool ID in lessons `l1` and `l2` and expects both files in the message. The markdown case puts a raw `<b>` on the third line of a block-scalar body that starts at YAML line 20 and expects line 22.
  - A tab in `lesson.yaml` comes through as an error with that file's path.
  - The warning fixture still returns a bundle, and the issue has `severity: 'warning'`.
- [x] **Step 2:** `npx vitest run src/content/build/load.test.ts`. Expected: FAIL.
- [x] **Step 3:** implement `loadContent` (read with `node:fs`, skip dot files) and one exported function per cross-check in `cross-checks.ts`.
- [x] **Step 4:** run it. Expected: PASS.
- [x] **Step 5:** commit: `feat(content): load the content tree and run every cross-check`.

### Task 6: Released IDs and retired.yaml

**Files:** create `src/content/build/ids.ts` and `src/content/build/ids.test.ts`. Modify `src/content/build/load.ts` and `.github/workflows/ci.yml`.

**Interfaces:**
- Consumes `ContentBundle` (Task 5) and `Retired`, `LedgerKey` (Task 1).
- Produces:

```ts
collectIds(bundle: ContentBundle): LedgerKey[]         // sorted, unique
parseLedger(text: string): LedgerKey[]
mergeLedger(released: readonly LedgerKey[], current: readonly LedgerKey[]): string   // sorted union, one per line, never drops a line
diffIds(input: { current: readonly LedgerKey[]; released: readonly LedgerKey[]; retired: Retired }):
  { gone: LedgerKey[]; reused: LedgerKey[]; unreleased: LedgerKey[] }
ledgerRemovals(previous: string, next: string): LedgerKey[]
```

- Keys: `course:`, `unit:`, `lesson:`, `step:<lessonId>#<stepId>`, `question:` (check steps and pool), `rule:`, `mock:`, `mock-step:<mockId>#<stepId>`, and `faq:`.
- `loadContent` reads `<root>/released-ids.txt` (missing means nothing has shipped) and `<root>/retired.yaml` (missing means empty), and reports:
  - gone, at its ledger line: `"question:lf-pool-9" shipped and is gone. Restore it, or list it in content/retired.yaml.`
  - reused, at its `retired.yaml` line: `"question:lf-pool-9" is retired. IDs are never reused, so pick a new one.`
  - unreleased, at ledger line 1, an error with `strict` and a warning without: `3 new IDs aren't in content/released-ids.txt yet. Run npm run content:lock.`
  - with `previousLedger` given, each removal: `"lesson:old" was deleted from content/released-ids.txt. Lines are never removed. Retire the ID instead.`
- CI: before `npm run verify`, add `git fetch --no-tags --depth=1 origin main` so `origin/main` exists for the CLI's history check (Task 8).

- [x] **Step 1: Write the failing tests:**
  - `collectIds` on the fixture tree gives exactly the expected sorted list (one entry per kind present).
  - Gone, reused, and unreleased each produce their message, file, and line through `loadContent`. Unreleased is a warning without `strict` and an error with it. A retired ID that never shipped is fine.
  - `mergeLedger` keeps a line that is no longer in content, and its output is sorted.
  - `ledgerRemovals('a\nb\n', 'a\n')` is `['b']`.
- [x] **Step 2:** `npx vitest run src/content/build/ids.test.ts`. Expected: FAIL.
- [x] **Step 3:** implement, and wire it into `loadContent`.
- [x] **Step 4:** run it. Expected: PASS.
- [x] **Step 5:** commit: `feat(content): released ID ledger and retired.yaml checks`.

### Task 7: Figure registry and checks

**Files:** create `src/content/figures.ts`, `src/content/figure-check.ts`, `src/content/figure-view.tsx`, `src/content/figure-check.test.tsx`, and `src/content/figure-view.test.tsx`.

**Interfaces:**
- Consumes `FigureRef` (Task 1), `parseInline` (Task 2), `ContentIssue` (Task 4), and `FigureRefSite` (Task 5).
- Produces:

```ts
// figures.ts (client-safe)
type FigureComponentProps<P> = P & { alt: string; caption: string; number?: number };  // alt = ref.alt ?? caption; the component renders the design-system <Figure alt caption number> itself
type FigureDef<P = any> = { props: z.ZodType<P>; Component: ComponentType<FigureComponentProps<P>> };
type LessonFigures = Record<string, FigureDef>;
defineFigures<T extends LessonFigures>(figures: T): T     // identity, for types
// figure-check.ts (Vitest only: it uses react-dom/server)
checkFigureRefs(refs: readonly FigureRefSite[], load: (lessonId: Id) => Promise<LessonFigures>): Promise<ContentIssue[]>
// figure-view.tsx ('use client')
FigureView(props: { figures: LessonFigures; figure: FigureRef; frameProps?: Record<string, unknown> }): ReactElement | null
```

- A lesson's `figures.tsx` does `export default defineFigures({ coats: { props: z.object({}), Component: Coats }, ... })`.
- `checkFigureRefs` loads each lesson's figures once, then for each ref reports at the ref's place:
  - `Figure "coatz" isn't in figures.tsx. Defined: coats, keys.`
  - `Figure "tableCheck" props: buckets: <Zod message>`
  - `Figure "keys" draws text at 11 units. Figure text must be at least 12.5 (FIG_TEXT.sm), so it renders at 11px or more on a phone.` It renders the component with `renderToStaticMarkup` and reads every `font-size` attribute and inline `font-size` style. Text sized only by CSS classes isn't checked.
  - `Couldn't load figures.tsx: <error message>`
- `FigureView` renders only the component, with `{ ...figure.props, ...frameProps, alt, caption, number }`. It adds no `<figure>` or `<figcaption>` of its own, because the design-system `Figure` inside the component already renders both. Voxel figures (such as `bucketScene`) render `VoxelScene` inside a `<figure>` with the same caption style. An unknown name renders nothing.

- [x] **Step 1: Write the failing tests** with fake loaders: each of the four messages above, at the ref's file and line, and `[]` for a valid ref. `FigureView`: passes `caption`, passes `alt` = ref alt else caption, lets `frameProps` override figure props, renders exactly one `<figcaption>` (from the component), and renders nothing for an unknown name.
- [x] **Step 2:** `npx vitest run src/content/figure`. Expected: FAIL.
- [x] **Step 3:** implement.
- [x] **Step 4:** run it. Expected: PASS.
- [x] **Step 5:** commit: `feat(content): figure registry, figure view, and figure ref checks`.

### Task 8: Emit, CLI, and the content API

**Files:** create `src/content/build/emit.ts`, `scripts/content/build.ts`, `src/content/api.ts`, `src/content/build/emit.test.ts`, `src/content/api.test.ts`, and `scripts/content/build.test.ts`. Modify `src/content/types.ts`, `package.json`, `.gitignore`, and `eslint.config.mjs`.

**Interfaces:**
- Consumes Tasks 5 to 7.
- Produces in `types.ts`:

```ts
type CourseSummary = Course & { questionCount: number };
type UnitSummary = BuiltUnit & { questionCount: number };
type LessonSummary = { id: Id; title: string; summary?: string; courseId: Id; unitId: Id; concepts: Concept[]; questionCount: number; ruleIds: Id[] };
type MockSummary = { id: Id; title: string; kind: Mock['kind'] };
type Catalog = { path: Path; courses: CourseSummary[]; units: UnitSummary[]; lessons: LessonSummary[]; mocks: MockSummary[]; questionCount: number };
type FaqIndex = { app: Faq; lessons: (CommonQuestion & { lessonId: Id; courseId: Id; unitId: Id })[] };
type PoolScope = { kind: 'lesson' | 'unit' | 'course'; id: Id } | { kind: 'all' };
type ContentLoaders = { lesson: Record<Id, () => Promise<BuiltLesson>>; pool: Record<Id, () => Promise<LessonQuestion[]>> /* by course */;
                        mock: Record<Id, () => Promise<Mock>>; faq: () => Promise<FaqIndex>; figures: Record<Id, () => Promise<LessonFigures>> };
type ContentApi = {
  catalog: Catalog;
  getCourse(id: Id): CourseSummary | undefined;  getUnit(id: Id): UnitSummary | undefined;  getLesson(id: Id): LessonSummary | undefined;
  unitsOf(courseId: Id): UnitSummary[];  lessonsOf(unitId: Id): LessonSummary[];  lessonsInPathOrder(): LessonSummary[];
  loadLesson(id: Id): Promise<BuiltLesson>;  loadQuestionPool(scope: PoolScope): Promise<LessonQuestion[]>;
  loadMock(id: Id): Promise<Mock>;  loadFaq(): Promise<FaqIndex>;
  loadLessonFigures(lessonId: Id): Promise<LessonFigures>;   // {} for a lesson with no figures.tsx
};
class ContentNotFoundError extends Error {}                  // message: `No lesson "x".`, `No mock "x".`
```

- Produces `createContentApi(catalog: Catalog, loaders: ContentLoaders): ContentApi` in `api.ts`, and `emitContent(bundle: ContentBundle, outDir: string): void` in `emit.ts`.
- `emitContent` empties `outDir`, then writes these files, each starting with `// Generated by scripts/content/build.ts. Do not edit.`. Data modules are `const data: <Type> = JSON.parse(<string literal>); export default data;`, which keeps typechecking and parsing fast.
  - `catalog.ts`
  - `lessons/<id>.ts`, `pools/<courseId>.ts`, `mocks/<id>.ts`, `faq.ts`
  - `figure-refs.ts`
  - `loaders.ts`: exports `loaders: ContentLoaders`, with a literal `import('./lessons/<id>.ts')` per lesson and `import('<relative path>/figures.tsx')` per lesson in `lessonsWithFigures`, using `/` separators.
- CLI: `node scripts/content/build.ts [--strict] [--lock] [--root content] [--out src/content/generated]`.
  - It prints errors, then warnings (via `formatIssue`), then `content: 1 path, 1 course, 1 unit, 1 lesson, 17 questions, 0 mocks`.
  - It exits 1 on any error and writes nothing.
  - `--strict` passes `previousLedger` from `git show origin/main:content/released-ids.txt`. Before the MVP there's no remote, so it falls back to `git show main:content/released-ids.txt`, and prints `note: ledger history check skipped (no main)` only when both fail.
  - `--lock` writes `mergeLedger` to `<root>/released-ids.txt` and prints `content:lock: added N IDs`.
- npm scripts: `"content:build": "node scripts/content/build.ts"` and `"content:lock": "node scripts/content/build.ts --lock"`. `content:check` and the pre-hooks come in Task 10, after real content exists.
- `.gitignore` gets `src/content/generated/`. ESLint `no-restricted-imports` blocks `**/content/build/**` and `node:*` everywhere under `app/` and `src/` except `src/content/build/`.

- [x] **Step 1: Write the failing tests:**
  - emit: every file exists for a fixture bundle. Importing `lessons/l1.ts` gives a value deep-equal to the bundle's lesson. Emitting again without `l2` deletes `lessons/l2.ts`. The figures `import()` path in `loaders.ts` resolves to the fixture's `figures.tsx`.
  - api: the getters work. `lessonsInPathOrder` follows path, then course units, then unit lessons. `loadQuestionPool` returns the right union for each scope kind. `loadLesson('nope')` rejects with `ContentNotFoundError`. `loadLessonFigures` for a lesson with no figures resolves `{}`.
  - CLI (spawned with `node`): a fixture missing a `body` exits 1, prints ``content/courses/c1/u1/l1/lesson.yaml:<line>:<column> error: Missing `body`.``, and doesn't create the out folder. The valid fixture exits 0 and prints the summary line.
- [x] **Step 2:** `npx vitest run src/content/build/emit.test.ts src/content/api.test.ts scripts/content`. Expected: FAIL.
- [x] **Step 3:** implement. If Node warns about the module type of `.ts` files, add `"type": "module"` to `package.json` and confirm `npm run build` still passes.
- [x] **Step 4:** run it. Expected: PASS.
- [x] **Step 5:** `git status`: nothing under `src/content/generated/` or the temp folders. Commit: `feat(content): emit typed content modules and the content API`.

### Task 9: Port "Collisions and load factor"

> **Ruling, approved by the lead as proxy (2026-12-16):** Task 9 no longer waits on voxel-engine Task 6. The lesson is written fully now, and `bucketScene` ships as a flat stand-in built on the `Buckets` primitive (same name, props, six frames, and alt text). When voxel-engine Task 6 lands on `main`, the figure body is swapped for the `VoxelScene` version, with no content or ID changes. Task 9 stays open in the tracker as "voxel swap pending". The lesson's text, pool, and figures are written and fact-checked in the Hash Maps phase.

Depends on the design-system figure primitives (design-system Task 10: `Figure`, `Label`, `Box`, `Arrow`, `Line`, `Buckets`, `Gauge`, and `Tree` from `@/ui`), the voxel engine's `VoxelScene` from `@/engine/react` (voxel-engine Task 6, for `bucketScene`), and code-examples' reference example files. If any of them hasn't merged into this branch, wait for it. Don't write local copies.

**Files:** create `content/path.yaml`, `content/courses/data-structures/course.yaml`, `content/courses/data-structures/hash-maps/unit.yaml`, `.../collisions-and-load-factor/lesson.yaml`, `.../collisions-and-load-factor/figures.tsx`, `content/retired.yaml`, `content/released-ids.txt`, `src/content/reference-lesson.test.ts`, and `src/content/reference-figures.test.tsx`.

**Interfaces:**
- Consumes everything above.
- Produces IDs that app-shell's stub already uses: path `interview-ready`, course `data-structures`, unit `hash-maps`, and lesson `collisions-and-load-factor`. The unit lists only this lesson until the other two Hash Maps lessons are written (course-outline), so the kicker reads "1 of 1" until then.
- Steps (text copied from the mockup's `STEPS`, `RETRY`, `SEE`, `BLOCKS`, `RULES`, `SOLUTION`, `HINTS`, and `CODE.Pseudo`):

| Step ID | Kind | From the mockup | Figures |
| --- | --- | --- | --- |
| `hook` | hook | the coat check card, as an `:::analogy` block | `coats` |
| `why-collisions` | explain | Explain 1 of 2 | `keys` |
| `two-ways` | explain | Explain 2 of 2: two `:::card` blocks, then the load factor part | `loadGauge`, plus `figures.chain` and `figures.open` |
| `fill-up` | see | the six `SEE` frames as `frames` (note, plus props `items`, `hot`, `size`) | `bucketScene` |
| `lf-check-1` | check | the check (8 buckets, 7 items, answer `a`), `RETRY` as `again` (16 and 13, answer `a`) | `tableCheck` with `{ buckets: 8, items: 7 }` |
| `put-order` | build | `BLOCKS` in bank order e, x, c, g, a, f, d, b; `RULES` plus `before e f`; `SOLUTION`; `HINTS` | none |
| `lookup` | example | the worked example, `CODE.Pseudo` as `pseudo` | `trace` |
| `all-one-bucket` | probe | the probe; its reveal as `answer`; "Strong answers..." as two `points` | `allInOne`, `answerFigure` `chainVsTree` |
| `resize-at-three-quarters` | rule | the rule of thumb and its line | `resize` |

- The four common questions go in `questions`. Concepts: `why-collisions`, `chaining`, `open-addressing`, `load-factor`, `resizing`, `worst-case`, each with a title. The new copy is the check's option `why` lines, its two hints, and the `put-order` rule `before e f` (why: "Append before resizing. A resize replaces the buckets, so the bucket you picked earlier is gone.").
- New pool questions. The author writes each question, four options, and every `why` in the lesson's voice:

| ID | Concept | Difficulty | Asks | Right answer |
| --- | --- | --- | --- | --- |
| `lf-pool-1` | load-factor | 1 | load factor of 6 items in 12 buckets | 0.5 |
| `lf-pool-2` | load-factor | 2 | 10 buckets, resize above 0.75: which insert triggers it | the 8th (8 ÷ 10 = 0.8) |
| `lf-pool-3` | why-collisions | 1 | why a hash map can't avoid collisions | far more possible keys than buckets |
| `lf-pool-4` | why-collisions | 1 | 11 keys in 10 buckets: what must be true | some bucket holds at least 2 keys |
| `lf-pool-5` | chaining | 1 | with chaining, where a colliding key goes | into the same bucket's list |
| `lf-pool-6` | chaining | 2 | bucket holds cat, dog, elk: key checks for get("elk") | 3 |
| `lf-pool-7` | open-addressing | 1 | linear probing, bucket 4 taken, bucket 5 free | bucket 5 |
| `lf-pool-8` | open-addressing | 2 | 8 buckets, bucket 7 taken, bucket 0 free | bucket 0 (probing wraps around) |
| `lf-pool-9` | open-addressing | 3 | 4 buckets hold 6 items: which strategy can that be | chaining only (open addressing caps load at 1) |
| `lf-pool-10` | resizing | 1 | what a resize does | more buckets, and every item re-placed |
| `lf-pool-11` | resizing | 2 | 5 to 10 buckets: which of cat 7, dog 12, owl 3, elk 22 moves | only cat (bucket 2 to 7) |
| `lf-pool-12` | resizing | 3 | growing by a fixed 10 buckets instead of doubling: average insert | O(n), not O(1) |
| `lf-pool-13` | resizing | 3 | start at 8, double above 0.75: buckets after 13 inserts | 32 |
| `lf-pool-14` | worst-case | 2 | every key in one chain: lookup cost | O(n) |
| `lf-pool-15` | worst-case | 3 | same, but Java 8+ HashMap turns long chains into trees | O(log n) |
| `lf-pool-16` | worst-case | 2 | what a random hash seed defends against | keys picked on purpose to collide |

  With `lf-check-1` that is 17 questions, 4 at difficulty 3, covering all six concepts.
- Formats: `lf-pool-5` becomes true or false ("With chaining, a colliding key goes into the same bucket's list": true), `lf-pool-10` becomes true or false ("A resize keeps every item in the same bucket": false), and `lf-pool-14` becomes matching (chaining, open addressing, resizing, and a random hash seed, each matched to what it does). The rest stay multiple choice. No right option is the longest in more than a third of them.
- `figures.tsx` exports 11 figures, ported from the mockup's figure functions onto the design-system primitives: `coats`, `keys`, `chain`, `open`, `loadGauge` (`{ value, threshold, label }`), `bucketScene` (`{ size = 5, items: [key, bucket][], hot? }`, drawn with the voxel engine), `tableCheck` (`{ buckets, items }`), `trace`, `allInOne`, `chainVsTree`, and `resize`. Captions are copied from the mockup. `bucketScene` also sets `alt: Hash table buckets with stacked items`.

- [ ] **Step 1: Write the failing tests.** `reference-lesson.test.ts` (node environment) runs `loadContent('content', { strict: true })`:
  - There are no errors.
  - The step kinds run in order (hook, explain, explain, see, check, build, example, probe, rule), with the IDs from the table.
  - `fill-up` has 6 frames whose notes equal the mockup's `SEE` notes, and the last frame's props include `size: 10`.
  - `lf-check-1` and its `again` both have answer `a`, and `again` has 3 options.
  - The puzzle's `answer` equals the mockup's `SOLUTION`, and `validatePuzzle` returns `[]`.
  - `checkOrder` passes `[a,b,c,d,g,e,f]`, fails `[a,b,c,d,g,f,e]` with highlight `f`, and fails any order holding `x` with highlight `x`. With the mockup's original six rules, `[a,b,c,d,g,f,e]` passes, which is the gap the seventh rule closes.
  - `questionPool` has 17 questions with every ID in the pool table, at least 4 of them at difficulty 3, and every concept covered. `lf-pool-5` and `lf-pool-10` are `truefalse`, `lf-pool-14` is `match`, and cross-check 14 reports nothing. There are 4 common questions.
  - `reference-figures.test.tsx`: `figures.tsx` exports the 11 names. `coats` renders text containing `Ana`, `Ben`, and `hook 2`. `checkFigureRefs` over this lesson's refs returns `[]`.
- [ ] **Step 2:** `npx vitest run src/content/reference`. Expected: FAIL.
- [ ] **Step 3:** write `path.yaml`, `course.yaml`, and `unit.yaml`.
- [ ] **Step 4:** write `lesson.yaml` per the step table, with first-draft `sources` (for example the Java `HashMap` API docs on docs.oracle.com and CPython's `Objects/dictobject.c` on github.com).
- [ ] **Step 5:** write the 16 pool questions per the pool table.
- [ ] **Step 6:** write `figures.tsx`.
- [ ] **Step 7:** `npm run content:build && npx vitest run src/content/reference`. Expected: PASS, apart from the expected Test yourself warnings.
- [ ] **Step 8: Fact-check.** A separate fact-check agent (course-outline step 2) reviews `lesson.yaml` and `figures.tsx`:
  - every claim, including Java's 0.75 default, Python's two-thirds limit, and Java's tree bins (chains of 8 or more, in tables of 64 or more buckets);
  - every question: one right answer, wrong options clearly wrong, every `why` correct;
  - the puzzle rules and the numbers in every figure.
  It fills in `sources` and lists what it changed. Record its approval and change list here, under the tracker, then rerun Step 7.
- [ ] **Step 9: IDs.** Create `content/retired.yaml` as `retired: []`, then run `npm run content:lock` to create `content/released-ids.txt`. Diff against `retired.yaml`: nothing has shipped before, so nothing is retired. The stub's `url-shortener` mock was never content and needs no entry. Then `node scripts/content/build.ts --strict`. Expected: no errors, and three Test yourself warnings (unit `hash-maps`, course `data-structures`, path `interview-ready`, 17 questions each).
- [ ] **Step 10:** `git status`: only the content files and the two tests. Commit: `content: port Collisions and load factor as the reference lesson`.

### Task 10: Wire content into the app and `verify`

**Files:** create `src/content/index.ts`, `src/content/use-lesson-figures.ts`, `src/content/figure-refs.check.tsx`, `vitest.content.config.ts`, `src/content/catalog.test.ts`, and `tests/e2e/route-list.ts`. Modify `src/content/catalog.ts`, `package.json`, `tests/e2e/routes.spec.ts`, and `tests/e2e/offline.spec.ts`.

**Interfaces:**
- Consumes `createContentApi` (Task 8), the generated modules, and `checkFigureRefs` (Task 7).
- Produces `content: ContentApi` from `src/content/index.ts` (`createContentApi(catalog, loaders)`). The file also re-exports every schema type, the built types, `checkOrder`, `parseMarkdown`, and `parseInline`. Every feature imports content from `@/content`.
- Produces `useLessonFigures(lessonId: Id): LessonFigures` ('use client'). It suspends through React `use` on a promise cached per lesson.
- `src/content/catalog.ts` keeps app-shell's signatures and imports only `./generated/catalog.ts`:
  - `listCourseParams()` maps courses to `{ course }`.
  - `listUnitParams()` maps units to `{ course: courseId, unit }`.
  - `listLessonParams()` maps `lessonsInPathOrder()` to `{ course, unit, lesson }`, so it returns lessons in path order (the local store's lessons view relies on this).
  - `listMockParams()` maps mocks to `{ mock }`.
- npm scripts: `"content:check": "node scripts/content/build.ts --strict && vitest run --config vitest.content.config.ts"`. `predev`, `prebuild`, `prelint`, `pretypecheck`, and `pretest` all run `npm run content:build`.
- `vitest.content.config.ts` merges the main config with `include: ['src/content/**/*.check.tsx']` and the node environment. `figure-refs.check.tsx` runs `checkFigureRefs(figureRefs, (id) => content.loadLessonFigures(id))` and fails with the issues printed through `formatIssue`.
- `tests/e2e/route-list.ts` builds app-shell's route list from the catalog functions and includes `/mock/<id>` only when a mock exists. The routes and offline specs import it.

- **Adjustment, approved by the lead as proxy (2026-12-16):** Task 10 doesn't wait on Task 9 (and so not on voxel-engine Task 6). It is built against Hash Maps lessons 1 and 3, with `path.yaml`, `course.yaml`, and `unit.yaml` from Task 9 Step 3 (listing the lessons that exist). The 9-step assertion for `collisions-and-load-factor` and the matching `listLessonParams()` entry are swapped in when Task 9 lands. This lets Lessons and Path home start on the content API.

- [ ] **Step 1: Write the failing tests.** `catalog.test.ts`: `listLessonParams()` contains `{ course: 'data-structures', unit: 'hash-maps', lesson: 'collisions-and-load-factor' }`, `listMockParams()` is `[]`, and `(await content.loadLesson('collisions-and-load-factor')).steps` has 9 entries. The routes spec reads its URLs from `route-list.ts`.
- [ ] **Step 2:** `npx vitest run src/content/catalog.test.ts`. Expected: FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** `npm run verify`. Expected: every step passes, and `content:check` prints the three warnings. If `next build` refuses an empty `generateStaticParams` for `/mock/[mock]`, stop and raise it with the user. Don't add a fake mock.
- [ ] **Step 5:** break the lesson three ways, one at a time: `kind: explian`, a tab, and figure `coatz`. Each time `npm run verify` fails with the file, line, column, and plain message. Revert each, and record the result here.
- [ ] **Step 6:** `git status`: nothing under `src/content/generated/` is staged. Commit: `feat(content): app reads generated content; content:check in verify`.

### Task 11: Authoring guide and lesson template

**Files:** create `content/README.md`, `content/templates/lesson.yaml`, and `src/content/template.test.ts`.

**Interfaces:**
- Consumes `LessonSchema` (Task 1). The loader never reads `content/templates/`.

- [ ] **Step 1: Write the failing test:** the template parses with `LessonSchema`, and it holds every step kind at least once.
- [ ] **Step 2:** `npx vitest run src/content/template.test.ts`. Expected: FAIL.
- [ ] **Step 3:** write the template, with a placeholder in every field and a comment per step kind. Write the guide, covering:
  - the folder layout and the ID rules (never change or reuse an ID, `retired.yaml`, `content:lock`);
  - each step kind's fields, the markdown subset, and the figure rules (caption or alt, text at least 11, `figures.tsx` and `defineFigures`);
  - puzzle rules and how `checkOrder` decides;
  - the pool rules (15 questions, 3 hard, every concept), the example files, and straight quotes and spaces;
  - the commands (`content:build`, `content:check`, `content:lock`), the authoring and fact-check process (link `course-outline`), and the CC BY 4.0 license.
- [ ] **Step 4:** run it. Expected: PASS.
- [ ] **Step 5:** commit: `docs(content): authoring guide and lesson template`.

## Tracker

- [x] Task 1: Schemas and types
- [x] Task 2: Body markdown subset
- [x] Task 3: Puzzle rule checker
- [x] Task 4: YAML with line numbers
- [x] Task 5: Loader and cross-checks
- [x] Task 6: Released IDs and retired.yaml
- [x] Task 7: Figure registry and checks
- [x] Task 8: Emit, CLI, and the content API
- [x] Task 9: Port "Collisions and load factor" (lesson text, pool, and the other 10 figures were written and fact-checked in the Hash Maps phase, with the fact-check approval and change list in `hash-maps/hash-maps.md`. `bucketScene` now draws with `VoxelScene` from `@/engine/react` (2026-12-16): the pure builders and the `over` layer live in `collisions-and-load-factor/bucket-voxels.tsx`, nested as an inner svg inside the design-system `Figure` so no `src/ui` change was needed; the theme comes from `useDocumentTheme()`. Checked in headless Chromium at 360 and 1280 wide, light and dark: key text readable on the blocks, bucket numbers visible, size-10 frame not clipped. Known nit: in the hot stack the owl block overlaps the right edge of "cat", still legible)
- [x] Task 10: Wire content into the app and `verify` (approved by the lead as proxy (2026-12-16) to build against the real three-lesson tree. Break-it: `kind: explian` fails with `lesson.yaml:39:11 Unknown step kind`, a tab with `lesson.yaml:40:1 Tab character. Indent with spaces.`, and figure `coatz` passes `content:build` by design and fails `content:check` with `lesson.yaml:35:13 Figure "coatz" isn't in figures.tsx`. `next build` accepted the empty `/mock/[mock]` params. Deviations: `offline.spec.ts` doesn't exist yet, so only `routes.spec.ts` uses `route-list.ts`; `vitest.content.config.ts` spreads the base config because `mergeConfig` re-ran the whole suite; `catalog.ts` reads `./generated/catalog.ts` directly so the store worker stays light)
- [x] Task 11: Authoring guide and lesson template (`content/README.md` is 106 lines; the template parses with `LessonSchema` and holds every step kind; the loader ignores `content/templates/`. Note: the build enforces one question per concept, and the at-least-3 rule is the Hash Maps house rule, which the README states as such)
