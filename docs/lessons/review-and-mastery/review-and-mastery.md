# Review and mastery

Part of **Lessons**. Spaced review, the three mastery levels (floors on the path home), review sessions, and diagnostics.

## Spec

### Mastery levels

| Level | Meaning | Building | Next review after a pass |
| --- | --- | --- | --- |
| 1 | learned (lesson finished) | 1 floor | 1 day |
| 2 | reviewed once | 2 floors | 4 days |
| 3 | mastered | 3 floors (a small tree in dark mode) | 14 days, then 30 days on each later pass |

The intervals follow the earlier proposal ("about a day, then a few days, then every couple of weeks"). The exact numbers are **my call**.

- A lesson is **due** when its next review date arrives. A due lesson fades on the path home, but keeps its floors. Nothing is ever demolished.
- **Passing a review** (at least 2 of 3 items, or all of them if there are fewer than 3, answered `good`) raises the level by one, up to 3, and sets the next date.
- **Failing** keeps the level and makes the lesson due again in 1 day. **(my call)**
- Items flagged during the lesson (a missed Again step, a probe rated Missed it or Partly, a revealed puzzle) join the lesson's next review, even before it is due.

### Review session (needs a mockup first)

- Opened from the Review tab (it shows the due count) or "Review now" on a due building.
- Up to 10 items, taken from due lessons (oldest due first), up to 3 per lesson. **(my call)**
- Items come from the lesson's question pool, its puzzles, and its probes. Missed questions come back first, so you meet them again. Then fresh pool questions are used, so a review isn't the same quiz every time.
- The session ends on a short summary, with floors added in the island art.
- Finishing a session logs `review.session`, which counts for the streak.

### Diagnostic (needs a mockup first)

- Optional, never a gate. Every unit that isn't fully built offers "Already know this? Take the diagnostic": 10 questions drawn at random from the unit's question pool, at least one per lesson, no hints. 9 of 10 passes. **(my call)**
- A course diagnostic runs every unit's diagnostic in a row, and logs each unit as its own quiz (`quiz.start` with a unit scope, then `quiz.done` with `passed`), because the local store only builds lessons from a passed unit-scope diagnostic. The welcome card offers one for Data Structures, to find where to start.
- Passing marks the unit's unbuilt lessons as level 1 (built, due tomorrow), so review still confirms them. Lessons already built keep their level. Failing changes nothing and shows which lessons to start with.

## Acceptance

- A fixture-driven test walks one lesson from level 1 to 3 through simulated days, including a failed review in between.
- Due counts on the Review tab, the path home, and the side panel always agree (one derived view).
- A diagnostic pass builds the unit's lessons, and their buildings appear as level 1.
- Two diagnostics on the same unit, one after the other, draw different questions when the pool allows.

## Motion

Floors going up on the session summary, and faded buildings coming back to full color (`choreograph`). Before the PR, run `find-animation-opportunities` on the feature and settle what it finds. Everything respects reduced motion (see the motion rules in `foundation/design-system`).

## Left to the builder

Item selection tie-breaks, the summary screen layout (after the mockup), and how the interval table is configured.

## Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** mastery levels and due dates derived from events, review sessions on `/review` with a summary that adds floors, and unit and course diagnostics on `/diagnostic/<course>/<unit>`.

**Architecture:** one pure `mastery` view (on the local-store extension point) is the single source for levels, due dates, fading, and due counts, so the Review tab, the path home, and the side panel can't disagree. Session planning and the diagnostic draw are pure functions over view results and loaded lessons. Screens reuse the daily-quiz runner and question view, the puzzle and hint flow, and the lesson player's probe view.

**Tech stack:** as in daily-quiz. No new dependencies.

**Spec:** this document, plus `lessons/daily-quiz` (its Global constraints, the runner, the `items` and `quizzes` views), `foundation/local-store` (the `lessons` view and diagnostic build rule), `content/content-format` (`BuiltLesson`, `reviewItems`, `Unit.diagnostic`), `lessons/puzzles-and-hints`, `lessons/lesson-player`, `path-home/islands`, and `foundation/design-system` (motion prototype 3, "review adding a floor").

### Global constraints

