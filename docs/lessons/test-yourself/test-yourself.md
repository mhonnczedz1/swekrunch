# Test yourself

Part of **Lessons**. An optional challenge for checking what you know: 20 to 30 random questions from a large pool, so a retest isn't a repeat. It uses the quiz runner from `daily-quiz`. Route: `/test-yourself`. Needs a mockup first.

## Spec

### Starting a challenge

- **Pick a scope:** a unit, a course, or everything. The picker shows how many lessons in that scope you've built, for example "8 of 26 built."
- **Pick a length:** 20, 25, or 30 questions (25 by default). **(my call)**
- **Option:** "Only lessons I've started" (off by default, so it really is a challenge). **(my call)**

### How questions are drawn (my call)

- At random from the question pools of every lesson in scope.
- Spread across lessons and concepts, mixing difficulties: about 30% easy, 40% medium, 30% hard where the pool allows.
- **No repeat:** questions from your last attempt at the same scope are left out when the pool holds at least twice the test length. Otherwise, the least recently seen questions are used first.
- The content build warns when a scope's pool is smaller than twice the largest length (60). A pool that small allows a shorter challenge only.

### Taking it

- No hints, and no right-or-wrong until the end.
- No timer by default. A timer can be turned on before starting (about 1 minute per question), and it's soft: overtime shows, but nothing stops. **(my call)**
- You can leave at any time and resume the same attempt.

### Results

- The score, broken down by unit and by concept.
- Every question with your answer, the right one, and why.
- Past attempts at the same scope (score and date), shown as a small trend.
- Missed questions join their lesson's next review.
- Finishing counts for the streak.

## Acceptance

- Fixture tests: an attempt draws the right length and spread, and a second attempt on a large enough pool shares no questions with the first.
- A pool that's too small gives a clear build warning, and the app offers only the lengths the pool can fill.
- Leave and resume, offline, both themes, phone and desktop, keyboard.

## Motion

Moving between questions, and the results breakdown appearing in order (`choreograph`). Before the PR, run `find-animation-opportunities` on the feature and settle what it finds. Everything respects reduced motion (see the motion rules in `foundation/design-system`).

## Left to the builder

The draw algorithm within these rules, and the trend chart.

## Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** `/test-yourself`: pick a scope, a length, and options, take 20 to 30 random questions with no feedback until the end, then see the score by unit and concept, every answer, and past attempts.

**Architecture:** pure draw and length rules in `src/features/test-yourself/`, tested with fixtures. The attempt runs in the daily-quiz runner with `feedback: 'end'`. History comes from the `quizzes` view (`tests` by scope key). Nothing new is stored except the `timed` option on `quiz.start` (daily-quiz Task 2).

**Tech stack:** as in daily-quiz. Charts are plain SVG. No new dependencies.

**Spec:** this document, plus `lessons/daily-quiz` (Global constraints, the runner, `items`, `quizzes`, `scopeKey`), `lessons/review-and-mastery` (missed questions join review through `items`), `lessons/streak` (a finished test counts), and `content/content-format` (catalog question counts, cross-check 13).

### Global constraints

- **The daily-quiz Global constraints apply.**
- `TEST_LENGTHS = [20, 25, 30]`, `DEFAULT_LENGTH = 25`, difficulty mix 30% easy (difficulty 1), 40% medium (2), 30% hard (3) where the pool allows, and the no-repeat rule applies when the scope's pool holds at least twice the length.
- A scope whose pool can't fill 20 offers one shorter challenge of every question in it when it has at least `MIN_SHORT = 5`, and none below that (my call; see the hand-off).
- The soft timer gives 60 seconds per question. Overtime only shows; nothing stops. Elapsed time is `QuizState.activeSeconds` plus the visible time since the screen opened, so it survives leaving and coming back.
- No hints, and no right or wrong until the results.
- **The pool size warning already exists:** content-format cross-check 13 warns for each unit, course, and the path with fewer than 60 questions. This plan only checks it still matches the spec (Task 2).

### What this plan consumes that isn't on `main` yet

