# Puzzles and hints

Part of **Lessons**. The arrange-only block puzzle and the three-level hint used by every problem step. Approved design: the Build step in `06-lesson.html`.

## Spec

### Puzzle

- A bank of blocks (including distractors) and an answer area.
- Ways to move blocks:
  - **Drag** from the bank into the answer, reorder inside the answer, or drag a block back out to the bank. A placeholder shows where it will land.
  - **Tap** a bank block to add it to the end, or tap an answer block to send it back.
  - **Keyboard:** Tab to a block, Enter or Space to pick it up, the arrow keys to move it, and Enter to drop. Every move is announced to screen readers.
- Check runs `checkOrder` from `@/content` (content-format Task 3), the one shared rule checker (`first`, `last`, `before`, `adjacent`, `indent`). Any order that satisfies every rule passes. A placed distractor fails.
- On failure, the first broken rule decides which block is highlighted, and the modal says what's wrong in plain words.
- Blocks are structured data (an ID plus text and indent), so a runner can be added later without rewriting lessons.

### Hints (every Check, Build, and mock step)

The design system's `HintControl` only displays the hints. This feature owns the hint level, logging, and revealing the answer.


1. First nudge: a direction to think in.
2. Second nudge: more specific.
3. Show the answer: shows one valid answer and marks the item solved by reveal. A revealed item comes back in the next review.

Hints used are logged with the result. Using nudges doesn't count against mastery, but a reveal does. **(my call)**

## Acceptance

- Pointer, touch, and keyboard can each solve the reference puzzle (Playwright covers all three).
- A valid order other than the stored answer passes (fixture test).
- Distractors always fail. The highlighted block matches the first broken rule.
- Dragging works on iOS Safari and Android Chrome without scrolling the page by accident.

## Motion

Blocks lift on pickup, the placeholder opens smoothly, blocks snap into place on drop, and the broken block is highlighted on a wrong answer (`gestures`, `animate`). Before the PR, run `find-animation-opportunities` on the feature and settle what it finds. Everything respects reduced motion (see the motion rules in `foundation/design-system`).

## Left to the builder

Whether to keep the mockup's custom pointer code or use a drag library, and the screen reader wording.

## Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** the arrange-only block puzzle (drag, tap, and keyboard, with every move announced) and the three-level hint flow (the level, the logged payloads, and the reveal), shared by lesson Check and Build steps and by mock steps.

**Architecture:** pure modules hold every decision: placement moves, the keyboard "carry", cleaning a stale order, checking through `checkOrder`, hint levels, and the event payloads. They are tested in Vitest. `BlockPuzzle` and `HintFlow` are controlled React components: the caller owns `placed` and the hint level, persists them, and appends the events the builders return. Neither component touches the store. Drag is custom pointer code ported from `06-lesson.html` (no drag library). Real pointer, touch, and keyboard behavior is tested in Playwright on a dev-only lab page in the gallery build.

**Tech stack:** Next.js 16.5.1, React 19.3.1, TypeScript 6.0.3, zod 4.6.7, Vitest 5.1.2 (happy-dom), @playwright/test 1.66.0. No new dependencies.

**Spec:** this document, the Build step in `docs/design/explorations/06-lesson.html`, `docs/content/content-format/content-format.md` (`checkOrder`, `PuzzleSchema`, `HintsSchema`, the puzzle decisions), `docs/foundation/design-system/design-system.md` Task 8 (`HintControl`), `docs/foundation/local-store/local-store.md` (`lesson.puzzle`, `lesson.check`), and `CLAUDE.md`.

**What it builds on:**
- On `main` now: `checkOrder` and `validatePuzzle` (`src/content/puzzle-rules.ts`), the schemas (`src/content/schema`), `parseInline` (`src/content/markdown.ts`), the store (`src/store`), and design-system Tasks 1 to 10 (`src/ui`: tokens, `Button`, `Kicker`, `HintControl` and `HintLevel`, the `.visually-hidden` class in `base.css`, the gallery build with `npm run test:gallery`, and `tests/e2e/no-gallery.spec.ts`).
- Not on `main` yet: design-system Tasks 11 and 12 (motion tokens), and a Vercel preview (device checks). Each task says which it needs. Tasks 1 to 5 and 7 can start now. Task 6 waits only for Task 1's approval.

### Global constraints

These apply to all three Lessons MVP plans (lesson-player and cheat-sheet-and-faq refer back here).

