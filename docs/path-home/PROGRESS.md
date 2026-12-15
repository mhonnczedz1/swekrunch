# Path home progress

<!-- progress-header: the root PROGRESS.md copies these four lines; npm run progress:check fails if they differ -->
- **Status:** plans approved by the lead as proxy; mockups 13 to 15 built and browser-checked (14 and 15 await the lead's approval); islands Phase A (Tasks 2 to 4) built
- **Active:** yes
- **Next:** open the Phase A PR and hand off to the lead; then swek Task 2 and the popovers tests that don't need the engine
- **Waiting on:** the lead's approval of mockups 14 and 15; the engine for Phase B

Build order for the Path home orchestrator (Wave 2, in parallel with Lessons). Before building, write the detailed plans (Opus 5.5, high effort), from the code on `main`. Everything here is for the MVP (Milestone 1).

## Build order

1. **islands:** island scenes from content and progress, the stacked layout, banners, building states, and culling.
2. **swek:** the actor, idle hops, and the poses the lesson player's feedback modal and finish screen use.
3. **popovers-and-navigation:** building popovers, the Resume bar, the desktop nav and side panel, and the phone tabs. The More tab needs an updated mockup approved first (it also drops the Locked and Up soon states).

## Hand-offs other features wait on

- [ ] The island scene function on `main`: the lesson player's finish screen uses it
- [ ] Swek's poses on `main`: the feedback modal uses them
- [ ] The path home on `main`: app-shell Task 9 (welcome card) can land

## Status

| Specific feature | Doc | Status |
| --- | --- | --- |
| Islands | `islands/islands.md` | spec only |
| Swek | `swek/swek.md` | spec only |
| Popovers and navigation | `popovers-and-navigation/popovers-and-navigation.md` | spec only |
