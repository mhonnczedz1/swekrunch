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

1. Port the rule checker from content-format into the puzzle (one shared module).
2. Port the pointer and tap interactions from the mockup.
3. Keyboard support and announcements.
4. The hint control, shared by Check, Build, and mocks.
5. Device testing (iOS and Android) plus Playwright.

## Tracker

- [ ] Rule checker wired in
- [ ] Pointer and tap
- [ ] Keyboard and announcements
- [ ] Hint control
- [ ] Device and Playwright tests
- [ ] Motion pass done (`find-animation-opportunities`, reduced motion checked)
