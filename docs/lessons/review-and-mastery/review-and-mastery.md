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

1. The scheduling rules as pure functions over events, with simulated-day tests.
2. A mockup of the review session and diagnostic, approved by the user.
3. The review session screen.
4. The diagnostic screen (shares the quiz runner with `daily-quiz` and `test-yourself`).
5. Playwright suites, including faded buildings returning after a review.

## Tracker

- [ ] Scheduling rules and tests
- [ ] Mockups approved
- [ ] Review session
- [ ] Diagnostic
- [ ] Playwright suites
- [ ] Motion pass done (`find-animation-opportunities`, reduced motion checked)
