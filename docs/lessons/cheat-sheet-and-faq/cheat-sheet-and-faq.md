# Cheat sheet and FAQ

Part of **Lessons**. The saved rules of thumb, and the FAQ page that takes the place of an AI helper in v1.

## Spec

### Cheat sheet (needs a mockup first)

- Every rule of thumb the learner reaches is saved automatically (`heuristic.saved`).
- Rules are grouped by course and unit, each with a link back to its lesson.
- Search covers the rule text.
- The desktop side panel shows the latest saved rule. The nav shows the count.
- Rules in "how to spot it" form (from Core Patterns) are marked, because they're the ones worth rereading before a coding interview.
- Print view: a clean one-column layout for printing or saving as PDF. **(my call)**

### FAQ (needs a mockup first)

- Two sources:
  - **App questions** from `content/faq.yaml`: how progress is saved, what syncing does, what the streak counts, how review works, what happens on a missed day, and privacy.
  - **Lesson questions:** every lesson's common questions, grouped by course and unit, each linking to its lesson.
- Search covers questions and answers across both.
- A lesson question shows on the FAQ page as soon as the content ships, whether or not the learner has reached that lesson. **(my call)**

### Search

Client-side search over a small index built at build time and cached for offline use (for example MiniSearch). **(my call)**

## Acceptance

- Both pages work offline, and search answers within 100ms.
- Finishing a lesson's Rule of thumb step adds the rule to the cheat sheet, and the count updates.

## Motion

Kept minimal: search results update instantly, and expanding an answer opens smoothly (`animate`). Before the PR, run `find-animation-opportunities` on the feature and settle what it finds. Everything respects reduced motion (see the motion rules in `foundation/design-system`).

## Left to the builder

Search library, ranking, and highlighting.

## Plan

1. Mockups of both pages, approved by the user.
2. Search index at build time.
3. The cheat sheet page and the print view.
4. The FAQ page and `content/faq.yaml` with the app questions.
5. Playwright suites.

## Tracker

- [ ] Mockups approved
- [ ] Search index
- [ ] Cheat sheet
- [ ] FAQ and app questions
- [ ] Playwright suites
- [ ] Motion pass done (`find-animation-opportunities`, reduced motion checked)