| Needed | From | Used by |
| --- | --- | --- |
| `timed` on `quiz.start`, `items`, `quizzes`, `scopeKey`, `QuizRunner`, `QuizResults`, `startQuiz`, `newQuizId`, `FIXTURE_CONTENT`, `makePool` | daily-quiz Tasks 2 to 5 | every task |
| `seededOrder` (`src/features/questions`), `useLessonIO`, `createMemoryIO`, `useActiveTime` | lesson-player Tasks 4 and 6 (MVP, this branch) | Tasks 2 to 4 |
| `content` from `@/content`, generated modules | content-format Task 10 | Tasks 3, 4 (page), 5 |
| Motion tokens and presets | design-system Task 12 | Task 6 |

### Review focus

1. **A pool too small for 20:** only the shorter challenge is offered, and a pool under 5 shows the scope as unavailable with the reason (Task 2 and Task 3 tests).
2. **A double tap on Start:** one `quiz.start`, one attempt (Task 3 test).
3. **"Only lessons I've started" with nothing started:** the scope shows that nothing is available and Start is disabled, instead of starting an empty quiz (Task 3 test).
4. **Leaving with the timer on, then coming back the next day:** the elapsed time picks up where it was, and overtime shows without blocking (Task 4 test).
5. **Starting a new challenge while one is unfinished:** the new one starts, and the older one stays in the quizzes view but is no longer offered to continue (Task 3 test).

### File structure

```
src/features/test-yourself/draw.ts          TEST_LENGTHS, offeredLengths, defaultLength, difficultyTargets, scopeQuestions, drawTest
src/features/test-yourself/scope.ts         TestScope, scopeOptions, poolSize, toQuizScope, toPoolScope
src/features/test-yourself/timer.ts         TEST_SECONDS_PER_QUESTION, timerText
src/features/test-yourself/breakdown.ts     breakdown
src/features/test-yourself/test-picker.tsx  TestPicker
src/features/test-yourself/test-screen.tsx  TestYourselfScreen (container), TestAttemptView, TestResultsView, TrendChart
app/(learn)/test-yourself/page.tsx          the route (placeholder.tsx removed)
tests/e2e/test-yourself.spec.ts
```

### Task 1: Mockup approval needed: picker, test-mode question, results

**Files:** create `docs/design/explorations/27-test-yourself.html` (or the next free number).

- [ ] **Step 1:** mock (phone and desktop, light and dark, with a reduced-motion switch): the scope picker with unit, course, and everything, "8 of 26 built", the lengths (with the short-challenge case and an unavailable scope), "Only lessons I've started", and the timer switch; a Continue card for an unfinished attempt; the question screen in test mode (no right or wrong, the soft timer, overtime); and results: the score, the breakdown by unit and concept, every question with your answer, the right one, and why, and past attempts at the same scope as a small trend. Show the breakdown appearing in order.
- [ ] **Step 2 (user): get the approval.** Record it here. Tasks 3, 4, and 6 don't start before it.
- [ ] **Step 3:** commit `docs(design): Test yourself mockup`.

### Task 2: Draw rules and lengths

**Files:** create `src/features/test-yourself/draw.ts`, `src/features/test-yourself/scope.ts`, `src/features/test-yourself/draw.test.ts`, `src/features/test-yourself/scope.test.ts`.

**Interfaces:**
- Consumes: `LessonQuestion`, `Catalog`, `PoolScope` from `@/content/types`, `ItemsView`, `LessonsView`, `QuizScope`, `seededOrder`.
- Produces:

```ts
// draw.ts
export const TEST_LENGTHS = [20, 25, 30] as const;
export const DEFAULT_LENGTH = 25;
export const MIN_SHORT = 5;
export function offeredLengths(poolSize: number): number[];   // lengths <= poolSize; else [poolSize] if >= MIN_SHORT; else []
export function defaultLength(offered: readonly number[]): number | null;   // 25 if offered, else the largest, else null
export function difficultyTargets(length: number): { 1: number; 2: number; 3: number };   // easy = hard = round(0.3 * length), medium = the rest
export function scopeQuestions(pool: readonly LessonQuestion[], onlyLessons: ReadonlySet<string> | null): LessonQuestion[];
export function drawTest(input: { pool: readonly LessonQuestion[]; length: number; lastAttempt: readonly string[] | null;
  items: ItemsView; seed: string }): string[];
// scope.ts
export type TestScope = { kind: 'unit'; courseId: string; unitId: string } | { kind: 'course'; courseId: string } | { kind: 'all' };
export function scopeOptions(catalog: Catalog, lessons: LessonsView): { scope: TestScope; title: string; built: number; total: number }[];
  // everything first, then each course followed by its units, in path order
export function poolSize(catalog: Catalog, scope: TestScope, onlyLessons: ReadonlySet<string> | null): number;   // from catalog question counts
export function toQuizScope(scope: TestScope): QuizScope;
export function toPoolScope(scope: TestScope): PoolScope;
```

