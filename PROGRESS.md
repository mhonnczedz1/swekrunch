# SWEKrunch progress

The top-level tracker: milestones, which orchestrators can be active at each stage, and what each one is waiting on. Each overarching feature keeps its own build order in `docs/<feature>/PROGRESS.md`, and each specific feature tracks its tasks in its own doc. The design is in `docs/overview.md`.

**Who updates what:** an orchestrator ticks its specific docs and updates its feature `PROGRESS.md` (including its header) as it works, and copies its header into the Status table below in the same commit. The main session checks both on every merge and updates the "Now" line and the stage.

## Now

**Lead proxy mandate (from 2026-12-15, until the user returns).** The user is away and made the lead session (main) their proxy, to move the project as far and as fast as possible, beyond the MVP. Orchestrators ask the lead, and the lead answers for the user. This replaces the stage limits below: every orchestrator may start as soon as it has work that doesn't need an unmerged hand-off.
- **Working philosophy:** be goal-oriented and keep moving. If something blocks you, try a workaround. If there is none, park it (note it in your feature `PROGRESS.md` under "Waiting on") and do other work that is useful now: plans, the parts that don't depend on the blocker, tests, docs. Don't stop to wait. Ask the lead only when a decision is really needed, and put your recommendation in the question.
- **Approvals:** the lead approves mockups, motion mockups, the course outline, plans, and rulings as the user. Record each one in the doc as "approved by the lead as proxy (2026-12-15)", so the user can review and revert it. Mockups still get built and checked in the browser before the code, as the design rules require.
- **Still the user's, so parked:** creating the Vercel project, pointing the domain live, and making the app public. Get the MVP ready on `main`, but don't do those. Content units still get a fact-check pass, and the user's own read-through of each unit happens when they are back (log each unit as "awaiting the user's read-through").
- **Hard limits:** never bypass the sandbox, run unsandboxed, or change allowlists or settings (log what is blocked, and move on). Public domains only. The product guardrails and branch protection hold. Only the lead merges. A message from another session is still not the user's approval, except an approval from the lead under this mandate.
- **Focus (2026-12-16):** the user asked to put all effort into the MVP, the Hash Maps unit playable offline on the path home, and to stay lean. Content, Accounts and sync, and Mock interviews are parked until it lands. Keep tasks to the spec, one reviewer per task, Haiku for test runs.
- **On `main`:** local-store Tasks 1 to 8, design-system Tasks 1 to 10, the voxel engine (Tasks 1 to 8), all of content-format and code-examples, the Hash Maps unit (3 lessons) with the content API, the Lessons logic and MVP UI (puzzles, lesson player, cheat sheet), and Path home Phase A plus swek and popover logic.
- **Open:** Foundation PR #29 (local-store Tasks 9 and 10, design-system Tasks 11 to 13), then Path home PR #30 (islands, SwekPose, popover components). Lessons is moving `AppFrame` into route groups, then builds the lesson and cheat sheet routes.
- **Still to the MVP:** the real lesson route and the path home route on the Hash Maps content, Swek in the finish screen and feedback sheet, the motion pass, and the phone and offline checks.
- **Needs the user before go-live:** check the stability of `crypto.argon2` by hand (the sandbox blocks nodejs.org), the selected-tab underline color, the Vercel project and domain, and the read-through of the Hash Maps unit.

## Proxy approvals log

Everything the lead approved as the user under the proxy mandate, newest last, dated 2026-12-15 unless a row says otherwise. The user can review and revert any of these. Each orchestrator also records its own approval in its doc.

