# Lessons progress

<!-- progress-header: the root PROGRESS.md copies these four lines; npm run progress:check fails if they differ -->
- **Status:** building
- **Active:** yes
- **Next:** the Swek poses and the island scene in the finish screen and feedback sheet (Task 15), then the finish sequence's building rise and Swek landing (Task 16); the Milestone 2 group after the MVP lands
- **Waiting on:** Path home's #30 (island scene and Swek components) for Tasks 15 and 16; app-shell Task 5 for the offline cases

Build order for the Lessons orchestrator (Wave 2). Before building, write the detailed plans for the features in each group (Opus 5.5, high effort), from the code on `main`. Work top to bottom.

## Build order

**For the MVP (Milestone 1)**
1. **puzzles-and-hints:** the hint control logic and the puzzle. Lesson steps and quizzes all reuse the hint flow.
2. **lesson-player:** every step kind, the feedback modal, the Again step, and the finish screen (with Path home's island scene).
3. **cheat-sheet-and-faq:** the cheat sheet part only.

**For Milestone 2**
4. **daily-quiz:** build the shared quiz runner and question view first (multiple choice, true or false, matching). The lesson Check step, review, the diagnostic, and Test yourself all use it.
5. **review-and-mastery:** scheduling, review sessions, and the diagnostic.
6. **streak**
7. **progress-stats** (needs the streak, and the quiz and review events)
8. **test-yourself** (needs the quiz runner)
9. **cheat-sheet-and-faq:** the FAQ part.

## Hand-offs other features wait on

- [ ] The hint control and puzzles on `main`: Mock interviews can start
- [ ] The quiz runner on `main`: needed by mock steps that ask questions

## Status

| Specific feature | Doc | Status |
| --- | --- | --- |
| Puzzles and hints | `puzzles-and-hints/puzzles-and-hints.md` | spec only |
| Lesson player | `lesson-player/lesson-player.md` | spec only |
| Cheat sheet and FAQ | `cheat-sheet-and-faq/cheat-sheet-and-faq.md` | spec only |
| Daily quiz | `daily-quiz/daily-quiz.md` | spec only |
| Review and mastery | `review-and-mastery/review-and-mastery.md` | spec only |
| Streak | `streak/streak.md` | spec only |
| Progress stats | `progress-stats/progress-stats.md` | spec only |
| Test yourself | `test-yourself/test-yourself.md` | spec only |
