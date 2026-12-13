# Foundation progress

<!-- progress-header: the root PROGRESS.md copies these four lines; npm run progress:check fails if they differ -->
- **Status:** in progress
- **Active:** yes (stage 1)
- **Next:** app-shell Tasks 3 and 4
- **Waiting on:** nothing

Build order for the Foundation orchestrator. Each line links to a task in the specific feature's doc. Work top to bottom; items on the same step can run in parallel. Tick an item when its task is merged to the feature branch, and mark hand-offs when they reach `main`.

## Build order

1. **app-shell Task 1:** scaffold and `verify`. Blocks everything, and the Content orchestrator starts once this is on `main`.
2. **app-shell Tasks 3 and 4:** theme with no flash (and `useDocumentTheme`), then routes, the app frame, and the catalog stub.
3. In parallel:
   - **local-store Tasks 1 to 9**
   - **design-system Tasks 1 to 10.** Task 1 needs the user to approve the contrast mockup first.
   - **voxel-engine Tasks 1 to 8.** Task 8 needs design-system Task 2 (the gallery build).
4. **app-shell Tasks 5, 6, and 7:** offline, update bar, install. The precache must include the local store's worker and `sqlite3.wasm`.
5. **design-system Task 11:** motion prototypes. Needs the user's approval. Then **Tasks 12 and 13**.
6. **voxel-engine Task 9** and **app-shell Task 10:** motion passes.
7. **app-shell Task 8:** settings. Needs local-store Task 8 and the settings mockup approved.
8. **app-shell Task 9:** welcome card. Needs the content catalog and the path home on `main`, so it lands with or after Path home.

## Hand-offs other features wait on

- [ ] app-shell Task 1 on `main`: Content starts
- [ ] local-store Tasks 1 to 7 on `main`: needed by Lessons and Path home
- [ ] design-system Tasks 3 to 10 on `main`: needed by Lessons, Path home, and content-format Task 9
- [ ] voxel-engine Task 6 on `main`: needed by content-format Task 9 and Path home
- [ ] voxel-engine Tasks 7 and 8 on `main`: needed by Path home

## Status

| Specific feature | Doc | Tasks done | Status |
| --- | --- | --- | --- |
| App shell | `app-shell/app-shell.md` | Task 0 local steps and Task 1 done (GitHub, Vercel, DNS at the MVP) | Task 1 handed off for review; Tasks 3 and 4 next |
| Local store | `local-store/local-store.md` | 0 of 9 | planned |
| Design system | `design-system/design-system.md` | 0 of 13 | planned |
| Voxel engine | `voxel-engine/voxel-engine.md` | 0 of 9 | planned |
