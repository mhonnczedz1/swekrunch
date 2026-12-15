# System design mock

Part of **Mock interviews**. A step-by-step system design interview you run alone, following the framework the user chose: requirements, non-functional requirements, estimates, core entities, API, optional data flow, high-level design, and deep dives. All text and problems are written originally. Depends on the content format, the puzzle and hint components, and the design board.

## Spec

### Steps and how each is checked without AI (agreed as a proposal earlier)

| Step | Exercise |
| --- | --- |
| 1. Functional requirements | pick the top 3 from about 10 candidate features; see why each in or out |
| 2. Non-functional requirements | choose 3 to 5 from the checklist (consistency or availability, environment, scale, latency, durability, security, fault tolerance, compliance), then attach a number to each ("search under 500ms") |
| 3. Estimates | first answer "does the math change the design here?"; if yes, a short numeric calculation checked within a tolerance |
| 4. Core entities | pick the right nouns from a list that includes distractors |
| 5. API | build each endpoint from verb, path, and body blocks (REST by default), checked with ordering rules |
| 6. Data flow (only for data-processing problems) | put the steps in order |
| 7. High-level design | the design board (see `design-board`) |
| 8. Deep dives | for each bottleneck, choose a fix and read why it works (for example fan-out on read versus on write) |

After the last step: the reference design next to the learner's, a rubric for self-scoring each step from 1 to 3, and a debrief listing the misses.

### Modes

