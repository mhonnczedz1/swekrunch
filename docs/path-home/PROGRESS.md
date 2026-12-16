# Path home progress

<!-- progress-header: the root PROGRESS.md copies these four lines; npm run progress:check fails if they differ -->
- **Status:** MVP scope built: islands 1 to 8 and 10, swek 1 to 9, popovers 1 to 12 (trimmed); the motion tasks (islands 9, swek 10 to 12) and popovers 13 to 15 are post-MVP
- **Active:** yes
- **Next:** get the phone header, Resume bar and right panel PR merged, then park
- **Waiting on:** the PR for popovers Tasks 11 and 12 to merge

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
| Islands | `islands/islands.md` | Tasks 1 to 8 and 10 done |
| Swek | `swek/swek.md` | Tasks 1 to 9 done |
| Popovers and navigation | `popovers-and-navigation/popovers-and-navigation.md` | Tasks 1 to 12 done (11 and 12 trimmed) |
