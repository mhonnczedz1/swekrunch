# Progress stats

Part of **Lessons**. A page that shows the learner's own numbers. Every number is a count or a sum over the event log, so it works offline, needs no new server work, and syncs across devices for free. Route: `/progress`. Needs a mockup first.

## Spec

### What it shows

| Stat | Worked out from |
| --- | --- |
| Streak calendar: a month grid with counted days marked, browsable by month | the streak's counted days (`lessons/streak`) |
| Current and longest streak | the same |
| Time spent: total, this week, and per course | the sum of `active` seconds, shown in hours and minutes |
| Lessons built, and floors by level (1, 2, 3) | `lesson.done` and mastery |
| Question accuracy: correct on the first try, out of all answered, across lessons, reviews, and quizzes | `lesson.check`, `review.item`, `quiz.answer` (first attempt per question) |
| **Retry success:** of the items missed on the first try, how many were right on the very next try, plus how many were eventually right. Shown as a headline ("You missed 24 and got 19 right on the next try") with a trend by week | every attempt on the same item ID, across lessons, Again steps, and reviews |
| Puzzles solved: without hints, with nudges, revealed | `lesson.puzzle` |
| Probes: Nailed it, Partly, Missed it | `lesson.probe` |
| Reviews done, and items reviewed | `review.session`, `review.item` |
| Daily quizzes done, and their average score | `quiz.done` (daily) |
| Test yourself history: each attempt's score per scope, best and latest | `quiz.done` (test) |
| Mocks done by type and mode, and the average self-score | `mock.done` |
| Stories written, and themes covered | `story.saved` |

- **Filters:** all time, or one course. **(my call)**
- **Weakest units:** the 3 with the lowest first-try accuracy, each linking to Review or the unit. **(my call)**
- **Plain numbers only:** no badges, levels, or comparisons with other people, keeping to the streak-only rule.

### Retry success

This shows the learner that mistakes turn into learning.

