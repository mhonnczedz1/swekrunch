# Path home progress

<!-- progress-header: the root PROGRESS.md copies these four lines; npm run progress:check fails if they differ -->
- **Status:** Phase B in progress: islands 5 to 8 and 10, swek 2 to 9 (Swek stands on the path), popovers 2 to 10 are built and reviewed; PR for swek 8 and 9 next
- **Active:** yes
- **Next:** popovers Tasks 11 and 12 (trimmed to the MVP: logo h1 and Resume bar; Up next, course progress and cheat sheet count), then the motion tasks (islands 9, swek 10 to 12 lab and motion pass)
- **Waiting on:** the lead's merge of the swek 8 and 9 PR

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
| Popovers and navigation | `popovers-and-navigation/popovers-and-navigation.md` | Tasks 1 to 10 done |