- **The daily-quiz Global constraints apply**, including the order across the Milestone 2 plans: Task 2 here runs right after daily-quiz Task 6.
- The intervals are the spec's table, kept in one constant: learned to first review 1 day, reaching level 2 then 4 days, reaching level 3 then 14 days, each later pass at level 3 then 30 days, a failed review 1 day.
- Due dates are calendar days (`YYYY-MM-DD`) computed from the `day` of the event that set them. A lesson is due when `dueDay <= ctx.today`. Faded means due.
- Review sessions log `review.item` with `sessionId`, `of`, and `kind` (daily-quiz Task 2), and end with `review.session` with `sessionId` and `itemCount`.
- No hints on review questions or diagnostic questions. Puzzles in review keep the three-level hint flow; a reveal makes the result `again`.

### What this plan consumes that isn't on `main` yet

| Needed | From | Used by |
| --- | --- | --- |
| Optional event fields, `items`, `quizzes`, `QuizRunner`, `QuizResults`, `startQuiz`, `newQuizId`, answer text, `FIXTURE_CONTENT`, `makePool` | daily-quiz Tasks 2 to 5 | every task |
| `rise`, `land`, `playMotion`, `useReducedMotion`; the approved prototype "review adding a floor" | design-system Tasks 11 and 12 | Task 9 |
| `content` from `@/content`, generated modules | content-format Task 10 | Tasks 4, 7 (pages), 8 |
| `QuestionView`, `grade`, `isComplete`, `seededOrder` (`src/features/questions`); `BlockPuzzle`, `checkPlacement`, `canCheck`, `sanitizePlaced`, `PUZZLE_COPY` (`src/features/puzzle`); `HintFlow`, `ANSWER_NOTES`, `hintsUsedOf` (`src/features/hints`); the probe step (`src/features/lesson/steps/probe-step.tsx`); `FeedbackArt`; `useLessonIO`, `createMemoryIO`; `useActiveTime` | puzzles-and-hints and lesson-player (MVP, this branch) | Tasks 3, 4, 6, 7 |
| `IslandScene` (the shape lesson-player Task 15 asked path-home for, plus an optional `levels` override so the summary can show the levels from before the session), faded buildings, and the Review tab count | path-home islands and popovers-and-navigation | Task 5 (art), Task 8 (agreement checks) |