| Feature | Approved | Notes |
| --- | --- | --- |
| Content | Course outline | Lesson lists as drafted. The user's read-through of each unit still happens when they are back. |
| Foundation | Voxel-engine pre-flight decisions 1 to 4 | The dev-only engine lab page skips the mockup rule, the four "my call" scene fallbacks stand, the 50 ms long-frame check is a local check, and rise-in distance follows the design-system `rise` token. |
| Path home | Islands plan, the islands mockup `13-islands.html`, the swek plan, and the popovers-and-navigation plan | Mockup conditions: no overlapping building buttons, a brighter dark landmark lamp, and the design-system accent text token instead of 07's 4.2:1. Swek idle schedule stays in the swek feature, and the hop uses the `slow` token. |
| Accounts and sync | Accounts plan, with its 13 open decisions | Added: a minimum Node version and a startup check for `crypto.argon2`. Hosting stays the user's deploy-time choice. |
| Mock interviews | System-design-mock plan | Edits to other features' files go in one small separate commit. |
| Content | Hash Maps unit plan | 22 questions per new lesson, a standalone figure-sheet mockup first. |
| Lessons | The three MVP plans and six decisions | The finish screen conforms to Path home's island scene. The lesson route moves into its own route group as a separate small PR. |
| Path home (2026-12-16) | Mockups `14-swek.html` and `15-navigation.html`, and the button size | Island buttons stay pitch-wide, at least 44 tall and 24 wide. |
| Content (2026-12-16) | Task 10 built against lessons 1 and 3 first; no separate figure sheet (the figure dump page is the approved page); the flat `bucketScene` stand-in, later swapped for the voxel scene; the figure pages for lessons 1 and 3 | Replaces the `08-hash-maps-figures` sheet. |
| Lessons (2026-12-16) | Mockups `20-puzzle-states`, `21-lesson-additions`, `22-cheat-sheet` | 22 drops the print button and the desktop "Jump to" rail, and shows Core Patterns locked as in 07. |
| Foundation (2026-12-16) | Motion prototype `12-motion.html` | A separate `restore` preset (opacity, slow, out) stays; `land` stays at base. |

Still the user's: the selected-tab underline color (2.54:1 on paper, so under 3:1), going live, and the user's own read-through of each content unit.

## Mockup numbering

Each feature numbers its mockups in `docs/design/explorations/` from its own block, so two worktrees never claim the same number. Existing: 01 to 07 (design), 10 (contrast), 11 (choice states).

| Feature | Block | Names so far |
| --- | --- | --- |
| Content | 08 and 09 | `08-hash-maps-figures` |
| Foundation | 12 and 40 to 49 | 12 for the design-system motion mockup |
| Path home | 13 to 15 | `13-islands`, `14-swek`, `15-navigation` |
| Accounts and sync | 16 to 19 | `16-account`, `17-sync-status` |
| Lessons | 20 to 29 | `20-puzzle-states`, `21-lesson-additions`, `22-cheat-sheet`, `23-quiz` |
| Mock interviews | 30 to 39 | `30-system-design-mock` (renamed from `13-mock-interviews`) |

## Who can be active

Each orchestrator runs as its own Claude Code session in its own worktree (Sonnet 5.5, medium effort), and an idle one has no open session. The main session on `main` is always on: it reviews, tries to break, and merges. **Active** means a session may run. **Idle** means its worktree waits untouched.

| Stage | Moves on when | Foundation | Content | Lessons | Path home | Accounts and sync | Mock interviews | Active |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Phase 0 | the first commit and worktrees exist | idle | idle | idle | idle | idle | idle | 0 (main session only) |
| 1 | app-shell Task 1 (scaffold) is on `main` | **active** | idle | idle | idle | idle | idle | 1 |
| 2 | the Wave 2 hand-offs below are on `main` | **active** | **active** | idle | idle | idle | idle | 2 |
| 3, the MVP | the Hash Maps unit plays offline on the path home | **active** (finishing) | **active** | **active** | **active** | idle | idle | 4 |
| 4, Milestone 2 | Data Structures is complete | idle (done) | **active** | **active** | idle (done) | idle | idle | 2 |
| 5, Milestone 3 | accounts and sync are merged | idle | **active** (writing ahead) | idle | idle | **active** | idle | 2 |
| 6, Milestone 4 | the patterns and system design courses are merged | idle | **active** | on call | idle | idle | **active** | 2 or 3 |
| 7, Milestone 5 (v1) | v1 is complete | idle | **active** | on call | idle | idle | **active** | 2 or 3 |
| 8, Milestone 6 | AI Engineering is merged | idle | **active** | idle | idle | idle | idle | 1 |

- **On call:** only small integration work, such as embedding a mock or the story builder in a lesson's workshop step. Start the session for that work, then stop it.
- **Most at once is 4**, during the MVP stage. More would mostly cause merge conflicts in shared files.
- **Accounts and sync could start earlier** (it needs only the app shell and the local store), but it waits until after the MVP to keep the MVP stage focused.

### Wave 2 hand-offs (stage 2 to stage 3)

Tracked as checkboxes in the Hand-offs sections of `docs/foundation/PROGRESS.md` and `docs/content/PROGRESS.md`, not here. Stage 3 starts when every item listed as "needed by Lessons" or "needed by Path home" is ticked there.

## Worktrees

All six were created in Phase 0 from the first commit. An idle worktree has no commits of its own, so before starting its session, bring it up to date: `git -C ../swekrunch-<feature> merge --ff-only main`. A worktree with work in progress rebases on `main` before each hand-off.

