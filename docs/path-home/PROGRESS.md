# Path home progress

<!-- progress-header: the root PROGRESS.md copies these four lines; npm run progress:check fails if they differ -->
- **Status:** Phase B in progress: logic and components built (islands 5 to 8, swek 2 to 7, popovers 2 to 9); PR 30 open; next the route, motion, and the Lessons hand-off
- **Active:** yes
- **Next:** rebase on main when the lead says #29 is in, harvest the path-home gallery baselines from CI; then popovers Tasks 10 to 12, islands Task 10, swek Task 9
- **Waiting on:** the lead's word that #29 is in, and review of PR 30; design-system Task 12 motion tokens for islands Task 9 and swek Task 8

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
| Islands | `islands/islands.md` | Tasks 1 to 7 done, Task 8 awaiting CI baselines |
| Swek | `swek/swek.md` | Tasks 1 to 7 done |
| Popovers and navigation | `popovers-and-navigation/popovers-and-navigation.md` | Tasks 1 to 9 done |
