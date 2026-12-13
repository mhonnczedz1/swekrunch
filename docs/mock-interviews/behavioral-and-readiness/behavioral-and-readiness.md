# Behavioral and readiness

Part of **Mock interviews**. The STAR story builder, timed answer practice, the explain-it-out-loud recorder, and the company research checklist. These cover the plan's behavioral prep (Weeks 2 to 4), "practice explaining your designs out loud" (Week 3), and "research the company" (Week 4).

## Spec

### Story builder (needs a mockup first)

- A story has a title, and Situation, Task, Action, and Result fields. Each field has a short guiding prompt and a length hint. Result nudges for a number ("cut deploy time from 40 to 12 minutes").
- Stories are tagged with themes (conflict, failure, leading without authority, ambiguity, impact, learning fast, why I'm moving to software engineering).
- A coverage grid shows which themes have no story yet.
- Saved as `story.saved` events, so stories sync when signed in.

### Timed practice

- Pick a question from an original question bank, grouped by theme. The app suggests stories with matching tags.
- A timer shows the 2 to 3 minute target band: under, in the band, or over.
- An optional recording of the answer can be played back.

### Explain-it-out-loud recorder

- Available from story practice and after any mock step.
- Records audio with the browser's MediaRecorder after the learner allows the microphone.
- Recordings stay on the device only. They are never synced or uploaded. Each can be played and deleted.
- Limit: 50 recordings or 200 MB, with the oldest removed first after a warning. **(my call)**

### Company research checklist

- One checklist per company: what they build, recent news, the engineering blog, their values, the interview format, and questions to ask them, plus free notes.
- Saved as `research.saved` events, so it syncs when signed in. **(my call)**

## Acceptance

- Stories and checklists survive reloads and sync across two devices.
- Recordings never appear in any network request (a Playwright check on requests during recording and playback).
- Everything except recording works offline. Recording works offline too, once the microphone is allowed.

## Motion

The timer band changing state, and the recording indicator (`animate`). Before the PR, run `find-animation-opportunities` on the feature and settle what it finds. Everything respects reduced motion (see the motion rules in `foundation/design-system`).

## Left to the builder

Audio format per browser, the storage location for recordings (private file storage or IndexedDB), and the question bank size (at least 5 per theme).

## Plan

1. Mockups approved: story list, story editor, practice, recorder, checklist.
2. The story builder and coverage grid.
3. Timed practice with the question bank.
4. The recorder and its storage limit.
5. The company research checklist.
6. Playwright suites, including the no-upload check for recordings.

## Tracker

- [ ] Mockups approved
- [ ] Story builder
- [ ] Timed practice
- [ ] Recorder
- [ ] Research checklist
- [ ] Playwright suites
- [ ] Motion pass done (`find-animation-opportunities`, reduced motion checked)
