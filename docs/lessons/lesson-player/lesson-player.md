# Lesson player

Part of **Lessons**. The screen that runs a lesson. Approved design: `docs/design/explorations/06-lesson.html` (phone and desktop in `06-preview.html`). Depends on the content format, local store, design system, and voxel engine.

## Spec

### Steps

| Kind | What the learner does |
| --- | --- |
| Hook | reads an everyday analogy with its figure |
| Explain | reads the concept, with a figure (a lesson usually has two or three) |
| See it | looks at a voxel or flat scene with labels printed on the blocks |
| Check | answers a question (multiple choice, true or false, or matching); the answer is final |
| Build | solves a block puzzle (see `puzzles-and-hints`) |
| Worked example | reads the solution in Pseudo, Python, JavaScript, or Go tabs |
| Probe | reads an interviewer's question, thinks, reveals a model answer, then rates themselves Missed it, Partly, or Nailed it |
| Rule of thumb | reads the rule, which is saved to the cheat sheet, plus the lesson's common questions |
| Workshop | uses a built-in tool: a guided mock, the story builder, or the research checklist (System Design designs, Behavioral, Interview Readiness) |
| Again | the variant of a missed check, shown once at the end |

### Behavior

- One step per screen, with Back and Next and a step progress bar. No time or step-count meta line.
- **Free movement (the user's decision):** an Exit button is always there, saves the place, and goes back to where the learner came from. Tapping the progress bar jumps to any step. **(my call)**
- Next on a Check or Build step waits for an answer, or for "Skip for now." **(my call)**
- **When a lesson counts as built:** on reaching the finish screen. Skipped checks and puzzles go into that lesson's first review. **(my call)**
- **Feedback:** check and puzzle results open in the feedback modal with Swek (on a built block when right, on an empty lot when not).
  - A check answer is final: Continue.
  - A wrong puzzle keeps the blocks in place, highlights the problem block, and offers Try again.
  - Esc or tapping the backdrop closes the modal without moving on.
  - A wrong answer can show the retry-success line (see `progress-stats`).
- **Missed checks:** a missed check adds an Again step at the end, using its variant. Missing it again sends it to the review deck.
- **Probes:** Missed it and Partly send the probe to the next review. Nailed it doesn't.
- **Saving:** every step change appends `lesson.step`. Leaving and coming back resumes on the same step (by step ID, so content edits don't break it), with answers kept. Visible time on the lesson is logged as `active` for the streak and the stats.
- **Finish screen:**
  - the "Lesson built" heading, the lesson title, the unit's island with the new building and Swek, the review note ("Floor 1 is up. Your first review comes back tomorrow."), and the unit count ("Hash Maps: 3 of 3 built")
  - then Back to path
  - it always opens scrolled to the top
- **Replaying a built lesson** (Practice) runs the same steps without changing mastery, though answers still feed review signals. **(my call)**

## Acceptance

- The reference lesson plays end to end on phone and desktop, in both themes, offline, and by keyboard only.
- Closing the tab mid-lesson and reopening resumes on the same step.
- A missed check produces exactly one Again step.
- Playwright covers each step kind, the modal behaviors, resume, the Again step, and the finish screen.

## Motion

Moving between steps, the feedback sheet, the Again step arriving, and the finish screen sequence: the building rises, Swek lands, then the text appears (`choreograph`). Before the PR, run `find-animation-opportunities` on the feature and settle what it finds. Everything respects reduced motion (see the motion rules in `foundation/design-system`).

## Left to the builder

Component structure, step transition animation (if any; respects reduced motion), and markdown rendering.

## Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** the screen that plays a lesson: every step kind, free movement with gating and Skip, the feedback modal, the Again step, saving and resuming through the event log, Practice replays, and the finish screen.

**Architecture:**
- Pure modules decide everything that can be decided without a screen: the step list (with Again steps), where to resume, what the primary button does, and how results merge. They are tested in Vitest.
- Results of the first run come from a new store view, `lessonRuns`, derived from `lesson.check`, `lesson.puzzle`, `lesson.probe`, and `lesson.done`. Unfinished UI state (a pick before Check, a puzzle's order, hint levels, a revealed probe, the See it frame, and a Practice run's results) lives in a per-lesson draft in the store's `ext.*` meta, which isn't synced.
- `LessonPlayer` reads and writes only through a small `LessonIO` interface. The app passes the real store, and tests and the lab pass an in-memory version that runs the same view code. So everything can be built and tested before content-format Task 10 and the real lesson exist.
- Path home's island scene and Swek poses come in through two placeholder components (`FinishScene`, `FeedbackArt`) that Task 15 swaps.

**Tech stack:** as in puzzles-and-hints. No new dependencies.

**Spec:** this document, `docs/design/explorations/06-lesson.html` and `06-preview.html`, `docs/content/content-format/content-format.md` (the lesson schema, markdown subset, figure placement, resuming after content changes), `docs/foundation/local-store/local-store.md` (events, views, meta), `docs/foundation/design-system/design-system.md` (Sheet, FeedbackDialog, Tabs, StepProgress, Choice, Card, Kicker, Button, motion), `docs/lessons/puzzles-and-hints/puzzles-and-hints.md`, `docs/path-home/swek/swek.md`, and `CLAUDE.md`.

**What it builds on:**
- On `main` now: the content types, schemas, markdown parser, `FigureView`, and `createContentApi` (`src/content`), the store with `useView`, `getMeta`, and `setMeta`, the `lessons` and `prefs` views (`src/store`), and design-system Tasks 1 to 10 (`src/ui`: `Button`, `ButtonLink`, `Kicker`, `Choice`, `Card`, `Sheet`, `FeedbackDialog` (its `message` and `note` are plain strings), `Tabs`, `StepProgress`, `HintControl`, the tokens, `.visually-hidden`, and the gallery build).
- Not on `main` yet, and which tasks need it:
  - puzzles-and-hints Tasks 2 to 7 (this branch, built first): Tasks 2, 8, and 9.
  - content-format Task 10 (`content` from `@/content`, `useLessonFigures`): Task 13. Content-format Task 9 (the real lesson): Task 14.
  - app-shell Task 5 (offline): the offline case in Task 14.
  - Path home's island scene and Swek poses: Task 15.
  - design-system Task 12 (motion tokens) and voxel-engine Task 7 (`riseIn`): Task 16.

### Global constraints

Everything in the puzzles-and-hints Global constraints applies, plus:

- **IDs in events:** `lesson` is the lesson ID. `stepId` is the content step ID, or `<checkId>:again` for an Again step (a colon can't appear in a content ID, so they never collide). `stepKind` is the content kind, or `'again'`. `checkId` is the check step's ID, `puzzleId` the build step's ID, and `probeId` the probe step's ID. The rule ID in `heuristic.saved` is the rule step's ID.
- **First run and Practice:** the first run is a lesson's events up to and including its first `lesson.done`. A lesson with a `lesson.done` opens in Practice. Practice appends the same events (so review can read them later) but never a second `lesson.done`, and keeps its results in the draft.
- **The lesson screen has no app nav** (`06-lesson.html` is a full screen). Task 13 moves the route into its own route group.
- **No streak count or theme toggle in the lesson header** for the MVP. The streak feature (Milestone 2) adds the count.
- **Exact copy** is `LESSON_COPY` in Task 7. Nothing else on screen is hard-coded.

### Review focus

1. **Content changed under a lesson in progress** (the last step ID removed, or a missed check removed while its Again step was pending): expected that it resumes on the first step not seen yet, the removed check's Again step is gone, and nothing throws. (Task 3 test)
2. **A double Check press, or the same lesson open in two tabs:** expected exactly one result per check (the first answer wins in `lessonRuns`), one `lesson.check` from a double press, and no skipped step. (Task 2 and Task 8 tests)
3. **A reload with the feedback modal open after a wrong answer:** expected that the answer stays final, the step shows the marks and Continue, and exactly one Again step is there. (Task 8 test)
4. **The store failing** (`append` rejects with `quota` or `unavailable`): expected that the lesson still plays to the end from this session's results, with a quiet status line, and no uncaught error. (Task 8 test)
5. **Practice replay of a built lesson:** expected no second `lesson.done`, no first-run answers filled in, and Again steps only from Practice misses. (Task 11 test)
6. **Keyboard only:** expected that each step change moves focus to its heading, and closing the modal returns focus to the button that opened it. (Task 12 test)

### File structure

```
src/store/views/lesson-runs.ts          lessonRuns view (added to VIEWS)
src/features/lesson/run.ts              PlayerStep, buildSteps, startIndex, stepGate, primaryAction, showSkip, mergeResults
src/features/lesson/io.ts               LessonIO, storeIO, LessonIOProvider, useLessonIO
src/features/lesson/memory-io.ts        createMemoryIO (tests and the lab)
src/features/lesson/draft.ts            LessonDraft, parseDraft, draftKey, createDraftSaver
src/features/lesson/copy.ts             LESSON_COPY, stepLabel, hookKicker
src/features/lesson/player.tsx          LessonPlayer (+ player.module.css)
src/features/lesson/steps/              reading-step, see-step, rule-step, workshop-step, check-step, build-step, example-step, probe-step (.tsx)
src/features/lesson/finish.tsx          FinishScreen
src/features/lesson/seams.tsx           FinishScene, FeedbackArt (placeholders until Path home, Task 15)
src/features/lesson/feedback.tsx        FeedbackSheet: FeedbackDialog with Swek's pose (reused by review and quizzes)
src/features/lesson/lesson-route.tsx    LessonRoute, exitTarget
src/features/lesson/testing/fixture-lesson.ts, fixture-figures.tsx
src/features/lesson/dev/lesson-lab.tsx  app/dev/lesson/page.gallery.tsx
src/features/links.ts                   lessonHref
src/features/md/md.tsx                  MdBody, MdInline, hasFigureLine
src/features/questions/                 shuffle.ts, grade.ts, question-view.tsx (+ .module.css)
src/features/activity/                  active-timer.ts, use-active-time.ts
app/(lesson)/layout.tsx, app/(lesson)/learn/[course]/[unit]/[lesson]/page.tsx, app/(learn)/layout.tsx
tests/gallery/lesson-lab.spec.ts, tests/e2e/lesson.spec.ts, tests/gallery/lesson-motion.spec.ts
docs/design/explorations/21-lesson-additions.html
```

### Task 1: Mockup of the lesson additions (mockup approval needed)

`06-lesson.html` is approved, but the spec and this plan change or add these visible parts.

**Files:** create `docs/design/explorations/21-lesson-additions.html`.

- [x] **Step 1: Build the mockup** on the design-system Task 1 token values, in a phone frame (390 wide) and a desktop frame, with a light and dark switch. Show the approved 06 version next to each change where one exists:
  - **Header and footer:** Exit, the step bar, no streak or theme toggle. The footer has Back (secondary), the status line, Skip for now (quiet, on an unanswered Check, Build, or Again), and the primary button.
  - **Kickers:** "Explain" without "· 1 of 2", since `CLAUDE.md` rules out step-count meta lines (recommended), next to the approved one. The Hook keeps "Hash Maps · Lesson 3 of 3", which is the lesson's place in its unit.
  - **See it stepper:** "Previous" and "Next", so they don't read like the footer's Back.
  - **Check in true or false and matching**, before and after Check: right, wrong, the wrong pairs with their right match shown, the revealed answer, and the hints under the question.
  - **Probe:** the "A strong answer covers" list, the rating chips with one selected, and both confirmation lines.
  - **Rule step:** "Saved to your cheat sheet" with an "Open cheat sheet" link, replacing the Save button (the spec saves automatically).
  - **The finish screen in Practice:** "Practice done" and the Practice note.
  - **The status line** when progress can't be saved, and the **Workshop placeholder** card.
- [x] **Step 2 (user): Get the approval.** Approved by the lead as proxy (2026-12-16), with no changes. Rulings: leaving out the probe answer figure is fine; matching marks on the left items plus the "Right match" card are fine; replacing the "Saved to your review deck" line is fine. Tasks 6, 7, 8, 10, and 11 may build these parts.
- [x] **Step 3:** commit `docs(design): lesson player additions mockup`.

### Task 2: The `lessonRuns` view

**Files:** create `src/store/views/lesson-runs.ts` and `src/store/views/lesson-runs.test.ts`. Modify `src/store/views/index.ts` and `src/store/views/types.test.ts`.

**Interfaces:**
- Consumes: `defineView`, `runView`, `ev`, `FIXTURE_CATALOG` (local-store), and puzzles-and-hints Task 2's `lesson.check` fields.
- Produces (`VIEWS` gains `lessonRunsView`):

```ts
export interface RunCheck { correct: boolean; response: string | boolean | Record<string, string> | null; hintsUsed: 0 | 1 | 2; revealed: boolean }
export interface RunPuzzle { solved: boolean; attempts: number; hintsUsed: 0 | 1 | 2; revealed: boolean }
export interface LessonRun {
  done: boolean;                                         // a lesson.done exists
  checks: Record<string, RunCheck>;                      // first lesson.check with again: false, by checkId
  agains: Record<string, RunCheck>;                      // first lesson.check with again: true, by checkId
  puzzles: Record<string, RunPuzzle>;                    // by puzzleId
  probes: Record<string, 'missed' | 'partly' | 'nailed'>; // latest rating
}
export interface LessonRunsView { runs: Record<string, LessonRun> }   // catalog lessons with at least one of these events
export const lessonRunsView: ViewDef<'lessonRuns', LessonRunsView>;
```

- Only the first run counts: per lesson, events after its first `lesson.done` by `(at, id)` are ignored. A missing `hintsUsed` is 0, `revealed` false, and `response` null. A puzzle's `attempts` counts its events with `revealed: false`, `solved` is any `correct` or `revealed`, `hintsUsed` is the maximum, and `revealed` is any. One pass over the events. It doesn't call `ctx.view`.

- [x] **Step 1: Write the failing tests** (node environment):
  - No events: `runs` is `{}`.
  - Two `lesson.check` for `hm-1`/`c1` with `again: false`, wrong at t1 and right at t2: `checks.c1.correct` is false. One with `again: true` lands in `agains.c1`.
  - A check with no `hintsUsed` reads `hintsUsed: 0, revealed: false, response: null`. One with `response: 'b', hintsUsed: 2` keeps both.
  - Puzzle `p1`: wrong (attempt 1, hints 1), wrong (attempt 2), then a reveal: `{ solved: true, attempts: 2, hintsUsed: 2, revealed: true }`.
  - Probe rated `partly`, then `nailed`: `nailed`.
  - A check after the first `lesson.done` is ignored, and `done` is true.
  - Events for a lesson not in the catalog add no key. Events hidden by a `reset` add nothing.
  - In `types.test.ts`: `expectTypeOf<ViewResult<'lessonRuns'>>().toEqualTypeOf<LessonRunsView>()`.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/store/views`. Expected: FAIL.
- [x] **Step 3:** implement and register it.
- [x] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: PASS.
- [x] **Step 5 (controller):** commit `feat(store): lessonRuns view for lesson answers and resume`.

### Task 3: The run model

**Files:** create `src/features/lesson/run.ts` and `src/features/lesson/run.test.ts`.

**Interfaces:**
- Consumes: `Step`, `StepKind`, `CheckStep`, and `Question` from `@/content/schema`, and `ViewResult` from `@/store` (Task 2).
- Produces:

```ts
type LessonRun = ViewResult<'lessonRuns'>['runs'][string];
export type CheckResult = LessonRun['checks'][string];
export type PuzzleResult = LessonRun['puzzles'][string];
export type ProbeRating = LessonRun['probes'][string];
export type RunResults = Omit<LessonRun, 'done'>;
export const EMPTY_RESULTS: RunResults;
export type PlayerStep =
  | { key: string; kind: Exclude<StepKind, 'check'>; step: Exclude<Step, CheckStep> }
  | { key: string; kind: 'check'; step: CheckStep }
  | { key: `${string}:again`; kind: 'again'; step: CheckStep; question: Question };
export function againKey(checkId: string): `${string}:again`;
export function buildSteps(steps: readonly Step[], results: RunResults): PlayerStep[];
export function startIndex(steps: readonly PlayerStep[], at: { lastStepId: string | null; stepsSeen: readonly string[] }): number;
export interface GateContext { canCheck: boolean; probeRevealed: boolean; seeDone: boolean }
export type Gate = 'open' | 'answer' | 'frames' | 'reveal';
export function stepGate(ps: PlayerStep, results: RunResults, ctx: GateContext): Gate;
export function primaryAction(ps: PlayerStep, results: RunResults, ctx: GateContext & { isLast: boolean }): { kind: 'check' | 'continue' | 'finish'; enabled: boolean };
export function showSkip(ps: PlayerStep, results: RunResults): boolean;
export function mergeResults(fromView: RunResults, local: RunResults): RunResults;   // per key, local wins; otherwise the view's entry
```

- `buildSteps` keeps the content order, then adds one Again step per check (in step order) whose result has `correct: false`, whether answered wrong or revealed. A skipped check has no Again step (it goes to the first review). A result for a check that's no longer in the content adds nothing.
- `startIndex`: the index of `lastStepId` if it's in `steps`. Otherwise the first step whose key isn't in `stepsSeen`, then the last step if all were seen, and 0 when `lastStepId` is null.
- `stepGate`: an unanswered check or Again, or an unsolved build, is `'answer'`. A See it step before its last frame (and not `seeDone`) is `'frames'`. An unrevealed probe is `'reveal'`. Everything else is `'open'`.
- `primaryAction`: `'answer'` gives `check`, enabled by `canCheck`. Otherwise it's `finish` on the last step and `continue` elsewhere, disabled while `'frames'` or `'reveal'`.
- `showSkip` is true only on an unanswered check, Again, or build.

- [x] **Step 1: Write the failing tests** over a small inline step list in the test file, using the fixture's IDs (`fx-hook`, `fx-explain`, `fx-see`, `fx-check-choice`, `fx-check-tf`, `fx-build`, `fx-probe`, `fx-rule`), so this task doesn't wait for Task 5:
  - `buildSteps(steps, EMPTY_RESULTS)` keys equal the content step IDs.
  - A wrong `fx-check-tf` adds exactly one step, keyed `fx-check-tf:again`, last. Two wrong checks add two Again steps in step order. A right one adds none. A result for `gone-check` adds none.
  - `startIndex`: `lastStepId` present gives its index, an Again key present gives its index, a removed `lastStepId` with `stepsSeen` `['fx-hook', 'fx-explain']` gives 2, every step seen gives the last index, and null gives 0.
  - `stepGate`: the cases above, one each.
  - `primaryAction`: an unanswered check with `canCheck: false` is `{ kind: 'check', enabled: false }`. The answered last step is `{ kind: 'finish', enabled: true }`. An unrevealed probe is `{ kind: 'continue', enabled: false }`.
  - `showSkip` is false on a hook and on an answered check.
  - `mergeResults` takes the local entry over the view's for the same check, and keeps view-only entries.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/lesson/run.test.ts`. Expected: FAIL.
- [x] **Step 3:** implement.
- [x] **Step 4:** run it again. Expected: PASS.
- [x] **Step 5 (controller):** commit `feat(lesson): run model with Again steps, resume, and gating`.

### Task 4: Lesson IO, drafts, and active time

**Files:** create `src/features/lesson/io.ts`, `memory-io.ts`, `draft.ts`, `io.test.ts`, and `draft.test.ts`, plus `src/features/activity/active-timer.ts`, `use-active-time.ts`, and `active-timer.test.ts`.

**Interfaces:**
- Consumes: `append`, `getMeta`, `setMeta`, `useView`, `checkPayload`, `newEventId`, `localDay`, `StoreError`, and the view types from `@/store`, `VIEWS` from `src/store/views`, `QuestionResponse` and `HintLevel` (puzzles-and-hints Task 3), and `RunResults` (Task 3).
- Produces:

```ts
// io.ts
export interface LessonIO {
  append<T extends AppendableType>(event: NewEvent<T>): Promise<void>;
  getMeta(key: `ext.${string}`): Promise<string | null>;
  setMeta(key: `ext.${string}`, value: string): Promise<void>;
  useView<K extends ViewName>(name: K): ViewResult<K> | undefined;
}
export const storeIO: LessonIO;                                  // the @/store functions
export function LessonIOProvider(props: { io: LessonIO; children: ReactNode }): JSX.Element;
export function useLessonIO(): LessonIO;                         // storeIO without a provider
// memory-io.ts
export function createMemoryIO(opts: { catalog: CatalogIndex; now?: () => number; fail?: StoreErrorCode; persistKey?: string }):
  LessonIO & { events(): ViewEvent[]; meta(): Record<string, string> };
// draft.ts
export interface LessonDraft {
  v: 1;
  picks: Record<string, QuestionResponse>;      // by step key, chosen before Check
  placed: Record<string, string[]>;             // by build step ID
  hints: Record<string, HintLevel>;             // by step key
  revealedProbes: string[];
  seeFrames: Record<string, number>;
  seeDone: string[];                            // See it steps stepped to the end
  practice: (RunResults & { startedAt: number }) | null;
}
export function emptyDraft(): LessonDraft;
export function draftKey(lessonId: string): `ext.lesson-draft.${string}`;
export function parseDraft(text: string | null): LessonDraft;   // null, '', bad JSON, another `v`, or a bad shape: emptyDraft()
export function createDraftSaver(deps: { setMeta: LessonIO['setMeta']; delayMs?: number; onError?: (e: unknown) => void }):
  { save(lessonId: string, draft: LessonDraft): void; flush(): Promise<void> };   // delay 300 ms, last write wins
// activity/active-timer.ts
export const IDLE_MS = 120000;
export const CHUNK_SECONDS = 60;
export function createActiveTimer(deps: { now(): number; emit(seconds: number): void }):
  { input(): void; setVisible(visible: boolean): void; tick(): void; flush(): void };
// activity/use-active-time.ts
export function useActiveTime(where: 'lesson' | 'review' | 'quiz' | 'mock' | 'stories', itemId: string, append?: LessonIO['append']): void;
```

- `createMemoryIO` checks each payload with `checkPayload`, stores events with `newEventId`, `device: 'memory'`, and an increasing `seq`, and computes a view by calling its `compute` from `VIEWS` with `{ now, today: localDay(now), catalog, view: (def) => def.compute(events, ctx) }`. `useView` re-renders on each append. `fail` makes every `append` reject with `StoreError(fail)`. `persistKey` keeps events and meta in `sessionStorage` under that key, so the lab survives a reload.
- The draft schema is a zod object, so a damaged draft never crashes the player. A lesson's draft is reset at its finish by saving `emptyDraft()`.
- The active timer counts whole seconds while the page is visible and the last input was within `IDLE_MS`. It emits when the count reaches 60, and flushes any remainder of 1 or more on hide, on going idle, and on `flush`. `useActiveTime` ticks every second, treats `pointerdown`, `keydown`, `scroll`, and `touchstart` on `window` as input, follows `visibilitychange`, flushes on unmount and `pagehide`, and appends `active` with `{ where, itemId, seconds }`.

- [x] **Step 1: Write the failing tests:**
  - `io.test.ts`: memory IO appends a `lesson.step` and its `lessons` view shows `in-progress`. An invalid payload rejects with `'invalid-event'`. `fail: 'quota'` rejects with `'quota'`. With `persistKey`, a second `createMemoryIO` with the same key sees the events.
  - `draft.test.ts`: `parseDraft(null)`, `parseDraft('{')`, and `parseDraft('{"v":2}')` equal `emptyDraft()`, and a round trip through `JSON.stringify` keeps a full draft. With fake timers, three `save` calls within 300 ms make one `setMeta` with the last draft, and `flush()` writes at once.
  - `active-timer.test.ts` (fake clock): 90 s visible with input every 10 s emits 60, then `flush` emits 30. 200 s with no input after the first emits 60, then 60 at idle, and nothing after. Hidden time isn't counted. Every emitted value is from 1 to 60.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/lesson src/features/activity`. Expected: FAIL.
- [x] **Step 3:** implement.
- [x] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run lint`. Expected: PASS.
- [x] **Step 5 (controller):** commit `feat(lesson): lesson IO, drafts, and active time`.

### Task 5: Markdown rendering and the fixture lesson

**Files:** create `src/features/md/md.tsx`, `md.module.css`, `md.test.tsx`, `src/features/lesson/testing/fixture-lesson.ts`, `fixture-figures.tsx`, and `fixture-lesson.test.ts`.

**Interfaces:**
- Consumes: `parseMarkdown`, `parseInline`, `FigureView`, `FigureRef`, `LessonFigures`, `BuiltLesson`, `LessonSchema`, `validatePuzzle`, `Card` and `Kicker` from `@/ui`, and `REFERENCE_PUZZLE`.
- Produces:

```ts
// md.tsx
export function MdBody(props: { source: string; figures: LessonFigures; figure?: FigureRef; extra?: Record<string, FigureRef>; frameProps?: Record<string, unknown> }): JSX.Element;
export function MdInline(props: { source: string }): JSX.Element;
export function hasFigureLine(source: string): boolean;
// testing
export const FIXTURE_LESSON: BuiltLesson;       // id fx-lesson, course fx-course, unit fx-unit
export const FIXTURE_FIGURES: LessonFigures;    // fxBox ({ label?: string }), fxFrames ({ n: number })
export const FIXTURE_UNIT: { courseId: 'fx-course'; id: 'fx-unit'; title: 'Fixture unit'; lessonIds: readonly ['fx-lesson', 'fx-lesson-2'] };
export const FIXTURE_LESSON_CATALOG: CatalogIndex;   // fx-lesson, fx-lesson-2
```

- **MdBody:** paragraphs; `##` and `###` as `h2` and `h3`; lists; `strong`, `em`, `code`; links with `target="_blank" rel="noopener noreferrer"`; `:::analogy` as `<Card tone="analogy">`; `:::card [title]` as `<Card>` with the title in an `h3`. Two or more cards in a row sit in one two-column group that stacks under 560px (the mockup's `.pair`). `[[figure]]` draws `figure` and `[[figure:<key>]]` draws `extra[key]`, both through `FigureView` with `frameProps`. An unknown key draws nothing. The step components place the main figure right under the title when `hasFigureLine` is false.
- **The fixture lesson** is original test text covering every kind: `fx-hook` (with `:::analogy`), `fx-explain` (two `:::card` blocks and an extra figure), `fx-see` (3 frames), `fx-check-choice` (4 options, a 3-option `again`), `fx-check-tf` and `fx-check-match` (3 pairs), each with an `again` of the same format, `fx-build` (`REFERENCE_PUZZLE`), `fx-example` (with `exampleCode`), `fx-probe` (with `answerFigure` and 2 points), `fx-rule`, and `fx-workshop` (`tool: research`). Plus 2 common questions. The fixture figures are plain `<figure>` elements with an `<svg role="img" aria-label>` and a `<figcaption>`.

- [x] **Step 1: Write the failing tests:**
  - `fixture-lesson.test.ts`: `LessonSchema.parse` of the fixture (without the built fields) succeeds, `validatePuzzle` on `fx-build` is `[]`, and every `body` parses with no errors.
  - `md.test.tsx`: `**b**` renders `<strong>`. `:::analogy` renders the analogy card. Two adjacent cards share one group with 2 children. `[[figure]]` renders the figure once, in place. `[[figure:chain]]` renders `extra.chain`, and an unknown key renders nothing. A link has `rel="noopener noreferrer"`. `MdInline` renders inline code as `<code>`. `hasFigureLine('a\n\n[[figure]]')` is true and `hasFigureLine('a')` is false.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/md src/features/lesson/testing`. Expected: FAIL.
- [x] **Step 3:** implement.
- [x] **Step 4:** run it again. Expected: PASS.
- [x] **Step 5 (controller):** commit `feat(lesson): markdown rendering and the fixture lesson`.

### Task 6: Question views (needs Task 1 approved)

Every check format must work at the MVP, because content lets any check use any format. The daily quiz, review, the diagnostic, and Test yourself reuse these views in Milestone 2 (daily-quiz's runner builds on them instead of starting its own).

**Files:** create `src/features/questions/shuffle.ts`, `grade.ts`, `question-view.tsx`, `question-view.module.css`, `questions.test.ts`, and `question-view.test.tsx`.

**Interfaces:**
- Consumes: `Question` and `CheckStep` from `@/content/schema`, `QuestionResponse`, `Choice` and `Button` from `@/ui`, and `MdInline`.
- Produces:

```ts
// shuffle.ts
export function hashSeed(s: string): number;                      // FNV-1a, 32-bit
export function seededOrder(n: number, seed: string): number[];   // Fisher-Yates driven by mulberry32(hashSeed(seed))
// grade.ts
export type Gradable = Question | CheckStep;
export interface Grade { correct: boolean; why: string; wrongPairs: number[] }   // why: the picked option's for choice, the question's otherwise
export function grade(q: Gradable, r: QuestionResponse): Grade;
export function isComplete(q: Gradable, r: QuestionResponse | null): boolean;
export function answerOf(q: Gradable): QuestionResponse;          // match: { '0': '0', '1': '1', ... }
// question-view.tsx
export function QuestionView(props: {
  question: Gradable;
  seed: string;                        // `${checkId}:1`, or `${checkId}:again`
  response: QuestionResponse | null;
  onResponse(r: QuestionResponse): void;
  final: Grade | null;                 // set once answered: inputs lock and marks show
  revealed?: boolean;                  // marks the right answer without a pick
}): JSX.Element;
```

- **Choice:** options in `seededOrder` as `Choice` buttons (`selected`, then `result` once final).
- **True or false:** two `Choice` buttons, "True" then "False" (not shuffled).
- **Matching:** left items in authored order. The right side is in `seededOrder`. Tap a left item (it shows as pressed), then a right one, to pair them. Paired items share a number badge, so color isn't the only signal. Tapping a paired left item unpairs it. For keyboard and screen readers, each left row also has a `<select aria-label="Match for <left text>">` listing "Choose a match" and the right items. Choosing a right item already used moves it. Once final, each row is marked right or wrong, and a wrong row shows its right match.

- [x] **Step 1: Write the failing tests:**
  - `seededOrder(4, 'q:1')` is the same on every call and is a permutation of 0 to 3. Over the seeds `a:1`, `b:1`, and `c:1`, at least two orders differ.
  - `grade`: choice right and wrong (with the picked option's `why`). True or false. Match with one wrong pair gives `wrongPairs: [i]`. `isComplete` is false for a partial match. `answerOf` for a 3-pair match is `{ '0': '0', '1': '1', '2': '2' }`.
  - `QuestionView`: choice options appear in `seededOrder`, a click calls `onResponse` with the option ID, and with `final` the right option has `result="right"`, the wrong pick `result="wrong"`, and every button is disabled. True or false: `aria-pressed` follows `response`. Match: tapping left 0 then a right item calls `onResponse({ '0': <its index> })`, the select does the same, and choosing a used right item moves it. With `revealed`, the right answer is marked with no pick.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/questions`. Expected: FAIL.
- [x] **Step 3:** implement, with the styles approved in `21-lesson-additions.html`.
- [x] **Step 4:** run it again. Expected: PASS.
- [x] **Step 5 (controller):** commit `feat(questions): choice, true or false, and matching views`.

### Task 7: The player shell and the reading steps (needs Tasks 1 to 5)

**Files:** create `src/features/lesson/copy.ts`, `player.tsx`, `player.module.css`, `seams.tsx`, `steps/reading-step.tsx`, `steps/see-step.tsx`, `steps/rule-step.tsx`, `steps/workshop-step.tsx`, and `player.test.tsx`.

**Interfaces:**
- Consumes: Tasks 2 to 5, `useActiveTime`, `Button`, `ButtonLink`, `StepProgress`, `Card`, and `Kicker` from `@/ui`, and `inlineText`.
- Produces:

```ts
export interface PlayerUnit { courseId: string; id: string; title: string; lessonIds: readonly string[] }
export function LessonPlayer(props: { lesson: BuiltLesson; figures: LessonFigures; unit: PlayerUnit; backHref: string; onExit(): void }): JSX.Element;
export function stepLabel(kind: PlayerStep['kind']): string;
export function hookKicker(unit: PlayerUnit, lessonId: string): string;   // "<unit title> · Lesson <n> of <m>"
// seams.tsx (placeholders; Task 15 replaces their bodies)
export function FinishScene(props: { courseId: string; unitId: string; lessonId: string }): JSX.Element;  // a reserved 360x220 box, aria-hidden
export function FeedbackArt(props: { tone: 'ok' | 'bad' }): JSX.Element | null;                       // null
export const LESSON_COPY: { ... };   // the table below
```

| Key | Text |
| --- | --- |
| `exit` | Exit lesson (progress is saved) (the × button's name) |
| `progress` | Lesson progress |
| `back`, `skip`, `check`, `continue`, `finish` | Back, Skip for now, Check, Continue, Finish lesson |
| `saveFailed` | Progress couldn't be saved on this device. |
| `seeGate`, `probeGate` | Step through to the end to continue. / Reveal the answer to continue. |
| `seePrev`, `seeNext` | Previous, Next (named "Previous frame", "Next frame") |
| kickers | Explain, See it, Check, One more time (Again), Build, Worked example, The interviewer asks (Probe), Rule of thumb, Workshop |
| step labels | Hook, Explain, See it, Check, Build, Worked example, Probe, Rule of thumb, Workshop, Again |
| `rightCheck`, `rightPuzzle`, `wrong` | Nice. / That works. / Not quite. |
| `missedNote`, `againMissedNote` | This one comes back at the end. / This goes into your review deck. |
| `tryAgain` | Try again |
| probe | Reveal a strong answer / A strong answer covers / How did you do? / Missed it, Partly, Nailed it / Noted. This probe comes back in your next review. (missed, partly) / Nice. This one stays out of your next review. (nailed) |
| rule | Saved to your cheat sheet / Open cheat sheet / Common questions |
| `exampleTabs` | Example language |
| finish | Lesson built / Practice done / Floor 1 is up. Your first review comes back tomorrow. / Practice doesn't change your floors. / `<n> rule(s) saved to your cheat sheet · ` / `<unit title>: <built> of <total> built` / Back to path |
| `workshop` | This tool opens here once it's built. For now, read the step and continue. |

- **Loading:** until the `lessons`, `lessonRuns`, and `prefs` views and the draft are in, the player renders its frame with `aria-busy="true"` and no step.
- **Where it opens:** if the lesson's run has `done` and the draft has no `practice`, Practice starts (`practice = { ...EMPTY_RESULTS, startedAt: now }`) at index 0. Otherwise `startIndex(steps, lessonsView.lessons[id])`.
- **Results:** `mergeResults(view run or Practice results, this session's results)`. A step's result is recorded in session state at once, so the screen never waits for the store.
- **Every step change** (including the first) appends `lesson.step`, scrolls to the top, and focuses the step's `h1` (`tabIndex={-1}`, `preventScroll`). Back goes to index - 1, the primary button follows `primaryAction`, Skip goes to the next step without a result, and `StepProgress` (`size="header"`, `onJump`) jumps to any step. States: before the current step `done`, the current `now`, after it `todo`.
- **The footer status line** (`aria-live="polite"`) shows the gate text (`seeGate` or `probeGate`), the probe confirmations, and `saveFailed` after any failed append or draft save.
- **Exit** flushes the draft saver and the active timer, then calls `onExit`. `useActiveTime('lesson', lesson.id, io.append)` runs while the player is mounted and before the finish screen.
- **Hook:** `hookKicker`, the lesson title as `h1`, then the body. **Explain:** "Explain", the step title, the body. **See it:** the title, the body, then the figure with `frameProps = frames[i].props`, the note in an `aria-live="polite"` line, and Previous and Next. The frame index and `seeDone` go to the draft. **Workshop:** the title, the body, the figure, and a `Card` with `LESSON_COPY.workshop`. Every one places its figure under the title when the body has no figure line.
- **Rule of thumb:** a `Card` with the unit title as a `Kicker` and the rule text as the `h1`, then the body and figures, then "Saved to your cheat sheet" and a link to `/cheat-sheet`, then "Common questions" as one `<details>` per `lesson.questions` entry (`MdInline` summary, `MdBody` answer). Entering a rule step appends `heuristic.saved { lesson, ruleId: step.id }` once per mount. Cheat-sheet Task 2 skips it when the rule is already saved.

- [x] **Step 1: Write the failing tests** (`player.test.tsx`, memory IO over `FIXTURE_LESSON_CATALOG`, `FIXTURE_LESSON`, `FIXTURE_UNIT`):
  - The first render appends `lesson.step { lesson: 'fx-lesson', stepId: 'fx-hook', stepKind: 'hook' }`, and the `h1` has focus.
  - Continue on the hook appends the next `lesson.step`. Back returns to the hook and appends again.
  - The step bar has one segment per step, and clicking segment 4 opens `fx-check-choice`.
  - Remounting on the same memory IO opens on the last step it was on.
  - The See it step's Continue is disabled with "Step through to the end to continue." until Next reaches the last frame. A remount keeps the frame.
  - The rule step appends one `heuristic.saved` per mount and shows two `<details>`.
  - Skip on an unanswered check moves on and appends no `lesson.check`.
  - With `fail: 'quota'`, Continue still moves on, the status line reads `saveFailed`, and nothing throws.
  - After 61 fake seconds visible with input, one `active` event with `seconds: 60` and `where: 'lesson'` is appended.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/lesson`. Expected: FAIL.
- [x] **Step 3:** implement the shell, the seams, and the reading steps, with the layout from `06-lesson.html` (`header`, `main`, `footer`, max width 760px, safe-area padding) and `21-lesson-additions.html`.
- [x] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run lint`. Expected: PASS.
- [x] **Step 5 (controller):** commit `feat(lesson): player shell, navigation, resume, and reading steps`.

### Task 8: Check, the feedback modal, and the Again step

**Files:** create `src/features/lesson/feedback.tsx`, `src/features/lesson/steps/check-step.tsx`, and `check-step.test.tsx`. Modify `player.tsx`.

**Interfaces:**
- Consumes: `QuestionView`, `grade`, `isComplete`, and `answerOf` (Task 6), `HintFlow`, `ANSWER_NOTES`, `checkAnswerEvent`, and `checkRevealEvent` (puzzles-and-hints Tasks 3 and 4), `FeedbackDialog` from `@/ui`, and `FeedbackArt`.
- Produces the feedback modal wrapper that review and the quizzes reuse in Milestone 2:

```ts
// feedback.tsx: FeedbackDialog with Swek's pose in its art slot (FeedbackArt; Path home's pose after Task 15)
export function FeedbackSheet(props: Omit<ComponentProps<typeof FeedbackDialog>, 'art'>): JSX.Element;
```

- Behavior:
  - **Check and Again steps** show the kicker, the question (`MdInline`) as `h1`, the body and figure (an Again question may have neither), and `QuestionView` with seed `<checkId>:1` or `<checkId>:again`. A Check step (not Again, which has no hints) shows `HintFlow` with `ANSWER_NOTES.check`, `done` once answered. The pick and hint level go to the draft.
  - **Check** is enabled by `isComplete`. Pressing it grades, records the result in session state, appends `checkAnswerEvent` (with the hint level and the response), and opens `FeedbackSheet`: tone `ok` or `bad`, title `rightCheck` or `wrong`, message `inlineText(grade.why)`, a note on a miss (`missedNote` for a check, `againMissedNote` for an Again), and action Continue.
  - **Continue** closes the dialog and moves on. **Esc or a backdrop tap** only closes it: the step stays, showing its marks, with Continue in the footer.
  - **Reveal** (hint level 3): the result is `{ correct: false, revealed: true, response: null, hintsUsed: 2 }`, `checkRevealEvent` is appended, `QuestionView` gets `revealed`, and no dialog opens. A revealed check gets an Again step like any miss (my call).
  - In Practice, results go to `draft.practice` instead of the view.
  - A wrong answer will also show the retry-success line from `progress-stats` (Milestone 2) in `note`. Nothing for it here.

- [x] **Step 1: Write the failing tests** (memory IO):
  - A wrong choice appends one `lesson.check` with `{ checkId: 'fx-check-choice', correct: false, attempt: 1, again: false, hintsUsed: 0, response: <the pick> }`. The dialog's title is "Not quite.", its message is the picked option's `why` as plain text, and the step bar has one more segment.
  - A double click on Check appends one `lesson.check`, and the step doesn't change.
  - Esc closes the dialog, no new `lesson.step` is appended, and focus is back on the footer button.
  - Continue moves to the next step.
  - Answering the Again step wrongly appends `{ again: true, attempt: 2 }` with the note "This goes into your review deck.", and no further step is added.
  - Two hint presses, then a right answer: `hintsUsed: 2`. Three presses: one event with `revealed: true`, the right answer marked, Continue enabled, and an Again step added.
  - A remount after a wrong answer shows the marks and Continue, with exactly one Again step. A pick made before Check is still selected after a remount.
  - The true or false and matching checks in the fixture each play the same way.
  - With `fail: 'quota'`, the dialog still opens and the status line reads `saveFailed`.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/lesson`. Expected: FAIL.
- [x] **Step 3:** implement.
- [x] **Step 4:** run it again. Expected: PASS.
- [x] **Step 5 (controller):** commit `feat(lesson): check step, feedback modal, and the Again step`.

### Task 9: The Build step

**Files:** create `src/features/lesson/steps/build-step.tsx` and `build-step.test.tsx`. Modify `player.tsx`.

**Interfaces:**
- Consumes: `BlockPuzzle`, `checkPlacement`, `canCheck`, `sanitizePlaced`, `PUZZLE_COPY`, `HintFlow`, `ANSWER_NOTES`, `puzzleCheckEvent`, and `puzzleRevealEvent` (puzzles-and-hints Tasks 3 to 7), and `FeedbackSheet` (Task 8).
- Behavior:
  - Kicker "Build", the puzzle `prompt` as `h1`, the body and optional figure, then `HintFlow` (`ANSWER_NOTES.puzzle`) above `BlockPuzzle`, as in the mockup. `placed` lives in `draft.placed[stepId]`, cleaned with `sanitizePlaced` on load. A change resets the marks.
  - Check is enabled by `canCheck`. Pressing it appends `puzzleCheckEvent` with `attempt` = attempts so far + 1 and the hint level.
  - **Right:** marks `solved`, locked, and the dialog with `rightPuzzle`, message `PUZZLE_COPY.success`, and Continue, which moves on.
  - **Wrong:** marks `problem` on `outcome.highlight`, and the dialog with `wrong`, message `outcome.message`, the note `wrongNote` (or `wrongNoteMissing` when the highlight is null), and Try again, which only closes it. The blocks stay.
  - **Reveal:** `placed` becomes `puzzle.answer`, marks `solved`, locked, and `puzzleRevealEvent` with `checksSoFar` is appended.

- [x] **Step 1: Write the failing tests** (memory IO, `fx-build`):
  - Tapping a, b, c, d, g, e, f and Check appends `{ correct: true, attempt: 1, hintsUsed: 0, revealed: false }`, and Continue moves on.
  - A wrong order opens "Not quite." with rule 7's why and the Try again action. Try again closes the dialog with the blocks unchanged. A second Check appends `attempt: 2`.
  - Placing x fails with x marked.
  - A remount restores the order. A draft holding `['a', 'zz']` loads as `['a']`.
  - The reveal appends one event with `revealed: true`, shows the answer, and locks the puzzle.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/lesson`. Expected: FAIL.
- [x] **Step 3:** implement.
- [x] **Step 4:** run it again. Expected: PASS.
- [x] **Step 5 (controller):** commit `feat(lesson): build step with the block puzzle`.

### Task 10: Worked example tabs and the Probe

**Files:** create `src/features/lesson/steps/example-step.tsx`, `steps/probe-step.tsx`, and `example-probe.test.tsx`. Modify `player.tsx`.

**Interfaces:**
- Consumes: `Tabs`, `Card`, and `Button` from `@/ui`, `pseudoTokens`, the `prefs` view, and `BuiltLesson.exampleCode`.
- Behavior:
  - **Example:** kicker, title, body, figure, then `Tabs` labelled "Example language" with Pseudo, Python, JavaScript, and Go (only Pseudo when `exampleCode` is null). `value` is `prefs.exampleLang`. `onChange` appends `pref.example_lang { lang }`. The panel is `<pre><code>`: `step.pseudo` with keywords from `pseudoTokens` in `<span data-kw>`, or the language's text from `exampleCode` as plain text.
  - **Probe:** kicker, the question as `h1` in straight quotes, the body and figure, then "Reveal a strong answer" (secondary), which adds the step to `draft.revealedProbes`. Revealed, it shows a `Card` with the `answer` (`MdBody`, with `answerFigure` as its main figure), "A strong answer covers" with `points` as a list, then "How did you do?" and three secondary buttons with `aria-pressed` on the chosen one. Each press appends `lesson.probe { lesson, probeId, rating }` (the latest wins) and shows its confirmation in the status line. Continue is enabled once revealed, whether or not it's rated. An unrated probe goes to the first review like a skip (my call).

- [x] **Step 1: Write the failing tests:**
  - With `exampleLang: 'pseudo'`, the Pseudo tab is selected and "for each" is in a `data-kw` span. Choosing Go appends `pref.example_lang { lang: 'go' }` and shows the Go text. A remount keeps Go selected.
  - A lesson with `exampleCode: null` shows one tab.
  - The probe's Continue is disabled until the reveal. "Partly" appends `{ rating: 'partly' }` and shows "Noted. This probe comes back in your next review." Then "Nailed it" appends again and shows "Nice. This one stays out of your next review." A remount keeps it revealed.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/lesson`. Expected: FAIL.
- [x] **Step 3:** implement.
- [x] **Step 4:** run it again. Expected: PASS.
- [x] **Step 5 (controller):** commit `feat(lesson): worked example tabs and probe self-rating`.

### Task 11: The finish screen and Practice

**Files:** create `src/features/lesson/finish.tsx`, `finish.module.css`, and `finish.test.tsx`. Modify `player.tsx`.

**Interfaces:**
- Consumes: `FinishScene`, the `lessons` view, `Kicker`, `ButtonLink`, and the draft saver.
- Produces: `FinishScreen(props: { title: string; practice: boolean; unit: PlayerUnit; built: number; total: number; rulesSaved: number; backHref: string; courseId: string; lessonId: string }): JSX.Element`.
- Behavior:
  - **Finish lesson** on the first run appends `lesson.done { lesson }` once per mount, then saves `emptyDraft()`. In Practice it appends nothing more and sets `draft.practice` to null. Either way the active timer flushes and the finish screen replaces the step.
  - The screen: the `Kicker` "Lesson built" (or "Practice done"), the lesson title as `h1`, `FinishScene`, then the floor note (or the Practice note), then the line `<rules prefix><unit title>: <built> of <total> built` and "Back to path" (`ButtonLink` to `backHref`). The rules prefix counts the rule steps entered this session and is left out at 0. Every bar segment is `done`.
  - `built` and `total` come from `lessons.units['<course>/<unit>']`, counting this lesson as built even before the view catches up.
  - It opens scrolled to the top (`window.scrollTo(0, 0)` and focus on the `h1` with `preventScroll`).

- [x] **Step 1: Write the failing tests** (memory IO):
  - Finishing appends one `lesson.done`, and a double click on Finish still appends one. The kicker reads "Lesson built", the line reads "1 rule saved to your cheat sheet · Fixture unit: 1 of 2 built", and "Back to path" links to `/`. `window.scrollTo` was called with `(0, 0)`.
  - A remount after finishing opens Practice at `fx-hook`, with no answers filled in from the first run.
  - In Practice, a wrong `fx-check-tf` adds its Again step, the first run's misses add none, and finishing appends no `lesson.done`, with the kicker "Practice done" and no floor note.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/lesson`. Expected: FAIL.
- [x] **Step 3:** implement.
- [x] **Step 4:** run it again. Expected: PASS.
- [x] **Step 5 (controller):** commit `feat(lesson): finish screen and Practice replays`.

### Task 12: The lesson lab and its Playwright suite

**Files:** create `src/features/lesson/dev/lesson-lab.tsx`, `app/dev/lesson/page.gallery.tsx`, and `tests/gallery/lesson-lab.spec.ts`. Modify `tests/e2e/no-gallery.spec.ts` (`/dev/lesson` is a 404 in the production build).

**Interfaces:**
- Consumes: `LessonPlayer`, `createMemoryIO` with `persistKey: 'swk-lesson-lab'`, and the fixtures.
- `/dev/lesson` renders `LessonPlayer` over the fixture with `backHref="/dev/lesson"`, and exposes the memory IO's events as JSON in `data-events` on its root. `?reset=1` clears the session key.

- [x] **Step 1: Write the failing e2e tests** (all 6 projects unless noted):
  - **Every step kind:** walk all 11 steps. Each shows its kicker and `h1`, and every step except Build and Workshop has an `svg[role="img"]` with a `figcaption`.
  - **Formats:** the true or false check by tap, and the matching check by tap and by its selects.
  - **Modal:** a wrong answer opens the dialog. Esc closes it without moving on, a tap at (5, 5) does the same, and Continue moves on. Focus returns to the footer button after Esc.
  - **Again:** one miss gives exactly one Again segment and step.
  - **Resume:** reload on the Build step with 3 blocks placed and a hint shown. The same step opens with the same blocks and hint.
  - **Keyboard only** (`desktop`, `phone`): from load to the finish screen with only Tab, Shift+Tab, Enter, Space, the arrow keys, and Escape. Each step change moves focus to its `h1`.
  - **Finish:** `scrollY` is 0, and Back to path works.
  - **Text at 200%** (phone projects): with `html { font-size: 32px }`, no step scrolls sideways (`scrollWidth <= innerWidth`).
  - **Reduced motion:** with `reducedMotion: 'reduce'`, every Animation in `document.getAnimations()` animates only `opacity` (true trivially until Task 16).
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- lesson-lab`. Expected: FAIL.
- [x] **Step 3:** implement the lab.
- [x] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run verify`. Expected: PASS.
- [x] **Step 5 (controller):** commit `test(lesson): lesson lab and its Playwright suite`. This ends phase 2 (Tasks 1 to 12): commit the trackers.

### Task 13: The real route (needs content-format Task 10 on `main`, and the lead's go-ahead for the layout move)

Moving `AppFrame` out of `app/layout.tsx` touches a shared file. Message the lead first. Pages outside both groups (`app/gallery/`, `app/dev/`) would lose the frame, which changes the gallery's screenshot baselines, so move `app/gallery/page.gallery.tsx` (Foundation's) to `app/(learn)/gallery/page.gallery.tsx` in the same change. Its URL stays `/gallery`. The lab pages under `app/dev/` don't need the frame.

**Files:** create `app/(lesson)/layout.tsx`, `app/(lesson)/learn/[course]/[unit]/[lesson]/page.tsx`, `app/(learn)/layout.tsx`, `src/features/lesson/lesson-route.tsx`, `src/features/links.ts`, and `src/features/lesson/lesson-route.test.tsx`. Modify `app/layout.tsx` (keep `<StoreBoot />`, move `<AppFrame>` to `app/(learn)/layout.tsx`). Delete `app/(learn)/learn/` (the page and its placeholder).

**Interfaces:**
- Consumes: `content` and `useLessonFigures` from `@/content` (content-format Task 10), and `listLessonParams` from `@/content/catalog`.
- Produces:

```ts
export function lessonHref(l: { courseId: string; unitId: string; id: string }): string;   // /learn/<course>/<unit>/<lesson>
export function exitTarget(historyLength: number): 'back' | 'home';                      // 'back' when > 1 (my call)
export function LessonRoute(props: { lessonId: string }): JSX.Element;   // 'use client'
```

- The page keeps `dynamicParams = false` and `generateStaticParams()` from `listLessonParams()`, adds `generateMetadata` with the lesson title from `content.getLesson`, and renders `<LessonRoute lessonId>`. `LessonRoute` reads the lesson with React `use()` on a promise cached per lesson (`content.loadLesson`), inside `<Suspense>`, plus `useLessonFigures`, builds `PlayerUnit` from `content.getUnit`, passes `backHref="/"`, and on Exit calls `router.back()` or `router.push('/')` by `exitTarget(history.length)`.

- [x] **Step 1: Write the failing tests:** `exitTarget(1)` is `'home'` and `exitTarget(3)` is `'back'`. `lessonHref` builds the path. In `tests/e2e/routes.spec.ts` (its URLs come from `route-list.ts`), every route still loads, the lesson page has no `nav[aria-label="Main"]`, and `/` still has one.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/lesson && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test tests/e2e/routes.spec.ts`. Expected: FAIL.
- [x] **Step 3:** implement and move the files.
- [x] **Step 4:** run it again. Expected: PASS.
- [ ] **Step 5 (controller):** commit `feat(lesson): lesson route without the app nav`.

### Task 14: Playwright on the real lesson (needs content-format Tasks 9 and 10; the offline case needs app-shell Task 5)

**Files:** create `tests/e2e/lesson.spec.ts`. Modify `tests/e2e/offline.spec.ts` (once app-shell Task 5 is on `main`).

- [x] **Step 1: Write the e2e tests** on `/learn/data-structures/hash-maps/collisions-and-load-factor`, against the real store (`window.__swkStore`), in all 6 projects:
  - **End to end:** hook, explain, explain, see, check, build, example, probe, rule, then finish. `query('lessons')` shows the lesson `built`, and `query('lessonRuns')` holds the check and puzzle.
  - **Again:** a wrong check answer gives exactly one Again step. Answering it finishes the lesson.
  - **Modal:** Esc, a backdrop tap, Continue, and Try again on the puzzle (the blocks stay).
  - **Resume:** close the page on the Build step, open a new page in the same context: the same step and blocks.
  - **Puzzle:** pointer (desktop), touch through CDP (`phone`), and keyboard (all), as in puzzles-and-hints Task 7.
  - **Example language:** choose Go, reload, and Go is still selected.
  - **Keyboard only** (`desktop`, `phone`): start to finish.
  - **Finish:** opens with `scrollY` 0.
  - **Offline** (in `offline.spec.ts`, after app-shell Task 5): once precached, with the network off, the lesson plays from the hook to the finish screen.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test tests/e2e/lesson.spec.ts`. Fix what fails in the player, not in the test.
- [x] **Step 3:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run verify`. Expected: PASS.
- [ ] **Step 4 (controller):** commit `test(lesson): Playwright on the reference lesson`.

### Task 15: Path home's island scene and Swek (needs both on `main`)

Contract ruled by the lead as proxy (2026-12-15). Path home owns the interface (`docs/path-home/islands/islands.md` Task 3, in `src/features/path`); this task conforms to it, not the other way around:

```ts
// consumed from '@/features/path' (Path home, islands Phase A)
function islandScene(unit: PathUnit, theme: 'light' | 'dark', opts?: { u?: number; pad?: number }): IslandScene;
// IslandScene: { unitId; scene: { items: IslandItem[]; u; pad; bounds }; buildings: IslandBuilding[] (lesson order, each with lessonId, top, itemIds, floorIds); landmark; swekHome }
```

The finish screen calls `islandScene(unit, theme, { u: 40, pad: 0.4 })`, hands `scene` to the voxel scene, and takes the new building's `itemIds` and `floorIds` (the finished lesson's entry in `buildings`) as what rises. Finish sequence, in this order: (1) rise the new building (or floor), (2) add Swek on that building's `top` and call `playLanding`, (3) show the text. Task 16 choreographs it; Task 15 wires the scene in. Swek's poses for the feedback dialog (`FeedbackArt`) come from Path home's Swek work; ask the lead for the export name when it lands. Plan against the approved `06-lesson.html` finish screen, and adjust to exact export names once Phase A is on `main`.

**Files:** modify `src/features/lesson/seams.tsx`, `finish.tsx`, `feedback.tsx` (only if the art slot needs a prop), and `finish.test.tsx`. Create `src/features/lesson/finish-scene.tsx` and `finish-scene.test.tsx`.

**Plan (drafted 2026-12-16 against Path home's API; it lands with #30; approved by the lead as proxy (2026-12-16)):**

What Path home gives us (all from `@/features/swek` and `@/features/path`, no engine code of our own):
- `SwekPose({ outcome: 'right' | 'wrong', className? })`: a `VoxelScene` of a built block with Swek (right) or an empty lot with Swek (wrong), decorative (no label, `aria-hidden`).
- `finishPose(island, lessonId)` gives `{ scene, at, from, riseIds }`, `playLanding(stage, pose, { durationMs, reducedMotion })`, and `islandScene(unit, theme, { u, pad })`.
- `VoxelScene` takes `scene`, `theme`, `label`, and a `ref` to `VoxelSceneHandle` (`placeActor`, `moveActor`, `riseIn`). `useDocumentTheme()` gives the theme.
- `buildPathModel(content, { lessons, mastery })` builds the `PathUnit`s.

Wiring:
1. **`FeedbackArt`** (seams.tsx) becomes `<SwekPose outcome={tone === 'ok' ? 'right' : 'wrong'} />`. `FeedbackSheet` already puts it in the dialog's art slot, so nothing else changes.
2. **`FinishScene`** (seams.tsx, props unchanged) becomes `finish-scene.tsx`: it needs the unit as a `PathUnit` with this lesson counted as built, even before the `lessons` view catches up (the finish screen already counts it that way). It reads `lessons` through `useLessonIO().useView('lessons')`, builds the model with `buildPathModel(content, { lessons: <view with this lesson forced to built>, mastery: noMastery })` using `content` from `@/content`, takes the unit with `unitId`, then `islandScene(unit, theme, { u: 40, pad: 0.4 })` and `finishPose(island, lessonId)`. It renders `<VoxelScene ref scene={pose.scene} theme label="<unit title> island with the new building" />` (role img), with Swek as an actor.
3. **The finish sequence** (the `TODO(Task 15)` slot in `finish.tsx`): `FinishScene` exposes `onSettled` (or the sequence clock) so `finish.tsx` can order it: (1) `handle.riseIn(pose.riseIds, ...)` with the `slow`, `spring`, and stagger motion tokens, (2) `playLanding(handle, pose, { durationMs: motion.duration.base, reducedMotion })`, (3) the text `rise` parts already built. Under reduced motion `riseIn` fades and Swek is placed without a hop (both are already in the engine and `playLanding`).
4. **Practice** shows the island with no rise and Swek placed on the building (nothing new was built).
5. **Fallbacks:** if the unit or lesson isn't in the catalog (a fixture), `FinishScene` renders the reserved empty box it has today, so the memory-IO tests and the lab don't need a catalog.

- [x] **Step 1: Write the failing tests:** the finish screen shows an `svg[role="img"]` named "<unit title> island with the new building", with Swek on the lesson's building. `FeedbackArt tone="ok"` renders Swek on a built block, `tone="bad"` on an empty lot, both inside the dialog's `aria-hidden` art slot. In Practice there is no rise. A lesson missing from the catalog renders the empty box and doesn't throw.
- [x] **Step 2:** run `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/lesson`. Expected: FAIL.
- [x] **Step 3:** replace the placeholder bodies with Path home's components and fill the finish sequence slot.
- [x] **Step 4:** run it again, plus `npm run test:gallery -- lesson-lab lesson-motion`. Expected: PASS. Extend `tests/gallery/lesson-motion.spec.ts`: the building's rise starts before the heading's, every Animation has only `transform` and `opacity`, and under reduced motion only `opacity`, with no `requestAnimationFrame` hop for Swek.
- [x] **Step 5 (controller):** commit `feat(lesson): island scene and Swek on the finish screen and modal`. This also completes Task 16.

### Task 16: Motion pass (needs design-system Task 12, voxel-engine Task 7, and Task 15)

Runs with puzzles-and-hints Task 8, in the same phase.

**Files:** modify `player.tsx`, `finish.tsx`, and their CSS modules. Create `tests/gallery/lesson-motion.spec.ts`.

- Motion (`choreograph` for the finish sequence, `animate` for the rest), all on `motion` tokens:
  - **Step change:** the new step's content plays `fade-in` (quick). Nothing moves, because Next is pressed over and over.
  - **The feedback sheet:** design-system's Sheet already animates it. Nothing here.
  - **Again arriving:** the new segment plays `pop-enter` with its origin at its left edge.
  - **Finish:** the new building's items `riseIn` (slow, spring, a stagger from the tokens), then Swek lands with `moveActor` and the `land` squash (base), then the kicker, heading, and text play `rise`, in that order. Each part starts as the one before it settles, with no long pause. Under reduced motion, every part fades (`fade-in`) and Swek is placed without a hop.

- [x] **Step 1: Write the failing e2e tests:** on the finish screen, the building's animations start before the heading's. Every Animation has only `transform` and `opacity` keyframes, with durations equal to tokens. With `reducedMotion: 'reduce'`, every Animation has only `opacity`, and Swek's actor makes no `requestAnimationFrame` hop.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- lesson-motion`. Expected: FAIL.
- [x] **Step 3:** implement. Then run `find-animation-opportunities` on `src/features/lesson`, settle each finding (apply it or note why not here), and use `animation-performance` at 390x844: no frame over 50ms in the finish sequence.
- [x] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run verify`. Expected: PASS.
- [x] **Step 5 (controller):** commit `feat(lesson): step, Again, and finish motion`. This ends the MVP phase for the lesson player: commit the trackers.

### Later (not in the MVP)

- The retry-success line in the feedback note: with `progress-stats` (Milestone 2).
- Workshop steps that open the real tool, and finish when it finishes: with Mock interviews (on call).
- The streak count in the lesson header: with `lessons/streak` (Milestone 2).

## Tracker

- [x] Task 1: Lesson additions mockup (user approval) (approved by the lead as proxy, 2026-12-16)
- [x] Task 2: `lessonRuns` view
- [x] Task 3: Run model
- [x] Task 4: Lesson IO, drafts, active time
- [x] Task 5: Markdown rendering and the fixture lesson
- [x] Task 6: Question views (Task 1 approval)
- [x] Task 7: Player shell and reading steps
- [x] Task 8: Check, feedback modal, Again
- [x] Task 9: Build step
- [x] Task 10: Example tabs and Probe
- [x] Task 11: Finish screen and Practice
- [x] Task 12: Lesson lab and Playwright. Phase 2 ends
- [x] Task 13: Real route (content-format Task 10, lead go-ahead on the layout)
- [x] Task 14: Playwright on the real lesson (content-format Tasks 9 and 10; offline after app-shell Task 5) (the offline case is in tests/e2e/offline.spec.ts)
- [x] Task 15: Island scene and Swek (Path home)
- [x] Task 16: Motion pass (design-system Task 12, voxel-engine Task 7)
