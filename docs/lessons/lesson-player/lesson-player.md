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

1. The step shell: navigation, progress, gating, and resume from the event log.
2. Hook, Explain, See it, Rule of thumb, and common questions.
3. Check, the feedback modal, and the Again step.
4. Worked example tabs (with code-examples) and Probe with self-rating.
5. The finish screen (with the Path home team's island scene).
6. Playwright suites at both sizes, both themes, and offline.

## Tracker

- [ ] Step shell and resume
- [ ] Reading steps and common questions
- [ ] Check, modal, Again
- [ ] Example tabs and Probe
- [ ] Finish screen
- [ ] Playwright suites
- [ ] Motion pass done (`find-animation-opportunities`, reduced motion checked)