- Public registries only. Prefix every `npm` and `npx` command with `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/` (the shell sets a registry that overrides `.npmrc`). Node 26, exact pins, committed `package-lock.json`.
- **No new dependencies.** Drag is custom pointer code (Left to the builder, settled), and the cheat sheet search is a small module of our own.
- **Imports:** UI only from `@/ui` (the barrel). Content from `@/content` once content-format Task 10 is on `main`. Until then use the files on `main`: `@/content/types`, `@/content/api`, `@/content/markdown`, `@/content/figure-view`, `@/content/figures`, `@/content/puzzle-rules`, and `@/content/schema`. Never `@/content/build`. The store only through `@/store`, except that a view module lives in `src/store/views/` and is added to `VIEWS` in `src/store/views/index.ts`.
- **Events:** payload field names are the ones in `src/store/events.ts`. A new field or type goes into the local-store doc's event table in the same commit. A view's `compute` is pure (no `Date.now()`, `Math.random()`, or I/O).
- **Controlled components:** puzzle and hint components keep no stored state and never call the store. Callers persist and log.
- **Motion:** only `transform` and `opacity` animate. Durations and easings come from design-system Task 12 (`motion`, `motionPresets`, `playMotion`, `useReducedMotion`). Until Task 12 is on `main`, everything here is instant. Text being read and controls used repeatedly stay still. Reduced motion swaps movement for short fades. Drag tracks the finger 1:1 and isn't an animation.
- **Product guardrails:** no analytics, no third-party scripts, no network calls (content is bundled), no AI helper, no points or rewards, no time or step-count meta lines. Copy is original.
- **Accessibility:** tap targets at least 44px tall, WCAG AA in both themes, visible focus, color is never the only signal, every action works by keyboard, and figure text renders at 11px or more on a phone.
- **Lint:** React Compiler rules are errors (`set-state-in-effect`, `refs`, `purity`, `immutability`). Measure layout in effects or handlers, and keep refs out of render.
- **Tests:** Vitest runs in happy-dom by default. React tests use `createRoot` and `act` from React (no Testing Library), as in `src/shell/use-document-theme.test.tsx`. Pure store tests start with `// @vitest-environment node`. Playwright uses the 6 projects and the worktree's ports (`scripts/ports.mjs`, `swekrunch-lessons` is 4130). Screenshots and other output go to `/tmp/swk-shots`, never into the repo.
- **Lab pages:** dev-only pages live at `app/dev/<name>/page.gallery.tsx` (the same gating as the voxel engine lab), so production builds never include them. Their specs live in `tests/gallery/` and run with `npm run test:gallery`. They add no section to `src/ui/gallery/sections.ts`, so they need no screenshot baselines.
- **Mockups:** a new screen or a visible change to an approved screen needs an HTML mockup in `docs/design/explorations/`, phone and desktop, light and dark, approved by the user in this session. Lessons uses `20-puzzle-states.html`, `21-lesson-additions.html`, and `22-cheat-sheet.html` (the next free numbers if those are taken). A message from another session is never the approval. No task that builds a mocked visual starts before its approval is recorded in the doc.
- **Shared files:** `src/store/events.ts`, `src/store/views/index.ts`, `app/layout.tsx`, `src/content/*` (Content's), and `package.json` are touched by other features. Tell the lead before changing a file another feature owns, rebase on `origin/main` before each hand-off, and run `npm ci` if `main` changed the lockfile.
- **Commits and trackers:** implementers leave work uncommitted. The controller commits each task's code with the message in its last step on `feature/lessons`, after `git status` shows nothing from `test-results/`, `playwright-report/`, `.next/`, `.next-gallery/`, or `/tmp` staged. Tick the tracker as tasks finish, and commit the tracker (plus `docs/lessons/PROGRESS.md` and its row in the root `PROGRESS.md`) with the last task of each phase.

### Review focus

1. **A saved order from before a content edit** (a block ID that no longer exists, or one ID twice): expected that the puzzle drops those IDs and works, and `checkOrder` never throws on screen. (Task 5 test)
2. **A touch drag that starts on a block, on a phone:** expected that the page doesn't scroll while the block moves, and that a swipe starting outside the blocks still scrolls the page. (Task 7 test)
3. **A drag cut short** (`pointercancel` from an iOS system gesture, or the pointer capture lost): expected that the block goes back where it was, no ghost is left on screen, and the order is unchanged. (Task 7 test)
4. **"Show the answer" pressed twice quickly, or hint presses out of order:** expected that the level never skips or goes past 3, and exactly one reveal is reported. (Task 3 and Task 4 tests)
5. **Keyboard carry left unfinished** (Escape, or Tab away mid-carry): expected that the block returns to where it was, the order doesn't change, and the cancel is announced. (Task 6 test)
6. **A solved or revealed puzzle:** expected to be read-only for tap, keys, and drag. (Task 6 and Task 7 tests)

### File structure

```
src/features/questions/types.ts         QuestionResponse (shared with lesson-player)
src/features/md/inline-text.ts          inlineText: inline markup to plain text
src/features/hints/levels.ts            HintLevel, requestHint, hintsUsedOf, isRevealed
src/features/hints/events.ts            puzzleCheckEvent, puzzleRevealEvent, checkAnswerEvent, checkRevealEvent
src/features/hints/hint-flow.tsx        HintFlow, ANSWER_NOTES (wraps the design-system HintControl)
src/features/hints/index.ts             public API for lessons and mocks
src/features/puzzle/model.ts            placement moves, keyboard carry, sanitizing, checkPlacement
src/features/puzzle/pseudo.ts           pseudoTokens: keyword highlighting for pseudo-code
src/features/puzzle/copy.ts             PUZZLE_COPY, blockLabel, announce
src/features/puzzle/block-puzzle.tsx    BlockPuzzle (+ block-puzzle.module.css)
src/features/puzzle/drag.ts             pure drag helpers and constants
src/features/puzzle/use-block-drag.ts   pointer and touch drag
src/features/puzzle/index.ts            public API for lessons and mocks
src/features/puzzle/testing/reference-puzzle.ts   REFERENCE_PUZZLE (the mockup puzzle plus "append before resize")
src/features/puzzle/dev/puzzle-lab.tsx  the lab demo
app/dev/puzzle/page.gallery.tsx         the lab route (gallery builds only)
tests/gallery/puzzle.spec.ts, tests/gallery/puzzle-motion.spec.ts
docs/design/explorations/20-puzzle-states.html
```

### Task 1: Mockup of the puzzle's new states (mockup approval needed)

The Build step is approved in `06-lesson.html`, but four states it shows only partly are new or changed: the keyboard carry, the problem block's non-color marker, the empty answer area's keyboard line, and the locked (solved or revealed) puzzle.

**Files:** create `docs/design/explorations/20-puzzle-states.html` (loads nothing from the network; fonts as in `10-contrast.html`).

- [x] **Step 1: Build the mockup** with the design-system Task 1 token values, in a phone frame (390 wide) and a desktop frame, with a light and dark switch:
  - a block picked up with the keyboard: its focus ring, a lifted look made with `transform` only, and the placeholder at its target slot
  - the carried block over the bank ("Over the blocks")
  - after a wrong Check: the problem block with the `--bad` border plus a glyph and the visually hidden "Problem block" text, so color isn't the only signal
  - the empty answer area with both lines of `PUZZLE_COPY.empty` and `PUZZLE_COPY.emptyKeys` (Task 5)
  - solved and revealed: every block in the `--ok` style, the hint button gone, and the "Answer shown" card
  - the drag ghost and placeholder from `06-lesson.html`, for reference
- [x] **Step 2 (user): Get the approval.** Approved by the lead as proxy (2026-12-16), with no changes. Rulings: keep the visible "Over the blocks" tag, the check glyph on solved and revealed blocks, and the solid border on the locked answer area. Task 6 may start.
- [x] **Step 3:** commit `docs(design): puzzle states mockup`.

### Task 2: Hint and answer fields on `lesson.check`

The spec says hints used and reveals are logged with the result, but `lesson.check` has no field for them, and the lesson player needs the chosen answer to show it again after a reload. `src/store/events.ts` belongs to Foundation: message the lead before starting, and land this in the Lessons PR.

**Files:** modify `src/store/events.ts`, `src/store/events.test.ts`, and `docs/foundation/local-store/local-store.md` (the `lesson.check` and `lesson.puzzle` rows in both event tables).

**Interfaces:**
- Produces: `lesson.check` gains three optional fields: `hintsUsed` (0, 1, or 2), `revealed` (boolean), and `response` (`string | boolean | Record<string, string>`, the same union as `quiz.answer`). Absent means 0, false, and no answer recorded. Older payloads stay valid, and an older app accepts the new keys, because payloads are loose objects.
- Documents for `lesson.puzzle`: a reveal is its own event with `correct: false`, `hintsUsed: 2`, `revealed: true`, and `attempt` = Check presses so far + 1.

- [x] **Step 1: Write the failing tests** in `events.test.ts`:
  - `checkPayload('lesson.check', { lesson: 'l', checkId: 'c', correct: true, attempt: 1, again: false })` still passes.
  - The same with `hintsUsed: 2, revealed: true, response: 'b'` passes, and so do `response: true` and `response: { '0': '1' }`.
  - `hintsUsed: 3` and `response: 4` throw `StoreError` with code `'invalid-event'`.
  - `expectTypeOf<PayloadOf<'lesson.check'>['hintsUsed']>().toEqualTypeOf<0 | 1 | 2 | undefined>()`.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/store/events.test.ts`. Expected: FAIL on the new cases.
- [x] **Step 3:** add the three fields with `.optional()`, reusing the `hintsUsed` schema and the `quiz.answer` response union. Update both rows in the local-store doc.
- [x] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: PASS.
- [x] **Step 5 (controller):** commit `feat(store): hint and answer fields on lesson.check`.

### Task 3: Hint levels, event builders, and plain inline text

**Files:** create `src/features/questions/types.ts`, `src/features/md/inline-text.ts`, `src/features/md/inline-text.test.ts`, `src/features/hints/levels.ts`, `src/features/hints/events.ts`, and `src/features/hints/hints.test.ts`.

**Interfaces:**
- Consumes: `NewEvent` and `checkPayload` from `@/store` (Task 2's fields), and `parseInline` from `@/content/markdown`.
- Produces:

```ts
// questions/types.ts
export type QuestionResponse = string | boolean | Record<string, string>;  // option ID, true/false, or left index -> right index (authored order, as strings)
// md/inline-text.ts
export function inlineText(src: string): string;   // flattens bold, italic, code, and link text; returns src unchanged if it doesn't parse
// hints/levels.ts
export type HintLevel = 0 | 1 | 2 | 3;             // equal to @/ui's HintLevel (Task 4 asserts it)
export function requestHint(level: HintLevel, next: 1 | 2 | 3): HintLevel;   // `next` only when it is level + 1, else level
export function hintsUsedOf(level: HintLevel): 0 | 1 | 2;                    // min(level, 2)
export function isRevealed(level: HintLevel): boolean;                       // level === 3
// hints/events.ts
export function puzzleCheckEvent(a: { lesson: string; puzzleId: string; correct: boolean; attempt: number; level: HintLevel }): NewEvent<'lesson.puzzle'>;
export function puzzleRevealEvent(a: { lesson: string; puzzleId: string; checksSoFar: number }): NewEvent<'lesson.puzzle'>;
export function checkAnswerEvent(a: { lesson: string; checkId: string; correct: boolean; again: boolean; level: HintLevel; response: QuestionResponse }): NewEvent<'lesson.check'>;
export function checkRevealEvent(a: { lesson: string; checkId: string; again: boolean }): NewEvent<'lesson.check'>;
```

- `checkAnswerEvent` sets `attempt` to 1, or 2 when `again` is true, and `hintsUsed: hintsUsedOf(level)`, `revealed: false`. `checkRevealEvent` sets `correct: false`, `attempt` the same way, `hintsUsed: 2`, `revealed: true`, and no `response`. `puzzleCheckEvent` sets `revealed: false` and `hintsUsed: hintsUsedOf(level)`.

- [x] **Step 1: Write the failing tests:**
  - `requestHint`: (0, 1) is 1, (1, 2) is 2, (2, 3) is 3, (0, 3) is 0, (1, 1) is 1, and (3, 3) is 3. `hintsUsedOf(3)` is 2. `isRevealed(2)` is false.
  - `puzzleRevealEvent({ lesson: 'l', puzzleId: 'p', checksSoFar: 2 }).payload` equals `{ lesson: 'l', puzzleId: 'p', correct: false, attempt: 3, hintsUsed: 2, revealed: true }`, and with `checksSoFar: 0`, `attempt` is 1.
  - `checkAnswerEvent({ ..., again: true, level: 1, response: 'b' }).payload` has `attempt: 2`, `again: true`, `hintsUsed: 1`, and `response: 'b'`.
  - Every builder's payload passes `checkPayload(event.type, event.payload)`.
  - ``inlineText('Use **mod** and `x % n`, see [docs](https://example.org)')`` is `'Use mod and x % n, see docs'`. Plain text comes back unchanged.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/hints src/features/md`. Expected: FAIL.
- [x] **Step 3:** implement the four files.
- [x] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: PASS.
- [x] **Step 5 (controller):** commit `feat(hints): hint levels and result payloads`.

### Task 4: `HintFlow`

**Files:** create `src/features/hints/hint-flow.tsx`, `src/features/hints/hint-flow.test.tsx`, and `src/features/hints/index.ts`.

**Interfaces:**
- Consumes: `HintControl` and `HintLevel` from `@/ui` (design-system Task 8), Task 3.
- Produces:

```ts
export const ANSWER_NOTES = {
  puzzle: 'Here is one correct order. Read it through once. This puzzle comes back in your next review.',
  check: 'The right answer is marked. This question comes back in your next review.',
} as const;
export function HintFlow(props: {
  hints: readonly [string, string];     // inline markup, shown through inlineText
  level: HintLevel;
  onLevel(next: HintLevel): void;       // the caller persists the level
  onReveal(): void;                     // called once, on the move to 3; the caller shows the answer and logs
  answerNote: string;
  done?: boolean;                       // answered or solved: hides the button (HintControl `hidden`)
}): JSX.Element;
// index.ts re-exports HintFlow, ANSWER_NOTES, HintLevel, requestHint, hintsUsedOf, isRevealed, and the four event builders
```

- `onRequest(next)` from `HintControl` calls `onLevel(requestHint(level, next))`. A ref remembers that the reveal was sent, so a second press before the parent re-renders doesn't call `onReveal` again. Mounting at level 3 never calls it.

- [x] **Step 1: Write the failing tests** (`createRoot`, `act`):
  - With a parent that keeps the level in state, three presses call `onLevel` with 1, 2, then 3, and `onReveal` once. The cards read "Hint 1", "Hint 2", and "Answer shown".
  - With a fixed `level={2}` and no re-render, two clicks on "Show the answer" call `onReveal` once.
  - Mounted at `level={3}`: no button, and `onReveal` isn't called.
  - `hints={['Use **mod**', 'b']}` shows the text "Use mod".
  - `done` hides the button and keeps the cards.
  - Type check: `expectTypeOf<HintLevel>().toEqualTypeOf<import('@/ui').HintLevel>()` with `import type`.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/hints`. Expected: FAIL.
- [x] **Step 3:** implement.
- [x] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run lint`. Expected: PASS.
- [x] **Step 5 (controller):** commit `feat(hints): HintFlow over the design-system hint control`.

### Task 5: Puzzle model, pseudo-code keywords, copy, and the reference puzzle

**Files:** create `src/features/puzzle/model.ts`, `pseudo.ts`, `copy.ts`, `testing/reference-puzzle.ts`, and `model.test.ts` (all in `src/features/puzzle/`).

**Interfaces:**
- Consumes: `checkOrder`, `validatePuzzle`, `PuzzleShape`, and `OrderResult` from `@/content/puzzle-rules`, and `Puzzle` and `PuzzleSchema` from `@/content/schema`.
- Produces:

```ts
// model.ts (orders are block-ID arrays; "rest" means the answer without the carried block)
export function bankIds(puzzle: PuzzleShape, placed: readonly string[]): string[];    // authored order, minus placed
export function toggleTap(placed: readonly string[], id: string): string[];           // bank: append; answer: remove
export function moveTo(placed: readonly string[], id: string, index: number): string[]; // index into rest, clamped to 0..rest.length
export function removeId(placed: readonly string[], id: string): string[];
export function sanitizePlaced(puzzle: PuzzleShape, placed: readonly string[]): string[]; // drops unknown and repeated IDs
export function requiredCount(puzzle: PuzzleShape): number;                           // non-distractor blocks
export function canCheck(puzzle: PuzzleShape, placed: readonly string[]): boolean;    // placed.length >= requiredCount (the mockup's rule)
export type PuzzleOutcome =
  | { ok: true }
  | { ok: false; reason: 'distractor' | 'missing' | 'rule'; highlight: string | null; message: string };
export function checkPlacement(puzzle: PuzzleShape, placed: readonly string[]): PuzzleOutcome;   // sanitizes, then checkOrder
export interface Carry { id: string; from: 'bank' | number; to: number | 'bank' }
export function pickUp(placed: readonly string[], id: string): Carry;    // from the answer: to = its index; from the bank: to = placed.length
export function moveCarry(carry: Carry, placed: readonly string[], dir: 'up' | 'down'): Carry;  // down past rest.length is 'bank'; up from 'bank' is rest.length
export function dropCarry(placed: readonly string[], carry: Carry): string[];
export function previewOrder(placed: readonly string[], carry: Carry): { answer: string[]; overBank: boolean };
// pseudo.ts
export const PSEUDO_KEYWORDS: readonly string[];   // set, for each, in, if, return, append, to, then, resize, function, else (the mockup's KW list)
export function pseudoTokens(text: string): { text: string; kw: boolean }[];   // whole words only
// copy.ts
export const PUZZLE_COPY: {
  answerLabel: 'Your answer'; bankLabel: 'Blocks';
  empty: 'Drag blocks here, or tap one to add it. Drag to reorder, or drag a block back out.';
  emptyKeys: 'With a keyboard, press Enter on a block to pick it up, the arrow keys to move it, and Enter to drop it.';
  wrongNote: 'Your blocks stay where they are. The highlighted one is the problem.';
  wrongNoteMissing: 'Your blocks stay where they are.';
  success: 'Every rule holds. Other orders that keep the same rules pass too.';
  problem: 'Problem block';
};
export function blockLabel(text: string, where: { in: 'bank' } | { in: 'answer'; position: number; count: number }): string;
export type AnnounceEvent =
  | { kind: 'added'; text: string; position: number; count: number }
  | { kind: 'removed'; text: string }
  | { kind: 'picked'; text: string; target: number | 'bank'; count: number }
  | { kind: 'moved'; target: number | 'bank'; count: number }
  | { kind: 'dropped'; text: string; target: number | 'bank'; count: number }
  | { kind: 'cancelled'; text: string };
export function announce(e: AnnounceEvent): string;
// testing/reference-puzzle.ts
export const REFERENCE_PUZZLE: Puzzle;
```

- Wording (positions are 1-based, `count` is rest.length + 1 while carrying):
  - `blockLabel`: bank `Add: <text>`, answer `Placed, <position> of <count>: <text>`.
  - added `Added <text>, position <p> of <n>.` removed `Removed <text> from your answer.`
  - picked `Picked up <text>. Position <p> of <n>. The arrow keys move it, Enter drops it, Escape cancels.` (over the bank: `Picked up <text>. Over the blocks. ...` with the same ending)
  - moved `Position <p> of <n>.` or `Over the blocks. Drop it to take it out of your answer.`
  - dropped `Dropped <text> at position <p> of <n>.` or `Put <text> back with the blocks.` cancelled `Cancelled. <text> is back where it was.`
- `REFERENCE_PUZZLE` is the mockup's `BLOCKS` in bank order e, x, c, g, a, f, d, b (texts and the distractor `why` verbatim, `d` at indent 1), `prompt` "Put the pieces of put(key, value) in order", the mockup's `HINTS`, `answer` a, b, c, d, e, g, f, and 7 rules, each `why` from the mockup's `RULES`: `before a b`, `before b c`, `adjacent c d`, `before d e`, `before d g`, `before g f`, plus `before e f` with the why from content-format Task 9. It's test data only. The real lesson comes from content.

- [x] **Step 1: Write the failing tests** in `model.test.ts`:
  - `PuzzleSchema.parse(REFERENCE_PUZZLE)` succeeds and `validatePuzzle(REFERENCE_PUZZLE)` is `[]`.
  - `bankIds(REF, [])` is `['e','x','c','g','a','f','d','b']`, and `bankIds(REF, ['a','x'])` is `['e','c','g','f','d','b']`.
  - `toggleTap([], 'a')` is `['a']`, and `toggleTap(['a','b'], 'a')` is `['b']`.
  - `moveTo(['a','b','c'], 'c', 0)` is `['c','a','b']`, `moveTo(['a','b'], 'a', 1)` is `['b','a']`, and `moveTo(['a'], 'e', 9)` is `['a','e']`.
  - `pickUp(['a','b','c'], 'b')` is `{ id: 'b', from: 1, to: 1 }`, and `pickUp(['a'], 'e')` is `{ id: 'e', from: 'bank', to: 1 }`.
  - `moveCarry` with `to: 0` and `'up'` stays 0. From `to: 2` over a rest of 2, `'down'` gives `'bank'`. From `'bank'`, `'up'` gives `rest.length` and `'down'` stays `'bank'`.
  - `dropCarry(['a','b','c'], { id: 'b', from: 1, to: 'bank' })` is `['a','c']`, and `previewOrder(['a','b','c'], { id: 'c', from: 2, to: 0 })` is `{ answer: ['c','a','b'], overBank: false }`.
  - `sanitizePlaced(REF, ['a','zz','a','b'])` is `['a','b']`, and `checkPlacement(REF, ['a','zz'])` doesn't throw.
  - `checkPlacement`: `[a,b,c,d,e,g,f]` and `[a,b,c,d,g,e,f]` pass (a valid order other than the stored answer). `[a,b,c,d,g,f,e]` fails with highlight `f` and rule 7's why. `[b,a,c,d,e,g,f]` fails with highlight `b`. Any order holding `x` fails with highlight `x` and the distractor's why. `[a,b,c,d,e,g]` fails with `reason: 'missing'`, highlight `null`, and a message starting `Something's missing`.
  - `requiredCount(REF)` is 7, and `canCheck` is false with 6 placed and true with 7.
  - `pseudoTokens('for each entry in bucket')` marks "for each" and "in" as keywords, `pseudoTokens('index')` has none, and `pseudoTokens('resize()')` marks "resize".
  - `announce` and `blockLabel` return the exact strings above for one case of each kind.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/puzzle`. Expected: FAIL.
- [x] **Step 3:** implement the four files.
- [x] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: PASS.
- [x] **Step 5 (controller):** commit `feat(puzzle): placement model, keyboard carry, and copy`.

### Task 6: `BlockPuzzle` with tap, keyboard, and announcements (needs Task 1 approved)

**Files:** create `src/features/puzzle/block-puzzle.tsx`, `block-puzzle.module.css`, `block-puzzle.test.tsx`, and `index.ts`.

**Interfaces:**
- Consumes: Task 5 and the design-system tokens (CSS custom properties from `src/ui/tokens/theme.css`, and `.visually-hidden` from `src/ui/base.css`).
- Produces:

```ts
export type PuzzleMarks = { kind: 'none' } | { kind: 'solved' } | { kind: 'problem'; highlight: string | null };
export function BlockPuzzle(props: {
  puzzle: PuzzleShape;
  placed: readonly string[];
  onChange(placed: string[]): void;   // the caller resets marks to 'none' on a change
  marks: PuzzleMarks;
  locked: boolean;                    // solved or revealed: read-only
}): JSX.Element;
// index.ts re-exports BlockPuzzle, PuzzleMarks, checkPlacement, canCheck, sanitizePlaced, PUZZLE_COPY
```

- **Structure:** the answer is an `<ol aria-label="Your answer">` and the bank a `<ul aria-label="Blocks">`, each block a `<button data-block-id>` named by `blockLabel`. Answer blocks show a grip (`aria-hidden`) and indent with `padding-inline-start: calc(12px + 22px * var(--indent))`. Keywords from `pseudoTokens` render in `<span data-kw>`. An empty answer shows both empty lines. One `aria-live="assertive"` region holds the last announcement.
- **Tap:** a click with `event.detail > 0` runs `toggleTap` and announces `added` or `removed`. A click with `detail === 0` (keyboard activation) is ignored, because keys are handled on `keydown`.
- **Keyboard:** Enter or Space on a block calls `pickUp` (and `preventDefault`). While carrying, ArrowUp and ArrowLeft move up, ArrowDown and ArrowRight move down, Enter or Space drops (`onChange(dropCarry(...))`), and Escape cancels. Focus leaving the carried block cancels. The carried block is drawn at its `previewOrder` place with `data-carrying`, and keeps focus after each re-render (refocused by `data-block-id`).
- **Marks:** `problem` puts `data-mark="problem"` and the visually hidden "Problem block" text on the highlighted block. `solved` puts `data-mark="good"` on every answer block.
- **Locked:** blocks get `aria-disabled="true"`, and tap and keys do nothing.

- [x] **Step 1: Write the failing tests** with `REFERENCE_PUZZLE`:
  - Empty: 8 bank buttons in authored order, named `Add: ...`, and both empty lines show.
  - A click with `detail: 1` on `a` calls `onChange(['a'])`, and the live region reads `Added set i = hash(key) mod size(buckets), position 1 of 1.`
  - With `placed={['a','b','c']}`, focusing `b`, then Enter, ArrowUp, Enter calls `onChange(['b','a','c'])` once, and no click handler ran.
  - Enter, ArrowUp, Escape: no `onChange`, and the live region reads `Cancelled. set bucket = buckets[i] is back where it was.`
  - Enter, then moving focus to another button: no `onChange`, and the cancel is announced.
  - On `c` (last of 3): Enter, ArrowDown, Enter calls `onChange(['a','b'])`.
  - `marks={{ kind: 'problem', highlight: 'f' }}` marks only `f`, with the hidden "Problem block" text. `marks={{ kind: 'solved' }}` marks every answer block `good`.
  - `locked`: a click and Enter call nothing.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/puzzle`. Expected: FAIL.
- [x] **Step 3:** implement the component and its styles from `06-lesson.html` (`.slots`, `.bank`, `.blk`, `.blk.bad`, `.blk.good`, `.kw`) on design-system tokens, plus the carry and locked styles from `20-puzzle-states.html`.
- [x] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run lint`. Expected: PASS.
- [x] **Step 5 (controller):** commit `feat(puzzle): BlockPuzzle with tap, keyboard, and announcements`.

### Task 7: Pointer and touch drag, the lab page, and Playwright

**Files:** create `src/features/puzzle/drag.ts`, `drag.test.ts`, `use-block-drag.ts`, `dev/puzzle-lab.tsx`, `app/dev/puzzle/page.gallery.tsx`, and `tests/gallery/puzzle.spec.ts`. Modify `block-puzzle.tsx`, `block-puzzle.module.css`, and `tests/e2e/no-gallery.spec.ts` (`/dev/puzzle` is a 404 in the production build).

**Interfaces:**
- Consumes: Tasks 3 to 6, and the gallery build and `npm run test:gallery` (design-system Task 2).
- Produces:

```ts
// drag.ts
export const DRAG_THRESHOLD_PX = 6;   // the mockup's
export const ANSWER_SLOP_PX = 24;     // the mockup's
export const BANK_PLACEHOLDER_PX = 44;
export const EDGE_SCROLL_PX = 48;     // auto-scroll band at the viewport's top and bottom (my call)
export const EDGE_SCROLL_STEP_PX = 12; // per frame
export function passedThreshold(dx: number, dy: number): boolean;
export function isOverAnswer(pt: { x: number; y: number }, rect: { left: number; top: number; right: number; bottom: number }, slop?: number): boolean;
export function dropIndex(y: number, rects: readonly { top: number; height: number }[]): number;  // first rect with y < top + height / 2, else rects.length
export function edgeScroll(y: number, viewportHeight: number): number;  // -12, 12, or 0
// use-block-drag.ts
export function useBlockDrag(opts: {
  answerRef: RefObject<HTMLElement | null>;
  placed: readonly string[];
  locked: boolean;
  onDrop(id: string, target: number | 'bank'): void;   // BlockPuzzle turns this into moveTo or removeId and announces it
  onTap(id: string): void;
}): { onPointerDown(e: ReactPointerEvent, id: string): void; drag: { id: string; placeholder: number | null; ghost: { x: number; y: number; width: number } } | null };
```

- **Drag rules** (ported from `06-lesson.html`): a primary-button `pointerdown` on an unlocked block calls `setPointerCapture`. Under the threshold, release is a tap. Past it, the block lifts: a ghost copy follows the pointer through `transform: translate3d(...)` (never `left`/`top`), the source is hidden (from the answer) or dimmed to opacity 0.25 (from the bank), and a placeholder sits at `dropIndex` while `isOverAnswer`, as tall as the block (from the answer) or 44px (from the bank). Release with a placeholder drops there. Release outside the answer sends an answer block back to the bank and leaves a bank block where it was. `pointercancel` and `lostpointercapture` cancel with no change. While dragging, each frame scrolls the window by `edgeScroll`.
- **Touch:** blocks have `touch-action: none`, `user-select: none`, `-webkit-user-select: none`, and `-webkit-touch-callout: none`. Nothing else on the page sets `touch-action`.
- **Lab** (`/dev/puzzle`): `PuzzleLab` holds `placed`, `marks`, and the hint level in React state and shows `BlockPuzzle`, `HintFlow`, and a Check button (enabled by `canCheck`). It logs the events the builders return into a list instead of the store. The root element exposes `data-placed` (comma-joined), `data-marks`, `data-level`, and `data-log` (JSON). A 1500px spacer under it makes the page scrollable.

- [x] **Step 1: Write the failing unit tests** in `drag.test.ts`: `passedThreshold(3, 4)` is false and `(4, 5)` is true. `dropIndex(5, [{ top: 0, height: 20 }, { top: 20, height: 20 }])` is 0, `(25, ...)` is 1, and `(45, ...)` is 2. `isOverAnswer` is true 20px outside the rect and false 30px outside. `edgeScroll(10, 800)` is -12, `(790, 800)` is 12, and `(400, 800)` is 0.
- [x] **Step 2: Write the failing e2e tests** in `puzzle.spec.ts` (at `/dev/puzzle`; locators inside the lab's root):
  - **Pointer** (`desktop`, `desktop-dark`): drag a, b, c, d, g, e, f from the bank into the answer with `page.mouse` (down, 10 moves, up), press Check: `data-marks` is `solved` and `data-log` holds one `lesson.puzzle` with `correct: true, attempt: 1`.
  - **Reorder and drag out** (desktop): with all seven placed, drag f above g, and `data-placed` changes to match. Drag x in, then out past the answer, and x is back in the bank.
  - **Touch** (`phone`, `phone-dark`, Chromium): solve with CDP `Input.dispatchTouchEvent` (touchStart, 10 touchMoves, touchEnd per block). `window.scrollY` is the same before and after each drag. A touch swipe that starts on the prompt text changes `scrollY`.
  - **Tap** (all 6): tap the seven blocks in order and Check: solved.
  - **Keyboard** (all 6): Tab to each bank block, Enter, Enter (drops at the end), in answer order. The live region shows the `dropped` text after each. Check: solved.
  - **Distractor and first broken rule:** place x plus all seven and Check: `data-marks` names x. Clear, then place b, a, c, d, e, g, f and Check: it names b.
  - **Cancelled drag** (desktop): start a drag past the threshold, dispatch `pointercancel` on the block: no `[data-ghost]` exists and `data-placed` is unchanged.
  - **Hints and reveal:** three hint presses, with a double click on the third: `data-level` is 3, `data-placed` equals the answer, `data-log` holds exactly one event with `revealed: true`, and a tap on a block changes nothing.
- [x] **Step 3:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/puzzle && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- puzzle`. Expected: FAIL.
- [x] **Step 4:** implement `drag.ts`, `useBlockDrag`, its wiring in `BlockPuzzle`, and the lab.
- [x] **Step 5:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run verify`. Expected: PASS.
- [x] **Step 6 (controller):** commit `feat(puzzle): pointer and touch drag, lab page, and e2e`. This ends phase 1: commit the tracker (with `docs/lessons/PROGRESS.md` and the root Status row), then open the PR and message the lead as `CLAUDE.md` describes. It's the hand-off "the hint control and puzzles on `main`" that Mock interviews waits on, so the message lists the public API in `src/features/hints/index.ts` and `src/features/puzzle/index.ts`.

### Task 8: Motion pass (needs design-system Task 12 on `main`)

Runs in the same phase as lesson-player Task 16.

**Files:** modify `block-puzzle.tsx`, `block-puzzle.module.css`, and `use-block-drag.ts`. Create `tests/gallery/puzzle-motion.spec.ts`.

**Interfaces:**
- Consumes: `motion`, `playMotion`, and `useReducedMotion` from `@/ui`.
- Motion, all on `motion` tokens (`animate` and `gestures` skills):
  - **Lift:** the ghost goes from `scale(1)` to `scale(1.03) rotate(-1.2deg)` at `quick` and `out`.
  - **Placeholder opening:** the blocks after the placeholder slide down from their old position (a FLIP `translateY`), at `quick` and `out`. Height never animates.
  - **Snap on drop:** the ghost travels to the slot's rect and is then removed, at `base` and `spring`.
  - **Problem block:** its marker fades in (opacity) at `quick`.
  - **Reduced motion:** no translate or scale. Lift and snap become instant, and the marker keeps its fade. The ghost still follows the finger.

- [x] **Step 1: Write the failing e2e tests:** after a pointer drop, every Animation from `document.getAnimations()` has keyframes with only `transform` and `opacity`, and its duration equals a `motion.duration` token. With `reducedMotion: 'reduce'`, after a drop and a wrong Check, every Animation has only `opacity`.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- puzzle-motion`. Expected: FAIL.
- [x] **Step 3:** implement. Then run `find-animation-opportunities` on `src/features/puzzle`, settle each finding (apply it, or note here why not), and use `animation-performance` at 390x844 in Chrome DevTools: no frame over 50ms during a drag.
- [x] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- puzzle`. Expected: PASS.
- [ ] **Step 5 (controller):** commit `feat(puzzle): motion for lift, placeholder, snap, and the problem block`.

### Task 9: Device check (at the MVP, once a Vercel preview exists)

- [ ] **Step 1:** on an iPhone (Safari and the installed app) and an Android phone (Chrome), on the reference lesson's Build step: solve it by drag, by tap, and with VoiceOver or TalkBack. Expect no page scroll while a block moves, a swipe outside the blocks to scroll, and every move to be read out. Record the results here, with any wording the screen readers garble.

## Tracker

- [x] Task 1: Puzzle states mockup (user approval) (approved by the lead as proxy, 2026-12-16)
- [x] Task 2: Hint and answer fields on `lesson.check`
- [x] Task 3: Hint levels, event builders, and plain inline text
- [x] Task 4: `HintFlow`
- [x] Task 5: Puzzle model, keywords, copy, reference puzzle
- [x] Task 6: `BlockPuzzle` with tap, keyboard, announcements (Task 1 approval)
- [x] Task 7: Drag, lab page, Playwright. Phase 1 ends: hand-off to Mock interviews
- [x] Task 8: Motion pass (design-system Task 12)
- [ ] Task 9: Device check (at the MVP)
