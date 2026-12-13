# SWEKrunch overview

The overall design, feature list, and build order. Each feature has its own spec, plan, and tracker under `docs/<overarching-feature>/<specific-feature>/`. Design references live in `docs/design/explorations/`.

Throughout this document, **(my call)** marks a choice made by the planner rather than the user. Those can be changed.

## What it is and why

SWEKrunch is a learning platform for software engineering interview prep, built Duolingo-style: short steady sessions, repetition, and a visible sense of progress. It works offline as an installable web app (PWA).

The first learner is the user: an SRE who learned on the job, moving into software engineering with a focus on AI implementation and integration. Content assumes no CS degree. It explains through analogies and rules of thumb, then goes deep enough to hold up in a real interview. Other people may use it later, and the code is open source.

Success means the user can work through the whole path, retain it through spaced review, and walk into coding, system design, and behavioral interviews with practiced answers.

## Goals

- Deep but bite-size lessons built around an analogy, a visual, a puzzle, a worked example, an interviewer question, and a rule of thumb.
- Language-agnostic practice through pseudo-code blocks you arrange.
- Pacing by progress, not by calendar. The 4-week plan is a suggested order, not a schedule.
- Spaced review so learned material sticks.
- Mock interviews you can run alone, with frameworks the app can check without AI.
- Works fully offline and without an account. An optional account adds backup and sync across devices.

## Non-goals for v1

- An AI helper or AI grading.
- Running the pseudo-code blocks (arrange-only for now, built so a runner can be added).
- Email, password reset by email, or social login.
- Notifications, points, badges, hearts, or leagues.
- Native mobile apps.
- Multi-user features (sharing, leaderboards, comments).

## Anti-goals

These would count as failures even if everything technically works.

- A sign-up wall, or anything that makes signing in feel required.
- Shallow flashcard content that wouldn't survive an interviewer's follow-up question.
- Gamification that rewards streaks over learning, or nags.
- Copying someone else's course text, problems, diagrams, or characters.
- Losing progress: a sync that overwrites, or a missed day that wipes the city.

## Constraints

- **Hosting:** Vercel Hobby (non-commercial, personal). The subdomain is swekrunch.build-with-mhonn.dev, and the code is public on github.com.
- **Storage:** SQLite on the device. Synced data lives in Turso (hosted SQLite, free tier, connected through the Vercel marketplace).
- **Domains:** public registries and services only.
- **Content:** all writing is original and checked against public sources.
- **Accessibility:** everything works by keyboard, respects reduced motion, and meets WCAG AA contrast. Figure text is at least 11px on a phone.

## Learning structure

