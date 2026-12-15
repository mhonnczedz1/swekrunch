# Path home progress

<!-- progress-header: the root PROGRESS.md copies these four lines; npm run progress:check fails if they differ -->
- **Status:** Phase A merged; Phase B in progress: pure code done (islands 5, swek 2 to 5, popovers 2 and 3), components next
- **Active:** yes
- **Next:** islands Tasks 6 to 8, swek Tasks 6 and 7, and popovers Tasks 4 to 6; open the Phase B PR at its first milestone
- **Waiting on:** the lead's review of the Phase B PR; design-system Task 12 for the motion tasks

Build order for the Path home orchestrator (Wave 2, in parallel with Lessons). Before building, write the detailed plans (Opus 5.5, high effort), from the code on `main`. Everything here is for the MVP (Milestone 1).

## Build order

1. **islands:** island scenes from content and progress, the stacked layout, banners, building states, and culling.
2. **swek:** the actor, idle hops, and the poses the lesson player's feedback modal and finish screen use.
3. **popovers-and-navigation:** building popovers, the Resume bar, the desktop nav and side panel, and the phone tabs. The More tab needs an updated mockup approved first (it also drops the Locked and Up soon states).

## Hand-offs other features wait on

- [x] The island scene function on `main`: the lesson player's finish screen uses it
- [ ] Swek's poses on `main`: the feedback modal uses them
- [ ] The path home on `main`: app-shell Task 9 (welcome card) can land

## Status

| Specific feature | Doc | Status |
| --- | --- | --- |
| Islands | `islands/islands.md` | Tasks 1 to 5 done |
| Swek | `swek/swek.md` | Tasks 1 to 5 done (pure code) |
| Popovers and navigation | `popovers-and-navigation/popovers-and-navigation.md` | Tasks 1 to 3 done |
