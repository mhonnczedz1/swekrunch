# Incident drills

Part of **Mock interviews**. Production debugging and scaling scenarios, run like an on-call incident, for the "realistic production debugging and scaling challenges" in System Design Interviews (the user's request). They play to the user's SRE background and are original scenarios. They use the step runner, modes, hints, and debrief from `system-design-mock`. Needs a mockup first.

## Spec

### A drill

A drill opens with an alert and a short situation ("Checkout p99 latency is 4 s, up from 300 ms, since 14:05"). Then it runs these steps:

| Step | Exercise |
| --- | --- |
| 1. Triage | pick the impact and urgency, and what to say in the first status update |
| 2. Look | choose which signal to check next (a dashboard, logs, traces, a recent deploy, a config change). Each choice reveals what it shows, as a small chart or log excerpt. Wasted checks cost time in Mock mode |
| 3. Hypothesis | pick the most likely cause from what you've seen |
| 4. Mitigate | choose the fastest safe action (roll back, scale out, shed load, fail over), and see what happens |
| 5. Fix | choose the lasting fix, and how to verify it |
| 6. Prevent | pick the follow-ups (an alert, a test, a design change) |

The debrief shows the reference path, the time you took, and the checks that didn't help. The learner self-scores each step.

### Scenarios (my call)

v1 has six: a slow query after a data growth spike, a cache stampede after a cache flush, a hot partition, a memory leak in a new release, a cascading failure from retries without backoff, and a bad config deploy. Each links back to the lessons it draws on (for example Resilience in Distributed Systems).

### Data

- `mocks/<id>.yaml` with `kind: incident`.
- The Look step's choices each carry a revealed signal: a small chart drawn from data points in the YAML, or a log excerpt. The `content-format` schema adds a `probe-signal` exercise type for this step.
- Runs log through `mock.step` and `mock.done`, like other mocks, and appear in mock history and the stats.

## Acceptance

- Each scenario runs in Practice and Mock modes on phone and desktop, offline, by keyboard.
- Signal charts are readable at phone width (text at least 11px) and have text alternatives.
- In Mock mode, the timer and the wasted-check count show in the debrief.

## Motion

Revealed signals appear in place without moving the rest of the screen, and the timer ticks without animation (`animate`). Before the PR, run `find-animation-opportunities` on the feature and settle what it finds. Everything respects reduced motion (see the motion rules in `foundation/design-system`).

## Left to the builder

The chart drawing (simple SVG on the design-system figure primitives), and the answer data shape for the Look step.

## Plan

1. A mockup of a drill (alert, Look step with a revealed signal, debrief), approved by the user.
2. The `probe-signal` exercise type in the content schema, with its checker and tests.
3. The drill flow on the shared step runner.
4. The first scenario end to end, then the other five with the Content team.
5. Playwright suites.

## Tracker

- [ ] Mockup approved
- [ ] `probe-signal` exercise type
- [ ] Drill flow
- [ ] First scenario
- [ ] Remaining five scenarios
- [ ] Playwright suites
- [ ] Motion pass done (`find-animation-opportunities`, reduced motion checked)
