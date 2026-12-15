# Daily quiz

Part of **Lessons**. A short quiz that changes every day. This feature also owns the **quiz runner**, which the diagnostic (`review-and-mastery`) and `test-yourself` use too. Needs a mockup first.

## Spec

### The quiz runner (shared)

- One question per screen. The runner renders every question format, through a shared question view that the lesson's Check step and review use too:
  - **Multiple choice:** shuffled option buttons (design-system `Choice`).
  - **True or false:** the statement, then True and False buttons.
  - **Matching:** tap an item on the left, then its match on the right (the right side is shuffled), with a Check button once every item is matched. For keyboard and screen readers, each left item also has a select listing the right-hand items. It counts as right only when every pair matches, and the feedback shows which pairs were wrong.
- Options and matching sides are shuffled with a seed made from the question ID and the attempt, so a reload shows the same order. **(my call)**
- The answer is final once chosen. There are no hints in quizzes. **(my call)**
- You can leave at any time. Coming back resumes the same quiz with your answers kept.
- Each mode decides when you see if you were right: after each question (daily quiz), or only at the end (Test yourself, diagnostic).
- The results screen shows the score, then every missed question with your answer, the right one, why, and a link to its lesson.
- Missed questions join their lesson's next review (see `review-and-mastery`).
- Logged as `quiz.start` (with the drawn question IDs), `quiz.answer`, and `quiz.done`.

### Daily quiz

- **Length:** 7 questions **(my call; the user asked for 5 to 10)**, or at least 5 when the available pool is smaller.
- **A new quiz each local day.** The day's questions are drawn the first time the quiz opens that day and saved in `quiz.start`, so reloading never changes them. Synced devices see the same quiz once they've synced.
- **Which questions (my call):**
  - About half come from questions you missed before, or from lessons due for review.
  - The rest are fresh questions from lessons you've started or built.
  - It avoids questions from the last 7 daily quizzes when the pool allows.
  - If you've started fewer than 2 lessons, it previews the suggested next unit and says so.
- **Feedback:** right after each answer, in the feedback modal with the "why" text (and the retry-success line on a miss).
- **Once a day:** after finishing, the card on the path home shows "Done today, 6 of 7" and offers Test yourself. **(my call)**
- **The streak:** finishing the daily quiz counts for the day (see `lessons/streak`).

## Acceptance

- Fixture tests: the same day always gives the same quiz, the next day gives a new one, missed questions come back, and the last 7 days are avoided when the pool allows.
- Leaving mid-quiz and coming back resumes it.
- Phone and desktop, both themes, offline, by keyboard.

## Motion

Moving between questions, the feedback sheet, and the score counting up on results (`animate`). Before the PR, run `find-animation-opportunities` on the feature and settle what it finds. Everything respects reduced motion (see the motion rules in `foundation/design-system`).

## Left to the builder

The random draw (a seeded generator is fine, since the result is saved), and tie-breaks.

## Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** the shared quiz runner (resume, two feedback modes, results) that the daily quiz, review, the diagnostic, and Test yourself use, plus the daily quiz on `/daily` and its card.

**Architecture:** two new pure views in `src/store/views/` derive what happened: `items` (every attempt on every content item, and which ones are still missed) and `quizzes` (every quiz and its answers). The question views, grading, and seeded order already exist from the MVP (`src/features/questions/`, lesson-player Task 6), so the runner wraps them rather than building its own. Pure logic (the daily draw, answer text) lives in `src/features/quiz/` and `src/features/daily/`. Screens read views and append through `useLessonIO()` (lesson-player Task 4), so component tests run them over `createMemoryIO` with the real views. Content arrives as a `ContentApi` prop: route pages pass `content` from `@/content`, and tests pass `FIXTURE_CONTENT`.

**Tech stack:** as in puzzles-and-hints (Next.js 16.5.1, React 19.3.1, TypeScript 6.0.3, zod 4.6.7, Vitest 5.1.2 with happy-dom, Playwright 1.66.0). No new dependencies.

**Spec:** this document, plus `docs/overview.md`, `CLAUDE.md`, `docs/foundation/local-store/local-store.md` (events, views, fixtures), `docs/content/content-format/content-format.md` (question formats, the content API), `docs/foundation/design-system/design-system.md`, the lesson-player and puzzles-and-hints Plans (the shared modules listed below), and the consumers `lessons/review-and-mastery`, `lessons/test-yourself`, `lessons/streak`, and `lessons/progress-stats`.

### Global constraints (shared by the five Milestone 2 plans)

The review-and-mastery, streak, progress-stats, and test-yourself plans say "the daily-quiz Global constraints apply". They are:

- **Everything in the puzzles-and-hints Global constraints applies** (registry prefix, no new dependencies, imports, events, controlled components, motion, product guardrails, accessibility, lint, tests, lab pages, mockups, shared files, commits and trackers). This list only adds to it.
- Prefix every `npm` and `npx` command with `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/`. Every command below has it.
- **Reuse, don't rebuild.** These come from the MVP plans on this branch, and Milestone 2 code imports them:

