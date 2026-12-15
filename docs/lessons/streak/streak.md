# Streak

Part of **Lessons**. The only gamification in v1: a day counter. No rewards, no notifications, no freezes.

## Spec

- A day counts when any of these happen on it:
  - a lesson is finished
  - a review session is finished
  - a daily quiz or a Test yourself challenge is finished **(my call)**
  - about 10 minutes of active lesson time add up (so a long lesson split across days still counts)
- Days are calendar days in the device's local time zone, using each event's `day` field. **(my call)**
- The streak is the number of counted days in a row, ending today or yesterday. Today not counted yet doesn't break it until the day ends. A missed day resets it to 0.
- Shown in the desktop side panel and the phone header, and in the finish screen when the day newly counts ("Day 5"). There is no other celebration. **(my call)**
- Synced devices share one streak, because it's derived from the merged events.
- Workshop steps (mocks, stories, research inside a lesson) count through their lesson. Free practice from the Mock tab or the story builder doesn't count in v1. **(my call)**

## Acceptance

- Fixture tests: a streak across a time zone change, a lesson split across midnight, 9 versus 10 minutes of active time, and two devices merged.

## Motion

The day number ticks up once on the finish screen when the day newly counts. No celebration beyond that (`animate`). Before the PR, run `find-animation-opportunities` on the feature and settle what it finds. Everything respects reduced motion (see the motion rules in `foundation/design-system`).

## Left to the builder

How the 10-minute rule handles a background tab (`active` is only logged while the screen is visible, and pauses after 2 minutes without input).

## Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a `streak` view derived from events, a streak count for the lesson header, the phone header, and the side panel, and the one-time "Day N" line on the finish screen.

**Architecture:** one pure view on the local-store extension point turns events into counted days and the current and longest runs. A small presentational component shows the count, and a pure comparison tells the finish screen when the day newly counts. Nothing writes events: the streak only reads what lessons, reviews, and quizzes already log.

**Tech stack:** as in daily-quiz. No new dependencies.

**Spec:** this document, plus `lessons/daily-quiz` (its Global constraints and the `quizzes` view), `foundation/local-store` (the `day` field, `active` events), `lessons/lesson-player` (finish screen, lesson header), `path-home/popovers-and-navigation` (phone header, side panel), and the approved `06-lesson.html` (`.streak` in the lesson header) and `07-path.html` (`.streak` in the side panel).

### Global constraints

- **The daily-quiz Global constraints apply.**
- A day counts when, on that event `day`: a `lesson.done`, a `review.session`, a `quiz.done` whose quiz has mode `daily` or `test`, or `active` events with `where: 'lesson'` adding up to at least `ACTIVE_LESSON_SECONDS = 600`. Diagnostics, mocks, and stories don't count in v1.
- Only the event's own `day` decides the day (never `at` in the current zone). `current` counts back from `ctx.today`, or from yesterday when today isn't counted yet. Days after `ctx.today` (a device clock running ahead) are kept in `countedDays` but never extend `current`.
- No rewards, freezes, or notifications. The only celebration is the "Day N" line on the finish screen.
- How `active` time is logged (visible screen only, paused after 2 minutes without input) belongs to the shared `useActiveTime` hook (lesson-player Task 4, `src/features/activity/`). This plan only sums what it logs.

### What this plan consumes that isn't on `main` yet

| Needed | From | Used by |
| --- | --- | --- |
| `quizzes` view | daily-quiz Task 4 | Task 2 |
| The lesson header (`src/features/lesson/player.tsx`), `FinishScreen` (`finish.tsx`), `useLessonIO`, `createMemoryIO` | lesson-player Tasks 4, 7, 11 (MVP, this branch) | Tasks 3, 4 |
| The phone header and side panel slots | path-home popovers-and-navigation | Task 3 (mounting only) |
| Motion tokens and presets | design-system Task 12 | Task 6 |

### Review focus

1. **A device clock running ahead:** an event dated tomorrow doesn't make today's streak longer (Task 2 test).
2. **The same day counted on two devices:** it counts once after a merge (Task 2 test).
3. **The day was already counted by a daily quiz before a lesson finished:** the finish screen shows no "Day N" (Task 4 test).
4. **Just after midnight, before doing anything:** yesterday's streak still shows, not 0 (Task 2 test).
5. **A reset:** the streak goes back to 0 everywhere (Task 2 test).

### File structure

```
src/store/views/streak.ts               streak view, ACTIVE_LESSON_SECONDS
src/features/streak/streak.ts           newlyCountedDay, streakLabel
src/features/streak/streak-count.tsx    StreakCount, StreakCountContainer (+ streak-count.module.css)
src/features/streak/use-newly-counted.ts   useNewlyCountedDay
tests/e2e/streak.spec.ts
```

### Task 1: Mockup approval needed: "Day N" on the finish screen