- **Practice:** three-level hints and feedback after every step. Used inside the System Design course.
- **Mock:** a soft timer per step (about 45 minutes in total, following the framework's timings), no hints, no feedback until the debrief. The timer shows overtime but never stops the learner. **(my call)**
- After any step, an optional "Explain it out loud" prompt opens the recorder (see `behavioral-and-readiness`).
- Runs save as they go (`mock.step`) and can be resumed. Finished runs appear in mock history with their self-scores.

### Problems (my call)

URL shortener, social news feed, and the AI document Q&A bot in Milestone 4. A rate limiter, a chat app, and a payment system in Milestone 5.

### Screen (needs a mockup first)

The mock list, the step screen in both modes, the timer, and the debrief.

## Acceptance

- Each problem runs in both modes, end to end, on phone and desktop, offline.
- Leaving mid-run and coming back resumes on the same step with the answers kept.
- Mock mode shows no hints or feedback before the debrief.

## Motion

Moving between framework steps, the timer, and the debrief comparing your design with the reference (`choreograph`). Before the PR, run `find-animation-opportunities` on the feature and settle what it finds. Everything respects reduced motion (see the motion rules in `foundation/design-system`).

## Left to the builder

The answer data shape per exercise type (added to the content schema), and the timer display.

## Plan

**Plan approved by the lead as proxy (2026-12-15)**, with these rulings:
- Start Phase 1 now, and re-check `main` before Phase 2 (the design-system Tasks 1 to 10 landed with PR #16).
- Step 7 (`design`) is a temporary `choice` step until the design board lands.
- Mock steps have no figure, so the exercise is the visual. The mockup must show it clearly, and the step shell gets a small diagram or context image if that costs little.
- The edits to files other features own (content schema, cross-checks, emit, the store views list, the local-store doc) go in one small separate commit at the start of Phase 1, additive only, and the hand-off names them so the lead can warn Content and Foundation before they rebase.
- Revise Phase 4 once Lessons' plan lands.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a system design interview the learner runs alone, step by step, in Practice mode (hints and feedback after each step) or Mock mode (a soft timer, feedback only in the debrief), saved as it goes, with a debrief, a self-score rubric, and a history. It also delivers the shared step runner that incident drills and coding mocks build on.

**Architecture:**
- Each exercise type has a pure logic kit (restore, fill, check, reveal) and, separately, a view. The runner, the debrief, and later mock types reach exercises only through two registries, so a new exercise type is one kit plus one view.
- A run is a pure state machine (`applyAction`) over the content `Mock`. A thin hook appends `mock.step` and `mock.done` events at the moments that matter, and a new `mocks` view in the local store turns those events back into runs, resume points, and history.
- Screens are client components built on the design-system barrel. A dev-only lab page (gated like the component gallery) runs the runner on a fixture mock, so every UI phase is tested before any real problem exists.
- Anything that needs Lessons' puzzle, hint flow, or quiz pieces sits in Phase 4, and the problems that need it sit in Phases 5 and 6.

**Tech stack:** Next.js 16.5.1, React 19.3.1, TypeScript 6.0.3, zod 4.6.7, CSS Modules on the design-system tokens, Vitest 5.1.2 with happy-dom, and @playwright/test 1.66.0. No new npm dependencies.

**Spec:** the sections above, plus:
- `CLAUDE.md`, `docs/overview.md`, and `docs/mock-interviews/PROGRESS.md`
- `docs/foundation/design-system/design-system.md` (components, motion, gallery gating)
- `docs/foundation/local-store/local-store.md` (events and views)
- `docs/content/content-format/content-format.md` (schema, cross-checks, content API)
- the features that build on the runner: `design-board`, `incident-drills`, `coding-mock`, and `behavioral-and-readiness`

### What each phase waits on

| Phase | Waits on |
| --- | --- |
| 1. Contracts and mockup | nothing beyond today's `main` |
| 2. Step runner and modes | Phase 1 merged; the Task 6 mockup approved; design-system Tasks 2 to 10 on `main` (gallery gating, `Button`, `Kicker`, `Choice`, `Sheet`, `FeedbackDialog`, `StepProgress`, `HintControl`, `Card`, `ResumeBar`); content-format Task 10 on `main` (`content` from `@/content`) |
| 3. Debrief, history, and motion | Phase 2; design-system Task 12 on `main` (motion tokens, `playMotion`, `useReducedMotion`), for Task 16 only |
| 4. Puzzle-backed steps | **waiting on Lessons:** the puzzle and hint flow (`puzzles-and-hints`) and the quiz runner's question view (`daily-quiz`) on `main` |
| 5. Milestone 4 problems | Phase 4; app-shell Task 5 (offline) on `main` |
| 6. Milestone 5 problems | Phase 5 |

Each phase is one PR. Phase 1 can start now. Phase 2 can start the day its design-system and content hand-offs land, without waiting for Lessons.

### Global constraints

- Every `npm` and `npx` command starts with `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/`. Public registries only, exact pinned versions, Node 26, no new dependencies.
- **Imports:** UI only from `@/ui` (the barrel). Content from `@/content` once content-format Task 10 is on `main`; Phase 1 imports `@/content/schema` and `@/content/puzzle-rules`, which exist today. The store from `@/store` (pure modules import `@/store/events` directly). Feature code lives in `src/features/mocks/`, and other features import it only from `@/features/mocks` (Task 15).
- **No `build` path segment** in app code: the ESLint boundary in `eslint.config.mjs` rejects any import whose path has one.
- **Look:** colors from tokens only (the design-system no-raw-colors test). Font sizes in `rem`, and text inputs at least 1rem so iOS doesn't zoom. Media queries use only 560, 640, and 900px. Tap targets at least 44px.
- **Motion:** only `transform` and `opacity` animate, durations and easings come from the design-system motion tokens, and reduced motion swaps movement for a fade. Typing, choice taps, hint presses, and the timer tick never animate.
- **Storage:** a run writes only `mock.step`, `mock.done`, and `active` events, through `append` from `@/store`. One `mock.step` per saving action (Task 5), never per keystroke. Nothing goes to `localStorage`. Payloads stay under 16 KB.
- **Product guardrails:** no AI helper, no analytics, no third-party scripts, and no network request during a run once the page has loaded. Sign-in is never needed. Nothing is locked: any step can be opened, and the learner can leave at any time.
- **Copy and visuals:** no time or step-count meta lines (the Mock mode timer is a control, shown only in Mock mode and the debrief). Swek never resembles an existing character. All mock text and problems are original. Frameworks and well-known ideas can be shared, but no text, problem statement, or diagram is copied from Hello Interview, LeetCode, course books, or any other site. Every mock lists the public sources it was checked against.
- **Mock mode** shows no hint, Check button, right or wrong mark, or `why` text before the debrief, and none of that text is in the DOM.
- **Lint:** the React Compiler rules in `eslint-config-next` are errors. Measure layout in effects or handlers, and keep refs out of render.
- **Tests:** logic in Vitest, screens in Playwright in all 6 projects (desktop, phone, and phone-webkit, each light and dark), plus reduced motion and text at 200%. Phases 2 to 4 run against the lab under the gallery build (`npm run test:gallery -- mock-`). Phases 5 and 6 run against the production build (`npm run build && npx playwright test mock-`). Offline is proved in Phase 5 once app-shell Task 5 is on `main`; until then the "no request after load" check stands in. Playwright MCP screenshots and any other test output go to `/tmp/swk-shots`, never into the repo.
- **Mockups:** nothing in Phases 2 and 3 is built before the Task 6 mockup is approved. A later visible change to an approved screen gets a mockup update and approval first.
- **Models:** implementers on Sonnet 5.5 (`claude-sonnet-5-5`) at medium effort, one reviewer per task (spec and quality together, same model and effort), and `verify` and test reruns on Haiku 5.5 (`claude-haiku-5-5`) at medium effort. Set `model` and `effort` on every agent.
- **Tracker:** tick steps as they finish. Commit the tracker with the last task of each phase, together with `docs/mock-interviews/PROGRESS.md` and its row in the root `PROGRESS.md` (one commit, or `progress:check` fails).

### Review focus

1. **Content changed under a saved run:** a step removed, renamed, or added, an option removed, or a step's exercise type changed (the `design` step moves from the interim `choice` to the design board). Expected: resume lands on a real step, answers whose type no longer matches are dropped, unknown option IDs are dropped, and nothing throws. (Task 5 test)
2. **Mock mode leaking the answer:** the calculation field appearing only when the right answer is "yes", a right or wrong mark on a choice, or `why` text hidden in the DOM. Expected: what Mock mode shows depends only on what the learner entered. (Task 9 and Task 12 tests)
3. **Time while away:** a hidden tab, a closed laptop lid, a clock that jumps back, a run over an hour. Expected: only visible time counts, one gap counts at most 5 s, nothing goes negative, and the clock shows hours. (Task 8 test)
4. **Typed numbers:** `1,000`, `1e6`, `2.5k`, `3M`, `12 k`, `.5`, empty, `-`, `abc`, `1,00`, `1e400`. Expected: the first six parse, the rest are "not a number yet", and none crashes or passes a check. (Task 3 test)
5. **Two tabs, two devices, double taps:** two unfinished runs of one mock, a run finished on another device while this one is open, a hint used on one device only, Next pressed twice quickly. Expected: resume picks the latest unfinished run, a finished run is frozen at its `mock.done`, hint levels never go down, and a double tap moves one step per tap. (Task 4 and Task 10 tests)

### File structure

```
src/content/schema/mock.ts                       new exercise types, rubric, summary, refinements (Task 1)
src/content/build/cross-checks.ts                api puzzles and deep-dive options checked (Task 1)
src/content/build/emit.ts, src/content/types.ts  MockSummary gains summary (Task 1)
src/store/views/mocks.ts                         the mocks view and the mock.step extras schema (Task 4)
src/features/mocks/
  index.ts                                       public entry for other features (Task 15)
  exercises/types.ts                             Verdict, Fill, ExerciseResult, answer shapes, ExerciseLogic
  exercises/{choice,pick,targets,deep-dives,numeric,order,api}.ts   one logic kit each
  exercises/number-input.ts                      parseNumberInput, withinTolerance
  exercises/logic.ts                             EXERCISE_LOGIC and the by-exercise helpers
  exercises/views/                               one view per type, OptionList, EXERCISE_VIEWS
  run/shuffle.ts, modes.ts, model.ts, save.ts, summary.ts, use-mock-run.ts
  timer/                                         clock math, VisibleClock, ActiveMeter, hooks, MockTimer
  screens/                                       MdBody, StartScreen, StepScreen, MockRunner, MockRunScreen, MockRoute, MockList, Debrief, History
  motion.ts                                      step and debrief motion (Task 16)
  testing/fixture-mock.ts, testing/mock-lab.tsx  the fixture problem and the lab screens
app/dev/mock-lab/{,list/,embed/}page.gallery.tsx dev-only lab routes (gallery build only)
app/(learn)/mock/page.tsx, app/(learn)/mock/[mock]/page.tsx   the real routes
tests/gallery/mock-*.spec.ts                     runner suites against the lab (Phases 2 to 4)
tests/e2e/mock-*.spec.ts                         problem suites against the production build (Phases 5 and 6)
content/mocks/<id>.yaml                          the six problems
docs/design/explorations/30-system-design-mock.html   the mockup (mockup numbers 30 to 39 belong to Mock interviews)
```

Tests sit next to their module as `*.test.ts` or `*.test.tsx`.

### Phase 1: Contracts and mockup

#### Task 1: Exercise types in the content schema

**Files:**
- Modify: `src/content/schema/mock.ts`, `src/content/schema/schema.test.ts`, `src/content/build/cross-checks.ts`, `src/content/build/load.test.ts`, `src/content/build/emit.ts`, `src/content/build/emit.test.ts`, `src/content/types.ts`, `src/content/build/fixture-tree.ts` (`mockFixture` gains `summary`, a `rubric`, and `minutes: 5`), and `docs/content/content-format/content-format.md` (the mock shapes, and "four exercise types" in the FAQ and mocks decision)

**Interfaces:**
- Consumes: `OptionSchema`, `InlineSchema`, `TextSchema`, `IdSchema`, `checkChoice`, `checkUniqueOptionIds` (`common.ts`), `PuzzleSchema` (`lesson.ts`), `validatePuzzle` and `isVagueOption` (as the cross-checks already use them).
- Produces (types inferred from the schemas):

```ts
type Target = { label: Inline; unit: string; min: number; max: number; why: Inline };
MockExercise =
  | { type: 'choice'; prompt; options: Option[]; answer: string }                       // unchanged
  | { type: 'pick'; prompt; options: (Option & { correct: boolean })[]; min; max }       // adds: correct count >= min
  | { type: 'targets'; prompt; options: (Option & { correct: boolean; target: Target })[]; min; max }  // 3+ options
  | { type: 'numeric'; prompt; worthIt: { answer: boolean; why: Inline };
      answer?: number; tolerance?: number /* 0..1 */; unit?: string; working?: Inline }  // present exactly when worthIt.answer
  | { type: 'order'; puzzle: Puzzle }                                                    // unchanged
  | { type: 'api'; prompt; endpoints: { id: Id; puzzle: Puzzle }[] /* 1 to 6 */ }
  | { type: 'deep-dives'; prompt; items: { id: Id; bottleneck: Inline; options: Option[] /* 2+ */; answer: string }[] /* 1 to 5 */ };
MockStep = { /* as now */; rubric: [Inline, Inline, Inline] };   // what a 1, a 2, and a 3 look like on this step
Mock = { /* as now */; summary: Inline };                         // one line for the mock list
MockSummary = { id; title; kind; summary };
```

Refinements. Each issue points at the named path, and the messages are exact:
- `pick` and `targets`: fewer correct options than `min` fails at `min`: `only 2 options are correct, so min (3) can't be met`. The existing pick checks move into one shared check that both use.
- `targets`: `target.min > target.max` fails at `options.<i>.target.min`: `target min (500) is more than max (200)`.
- `numeric`: when `worthIt.answer` is true, a missing `answer`, `tolerance`, `unit`, or `working` fails at that field: `required when the math changes the design`. When it is false, any of them present fails at that field: `leave this out when the math doesn't change the design`. `answer: 0` fails at `answer`: `answer can't be 0, because tolerance is a share of it`.
- `api` and `deep-dives`: a repeated ID fails at `endpoints.<i>.id` or `items.<i>.id`: `endpoint ID "x" is used twice` or `item ID "x" is used twice`. Each deep-dive item runs `checkChoice`, with paths relative to the item.
- `Mock`: `kind: system-design` without `reference` fails at `reference`: `a system design mock needs a reference design`. Step minutes that don't add up to `minutes` (within 0.001) fail at `minutes`: `step minutes add up to 5, but the mock is 45 minutes`.

Cross-checks:
- `checkPuzzles` also runs `validatePuzzle` on every `api` endpoint, reported at `steps.<i>.exercise.endpoints.<j>.puzzle`.
- `checkGiveaways` also rejects vague options in deep-dive items, at `steps.<i>.exercise.items.<k>.options.<j>.text`.

- [ ] **Step 1: Write the failing tests.**
  - `schema.test.ts`, under `describe('mock and meta')`: one passing example per new type, each refinement above failing with its exact message and path, and a `coding` mock without `reference` passing.
  - `load.test.ts`: an `api` endpoint whose puzzle rule names a missing block is reported at that endpoint's `puzzle` key, and a deep-dive option "All of the above" is reported at its `text`.
  - `emit.test.ts`: the catalog's mock entry includes `summary`.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/content`. Expected: FAIL on the new tests only.
- [ ] **Step 3: Implement** the schema changes, the two cross-check additions, `summary` in the catalog and `MockSummary`, and the `mockFixture` update. Update the content-format doc's mock shapes to match.
- [ ] **Step 4:** run the same command, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: PASS, including every existing content test.
- [ ] **Step 5:** commit `feat(content): mock exercise types for the system design mock`.

#### Task 2: Exercise logic, part 1 (choice, pick, targets, deep dives)

**Files:**
- Create: `types.ts`, `choice.ts`, `pick.ts`, `targets.ts`, `deep-dives.ts` and their `*.test.ts` (in `src/features/mocks/exercises/`); `src/features/mocks/run/shuffle.ts` and `shuffle.test.ts`; `src/features/mocks/testing/fixture-mock.ts` and `fixture-mock.test.ts`

**Interfaces:**
- Consumes: `Mock`, `MockExercise`, `MockSchema` (Task 1).
- Produces:

```ts
// exercises/types.ts
export type Verdict = 'right' | 'partly' | 'wrong';
export type Fill = 'empty' | 'partial' | 'complete';
export interface ExerciseNote { ref: string; ok: boolean; label: string; why: string }  // ref: an option, item, or endpoint ID, or 'worth-it' | 'value'
export interface ExerciseResult { verdict: Verdict; notes: ExerciseNote[] }
export type ExerciseType = MockExercise['type'];
export type ExerciseOf<K extends ExerciseType> = Extract<MockExercise, { type: K }>;
export interface AnswerMap {
  choice: { option: string | null };
  pick: { options: string[] };                                         // in the order picked
  targets: { options: string[]; values: Record<string, number | null> };
  numeric: { worthIt: boolean | null; value: number | null };
  order: { placed: string[] };
  api: { endpoints: Record<string, string[]> };
  'deep-dives': { picks: Record<string, string | null> };
}
export type AnswerOf<K extends ExerciseType> = AnswerMap[K];
export interface ExerciseLogic<K extends ExerciseType> {
  empty(ex: ExerciseOf<K>): AnswerOf<K>;
  restore(ex: ExerciseOf<K>, raw: unknown): AnswerOf<K>;  // never throws: a bad shape gives empty(); unknown IDs and repeats are dropped; picks are cut to max
  fill(ex: ExerciseOf<K>, answer: AnswerOf<K>): Fill;
  check(ex: ExerciseOf<K>, answer: AnswerOf<K>): ExerciseResult;
  reveal(ex: ExerciseOf<K>): AnswerOf<K>;
}
export const choiceLogic: ExerciseLogic<'choice'>;          // and pickLogic, targetsLogic, deepDivesLogic, one per file
// run/shuffle.ts
export function seededOrder<T extends string>(ids: readonly T[], seed: string): T[];  // FNV-1a of the seed into mulberry32, then Fisher-Yates on a copy
// testing/fixture-mock.ts
export const FIXTURE_MOCK: Mock;   // MockSchema.parse of an original practice problem
```

Rules (my call):
- **Pick:** `need = min(correct count, max)`. Right when no wrong option is picked and the hits equal `need`. Partly with at least one hit. Wrong with none. Fill: `empty` at 0 picks, `partial` below `min`, `complete` at `min` or more. Notes: one per picked option (`ok` is whether it's correct, with its `why`), then one per correct option not picked (`ok: false`, its `why`), in file order. Reveal: the first `need` correct options in file order.
- **Targets:** the pick rules, plus each picked correct option's value must sit in `[target.min, target.max]`, ends included. Right needs both. A picked correct option out of range gets `ok: false` and the target's `why`. Fill is `complete` only with `min` or more picks and a value for each. Reveal: the pick reveal, each value at the middle of its range.
- **Choice:** right or wrong. Notes: the chosen option's `why`, plus the right option's `why` when they differ.
- **Deep dives:** each item is a choice. Right when all items are right, partly when some are, wrong when none. Fill by the items picked.
- **Fixture:** a board game cafe's lending desk, written fresh. Steps (type, minutes): `needs` (pick, 3 right of 8, min 3, max 3, 5), `qualities` (targets, 3 right of 6, min 3, max 5, 5), `math-yes` (numeric, worth it, 4), `math-no` (numeric, not worth it, 3), `nouns` (pick, min 2, max 4, 4), `shape` (choice, 12), and `dives` (deep dives, 2 items, 12). 45 minutes in all. Every step has hints and a rubric, and the mock has a summary, a reference, and one source.

- [ ] **Step 1: Write the failing tests.**
  - `fixture-mock.test.ts`: the fixture input parses with `MockSchema`, its step IDs are the seven above in order, and the minutes add up to 45.
  - `shuffle.test.ts`: the same seed gives the same order, the result is a permutation, the input is unchanged, and for seeds `run-1:a` to `run-5:a` at least one 8-item order differs from file order.
  - `pick.test.ts`, on `needs`: the three right picks are right; two right and one wrong is partly with 4 notes (3 picked, 1 missed); three wrong is wrong; fill is `empty`, `partial`, `complete` at 0, 2, and 3 picks; `restore(ex, { options: ['zz', a, a] })` keeps only `[a]`; `restore(ex, 'nonsense')` equals `empty(ex)`; restoring 5 known IDs keeps 3; `check(ex, reveal(ex)).verdict` is `right`. A second case with 4 right options and `max` 3: any 3 right picks are right.
  - `targets.test.ts`: right picks with every value in range are right; one value above its max is partly, and its note carries the target's `why`; a value exactly at `min` or `max` is in range; a picked option without a value makes fill `partial`; the reveal passes its own check.
  - `choice.test.ts` and `deep-dives.test.ts`: right, wrong, and (deep dives) partly; restore drops an option ID the exercise doesn't have; the reveal passes its own check.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/mocks`. Expected: FAIL, the modules don't exist.
- [ ] **Step 3: Implement** the types, the four kits, `seededOrder`, and the fixture.
- [ ] **Step 4:** run the same command. Expected: PASS.
- [ ] **Step 5:** commit `feat(mocks): exercise logic for choice, pick, targets, and deep dives`.

#### Task 3: Exercise logic, part 2 (numeric, order, api) and the registry

**Files:**
- Create: `numeric.ts`, `order.ts`, `api.ts`, `number-input.ts`, `logic.ts` and their `*.test.ts` (in `src/features/mocks/exercises/`)

**Interfaces:**
- Consumes: Task 2's types and kits; `checkOrder(puzzle, placed): OrderResult` from `@/content/puzzle-rules`.
- Produces:

```ts
export function parseNumberInput(text: string): number | null;
export function withinTolerance(value: number, answer: number, tolerance: number): boolean;  // |value - answer| <= tolerance * |answer| + 1e-9
export const numericLogic: ExerciseLogic<'numeric'>;    // and orderLogic, apiLogic
// logic.ts
export const EXERCISE_LOGIC: { [K in ExerciseType]: ExerciseLogic<K> };
export function emptyAnswer(ex: MockExercise): unknown;
export function restoreAnswer(ex: MockExercise, raw: unknown): unknown;
export function fillOf(ex: MockExercise, answer: unknown): Fill;          // answer comes from restoreAnswer or emptyAnswer
export function checkExercise(ex: MockExercise, answer: unknown): ExerciseResult;
export function revealAnswer(ex: MockExercise): unknown;
```

Rules (my call):
- **parseNumberInput:** trims, then accepts an optional leading minus, digits with optional comma groups of three (`1,000,000`), an optional decimal part (`.5` is fine), an optional exponent, then an optional space and a `k`, `m`, or `b` suffix (thousand, million, billion, any case). Anything else, or a result that isn't finite, is null.
- **Numeric:** fill is `empty` until "does the math change the design?" is answered, `complete` after No, and after Yes once a value is entered. Verdict: wrong when the learner's Yes or No differs from `worthIt.answer`; when both are Yes, right within tolerance, else partly; when both are No, right. Notes: `worth-it` (with `worthIt.why`), then `value` (label `<answer> <unit>`, why `working`) when the right answer is Yes. Reveal: `{ worthIt: worthIt.answer, value: answer ?? null }`.
- **Order:** right when `checkOrder` passes, else wrong with one note (`ref` is the highlighted block, `why` is its message). Fill: `empty`, or `complete` once one block is placed. Reveal: `puzzle.answer`.
- **Api:** each endpoint is an order. Right when all pass, partly when some do, wrong when none. Fill by endpoints with at least one block.

- [ ] **Step 1: Write the failing tests.**
  - **Review focus 4** in `number-input.test.ts`: `1,000` is 1000, `1e6` 1000000, `2.5k` 2500, `3M` 3000000, `12 k` 12000, `.5` 0.5, `-40` -40, `1.2b` 1200000000; null for `''`, `' '`, `'-'`, `'abc'`, `'1,00'`, `'1e400'`, `'Infinity'`, and `'5kk'`. `withinTolerance(108, 100, 0.1)` is true, `(111, 100, 0.1)` is false, and `(-95, -100, 0.1)` is true.
  - `numeric.test.ts`, on the fixture's `math-yes` and `math-no`: each verdict case above, fill `partial` after Yes without a value, and both reveals pass their own check.
  - `order.test.ts` and `api.test.ts`, with a three-block puzzle (blocks a, b, c; rules `first a` and `before b c`): `[a, b, c]` is right, `[b, a, c]` is wrong with `ref` `a`, an api with two endpoints where one passes is partly, and restore drops unknown block IDs.
  - `logic.test.ts`, for an example of each of the seven types: `checkExercise(ex, revealAnswer(ex)).verdict` is `right`, `fillOf(ex, emptyAnswer(ex))` is `empty`, and `restoreAnswer(ex, undefined)` equals `emptyAnswer(ex)`.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/mocks/exercises`. Expected: FAIL.
- [ ] **Step 3: Implement** the three kits, the number helpers, and the registry.
- [ ] **Step 4:** run the same command, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: PASS.
- [ ] **Step 5:** commit `feat(mocks): numeric, order, and api logic, and the exercise registry`.

#### Task 4: The `mocks` store view

**Files:**
- Create: `src/store/views/mocks.ts`, `src/store/views/mocks.test.ts`
- Modify: `src/store/views/index.ts` (append `mocksView` to `VIEWS`), `src/store/views/types.test.ts`, and the `mock.step` row in `docs/foundation/local-store/local-store.md`

**Interfaces:**
- Consumes: `defineView`, `ViewEvent`, and `ev` and `runView` from `src/store/testing/fixtures.ts`. The `mock.step` payload is a loose object, so the extra keys need no change to `events.ts`.
- Produces:

```ts
export interface MockStepExtras {
  mode: 'practice' | 'mock';
  exercise: string;                               // the step's exercise type when saved
  hintLevel: 0 | 1 | 2 | 3;
  checked: 'right' | 'partly' | 'wrong' | null;  // Practice Check result
  spentMs: number;                                // integer, 0 to 86_400_000: visible time on the step so far
  selfScore: 1 | 2 | 3 | null;                    // the debrief rubric
  current: string;                                // the step the learner is on after this event
  phase: 'steps' | 'debrief';
}
export const MockStepExtrasSchema: z.ZodType<MockStepExtras>;   // z.looseObject
export interface MockStepRecord { answer: unknown; exercise: string; hintLevel: 0 | 1 | 2 | 3;
  checked: MockStepExtras['checked']; spentMs: number; selfScore: 1 | 2 | 3 | null; at: number }
export interface MockRun {
  runId: string; mockId: string; mode: 'practice' | 'mock';
  startedAt: number; lastAt: number; current: string; phase: 'steps' | 'debrief';
  steps: Record<string, MockStepRecord>;
  done: { at: number; selfScores: Record<string, 1 | 2 | 3> } | null;
}
export interface MockHistoryEntry { runId: string; mockId: string; mode: 'practice' | 'mock'; startedAt: number;
  finishedAt: number; selfScores: Record<string, 1 | 2 | 3>; averageScore: number | null; totalSpentMs: number }
export interface MocksView {
  runs: Record<string, MockRun>;
  resumable: Record<string, string>;   // mockId to the runId of its latest unfinished run
  history: MockHistoryEntry[];         // finished runs, newest first
}
export const mocksView: ViewDef<'mocks', MocksView>;
```

Rules (my call):
- A `mock.step` whose extras fail `MockStepExtrasSchema` is skipped.
- A run's `mode` and `startedAt` come from its first event. `current`, `phase`, and `lastAt` come from its latest event.
- Per step, the latest event wins for `answer`, `exercise`, `checked`, and `selfScore`. `hintLevel` and `spentMs` keep their highest value, so a hint used on one device stays used and time never goes back.
- The first `mock.done` for a run wins, and later events for that run change nothing. `selfScores` values other than 1, 2, and 3 are dropped.
- `resumable` holds, per mock, the unfinished run with the highest `lastAt` (a tie goes to the larger `runId`).
- `averageScore` is the mean of the kept scores, rounded to one decimal, or null when there are none. `totalSpentMs` adds up the steps' `spentMs`.

- [ ] **Step 1: Write the failing tests** in `mocks.test.ts` with `ev` and `runView`:
  - No events: `{ runs: {}, resumable: {}, history: [] }`.
  - One run over three steps: `current` and `phase` follow the last event, each step keeps its latest answer, and `resumable.m1` is the run.
  - **Review focus 5:** with two unfinished runs of `m1`, `resumable` names the one touched last. A `mock.done` takes its run out of `resumable` and into `history`, and a later `mock.step` for it (another device) changes nothing. `hintLevel` 2 and then 1 for one step stays 2.
  - An event with `hintLevel: 4`, or without `mode`, is skipped. `selfScores: { a: 3, b: 7 }` keeps only `a`, and `averageScore` is 3.
  - History is newest first, and `totalSpentMs` adds the steps.
  - `types.test.ts`: `ViewResult<'mocks'>` equals `MocksView`.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/store/views`. Expected: FAIL.
- [ ] **Step 3: Implement** the view and register it. The local-store doc's `mock.step` row becomes: mock ID, run ID, step, answer data, plus `mode`, `exercise`, `hintLevel`, `checked`, `spentMs`, `selfScore`, `current`, and `phase` (see `mock-interviews/system-design-mock`).
- [ ] **Step 4:** run the same command, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: PASS.
- [ ] **Step 5:** commit `feat(store): mocks view for runs, resume, and history`.

#### Task 5: Run model, saving, and the debrief summary

**Files:**
- Create: `modes.ts`, `model.ts`, `save.ts`, `summary.ts`, and `model.test.ts`, `save.test.ts`, `summary.test.ts` (in `src/features/mocks/run/`)

**Interfaces:**
- Consumes: the Task 3 helpers, `MockRun`, `MockStepExtras`, and `MockStepExtrasSchema` (Task 4), `NewEvent` and `checkPayload` (`@/store/events`), and `FIXTURE_MOCK`.
- Produces:

```ts
// modes.ts
export type MockMode = 'practice' | 'mock';
export interface ModePolicy { hints: boolean; check: boolean; timer: boolean }
export const MODES: Record<MockMode, ModePolicy>;   // practice: hints, check, no timer; mock: timer only
// model.ts
export type HintLevel = 0 | 1 | 2 | 3;
export type SelfScore = 1 | 2 | 3;
export interface StepState { answer: unknown; hintLevel: HintLevel; checked: Verdict | null; spentMs: number; selfScore: SelfScore | null }
export interface RunState { mockId: string; runId: string; mode: MockMode; index: number; phase: 'steps' | 'debrief'; steps: StepState[] }  // steps run parallel to mock.steps
export type RunAction =
  | { type: 'answer'; value: unknown } | { type: 'check' } | { type: 'hint'; level: 1 | 2 | 3 }
  | { type: 'goto'; index: number } | { type: 'next' } | { type: 'back' } | { type: 'finish' }
  | { type: 'reopen'; index: number } | { type: 'score'; index: number; score: SelfScore } | { type: 'tick'; ms: number };
export function startRun(mock: Mock, mode: MockMode, runId: string): RunState;
export function restoreRun(mock: Mock, run: MockRun): RunState;
export function isLocked(state: RunState, index: number): boolean;   // checked, answer shown (hint level 3), or in the debrief
export function applyAction(mock: Mock, state: RunState, action: RunAction): RunState;   // the same object when nothing changes
export function savesFor(prev: RunState, next: RunState, action: RunAction): number[];  // step indexes whose records to append
// save.ts
export function eventFor(mock: Mock, state: RunState, index: number): NewEvent<'mock.step'>;
export function recordKey(state: RunState, index: number): string;   // stable JSON of that step's record plus current and phase
export function mockDoneEvent(mock: Mock, state: RunState): NewEvent<'mock.done'>;   // throws unless every step has a selfScore
// summary.ts
export type StepOutcome = Verdict | 'skipped' | 'revealed';
export interface StepSummary { index: number; stepId: string; title: string; outcome: StepOutcome;
  result: ExerciseResult | null; spentMs: number; budgetMs: number; selfScore: SelfScore | null }
export interface RunSummary { steps: StepSummary[]; misses: StepSummary[]; totalSpentMs: number; totalBudgetMs: number; allScored: boolean }
export function summarizeRun(mock: Mock, state: RunState): RunSummary;
```

Rules (my call):
- `answer` is ignored while the step is locked. `check` needs Practice, an unlocked step, and fill `complete`. `hint` needs Practice and `level` one above the current level; at 3 the answer becomes `revealAnswer` and the step locks. `goto`, `next`, and `back` stay within the steps and do nothing in the debrief. `finish` moves to the debrief. `reopen` leaves the debrief for that step (the debrief's "Go back to this step"). `score` works only in the debrief. `tick` adds to the current step's `spentMs` only in the steps phase, and ignores `ms <= 0`.
- `savesFor`: `check`, `hint`, and `score` save the step they change. `next`, `back`, `goto`, `finish`, and `reopen` save the step that was left, with the new `current` and `phase`. `answer` and `tick` save nothing; the hook saves the current step when the page hides (Task 10).
- `restoreRun`: answers go through `restoreAnswer`, and a record whose `exercise` differs from the step's type today is dropped. `current` is found by step ID. If that step is gone, the run opens on the first step whose fill is `empty`, else the last step. Steps the run never saw start empty. The run's own `mode` wins.
- `startRun` gives the state for the first step. The hook appends `eventFor(mock, state, 0)` at once, so the run exists before any answer.
- `summarizeRun`: `revealed` at hint level 3, `skipped` when fill is `empty`, else the check verdict. `misses` are the steps that aren't `right`, in step order. `budgetMs` is `minutes * 60000`.

- [ ] **Step 1: Write the failing tests** on `FIXTURE_MOCK`:
  - `model.test.ts`: `startRun` sits on step 0 in the steps phase. In Mock mode `check` and `hint` return the same object. In Practice, `check` on a partial answer does nothing and on a complete one sets `checked`, and a later `answer` changes nothing. Hints go 1, 2, 3 only in order, and 3 fills in the reveal and locks the step. `next` on the last step and `back` on the first return the same object. `tick` in the debrief does nothing.
  - **Review focus 1** in `model.test.ts`: `restoreRun` with a record for a step ID the content no longer has, a record saved as `pick` for a step that is now `choice`, an answer naming an unknown option, and `current` set to the removed step. Expected: no throw, the removed step is ignored, the mismatched answer is empty, the unknown option is dropped, and `index` is the first empty step.
  - `save.test.ts`: `savesFor` after `next` from step 2 is `[2]` and after `answer` is `[]`. `eventFor` carries every `MockStepExtras` field, and its payload passes `MockStepExtrasSchema` and `checkPayload('mock.step', payload)`. `recordKey` is equal for equal records. `mockDoneEvent` throws while a step is unscored.
  - `summary.test.ts`: a run with one revealed, one skipped, one wrong, and the rest right gives those outcomes, 3 misses in step order, the right totals, and `allScored: false`.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/mocks/run`. Expected: FAIL.
- [ ] **Step 3: Implement** the four modules.
- [ ] **Step 4:** run the same command. Expected: PASS.
- [ ] **Step 5:** commit `feat(mocks): run model, saving rules, and the debrief summary`.

#### Task 6: The mockup (needs the user's approval)

It can run alongside Tasks 1 to 5.

**Files:**
- Create: `docs/design/explorations/30-system-design-mock.html`. Mockup numbers 30 to 39 belong to Mock interviews (root `PROGRESS.md`, "Mockup numbering").

- [ ] **Step 1: Build the mockup** with `impeccable`, following `02-light-dark.html`, the lesson shell in `06-lesson.html`, layout B in `05-layouts.html`, and the design-system tokens (with the approved `10-contrast.html` and `11-choice-states.html` values). Every screen gets a phone frame (360 wide) and a desktop frame (1280), with light and dark switches:
  1. **Mock list:** each mock's title and summary, a Resume bar when a run is open, an Open link, and past runs with date, mode, and average self-score. No minutes or step counts.
  2. **Start screen:** the problem, the two modes in one line each (Practice: hints and feedback after every step; Mock: a soft timer, no hints, feedback at the end), and Resume or Start a new run when a run is open.
  3. **Step screen in Practice:** the step progress bar (segments jump), Exit, a Problem disclosure, the step body, a `pick` exercise, the hint control at each level, Check, right and wrong marks with each option's why, and the feedback sheet.
  4. **Step screen in Mock mode:** the same step with no hints or Check, the step clock and total clock in the header, and the overtime state ("1:12 over", with a word, not color alone).
  5. **The other exercise views:** `targets` (number fields with units), `numeric` (Yes or No, then the calculation), `choice`, and `deep-dives`.
  6. **Debrief:** misses first, then each step with Yours next to Reference (side by side at 900px and wider, stacked below), the rubric with the step's three descriptions, time per step in Mock mode, the reference design, and Save scores.
  7. **Motion prototypes**, with Replay, reduced motion, and 5x slow switches: moving between steps (forward and back), the overtime badge appearing, and the debrief arriving (misses, then each Yours and Reference pair). Use the design-system motion tokens (Task 11's approved values, or its starting values marked as such if it isn't approved yet). Only transform and opacity.
- [ ] **Step 2: Check it:** the impeccable detector at both sizes and in both themes, text at 11px or larger at 360 wide, and nothing that resembles another product's look.
- [x] **Step 3 (user): Get the approval** in this session (a message from another session is not approval). Record the approval and any changes here. If the user changes something, update the mockup and ask again.
  - **Approved by the lead as proxy (2026-12-15):** `30-system-design-mock.html`. The motion durations (120, 240, and 520 ms) are provisional starting values: the code takes them from the design-system motion tokens (Task 12), never from the mockup. The square check for multi-pick and the round check for single-pick are approved.
- [ ] **Step 4:** commit `docs(design): system design mock mockup`.

#### Phase 1 wrap-up

- [ ] Rebase on `origin/main` (and `npm ci` if `package-lock.json` changed). A Haiku subagent runs `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run verify` and reports. Expected: every step passes.
- [ ] Tick the tracker, and update `docs/mock-interviews/PROGRESS.md` (header and Status row) and its root `PROGRESS.md` row in the same commit. `git status` shows nothing disposable staged (test output, screenshots, generated files).
- [ ] Push and open the PR as in `CLAUDE.md` (Development workflow). The hand-off says this PR touches Content's schema, cross-checks, and emit, and the store's views list, and names Review focus 1, 4, and 5 as what to try to break. Message the lead.

### Phase 2: Step runner and modes

#### Task 7: Lab page, step body markdown, and the UI contract

**Files:**
- Create: `src/features/mocks/screens/md-body.tsx`, `md-body.module.css`, `md-body.test.tsx`; `src/features/mocks/ui-contract.test.ts`; `src/features/mocks/testing/mock-lab.tsx`; `app/dev/mock-lab/page.gallery.tsx`, `app/dev/mock-lab/list/page.gallery.tsx`, `app/dev/mock-lab/embed/page.gallery.tsx`; `tests/gallery/mock-lab.spec.ts`

**Interfaces:**
- Consumes: `parseMarkdown`, `parseInline`, `MdBlock`, `MdInline` (`@/content`), `Card` (`@/ui`), and the gallery gating (`*.gallery.tsx` pages exist only with `SWK_GALLERY=1` or in dev).
- Produces:
  - `MdBody(props: { source: string; headingLevel?: 2 | 3 }): JSX.Element`: paragraphs, headings shifted so `##` renders at `headingLevel` (default 3), lists, inline markup, `https` links, `:::card` as `Card`, and `:::analogy` as `Card tone="analogy"`. Figure lines render nothing (mock steps carry no figures; the exercise is the step's visual). It parses once per `source`.
  - `MdText(props: { source: string }): JSX.Element`: inline markup only, for prompts and option text.
  - `MockLab(props: { screen: 'run' | 'list' | 'embed' }): JSX.Element`: `run` renders `MockRunScreen` with `FIXTURE_MOCK` and `exitHref="/dev/mock-lab/list"`, `list` renders `MockList` with the fixture's summary linking to `/dev/mock-lab`, and `embed` renders `MockRunner` alone (Task 15). Until those land, each renders `<h1>Mock lab</h1>`.

- [ ] **Step 1: Write the failing tests.**
  - `ui-contract.test.ts`: `@/ui` exports `Button`, `ButtonLink`, `Kicker`, `Choice`, `Sheet`, `FeedbackDialog`, `StepProgress`, `HintControl`, `Card`, and `ResumeBar`, and `@/content` exports `content`, `parseMarkdown`, and `parseInline`. A failure lists the missing names: a hand-off isn't on `main` yet, so stop and tell the lead.
  - `md-body.test.tsx` (`renderToStaticMarkup`): `## A` at `headingLevel` 3 renders `<h3>`, `### B` renders `<h4>`, a `:::card Title` block renders a Card with its title, a figure line renders nothing, and a link keeps its `https` href.
  - `mock-lab.spec.ts`: the three lab routes return 200 with one `h1`.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/mocks/ui-contract src/features/mocks/screens && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- mock-lab`. Expected: FAIL.
- [ ] **Step 3: Implement** `MdBody`, `MdText`, the lab, and the three pages.
- [ ] **Step 4:** run the same commands, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test no-gallery` (the production build has no `/dev/mock-lab`). Expected: PASS.
- [ ] **Step 5:** commit `feat(mocks): lab page, step body markdown, and the UI contract check`.

#### Task 8: Clock, timer, and active time

**Files:**
- Create in `src/features/mocks/timer/`: `clock.ts`, `visible-clock.ts`, `active-meter.ts`, `use-visible-clock.ts`, `use-active-log.ts`, `mock-timer.tsx`, `timer.module.css`, and `clock.test.ts`, `visible-clock.test.ts`, `active-meter.test.ts`, `mock-timer.test.tsx`

**Interfaces:**
- Consumes: `append` (`@/store`) and the `active` event (`where: 'mock'`, `itemId`, `seconds` from 1 to 60).
- Produces:

```ts
export function formatClock(ms: number): string;   // floors to seconds, negative as 0: '0:00', '4:05', '59:59', '1:00:00', '1:02:03'
export type TimerPhase = 'ok' | 'soon' | 'over';
export function timerState(spentMs: number, budgetMs: number): { leftMs: number; overMs: number; phase: TimerPhase };  // soon at 60 s left or less
export const MAX_GAP_MS = 5000;
export class VisibleClock {
  constructor(now: () => number);
  resume(): void;
  pause(): void;
  take(): number;   // ms since the last take while resumed; one gap counts at most MAX_GAP_MS; a clock that goes back counts 0
}
export class ActiveMeter {
  constructor(now: () => number);   // idle after 120 s without input
  input(): void;
  sample(visible: boolean): void;   // once a second: counts it when visible and not idle
  flush(): number;                  // whole seconds since the last flush, at most 60
}
export function useVisibleClock(running: boolean, onElapsed: (ms: number) => void): void;   // 1 s interval; also takes on hide and unmount
export function useActiveLog(mockId: string, active: boolean): void;   // appends `active` at 60 s, on hide, and on unmount, when 1 s or more
export function MockTimer(props: { stepSpentMs: number; stepBudgetMs: number; totalSpentMs: number; totalBudgetMs: number }): JSX.Element;
```

- **MockTimer:** the step clock reads `2:41 left`, then `1:12 over`; the total reads `12:05 of 45:00`. The over state uses `--bad` text plus the word "over". It is `role="timer"` (not announced every second), with a visually hidden `aria-live="polite"` line that speaks once when the step goes over: "Over time on this step. Carry on when you're ready." Digits use tabular figures so the width doesn't jump. No animation here (Task 16 adds the overtime fade).
- These hooks belong to the mock until Task 19, which swaps them for a shared Lessons hook if one is on `main`.

- [ ] **Step 1: Write the failing tests.**
  - `clock.test.ts`: the `formatClock` cases above. `timerState(4 * 60_000, 5 * 60_000)` is `soon` with 60000 left, `timerState(3 * 60_000, 5 * 60_000)` is `ok`, and `timerState(6 * 60_000, 5 * 60_000)` is `over` with `overMs` 60000.
  - **Review focus 3** in `visible-clock.test.ts` with a fake `now`: 3 s resumed takes 3000; time while paused counts nothing; one 2-hour jump while resumed (a sleeping laptop) counts 5000; `now` going back counts 0, and the next take is normal.
  - `active-meter.test.ts`: 61 visible seconds with input flush 60, then 1; 130 s without input count 120; hidden seconds count 0.
  - `mock-timer.test.tsx` (`createRoot` and `act`, as in `src/shell/use-document-theme.test.tsx`): the over state shows the word "over", and the live line appears once when crossing into over, not again on the next tick.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/mocks/timer`. Expected: FAIL.
- [ ] **Step 3: Implement** the timer modules.
- [ ] **Step 4:** run the same command. Expected: PASS.
- [ ] **Step 5:** commit `feat(mocks): step clock, timer display, and active time`.

#### Task 9: Exercise views (choice, pick, targets, numeric, deep dives)

**Files:**
- Create in `src/features/mocks/exercises/views/`: `types.ts`, `option-list.tsx`, `choice-view.tsx`, `pick-view.tsx`, `targets-view.tsx`, `numeric-view.tsx`, `deep-dives-view.tsx`, `index.ts`, `views.module.css`, `views.test.tsx`; and `src/features/mocks/content-coverage.test.ts`

**Interfaces:**
- Consumes: `Choice` (`@/ui`), `MdText`, the Task 2 and 3 logic, `seededOrder`, and `content` (`@/content`).
- Produces:

```ts
export interface ExerciseViewProps<K extends ExerciseType> {
  exercise: ExerciseOf<K>;
  answer: AnswerOf<K>;
  onChange: (answer: AnswerOf<K>) => void;
  locked: boolean;                 // read-only: after Check, answer shown, or in the debrief
  result: ExerciseResult | null;   // marks and why text; null in Mock mode before the debrief
  seed: string;                    // `${runId}:${stepId}`, for the option order
  idPrefix: string;                // unique per rendering, so Yours and Reference can share a page
}
export type ViewReadyType = Exclude<ExerciseType, 'order' | 'api'>;   // Task 18 drops the Exclude
export const EXERCISE_VIEWS: { [K in ViewReadyType]: ComponentType<ExerciseViewProps<K>> };
export function OptionList(props: {
  options: readonly { id: string; text: string; why: string }[];
  order: readonly string[];
  selected: readonly string[];
  correct: readonly string[] | null;   // null hides marks and whys
  multi: boolean;
  max?: number;
  onToggle: (id: string) => void;
  locked: boolean;
}): JSX.Element;
```

- **Shared:** each exercise renders its prompt (`MdText`) and its parts in a `fieldset` with a `legend`. Options are `Choice` buttons in `seededOrder` order. A `why` is rendered only when `result` is set, under the option it belongs to, with `Choice result` marking it; a right option the learner missed shows `result="right"` while unselected.
- **Pick and targets:** at `max` picks, an unpicked option is `aria-disabled`, and pressing it puts "Pick up to 3. Unpick one first." in a polite live line. Targets shows a number field under each picked option, labelled by the target's `label`, with the unit after it and `inputMode="decimal"`. The field keeps the typed text in local state and sends `parseNumberInput(text)`. Text that doesn't parse shows "Enter a number, like 200 or 1.5k" once the field loses focus.
- **Numeric:** two Choice buttons, "Yes, it changes the design" and "No, the design stays the same". The calculation field, with its unit, appears only after the learner picks Yes, whatever `worthIt.answer` is.
- **Deep dives:** one fieldset per item, with the bottleneck as its legend and one choice each.

- [ ] **Step 1: Write the failing tests** in `views.test.tsx` (`createRoot` and `act`), on the fixture's steps:
  - pick: clicks call `onChange` with the selection; at max, a fourth press changes nothing and the live line has the message; when `locked`, presses do nothing.
  - targets: picking an option shows its number field with the unit; typing `1.5k` sends 1500; typing `abc` sends null and shows the message on blur.
  - numeric: no calculation field before Yes, and none after No, for both `math-yes` and `math-no`.
  - **Review focus 2:** with `result: null`, the rendered `innerHTML` holds none of the exercise's `why` strings; with a result, each picked option's why is there.
  - deep dives: one group per item, and a pick in one doesn't change the other.
  - `content-coverage.test.ts`: for every mock in `content.catalog.mocks` (loaded with `content.loadMock`), every step's exercise type is a key of `EXERCISE_VIEWS`. Until Phase 4, a mock with an `order` or `api` step fails this, so no problem that needs the puzzle can merge early.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/mocks`. Expected: FAIL.
- [ ] **Step 3: Implement** the views, following the approved mockup.
- [ ] **Step 4:** run the same command. Expected: PASS.
- [ ] **Step 5:** commit `feat(mocks): exercise views for choice, pick, targets, numeric, and deep dives`.

#### Task 10: The runner: start screen, step screen, save and resume, and the route

**Files:**
- Create in `src/features/mocks/`: `run/use-mock-run.ts`, `screens/start-screen.tsx`, `screens/step-screen.tsx`, `screens/mock-runner.tsx`, `screens/mock-run-screen.tsx`, `screens/mock-route.tsx`, `screens/screens.module.css`; and `tests/gallery/mock-runner.spec.ts`
- Modify: `app/(learn)/mock/[mock]/page.tsx` (delete its `placeholder.tsx`), `src/features/mocks/testing/mock-lab.tsx`

**Interfaces:**
- Consumes: the Task 5 model and saving, `useView('mocks')` and `append` (`@/store`), `StepProgress`, `Button`, `Kicker` (`@/ui`), `MdBody`, `EXERCISE_VIEWS`, `useVisibleClock`, `useActiveLog`, `content` and `ContentNotFoundError` (`@/content`).
- Produces:

```ts
export function useMockRun(mock: Mock, init: { mode: MockMode; resume: MockRun | null }): {
  state: RunState;
  dispatch: (action: RunAction) => void;   // applies, then appends each savesFor record whose recordKey changed
};
export function MockRunner(props: {
  mock: Mock;
  mode: MockMode;                  // ignored when resume is set: the run keeps its own mode
  resume: MockRun | null;          // continue this run, or null for a new one (runId from crypto.randomUUID())
  onExit: () => void;              // called after the current step is saved
  onDone: (runId: string) => void; // called after mock.done is appended (Task 14)
  explain?: (ctx: { mockId: string; stepId: string }) => ReactNode;   // Task 15
}): JSX.Element;
export function MockRunScreen(props: { mock: Mock; exitHref: string }): JSX.Element;   // start screen, runner, saved
export function MockRoute(props: { mockId: string }): JSX.Element;                     // loads the mock, then MockRunScreen
```

- **Route:** the page keeps `generateStaticParams` from `listMockParams()` and `dynamicParams = false`, renders an `h1` with the mock's title from `content.catalog.mocks`, then `<MockRoute mockId>`. The runner's own headings start at `h2`.
- **Start screen:** the problem (`MdBody`), the two modes as in the mockup, and, when `resumable[mock.id]` exists, Resume (primary) and Start a new run (secondary; the old run stays unfinished and out of history). While the store is starting (`useView` returns undefined), the problem shows with the buttons disabled.
- **Step screen:** the header holds the mode `Kicker`, `StepProgress` (`label="Mock progress"`, one segment per step labelled by its title; `done` when fill isn't `empty`, `now` for the current step, `onJump` dispatching `goto`), and a quiet Exit. Then a closed Problem `<details>`, the step title (`h2`), `MdBody` of the body, and the exercise. The footer has Back (hidden on the first step) and Next, which reads Finish on the last step and dispatches `finish`. Next never waits for an answer.
- **Saving:** `useMockRun` appends `eventFor` for each index from `savesFor`, skipping a step whose `recordKey` matches what it last appended. It appends step 0 at the start of a new run. On `pagehide` and on `visibilitychange` to hidden it appends the current step if its key changed. `useVisibleClock` runs in the steps phase and dispatches `tick`; `useActiveLog` runs while the screen is visible.
- **Focus:** after a step change, focus moves to the step title (`tabindex="-1"`, `preventScroll`) and the page scrolls to the top.
- **Debrief placeholder:** until Task 14, the debrief phase renders only `<h2>Debrief</h2>`.

- [ ] **Step 1: Write the failing e2e tests** in `mock-runner.spec.ts`, on `/dev/mock-lab`, all 6 projects. Wait for the store as `tests/e2e/store.spec.ts` does.
  - **Start:** Practice opens `needs`; the progress bar has 7 segments, and no visible text gives the step count.
  - **Resume:** pick two options in `needs`, press Next, type a value in `qualities`, reload. Resume shows; pressing it opens `qualities` with the value kept, and `needs` still has its two picks.
  - **Saved on hide:** answer `shape` without pressing Next, fire `visibilitychange` (hidden) and `pagehide`, reload, Resume: the answer is there.
  - **Free movement:** jumping to the last segment works with nothing answered, and Finish reaches the debrief placeholder.
  - **Review focus 5:** a double click on Next moves one step per click, and `query('mocks')` gives a `current` equal to the visible step.
  - **New run:** Start a new run opens `needs` empty, and `resumable` names the new run.
  - **Exit:** goes to `exitHref`, and the run is resumable.
  - **No network:** after `waitForLoadState('networkidle')`, a full pass through every step makes no request.
  - **Text at 200%** (phone projects): with `html { font-size: 32px }`, `scrollWidth <= innerWidth` on every step, and Next is reachable by scrolling.
  - **Keyboard** (desktop): the whole pass works with Tab, Space, Enter, and arrow keys, and focus lands on the step title after each Next.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- mock-runner`. Expected: FAIL.
- [ ] **Step 3: Implement** the hook and screens, wire the route and the lab, and follow the approved mockup.
- [ ] **Step 4:** run the same command, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test routes`. Expected: PASS.
- [ ] **Step 5:** commit `feat(mocks): step runner with save and resume`.

#### Task 11: Practice mode: hints and feedback

**Files:**
- Create: `src/features/mocks/screens/feedback-copy.ts`, `feedback-copy.test.ts`, `tests/gallery/mock-practice.spec.ts`
- Modify: `src/features/mocks/screens/step-screen.tsx`, `screens.module.css`

**Interfaces:**
- Consumes: `HintControl`, `FeedbackDialog`, `Button` (`@/ui`), `MODES`, `checkExercise`.
- Produces: `feedbackCopy(result: ExerciseResult): { tone: 'ok' | 'bad'; title: string; message: string }`:
  - right: `ok`, "Nice.", "Each part holds up. The reasons are under your answer."
  - partly: `bad`, "Partly there.", "Some of it holds up. Check the marks under your answer."
  - wrong: `bad`, "Not quite.", "The marks under your answer say why."

- **Hints:** `HintControl` gets the step's `hints`, the `level` from state, `onRequest` dispatching `hint`, and `answerNote` "The answer is filled in. Read why each part holds up, then move on." It's `hidden` once the step is checked.
- **Check:** a primary Check button shows while the step is unlocked, enabled at fill `complete`. It dispatches `check` and opens `FeedbackDialog` with `feedbackCopy`, `actionLabel` "Continue" (the next step, or the debrief from the last), and `onDismiss` closing it so the marks can be read. Next stays as a secondary button.
- **Marks:** after Check or at hint level 3, the exercise gets `result = checkExercise(...)` and `locked`.

- [ ] **Step 1: Write the failing tests.** `feedback-copy.test.ts`: each verdict's tone and title. `mock-practice.spec.ts`, all 6 projects, on the lab in Practice:
  - Check is disabled until `needs` has 3 picks.
  - Check with one wrong pick opens the dialog titled "Partly there."; Esc closes it without moving on; the wrong pick's name includes "Your answer, not right", and its why is visible.
  - Continue opens `qualities`.
  - Three hint presses on `qualities` show Hint 1, Hint 2, then the answer filled in and locked, and `query('mocks')` has `hintLevel` 3 for that step.
  - After a reload and Resume, the checked step is still locked with its marks.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/mocks/screens && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- mock-practice`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** run the same commands. Expected: PASS.
- [ ] **Step 5:** commit `feat(mocks): practice mode hints and feedback`.

#### Task 12: Mock mode: the timer and no feedback

**Files:**
- Create: `tests/gallery/mock-mode.spec.ts`
- Modify: `src/features/mocks/screens/step-screen.tsx`, `screens.module.css`

**Interfaces:**
- Consumes: `MockTimer` (Task 8) and `MODES`.
- Produces: no new exports. In Mock mode the step screen shows `MockTimer` in the header and no HintControl, Check button, FeedbackDialog, or marks, and exercises get `result: null` until the debrief.

- [ ] **Step 1: Write the failing tests** in `mock-mode.spec.ts`, all 6 projects, on the lab in Mock mode:
  - The timer shows on every step, and there's no "Need a hint?" and no Check button.
  - **Review focus 2:** on every step, after answering it, `main.innerHTML` holds none of the fixture's option `why`, target `why`, `worthIt.why`, `working`, hint, or rubric strings.
  - **Overtime:** with `page.clock.install()`, running `needs` past 5 minutes shows "over", Next still works, and the polite line is read once.
  - **Hidden time:** time while the page is hidden (a faked `visibilityState` and `visibilitychange`, with `page.clock`) doesn't add to the step clock.
  - **Resume:** the step clock continues from the saved `spentMs` after a reload.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- mock-mode`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** run the same command. Expected: PASS.
- [ ] **Step 5:** commit `feat(mocks): mock mode with a soft timer and no feedback`.

#### Task 13: The mock list

**Files:**
- Create: `src/features/mocks/screens/mock-list.tsx`, `mock-list.module.css`, `tests/gallery/mock-list.spec.ts`
- Modify: `app/(learn)/mock/page.tsx` (delete its `placeholder.tsx`), `src/features/mocks/testing/mock-lab.tsx`

**Interfaces:**
- Consumes: `MockSummary` (with `summary`), `useView('mocks')`, `Card`, `ResumeBar`, `ButtonLink` (`@/ui`).
- Produces: `MockList(props: { mocks: readonly MockSummary[]; hrefFor: (mockId: string) => string }): JSX.Element`. System design mocks come first, then the other kinds, in catalog order. Each shows its title, its summary, a ResumeBar (kicker: the mode, title: the mock, action "Resume") when it has an open run, and an Open link to the start screen. With no mocks it says "Mock interviews are on their way." The page keeps its `<h1>Mock interviews</h1>`.

- [ ] **Step 1: Write the failing tests** in `mock-list.spec.ts`, on `/dev/mock-lab/list`, all 6 projects: the fixture shows with its summary and no minutes or step count; after starting a run on `/dev/mock-lab` and coming back, the Resume bar shows the mode; Open goes to the start screen.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- mock-list`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** run the same command, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test routes`. Expected: PASS.
- [ ] **Step 5:** commit `feat(mocks): mock list with resume`.

#### Phase 2 wrap-up

- [ ] The Phase 1 wrap-up steps (rebase, `verify` through a Haiku subagent, tracker and PROGRESS, PR, message the lead). The hand-off names Review focus 2, 3, and 5 as what to try to break.

### Phase 3: Debrief, history, and motion

#### Task 14: Debrief and rubric

**Files:**
- Create: `src/features/mocks/screens/debrief.tsx`, `debrief.module.css`, `tests/gallery/mock-debrief.spec.ts`
- Modify: `mock-runner.tsx`, `mock-run-screen.tsx`

**Interfaces:**
- Consumes: `summarizeRun`, `revealAnswer`, `checkExercise`, `EXERCISE_VIEWS`, `mockDoneEvent`, `formatClock`, `MdBody`, `Card`, `Button` (`@/ui`).
- Produces: `Debrief(props: { mock: Mock; state: RunState; dispatch: (action: RunAction) => void; onSaved: (runId: string) => void }): JSX.Element`.

- **Order:**
  1. An `h2` "Debrief".
  2. "What to look at again": the misses, each with its title, the outcome in words ("Not quite", "Partly there", "Skipped", "Answer shown"), the whys of its failed notes, and "Go back to this step" (dispatches `reopen`).
  3. Every step: Yours (its view, locked, with its `result`) next to Reference (the same view with `revealAnswer`, locked, with that result), side by side at 900px and wider, stacked below.
  4. "Reference design": `MdBody` of `mock.reference`, when there is one.
- **Rubric:** under each step, a `radiogroup` named "Score this step" with three radios labelled 1, 2, and 3 plus the step's rubric text. A choice dispatches `score`, which saves it. In Mock mode each step also shows its time ("4:05 of 5:00", or "1:12 over"), and the top shows the total.
- **Save scores** is enabled once every step is scored. It appends `mockDoneEvent`, then shows "Scores saved." with Back to mocks, or calls `onDone` when embedded.
- The reference renders only after Finish, so Mock mode still shows nothing before the debrief.

- [ ] **Step 1: Write the failing tests** in `mock-debrief.spec.ts`, all 6 projects:
  - Practice with one wrong step and one skipped step: both are under "What to look at again" in step order, with their whys, and "Go back to this step" opens the step.
  - Mock mode: the debrief is the first place marks and whys show, and each step shows its time.
  - Save scores stays disabled until all 7 steps are scored. After saving, `query('mocks')` has one history entry with those scores, and `resumable` no longer has the mock.
  - A reload in the debrief before saving returns to it with the scores kept.
  - At 900px and wider, Yours and Reference sit side by side; on phones they stack.
  - Each radio group has its accessible name, and the arrow keys move within it.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- mock-debrief`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** run the same command. Expected: PASS.
- [ ] **Step 5:** commit `feat(mocks): debrief with reference answers and the self-score rubric`.

#### Task 15: History and the embeddable runner

**Files:**
- Create: `src/features/mocks/screens/history.tsx`, `src/features/mocks/index.ts`, `tests/gallery/mock-history.spec.ts`
- Modify: `mock-list.tsx`, `start-screen.tsx`, `mock-runner.tsx`, `mock-lab.tsx` (the `embed` screen: `MockRunner` alone, with counters for `onExit` and `onDone` and an `explain` slot that renders a test button)

**Interfaces:**
- Consumes: `MocksView['history']`.
- Produces:
  - `History(props: { entries: readonly MockHistoryEntry[] }): JSX.Element`: newest first; each row has the local date (`Intl.DateTimeFormat` with `dateStyle: 'medium'`), the mode, and the average ("2.4 of 3"), with a `<details>` listing each step's title and score. With no entries it renders nothing. The mock list shows each mock's history, and so does the start screen.
  - `src/features/mocks/index.ts` exports `MockRunner`, `MockList`, `MockRoute`, `MODES`, and the types `MockMode` and `RunState`. The lesson player's workshop step imports only from `@/features/mocks`, and "finishing the tool" is `onDone`.
  - `explain` renders under the exercise once the step has an answer, in both modes. `behavioral-and-readiness` passes its recorder there later.

- [ ] **Step 1: Write the failing tests** in `mock-history.spec.ts`: after two saved runs (one per mode), the list and the start screen show both, newest first, with their modes and averages. On `/dev/mock-lab/embed`, Exit calls `onExit` once, Save calls `onDone` with the run ID, and the `explain` button shows only once the step has an answer.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- mock-history`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** run the same command. Expected: PASS.
- [ ] **Step 5:** commit `feat(mocks): run history and the embeddable runner`.

#### Task 16: Motion

Waits on design-system Task 12.

**Files:**
- Create: `src/features/mocks/motion.ts`, `motion.test.ts`, `tests/gallery/mock-motion.spec.ts`
- Modify: `step-screen.tsx`, `mock-timer.tsx`, `debrief.tsx`

**Interfaces:**
- Consumes: `motion`, `playMotion`, `useReducedMotion` (`@/ui`), and the approved prototype from Task 6.
- Produces:

```ts
export type StepDirection = 'forward' | 'back';
export function stepEnter(direction: StepDirection): { keyframes: Keyframe[]; reduced: Keyframe[]; duration: number; easing: string };
  // translateX(+12px forward, -12px back) at opacity 0, to none; duration motion.duration.quick, easing motion.easing.out
export function playStepEnter(el: Element, direction: StepDirection, reduced: boolean): Animation;  // cancels the element's running step animation first
export function playDebrief(groups: readonly Element[], reduced: boolean): Animation[];  // in order, each delayed index * DEBRIEF_STAGGER_MS; the first 6 only
export const DEBRIEF_STAGGER_MS: number;   // the approved value, written in terms of a motion token
```

- Moving between steps animates the step body only; the header and footer stay still. Forward comes in from the right, back from the left.
- The timer's overtime badge plays `fade-in` once when it appears. The digits never animate.
- The debrief brings in the misses, then each Yours and Reference pair (Yours first), up to 6 groups; anything after that appears at once. Reduced motion makes each an opacity fade with no stagger.
- Nothing else in the runner animates. If the approved values need a new motion token, raise it with the lead as a design-system change instead of adding a local timing.

- [ ] **Step 1: Write the failing tests.**
  - `motion.test.ts`: `stepEnter` keyframes animate only `transform` and `opacity`, `reduced` only `opacity`, and the duration and easing equal the tokens. No CSS file under `src/features/mocks` sets a `transition` or `animation` with a literal time.
  - `mock-motion.spec.ts`: after Next, the step body has one running Animation lasting `motion.duration.quick`, and two quick Nexts leave at most one. With `reducedMotion: 'reduce'`, every Animation from `document.getAnimations()` during a step change and the debrief has opacity-only keyframes. **Still controls:** a choice tap, a hint press, typing in a number field, and a timer tick start no Animation.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/mocks/motion && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- mock-motion`. Expected: FAIL.
- [ ] **Step 3: Implement**, with the `animate` skill for the step change and `choreograph` for the debrief.
- [ ] **Step 4:** run the same commands. Expected: PASS.
- [ ] **Step 5: Motion pass.** Run `find-animation-opportunities` on `src/features/mocks`, apply what it accepts with the motion tokens only, and record here what it rejected and why. Use `remove-animations` if anything feels heavy. With `animation-performance`, check a phone-size viewport in Chrome DevTools: no frame over 50 ms during a step change or the debrief.
- [ ] **Step 6:** commit `feat(mocks): motion between steps, on overtime, and in the debrief`.

#### Task 17: Sweep

**Files:**
- Create: `tests/gallery/mock-sweep.spec.ts`
- Modify: whatever the checks below turn up.

- [ ] **Step 1: Write the test** `mock-sweep.spec.ts`. In the phone projects with `html { font-size: 32px }`, on the start screen, every step, and the debrief, in both modes: `scrollWidth <= innerWidth`, and no button or link has `scrollWidth > clientWidth + 1`. Run it and fix what fails.
- [ ] **Step 2: Try to break it** with the `break-ui` skill on the step screen and the debrief: a 60-character step title, a 300-character option, 10 options, a long unit, a long summary. Fix what breaks.
- [ ] **Step 3: Hands-on check** with Playwright MCP (headed, as `CLAUDE.md` sets up): phone and desktop, light and dark, reduced motion, and keyboard only, through a full Practice run and a full Mock run on the lab. Screenshots go to `/tmp/swk-shots`.
- [ ] **Step 4:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- mock-`. Expected: PASS. Commit `polish(mocks): text scaling and worst-case content fixes`.

#### Phase 3 wrap-up

- [ ] The Phase 1 wrap-up steps. The hand-off names Review focus 1 and 2 and the motion checks as what to try to break. Once merged, mark the guided mock as on `main` in `docs/mock-interviews/PROGRESS.md` (Hand-offs) and tell the lead it's ready for the lesson player's workshop step.

### Phase 4: Puzzle-backed steps (waiting on Lessons)

Starts when Lessons has merged the puzzle and hint flow (`puzzles-and-hints`) and the quiz runner's question view (`daily-quiz`). Their interfaces aren't planned yet. Before dispatching, the orchestrator fills in the Consumes lines below from their merged plans, and has the plan revised (Opus 5.5, high effort) if that changes a task's shape.

#### Task 18: Order and API views on the Lessons puzzle

**Files:**
- Create: `src/features/mocks/exercises/views/order-view.tsx`, `api-view.tsx`, their tests, and `tests/gallery/mock-puzzle.spec.ts`
- Modify: `views/index.ts` (drop the `Exclude`, so `EXERCISE_VIEWS` covers every type), `src/features/mocks/testing/fixture-mock.ts` (add an `api` step `routes` with two endpoints and an `order` step `flow`, rebalancing minutes to 45)

**Interfaces:**
- Consumes: the Lessons puzzle component, used controlled: the placed order in, changes out, a locked state, and the highlighted block from `checkOrder`. Write its name and props here.
- Produces: `OrderView: ComponentType<ExerciseViewProps<'order'>>` and `ApiView: ComponentType<ExerciseViewProps<'api'>>`. ApiView shows one puzzle per endpoint, labelled by its puzzle prompt. In Mock mode no block is highlighted.

- [ ] **Step 1: Write the failing tests:** the lab's `routes` and `flow` solve by pointer, touch, and keyboard; in Practice a wrong order highlights the broken block and shows its why after Check; in Mock mode nothing is highlighted and `main.innerHTML` holds no rule `why`; a reload keeps the placed blocks; `content-coverage.test.ts` accepts a mock with `order` and `api` steps.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/mocks && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- mock-`. Expected: FAIL.
- [ ] **Step 3: Implement.**
- [ ] **Step 4:** run the same commands. Expected: PASS.
- [ ] **Step 5:** commit `feat(mocks): order and api steps on the shared puzzle`.

#### Task 19: Adopt the shared Lessons pieces

**Files:** whatever each swap touches.

For each piece, check `main`. If it's there and fits, switch to it and delete the mock's own version. If it doesn't fit, record why here and keep the mock's.
- [ ] The hint flow from `puzzles-and-hints`, in place of the mock's own hint level handling. The mock still logs `hintLevel` in `mock.step`.
- [ ] The lesson player's markdown renderer, in place of `MdBody` and `MdText`.
- [ ] A shared active-time hook, in place of `useActiveLog`.
- [ ] The quiz runner's question view for `choice` steps, if it takes a locked state and hidden marks.
- [ ] Swek's pose in the feedback dialog's `art` slot, if the lesson player exposes one.
- [ ] `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/mocks && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- mock-`. Expected: PASS. Commit `refactor(mocks): use the shared lesson pieces`.

#### Phase 4 wrap-up

- [ ] The Phase 1 wrap-up steps.

### Phase 5: Milestone 4 problems

Every problem task follows this recipe, so each task lists only what's particular to it.

**Problem recipe:**
- **Steps** (ID, type, minutes; my call, adding up to 45): `requirements` (pick, 3 of about 10, 4), `qualities` (targets, 3 to 5 of about 8, 4), `estimates` (numeric, 3), `entities` (pick with distractors, 2), `api` (api, 2 to 4 endpoints, 5), `data-flow` (order, only for data-processing problems, 2), `design` (high-level design, 13, or 15 without `data-flow`), and `deep-dives` (deep dives, 2 to 4 bottlenecks, 12). Every step has a body, two hints, and a rubric. The mock has a summary, the problem, a reference design, and at least 3 public `https` sources.
- **The `design` step** (my call): until the design board's exercise type lands, it's a `choice` between two or three described designs and their trade-offs. `design-board` swaps the exercise under the same step ID, and older answers drop on resume (Task 5).
- **Writing:** original throughout. Frameworks and common knowledge are fine; sentences, problem framings, numbers, and diagrams from Hello Interview, LeetCode, course books, or other prep sites are not. The right option is never the longest by habit.
- **Fact-check:** a separate reviewer subagent (Sonnet 5.5, medium effort) checks every claim, number, tolerance, target range, puzzle rule, and `why` against public sources, fills in `sources`, and lists what it changed. Record the list under the task.
- **IDs and checks:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run content:lock`, commit `content/released-ids.txt` with the mock, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run content:check`. `tests/e2e/mock-problems.spec.ts` (Task 20) covers each new mock by itself.
- **(user):** the user runs the problem in both modes and approves it. Record it under the task.

#### Task 20: URL shortener, end to end

**Files:**
- Create: `content/mocks/url-shortener.yaml`, `tests/e2e/mock-problems.spec.ts`, `tests/e2e/mock-url-shortener.spec.ts`
- Modify: `content/released-ids.txt`

**Content:** redirects far outnumber new links; making short codes (a counter in base62 versus hashing, and collisions); 301 versus 302 and what each does to caching and counting; the read path through a cache. The math is worth it (storage over years, and the read rate). Endpoints: create a link, follow it, delete one. Deep dives: one very hot link, code collisions, and counting clicks without slowing redirects.

- [ ] **Step 1: Write the failing tests.**
  - `mock-problems.spec.ts`, for every mock in `tests/e2e/route-list.ts`, all 6 projects: a Practice run that shows the answer on every step, scores every step 3, and saves leaves no misses and one history entry; a Mock run that skips every step lists every step as skipped.
  - `mock-url-shortener.spec.ts`: a Mock run with real answers; a reload mid-run that resumes on the same step with answers kept; and, after one online visit with the service worker ready, the whole run offline (`context.setOffline(true)`) through Save.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test mock-`. Expected: FAIL (no mock yet).
- [ ] **Step 3: Write the mock** by the recipe, run the fact-check, and lock the IDs.
- [ ] **Step 4:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run content:check`, then the Step 2 command. Expected: PASS.
- [ ] **Step 5 (user):** the user's run-through and approval.
- [ ] **Step 6:** commit `content(mocks): URL shortener system design mock`.

#### Task 21: Social news feed

**Files:** create `content/mocks/news-feed.yaml`; modify `content/released-ids.txt`.

**Content:** a follow graph with a long tail and a few huge accounts, and the feed read path. Deep dives: fan-out on write versus on read, and the mix for very large accounts; keeping a ranked feed fresh; paging that never skips or repeats a post.

- [ ] Write the mock by the recipe, fact-check, lock the IDs, run `content:check` and `npx playwright test mock-problems` (with the registry prefix, after `npm run build`), get the user's approval, and commit `content(mocks): social news feed system design mock`.

#### Task 22: Document Q&A bot

**Files:** create `content/mocks/document-qa-bot.yaml`; modify `content/released-ids.txt`.

**Content:** includes `data-flow`: upload, extract text, chunk, embed, and index, in order. The design includes the LLM API, an embedding service, and a vector database. Deep dives: chunk size and overlap, measuring retrieval quality, cost and latency per question, keeping answers grounded and citing their documents, and document access control.

- [ ] As in Task 21. Commit `content(mocks): document Q&A bot system design mock`.

#### Phase 5 wrap-up

- [ ] Run `find-animation-opportunities` on `src/features/mocks` once more (no new motion is expected) and record the result. Then the Phase 1 wrap-up steps.

### Phase 6: Milestone 5 problems

Each task follows the problem recipe and the steps of Task 21, and modifies `content/released-ids.txt`.

#### Task 23: Rate limiter

**Files:** create `content/mocks/rate-limiter.yaml`.

**Content:** where the limiter sits (the gateway or each service), token bucket versus fixed and sliding windows, sharing counts across instances, and failing open versus closed. The estimates step may honestly be "no, the math doesn't change the design".

- [ ] As in Task 21. Commit `content(mocks): rate limiter system design mock`.

#### Task 24: Chat app

**Files:** create `content/mocks/chat-app.yaml`.

**Content:** one-to-one and group messages, delivery and read receipts, presence, order within a conversation, long-lived connections and reconnecting, and delivery to a device that was offline.

- [ ] As in Task 21. Commit `content(mocks): chat app system design mock`.

#### Task 25: Payment system

**Files:** create `content/mocks/payment-system.yaml`.

**Content:** idempotency keys, a double-entry ledger, calling an outside payment provider with retries and webhooks, reconciliation, and why "exactly once" is built from at-least-once delivery plus deduplication.

- [ ] As in Task 21. Commit `content(mocks): payment system design mock`.

#### Phase 6 wrap-up

- [ ] The Phase 1 wrap-up steps. When merged, mark System design mock done in `docs/mock-interviews/PROGRESS.md`.

## Tracker

One PR per phase. Tick a task when it's committed on the branch, and a phase when its PR is merged.

**Phase 1: Contracts and mockup** (waits on nothing)
- [x] Task 1: Exercise types in the content schema
- [ ] Task 2: Exercise logic, part 1 (choice, pick, targets, deep dives)
- [ ] Task 3: Exercise logic, part 2 (numeric, order, api) and the registry
- [x] Task 4: The `mocks` store view
- [ ] Task 5: Run model, saving, and the debrief summary
- [x] Task 6: Mockup approved (by the lead as proxy, 2026-12-15)
- [ ] Phase 1 PR merged

**Phase 2: Step runner and modes** (waits on design-system Tasks 2 to 10, content-format Task 10, and Task 6)
- [ ] Task 7: Lab page, step body markdown, and the UI contract
- [ ] Task 8: Clock, timer, and active time
- [ ] Task 9: Exercise views (choice, pick, targets, numeric, deep dives)
- [ ] Task 10: The runner: start screen, step screen, save and resume, and the route
- [ ] Task 11: Practice mode: hints and feedback
- [ ] Task 12: Mock mode: the timer and no feedback
- [ ] Task 13: The mock list
- [ ] Phase 2 PR merged

**Phase 3: Debrief, history, and motion** (Task 16 waits on design-system Task 12)
- [ ] Task 14: Debrief and rubric
- [ ] Task 15: History and the embeddable runner (the guided mock hand-off)
- [ ] Task 16: Motion
- [ ] Motion pass done (`find-animation-opportunities`, reduced motion checked)
- [ ] Task 17: Sweep
- [ ] Phase 3 PR merged

**Phase 4: Puzzle-backed steps** (waiting on Lessons: the puzzle, the hint flow, and the quiz question view)
- [ ] Task 18: Order and API views on the Lessons puzzle
- [ ] Task 19: Adopt the shared Lessons pieces
- [ ] Phase 4 PR merged

**Phase 5: Milestone 4 problems** (waits on Phase 4 and app-shell Task 5)
- [ ] Task 20: URL shortener
- [ ] Task 21: News feed
- [ ] Task 22: Document Q&A bot
- [ ] Phase 5 PR merged

**Phase 6: Milestone 5 problems**
- [ ] Task 23: Rate limiter
- [ ] Task 24: Chat app
- [ ] Task 25: Payment system
- [ ] Phase 6 PR merged