- **The item:** a pool question (a check's Again variant counts as the same question), or a puzzle, tracked by its content ID wherever it appears: a lesson, a review, a daily quiz, Test yourself, or a diagnostic.
- **A miss** is a wrong first attempt.
- **The next try** is the next attempt on that item anywhere: another Check on the same puzzle, the lesson's Again step, a later review, or a quiz. It is a success only if it's right without "Show the answer." Nudges are fine. **(my call)**
- **Eventually right** counts misses that were right on any later try.
- **In the feedback modal (my call):** a wrong answer's modal shows one plain line once there are at least 5 earlier misses, for example "You've turned 19 of your last 24 misses into right answers." There's no badge or reward, just the number.

### Time tracking

- `active` events log seconds only while a lesson, review, quiz, mock, or story screen is visible.
- Counting pauses after 2 minutes without any input, so a tab left open doesn't add hours. **(my call)**
- Time reads like "12 h 40 min."

## Acceptance

- Fixture tests: every stat matches a hand-counted event set, including two merged devices and a reset.
- Retry success fixtures: a miss fixed in the Again step, a miss fixed in a later review, a miss followed by a reveal (not a success), and a puzzle fixed on its second Check.
- With 10,000 events, the page renders in under 100ms.
- Phone and desktop, both themes, offline, by keyboard. The calendar has text equivalents for screen readers ("March 4, counted").

## Motion

The calendar fills in and numbers count up once when the page opens. Instant on later visits in the same session (`choreograph`). Before the PR, run `find-animation-opportunities` on the feature and settle what it finds. Everything respects reduced motion (see the motion rules in `foundation/design-system`).

## Left to the builder

Chart drawing (simple SVG is enough), the month grid layout, and number formatting.

## Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a `stats` view with every number on `/progress` (including retry success), the retry-success line in the feedback modals, and the progress page with its streak calendar, filters, and weakest units.

**Architecture:** one pure `stats` view on the local-store extension point computes every count in a single pass, for all time and per course, and reuses `lessons`, `mastery`, `quizzes`, and `streak` through `ctx.view`. Formatting, the month grid, and the weakest-unit pick are pure helpers in `src/features/stats/`. The page is a container plus a presentational view, so it is tested and timed without a worker.

**Tech stack:** as in daily-quiz. Charts are plain SVG. No new dependencies.

**Spec:** this document, plus `lessons/daily-quiz` (Global constraints, `items`, `quizzes`, `scopeKey`, the runner's `missNote`), `lessons/review-and-mastery` (`mastery`, `days.ts`), `lessons/streak` (`streak`, `StreakCount`), `lessons/lesson-player` (the feedback modal), and `foundation/local-store` (event fields, Task 10's `makeLoad`).

### Global constraints

- **The daily-quiz Global constraints apply.**
- Every number is a count or a sum over visible events. Plain numbers only: no badges, levels, or comparisons with other people.
- Weeks start on Sunday (`WEEK_STARTS_ON = 0`, my call), for "this week", the retry trend, and the calendar grid. Week and month math uses day strings (`days.ts`), never the local `Date`.
- **An attempt is right** when it is correct and not revealed: `lesson.check` `correct`; `lesson.puzzle` `correct && !revealed`; `review.item` `result === 'good' && !revealed`; `quiz.answer` `correct`.
- **Question accuracy** takes the first attempt ever on each question ID (`lesson.check`, `review.item` with `kind` `question` or no `kind`, and `quiz.answer`). Puzzles and probes aren't questions.
- **Retry success** covers questions and puzzles (not probes), by content ID across every source. A miss is a first attempt that isn't right. "Next try" is the item's second attempt; "eventually" is any later attempt.
- A course slice holds what can be tied to a lesson in that course (through `ctx.catalog`). Daily quizzes, review sessions, mocks, and stories aren't course-bound, so the course filter hides them rather than showing zeros.

### What this plan consumes that isn't on `main` yet

| Needed | From | Used by |
| --- | --- | --- |
| `items`, `quizzes`, `scopeKey`, the runner's `missNote` | daily-quiz Tasks 4 and 5 | Tasks 2 to 4 |
| `mastery`, `days.ts` | review-and-mastery Task 2 | Task 2 |
| `streak`, `StreakCount` | streak Tasks 2 and 3 | Tasks 5, 6 |
| The Check and Build steps' feedback dialogs (`src/features/lesson/steps/check-step.tsx`, `build-step.tsx`), `useLessonIO`, `createMemoryIO` | lesson-player Tasks 4, 8, 9 (MVP, this branch) | Tasks 4, 6 |
| `makeLoad`, `makeCatalog` | local-store Task 10 | Task 6 (perf) |
| `content` from `@/content` | content-format Task 10 | Task 6 (page), Task 7 |
| Motion tokens and presets | design-system Task 12 | Task 8 |

### Review focus

1. **The same question met in a lesson, its Again step, a review, and a quiz:** it is one item with one miss at most, and the first attempt decides accuracy (Task 2 and Task 3 tests).
2. **A brand-new learner:** every section shows a plain zero state, with no `NaN`, `Infinity`, or empty chart (Task 5 and Task 6 tests).
3. **The course filter:** stats that aren't course-bound are hidden, not shown as 0 (Task 6 test).
4. **10,000 events:** the stats view stays inside the store's perf tripwire and the page renders in under 100 ms (Task 6 checks).
5. **A month that crosses a daylight saving change:** the calendar puts every day in the right cell, because it uses day strings (Task 5 test).

### File structure

```
src/store/views/days.ts                 + weekStart (Task 2)
src/store/views/stats.ts                stats view, RetryStats
src/features/stats/retry.ts             retryLine, retryHeadline
src/features/stats/use-retry-note.ts    useRetryNote
src/features/stats/format.ts            formatDuration, percentText
src/features/stats/month-grid.ts        monthGrid, CalendarCell
src/features/stats/weakest.ts           weakestUnits
src/features/stats/progress-page.tsx    ProgressPage (container), ProgressView, sections (+ CSS Module)
src/features/stats/streak-calendar.tsx  StreakCalendar
app/(learn)/progress/page.tsx           the route (placeholder.tsx removed)
tests/e2e/progress.spec.ts
```

### Task 1: Mockup approval needed: the progress page and the retry line

**Files:** create `docs/design/explorations/26-progress.html` (or the next free number).

- [ ] **Step 1:** mock `/progress` (phone and desktop, light and dark, with a reduced-motion switch): the month calendar with previous and next month, current and longest streak, time spent (total, this week, per course), lessons built and floors by level, question accuracy, the retry-success headline and its weekly trend, puzzles, probes, reviews, daily quizzes, Test yourself history, mocks, stories, the all-time and course filter, the weakest units, and the zero state. Add a panel with the feedback sheet showing the retry-success line on a wrong answer (a change to the approved sheet).
- [ ] **Step 2 (user): get the approval.** Record it here. Tasks 4, 6, and 8 don't start before it.
- [ ] **Step 3:** commit `docs(design): progress page mockup`.

### Task 2: The stats view: counts, time, and accuracy

**Files:** create `src/store/views/stats.ts`, `src/store/views/stats.test.ts`. Modify `src/store/views/days.ts` (and its test), `src/store/views/index.ts`, `src/store/views/types.test.ts`.

**Interfaces:**
- Consumes: `lessonsView`, `masteryView`, `quizzesView`, `scopeKey` through `ctx.view`; `addDays`, `dayDiff`.
- Produces (`VIEWS` gains `statsView`; Task 3 fills `retry`, which is all zeros here):

```ts
// days.ts addition
export function weekStart(day: string): string;              // the Sunday on or before `day`
// stats.ts
export interface Ratio { right: number; total: number }
export interface RetryStats { misses: number; fixedNext: number; fixedEventually: number;
  weeks: { week: string; misses: number; fixedNext: number }[] }      // by weekStart of the miss, oldest first
export interface StatsSlice {
  time: { total: number; thisWeek: number };                  // seconds
  built: number;
  floors: { 1: number; 2: number; 3: number };
  accuracy: Ratio;
  puzzles: { clean: number; nudged: number; revealed: number }; // each puzzle's first solve: no hints, nudges only, or revealed
  probes: { nailed: number; partly: number; missed: number };   // each probe's latest rating
  reviewItems: number;
  retry: RetryStats;
}
export interface TestAttempt { quizId: string; day: string; score: number; total: number }
export interface StatsView {
  all: StatsSlice;                       // time includes review, quiz, mock, and stories time
  byCourse: Record<string, StatsSlice>;  // time is lesson time in that course
  units: Record<string, Ratio>;          // "<course>/<unit>": first-try accuracy
  reviewSessions: number;
  daily: { done: number; scoreSum: number; questionSum: number };
  tests: Record<string, TestAttempt[]>;  // scopeKey: finished test attempts, oldest first
  mocks: { byMock: Record<string, { practice: number; mock: number }>; selfScoreSum: number; selfScoreCount: number };
  stories: { count: number; themes: string[] };   // live stories (latest saved, not deleted); themes from fields.theme strings
}
export const statsView: ViewDef<'stats', StatsView>;
```

- [ ] **Step 1: Write the failing tests** (`weekStart('2026-01-07')` is `'2026-01-04'`, and a Sunday maps to itself), then a hand-counted fixture in `stats.test.ts`: about 30 events across `dev-a` and `dev-b` and one reset, with the expected value of each field written next to the events that give it. At least:
  - `active`: 3 lesson chunks of 60 in `hm-1` this week, 1 of 60 last week, and 1 quiz chunk of 30: `all.time` `{ total: 270, thisWeek: 210 }`, and `byCourse['data-structures'].time.total` 240.
  - `built` and `floors` match `lessons` and `mastery` (2 built, one at level 2).
  - Accuracy: `q1` wrong in a check then right in a review gives `right: 0, total: 1` for it. `q2` right first in a quiz adds `right: 1`. A puzzle attempt adds nothing.
  - Puzzles: `p1` solved with no hints, `p2` solved after 1 hint, `p3` revealed: `{ clean: 1, nudged: 1, revealed: 1 }`. A second solve of `p1` changes nothing.
  - Probes: `pr1` rated `missed` then `nailed` counts as nailed.
  - `reviewItems`, `reviewSessions`, `daily` (2 done daily quizzes, scores 6 of 7 and 5 of 7: `{ done: 2, scoreSum: 11, questionSum: 14 }`), `tests['course:data-structures']` (2 attempts in order), `mocks` (one mock in each mode, self-scores 3 and 5: sum 8, count 2), `stories` (2 saved, 1 deleted: `count: 1`).
  - **Merged and reset:** events from `dev-b` add to every count. Events under the reset cutoff count nowhere.
  - `units['data-structures/hash-maps']` matches the hash-maps questions only. A lesson not in the catalog is left out of course slices and units, but its time still counts in `all`.
  - Types: `expectTypeOf<ViewResult<'stats'>>().toEqualTypeOf<StatsView>()`.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/store/views`. Expected: FAIL.
- [ ] **Step 3:** implement the view in one pass and register it.
- [ ] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/store && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: PASS (and the perf tripwire, if on `main`).
- [ ] **Step 5:** commit `feat(store): stats view`.

### Task 3: Retry success

**Files:** modify `src/store/views/stats.ts` and `stats.test.ts`. Create `src/features/stats/retry.ts` and `src/features/stats/retry.test.ts`.

**Interfaces:**
- Produces `retry` in every slice, and:

```ts
export const RETRY_LINE_MIN = 5;
export function retryLine(r: RetryStats): string | null;      // misses >= 5: `You've turned ${fixedEventually} of your last ${misses} misses into right answers.`
export function retryHeadline(r: RetryStats): string;         // `You missed ${misses} and got ${fixedNext} right on the next try` ("1 miss" when 1; zero state from the mockup)
```

- [ ] **Step 1: Write the failing tests** (the spec's four fixtures, each as one item, then all together):
  - **Fixed in the Again step:** `lesson.check` `c1` wrong (attempt 1), then right with `again: true`: 1 miss, `fixedNext: 1`, `fixedEventually: 1`.
  - **Fixed in a later review:** `lesson.check` `c2` wrong, then `review.item` `c2` `good` 3 days later: `fixedNext: 1`.
  - **A miss followed by a reveal:** `lesson.puzzle` `p1` wrong, then the reveal event (`correct: false, revealed: true, hintsUsed: 2`): 1 miss, `fixedNext: 0`, `fixedEventually: 0`. A third, clean solve makes `fixedEventually: 1` and `fixedNext` stays 0.
  - **A puzzle fixed on its second Check:** `p2` wrong, then right with `hintsUsed: 1`: `fixedNext: 1` (nudges are fine).
  - A first attempt that's right is never a miss, even if a later one is wrong. A probe miss adds nothing. A `quiz.answer` miss fixed by a later `lesson.check` counts.
  - `weeks` groups misses by `weekStart` of the miss's day.
  - `retryLine` is null with 4 misses and `"You've turned 19 of your last 24 misses into right answers."` with `{ misses: 24, fixedEventually: 19 }`. `retryHeadline({ misses: 24, fixedNext: 19, ... })` is `'You missed 24 and got 19 right on the next try'`.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/store/views/stats.test.ts src/features/stats`. Expected: FAIL.
- [ ] **Step 3:** implement (per item: first attempt, second attempt, any later right attempt, in the same pass).
- [ ] **Step 4:** run it again. Expected: PASS.
- [ ] **Step 5:** commit `feat(stats): retry success`.

### Task 4: The retry line in the feedback modals

Needs Task 1's approval (the sheet change), Task 3, and lesson-player Tasks 8 and 9.

**Files:** create `src/features/stats/use-retry-note.ts` and `src/features/stats/use-retry-note.test.tsx`. Modify `src/features/lesson/steps/check-step.tsx`, `src/features/lesson/steps/build-step.tsx`, `src/features/daily/daily-screen.tsx`, and `src/features/review/review-session.tsx`, and their tests.

**Interfaces:**
- Produces:

```ts
export function useRetryNote(): () => string | null;   // retryLine(stats.all.retry) from useLessonIO().useView('stats'); null while loading
```

- The note is read when a wrong answer is graded, before its event is appended, so it counts earlier misses only. Grading is local (`gradeResponse`, `checkOrder`), so callers grade, read the note, then append.
- Wired into: the lesson Check and Build modals on a wrong answer, the daily quiz runner's `missNote`, and the review session's question and puzzle feedback. Not in Test yourself or the diagnostic (no feedback until the end).

- [ ] **Step 1: Write the failing tests** over a memory IO: with 4 missed first attempts in its events, the hook's function returns null; with 6 misses, 5 of them fixed later, it returns "You've turned 5 of your last 6 misses into right answers." On the fixture lesson's Check step with those 6 misses, a wrong answer's dialog shows the note and a right answer's doesn't. The same holds for the daily quiz screen.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/stats`. Expected: FAIL.
- [ ] **Step 3:** implement the hook and wire the four places.
- [ ] **Step 4:** run it again, then the lesson player's, daily quiz's, and review's unit tests. Expected: PASS.
- [ ] **Step 5:** commit `feat(stats): retry-success line in the feedback modal`.

### Task 5: Formatting, the month grid, and weakest units

**Files:** create `src/features/stats/format.ts`, `src/features/stats/month-grid.ts`, `src/features/stats/weakest.ts`, and a test for each.

**Interfaces:**
- Produces:

```ts
export const WEEK_STARTS_ON = 0;
export function formatDuration(seconds: number): string;    // whole minutes, rounded down
export function percentText(r: Ratio): string | null;       // '83%' (rounded), null when total is 0
export interface CalendarCell { day: string | null; counted: boolean; isToday: boolean; label: string }
export function monthGrid(month: string, counted: ReadonlySet<string>, today: string): CalendarCell[][];
  // month "YYYY-MM"; rows of 7 from Sunday; cells outside the month have day null and label ''
export function monthLabel(month: string): string;           // 'March 2026'
export function shiftMonth(month: string, by: number): string;
export const WEAKEST_MIN_ANSWERED = 5;
export function weakestUnits(units: StatsView['units'], catalog: Catalog, mastery: MasteryView, n?: number):
  { courseId: string; unitId: string; ratio: Ratio; href: string }[];
  // units with at least 5 answered, lowest share right first, ties in path order, n = 3;
  // href '/review' when one of its lessons is due, else '/courses/<course>#<unit>'
```

- [ ] **Step 1: Write the failing tests:**
  - `formatDuration(0)` is `'0 min'`, `59` is `'0 min'`, `2400` is `'40 min'`, `10800` is `'3 h'`, `45600` is `'12 h 40 min'`.
  - `percentText({ right: 5, total: 6 })` is `'83%'`, and `{ right: 0, total: 0 }` gives null.
  - `monthGrid('2026-03', new Set(['2026-03-04']), '2026-03-08')`: the first row starts on Sunday March 1 with no blank cells, `2026-03-08` (the US DST day) sits in row 2, column 1, with `isToday`, the cell for March 4 has `label` `'March 4, counted'` and March 5 `'March 5, not counted'`, and there are 31 day cells. `monthGrid('2026-02', ...)` has 28 day cells and starts with 0 blanks (Feb 1, 2026 is a Sunday). `shiftMonth('2026-01', -1)` is `'2025-12'`.
  - `weakestUnits` leaves out a unit with 4 answered, orders 2 of 6 before 4 of 6, breaks a tie in path order, and links to `/review` when the unit has a due lesson.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/stats`. Expected: FAIL.
- [ ] **Step 3:** implement the three files.
- [ ] **Step 4:** run it again. Expected: PASS.
- [ ] **Step 5:** commit `feat(stats): number formatting, month grid, and weakest units`.

### Task 6: The progress page and the streak links

Needs Tasks 1 to 5 and streak Task 3. The route needs content-format Task 10.

**Files:** create `src/features/stats/progress-page.tsx`, `src/features/stats/streak-calendar.tsx`, `src/features/stats/progress-page.module.css`, `src/features/stats/progress-page.test.tsx`, `src/features/stats/progress-perf.test.tsx`. Modify `app/(learn)/progress/page.tsx` (delete its `placeholder.tsx`) and every `StreakCountContainer` mount (add `href="/progress"`).

**Interfaces:**
- Produces:

```ts
export type ProgressFilter = { kind: 'all' } | { kind: 'course'; courseId: string };
export function ProgressPage(props: { content: ContentApi }): JSX.Element;    // reads stats, streak, mastery, lessons through useLessonIO()
export function ProgressView(props: { stats: StatsView; streak: StreakView; mastery: MasteryView; catalog: Catalog;
  today: string; filter: ProgressFilter; onFilter(f: ProgressFilter): void; month: string; onMonth(m: string): void }): JSX.Element;
export function StreakCalendar(props: { month: string; counted: ReadonlySet<string>; today: string; onMonth(m: string): void }): JSX.Element;
```

- Sections in the mockup's order, each a `Card`. The calendar is a `<table>` with each day's `label` as its accessible text, and Previous and Next month buttons. Charts (the retry trend, Test yourself history) are simple SVG polylines with a text summary next to them.
- Test yourself history lists each scope with best and latest scores. Under a course filter, it lists that course's scopes (`course:<id>` and `unit:<id>/...`), and daily quizzes, review sessions, mocks, and stories are hidden. Mock types come from `content.catalog.mocks` by `mockId`.
- The container marks `performance.measure('swk-progress-ready', ...)` from its mount to the first render with data (local only, never sent anywhere).
- Progress is already in the left nav and the More menu (`src/shell/app-frame.tsx`); this task checks it and links the streak counts to `/progress`.

- [ ] **Step 1: Write the failing tests:**
  - `ProgressView` with an all-zero `StatsView` renders every section with plain zero copy, and the text contains no `NaN`, `Infinity`, or `undefined`.
  - With the Task 2 fixture's result, it shows "5 h 30 min"-style time, the retry headline, "1 of 2"-style test history, and the 3 weakest units with their links.
  - Choosing a course hides the daily, review sessions, mocks, and stories sections and shows that course's numbers.
  - The calendar's Previous button calls `onMonth` with the earlier month, and a counted day's cell reads "March 4, counted".
  - `progress-perf.test.tsx` (node environment): over `makeLoad(10000, 1, makeCatalog(200))` (or, if local-store Task 10 isn't on `main`, a generator in the test with the same mix), the median of 5 runs of `runView(statsView, ...)` is under 25 ms, and of `renderToStaticMarkup(<ProgressView ... />)` under 25 ms. These are tripwires for the 100 ms page target on a phone.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/stats`. Expected: FAIL.
- [ ] **Step 3:** implement the view, the calendar, the container, and the page, and add `href="/progress"` to the streak mounts.
- [ ] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run lint && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build`. Expected: PASS.
- [ ] **Step 5:** commit `feat(stats): progress page with calendar, filters, and weakest units`.

### Task 7: Playwright suite

Needs Task 6 and content-format Task 10.

**Files:** create `tests/e2e/progress.spec.ts`.

- [ ] **Step 1: Write the cases** (all 6 projects unless marked):
  - Seeded events (a counted day 3 days ago, lesson time, a missed and fixed check): the calendar marks that day, time and the retry headline match `query('stats')`.
  - The filter switches to Data Structures and back.
  - Previous month and back by keyboard, and every day cell has its text label.
  - The streak count in the lesson header (and the side panel when mounted) links to `/progress`.
  - **Perf (`phone` only):** import a 10,000-event export built in Node, open `/progress` from the nav: the `swk-progress-ready` measure is under 100 ms in the median of 3.
  - **Offline** (`test.fixme` until app-shell Task 5): `/progress` renders offline.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test tests/e2e/progress.spec.ts`. Expected: PASS.
- [ ] **Step 3:** commit `test(stats): progress page Playwright suite`.

### Task 8: Motion pass

Needs design-system Task 12 and Task 1's approved motion.

**Files:** modify `progress-page.tsx`, `streak-calendar.tsx`, their CSS Module, and `tests/e2e/progress.spec.ts`.

- [ ] **Step 1:** with the `choreograph` skill: on the first open in a page session, the calendar's counted days fill in and the headline numbers count up once. A module-level flag makes later visits in the same session instant. Filters and month changes never animate.
- [ ] **Step 2: Write the failing e2e cases:** with `reducedMotion: 'reduce'`, every Animation is opacity-only and the final numbers show. A second visit in the same session starts no Animation.
- [ ] **Step 3:** run `find-animation-opportunities` on `src/features/stats`, settle what it finds, and record the result here.
- [ ] **Step 4:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run verify`. Expected: PASS.
- [ ] **Step 5:** commit `feat(stats): calendar fill and number count-up`.

## Tracker

- [ ] Task 1: Mockup approved (progress page and retry line)
- [ ] Task 2: Stats view: counts, time, accuracy (stat functions and tests)
- [ ] Task 3: Retry success
- [ ] Task 4: Retry-success line in the feedback modal
- [ ] Task 5: Formatting, month grid, weakest units
- [ ] Task 6: Page, calendar, filters, and streak links (nav links)
- [ ] Task 7: Playwright suite
- [ ] Task 8: Motion pass (`find-animation-opportunities`, reduced motion checked)