- `drawTest`, in order:
  1. If `lastAttempt` is set and the pool holds at least `2 * length`, leave its questions out.
  2. Rank the rest: never attempted first, then oldest `items[id].lastAt`, ties in the order `seededOrder(n, seed)` gives the pool. When step 1 didn't apply, this ranking is what makes the least recently seen come first.
  3. Fill `difficultyTargets(length)` band by band. Within a band, take round-robin across lessons (lessons in seeded order), and within a lesson rotate through its concepts, always taking the best-ranked question left. A short band borrows from medium first, then from the other band.
  4. Order the result with `seededOrder` and `` `${seed}:order` ``.

- [ ] **Step 1: Write the failing tests** with `makePool`:
  - `offeredLengths(60)` is `[20, 25, 30]`, `(24)` is `[20]`, `(17)` is `[17]`, `(4)` is `[]`. `defaultLength([20])` is 20, and `([])` is null.
  - `difficultyTargets(20)` is `{1: 6, 2: 8, 3: 6}`, `(25)` is `{1: 8, 2: 9, 3: 8}`, `(30)` is `{1: 9, 2: 12, 3: 9}`.
  - **Length and spread:** from a 60-question pool over 5 lessons (20 per difficulty), a 25-question draw has 25 distinct IDs, 8 easy, 9 medium, 8 hard, every lesson between 3 and 7 times, and every concept at least once.
  - With only 3 hard questions in the pool, a 20-question draw has 3 hard and fills the rest from medium and easy.
  - **No repeat:** on a 60-question pool, a second 30-question draw given the first as `lastAttempt` shares no IDs with it. On a 40-question pool with length 25, the second draw puts never-seen questions first, so it shares at most 10.
  - The same input gives the same draw, and another seed gives a different one.
  - `scopeQuestions` with `onlyLessons` `{ hm-1 }` keeps only `hm-1` questions.
  - `scope.test.ts`: with `FIXTURE_CONTENT.catalog` and `hm-1` built, `scopeOptions` lists everything, `data-structures`, `hash-maps`, and `linked-lists` in that order, with `hash-maps` at `built: 1, total: 3`. `poolSize` for `hash-maps` is 18, and with only `hm-1` started it is 6. `toQuizScope` and `toPoolScope` map a unit scope to `{ kind: 'unit', course, unit }` and `{ kind: 'unit', id: unitId }`.
- [ ] **Step 2: Check the pool size warning.** In `src/content/build/load.test.ts`, confirm the cross-check 13 case asserts the message `Test yourself: unit "hash-maps" has 17 questions. A 30-question challenge with no repeats needs 60.` for a unit, a course, and the path. If one of the three is missing, add it (the build code stays as it is) and tell the Content orchestrator through the lead. Record the result here.
- [ ] **Step 3:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/test-yourself src/content/build/load.test.ts`. Expected: FAIL for the new files.
- [ ] **Step 4:** implement `draw.ts` and `scope.ts`.
- [ ] **Step 5:** run it again. Expected: PASS.
- [ ] **Step 6:** commit `feat(test-yourself): draw rules, lengths, and scopes`.

### Task 3: The scope picker, start, and resume

Needs Task 1's approval and Task 2. The route needs content-format Task 10.

**Files:** create `src/features/test-yourself/test-picker.tsx`, `src/features/test-yourself/test-screen.tsx` (container and attempt shell), `src/features/test-yourself/test-yourself.module.css`, `src/features/test-yourself/test-picker.test.tsx`, `src/features/test-yourself/test-screen.test.tsx`. Modify `app/(learn)/test-yourself/page.tsx`; delete its `placeholder.tsx`.

**Interfaces:**
- Produces:

```ts
export interface TestChoice { scope: TestScope; length: number; onlyStarted: boolean; timed: boolean }
export function TestPicker(props: { catalog: Catalog; lessons: LessonsView; unfinished: QuizState | null;
  onStart(choice: TestChoice): void; onContinue(quizId: string): void; starting: boolean }): JSX.Element;