The side panel count is in the approved `07-path.html`, and the lesson header count is in `06-lesson.html`, but `21-lesson-additions.html` (lesson-player Task 1) takes it out of the header for the MVP. Putting it back, and the new finish screen line, are visible changes to approved screens, so both need approval.

**Files:** create `docs/design/explorations/25-streak.html` (or the next free number).

- [ ] **Step 1:** mock, phone and desktop, light and dark: the lesson header from `21-lesson-additions.html` with the count back in it (as `06-lesson.html` shows it), and the finish screen with the "Day 5" line, the number ticking up once from 4 to 5, and its reduced-motion fade. Show the finish screen without the line too (the day had already counted).
- [ ] **Step 2 (user): get the approval.** Record it here. The lesson header mount (Task 3 Step 3), Task 4, and Task 6 don't start before it.
- [ ] **Step 3:** commit `docs(design): streak line on the finish screen`.

### Task 2: The streak view

**Files:** create `src/store/views/streak.ts` and `src/store/views/streak.test.ts`. Modify `src/store/views/index.ts` and `src/store/views/types.test.ts`.

**Interfaces:**
- Consumes: `quizzesView` (for each quiz's mode), `dayDiff` and `addDays` (review-and-mastery Task 2), the fixtures.
- Produces (`VIEWS` gains `streakView`):

```ts
export const ACTIVE_LESSON_SECONDS = 600;
export interface StreakView {
  current: number;          // counted days in a row ending today, or yesterday if today isn't counted yet
  longest: number;
  countedDays: string[];    // ascending, distinct
  todayCounted: boolean;
}
export const streakView: ViewDef<'streak', StreakView>;
```

- [ ] **Step 1: Write the failing tests** with `ev(..., { day })` and `runView(streakView, events, { today })`:
  - **Time zone change:** a `lesson.done` at 22:00 in Los Angeles (`day: '2026-01-01'`), then one 16 hours later in Manila (`day: '2026-01-03'`, since the flight crossed the date line): `countedDays` is `['2026-01-01', '2026-01-03']` and, with today `2026-01-03`, `current` is 1 (the spec's calendar-day rule; the skipped date is an open question in the hand-off). Flying the other way, two events dated `2026-01-02` from two zones count once, and the 1st, 2nd, and 3rd still give `current` 3.
  - **A lesson split across midnight:** `active` lesson chunks of 300 seconds on `2026-01-01` and 300 on `2026-01-02`, then `lesson.done` on the 2nd: only the 2nd counts. With 610 seconds on the 1st (no `lesson.done`), the 1st counts too, and `current` is 2 on the 2nd.
  - **9 versus 10 minutes:** 540 seconds of lesson time in one day doesn't count, 600 does. 600 seconds with `where: 'quiz'` doesn't.
  - **Two devices merged:** `dev-a` counts the 1st and `dev-b` the 2nd: `current` 2 on the 2nd.
  - A `review.session`, a daily `quiz.done`, and a test `quiz.done` each count. A diagnostic `quiz.done`, a `mock.done`, and a `quiz.done` with no `quiz.start` don't.
  - With today `2026-01-04` and counted days 1, 2, 3: `current` 3, `todayCounted: false`. With today `2026-01-05`: `current` 0. Counted days 1, 2, 3 and 6, 7 with today the 7th: `current` 2, `longest` 3.
  - A day after `today` is in `countedDays` but doesn't extend `current`.
  - A reset covering every event gives `current: 0, longest: 0, countedDays: []`.
  - Types: `expectTypeOf<ViewResult<'streak'>>().toEqualTypeOf<StreakView>()`.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/store/views/streak.test.ts`. Expected: FAIL.
- [ ] **Step 3:** implement the view (one pass) and register it.
- [ ] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/store && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: PASS (and the perf tripwire, if on `main`).
- [ ] **Step 5:** commit `feat(store): streak view`.

### Task 3: The streak count

The lesson header mount needs Task 1's approval. Mounting in the phone header and side panel needs path-home's slots.

**Files:** create `src/features/streak/streak.ts`, `src/features/streak/streak-count.tsx`, `src/features/streak/streak-count.module.css`, `src/features/streak/streak.test.ts`, `src/features/streak/streak-count.test.tsx`. Modify `src/features/lesson/player.tsx` (the header) to mount it.

**Interfaces:**
- Produces:

```ts
export function streakLabel(n: number): string;               // '1 day', '12 days', '0 days'
export function newlyCountedDay(before: StreakView | undefined, after: StreakView | undefined): number | null;
  // after.todayCounted && before !== undefined && !before.todayCounted ? after.current : null
export function StreakCount(props: { streak: StreakView | undefined; variant: 'header' | 'panel'; href?: string }): JSX.Element;
export function StreakCountContainer(props: { variant: 'header' | 'panel'; href?: string }): JSX.Element;   // useLessonIO().useView('streak')
```

- `header` matches `06-lesson.html` `.streak` ("12 days", mono). `panel` matches `07-path.html` `.streak` (the number large, then "day streak"). The accessible name is "Streak: 12 days". With `href`, the whole count is a link (progress-stats Task 6 passes `/progress`). While the view is loading it renders the same box with no number, so nothing shifts.

- [ ] **Step 1: Write the failing tests:** `streakLabel(1)` is "1 day" and `streakLabel(12)` is "12 days". `newlyCountedDay` is 5 for before `{ todayCounted: false }` and after `{ todayCounted: true, current: 5 }`, null when both are counted, and null when `before` is undefined. `StreakCount` with `current: 12` renders the name "Streak: 12 days" in both variants, and with `href` it is a link.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/streak`. Expected: FAIL.
- [ ] **Step 3:** implement, and mount `<StreakCountContainer variant="header" />` in the lesson header where `06-lesson.html` puts it.
- [ ] **Step 4:** if path-home's phone header and side panel are on `main`, mount `variant="header"` and `variant="panel"` there. If not, write a hand-off note for the lead (path-home mounts them) and mark the Tracker line "(mount pending path-home)".
- [ ] **Step 5:** run the tests, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run lint`. Expected: PASS.
- [ ] **Step 6:** commit `feat(streak): streak count in the headers and side panel`.

### Task 4: "Day N" on the finish screen

Needs Task 1's approval and lesson-player Task 11.

**Files:** create `src/features/streak/use-newly-counted.ts` and `src/features/streak/use-newly-counted.test.tsx`. Modify `src/features/lesson/player.tsx`, `src/features/lesson/finish.tsx` (a new prop `streakDay: number | null`), and `finish.test.tsx`.

**Interfaces:**
- Produces:

```ts
export function useNewlyCountedDay(): number | null;
  // reads useLessonIO().useView('streak'); keeps the first defined result after mount as `before`, then returns newlyCountedDay(before, latest)
```

- The hook is called in the lesson player (mounted for the whole lesson), not in the finish screen, so `before` is taken before `lesson.done` is appended. The player passes the number to the finish screen, which shows "Day N" only when it isn't null.

- [ ] **Step 1: Write the failing tests** with a memory IO (`createMemoryIO`): with `lesson.done` events on the 4 days before today, appending today's `lesson.done` makes the hook return 5. With a daily `quiz.done` today already there, it stays null. `FinishScreen` with `streakDay: null` renders no "Day" text, and with 5 renders "Day 5".
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/streak`. Expected: FAIL.
- [ ] **Step 3:** implement the hook and wire it through the player into the finish screen.
- [ ] **Step 4:** run it again, then the lesson player's unit tests. Expected: PASS.
- [ ] **Step 5:** commit `feat(streak): Day N on the finish screen when the day newly counts`.

### Task 5: Playwright suite

Needs Tasks 3 and 4 and content-format Task 10.

**Files:** create `tests/e2e/streak.spec.ts`.

- [ ] **Step 1: Write the cases** (all 6 projects; seed with `mergeEvents` and `ev()` using past `day` values):
  - Seeded `lesson.done` events on the 3 days before today: the lesson header (and the phone header and side panel, `test.fixme('needs path-home')` until mounted) reads "3 days".
  - Finishing the reference lesson on a fresh profile shows "Day 1" on the finish screen. Replaying it in Practice the same day shows no "Day" line.
  - A daily quiz finished first, then a lesson: no "Day" line on the finish screen.
  - Seeded `active` lesson events of 600 seconds today make `query('streak')` give `todayCounted: true`.
  - After a reload, the count is unchanged.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test tests/e2e/streak.spec.ts`. Expected: PASS.
- [ ] **Step 3:** commit `test(streak): streak Playwright suite`.

### Task 6: Motion pass

Needs design-system Task 12 and Task 1's approved tick.

**Files:** modify the finish screen's "Day N" element and its CSS Module, and `tests/e2e/streak.spec.ts`.

- [ ] **Step 1:** with the `animate` skill, the day number ticks once from N-1 to N on the finish screen with the approved preset. Nothing else about the streak moves, and the header and panel counts never animate.
- [ ] **Step 2: Write the failing e2e case:** with `reducedMotion: 'reduce'`, the tick is opacity-only and "Day N" is visible at the end.
- [ ] **Step 3:** run `find-animation-opportunities` on `src/features/streak`, settle what it finds (with the streak rule in mind: no celebration beyond the tick), and record the result here.
- [ ] **Step 4:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run verify`. Expected: PASS.
- [ ] **Step 5:** commit `feat(streak): day tick on the finish screen`.

## Tracker

- [ ] Task 1: Mockup approved ("Day N" on the finish screen)
- [ ] Task 2: Streak view and tests (streak function)
- [ ] Task 3: Streak count (display; mount in the phone header and side panel)
- [ ] Task 4: "Day N" on the finish screen
- [ ] Task 5: Playwright suite
- [ ] Task 6: Motion pass (`find-animation-opportunities`, reduced motion checked)
