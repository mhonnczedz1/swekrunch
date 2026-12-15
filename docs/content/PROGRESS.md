# Content progress

<!-- progress-header: the root PROGRESS.md copies these four lines; npm run progress:check fails if they differ -->
- **Status:** in progress
- **Active:** yes (stage 2)
- **Next:** content-format Task 9 (the voxel swap of `bucketScene`), then Task 11 (authoring guide) and the Milestone 2 units
- **Waiting on:** the lead's review of PR #25

Build order for the Content orchestrator. Starts once app-shell Task 1 (the scaffold) is on `main`. Work top to bottom.

## Build order

1. **content-format Tasks 1 to 8:** schemas, markdown, the puzzle rule checker, YAML with line numbers, the loader and cross-checks, released IDs, the figure registry, and emit. These need only the scaffold.
2. **code-examples:** write its detailed plan (Opus 5.5, high effort), then build the example runner and CI job.
3. **content-format Task 9:** port "Collisions and load factor". Waits for design-system Task 10, voxel-engine Task 6, and the code-examples reference files on `main`. Includes the fact-check.
4. **content-format Tasks 10 and 11:** wire content into the app and `verify`, then the authoring guide. Task 10 is a hand-off that Lessons and Path home wait on.
5. **course-outline:** the user approves the outline, then units are written in milestone order:
   - Milestone 1: Hash Maps (the other two lessons)
   - Milestone 2: the rest of Data Structures
   - Milestone 4: Core Patterns and the three System Design courses
   - Milestone 5: Behavioral and Interview Readiness
   - Milestone 6: AI Engineering

## Hand-offs other features wait on

- [x] content-format Task 3 on `main`: the puzzle checker for Lessons
- [ ] content-format Task 10 on `main`: the content API and real catalog for Lessons and Path home (done on the branch, in the PR)
- [x] The Hash Maps unit complete: needed for the MVP (awaiting the user's read-through; on the branch, in the PR)

## Status

| Specific feature | Doc | Status |
| --- | --- | --- |
| Content format | `content-format/content-format.md` | in progress, 9 of 11 tasks (Task 9 only waits on voxel-engine Task 6 for the `bucketScene` swap; Task 11 next) |
| Code examples | `code-examples/code-examples.md` | done |
| Course outline | `course-outline/course-outline.md` | draft, needs the user's approval |
| Hash Maps unit | `hash-maps/hash-maps.md` | done, awaiting the user's read-through (3 lessons, 61 questions, in the PR) |
