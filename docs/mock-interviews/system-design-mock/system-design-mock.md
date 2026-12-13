# System design mock

Part of **Mock interviews**. A step-by-step system design interview you run alone, following the framework the user chose: requirements, non-functional requirements, estimates, core entities, API, optional data flow, high-level design, and deep dives. All text and problems are written originally. Depends on the content format, the puzzle and hint components, and the design board.

## Spec

### Steps and how each is checked without AI (agreed as a proposal earlier)

| Step | Exercise |
| --- | --- |
| 1. Functional requirements | pick the top 3 from about 10 candidate features; see why each in or out |
| 2. Non-functional requirements | choose 3 to 5 from the checklist (consistency or availability, environment, scale, latency, durability, security, fault tolerance, compliance), then attach a number to each ("search under 500ms") |
| 3. Estimates | first answer "does the math change the design here?"; if yes, a short numeric calculation checked within a tolerance |
| 4. Core entities | pick the right nouns from a list that includes distractors |
| 5. API | build each endpoint from verb, path, and body blocks (REST by default), checked with ordering rules |
| 6. Data flow (only for data-processing problems) | put the steps in order |
| 7. High-level design | the design board (see `design-board`) |
| 8. Deep dives | for each bottleneck, choose a fix and read why it works (for example fan-out on read versus on write) |

After the last step: the reference design next to the learner's, a rubric for self-scoring each step from 1 to 3, and a debrief listing the misses.

### Modes

- **Practice:** three-level hints and feedback after every step. Used inside the System Design course.
- **Mock:** a soft timer per step (about 45 minutes in total, following the framework's timings), no hints, no feedback until the debrief. The timer shows overtime but never stops the learner. **(my call)**
- After any step, an optional "Explain it out loud" prompt opens the recorder (see `behavioral-and-readiness`).
- Runs save as they go (`mock.step`) and can be resumed. Finished runs appear in mock history with their self-scores.

### Problems (my call)

URL shortener, social news feed, and the AI document Q&A bot in Milestone 4. A rate limiter, a chat app, and a payment system in Milestone 5.

### Screen (needs a mockup first)

The mock list, the step screen in both modes, the timer, and the debrief.

## Acceptance

- Each problem runs in both modes, end to end, on phone and desktop, offline.
- Leaving mid-run and coming back resumes on the same step with the answers kept.
- Mock mode shows no hints or feedback before the debrief.

## Motion

Moving between framework steps, the timer, and the debrief comparing your design with the reference (`choreograph`). Before the PR, run `find-animation-opportunities` on the feature and settle what it finds. Everything respects reduced motion (see the motion rules in `foundation/design-system`).

## Left to the builder

The answer data shape per exercise type (added to the content schema), and the timer display.

## Plan

1. Exercise types in the content schema, with checkers and tests.
2. Mockups approved: mock list, step, timer, debrief.
3. The step runner with save and resume, and both modes.
4. Debrief, rubric, and history.
5. The URL shortener problem end to end, then the rest.

## Tracker

- [ ] Exercise types and checkers
- [ ] Mockups approved
- [ ] Step runner and modes
- [ ] Debrief and history
- [ ] URL shortener
- [ ] News feed
- [ ] Document Q&A bot
- [ ] Rate limiter
- [ ] Chat app
- [ ] Payment system
- [ ] Motion pass done (`find-animation-opportunities`, reduced motion checked)
