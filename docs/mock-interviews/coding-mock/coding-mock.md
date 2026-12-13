# Coding mock

Part of **Mock interviews**. A coding interview you run alone, with a framework matching the system design mock. Problems are original and mapped to the Core Patterns. Depends on the puzzle and hint components and the step runner from `system-design-mock`.

## Spec

### Steps

| Step | Exercise |
| --- | --- |
| 1. Clarify | pick the questions worth asking from a list, then see the interviewer's answers |
| 2. Examples | predict the output for given inputs, including edge cases |
| 3. Approach | name the brute force, then pick the pattern that improves it |
| 4. Complexity | pick time and space complexity for the chosen approach |
| 5. Code | a larger block puzzle (no hints in Mock mode) |
| 6. Test | pick the inputs that would break a buggy version, and trace one through the code |

After the last step: a debrief with a rubric for self-scoring each step, the model solution in all four tabs (pseudo, Python, JavaScript, Go, tested like the lesson examples), and an optional link to a similar public LeetCode problem to try in a real language. **(my call)**

### Modes

Practice and Mock work as in the system design mock. Mock mode runs about 45 minutes with a soft timer.

### Problems (my call)

Ten in v1, at least one per Core Patterns unit, mixing easy and medium.

### Screen

Reuses the step runner and debrief from the system design mock. Mockups are only needed for screens that differ (the Examples and Test steps).

## Acceptance

- Each problem runs in both modes, on phone and desktop, offline, by keyboard.
- Model solutions pass their tests in CI in all three languages.

## Motion

Shares the step runner's motion. Only the Examples and Test steps need their own (`animate`). Before the PR, run `find-animation-opportunities` on the feature and settle what it finds. Everything respects reduced motion (see the motion rules in `foundation/design-system`).

## Left to the builder

The answer data shape for the Examples and Test steps.

## Plan

1. Exercise types for Clarify, Examples, Approach, Complexity, and Test.
2. Mockups of the steps that differ, approved.
3. Two problems end to end, then the remaining eight with the content team.

## Tracker

- [ ] Exercise types
- [ ] Mockups approved
- [ ] First two problems
- [ ] Remaining problems
- [ ] Motion pass done (`find-animation-opportunities`, reduced motion checked)
