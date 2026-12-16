# Foundation progress

<!-- progress-header: the root PROGRESS.md copies these four lines; npm run progress:check fails if they differ -->
- **Status:** in progress
- **Active:** no (idle, session closed)
- **Next:** voxel-engine, local-store, design-system, and app-shell Tasks 1 to 7 are on main; app-shell Tasks 8 to 10 stay parked until the lead calls (they need mockups); the phone and real-device checks run when the MVP preview is ready
- **Waiting on:** the MVP preview (phone and offline device checks) and the lead's call for app-shell Tasks 8 to 10

Build order for the Foundation orchestrator. Each line links to a task in the specific feature's doc. Work top to bottom; items on the same step can run in parallel. Tick an item when its task is merged to the feature branch, and mark hand-offs when they reach `main`.

## Build order

1. **app-shell Task 1:** scaffold and `verify`. Blocks everything, and the Content orchestrator starts once this is on `main`.
2. **app-shell Tasks 3 and 4:** theme with no flash (and `useDocumentTheme`), then routes, the app frame, and the catalog stub.
3. **app-shell Task 2, Steps 1 to 3:** CI on GitHub Actions, as its own PR (moved up by the user in stage 2). Vercel previews (Step 4) stay at the MVP.
4. In parallel:
   - **local-store Tasks 1 to 10**
   - **design-system Tasks 1 to 10.** Task 1 needs the user to approve the contrast mockup first.
   - **voxel-engine Tasks 1 to 8.** Task 8 needs design-system Task 2 (the gallery build).
5. **app-shell Tasks 5, 6, and 7:** offline, update bar, install. The precache must include the local store's worker and `sqlite3.wasm`. Task 5 is done (its real-device Step 5 waits for the MVP).
6. **design-system Task 11:** motion prototypes. Needs the user's approval. Then **Tasks 12 and 13**.
7. **voxel-engine Task 9** and **app-shell Task 10:** motion passes.
8. **app-shell Task 8:** settings. Needs local-store Task 9 and the settings mockup approved.
9. **app-shell Task 9:** welcome card. Needs the content catalog and the path home on `main`, so it lands with or after Path home.

## Hand-offs other features wait on

- [x] app-shell Task 1 on `main`: Content starts
- [x] local-store Tasks 1 to 8 on `main`: needed by Lessons and Path home
- [ ] design-system Tasks 3 to 10 on `main`: needed by Lessons, Path home, and content-format Task 9
- [ ] voxel-engine Task 6 on `main`: needed by content-format Task 9 and Path home
- [ ] voxel-engine Tasks 7 and 8 on `main`: needed by Path home

## Status

| Specific feature | Doc | Tasks done | Status |
| --- | --- | --- | --- |
| App shell | `app-shell/app-shell.md` | Task 0 local steps and GitHub repo, Tasks 1, 3, and 4, and Task 2 CI done (Vercel and DNS at the MVP) | Tasks 1, 3, and 4 merged to `main`; Task 2 (CI) in review |
| Local store | `local-store/local-store.md` | 10 of 10 (Task 6 Step 8 and Task 10 Step 6 at the MVP) | Tasks 1 to 10 done on the branch; verify pending |
| Design system | `design-system/design-system.md` | 12 of 13 (real-device checks at the MVP) | Tasks 1 to 10 in PR; 11 and 12 done on the branch (harvest pending the push); 13 next |
| Voxel engine | `voxel-engine/voxel-engine.md` | 8 of 9 (Task 8 phone check at the MVP) | Tasks 1 to 8 done; Task 9 can start now (design-system Task 12 is done) |