export function latestUnfinishedTest(quizzes: QuizzesView): QuizState | null;   // the latest-started test quiz with no done
export function startTest(io: Pick<LessonIO, 'append'>, choice: TestChoice,
  input: { content: ContentApi; lessons: LessonsView; items: ItemsView; quizzes: QuizzesView }): Promise<string>;   // loads the pool, draws, calls startQuiz({ mode: 'test', timed }), returns the quizId
export function TestYourselfScreen(props: { content: ContentApi }): JSX.Element;   // reads ?attempt=<quizId>
```

- The picker defaults to everything, `defaultLength`, "Only lessons I've started" off, and the timer off. The length choices are `offeredLengths(poolSize(...))` for the chosen scope and filter. A scope with no offered length shows why ("Not enough questions here yet") and disables Start.
- `startTest`'s `lastAttempt` is the latest finished attempt's `questionIds` under `quizzes.tests[scopeKey(...)]`. The container disables Start while `startTest` runs, so a double tap starts one quiz, then puts `?attempt=<quizId>` in the URL so a reload reopens the same attempt.
- `unfinished` shows a Continue card at the top. Starting a new challenge doesn't touch the old one.

- [ ] **Step 1: Write the failing tests:**
  - `TestPicker` with `FIXTURE_CONTENT.catalog` shows "1 of 3 built" for Hash Maps when `hm-1` is built, and lengths `[18]` for Hash Maps (an 18-question pool), with 18 chosen.
  - With "Only lessons I've started" on and nothing started, Start is disabled and the reason shows.
  - `latestUnfinishedTest` returns the newer of two unfinished test quizzes and ignores a finished one and a daily one.
  - `startTest` over a memory IO appends one `quiz.start` with `mode: 'test'`, the scope, `timed`, and a draw of the chosen length. Clicking Start twice in the container calls it once.
  - The container with `?attempt=<id>` of an unfinished quiz renders the runner on its first unanswered question.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/test-yourself`. Expected: FAIL.
- [ ] **Step 3:** implement the picker, `startTest`, the container, and the page (wrap `useSearchParams` in `Suspense`).
- [ ] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build`. Expected: PASS.
- [ ] **Step 5:** commit `feat(test-yourself): scope picker, start, and resume`.

### Task 4: Test mode, timer, results, and history

Needs Task 3.

**Files:** create `src/features/test-yourself/timer.ts`, `src/features/test-yourself/breakdown.ts`, and their tests. Modify `test-screen.tsx` (add `TestAttemptView`, `TestResultsView`, `TrendChart`) and `test-screen.test.tsx`.

**Interfaces:**
- Produces:

```ts
// timer.ts
export const TEST_SECONDS_PER_QUESTION = 60;
export function timerText(budgetSeconds: number, elapsedSeconds: number): string;
  // remaining > 0: `${Math.ceil(remaining / 60)} min left`; else `Over by ${Math.floor(-remaining / 60)} min` ("Over by 0 min" never shows: 0 to 59 over reads "Time's up")
// breakdown.ts
export interface BreakdownRow { id: string; title: string; right: number; total: number }
export function breakdown(rows: readonly ResultRow[], catalog: Catalog): { byUnit: BreakdownRow[]; byConcept: BreakdownRow[] };
  // path order; a concept's id is "<lessonId>/<conceptId>" and its title the concept's title
