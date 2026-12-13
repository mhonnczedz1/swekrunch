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

1. Mockups approved: the quiz runner screen, results, and the daily quiz card.
2. The quiz runner, with resume and results.
3. Daily quiz selection rules, with fixture tests.
4. The card on the path home and in the side panel.
5. Playwright suites.

## Tracker

- [ ] Mockups approved
- [ ] Quiz runner
- [ ] Selection rules
- [ ] Card on the path home
- [ ] Playwright suites
- [ ] Motion pass done (`find-animation-opportunities`, reduced motion checked)
