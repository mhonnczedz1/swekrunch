# Mock interviews progress

<!-- progress-header: the root PROGRESS.md copies these four lines; npm run progress:check fails if they differ -->
- **Status:** Phase 1 in progress (Tasks 1 and 4 done, mockup approved)
- **Active:** yes
- **Next:** Phase 1 Task 2, then Tasks 3 and 5, then verify and the PR
- **Waiting on:** the daily API cost cap (parked, resumes when it resets); Lessons for Phase 4

Build order for the Mock interviews orchestrator (Wave 4, once Lessons has merged the hint control, puzzles, and quiz runner). Before building, write the detailed plans (Opus 5.5, high effort), from the code on `main`. Work top to bottom.

## Build order

**For Milestone 4**
1. **system-design-mock:** the shared step runner, Practice and Mock modes, and the debrief. The other mock types build on it.
2. **design-board:** the mockup, a throwaway prototype tried on a real phone, then the board.
3. **incident-drills:** the `probe-signal` exercise, then the six scenarios.

**For Milestone 5**
4. **coding-mock**
5. **behavioral-and-readiness:** the story builder, timed practice, the recorder, and the research checklist.

## Hand-offs other features wait on

- [ ] The workshop tools (guided mock, story builder, research checklist) on `main`: the lesson player's `workshop` step embeds them

## Status

| Specific feature | Doc | Status |
| --- | --- | --- |
| System design mock | `system-design-mock/system-design-mock.md` | spec only |
| Design board | `design-board/design-board.md` | spec only |
| Incident drills | `incident-drills/incident-drills.md` | spec only |
| Coding mock | `coding-mock/coding-mock.md` | spec only |
| Behavioral and readiness | `behavioral-and-readiness/behavioral-and-readiness.md` | spec only |