| Module | What | From |
| --- | --- | --- |
| `src/features/questions/` | `QuestionResponse`, `hashSeed`, `seededOrder`, `Gradable`, `Grade`, `grade`, `isComplete`, `answerOf`, `QuestionView({ question, seed, response, onResponse, final, revealed? })`. The only question view: quizzes, review, the diagnostic, and Test yourself all render it | puzzles-and-hints Task 3, lesson-player Task 6 |
| `src/features/hints/` | `HintFlow`, `ANSWER_NOTES`, `HintLevel`, `requestHint`, `hintsUsedOf`, `isRevealed` | puzzles-and-hints Tasks 3, 4 |
| `src/features/puzzle/` | `BlockPuzzle`, `checkPlacement`, `canCheck`, `sanitizePlaced`, `PUZZLE_COPY` | puzzles-and-hints Tasks 5 to 7 |
| `src/features/md/` | `MdBody`, `MdInline`, `inlineText` | lesson-player Task 5, puzzles-and-hints Task 3 |
| `src/features/lesson/io.ts`, `memory-io.ts` | `LessonIO`, `useLessonIO`, `LessonIOProvider`, `createMemoryIO` | lesson-player Task 4 |
| `src/features/activity/use-active-time.ts` | `useActiveTime(where, itemId, append?)` | lesson-player Task 4 |
| `src/features/lesson/seams.tsx` | `FeedbackArt` (Swek in the feedback dialog) | lesson-player Tasks 7, 15 |
| `src/features/links.ts` | `lessonHref` | lesson-player Task 13 |

- **Views** live in `src/store/views/<name>.ts` and are appended to `VIEWS`. `compute` takes one pass, returns a structured-cloneable result, and gets time only from `ctx.today` and the events' own `day` and `at`. Day math uses day strings, never the local `Date`. View tests start with `// @vitest-environment node` and use `ev`, `resetFixtures`, `runView`, and `FIXTURE_CATALOG` from `src/store/testing/fixtures.ts`.
- **Perf tripwire:** local-store Task 10 times one append plus every registered view (10 ms median in Node, 25 ms in the browser, over 10,000 events). Each task that adds a view runs `src/store/worker/perf.test.ts` if it is on `main`, and treats a failure as its own bug.
- **Screens:** read views with `useLessonIO().useView(name)` and write with its `append`. Pure async actions take `io: Pick<LessonIO, 'append'>` as their first argument. Component tests wrap the screen in `<LessonIOProvider io={createMemoryIO({ catalog: FIXTURE_CATALOG })}>` and assert on `io.events()`.
- **Copy:** no time or step-count meta lines on quiz or review screens (progress is a `ProgressBar`, never "3 of 7"). A score on a results screen ("6 of 7") is fine. Text in `FeedbackDialog` is plain, so inline markup goes through `inlineText`.
- **Testing matrix:** every Playwright case runs in all 6 projects unless marked. Specs seed history through `window.__swkStore` (`append`, or `mergeEvents` with `WireEvent`s from `ev()`), and read answers from the generated content modules (`src/content/generated/`). Offline cases need app-shell Task 5; until it is on `main` they are `test.fixme('needs app-shell Task 5')`.
- **Mockup numbers:** the MVP plans use 20 to 22, so Milestone 2 uses 23 (quiz), 24 (review), 25 (streak), 26 (progress), and 27 (Test yourself), or the next free numbers. Approval is recorded in the task, by the user in this session.

### Order across the Milestone 2 plans

Mockup gate tasks of all five plans can run first, in parallel, since they wait on the user. Then:

1. daily-quiz Tasks 2 to 6
2. review-and-mastery Task 2 (the `mastery` view; daily-quiz Task 7 reads it)
3. daily-quiz Tasks 7 to 10
4. review-and-mastery Tasks 3 to 9
5. streak, then progress-stats, then test-yourself

### What this plan consumes that isn't on `main` yet

| Needed | From | Used by |
| --- | --- | --- |
| The shared modules in the table above | lesson-player and puzzles-and-hints (MVP, this branch) | Tasks 3, 5, 7 |
| `motion`, `playMotion`, `useReducedMotion` from `@/ui` | design-system Tasks 11 and 12 | Task 10 |
| `content` from `@/content`, the generated modules | content-format Task 10 | Tasks 7, 9 (page and e2e); everything else uses `FIXTURE_CONTENT` |
| The path home's top slot and side panel | path-home popovers-and-navigation | Task 8 (mounting only) |
| The offline service worker | app-shell Task 5 | Task 9 (offline case) |