- **Course:** a standalone, complete body of material, such as Data Structures. A course has units, and a unit has lessons.
- **Learning path:** an ordered list of courses. v1 ships one path, "Interview ready," which follows the user's 4-week plan as a suggested order.
- **Nothing is locked (the user's decision).** Any course, unit, lesson, mock, or tool can be opened at any time, and the learner can leave any of them at any point. The app simply records what was done. The path order is a suggestion: "Up next" and the Resume bar point at the next unbuilt lesson in path order, or the lesson last in progress.
- **One question pool per lesson (the user's idea).** Every lesson has a large pool of quiz questions: multiple choice, true or false, and matching, whichever fits the idea best. The right answer never stands out by being the longest. The lesson's own checks are part of it. The same pool feeds four things:
  - **Review:** missed questions first, then fresh ones from the same lesson.
  - **Diagnostic:** an optional "Already know this?" quiz per unit or course. Passing a unit builds its lessons at level 1 without doing them, so review still confirms them. It's a shortcut, not a gate. This replaces "test out."
  - **Daily quiz:** 5 to 10 questions that change every day.
  - **Test yourself:** a 20 to 30 question challenge drawn at random from a much larger pool, so a retest isn't a repeat.
- **Content changes never cost progress.** Adding lessons or units later leaves built lessons built.
- **Everything on the path is a lesson.** The System Design "Designs" unit and the Behavioral and Interview Readiness units are lessons whose main exercise is a `workshop` step: a guided mock, the story builder, or the research checklist, built into the lesson. They become buildings, earn floors, and count for the streak like any lesson. Mock runs started from the Mock tab are free practice outside the path.

### The v1 path

| Course | Matches | Units |
| --- | --- | --- |
| 1. Data Structures | Week 1 | Arrays and Strings, Big-O, Hash Maps, Linked Lists, Stacks, and Queues **(added, my call)**, Trees, Heaps, Graphs |
| 2. Core Patterns | Week 2 | the 15 core algorithm patterns, grouped into units |
| 3. System Design Fundamentals | Week 3 | requests, API design, storage, caching and CDNs, load balancing and rate limiting, search, observability |
| 4. Distributed Systems | Week 3 | replication, partitioning and consistent hashing, consistency and MVCC, LSM trees, messaging and streams, consensus, resilience and failure modes |
| 5. System Design Interviews | Week 3 | the interview framework; designs from a URL shortener to a payment system, plus the AI document Q&A bot; production incident drills |
| 6. Behavioral | Weeks 2 to 4 | STAR method, story building, common question themes, timing |
| 7. Interview Readiness | Week 4 | coding mocks, system design mocks, refining stories, researching a company |

**Beyond the path (the user's decision):** AI Engineering (how LLMs work, prompting, RAG, agents and multi-agent design, evals) comes right after v1, as Milestone 6. DevOps (Linux, Git, CI, Docker, Kubernetes, cloud) and Cybersecurity (web vulnerabilities such as SQL injection and XSS, threat scenarios) come later. They are standalone courses outside the interview path.

The detailed syllabus and the authoring process are in `content/course-outline/`.

Daily practice problems (the plan's "1 LeetCode problem per day") are original problems inside each unit, solved as block puzzles. Each one can link to a similar public problem on LeetCode for practice in a real language **(my call)**. A JavaScript fundamentals course comes later.

## Feature list

### v1

| Area | Feature | Doc |
| --- | --- | --- |
| Path home | Unit islands stacked upward, course banners, buildings and floors, Swek | `path-home/islands`, `path-home/swek` |
| Path home | Popovers on every building, the Resume bar, desktop nav and side panel, phone tabs | `path-home/popovers-and-navigation` |
| Lessons | The lesson player: Hook, Explain, See it, Check, Build, Worked example, Probe, Rule of thumb, and common questions; saved as you go; a missed check comes back once; finish screen | `lessons/lesson-player` |
| Lessons | Block puzzles: drag, tap, and keyboard; ordering rules; distractors; three-level hints | `lessons/puzzles-and-hints` |
| Lessons | Spaced review, three mastery levels, review sessions, diagnostics | `lessons/review-and-mastery` |
| Lessons | Daily quiz: 5 to 10 questions that change each day | `lessons/daily-quiz` |
| Lessons | Test yourself: a 20 to 30 question random challenge per unit, course, or everything | `lessons/test-yourself` |
| Lessons | Cheat sheet of saved rules of thumb, and the FAQ page, both searchable | `lessons/cheat-sheet-and-faq` |
| Lessons | Streak counter | `lessons/streak` |
| Lessons | Progress stats: streak calendar, time spent, accuracy, retry success after a miss, lessons built, reviews and mocks done | `lessons/progress-stats` |
| Mock interviews | System design mocks: framework steps, Practice and Mock modes, debrief | `mock-interviews/system-design-mock` |
| Mock interviews | The design board for the high-level design step | `mock-interviews/design-board` |
| Mock interviews | Coding mocks with a matching framework | `mock-interviews/coding-mock` |
| Mock interviews | Incident drills: production debugging and scaling scenarios | `mock-interviews/incident-drills` |
| Mock interviews | STAR story builder, timed practice, explain-it-out-loud recordings, company research checklist | `mock-interviews/behavioral-and-readiness` |
| Accounts and sync | Optional username and password, recovery code, sign out, delete account, rate limits | `accounts-and-sync/accounts` |
| Accounts and sync | Merge-never-overwrite sync across devices | `accounts-and-sync/sync` |
| Foundation | Next.js app, offline support, install, settings (theme, example language, export and import, reset) | `foundation/app-shell` |
| Foundation | On-device SQLite and the progress event log | `foundation/local-store` |
| Foundation | Design tokens, themes, fonts, shared components, figure primitives | `foundation/design-system` |
| Foundation | The voxel engine as a typed module | `foundation/voxel-engine` |
| Content | Lesson file format, schema checks, figure library | `content/content-format` |
| Content | Python, JavaScript, and Go examples, tested in CI | `content/code-examples` |
| Content | Syllabus, authoring, and fact-checking process | `content/course-outline` |

### Later

- A block runner (blocks become a tiny language that runs against test cases), then a step-by-step visualizer.
- An AI helper.
- DevOps and Cybersecurity courses, and a second learning path that groups the standalone courses.
- A JavaScript fundamentals course, and more learning paths.
- A contributor guide for outside lesson authors.

## Technical approach

### Options considered

- **A. Static app plus a small API.** Vite and React built as a static PWA, with a few Vercel Functions for accounts and sync. It is the simplest offline story, but routing and the API layer are hand-wired.
- **B. Next.js for everything (chosen by the user).** One framework for pages and API, and the most Vercel-native option. The cost is that Next.js renders on the server by default, which an offline-first app works against, so the app has to be set up carefully to run offline.
- **C. A hosted sync service** (Turso's offline sync or PowerSync) on top of A. It means less sync code, but these products are new, they apply their own conflict rules, auth still has to be built, and the data gets tied to a vendor.

### Architecture (option B)

- **Framework:** Next.js (App Router) with TypeScript and React, deployed on Vercel Hobby.
- **Pages work offline:** every content route (courses, units, lessons, mocks) is generated at build time from the content files. Pages render on the client from local data, never from a server request. A service worker (Serwist) caches the app shell, every generated page, the fonts, and the content data, so the whole app works offline after the first visit **(my call)**.
- **Server:** only the accounts and sync endpoints run on the server, as Next.js route handlers on the Node runtime. They are the only network calls the app makes.
- **On-device data:** SQLite compiled to WebAssembly (the official `@sqlite.org/sqlite-wasm`), in a Web Worker, stored in the browser's private file storage through the `opfs-sahpool` backend. That backend doesn't need cross-origin isolation headers **(my call)**. See `foundation/local-store`.
- **Progress model:** every action is saved as an event, such as "finished step 4 of lesson X" or "rated review item Y Good." Mastery, the streak, due dates, the cheat sheet, and resume points are all calculated from events. Syncing two devices merges their event lists, so nothing gets overwritten.
- **Synced data:** Turso holds accounts, sessions, rate-limit counters, and each account's events.
- **Content:** it lives in the repo as files, checked against a schema in CI and compiled into the app at build time. Adding a lesson is a pull request.
- **Tests:** Vitest for logic, Playwright for the app (phone and desktop, both themes, offline, reduced motion), and pytest, `node --test`, and `go test` for the code examples. GitHub Actions runs everything on each PR, and Vercel builds a preview for each PR.

### Repo layout (my call; the builder may adjust)

```
app/                    Next.js routes
  (learn)/              path, courses, lessons, review, cheat sheet, FAQ, mocks, settings, account
  api/account/*         sign up, sign in, sign out, recover, change password, delete
  api/sync/             push and pull events
src/
  engine/               voxel engine (TypeScript)
  store/                SQLite worker, event log, derived state
  content/              content loader and types
  ui/                   design system components and figure primitives
  features/             lesson player, puzzles, review, path, mocks
content/
  courses/<course>/<unit>/<lesson>/lesson.yaml
  courses/<course>/<unit>/<lesson>/examples/{python,javascript,go}/
  mocks/<mock>.yaml
  faq.yaml
tests/                  Playwright suites
docs/
```

## Shared contracts

These are the interfaces several features depend on. They are owned by Foundation and Content and are settled first.

- **Content schema:** courses, units, lessons, steps, checks, the question pool, puzzles, probes, rules of thumb, common questions, and mocks (`content/content-format`).
- **Event log:** event types and payloads, IDs, and the functions that derive mastery, due dates, the streak, and resume points (`foundation/local-store`).
- **Theme tokens and components:** colors, type, the modal and bottom sheet, popovers, and figure primitives (`foundation/design-system`).
- **Engine API:** `render`, `placeActor`, item and theme types (`foundation/voxel-engine`).
- **Sync API:** request and response shapes (`accounts-and-sync/sync`).

## Build order and milestones

Features are built by six orchestrators, one per overarching feature (see Development workflow). They aren't independent, so they start in waves; `PROGRESS.md` at the project root says when each one starts and what it waits on. The order below respects their dependencies.

1. **Phase 0, local setup:** start git locally, and commit `CLAUDE.md`, `docs/`, `.gitignore`, the licenses, and the approved mockups. The GitHub repo, Vercel project, and domain wait until the MVP (the user's decision). Until then, branches are reviewed and merged locally by the main session.
2. **Foundation first.** It covers the app shell, offline support, the local store and event log, the design system, the voxel engine, and CI. Content starts at the same time on the schema and the Hash Maps unit.
3. **Milestone 1, the MVP, one unit playable offline:** the Hash Maps unit, end to end, on the path home, with the lesson player, puzzles, the finish screen, and the cheat sheet. Lessons and Path home work in parallel. At the MVP, the user creates the GitHub repo and the Vercel project, the domain goes live, and CI starts running on PRs.
4. **Milestone 2, Data Structures complete:** review sessions, mastery floors, diagnostics, the daily quiz, Test yourself, the streak, progress stats, the FAQ page, and all seven Data Structures units.
5. **Milestone 3, accounts and sync.**
6. **Milestone 4, patterns and systems:** Core Patterns, System Design Fundamentals, Distributed Systems, and System Design Interviews, plus system design mocks, the design board, and incident drills.
7. **Milestone 5, interview ready (v1):** the Behavioral and Interview Readiness courses, coding mocks, the story builder, recordings, and the research checklist.
8. **Milestone 6, AI Engineering:** the AI Engineering course. DevOps and Cybersecurity follow in later milestones.

Content writing runs throughout. Each unit is a reviewable PR.

Before Milestone 1, the HTML mockups get small motion prototypes for the user to approve: the finish screen, a review adding a floor, and the feedback sheet. These set the motion tokens.

Every screen that isn't mocked yet (review session, diagnostic, daily quiz, Test yourself, progress stats, cheat sheet, FAQ, courses list, settings, account, mocks, design board, story builder) starts with an HTML mockup the user approves.

## Development workflow

The rules are in `CLAUDE.md`. In short, an orchestrator per overarching feature works in its own worktree and branch and opens PRs. The orchestrator on `main` only reviews, tries to break each PR, and merges when nothing breaks.

**How orchestrators run (the user's decision):** Claude Code subagents can't start subagents of their own, so each feature orchestrator runs as its own Claude Code session, started by the user in that feature's worktree. It delegates the work to subagents and opens PRs. The session on `main` is the reviewer: it reviews, tries to break, and merges. Each orchestrator gets a short kickoff brief pointing at its feature docs and `CLAUDE.md`.

## Licenses (the user's decision)

The app code is MIT. Lesson content (text, figures, problems, and mocks under `content/`) is CC BY 4.0. Phase 0 adds `LICENSE` (MIT) at the root and `content/LICENSE` (CC BY 4.0), and the README says which applies where.

## Data, privacy, and security

- Without an account, nothing leaves the device.
- With an account, the server stores the username, a password hash, a recovery-code hash, session hashes, and the progress events. Behavioral stories sync, because they are progress the user would want back. Voice recordings never leave the device **(my call)**.
- Passwords and recovery codes are hashed with argon2id, and login attempts are rate limited. Sessions use `HttpOnly`, `Secure`, `SameSite=Lax` cookies, and every request that changes data has its origin checked. Details are in `accounts-and-sync/accounts`.
- No analytics and no third-party scripts. Fonts are self-hosted through `next/font`.
- **Storage risk:** Safari may clear a website's storage after about 7 days without a visit, unless the app is installed to the home screen. The app asks for persistent storage, nudges installing on iOS, and offers export and import of progress plus the optional sync **(my call)**.

## Design references

| File | What it shows | Status |
| --- | --- | --- |
| `02-light-dark.html` | Blueprint to Build (light) and Scrap Garden (dark) | approved |
| `03-progression.html`, `04-city.html` | buildings, floors, fading, Swek hopping | reference |
| `05-layouts.html` | layouts A, B, C; B chosen | B approved |
| `06-lesson.html`, `06-preview.html` | the full lesson flow, phone and desktop | approved |
| `07-path.html`, `07-preview.html` | the path home with popovers, nav, and side panel | approved |
| `voxel-engine.js` | the reference voxel engine | reference |
| `01-directions.html` | the first three directions | history |

## Tracker

Progress is tracked in `PROGRESS.md` at the project root (milestones, when each orchestrator starts, and what each is waiting on), in `docs/<feature>/PROGRESS.md` (each overarching feature's build order), and in each specific feature's doc (its tasks).
