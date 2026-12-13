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

1. A mockup of the page, approved by the user.
2. The stat functions over events, including retry success, with fixture tests (on the local-store view extension point).
3. The retry-success line in the feedback modal (with the lesson player).
4. The page, the calendar, and the filters.
5. Links from the streak in the side panel and the phone header, and Progress in the nav.
6. Playwright suites.

## Tracker

- [ ] Mockup approved
- [ ] Stat functions and tests
- [ ] Retry-success line in the feedback modal
- [ ] Page, calendar, filters
- [ ] Nav links
- [ ] Playwright suites
- [ ] Motion pass done (`find-animation-opportunities`, reduced motion checked)