`Button`, `ButtonLink`, `Card`, `Choice`, `FeedbackDialog`, `Kicker`, and `ProgressBar` are on `main` (PR #16).

### Review focus

1. **A question removed or renamed in content after a quiz was drawn:** the runner skips it, the score is out of the questions that remain, and a daily quiz left with no playable questions is drawn again instead of showing an empty quiz (Task 5 and Task 7 tests).
2. **Two tabs or two devices start today's quiz at once:** both settle on one quiz (the one done first, or else the one used last), and answers already given in either are never shown as lost (Task 4 test).
3. **A double tap on Check, or React running an effect twice:** exactly one `quiz.answer` per question and one `quiz.start` per day (Task 5 and Task 7 tests).
4. **Midnight passes with the quiz open:** the open quiz stays on screen until it's finished, and finishing it after midnight counts for the new day (Task 7 test).
5. **A stored response that no longer fits its question** (a match response for a question that is now multiple choice, or a missing key): graded as wrong, with no crash (Task 3 test).

### File structure

```
src/store/events.ts                  Task 2: optional fields for review and quiz events
src/store/views/items.ts             items view: attempts and open misses per content item
src/store/views/quizzes.ts           quizzes view, scopeKey
src/features/questions/grade.ts      Task 3: grading never throws on a mismatched response
src/features/quiz/answer-text.ts     rightAnswerText, responseText
src/features/quiz/testing/content-fixture.ts   FIXTURE_CONTENT, makePool, fixtureQuiz
src/features/quiz/quiz-actions.ts    newQuizId, startQuiz, answerQuestion, finishQuiz
src/features/quiz/quiz-runner.tsx    QuizRunner, playableIds, currentIndex (+ quiz-runner.module.css)
src/features/quiz/quiz-results.tsx   QuizResults
src/features/daily/draw.ts           drawDaily, DAILY_LENGTH, DAILY_MIN
src/features/daily/ensure.ts         ensureDailyQuiz
src/features/daily/daily-screen.tsx  DailyQuizScreen
src/features/daily/daily-card.tsx    dailyCardState, DailyQuizCard, DailyQuizCardContainer
app/(learn)/daily/page.tsx           the route (placeholder.tsx removed)
tests/e2e/daily-quiz.spec.ts
```

### Task 1: Mockup approval needed: quiz screens and the daily card

**Files:** create `docs/design/explorations/23-quiz.html` (or the next free number).

- [ ] **Step 1:** build the mockup from the approved `06-lesson.html` question and sheet styles (and `21-lesson-additions.html` for true or false and matching), phone and desktop, light and dark, with a reduced-motion switch:
  - the quiz screen in daily mode, in each format, before and after Check, with a `ProgressBar` and no step-count text
  - the quiz screen in end-of-quiz mode (no right or wrong shown), for Test yourself and the diagnostic
  - the feedback sheet, right and wrong, with the "why" text and, on a wrong answer, the retry-success note
  - the results screen: the score, then each missed question with your answer, the right one, why, and a lesson link
  - the daily card at the top of the path home and in the side panel: "Daily quiz · 7 questions" and "Done today, 6 of 7" with the Test yourself link
  - the preview note shown when fewer than 2 lessons are started
  - motion: moving between questions and the score counting up
- [ ] **Step 2 (user): get the approval.** Record it here with any changes asked for. Tasks 5, 7, 8, and 10 don't build these parts before it.
- [ ] **Step 3:** commit `docs(design): quiz and daily card mockup`.

### Task 2: Event contract additions for Milestone 2

**Files:** modify `src/store/events.ts`, `src/store/events.test.ts`, and the payload rows in both tables of `docs/foundation/local-store/local-store.md`.

This touches a Foundation file, after puzzles-and-hints Task 2 (which added `hintsUsed`, `revealed`, and `response` to `lesson.check`). Message the lead before starting, and rebase on `origin/main` first.

**Interfaces:**
- Produces, all optional so every stored event stays valid (IDs as in the rest of the schema):

| Type | New fields | Used by |
| --- | --- | --- |
| `review.item` | `sessionId` (ID), `of` (integer 1 to 3: items this session holds for this lesson), `kind` (`'question' \| 'puzzle' \| 'probe'`) | review-and-mastery, progress-stats |
| `review.session` | `sessionId` (ID) | review-and-mastery |
| `quiz.start` | `run` (ID of a course diagnostic run), `timed` (boolean) | review-and-mastery, test-yourself |

- [ ] **Step 1: Write the failing tests** in `events.test.ts`:
  - `checkPayload('review.item', { lesson: 'hm-1', itemId: 'q1', result: 'good', hintsUsed: 0, revealed: false })` passes, and so does the same with `sessionId: 's1', of: 3, kind: 'puzzle'`.
  - `of: 4`, `of: 0`, and `kind: 'card'` throw `StoreError` with code `'invalid-event'`.
  - `checkPayload('quiz.start', { quizId: 'q', mode: 'test', scope: { kind: 'all' }, questionIds: ['a'], run: 'r1', timed: true })` passes, and `timed: 'yes'` throws.
  - `expectTypeOf<PayloadOf<'review.item'>['sessionId']>().toEqualTypeOf<string | undefined>()` and `expectTypeOf<PayloadOf<'quiz.start'>['timed']>().toEqualTypeOf<boolean | undefined>()`.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/store/events.test.ts`. Expected: FAIL on the new cases.
- [ ] **Step 3:** add the fields with `.optional()` and update the doc rows.
- [ ] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/store && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: PASS.
- [ ] **Step 5 (controller):** commit `feat(store): optional review session and quiz option fields`.

### Task 3: Answer text, safe grading, and the content fixture

**Files:** create `src/features/quiz/answer-text.ts`, `src/features/quiz/answer-text.test.ts`, `src/features/quiz/testing/content-fixture.ts`, `src/features/quiz/testing/content-fixture.test.ts`. Modify `src/features/questions/grade.ts` and its test only if Step 2 finds a throw.

**Interfaces:**
- Consumes: `Gradable`, `grade`, `answerOf`, `QuestionResponse` (`src/features/questions`), `inlineText`, `createContentApi`, `PoolQuestionSchema`, `LessonQuestion`, `BuiltLesson`, `Catalog`.
- Produces:

```ts
// answer-text.ts (plain text, for results and the feedback message)
export function rightAnswerText(q: Gradable): string;                          // option text, 'True'/'False', or "left: right" pairs joined by '; '
export function responseText(q: Gradable, r: QuestionResponse | null): string; // the learner's answer in the same style; 'No answer' for null
// testing/content-fixture.ts
export function makePool(lessonIds: readonly string[], perLesson: number): LessonQuestion[];
export const FIXTURE_CONTENT: ContentApi;
export function fixtureQuiz(partial: Partial<QuizState> & Pick<QuizState, 'quizId' | 'questionIds'>): QuizState;   // QuizState from Task 4
```

- `makePool` gives each lesson `perLesson` questions `<lesson>-q1` to `-q<n>`: formats cycle choice, truefalse, match; difficulties cycle 1, 2, 3; the first half has concept `<lesson>-a` and the rest `<lesson>-b`; every choice has options a to d with answer `'a'`, every true-or-false is `true`, every match has 3 pairs. All text is original filler.
- `FIXTURE_CONTENT`: course `data-structures`, units `hash-maps` (`hm-1` to `hm-3`) and `linked-lists` (`ll-1`, `ll-2`), matching `FIXTURE_CATALOG`. Each lesson's questions are `makePool([id], 6)`. In each `BuiltLesson`, `<lesson>-q1` is also a `check` step (so it comes first in `questionPool` with `from: 'check'`), and `hm-1` also has a `build` step `hm-1-build` (`REFERENCE_PUZZLE`) and a `probe` step `hm-1-probe`. Units keep the default diagnostic `{ questions: 10, pass: 9 }`.

- [ ] **Step 1: Write the failing tests:**
  - `rightAnswerText` of a choice with answer `'a'` is option a's text (markup flattened), of a true-or-false with `answer: true` is `'True'`, and of a 3-pair match is `'<l0>: <r0>; <l1>: <r1>; <l2>: <r2>'`. `responseText` of a swapped match lists the learner's pairs, and of `null` is `'No answer'`.
  - Every `makePool` question parses with `PoolQuestionSchema`, `makePool(['x'], 12)` has 4 of each difficulty and 6 of each concept, and `FIXTURE_CONTENT.loadQuestionPool({ kind: 'unit', id: 'hash-maps' })` resolves 18 questions.
- [ ] **Step 2: Check safe grading.** Add to `src/features/questions/questions.test.ts`: `grade(choiceQ, { '0': '0' })`, `grade(matchQ, 'a')`, `grade(matchQ, { '0': '0' })` (missing keys), and `grade(tfQ, 'true')` each return `correct: false` and don't throw. If any throws, fix `grade` so a response of the wrong shape is wrong.
- [ ] **Step 3:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/quiz src/features/questions`. Expected: FAIL.
- [ ] **Step 4:** implement.
- [ ] **Step 5:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: PASS.
- [ ] **Step 6 (controller):** commit `feat(quiz): answer text, safe grading, and the quiz content fixture`.

### Task 4: The items and quizzes views

**Files:** create `src/store/views/items.ts`, `src/store/views/quizzes.ts`, `src/store/views/items.test.ts`, `src/store/views/quizzes.test.ts`. Modify `src/store/views/index.ts` and `src/store/views/types.test.ts`.

**Interfaces:**
- Consumes: Task 2's fields, puzzles-and-hints Task 2's `lesson.check` fields, `defineView`, the fixtures.
- Produces (`VIEWS` gains `itemsView` and `quizzesView`):

```ts
// items.ts
export type ItemKind = 'question' | 'puzzle' | 'probe';
export type Outcome = 'right' | 'wrong' | 'revealed' | 'skipped';
export interface ItemState {
  lesson: string; kind: ItemKind;
  attempts: number;          // 0 only for 'skipped'
  firstAt: number; lastAt: number;
  last: Outcome;             // the latest attempt by (at, id)
  open: boolean;             // last !== 'right': it joins the lesson's next review
}
export interface ItemsView {
  items: Record<string, ItemState>;          // key: content item ID (question ID, build step ID, probe step ID)
  openByLesson: Record<string, string[]>;    // open item IDs per lesson, oldest lastAt first
}
export const itemsView: ViewDef<'items', ItemsView>;
// quizzes.ts
export type QuizMode = PayloadOf<'quiz.start'>['mode'];
export type QuizScope = PayloadOf<'quiz.start'>['scope'];
export function scopeKey(scope: QuizScope): string;     // 'unit:<course>/<unit>', 'course:<course>', or 'all'
export interface QuizAnswer { response: QuestionResponse; correct: boolean; lesson: string; at: number }
export interface QuizState {
  quizId: string; mode: QuizMode; scope: QuizScope; questionIds: string[];
  startedAt: number; day: string; lastActivityAt: number;
  answers: Record<string, QuizAnswer>;
  done: { score: number; passed: boolean | null; at: number; day: string } | null;
  run: string | null; timed: boolean;
  activeSeconds: number;     // sum of `active` with where 'quiz' and itemId = quizId
}
export interface QuizzesView {
  quizzes: Record<string, QuizState>;
  dailyToday: string | null;              // today's daily quizId
  recentDailyQuestionIds: string[];       // question IDs of the 7 latest daily quizzes before today
  tests: Record<string, string[]>;        // scopeKey to test quizIds, oldest start first
  diagnostics: Record<string, string[]>;  // unit scopeKey to diagnostic quizIds, oldest start first
}
export const quizzesView: ViewDef<'quizzes', QuizzesView>;
```

- **Attempts** (`items`), each by its content ID (the IDs lesson-player's Global constraints fix):
  - `lesson.check`: `checkId`, kind `question` (the Again variant is the same item). `revealed` gives `'revealed'`, else right or wrong.
  - `lesson.puzzle`: `puzzleId`, kind `puzzle`. `revealed` gives `'revealed'` (a reveal is its own event with `correct: false`), else right or wrong.
  - `lesson.probe`: `probeId`, kind `probe`. `nailed` is right, `partly` and `missed` are wrong.
  - `review.item`: `itemId`, kind `payload.kind ?? 'question'`. `revealed` gives `'revealed'`, `good` is right, `again` is wrong.
  - `quiz.answer`: `questionId`, kind `question`.
  - **Skipped:** a `lesson.step` with `stepKind` `'check'`, `'build'`, or `'probe'` in a lesson that later gets `lesson.done`, with no attempt (or, for a probe, no rating) on that step ID by then, becomes `{ attempts: 0, last: 'skipped', open: true }` at the `lesson.done` time, so it joins the first review as lesson-player decides. A later attempt replaces it.
  - Lessons not in `ctx.catalog` are ignored.
- **Quizzes:** the first `quiz.start` per `quizId` wins. A `quiz.answer` counts only for a started quiz, only for an ID in its `questionIds`, only before its `done`, and only the first per question (the answer is final). The first `quiz.done` wins. `lastActivityAt` is the latest of the start and its answers.
- **`dailyToday`:** among daily quizzes whose start `day` equals `ctx.today`: the one whose `done` comes first by `(at, id)`; if none is done, the one with the latest `lastActivityAt`, ties broken by the larger `quizId`; else `null`.

- [ ] **Step 1: Write the failing tests** with `runView`:
  - `items`: a wrong `lesson.check` then a right one with `again: true` gives `attempts: 2, last: 'right', open: false`. A right `lesson.check` then a wrong `quiz.answer` on the same ID is open and listed in `openByLesson['hm-1']`. A `lesson.check` with `revealed: true` is `'revealed'` and open.
  - A puzzle reveal (`correct: false, revealed: true, hintsUsed: 2`) is `'revealed'` and open. A probe rated `partly` is open; a later `nailed` closes it. A `review.item` with no `kind` is a question.
  - Skipped: a `lesson.step` on `hm-1` with `stepKind: 'check'`, `stepId: 'c1'`, then `lesson.done`: `c1` is `'skipped'` and open. Without the `lesson.done` there is no entry. A later right `review.item` on `c1` closes it. A probe step seen but never rated is skipped too, with kind `probe`.
  - `openByLesson` lists IDs oldest `lastAt` first. Events for lesson `gone` add nothing.
  - `quizzes`: a quiz with 3 IDs, answers to IDs 1 and 2, a second answer to ID 1, and an answer to an unknown ID keeps 2 answers with the first response. An answer after `quiz.done` is ignored. A second `quiz.start` with the same `quizId` changes nothing.
  - `dailyToday` with `today` `2026-01-02`: a daily quiz started on `2026-01-01` is not today's. Two daily quizzes today, A started first and B later, with an answer in A after B's start: `dailyToday` is A. If B is done and A isn't, it is B.
  - `recentDailyQuestionIds`: 9 daily quizzes on 9 earlier days with distinct questions give exactly the questions of the latest 7.
  - `scopeKey({ kind: 'unit', course: 'c', unit: 'u' })` is `'unit:c/u'`. Two test quizzes on one course scope are listed oldest first under `tests['course:data-structures']`. Diagnostics go under `diagnostics['unit:...']`.
  - `activeSeconds` sums only `active` events with `where: 'quiz'` and that `itemId`.
  - Types in `types.test.ts`: `expectTypeOf<ViewResult<'items'>>().toEqualTypeOf<ItemsView>()` and the same for `'quizzes'`.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/store/views`. Expected: FAIL.
- [ ] **Step 3:** implement both views (one pass each) and register them.
- [ ] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/store && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: PASS (and the perf tripwire, if on `main`).
- [ ] **Step 5 (controller):** commit `feat(store): items and quizzes views`.

### Task 5: The quiz runner and results

Needs Task 1's approval, Tasks 3 and 4, and the shared modules above.

**Files:** create `src/features/quiz/quiz-actions.ts`, `src/features/quiz/quiz-runner.tsx`, `src/features/quiz/quiz-results.tsx`, `src/features/quiz/quiz-runner.module.css`, and tests `quiz-actions.test.ts`, `quiz-runner.test.tsx`, `quiz-results.test.tsx`.

**Interfaces:**
- Consumes: `QuestionView`, `grade`, `isComplete` (`src/features/questions`), `MdInline`, `inlineText`, `FeedbackArt`, `useActiveTime`, `useLessonIO`, `lessonHref`, `FeedbackDialog`, `ProgressBar`, `Button` from `@/ui`, Tasks 3 and 4.
- Produces:

```ts
// quiz-actions.ts
export function newQuizId(): string;                  // crypto.randomUUID()
export function startQuiz(io: Pick<LessonIO, 'append'>, input: { quizId: string; mode: QuizMode; scope: QuizScope;
  questionIds: string[]; run?: string; timed?: boolean }): Promise<void>;
export function answerQuestion(io: Pick<LessonIO, 'append'>, input: { quizId: string; question: LessonQuestion;
  response: QuestionResponse; graded: Grade }): Promise<void>;    // graded first, so callers can read notes before the append
export function finishQuiz(io: Pick<LessonIO, 'append'>, input: { quizId: string; score: number; passed?: boolean }): Promise<void>;
// quiz-runner.tsx
export function playableIds(quiz: QuizState, questions: ReadonlyMap<string, LessonQuestion>): string[];  // questionIds found in content
export function currentIndex(quiz: QuizState, ids: readonly string[]): number;   // first unanswered; ids.length when all are
export interface ResultRow { question: LessonQuestion; response: QuestionResponse | null; correct: boolean; wrongPairs: number[] }
export interface QuizResultData { quizId: string; score: number; total: number; passed: boolean | null; rows: ResultRow[] }
export interface QuizRunnerProps {
  quiz: QuizState;
  questions: ReadonlyMap<string, LessonQuestion>;
  feedback: 'each' | 'end';                 // daily: each; Test yourself and diagnostic: end
  passMark?: number;                         // diagnostic: passed = score >= passMark
  figuresFor?(lessonId: string): LessonFigures | undefined;
  missNote?(): string | null;                // the retry-success line (progress-stats Task 4), read before the append
  header?: ReactNode;                        // mode title, Test yourself timer
  onFinished(result: QuizResultData): void;
}
export function QuizRunner(props: QuizRunnerProps): JSX.Element;
// quiz-results.tsx
export function QuizResults(props: { data: QuizResultData; catalog: Catalog; showAll?: boolean; children?: ReactNode }): JSX.Element;
```

- The runner shows the current question (`MdInline` as the `h1`, its body and figure, then the shared `QuestionView` with `seed` `` `${quizId}:${questionId}` ``, `response` the draft pick, `onResponse`, and `final` = the `Grade` once committed in `each` mode, `null` otherwise; no second question view is built), a `ProgressBar` labelled "Quiz progress" with value = answered count, and one primary button: "Check" (`each`) or "Next" (`end`), enabled by `isComplete` and disabled while a write is pending. The draft pick lives in component state only (the answer is final once committed, so there's nothing to resume before it).
- On commit: `grade` locally, read `missNote()` if wrong, then `answerQuestion` once.
- `each`: `FeedbackDialog` opens with tone `ok` or `bad`, title "Nice." or "Not quite.", message `inlineText(grade.why)`, the note on a wrong answer, action "Continue" (moves on), and `art={<FeedbackArt tone />}`. Esc or the backdrop only closes it: the question stays locked (`final` set) with a "Continue" button. `end`: it moves on at once, with no marks.
- After the last answer it calls `finishQuiz` with the score over `playableIds` (and `passed` when `passMark` is set), then `onFinished`. A quiz that is already done goes straight to `onFinished` from its stored answers. The runner calls `useActiveTime('quiz', quiz.quizId, io.append)`. Each question change focuses its heading.
- `QuizResults`: the heading "6 of 7", then every missed row (every row with `showAll`): the question (`MdInline`), "Your answer" (`responseText`), "Right answer" (`rightAnswerText`), the why (`MdInline`), and a link to `lessonHref` of its lesson (found through `catalog`). With no misses it says so in one line.

- [ ] **Step 1: Write the failing tests** with `FIXTURE_CONTENT` questions, inside a `LessonIOProvider` over `createMemoryIO({ catalog: FIXTURE_CATALOG })`:
  - `answerQuestion` appends `quiz.answer` with `quizId`, `questionId`, `lesson` (the question's `lessonId`), `response`, and `correct`.
  - `currentIndex` of a quiz with answers to IDs 1 and 2 of 4 is 2, and the runner renders question 3.
  - A quiz whose `questionIds` include `gone-q1` skips it: `playableIds` leaves it out and the result `total` is 3.
  - `each`: a wrong choice opens the dialog with that option's why. Esc closes it, the question stays, and a "Continue" button shows; Continue moves on. A double click on Check appends one `quiz.answer`.
  - `missNote` returning `"You've turned 5 of your last 6 misses into right answers."` shows as the note on a wrong answer only, and was called before the `quiz.answer` was appended.
  - `end`: committing moves to the next question with no dialog and no marks.
  - After the last answer, `io.events()` ends with `quiz.done` with `score` 2 (of 3), and `onFinished` was called once. With `passMark: 9`, 9 of 10 right gives `passed: true` and 8 gives `false`.
  - A quiz with `done` set calls `onFinished` on mount and appends nothing.
  - `QuizResults` lists only the missed rows (all with `showAll`), each with "Your answer", "Right answer", the why, and a link to `/learn/data-structures/hash-maps/hm-1`.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/quiz`. Expected: FAIL.
- [ ] **Step 3:** implement the actions, the runner, and the results.
- [ ] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run lint`. Expected: PASS.
- [ ] **Step 5 (controller):** commit `feat(quiz): quiz runner with resume, feedback modes, and results`.

### Task 6: The daily draw

**Files:** create `src/features/daily/draw.ts` and `src/features/daily/draw.test.ts`.

**Interfaces:**
- Consumes: `Catalog`, `LessonQuestion`, `LessonsView`, `ItemsView`, `seededOrder`.
- Produces:

```ts
export const DAILY_LENGTH = 7;
export const DAILY_MIN = 5;
export interface DailyDrawInput {
  pool: readonly LessonQuestion[];       // every question on the path
  catalog: Catalog;
  lessons: LessonsView;
  items: ItemsView;
  dueLessons: readonly string[];         // mastery.dueLessons (review-and-mastery Task 2); [] where a test doesn't need it
  recent: readonly string[];             // quizzes.recentDailyQuestionIds
  seed: string;                          // the new quizId
}
export interface DailyDraw { questionIds: string[]; preview: { courseId: string; unitId: string } | null }
export function drawDaily(input: DailyDrawInput): DailyDraw;
```

- The rules, in order:
  1. **Started** lessons are those `in-progress` or `built`. With fewer than 2, the **preview unit** is the unit of `lessons.upNext.lesson` (or the first unit in path order), the eligible lessons are the started ones plus that unit's, and `preview` is set. Otherwise the eligible lessons are the started ones.
  2. Candidates are the pool questions of eligible lessons. If there are fewer than `DAILY_MIN` and no preview yet, add the preview unit's lessons and set `preview`. The length is `min(DAILY_LENGTH, candidates)`.
  3. The **review half** is candidates that are open in `items` or belong to a `dueLessons` lesson. The rest are **fresh**.
  4. Each group is ordered: not in `recent` first, then never attempted, then oldest `items[id].lastAt`. Ties follow the candidates' order under `seededOrder(n, seed)`.
  5. Take `ceil(length / 2)` from the review half and fill the rest from fresh. If one group runs short, take more from the other.
  6. The final order is `seededOrder` with `` `${seed}:order` ``.

- [ ] **Step 1: Write the failing tests** with `FIXTURE_CATALOG`, `FIXTURE_CONTENT.catalog`, `makePool`, and views from `runView`:
  - The same input gives the same `questionIds` twice. Another seed gives a different order or set.
  - With 4 lessons started (24 questions), the result has 7 distinct IDs, all from started lessons, and `preview` is null.
  - **Missed questions come back:** with 3 open items in `hm-2`, all 3 are drawn. With 6 open, 4 are (the review half).
  - **The last 7 days are avoided:** with 24 candidates and 14 in `recent`, no `recent` ID is drawn. With 8 candidates and 6 in `recent`, both non-recent ones are drawn and the rest come from `recent`.
  - **Preview:** with only `hm-1` started, `preview` is `{ courseId: 'data-structures', unitId: 'hash-maps' }` and every ID is from `hm-1` to `hm-3`. With nothing started, the same.
  - A 3-question pool gives 3 IDs.
  - A question of a `dueLessons` lesson counts toward the review half.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/daily/draw.test.ts`. Expected: FAIL.
- [ ] **Step 3:** implement `drawDaily`.
- [ ] **Step 4:** run it again. Expected: PASS.
- [ ] **Step 5 (controller):** commit `feat(daily): daily question draw with fixture tests`.

### Task 7: The daily quiz screen and route

Needs Task 1's approval, Tasks 5 and 6, and review-and-mastery Task 2 (`mastery`). The page change needs content-format Task 10; until then build and test the screen, and do the page last.

**Files:** create `src/features/daily/ensure.ts`, `src/features/daily/daily-screen.tsx`, `src/features/daily/ensure.test.ts`, `src/features/daily/daily-screen.test.tsx`. Modify `app/(learn)/daily/page.tsx`; delete `app/(learn)/daily/placeholder.tsx`.

**Interfaces:**
- Produces:

```ts
// ensure.ts
export function ensureDailyQuiz(io: Pick<LessonIO, 'append'>, input: { quizzes: QuizzesView;
  questions: ReadonlyMap<string, LessonQuestion>; today: string; draw(seed: string): DailyDraw }): Promise<string>;   // today's quizId
// daily-screen.tsx
export function DailyQuizScreen(props: { content: ContentApi; missNote?(): string | null }): JSX.Element;
```

- `ensureDailyQuiz` returns `quizzes.dailyToday` when it has at least one playable question. Otherwise it makes a quizId with `newQuizId()`, draws with it, and calls `startQuiz({ mode: 'daily', scope: { kind: 'all' }, ... })`. One in-flight promise per `today` is kept at module level, so a second call (React running the effect twice, or a quick re-render) returns the same promise and appends nothing.
- The screen loads `content.loadQuestionPool({ kind: 'all' })` once, reads `lessons`, `items`, `quizzes`, and `mastery`, calls `ensureDailyQuiz`, and then **pins** that quizId in state, so it keeps showing it after midnight. The preview note comes from `drawDaily`'s rule 1 on the current views.
- It shows the heading "Daily quiz", the preview note when there is one (naming the unit's title, copy from the mockup), the runner with `feedback: 'each'`, and on finish `QuizResults` plus "Done for today" and a `ButtonLink` to `/test-yourself`.
- The page renders `<DailyQuizScreen content={content} />` with `content` from `@/content`.

- [ ] **Step 1: Write the failing tests** (memory IO):
  - `ensure.test.ts`: with `dailyToday` set and its questions present, it returns that ID and appends nothing. With `dailyToday` null, it appends one `quiz.start` with `mode: 'daily'`, `scope: { kind: 'all' }`, and the drawn IDs. Two calls at once append once. With `dailyToday` set but none of its questions in `questions`, it draws a new quiz.
  - **The next day gives a new quiz:** a `quizzes` view with `today` `2026-01-02` over a daily quiz started on `2026-01-01` has `dailyToday: null`, so `ensureDailyQuiz` appends a new start, and with a 24-question pool the new IDs share none with yesterday's.
  - `daily-screen.test.tsx` with `FIXTURE_CONTENT`: with only `hm-1` started, the preview note names Hash Maps. Finishing shows the results and a link to `/test-yourself`.
  - **Midnight:** with a memory IO whose `now` the test moves past midnight mid-quiz, the same quiz stays on screen, and no second `quiz.start` is appended.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/daily`. Expected: FAIL.
- [ ] **Step 3:** implement `ensureDailyQuiz`, the screen, and the page.
- [ ] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run lint && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build`. Expected: PASS.
- [ ] **Step 5 (controller):** commit `feat(daily): daily quiz screen on /daily`.

### Task 8: The daily quiz card

Needs Task 1's approval. Mounting needs path-home's top slot and side panel on `main`.

**Files:** create `src/features/daily/daily-card.tsx`, `src/features/daily/daily-card.module.css`, `src/features/daily/daily-card.test.tsx`. Modify path-home's path page and side panel only to mount the container (Step 4).

**Interfaces:**
- Produces:

```ts
export type DailyCardState =
  | { kind: 'todo' }
  | { kind: 'started'; answered: number; total: number }
  | { kind: 'done'; score: number; total: number };
export function dailyCardState(quizzes: QuizzesView | undefined): DailyCardState;
export function DailyQuizCard(props: { state: DailyCardState; variant: 'path' | 'panel' }): JSX.Element;   // Card, Kicker, ButtonLink
export function DailyQuizCardContainer(props: { variant: 'path' | 'panel' }): JSX.Element;              // useLessonIO().useView('quizzes')
```

- `todo` reads "Daily quiz · 7 questions" with "Start", `started` the same with its own total and "Continue", both linking to `/daily`. `done` reads "Done today, 6 of 7" with "Test yourself" linking to `/test-yourself`. An `undefined` view renders the `todo` card.

- [ ] **Step 1: Write the failing tests:** `dailyCardState` gives `todo` with no quiz today, `started` with `answered: 2, total: 7`, and `done` with `score: 6, total: 7`. `DailyQuizCard` renders "Done today, 6 of 7" with a link to `/test-yourself` for `done`, and "Daily quiz · 7 questions" with a link to `/daily` for `todo`.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/daily/daily-card.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** implement the card.
- [ ] **Step 4:** if path-home's path page and side panel are on `main`, mount `variant="path"` at the top of the path and `variant="panel"` in the side panel. If not, send the lead a hand-off note (path-home mounts it) and mark the Tracker line "(mount pending path-home)".
- [ ] **Step 5:** run the tests, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: PASS.
- [ ] **Step 6 (controller):** commit `feat(daily): daily quiz card for the path home and side panel`.

### Task 9: Playwright suite

Needs Tasks 7 and 8, and content-format Task 10. The offline case needs app-shell Task 5.

**Files:** create `tests/e2e/daily-quiz.spec.ts`.

- [ ] **Step 1: Write the cases** (all 6 projects; answers come from the generated pool module):
  - **Same quiz on reload:** open `/daily`, note the first question, reload: the same question, and `query('quizzes')` holds one daily quiz for today.
  - **Resume:** answer 2, go to `/`, come back: the third question shows, and the progress bar's `aria-valuenow` is 2.
  - **Feedback:** a wrong answer opens the sheet with the option's why. Esc closes it without moving on, and Continue moves on.
  - **Finish:** answer every question: the results show the score and each miss with a lesson link. If the card is mounted, the path home shows "Done today, N of 7".
  - **The next day:** merge a daily `quiz.start` dated yesterday holding 7 of the reference lesson's 17 questions, then open `/daily`: none of those 7 are drawn.
  - **Preview:** with one lesson started, the preview note names Hash Maps.
  - **Keyboard only:** a matching question is answered through its selects, and Check, by keyboard.
  - **Offline** (`test.fixme` until app-shell Task 5): after one visit, go offline, reload `/daily`: the quiz shows and an answer saves.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test tests/e2e/daily-quiz.spec.ts`. Expected: PASS (offline marked fixme until Task 5).
- [ ] **Step 3 (controller):** commit `test(daily): daily quiz Playwright suite`.

### Task 10: Motion pass

Needs design-system Task 12 on `main` and Task 1's approved motion.

**Files:** modify `quiz-runner.tsx`, `quiz-results.tsx`, their CSS Module, and `tests/e2e/daily-quiz.spec.ts`.

- [ ] **Step 1:** with the `animate` skill: the next question enters with the approved preset (only the incoming question moves; nothing moves under the learner's eyes while reading), and the results score counts up once from 0 over `motion.duration.slow`. The feedback sheet's motion comes from `Sheet`.
- [ ] **Step 2: Write the failing e2e cases:** with `reducedMotion: 'reduce'`, every Animation from `document.getAnimations()` during a question change is opacity-only, and the score shows its final number. Without it, tapping a choice starts no Animation on the choices.
- [ ] **Step 3:** run `find-animation-opportunities` on `src/features/quiz` and `src/features/daily`. Apply what it accepts with the tokens, and record what was rejected here.
- [ ] **Step 4:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run verify`. Expected: PASS.
- [ ] **Step 5 (controller):** commit `feat(quiz): question and score motion`.

## Tracker

- [ ] Task 1: Mockup approved (quiz screens and daily card)
- [ ] Task 2: Event contract additions
- [ ] Task 3: Answer text, safe grading, content fixture
- [ ] Task 4: Items and quizzes views
- [ ] Task 5: Quiz runner and results
- [ ] Task 6: Daily draw (selection rules)
- [ ] Task 7: Daily quiz screen and route
- [ ] Task 8: Daily quiz card (mount on the path home and side panel)
- [ ] Task 9: Playwright suite
- [ ] Task 10: Motion pass (`find-animation-opportunities`, reduced motion checked)
