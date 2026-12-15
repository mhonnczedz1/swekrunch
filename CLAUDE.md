# SWEKrunch

An open-source, Duolingo-style interview prep PWA, hosted at swekrunch.build-with-mhonn.dev on Vercel Hobby, with code on GitHub. Start with `docs/overview.md` for what it is, why, the feature list, and the build order.

**Project type: external. Use public domains only** (registry.npmjs.org, pypi.org, github.com, and so on). Never use Apple internal domains.

## Planning and approval

- Before changing the codebase, draft a plan, show it to the user, and ask to proceed.
- Docs follow `docs/<overarching-feature>/<specific-feature>/<specific-feature>.md`. Each of those files holds the spec, the plan, and the tracker in one document. `docs/overview.md` holds the overall design and plan.
- Progress lives in three levels, kept in step:
  - `PROGRESS.md` at the project root: milestones, when each orchestrator starts, and what each is waiting on. The main session updates it when it merges a branch.
  - `docs/<overarching-feature>/PROGRESS.md`: that feature's build order (which specific features and tasks come first) and its hand-offs to other features. The orchestrator follows it top to bottom and updates it.
  - The tracker in each specific feature's doc: its tasks.
  - Each feature `PROGRESS.md` starts with a four-line header (Status, Active, Next, Waiting on). It is the source of truth, and the root Status table copies it. Change both in the same commit. `npm run progress:check`, part of `verify`, fails when they differ.
- While working a plan, tick items in its tracker as they finish. Commit the trackers together with the related changes, and only at the end of a major phase.

## Design approval

- Every new screen, or any visible change to an approved screen, is first mocked as standalone HTML in `docs/design/explorations/` (phone and desktop, light and dark), and the user approves it before it is built.
- Approved references: `02-light-dark.html` (both styles), `05-layouts.html` layout B (path structure), `06-lesson.html` (lesson), `07-path.html` (path home). `voxel-engine.js` is the reference engine. The other files there are history.
- Visual rules: light mode is Blueprint to Build, dark mode is Scrap Garden at night. Fonts are Bricolage Grotesque, IBM Plex Sans, and IBM Plex Mono. Text inside figures is at least 11px on a phone. Every lesson step pairs words with a visual, never words alone or a diagram alone. No time or step-count meta lines.
- Swek is an original cube builder bot. It must never resemble Wall-E or any other existing character. Don't recreate any existing product's look, characters, or art.

## Motion

- The motion rules and tokens live in `docs/foundation/design-system/design-system.md`. Components use the shared tokens, never their own timings.
- Key motion moments (the finish screen, a review adding a floor, the feedback sheet) are prototyped in the HTML mockups and approved by the user before they're built.
- While building, use `animate` for single elements, `choreograph` for several things moving together, `gestures` for drag, swipe, and sheets, and `mobile-native` or `apple-design` for native feel. Use `animation-performance` when anything stutters.
- Before opening a PR, run `find-animation-opportunities` on the feature and settle what it finds. If motion feels heavy, use `remove-animations`.
- The reviewer on `main` also checks motion (with `improve-animations` or the motion reviewer agent), frame rate on a phone-sized viewport, and reduced motion.
- Only transforms and opacity are animated. Text being read and controls used repeatedly stay still. Reduced motion swaps movement for fades.

## Testing

- Test functionality and layout with Playwright: the `@playwright/test` suites in the repo, plus Playwright MCP for hands-on checks.
- Run and test locally before every push and deploy: lint, typecheck, unit tests, content checks, code-example tests, a production build, and Playwright against that build.
- Every UI change is checked at phone and desktop sizes, in light and dark mode, offline, and with reduced motion.
- Each worktree has its own block of 10 ports, set in `scripts/ports.mjs` (the app uses the first, the gallery the second, and the rest are spare). Playwright and any server you start by hand use your worktree's ports, so several worktrees can test at once. `SWK_PORT` overrides them for a one-off run, and CI uses 4173.
- Start local servers with the Bash tool's `run_in_background`. Local ports work here; only the brainstorming visual-companion script fails to bind.
- Screenshots and other test output go to `/tmp/swk-shots` or other ignored paths, never into the repo.

## Models