// test-screen.tsx
export function TestAttemptView(props: { quiz: QuizState; questions: ReadonlyMap<string, LessonQuestion>; onFinished(r: QuizResultData): void }): JSX.Element;   // QuizRunner with feedback 'end' and, when timed, the timer in `header`
export function TestResultsView(props: { data: QuizResultData; catalog: Catalog; history: readonly QuizState[] }): JSX.Element;
export function TrendChart(props: { points: readonly { day: string; ratio: number }[]; label: string }): JSX.Element;   // SVG polyline plus a text summary
```

- The timer text updates every 15 seconds (it's a number being read, so it doesn't tick every second), from `quiz.activeSeconds` plus the visible seconds since mount.
- Results: the score heading from `QuizResults`, the by-unit and by-concept breakdown, every question (`showAll`), then past attempts at the same scope (score and date for each finished attempt, oldest first) and the `TrendChart`. Missed questions reach review through `items` with no extra work, and the streak counts the `quiz.done` (streak Task 2).

- [ ] **Step 1: Write the failing tests:**
  - `timerText(1500, 0)` is `'25 min left'`, `(1500, 1450)` is `'1 min left'`, `(1500, 1530)` is `"Time's up"`, `(1500, 1700)` is `'Over by 3 min'`.
  - `breakdown` over 4 rows from `hm-1` (2 right) and `ll-1` (1 of 2 right) gives `byUnit` hash-maps `2 of 2` before linked-lists `1 of 2`, and concept rows with the concept titles.
  - `TestAttemptView` shows no right or wrong after an answer and moves on. With `timed` and `activeSeconds: 1450` on a 25-question quiz, the header reads "1 min left".
  - `TestResultsView` lists every question, both breakdowns, and 2 past attempts with their scores, and the chart's text summary names the latest and best scores.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/test-yourself`. Expected: FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run lint`. Expected: PASS.
- [ ] **Step 5:** commit `feat(test-yourself): test mode, soft timer, results, and history`.

### Task 5: Playwright suite

Needs Task 4 and content-format Task 10. The reference unit has 17 questions, so the real app offers only the short challenge; the full-length cases run on seeded fixture content only in the unit tests above.

**Files:** create `tests/e2e/test-yourself.spec.ts`.

- [ ] **Step 1: Write the cases** (all 6 projects):
  - The picker offers only the 17-question challenge for Hash Maps, Data Structures, and everything, and shows "0 of 1 built" (or the real count) for Hash Maps.
  - **Leave and resume:** start, answer 5, reload: the same attempt continues on question 6 with no right or wrong shown. Go to `/` and back: the Continue card opens it.
  - **Finish:** answer all: results show the score, both breakdowns, and every question. A second attempt adds a second history row.
  - **Timer:** with the timer on, the header shows minutes left. Merging 1,100 seconds of `active` for the quiz shows overtime, and answering still works.
  - **Keyboard only:** pick a scope and length, start, and answer by keyboard.
  - **Offline** (`test.fixme` until app-shell Task 5): an attempt continues offline.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test tests/e2e/test-yourself.spec.ts`. Expected: PASS.
- [ ] **Step 3:** commit `test(test-yourself): Playwright suite`.

### Task 6: Motion pass

Needs design-system Task 12 and Task 1's approved motion.

**Files:** modify `test-screen.tsx` and its CSS Module, and `tests/e2e/test-yourself.spec.ts`.

- [ ] **Step 1:** with the `choreograph` skill: moving between questions uses the runner's motion (daily-quiz Task 10), and on results the score, then the unit rows, then the concept rows appear in order with the approved stagger. The timer and the question text never animate.
- [ ] **Step 2: Write the failing e2e case:** with `reducedMotion: 'reduce'`, every results Animation is opacity-only and every row is visible at the end.
- [ ] **Step 3:** run `find-animation-opportunities` on `src/features/test-yourself`, settle what it finds, and record the result here.
- [ ] **Step 4:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run verify`. Expected: PASS.
- [ ] **Step 5:** commit `feat(test-yourself): results appear in order`.

## Tracker

- [ ] Task 1: Mockup approved (picker, test-mode question, results)
- [ ] Task 2: Draw rules and tests (pool size warning checked: already built in content-format cross-check 13)
- [ ] Task 3: Scope picker, start, resume
- [ ] Task 4: Test mode, results, history
- [ ] Task 5: Playwright suite
- [ ] Task 6: Motion pass (`find-animation-opportunities`, reduced motion checked)
