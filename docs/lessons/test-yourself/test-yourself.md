# Test yourself

Part of **Lessons**. An optional challenge for checking what you know: 20 to 30 random questions from a large pool, so a retest isn't a repeat. It uses the quiz runner from `daily-quiz`. Route: `/test-yourself`. Needs a mockup first.

## Spec

### Starting a challenge

- **Pick a scope:** a unit, a course, or everything. The picker shows how many lessons in that scope you've built, for example "8 of 26 built."
- **Pick a length:** 20, 25, or 30 questions (25 by default). **(my call)**
- **Option:** "Only lessons I've started" (off by default, so it really is a challenge). **(my call)**

### How questions are drawn (my call)

- At random from the question pools of every lesson in scope.
- Spread across lessons and concepts, mixing difficulties: about 30% easy, 40% medium, 30% hard where the pool allows.
- **No repeat:** questions from your last attempt at the same scope are left out when the pool holds at least twice the test length. Otherwise, the least recently seen questions are used first.
- The content build warns when a scope's pool is smaller than twice the largest length (60). A pool that small allows a shorter challenge only.

### Taking it

- No hints, and no right-or-wrong until the end.
- No timer by default. A timer can be turned on before starting (about 1 minute per question), and it's soft: overtime shows, but nothing stops. **(my call)**
- You can leave at any time and resume the same attempt.

### Results

- The score, broken down by unit and by concept.
- Every question with your answer, the right one, and why.
- Past attempts at the same scope (score and date), shown as a small trend.
- Missed questions join their lesson's next review.
- Finishing counts for the streak.

## Acceptance

- Fixture tests: an attempt draws the right length and spread, and a second attempt on a large enough pool shares no questions with the first.
- A pool that's too small gives a clear build warning, and the app offers only the lengths the pool can fill.
- Leave and resume, offline, both themes, phone and desktop, keyboard.

## Motion

Moving between questions, and the results breakdown appearing in order (`choreograph`). Before the PR, run `find-animation-opportunities` on the feature and settle what it finds. Everything respects reduced motion (see the motion rules in `foundation/design-system`).

## Left to the builder

The draw algorithm within these rules, and the trend chart.

## Plan

1. Mockups approved: the scope picker, the question screen in test mode, and results.
2. Draw rules with fixture tests.
3. The scope picker and options.
4. Test mode in the quiz runner, results, and history.
5. The pool size warning in the content build (with the Content team).
6. Playwright suites.

## Tracker

- [ ] Mockups approved
- [ ] Draw rules and tests
- [ ] Scope picker
- [ ] Test mode, results, history
- [ ] Pool size warning
- [ ] Playwright suites
- [ ] Motion pass done (`find-animation-opportunities`, reduced motion checked)