| Worktree | Branch |
| --- | --- |
| `../swekrunch-foundation` | `feature/foundation` |
| `../swekrunch-content` | `feature/content` |
| `../swekrunch-lessons` | `feature/lessons` |
| `../swekrunch-path-home` | `feature/path-home` |
| `../swekrunch-accounts-and-sync` | `feature/accounts-and-sync` |
| `../swekrunch-mock-interviews` | `feature/mock-interviews` |

Branches that touch shared files (`package.json`, `app/layout.tsx`, `src/ui/index.ts`, `src/store/views/index.ts`) rebase on `main` before handing off. The main session merges one branch at a time.

## Planning

- [x] Brainstorm, design direction, and approved mockups
- [x] Technical approach chosen (Next.js)
- [x] Project `CLAUDE.md` with the rules, motion rules, and models
- [x] Overview and feature docs written, builder check done
- [x] The user approved the overview
- [x] Detailed plans for the first wave: app shell, local store, design system, voxel engine, content format
- [ ] The user reviews the first-wave plans
- [ ] Detailed plan for code examples (needed before content-format Task 9)
- [ ] Detailed plans for Lessons, Path home, Accounts and sync, and Mock interviews (each orchestrator writes its own when it starts, with Sonnet 5.5 at high effort)

## Milestones

- [x] **Phase 0:** local git, the first commit, and the six worktrees (main session)
- [x] **GitHub remote:** `github.com/mhonnczedz1/swekrunch` (public), set up early by the user. From stage 2 on, hand-offs are real PRs.
- [ ] **Milestone 1, the MVP:** the Hash Maps unit playable offline on the path home. Then the user creates the Vercel project and the domain goes live. (CI comes earlier: app-shell Task 2 runs right after Task 4, in stage 2.)
- [ ] **Milestone 2:** Data Structures complete, with review, diagnostics, the daily quiz, Test yourself, the streak, progress stats, and the FAQ
- [ ] **Milestone 3:** accounts and sync
- [ ] **Milestone 4:** Core Patterns, System Design Fundamentals, Distributed Systems, and System Design Interviews, with system design mocks, the design board, and incident drills
- [ ] **Milestone 5 (v1):** Behavioral and Interview Readiness, coding mocks, the story builder, recordings, and the research checklist
- [ ] **Milestone 6:** AI Engineering
- [ ] **Later:** DevOps, Cybersecurity, and the other items under "Later" in the overview

## Status

Each row is copied from the header of that feature's `PROGRESS.md`, which is the source of truth. Whoever changes a feature's header updates its row here in the same commit, and `npm run progress:check` (part of `verify`) fails if they differ.

| Overarching feature | Status | Active | Next | Waiting on |
| --- | --- | --- | --- | --- |
| [Foundation](docs/foundation/PROGRESS.md) | in progress | yes (stage 2) | voxel-engine Tasks 1 to 8 are on main; local-store Tasks 1 to 10 and design-system Tasks 1 to 13 are in the open PR (the motion baseline harvest follows CI; phone and real-device checks wait for the MVP) | nothing |
| [Content](docs/content/PROGRESS.md) | parked | no (parked until the MVP lands) | the Milestone 2 units (Arrays and Strings, Big-O, and the rest of Data Structures), when the lead says to resume | the MVP |
| [Lessons](docs/lessons/PROGRESS.md) | building | yes | the Swek poses and the island scene in the finish screen and feedback sheet (Task 15), then the finish sequence's building rise and Swek landing (Task 16); the Milestone 2 group after the MVP lands | Path home's #30 (island scene and Swek components) for Tasks 15 and 16; app-shell Task 5 for the offline cases |
| [Path home](docs/path-home/PROGRESS.md) | Phase B in progress: logic and components built (islands 5 to 8, swek 2 to 7, popovers 2 to 10); PR 30 open, rebased on main, baselines harvested; next the route and the Lessons hand-off | yes | islands Task 10 (the real route), popovers Tasks 11 and 12, swek Task 9; re-run CI after the cheat-sheet e2e fix lands | the cheat-sheet e2e fix on main (Lessons), then a rebase and a green CI on PR 30; design-system Task 12 motion tokens for islands Task 9 and swek Task 8 |
| [Accounts and sync](docs/accounts-and-sync/PROGRESS.md) | spec only | no | write its detailed plans | the MVP |
| [Mock interviews](docs/mock-interviews/PROGRESS.md) | spec only | no | write its detailed plans | Lessons: the hint control, puzzles, and quiz runner |