`Button`, `ButtonLink`, `Card`, `FeedbackDialog`, and `ProgressBar` are on `main` (PR #16).

### Review focus

1. **Two devices review the same due lesson on the same day, then sync:** the level goes up once, because a review of a lesson that is no longer due doesn't change its level (Task 2 test).
2. **Leaving a review partway:** every lesson whose items were all answered keeps its result, a lesson with only some answered changes nothing, and every logged item still counts as a miss or a hit (Task 2 and Task 4 tests).
3. **A flagged item removed from content:** the planner skips it and fills from the rest of the lesson (Task 3 test).
4. **A lesson finished at 23:59:** it is due on the next calendar day, a few minutes later, not 24 hours later (Task 2 test).
5. **A unit pool smaller than its diagnostic size:** the diagnostic is shorter and its pass mark scales, so it can still pass (Task 6 test).

### File structure

```
src/store/views/days.ts                  addDays, dayDiff
src/store/views/mastery.ts               mastery view, INTERVALS, passNeeded
src/features/review/plan.ts              planReview, nextReviewText
src/features/review/review-actions.ts    logReviewItem, finishReviewSession, resultFor
src/features/review/review-session.tsx   ReviewScreen (container), ReviewSessionView, review items
src/features/review/review-summary.tsx   summaryRows, ReviewSummary
src/features/diagnostic/draw.ts          drawDiagnostic, passMarkFor, diagnosticOutcome, offersDiagnostic
src/features/diagnostic/course-run.ts    courseRunState
src/features/diagnostic/diagnostic-screen.tsx   DiagnosticScreen, UnitDiagnosticView, CourseDiagnosticView
src/features/diagnostic/diagnostic-offer.tsx    DiagnosticOffer, diagnosticHref
app/(learn)/review/page.tsx, app/(learn)/diagnostic/[course]/[unit]/page.tsx   (placeholders removed)
tests/e2e/review.spec.ts, tests/e2e/diagnostic.spec.ts
```

### Task 1: Mockup approval needed: review session, summary, and diagnostic

**Files:** create `docs/design/explorations/24-review.html` (or the next free number).

- [ ] **Step 1:** build the mockup, phone and desktop, light and dark, with a reduced-motion switch:
  - the Review tab landing: the due count, Start, and the empty state ("Nothing due" with the next review day)
  - a review item of each kind: a question (with feedback), a puzzle (with the hint control), and a probe (reveal, then the three ratings)
  - the session summary: per lesson, the floor added or kept and the next review day, with the unit's island art and the floor going up (motion from design-system prototype 3)
  - the diagnostic: the offer link wording ("Already know this? Take the diagnostic"), its intro, a question in end-of-quiz mode, results for a pass (lessons built at level 1) and a fail ("Start with" links), and the course diagnostic moving from one unit to the next
- [ ] **Step 2 (user): get the approval.** Record it here. Tasks 4, 5, 7, and 9 don't start before it.
- [ ] **Step 3:** commit `docs(design): review session and diagnostic mockup`.

### Task 2: Day math and the mastery view

**Files:** create `src/store/views/days.ts`, `src/store/views/mastery.ts`, `src/store/views/days.test.ts`, `src/store/views/mastery.test.ts`. Modify `src/store/views/index.ts` and `src/store/views/types.test.ts`.

**Interfaces:**
- Consumes: `lessonsView`, `itemsView`, `quizzesView` (through `ctx.view`), daily-quiz Task 2's fields.
- Produces (`VIEWS` gains `masteryView`):

```ts
// days.ts (pure, UTC date math on "YYYY-MM-DD")
export function addDays(day: string, n: number): string;
export function dayDiff(from: string, to: string): number;          // whole days from `from` to `to`
// mastery.ts
export const INTERVALS = { learned: 1, toLevel2: 4, toLevel3: 14, atLevel3: 30, fail: 1 } as const;
export type Level = 0 | 1 | 2 | 3;
export function passNeeded(of: number): number;                     // of >= 3 ? 2 : of
export interface LessonMastery {
  level: Level;                  // 0 = not built
  builtDay: string | null;
  dueDay: string | null;         // null when not built
  due: boolean;                  // dueDay <= today (the building fades)
  lastReviewDay: string | null;  // the day of the last judged review
  flagged: string[];             // items.openByLesson[lesson], for the next review
}
export interface MasteryView {
  lessons: Record<string, LessonMastery>;   // every catalog lesson
  dueLessons: string[];                     // due lessons, earliest dueDay first, then path order
  dueCount: number;                         // dueLessons.length (the Review tab, path home, and side panel show this)
  nextDueDay: string | null;                // the earliest dueDay among built lessons that aren't due
}
export const masteryView: ViewDef<'mastery', MasteryView>;
```

- The rules:
  1. **Built:** the event that builds a lesson in `lessons` (its first `lesson.done`, or a passed unit-scope diagnostic `quiz.done`) gives `level: 1`, `builtDay` = that event's `day`, and `dueDay = addDays(builtDay, INTERVALS.learned)`.
  2. **A judged review:** `review.item` events with a `sessionId` and an `of` are grouped by `(sessionId, lesson)`. When a group has `of` distinct item IDs, it is judged on the `day` of the event that completed it. Items without `sessionId` or `of`, extra items past `of`, and items for unbuilt lessons judge nothing.
  3. A judged review counts only if the lesson is due on that day (`dueDay <= day`). Otherwise it changes nothing.
  4. **Pass:** at least `passNeeded(of)` items with `result: 'good'` and `revealed: false`. Level 1 becomes 2 with `dueDay = day + 4`; level 2 becomes 3 with `day + 14`; level 3 stays with `day + 30`.
  5. **Fail:** the level stays and `dueDay = day + 1`.
  6. A lesson built by a diagnostic after it was already built keeps its level (the `lessons` first-wins rule).

- [ ] **Step 1: Write the failing tests:**
  - `days.test.ts`: `addDays('2026-01-31', 1)` is `'2026-02-01'`, `addDays('2026-03-07', 1)` is `'2026-03-08'` (DST in the US, no effect), `addDays('2026-12-31', 30)` is `'2027-01-30'`, and `dayDiff('2026-01-01', '2026-01-15')` is 14.
  - **The walk from level 1 to 3** (the acceptance test), one lesson `hm-1`, each step checked with `runView(masteryView, events, { today })`:
    - `lesson.done` on `2026-01-01`: today `2026-01-01` gives level 1, `dueDay: '2026-01-02'`, `due: false`. Today `2026-01-02` gives `due: true`, `dueCount: 1`.
    - A session `s1` on `2026-01-02` with `of: 3` and 2 of 3 `good`: level 2, `dueDay: '2026-01-06'`.
    - A session `s2` on `2026-01-03` (not due): nothing changes.
    - A session `s3` on `2026-01-06` with 1 of 3 `good`: level 2, `dueDay: '2026-01-07'`.
    - A session `s4` on `2026-01-07` with 3 of 3: level 3, `dueDay: '2026-01-21'`. A session `s5` on `2026-01-21` passing: level 3, `dueDay: '2026-02-20'`.
  - A `good` item with `revealed: true` doesn't count toward a pass. `of: 2` needs 2 `good`. `of: 1` needs 1.
  - **Partly done:** a session with `of: 3` and only 2 items logged changes nothing.
  - **Two devices, same day:** `dev-a` and `dev-b` each log a passing session for `hm-1` on `2026-01-02`: level 2 (not 3), `dueDay: '2026-01-06'`.
  - **23:59:** `lesson.done` with `day: '2026-01-01'` and an `at` of 23:59 that day, viewed with today `2026-01-02`: due.
  - A unit diagnostic pass on `2026-01-05` builds `ll-1` and `ll-2` at level 1, due `2026-01-06`. `hm-1` built earlier at level 2 keeps level 2 after a later diagnostic on its unit.
  - `flagged` for `hm-1` equals `items.openByLesson['hm-1']`. `dueLessons` orders an older `dueDay` first, and equal days in path order. `nextDueDay` is the earliest future `dueDay`.
  - A reset covering the `lesson.done` gives level 0. A lesson not in the catalog is ignored.
  - Types: `expectTypeOf<ViewResult<'mastery'>>().toEqualTypeOf<MasteryView>()`.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/store/views`. Expected: FAIL.
- [ ] **Step 3:** implement both files (one pass over the events) and register the view.
- [ ] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/store && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: PASS (and the perf tripwire, if on `main`).
- [ ] **Step 5:** commit `feat(store): mastery view with levels, due days, and fading`. Tell the lead: path-home reads `mastery` for floors, fading, and the Review count from here on.

### Task 3: Planning a review session

**Files:** create `src/features/review/plan.ts` and `src/features/review/plan.test.ts`.

**Interfaces:**
- Consumes: `MasteryView` (Task 2), `ItemsView`, `ItemKind` (daily-quiz Task 4), `BuiltLesson` from `@/content/types`, `seededOrder`.
- Produces:

```ts
export const SESSION_MAX = 10;
export const PER_LESSON_MAX = 3;
export interface ReviewItemRef { lesson: string; itemId: string; kind: ItemKind; of: number }
export interface ReviewPlan { sessionId: string; items: ReviewItemRef[] }
export function nextReviewText(today: string, dueDay: string): string;   // 'tomorrow', 'in 2 weeks', 'in 4 days'
export function planReview(input: {
  mastery: MasteryView; items: ItemsView;
  lessons: ReadonlyMap<string, BuiltLesson>;   // at least every due lesson the plan may use
  focus?: string;                              // "Review now" on one building: this lesson goes first if due
  sessionId: string;
}): ReviewPlan;
```

- Lesson order: `focus` first if it is due, then `mastery.dueLessons`. A due lesson missing from `lessons` is skipped.
- Per lesson, up to `PER_LESSON_MAX`: first its `flagged` items that still exist in content (an ID in `questionPool` is a `question`; a `build` step ID is a `puzzle`; a `probe` step ID is a `probe`), in flagged order. Then fresh `questionPool` questions: never attempted first, then oldest `items[id].lastAt`, ties in the order `seededOrder(n, sessionId)` gives the lesson's `questionPool`.
- `nextReviewText`: 1 day is "tomorrow", a whole number of weeks is "in N weeks" ("in 1 week" for 7), anything else "in N days". 0 or less is "today".
- Stop at `SESSION_MAX` items. A lesson cut short by the cap gets fewer items. `of` is the number of items that lesson actually has in this plan.

- [ ] **Step 1: Write the failing tests** with `FIXTURE_CONTENT` lessons (loaded through `loadLesson`; `hm-1` has the build step `hm-1-build` and the probe step `hm-1-probe`):
  - 4 due lessons give 10 items: 3, 3, 3, and 1, in `dueLessons` order, with `of` 3, 3, 3, 1.
  - With `focus: 'hm-3'` (due), `hm-3`'s items come first. With `focus` on a lesson that isn't due, the order is unchanged.
  - `hm-1` with flagged `hm-1-q4` and `hm-1-build`: those 2 come first with kinds `question` and `puzzle`, then 1 fresh question. A flagged `hm-1-probe` comes with kind `probe`.
  - A flagged ID not in content is skipped and the lesson still gets 3 items.
  - Fresh order: a never-answered question comes before one answered yesterday, which comes before none of those answered today.
  - The same input gives the same plan. Another `sessionId` can change the tie order but not the counts.
  - No due lessons give `items: []`.
  - `nextReviewText('2026-01-02', '2026-01-03')` is "tomorrow", `'2026-01-16'` is "in 2 weeks", `'2026-01-06'` is "in 4 days", `'2026-02-01'` is "in 30 days", and `'2026-01-02'` is "today".
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/review/plan.test.ts`. Expected: FAIL.
- [ ] **Step 3:** implement `planReview`.
- [ ] **Step 4:** run it again. Expected: PASS.
- [ ] **Step 5:** commit `feat(review): review session planner`.

### Task 4: The review session screen and route

Needs Task 1's approval, Task 3, and the shared puzzle, hint, question, and probe modules. The route needs content-format Task 10.

**Files:** create `src/features/review/review-actions.ts`, `src/features/review/review-session.tsx`, `src/features/review/review-session.module.css`, `src/features/review/review-actions.test.ts`, `src/features/review/review-session.test.tsx`. Modify `app/(learn)/review/page.tsx`; delete its `placeholder.tsx`.

**Interfaces:**
- Consumes: Task 3, the modules in the table above, `MdInline`, `inlineText`, `FeedbackDialog`, and `nextReviewText` (Task 3, for the empty state). If the probe step's markup is tied to the player's state, extract a presentational `ProbeView({ step, revealed, rating, onReveal, onRate })` from `probe-step.tsx` in this task and have the player use it too.
- Produces:

```ts
// review-actions.ts
export function resultFor(kind: ItemKind, outcome: { correct: boolean; revealed: boolean } | { rating: 'missed' | 'partly' | 'nailed' }): 'again' | 'good';
export function logReviewItem(io: Pick<LessonIO, 'append'>, input: { sessionId: string; ref: ReviewItemRef; result: 'again' | 'good';
  hintsUsed: 0 | 1 | 2; revealed: boolean }): Promise<void>;
export function finishReviewSession(io: Pick<LessonIO, 'append'>, input: { sessionId: string; itemCount: number }): Promise<void>;
// review-session.tsx
export function ReviewScreen(props: { content: ContentApi }): JSX.Element;    // container; reads ?lesson= as focus
export function ReviewSessionView(props: { plan: ReviewPlan; lessons: ReadonlyMap<string, BuiltLesson>;
  onDone(itemCount: number): void }): JSX.Element;   // appends through useLessonIO()
```

- The container reads `mastery` and `items` through `useLessonIO()`, loads the due lessons with `content.loadLesson`, and makes one plan on Start with `sessionId = crypto.randomUUID()`. It pins the plan and keeps the `mastery` value from Start as `before` for the summary (Task 5). With nothing due, it shows the empty state with `nextReviewText(today, mastery.nextDueDay)`.
- Each item logs one `review.item` when it ends:
  - a question when committed: `QuestionView` with seed `` `${sessionId}:${itemId}` ``, no hints, and the feedback dialog as in the daily quiz (`FeedbackArt`, message `inlineText(grade.why)`);
  - a puzzle when solved or revealed: `BlockPuzzle` with `HintFlow` (`ANSWER_NOTES.puzzle`), checked with `checkPlacement`; a wrong Check opens the dialog with `outcome.message` and Try again, and logs nothing yet; `hintsUsed` is `hintsUsedOf(level)`;
  - a probe when rated.
- After the last item: `finishReviewSession` with the number of items logged, then the summary. Leaving early logs nothing more, and no `review.session` is written.
- The container calls `useActiveTime('review', sessionId, io.append)`. `useSearchParams` needs a `Suspense` boundary in the page.

- [ ] **Step 1: Write the failing tests:**
  - `resultFor('question', { correct: true, revealed: false })` is `good`; `resultFor('puzzle', { correct: false, revealed: true })` (a reveal) is `again`; `resultFor('probe', { rating: 'partly' })` is `again` and `nailed` is `good`.
  - `logReviewItem` appends `review.item` with `lesson`, `itemId`, `result`, `hintsUsed`, `revealed`, `sessionId`, `of`, and `kind`.
  - `ReviewSessionView` with a 3-item plan (question, puzzle, probe) and a memory IO: a right question logs `good`; a puzzle with two hints then solved logs `good` with `hintsUsed: 2`; revealing logs `again` with `revealed: true`; a probe rated Missed it logs `again`; then `onDone(3)` is called and `review.session` is appended once with `itemCount: 3`.
  - A wrong puzzle Check logs nothing and shows Try again.
  - The container with `dueCount: 0` shows the empty state and the next review day.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/review`. Expected: FAIL.
- [ ] **Step 3:** implement the actions, the item screens, the session view, the container, and the page.
- [ ] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run lint && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build`. Expected: PASS.
- [ ] **Step 5:** commit `feat(review): review session screen on /review`.

### Task 5: The session summary

Needs Tasks 1 and 4. The island art needs path-home's island scene function; until it is on `main`, the `art` slot is empty and the Tracker notes it.

**Files:** create `src/features/review/review-summary.tsx`, `src/features/review/review-summary.module.css`, `src/features/review/review-summary.test.tsx`. Modify `review-session.tsx`.

**Interfaces:**
- Produces:

```ts
export interface SummaryRow { lesson: string; before: LessonMastery; after: LessonMastery }
export function summaryRows(before: MasteryView, after: MasteryView, lessonIds: readonly string[]): SummaryRow[];
export function ReviewSummary(props: { rows: readonly SummaryRow[]; today: string; lessonTitle(id: string): string;
  art?(unitId: string, rows: readonly SummaryRow[]): ReactNode }): JSX.Element;
```

- A row whose level went up reads "Floor N is up. Next review <text>." A row that stayed reads "Stays at floor N. It comes back <text>." Exact copy follows the approved mockup.
- The container passes `IslandScene` for each unit in the session as `art`, with `levels` from `before` (the motion task then plays the change to `after`). Until path-home ships the `levels` override, it shows the `after` state.

- [ ] **Step 1: Write the failing tests:** `summaryRows` keeps the plan's lesson order and drops lessons not in the plan. `ReviewSummary` renders "Floor 2 is up" for a 1 to 2 row and "Stays at floor 2" for a failed one.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/review/review-summary.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** implement, and show it after `finishReviewSession` with the `mastery` value once it reflects the session.
- [ ] **Step 4:** run it again. Expected: PASS.
- [ ] **Step 5:** commit `feat(review): session summary with floors added`.

### Task 6: The diagnostic draw and outcome

**Files:** create `src/features/diagnostic/draw.ts`, `src/features/diagnostic/course-run.ts`, `src/features/diagnostic/draw.test.ts`, `src/features/diagnostic/course-run.test.ts`.

**Interfaces:**
- Consumes: `LessonQuestion`, `UnitSummary` from `@/content/types`, `QuizzesView`, `QuizState`, `LessonsView`, `GroupState`, `seededOrder`.
- Produces:

```ts
// draw.ts
export function drawDiagnostic(input: { pool: readonly LessonQuestion[]; lessonIds: readonly string[]; count: number;
  previous: readonly string[]; seed: string }): string[];
export function passMarkFor(unit: Pick<UnitSummary, 'diagnostic'>, drawn: number): number;   // drawn === questions ? pass : ceil(drawn * pass / questions)
export function diagnosticOutcome(input: { unit: UnitSummary; quiz: QuizState; lessons: LessonsView }):
  { passed: boolean; startWith: string[] };   // startWith: unbuilt lessons in unit order with a missed question, else the first unbuilt one
export function offersDiagnostic(group: GroupState | undefined): boolean;                // built < total
// course-run.ts
export function courseRunState(quizzes: QuizzesView, courseId: string, unitIds: readonly string[]):
  { runId: string | null; doneUnits: string[]; current: string | null; finished: boolean };
```

- `drawDiagnostic` draws `min(count, pool)` questions: one per lesson that has questions first (seeded), then the rest at random. It leaves out `previous` when the pool without them can still fill `count` and still cover every lesson. Otherwise non-previous questions come first. The order is `seededOrder` with the seed.
- `courseRunState` looks at the latest run (quizzes with `run` set and a unit scope in this course, by start). `current` is that run's unfinished unit quiz, or else the next ID in `unitIds` with no done quiz in the run. `finished` is true when none remain. With no run, `runId` is null and `current` is `unitIds[0] ?? null`.

- [ ] **Step 1: Write the failing tests** with `makePool`:
  - A unit of 3 lessons with 6 questions each, count 10: 10 distinct IDs, each lesson at least once.
  - **Two in a row differ:** a pool of 3 lessons with 8 questions each (24), count 10: the second draw, given the first as `previous`, shares no IDs with it. With the 18-question pool it shares as few as it can (at most 2).
  - A 7-question pool gives 7. `passMarkFor({ diagnostic: { questions: 10, pass: 9 } }, 10)` is 9, and for 7 drawn it is 7.
  - `diagnosticOutcome` with 9 of 10 right is a pass. With misses in `hm-2` and `hm-3` and `hm-1` built, `startWith` is `['hm-2', 'hm-3']`. With every miss in a built lesson, it is the first unbuilt lesson.
  - `offersDiagnostic({ built: 3, total: 3, next: null })` is false, and `{ built: 1, total: 3 }` is true.
  - `courseRunState`: with no run, `current` is the first unit. After the first unit's quiz in run `r1` is done, `current` is the second. With every unit done, `finished` is true. A newer run `r2` replaces `r1`.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/diagnostic`. Expected: FAIL.
- [ ] **Step 3:** implement both files.
- [ ] **Step 4:** run it again. Expected: PASS.
- [ ] **Step 5:** commit `feat(diagnostic): diagnostic draw, pass mark, and course runs`.

### Task 7: The diagnostic screens, route, and offer link

Needs Task 1's approval and Task 6. The route needs content-format Task 10.

**Files:** create `src/features/diagnostic/diagnostic-screen.tsx`, `src/features/diagnostic/diagnostic-offer.tsx`, `src/features/diagnostic/diagnostic-screen.test.tsx`, `src/features/diagnostic/diagnostic-offer.test.tsx`. Modify `app/(learn)/diagnostic/[course]/[unit]/page.tsx`; delete its `placeholder.tsx`.

**Interfaces:**
- Consumes: Task 6, `QuizRunner`, `QuizResults`, `startQuiz`, `newQuizId`.
- Produces:

```ts
export function DiagnosticScreen(props: { content: ContentApi; courseId: string; unitId: string | 'all' }): JSX.Element;   // container
export function UnitDiagnosticView(props: { unit: UnitSummary; quiz: QuizState | null; questions: ReadonlyMap<string, LessonQuestion>;
  lessons: LessonsView; onStart(): void; onFinished(r: QuizResultData): void }): JSX.Element;
export function CourseDiagnosticView(props: { units: readonly UnitSummary[]; run: ReturnType<typeof courseRunState>;
  quizzes: QuizzesView; children: ReactNode }): JSX.Element;
export function diagnosticHref(courseId: string, unitId: string | 'all'): string;   // '/diagnostic/<course>/<unit>'
export function DiagnosticOffer(props: { courseId: string; unitId: string | 'all'; group: GroupState | undefined }): JSX.Element | null;
```

- **Unit:** an unfinished diagnostic for this unit (the latest in `quizzes.diagnostics`, with `run: null` and no `done`) resumes. Otherwise the intro offers Start, which draws with `previous` = the last diagnostic's IDs on this unit and calls `startQuiz({ mode: 'diagnostic', scope: { kind: 'unit', course, unit } })`. The runner uses `feedback: 'end'` and `passMark: passMarkFor(unit, drawn)`. Results: on a pass, the unit's newly built lessons; on a fail, the "Start with" links; then `QuizResults`.
- **Course (`all`):** the units are the course's units that aren't fully built, in course order. A new run gets `run = newQuizId()`, and each unit's `quiz.start` carries it. Each unit runs as above, one after another, with the unit's title between them. When `finished`, it shows each unit's pass or fail.
- `DiagnosticOffer` renders a quiet `ButtonLink` "Already know this? Take the diagnostic" only when `offersDiagnostic(group)`. Placing it in the unit popover and the welcome card is path-home's and app-shell Task 9's job: tell the lead it is ready.

- [ ] **Step 1: Write the failing tests:**
  - `UnitDiagnosticView` with no quiz shows Start. With an unfinished quiz it shows the runner on the first unanswered question.
  - Finishing with 9 of 10 right on a memory IO logs `quiz.done` with `passed: true`, then shows the pass result listing the unbuilt lessons. 8 of 10 shows "Start with" links.
  - `CourseDiagnosticView` with `current: 'linked-lists'` shows that unit's title, and with `finished` lists every unit's result.
  - `DiagnosticOffer` renders nothing for a fully built unit and a link to `/diagnostic/data-structures/hash-maps` otherwise.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/diagnostic`. Expected: FAIL.
- [ ] **Step 3:** implement the views, the container, the offer, and the page (keep its `generateStaticParams`).
- [ ] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build`. Expected: PASS.
- [ ] **Step 5:** commit `feat(diagnostic): unit and course diagnostics`.

### Task 8: Playwright suites

Needs Tasks 4, 5, and 7, and content-format Task 10. The agreement checks need path-home's Review count and faded buildings on `main`; until then they are `test.fixme('needs path-home')`.

**Files:** create `tests/e2e/review.spec.ts` and `tests/e2e/diagnostic.spec.ts`.

- [ ] **Step 1: Write the cases** (all 6 projects; seed with `mergeEvents` and `ev()` dated yesterday):
  - **Due:** after a `lesson.done` for the reference lesson dated yesterday, `query('mastery')` gives `dueCount: 1`. The Review tab count, the side panel's reviews due, and the path home's faded building all show it (fixme until path-home).
  - **Pass:** start the review and answer every item right (questions from the generated pool, the puzzle by its stored answer, the probe rated Nailed it): the summary says floor 2 is up, `mastery` gives level 2 and `due: false`, and the building is no longer faded (fixme until path-home).
  - **Fail:** answer 2 of 3 wrong: the summary says it stays, and `dueDay` is tomorrow.
  - **Leave early:** answer 1 item and go to `/`: no `review.session` was logged, and `mastery` is unchanged.
  - **Diagnostic pass:** on `/diagnostic/data-structures/hash-maps`, answer all right: the pass result shows, `query('lessons')` gives `builtBy: 'diagnostic'`, and `mastery` gives level 1 due tomorrow.
  - **Diagnostic fail:** answer 2 wrong: "Start with" links point at lessons.
  - **Two diagnostics:** two runs on the unit draw different sets.
  - **Resume:** reload mid-diagnostic: the same question shows.
  - **Course:** `/diagnostic/data-structures/all` runs each unbuilt unit and ends with each unit's result.
  - **Keyboard only:** a review question and a probe rating by keyboard.
  - **Offline** (`test.fixme` until app-shell Task 5): a review session works offline.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test tests/e2e/review.spec.ts tests/e2e/diagnostic.spec.ts`. Expected: PASS (fixme cases listed).
- [ ] **Step 3:** commit `test(review): review and diagnostic Playwright suites`.

### Task 9: Motion pass

Needs design-system Task 12 and the approved prototype "review adding a floor".

**Files:** modify `review-summary.tsx` and its CSS Module, and `tests/e2e/review.spec.ts`.

- [ ] **Step 1:** with the `choreograph` skill, on the summary: each faded building returns to full color, then its new floor drops on with `land`, one lesson after another, then the text appears. A building that kept its level only returns to color. Use the approved values from design-system Task 11.
- [ ] **Step 2: Write the failing e2e case:** with `reducedMotion: 'reduce'`, every summary Animation is opacity-only and the final state (floors and text) is visible.
- [ ] **Step 3:** run `find-animation-opportunities` on `src/features/review` and `src/features/diagnostic`. Apply what it accepts with the tokens, and record what was rejected here.
- [ ] **Step 4:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run verify`. Expected: PASS.
- [ ] **Step 5:** commit `feat(review): floors rising on the session summary`.

## Tracker

- [ ] Task 1: Mockup approved (review session, summary, diagnostic)
- [ ] Task 2: Day math and the mastery view (scheduling rules and tests)
- [ ] Task 3: Review session planner
- [ ] Task 4: Review session screen
- [ ] Task 5: Session summary (island art waits on path-home's scene function)
- [ ] Task 6: Diagnostic draw and outcome
- [ ] Task 7: Diagnostic screens and offer link
- [ ] Task 8: Playwright suites
- [ ] Task 9: Motion pass (`find-animation-opportunities`, reduced motion checked)