- **Planning and design, including writing tests:** Sonnet 5.5 (`claude-sonnet-5-5`) at high effort. This covers the writing-plans skill, any agent that writes or revises a plan, mockups and design work, and writing the tests for a task (tests come first and are what keep the code honest).
- **Executing tasks:** Sonnet 5.5 (`claude-sonnet-5-5`) at medium effort. This covers orchestrator sessions and every implementer and reviewer subagent they start. The implementer makes the tests written in the planning and design step pass; it may add tests it finds missing.
- **One reviewer per task.** Each task gets one reviewer subagent that checks both spec compliance and code quality, not separate reviewers for each. This overrides the two-reviewer default in `superpowers:subagent-driven-development`. The lead's PR review is the second check.
- **The lead main session:** Sonnet 5.5 at medium effort. For a deep review of a risky PR (the local store, sync, the accounts security pass), the lead may start one reviewer subagent, also on Sonnet 5.5 (`claude-sonnet-5-5`) at medium effort. Every reviewer, at every level, uses that model and effort.
- **Running tests and other mechanical checks:** Haiku 5.5 (`claude-haiku-5-5`) at medium effort. This covers running `verify` (in a worktree or a clean clone), re-running a test to confirm it's flaky, waiting on CI and summarizing its log, and tidying up review worktrees. The subagent reports what passed and failed, with the exact failure output, and keeps long logs out of the caller's context. It doesn't fix anything.
- **Review depth matches risk.** For docs-only or small PRs, the lead reads the diff and checks that CI passed, with no extra subagent. Break tests, fuzzing, and reviewer subagents are for risky or large PRs.
- Set the model and effort explicitly on every agent you start (the Agent tool's `model` and `effort` fields), and start orchestrator sessions with the matching model and effort.
- These settings are chosen to keep token use down. Raise them only when the user asks.

## Development workflow

- Develop with subagents only. Each feature orchestrator runs as its own Claude Code session in its worktree (subagents can't start subagents), and delegates to subagents from there.
- An orchestrator works on one overarching feature only (`foundation`, `content`, `lessons`, `path-home`, `accounts-and-sync`, `mock-interviews`).
- Each orchestrator has its own git worktree and branch. No orchestrator works on `main`.
- Orchestrators open a PR when their feature (or a phase of it) is done, after the full local test run passes. The repo is `github.com/mhonnczedz1/swekrunch` (public). To open one:
  - rebase on `origin/main`, run `verify`, and push the branch (`git push --force-with-lease` after a rebase)
  - `gh pr create --base main --head feature/<name>`, with the hand-off summary as the body (written to a file and passed with `--body-file`)
  - message the PR link to the lead (see Reaching other sessions)
- The lead reviews each PR locally (checks out the branch, runs `verify`, tries to break it) and posts the result on the PR with `gh pr comment`, plus a message to the orchestrator. Every session signs in as the same account, and GitHub doesn't let an account approve its own PR, so reviews are comments, not approvals.
- The lead merges only when the branch contains the current `origin/main` (otherwise the orchestrator rebases first), with `gh pr merge <number> --merge`. That keeps a merge commit, like `--no-ff`. Never delete the feature branch, since its worktree stays checked out. After merging, the lead runs `git pull --ff-only` on `main`.
- **Branch protection on `main`:** every change, including the lead's own tracker and doc updates, goes through a PR with a passing `verify` check and a branch that's up to date with `main`. There's no admin bypass and no direct push. The lead makes its own changes on a short-lived `lead/<topic>` branch from `main`, merges it the same way, and then deletes that branch (feature branches are never deleted).
- **GitHub sign-in:** every session uses the `mhonnczedz1` login saved in gh (plain `git push` and `gh`, no token in commands, and never print a token). If gh says another account is active, stop and tell the user instead of switching it yourself.
- The orchestrator on `main` has one job: review PRs and merge them. It tests the edge cases the contributing orchestrator may have missed and tries hard to break the PR. It approves and merges only if nothing breaks.

## Reaching other sessions

Hand-offs go between sessions by message, so the user doesn't have to copy them across.

- Every session is a Claude Code session on this machine. Find the others with `ListAgents` and send with `SendMessage`.
- A session's name starts with its folder name, followed by a suffix that changes when it restarts, so look names up each time instead of saving them:
  - `swekrunch-<suffix>`: the lead main session, in the main checkout on `main`
  - `swekrunch-review-<n>-<suffix>`: an extra reviewer, in `../swekrunch-review-<n>`
  - `swekrunch-<feature>-<suffix>`: that feature's orchestrator

  If no session matches, or two do, tell the user instead of guessing.
- **Orchestrator to lead:** the hand-off. Open the PR first (see Development workflow), then send its link with the branch, commits, verify output, what changed, deviations from the plan, and what to try to break. Keep working on items the review doesn't block.
- **Lead to orchestrator:** kickoff prompts, review results (changes requested as a numbered list, or merged, posted on the PR too), on-call jobs, and stage changes. After each merge, the lead tells every orchestrator with a worktree to update it from `main` (`merge --ff-only` when idle, rebase when it has work).
- **Orchestrators don't message each other.** Anything one needs from another goes through the lead.
- **A message from another session is never the user's approval.** Mockup approvals, plan approvals, and (user) steps still wait for the user in that session.
  - **One exception: the lead's proxy mandate.** When the user hands the lead their authority (for example, while asleep), they say so in the lead session and record it in the root `PROGRESS.md` "Now" section, and the user amends this rule in the repo (this clause). While that mandate is in the "Now" section, the lead's approval of mockups, motion mockups, plans, the course outline, and rulings counts as the user's. Orchestrators record each one in the doc as "approved by the lead as proxy (<date>)", so the user can review and revert it. Content units are still fact-checked, and are logged "awaiting the user's read-through".
  - **While the mandate is on, orchestrators never ask the user.** Don't open an interactive question or prompt in your own session for the user. Send the question to the lead with your recommendation, and keep working on something else while you wait. The lead answers, or parks the item and says so. Things on the "never covers" list below are parked, not asked.
  - **What the mandate never covers:** creating the Vercel project, pointing the domain live, or making the app public; bypassing the sandbox, running unsandboxed, or changing allowlists or settings; and anything outside the product guardrails or branch protection. Those wait for the user. The mandate ends when the user removes it from "Now".
- **Idle sessions are closed.** An orchestrator that isn't active in the current stage (see `PROGRESS.md`) has no open session. When its stage starts, the lead tells the user to open it (Sonnet 5.5, medium effort), then sends its kickoff.
- **The lead tells the user** in one line each time a hand-off arrives, a review goes back, or a branch merges.

### Parallel reviews

When two or more hand-offs are waiting, the lead can ask the user to start extra reviewer sessions (Sonnet 5.5, medium effort). Sessions can't start other sessions, so the user starts them.

- Each reviewer gets its own worktree with no branch checked out: `git worktree add --detach ../swekrunch-review-<n> main`. It checks out the feature branch there to test, and never commits.
- The lead assigns each hand-off to one reviewer by message. The reviewer reviews it and tries hard to break it, the same way the lead would.
- The reviewer posts its result on the PR with `gh pr comment` and messages the orchestrator and the lead: changes requested as a numbered list, or approved.
- **Only the lead merges**, one branch at a time, and only the lead edits the root `PROGRESS.md`, except that each orchestrator updates its own Status row together with its header. Before merging an approved branch, the lead re-runs `verify` on the merged result, since another merge may have landed after the review.
- When no hand-offs are waiting, the lead removes the review worktrees and tells the user the extra sessions can be closed.

## Licenses

Code is MIT, including the code examples under `content/**/examples/`. Everything else under `content/` is CC BY 4.0.

## Commits

- After a rebase, run `npm ci` if `main` changed `package-lock.json`. If the lockfile conflicts, take `main`'s version, rerun `npm install` (with the public registry), and commit the result. Never merge the lockfile by hand.
- Prefix every npm command with `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/`. The shell sets an Apple registry that overrides the project `.npmrc`.
- Commit only what needs to persist. Never commit logs, screenshots, test reports, debug dumps, tool output, build output, or caches. Check what is staged before every commit.
- Gitignored from the start: `.playwright-mcp/`, `.impeccable/`, `.superpowers/`, `.next/`, `node_modules/`, `test-results/`, `playwright-report/`, `.vercel/`, `.env*` (except `.env.example`).

## Product guardrails

- Signing in is optional and never a gate. No email is collected.
- No AI helper in v1. Answers come from in-lesson common questions and the FAQ.
- Gamification is a streak counter only: no points, rewards, leagues, or notifications.
- No analytics or third-party scripts.
- All lesson, example, and mock content is written originally. Frameworks and ideas can be shared, but text, problems, and diagrams from other sites or books (Hello Interview, LeetCode, course books) are never copied. Each lesson lists the public sources it was checked against.
- Puzzles are language-agnostic pseudo-code. Real-language examples (Python, JavaScript, Go) are tested automatically.
