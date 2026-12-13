# Streak

Part of **Lessons**. The only gamification in v1: a day counter. No rewards, no notifications, no freezes.

## Spec

- A day counts when any of these happen on it:
  - a lesson is finished
  - a review session is finished
  - a daily quiz or a Test yourself challenge is finished **(my call)**
  - about 10 minutes of active lesson time add up (so a long lesson split across days still counts)
- Days are calendar days in the device's local time zone, using each event's `day` field. **(my call)**
- The streak is the number of counted days in a row, ending today or yesterday. Today not counted yet doesn't break it until the day ends. A missed day resets it to 0.
- Shown in the desktop side panel and the phone header, and in the finish screen when the day newly counts ("Day 5"). There is no other celebration. **(my call)**
- Synced devices share one streak, because it's derived from the merged events.
- Workshop steps (mocks, stories, research inside a lesson) count through their lesson. Free practice from the Mock tab or the story builder doesn't count in v1. **(my call)**

## Acceptance

- Fixture tests: a streak across a time zone change, a lesson split across midnight, 9 versus 10 minutes of active time, and two devices merged.

## Motion

The day number ticks up once on the finish screen when the day newly counts. No celebration beyond that (`animate`). Before the PR, run `find-animation-opportunities` on the feature and settle what it finds. Everything respects reduced motion (see the motion rules in `foundation/design-system`).

## Left to the builder

How the 10-minute rule handles a background tab (`active` is only logged while the screen is visible, and pauses after 2 minutes without input).

## Plan

1. The streak function over events, with fixture tests.
2. Display in the side panel, the phone header, and the finish screen.

## Tracker

- [ ] Streak function and tests
- [ ] Display
- [ ] Motion pass done (`find-animation-opportunities`, reduced motion checked)
