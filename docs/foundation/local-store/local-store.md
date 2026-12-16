# Local store

Part of **Foundation**. The on-device database and the progress event log. Lessons, path home, review, streak, mocks, and sync all read and write through it.

## Spec

### Storage

- `@sqlite.org/sqlite-wasm` runs in a dedicated Web Worker and uses the `opfs-sahpool` backend. That backend persists in the browser's private file storage and needs no cross-origin isolation headers. **(my call)**
- The main thread talks to the worker through a small typed API (`append`, `query` for derived views, `subscribe` to changes, `exportAll`, `importMerge`, `reset`).
- If that storage backend isn't available, the app falls back to an in-memory database saved to IndexedDB after each write, and the settings page shows a warning. **(my call)**
- Schema changes go through numbered migrations that run on startup.

### Event log

All progress is an append-only list of events. Nothing is updated in place.

```
event {
  id        UUID v7 (sortable by creation time)
  device    random device ID, created on first run
  seq       per-device counter, increasing by 1 with each event (clock-independent order within a device)
  type      see below
  payload   JSON
  at        device time (ms since epoch)
  day       device-local calendar date, "YYYY-MM-DD" (used by the streak)
  synced    0 or 1 (local only)
}
```

Event types for v1 (the builder may add more, and each new type goes into this doc):

| Type | Payload |
| --- | --- |
| `lesson.step` | lesson, step ID, step kind |
| `lesson.check` | lesson, check ID, correct, attempt number, whether it was the Again variant, and optionally hints used (0 to 2), revealed, and the chosen answer |
| `lesson.puzzle` | lesson, puzzle ID, one event per Check press: correct, attempt number, hints used so far (0 to 2), revealed. A reveal is its own event: correct false, hints used 2, revealed true, attempt = Check presses so far + 1 |
| `lesson.probe` | lesson, probe ID, self-rating (`missed`, `partly`, `nailed`) |
| `active` | where (`lesson`, `review`, `quiz`, `mock`, `stories`), the item ID, seconds. Sent in chunks of up to 60 while that screen is visible, and paused after 2 minutes without input **(my call)** |
| `lesson.done` | lesson |
| `review.item` | lesson, item ID (the same ID as in the lesson), result (`again`, `good`), hints used, revealed |
| `review.session` | item count |
| `quiz.start` | quiz ID, mode (`daily`, `test`, `diagnostic`), scope (unit, course, or all), the drawn question IDs in order |
| `quiz.answer` | quiz ID, question ID, lesson, response (an option ID, true or false, or the matched pairs), correct |
| `quiz.done` | quiz ID, score, and for a diagnostic, passed |
| `heuristic.saved` | lesson, rule ID |
| `pref.example_lang` | language |
| `mock.step` | mock ID, run ID, step, answer data |
| `mock.done` | mock ID, run ID, mode, self-scores |
| `story.saved` | story ID, fields (full replacement for that story) |
| `story.deleted` | story ID |
| `research.saved` | company ID, fields (full replacement) |
| `research.deleted` | company ID |
| `reset` | `cutoff`: for every device known at that moment, the highest `seq` seen from it |

### Derived state

Pure functions turn the event list into views. They are deterministic and order events by `(at, id)`:

- per lesson: status (`not-started`, `in-progress`, `built`), resume step, mastery level (1 to 3), next due date, whether it's faded (due)
- per unit and course: built counts, and the suggested next lesson
- the progress stats (see `lessons/progress-stats`)
- the streak (see `lessons/streak`)
- the cheat sheet list, review queue, mock history, and stories

Derived views are computed in the worker and cached, then recalculated after each append. Their tests run on fixed event fixtures.

### Merge rule

Merging another device's events (sync or import) is a union by event ID. Because every view is derived, the merge never overwrites anything. A `story.saved` or `research.saved` event is a full replacement, so the latest one by `(at, id)` wins for that item. A `reset` hides every event at or below its cutoff for each listed device. It never relies on clocks, so a wrong device clock can't hide new progress or wipe future progress. Events from a device the reset didn't know about stay visible: that device hadn't synced, so its work counts as new. **(my call)**

Clocks still matter in two places, and that is accepted: due dates are calculated from `at`, and the streak uses each device's `day`. A device with a wrong clock can shift its own due dates and streak days.

### Reset (my call)

- **Not signed in:** reset clears this device.
- **Signed in:** reset applies to the account. The `reset` event syncs, so every device applies it. There is no "this device only" reset while signed in. To clear one device, sign out and choose to clear its data.
- The server may delete events covered by a reset to save space. Re-pushed copies of them stay hidden by the cutoff.

### Decisions made while planning

- **Lesson IDs:** the `lesson` field in every payload is the lesson's `id` from `lesson.yaml`. This needs lesson IDs to be unique across all content, as question IDs already are. **(my call)**
- **Path order** is the order `listLessonParams()` returns from `src/content/catalog.ts`. The content build must keep that order. **(my call)**
- **Payload field names** are fixed in Task 1. The table above stays the contract for what each field means.
- **One tab owns the database.** The worker holding the Web Lock `swk-store` opens SQLite. Workers in other tabs forward calls to it over the `BroadcastChannel` `swk-store`. A hidden tab hands the lock over when a visible tab asks for it, so a frozen background tab never blocks the visible one, and a lone tab that goes hidden keeps its database open. **(my call)**
- **Every write carries an ID made by the caller** (the event ID, the reset event ID, or a clear token), so a call repeated after a handover changes nothing. **(my call)**
- **`seq` never goes back.** The highest `seq` this device has used is kept in the `meta` table, because a reset deletes rows. **(my call)**
- **Reset when signed in:** append the `reset` event, then delete the rows it covers locally (every `reset` event is kept). **Reset when not signed in:** `clearDevice()` deletes everything and makes a new device ID, so an export from before can be imported back. The accounts feature calls `setSignedIn()` on sign-in (with the account's user ID) and sign-out, and `clearDevice()` for "sign out and clear". Signing in to a different account than the last one marks every local event unsynced, so this device's progress is added to the new account. **(my call)**
- **Unknown event types** (from a newer app version on another device) are stored, exported, and synced, but views skip them. Payload checks allow extra keys for the same reason. **(my call)**
- **Import is all or nothing:** one bad event rejects the whole file. **Sync merge** skips bad events and counts them, so one bad row can't stall sync. **(my call)**
- **Payloads over 16 KB** are rejected at `append`, matching the sync limit. **(my call)**
- **Views** get the visible events (reset-covered events, `reset` events, and unknown types removed), sorted by `(at, id)`. Each view recomputes on its first query after a change or after the local day changes, and lives in memory only. **(my call)**
- **This feature's views** are `summary`, `prefs`, and `lessons` (status, last step, built counts, suggested next). Mastery level, next due date, and fading come from the review-and-mastery view on the extension point. A diagnostic builds lessons only through a unit-scope `quiz.done` with `passed: true`, so a course diagnostic logs one quiz per unit. **(my call)**
- **Builder choices settled:** plain SQL, plain `postMessage` with a typed request map, no extra libraries. The client is exposed as `window.__swkStore` for Playwright and for support from devtools. **(my call)**

## Acceptance

- Progress survives reloads, browser restarts, and app updates on Chrome, Safari, and the installed PWA.
- 10,000 events derive every view in under 50ms on a mid-range phone **(my call, the builder confirms the target)**. Only the manual phone check in Task 10 measures this. The automated checks in Task 10 run at desktop speed with tighter limits.
- Merging the same events twice changes nothing, and merge order doesn't matter (property tests).

## Left to the builder

Table and index layout, the query layer (plain SQL or a light query builder), and the worker messaging library.

## Implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Revised after the pre-flight scan (stage 2), and approved by the user:** the 9 findings are fixed, old Task 5 is split into Tasks 5 and 6, the perf tripwires (10 ms in Node, 25 ms in the browser), the handover rule, the WebKit retry caveat, and counting `(device, seq)` collisions as rejected are accepted, and signing in to a different account pushes the device's existing progress to it.

**Goal:** an on-device SQLite event log in a Web Worker that every feature appends to and reads derived views from. It survives reloads and restarts, works with several tabs open, falls back safely when storage is limited, and merges, exports, imports, and resets without overwriting anything.

**Architecture:** `@sqlite.org/sqlite-wasm` on `opfs-sahpool` in a dedicated worker per tab. One worker owns the database through Web Locks, and the others forward to it. The logic lives in pure modules (event schemas, ordering and reset visibility, views, the export format) and in worker modules that take their dependencies as arguments (the core, backends, tab ownership, method handlers, and the view cache). All of them are tested in Node against in-memory SQLite and fakes. The worker entry and the client are thin. Views are registered in one list and computed in the owning worker.

**Tech stack:** the app-shell stack (Next.js 16.5.1 with Turbopack, React 19.3.1, TypeScript 6.0.3, Vitest 5.1.2 with happy-dom as the default environment, Playwright 1.66.0), plus `@sqlite.org/sqlite-wasm` 3.55.0-build1, `uuid` 14.0.3 (v7 IDs), and `zod` 4.6.7. TypeScript stays on 6.0.3 because `eslint-config-next` and `typescript-eslint` need `<6.1.0` (recorded in app-shell's Global constraints).

**Spec:** this document, plus `docs/overview.md`, `CLAUDE.md`, and the consumers in `lessons/lesson-player`, `lessons/review-and-mastery`, `lessons/streak`, `lessons/progress-stats`, `lessons/daily-quiz`, `accounts-and-sync/accounts`, and `accounts-and-sync/sync`.

### Global constraints

- Everything in app-shell's Global constraints applies: public registry only, Node 26, exact pins with `package-lock.json`, no network calls except `/api/*`, and the phone, desktop, light, dark test matrix.
- Prefix every `npm` and `npx` command with `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/`, because the shell sets a registry that overrides `.npmrc`. Every command in this plan already has it.
- Add exactly `"@sqlite.org/sqlite-wasm": "3.55.0-build1"`, `"uuid": "14.0.3"`, and `"zod": "4.6.7"` with `npm install --save-exact`. No other new dependencies (no Comlink, fast-check, or fake-indexeddb).
- The event fields and types table in the spec is the contract. A new type or field goes into that table in the same commit.
- `src/store` runs only in the browser. During prerender every call rejects with `StoreError` code `unavailable`, and hooks return the starting status.
- A view's `compute` is pure: no `Date.now()`, `Math.random()`, or I/O. Time comes from `ctx.now` and `ctx.today`.
- Store logic tests run in Vitest's `node` environment (`// @vitest-environment node` as the first line) against in-memory SQLite from the same package. That environment loads the package's Node build (`dist/node.mjs`), which opens in-memory databases but has no `sqlite3.installOpfsSAHPoolVfs`, and Node has no `indexedDB`. So the OPFS and IndexedDB paths are tested with fakes in Node and for real in Playwright. If the package won't initialize under Node, stop and report. Don't add packages.
- Type-level checks use Vitest's `expectTypeOf` on types (`expectTypeOf<T>()`) inside a `test()`, with `import type`, so no store code runs. `npm run typecheck` covers test files. A `// @ts-expect-error` needs a description after it (`ban-ts-comment` from `eslint-config-next/typescript`), but none of the tests below need one.
- If the bundler can't resolve `sqlite3.wasm` from the worker, copy it to `public/sqlite/` in a `postinstall` script, keep that copy gitignored (it already is, and it's reproducible), and pass `locateFile`. Note the switch here.
- **Offline belongs to app-shell Task 5.** The worker chunk and `sqlite3.wasm` must be in the Serwist precache, and the check that the store opens offline is a case in app-shell Task 5's `offline.spec.ts`. No service worker exists until then, so nothing in this plan waits for `PRECACHE_DONE` or goes offline.
- Limits are constants in `events.ts` (Task 1): `PAYLOAD_MAX_BYTES = 16384`, `IMPORT_MAX_BYTES = 26214400` (25 MB), `IMPORT_MAX_EVENTS = 50000`, and `LIST_UNSYNCED_DEFAULT = 500`.
- **Playwright projects** are `desktop`, `desktop-dark`, `phone`, `phone-dark`, `phone-webkit`, and `phone-webkit-dark`. A store e2e case runs in all 6 unless it's marked. A case marked **Chromium** runs in `desktop` and `phone` only: begin its body with `test.skip(!['desktop', 'phone'].includes(testInfo.project.name), 'Chromium light projects only')`. Playwright's WebKit isn't Safari, so OPFS and multi-tab results there say little about Safari (Safari is checked by hand), and the dark projects add nothing to the store. A case marked with one project name uses the same pattern with that name.
- Run the store suite by file path, `npx playwright test tests/e2e/store.spec.ts`, because a bare `store` filter also matches `store-perf.spec.ts`.
- In `page.evaluate`, a thrown error loses its class and fields at the boundary, and a Blob can't be passed in. Catch inside the page and return `{ name, code, reason }`, and pass file contents as text and build the Blob inside the page.
- A context from `browser.newContext()` or `chromium.launchPersistentContext()` navigates with full URLs (`http://127.0.0.1:4173/...`, the config's `baseURL`), since a persistent context doesn't get the project's `use` options.
- `testing/fixtures.ts`, `transfer.ts`, and the modules they import use relative imports, because Playwright loads them in Task 10.
- **Commits:** implementers leave their work uncommitted. The controller commits each task's code together with its tracker tick on `feature/foundation`, with the message in the task's last step and the app-shell format (`feat(store): ...`), after `git status` shows nothing from `test-results/`, `playwright-report/`, `.next/`, or `/tmp` staged.

### Review focus

1. **Two tabs open at once, both writing to the same OPFS database:** expected that one worker owns the database, the other tab's writes land through it with the next `seq`, both tabs see every change, and closing the owner, or hiding it while another tab is visible, hands over without lost or doubled events. A lone hidden tab keeps its database open (Task 5 and Task 6 tests).
2. **Storage quota exceeded during a write:** expected that the write rejects with code `quota`, nothing partial is stored, earlier events are intact, `seq` doesn't advance, and the next write works once there's room (Task 3 for SQLite, Task 4 for the IndexedDB snapshot).
3. **A migration failing halfway:** expected that the whole migration rolls back, `user_version` stays at the last good number, no data is lost, the status shows `migration`, and the next start tries again (Task 3 test).
4. **Safari private mode, or a browser without OPFS, IndexedDB, or Web Locks:** expected that the store still opens (IndexedDB snapshot, then memory), `usingFallback` is true, `persistent` is false for memory, and nothing throws uncaught (Task 4 and Task 6 tests).
5. **Importing a malformed file** (not JSON, some other JSON, a newer format, one bad event among good ones, or an oversized file): expected a rejection with a plain reason and nothing added (Task 9 tests).
6. **OPFS files still held by a closing tab when the next owner opens them:** expected that the open is retried, and if the files stay held, the status is `error` with `unavailable` rather than an empty fallback, and the OPFS files are never deleted (Task 4 tests).

### File structure

```
src/store/
  index.ts                 public client API; re-exports types and hooks
  events.ts                event types, payload schemas, wire envelope, NewEvent, StoredEvent, limits
  day.ts                   localDay()
  errors.ts                StoreError, ImportError, error codes
  log.ts                   compareEvents, effectiveCutoff, visibleEvents, unionById (pure)
  transfer.ts              export file format, parseExport, exportFileName (pure)
  rpc.ts                   call map, page and worker messages, StoreStatus, StoreChange
  client.ts                createClient: spawns the worker, typed calls, status, subscribe
  hooks.ts                 useStoreStatus, useView
  store-boot.tsx           starts the store on mount, sets window.__swkStore
  views/define.ts          LessonRef, CatalogIndex, defineView, ViewDef, ViewContext
  views/index.ts           VIEWS, ViewName, ViewResult (the extension point)
  views/basics.ts          summary and prefs views
  views/lessons.ts         lessons view
  worker/store.worker.ts   worker entry: wires the modules below to postMessage
  worker/migrations.ts     Sqlite3Db, MIGRATIONS, runMigrations
  worker/core.ts           StoreCore: tables, append, merge, reset, clear, meta
  worker/backend.ts        openBackend: opfs-sahpool, IndexedDB snapshot, memory
  worker/tabs.ts           Web Locks ownership, forwarding, handover
  worker/handlers.ts       createHandlers: one function per call-map method
  worker/view-cache.ts     createViewCache: lazy cached views and timings
  testing/fixtures.ts      ev(), randomEventSets(), FIXTURE_CATALOG, runView(), makeLoad(), makeCatalog()
src/store/**/*.test.ts     Vitest, next to the code
tests/e2e/store.spec.ts, tests/e2e/store-perf.spec.ts
```

### Task 1: Event schema, IDs, and days

**Files:** create `src/store/events.ts`, `src/store/day.ts`, `src/store/errors.ts`, `src/store/events.test.ts`, `src/store/day.test.ts`. Modify `package.json` and `package-lock.json`.

**Interfaces:**
- Produces:

```ts
// events.ts
export const EVENT_TYPES = ['lesson.step', 'lesson.check', 'lesson.puzzle', 'lesson.probe', 'active',
  'lesson.done', 'review.item', 'review.session', 'quiz.start', 'quiz.answer', 'quiz.done',
  'heuristic.saved', 'pref.example_lang', 'mock.step', 'mock.done', 'story.saved', 'story.deleted',
  'research.saved', 'research.deleted', 'reset'] as const;
export type EventType = (typeof EVENT_TYPES)[number];
export type AppendableType = Exclude<EventType, 'reset'>;          // only the store writes `reset`
export type PayloadOf<T extends EventType> = z.infer<(typeof PAYLOADS)[T]>;
export type NewEvent<T extends AppendableType = AppendableType> = { type: T; payload: PayloadOf<T> };
export interface WireEvent { id: string; device: string; seq: number; type: string; payload: unknown; at: number; day: string }
export type StoredEvent<T extends EventType = EventType> = T extends EventType
  ? Omit<WireEvent, 'type' | 'payload'> & { type: T; payload: PayloadOf<T> } : never;
export type ViewEvent = StoredEvent<AppendableType>;
export function checkPayload<T extends AppendableType>(type: T, payload: unknown): PayloadOf<T>;
export function parseWire(raw: unknown): { ok: true; event: WireEvent; known: boolean } | { ok: false; error: string };
export function newEventId(at: number): string;                     // uuid v7 with msecs = at
export const PAYLOAD_MAX_BYTES = 16384;
export const IMPORT_MAX_BYTES = 26214400;                           // 25 MB
export const IMPORT_MAX_EVENTS = 50000;
export const LIST_UNSYNCED_DEFAULT = 500;
// day.ts
export function localDay(at: number, timeZone?: string): string;    // "YYYY-MM-DD", device zone by default
// errors.ts
export type StoreErrorCode = 'unavailable' | 'migration' | 'newer-schema' | 'quota' | 'invalid-event'
  | 'payload-too-large' | 'view-failed' | 'import-invalid';
export class StoreError extends Error { readonly code: StoreErrorCode }
export class ImportError extends StoreError {                       // code 'import-invalid'
  readonly reason: 'not-json' | 'wrong-format' | 'newer-version' | 'invalid-events' | 'too-large';
  readonly invalidCount: number;
}
```

- Payload fields (zod loose objects, so extra keys survive; every ID is a string of 1 to 200 characters):

| Type | Fields |
| --- | --- |
| `lesson.step` | `lesson`, `stepId`, `stepKind` |
| `lesson.check` | `lesson`, `checkId`, `correct` (boolean), `attempt` (integer, 1 or more), `again` (boolean), and optional `hintsUsed` (0, 1, or 2), `revealed` (boolean), `response` (string, boolean, or record of strings, as in `quiz.answer`) |
| `lesson.puzzle` | `lesson`, `puzzleId`, `correct`, `attempt`, `hintsUsed` (0, 1, or 2), `revealed` (boolean) |
| `lesson.probe` | `lesson`, `probeId`, `rating` (`'missed' \| 'partly' \| 'nailed'`) |
| `active` | `where` (`'lesson' \| 'review' \| 'quiz' \| 'mock' \| 'stories'`), `itemId`, `seconds` (integer, 1 to 60) |
| `lesson.done` | `lesson` |
| `review.item` | `lesson`, `itemId`, `result` (`'again' \| 'good'`), `hintsUsed` (0 to 2), `revealed` |
| `review.session` | `itemCount` (integer, 0 or more) |
| `quiz.start` | `quizId`, `mode` (`'daily' \| 'test' \| 'diagnostic'`), `scope` (`{ kind: 'unit', course, unit } \| { kind: 'course', course } \| { kind: 'all' }`), `questionIds` (1 to 100 strings) |
| `quiz.answer` | `quizId`, `questionId`, `lesson`, `response` (`string \| boolean \| Record<string, string>`), `correct` |
| `quiz.done` | `quizId`, `score` (integer, 0 or more), `passed` (boolean, diagnostics only, optional) |
| `heuristic.saved` | `lesson`, `ruleId` |
| `pref.example_lang` | `lang` (`'pseudo' \| 'python' \| 'javascript' \| 'go'`) |
| `mock.step` | `mockId`, `runId`, `step`, `answer` (any JSON) |
| `mock.done` | `mockId`, `runId`, `mode` (`'practice' \| 'mock'`), `selfScores` (record of numbers) |
| `story.saved` | `storyId`, `fields` (JSON object) |
| `story.deleted` | `storyId` |
| `research.saved` | `companyId`, `fields` (JSON object) |
| `research.deleted` | `companyId` |
| `reset` | `cutoff` (record of device ID to integer, 0 or more) |

- Envelope rules in `parseWire`: `id` is a UUID with version 7, `device` is 1 to 64 characters, `seq` is an integer of 1 or more, `at` is an integer of 0 or more, `day` is a real `YYYY-MM-DD` date, and `type` matches `/^[a-z]+(\.[a-z_]+)*$/`. A known type also needs a valid payload. An unknown type is accepted with `known: false`.

- [x] **Step 1:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm install --save-exact @sqlite.org/sqlite-wasm@3.55.0-build1 uuid@14.0.3 zod@4.6.7`. Check that `package.json` lists the three under `dependencies` with no `^` (zod is already in the lockfile as a transitive dev dependency; this makes it direct), then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run lockfile:check`. Expected: no messages.
- [x] **Step 2: Write the failing tests.** In `src/store/events.test.ts`:
  - `checkPayload('lesson.puzzle', { lesson: 'hm-1', puzzleId: 'p1', correct: false, attempt: 1, hintsUsed: 3, revealed: false })` throws a `StoreError` with code `'invalid-event'`.
  - `checkPayload('lesson.done', { lesson: 'hm-1', extra: 1 })` returns an object that keeps `extra: 1`.
  - `checkPayload('story.saved', { storyId: 's1', fields: { body: 'x'.repeat(16384) } })` throws with code `'payload-too-large'`.
  - `parseWire` on a valid envelope with `type: 'future.thing'` returns `ok: true, known: false`. With `seq: 0`, with a v4 UUID as `id`, with `day: '2026-02-30'`, or with a known type and a bad payload, it returns `ok: false`.
  - `newEventId(1767268800000)` matches `/^[0-9a-f]{8}-[0-9a-f]{4}-7/`, and an ID made with a later `at` sorts after it as a string.
  - Type checks, in a `test('event types', ...)` (checked by `npm run typecheck`): `expectTypeOf<'reset'>().not.toExtend<AppendableType>()`, `expectTypeOf({ type: 'lesson.done' as const, payload: { lesson: 'hm-1' } }).toExtend<NewEvent<'lesson.done'>>()`, and `expectTypeOf({ type: 'lesson.done' as const, payload: { lessonId: 'x' } }).not.toExtend<NewEvent<'lesson.done'>>()`.

  In `src/store/day.test.ts`: `localDay(Date.UTC(2026, 0, 1, 16, 30), 'Asia/Manila')` is `'2026-01-02'`, the same time in `'America/Los_Angeles'` is `'2026-01-01'`, and `localDay(Date.UTC(2026, 2, 8, 10, 0), 'America/Los_Angeles')` is `'2026-03-08'`.
- [x] **Step 3:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/store/events.test.ts src/store/day.test.ts`. Expected: FAIL, modules not found.
- [x] **Step 4:** implement the three files. `checkPayload` measures the payload as UTF-8 JSON bytes against `PAYLOAD_MAX_BYTES`. `localDay` uses `Intl.DateTimeFormat('en-CA', { timeZone })`.
- [x] **Step 5:** run the same command, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck` and `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run lint`. Expected: PASS.
- [x] **Step 6 (controller):** commit message `feat(store): event schema, v7 IDs, and local days`.

### Task 2: Event order, reset visibility, and fixtures

**Files:** create `src/store/log.ts`, `src/store/log.test.ts`, `src/store/testing/fixtures.ts`, and `src/store/views/define.ts` (only `LessonRef` and `CatalogIndex` for now; Task 7 adds the rest).

**Interfaces:**
- Consumes: `EventType`, `PayloadOf`, `WireEvent`, `StoredEvent`, `ViewEvent`, `parseWire`, `newEventId`, `localDay` (Task 1).
- Produces in `views/define.ts`:

```ts
export interface LessonRef { course: string; unit: string; lesson: string }
export interface CatalogIndex { lessons: readonly LessonRef[] }        // path order
```

- Produces in `log.ts`:
  - `compareEvents(a: { at: number; id: string }, b: { at: number; id: string }): number`, by `at`, then `id`.
  - `effectiveCutoff(events: Iterable<WireEvent>): Record<string, number>`, the per-device maximum over every `reset` event's cutoff.
  - `isHidden(e: { device: string; seq: number }, cutoff: Record<string, number>): boolean`, true when `seq <= cutoff[device]`.
  - `visibleEvents(events: Iterable<WireEvent>): ViewEvent[]`. It drops hidden events, `reset` events, unknown types, and invalid events, then sorts with `compareEvents`.
  - `unionById(...lists: readonly (readonly WireEvent[])[]): WireEvent[]`. The first copy of each ID wins.
- Produces in `testing/fixtures.ts` (Task 7 adds `runView`, Task 10 adds `makeLoad` and `makeCatalog`):
  - `ev<T extends EventType>(type: T, payload: PayloadOf<T>, opts?: { at?: number; device?: string; seq?: number; id?: string; day?: string }): StoredEvent<T>`. Defaults: `at` is `1767268800000` (2026-01-01 12:00 UTC) plus 60,000 times the call index, `device` is `'dev-a'`, `seq` is the next one for that device, `id` is a v7 ID made deterministic by passing `random` bytes built from the call index to `v7`, and `day` is `localDay(at, 'UTC')`.
  - `resetFixtures(): void` restarts the counters (call it in `beforeEach`).
  - `mulberry32(seed: number): () => number`, a seeded random number in [0, 1).
  - `randomEventSets(seed: number): { a: WireEvent[]; b: WireEvent[] }`. It builds one shared pool over `dev-a`, `dev-b`, and `dev-c`: known-type events plus 0 to 4 `reset` events, every one with its own ID and its own `(device, seq)` (each device's `seq` counts up from 1), and each reset's cutoffs are `seq` values already used. A and B each draw 0 to 40 events from that pool, with 0 to 2 of its resets each. Because every event comes from the one pool, no two events share a `(device, seq)`. The same seed always gives the same sets. Tasks 3, 7, and 9 reuse it.
  - `FIXTURE_CATALOG: CatalogIndex`: course `data-structures`, unit `hash-maps` with `hm-1`, `hm-2`, `hm-3`, then unit `linked-lists` with `ll-1`, `ll-2`.

- [x] **Step 1: Write the failing tests** in `src/store/log.test.ts`:
  - Two events with the same `at` sort by `id`.
  - `dev-a` events with `seq` 1, 2, 3 and a reset with `cutoff: { 'dev-a': 2 }`: `visibleEvents` returns only `seq` 3.
  - A `dev-b` event with `seq` 1 stays visible under `cutoff: { 'dev-a': 5 }`.
  - The clock doesn't matter: under `cutoff: { 'dev-a': 5 }`, a `dev-a` event with `seq` 6 and an `at` a year before the reset is visible, and one with `seq` 2 and an `at` a year after is hidden.
  - Resets `{ a: 3, b: 1 }` and `{ a: 1, b: 4 }` give `effectiveCutoff` `{ a: 3, b: 4 }`.
  - `reset` events and unknown types never appear in `visibleEvents`.
  - Merge properties, for seeds 1 to 200 with `randomEventSets(seed)`: `visibleEvents(unionById(A, B))` deep-equals `visibleEvents(unionById(B, A))`, `unionById(A, A)` equals `unionById(A)`, and `visibleEvents(unionById(unionById(A, B), B))` equals `visibleEvents(unionById(A, B))`.
  - `randomEventSets(7)` called twice gives the same JSON, and over seeds 1 to 200 at least one set holds a `reset` that hides an event (so the properties above exercise resets).
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/store/log.test.ts`. Expected: FAIL.
- [x] **Step 3:** implement `log.ts`, `fixtures.ts`, and `views/define.ts`.
- [x] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: PASS.
- [x] **Step 5 (controller):** commit message `feat(store): event order, reset visibility, and fixtures`.

### Task 3: SQLite core and migrations

**Files:** create `src/store/worker/migrations.ts`, `src/store/worker/core.ts`, `src/store/worker/migrations.test.ts`, and `src/store/worker/core.test.ts`.

**Interfaces:**
- Consumes: Tasks 1 and 2.
- Produces:

```ts
// worker/migrations.ts
import type { Database } from '@sqlite.org/sqlite-wasm';
export type Sqlite3Db = Database;                    // the package has no type by this name; every store file uses this alias
export interface Migration { version: number; name: string; up(db: Sqlite3Db): void }
export const MIGRATIONS: readonly Migration[];      // version 1: the tables below
export function runMigrations(db: Sqlite3Db, migrations: readonly Migration[]): { from: number; to: number };
// worker/core.ts
export interface PendingEvent { id: string; type: AppendableType; payload: unknown; at: number; day: string }
export class StoreCore {
  static open(db: Sqlite3Db, opts?: { migrations?: readonly Migration[]; afterWrite?: () => Promise<void> }): StoreCore;
  get deviceId(): string;                            // a getter, because clearDevice (Task 9) writes a new one
  append(e: PendingEvent): Promise<StoredEvent>;     // a repeated id returns the stored copy
  merge(raw: readonly unknown[], source: 'sync' | 'import'): Promise<{ added: number; rejected: number }>;
  visible(): readonly ViewEvent[];                   // kept in memory, sorted
  version(): number;                                 // goes up on every committed write (events, meta, or sync flags)
  allRows(): WireEvent[];
  listUnsynced(limit: number): WireEvent[];          // ordered by (device, seq)
  countUnsynced(): number;
  markSynced(ids: readonly string[]): Promise<void>;
  markAllUnsynced(): Promise<void>;                  // for a sign-in to a new account (Task 6)
  getMeta(key: string): string | null;
  setMeta(key: string, value: string): Promise<void>;
}
```

- Version 1 schema:

```sql
CREATE TABLE events (id TEXT PRIMARY KEY, device TEXT NOT NULL, seq INTEGER NOT NULL, type TEXT NOT NULL,
  payload TEXT NOT NULL, at INTEGER NOT NULL, day TEXT NOT NULL, synced INTEGER NOT NULL DEFAULT 0,
  UNIQUE (device, seq));
CREATE INDEX events_unsynced ON events (device, seq) WHERE synced = 0;
CREATE TABLE meta (key TEXT PRIMARY KEY, value TEXT NOT NULL);
```

- Meta keys: `device` (from `crypto.randomUUID()` on first open), `last_seq`, `signed_in` (`'0'` or `'1'`), `account` (the last signed-in account's user ID), `last_clear`, and `ext.*` for other features.
- `runMigrations` runs each pending migration in its own `BEGIN IMMEDIATE` transaction and sets `PRAGMA user_version` inside it. On an error it rolls back and throws `StoreError('migration')` with a message that names the version and the cause. A `user_version` above the highest known version throws `StoreError('newer-schema')` and writes nothing. Versions must run 1 to n with no gaps; a gap throws `StoreError('migration')`, naming the missing version, before anything runs.
- `append` runs in one transaction: `seq = last_seq + 1`, insert, then store `last_seq`. `SQLITE_FULL` (13; the package throws a `SQLite3Error` with `resultCode` 13), or a cause named `QuotaExceededError`, becomes `StoreError('quota')` after rollback.
- `merge` checks each event with `parseWire`, uses `INSERT OR IGNORE`, sets `synced` to 1 for `'sync'` and 0 for `'import'`, raises `last_seq` to the highest merged `seq` from this device, and runs in one transaction. An event whose `(device, seq)` is already stored under a different `id` isn't stored and counts as `rejected`, so nothing is dropped silently.
- **In-memory state:** `visible()`, `version()`, `last_seq`, and the effective cutoff change only after a commit. Any rollback leaves them as they were. `visible()` is built with `visibleEvents(allRows())` on open and after a merge (and after Task 9's reset and clear). An append doesn't rebuild it: the new event already passed `checkPayload`, so it goes into a copy of the array at its `(at, id)` position (binary search), unless the cutoff hides it. No stored row is re-checked or re-sorted on append. Task 10 measures this path.
- `afterWrite` runs after each commit. If it throws, the core reloads its in-memory state from the database and rethrows.

- [x] **Step 1: Write the failing tests** (node environment, in-memory database from `new sqlite3.oo1.DB(':memory:')`). In `core.test.ts`:
  - The first open creates a device ID and sets `user_version` to 1. Opening a second core on the same database keeps the ID.
  - Three appends get `seq` 1, 2, 3.
  - An append with an existing `id` returns the first copy, and `countUnsynced()` stays 1.
  - An invalid payload rejects with `'invalid-event'` and stores nothing.
  - **Quota:** with `PRAGMA max_page_count` set to the current page count plus 2, appending 2 KB `story.saved` events eventually rejects with code `'quota'`. The earlier rows are intact, `last_seq` equals the highest stored `seq`, and `visible()` and `version()` are what they were before the failed append. After `PRAGMA max_page_count = 1073741823`, the next append gets that `seq` plus 1.
  - Merging 3 new events returns `{ added: 3, rejected: 0 }`, and merging them again returns `{ added: 0, rejected: 0 }`. A list of 4 with one bad envelope returns `rejected: 1`.
  - Merging an event whose `(device, seq)` is already stored under another `id` returns `{ added: 0, rejected: 1 }`.
  - A merge from `'sync'` leaves `countUnsynced()` unchanged, and one from `'import'` raises it.
  - Merging this device's event with `seq` 10 makes the next append `seq` 11.
  - `listUnsynced(2)` returns the 2 lowest `(device, seq)`, and `markSynced` of those lowers `countUnsynced()` by 2. After `markSynced` of every row, `markAllUnsynced()` makes `countUnsynced()` equal the row count.
  - `setMeta('ext.sync.cursor', 'c1')` then `getMeta('ext.sync.cursor')` returns `'c1'`.
  - **In-memory view matches the table:** for seeds 1 to 20, merge `randomEventSets(seed).a`, then make 30 appends whose `at` values are drawn out of order with `mulberry32(seed)`, with a merge of `randomEventSets(seed).b` in the middle. `core.visible()` deep-equals `visibleEvents(core.allRows())` after every step.

  In `migrations.test.ts`:
  - **Failing halfway:** seed a version 1 database with 3 events. Open with `[v1, { version: 2, name: 'extra', up: db => { db.exec('CREATE TABLE extra (x)'); throw new Error('boom'); } }]`. Expect a `StoreError` with code `'migration'` and a message containing `'migration 2'`, `user_version` 1, no `extra` in `sqlite_master`, and 3 events. Opening with a working version 2 then gives `user_version` 2 and 3 events.
  - A database at `user_version` 9 throws `'newer-schema'`, and its events are untouched.
  - Migrations `[1, 3]` on a new database throw `'migration'` with a message containing `'2'`, and `user_version` stays 0 with no `events` table.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/store/worker`. Expected: FAIL.
- [x] **Step 3:** implement both files with plain SQL and prepared statements.
- [x] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: PASS.
- [x] **Step 5 (controller):** commit message `feat(store): SQLite core with migrations, seq, and quota handling`.

### Task 4: Storage backends and fallback

**Files:** create `src/store/worker/backend.ts` and `src/store/worker/backend.test.ts`.

**Interfaces:**
- Consumes: `Sqlite3Db` and `StoreCore` (Task 3), and the package's `Sqlite3Static` type.
- Produces:

```ts
export type BackendKind = 'opfs' | 'indexeddb' | 'memory';
export interface Backend {
  readonly kind: BackendKind;
  readonly persistent: boolean;
  readonly db: Sqlite3Db;
  afterWrite(): Promise<void>;
  close(): Promise<void>;                  // closes the database; for OPFS it then releases the file handles
}
export interface SnapshotStore { load(): Promise<Uint8Array | null>; save(bytes: Uint8Array): Promise<void> }
export function idbSnapshotStore(): Promise<SnapshotStore>;   // IndexedDB "swk-store", object store "snapshot", key "main"
export function openBackend(sqlite3: Sqlite3Static, deps?: {
  force?: BackendKind;
  openOpfs?: () => Promise<{ db: Sqlite3Db; release(): void }>;   // default described below
  openSnapshots?: () => Promise<SnapshotStore>;
  wait?: (ms: number) => Promise<void>;                            // retry delay; tests pass a fake
}): Promise<Backend>;
```

- The chain is OPFS, then the IndexedDB snapshot, then memory. Each failure is caught and logged once with `console.warn('[store] ...')`, and the next one is tried. `force` starts the chain at that kind. The page reads `localStorage` key `swk-store-force-backend` (`'indexeddb'` or `'memory'`) and sends it in the worker's init message (Task 5's `PageToWorker`), since the worker can't read `localStorage`. Tests, including app-shell Task 8, use it to force the fallback.
- **OPFS held by another worker:** an `openOpfs` rejection whose `name` is `NoModificationAllowedError` means another worker still holds the OPFS files (for example, a closing tab that hasn't released them yet). It's retried up to 5 more times, waiting 100, 200, 400, 800, and 1,000 ms. If it still fails, `openBackend` rejects with `StoreError('unavailable')` and does not try IndexedDB or memory: the progress lives in OPFS, and an empty fallback would look like lost progress. Any other OPFS error falls back as before. (Chromium uses that name for a held sync access handle. WebKit's name for it is unchecked; Task 6 Step 8 checks it by hand.)
- **The default `openOpfs`** calls `sqlite3.installOpfsSAHPoolVfs({ name: 'swk', initialCapacity: 6, preserveOnInitFailure: true, forceReinitIfPreviouslyFailed: true })` and keeps the returned pool utility for the worker's lifetime. Without `preserveOnInitFailure`, a failed init deletes the whole pool, and without `forceReinitIfPreviouslyFailed`, a failed init is cached and never retried. If the pool is paused (`isPaused()`), it calls `unpauseVfs()` instead. It opens `new poolUtil.OpfsSAHPoolDb('/swekrunch.db')`, and `release()` calls `poolUtil.pauseVfs()`. A missing `sqlite3.installOpfsSAHPoolVfs` (the Node build) counts as "no OPFS".
- `close()` closes the database first, then calls `release()` for OPFS, because `db.close()` alone keeps the sync access handles, and the next owner couldn't open the files.
- The snapshot backend loads saved bytes into an in-memory database with `sqlite3.capi.sqlite3_deserialize` (bytes copied into wasm memory with `sqlite3.wasm.allocFromTypedArray`, flags `SQLITE_DESERIALIZE_FREEONCLOSE | SQLITE_DESERIALIZE_RESIZEABLE`, so the database can grow). `afterWrite` exports with `sqlite3.capi.sqlite3_js_db_export` and saves. If saving rejects, it restores the last good bytes into the database, then throws `StoreError('quota')` for `QuotaExceededError` and `StoreError('unavailable')` otherwise.
- `persistent` is false only for `memory`.

- [x] **Step 1: Write the failing tests** (node environment, a fake snapshot store, a fake `wait` that records its arguments and resolves at once, and fake `openOpfs` functions that return a real in-memory database with a `release` spy):
  - **Safari private mode:** `openOpfs` rejects with `new DOMException('', 'UnknownError')`. The result has `kind: 'indexeddb'` and `persistent: true`, and `wait` was never called.
  - `openSnapshots` also rejects with `InvalidStateError`: `kind: 'memory'`, `persistent: false`, and no throw.
  - With `force: 'indexeddb'`, the `openOpfs` spy is never called. With `force: 'memory'`, neither spy is called, and the result is `kind: 'memory'`.
  - With the default `openOpfs` and `openSnapshots` in Node (no OPFS in the Node build, no `indexedDB`), the result is `kind: 'memory'` and nothing throws.
  - **Held, then free:** `openOpfs` rejects twice with `new DOMException('', 'NoModificationAllowedError')`, then resolves. The result is `kind: 'opfs'`, `openOpfs` ran 3 times, and `wait` got 100, then 200.
  - **Still held:** `openOpfs` always rejects with `NoModificationAllowedError`. `openBackend` rejects with a `StoreError` with code `'unavailable'`, `openOpfs` ran 6 times, and `openSnapshots` was never called.
  - `close()` on an OPFS backend closes the database and then calls `release` once.
  - Snapshot round trip: a core on the snapshot backend appends 2 events. A new backend on the same fake store opens a core with 2 events and the same device ID.
  - **Snapshot quota:** after 1 append, the fake store's next `save` rejects with `QuotaExceededError`. The append rejects with `'quota'`, `countUnsynced()` is still 1, a core reopened from the fake store has 1 event, and the next append succeeds with `seq` 2.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/store/worker/backend.test.ts`. Expected: FAIL.
- [x] **Step 3:** implement `backend.ts`. The default `openOpfs` can't run in Node; Task 6's e2e tests cover it.
- [x] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: PASS.
- [x] **Step 5 (controller):** commit message `feat(store): OPFS backend with IndexedDB and memory fallback`.

### Task 5: Tab ownership

**Files:** create `src/store/rpc.ts`, `src/store/worker/tabs.ts`, and `src/store/worker/tabs.test.ts`.

**Interfaces:**
- Consumes: `PendingEvent` and `StoreCore` (Task 3), `BackendKind` (Task 4), the errors and types from Task 1.
- Produces:

```ts
// rpc.ts (imports from worker modules are `import type` only, so the page bundle never pulls in SQLite)
export interface CallMap {                     // Tasks 7 and 9 add their methods here
  append: { args: [event: PendingEvent]; result: StoredEvent };
  setSignedIn: { args: [signedIn: boolean, accountId?: string]; result: void };
  deviceId: { args: []; result: string };
  listUnsynced: { args: [limit: number]; result: WireEvent[] };
  countUnsynced: { args: []; result: number };
  markSynced: { args: [ids: readonly string[]]; result: void };
  mergeEvents: { args: [events: readonly unknown[]]; result: { added: number; rejected: number } };
  getMeta: { args: [key: `ext.${string}`]; result: string | null };
  setMeta: { args: [key: `ext.${string}`, value: string]; result: void };
}
export type Method = keyof CallMap;
export type Args<M extends Method> = CallMap[M]['args'];
export type Result<M extends Method> = CallMap[M]['result'];
export interface StoreStatus {
  state: 'starting' | 'ready' | 'error';
  backend: BackendKind | null;
  usingFallback: boolean;        // backend is not 'opfs' (false while starting)
  persistent: boolean;
  role: 'owner' | 'forwarder' | null;
  error: StoreErrorCode | null;  // the last failure; 'quota' clears on the next successful write
}
export interface StoreChange { kind: 'append' | 'merge' | 'reset' | 'clear'; types: readonly string[] }
export interface WireError { code: StoreErrorCode; message: string; reason?: ImportError['reason']; invalidCount?: number }
export type PageToWorker =
  | { type: 'init'; force: BackendKind | null; hidden: boolean }   // always the first message
  | { type: 'call'; reqId: number; method: Method; args: unknown[] }
  | { type: 'hidden'; hidden: boolean };                          // on every visibilitychange
export type WorkerToPage =
  | { type: 'answer'; reqId: number; ok: true; value: unknown }
  | { type: 'answer'; reqId: number; ok: false; error: WireError }
  | { type: 'change'; change: StoreChange }
  | { type: 'status'; status: StoreStatus };
export function toWireError(e: unknown): WireError;      // a StoreError keeps its fields; anything else is 'unavailable'
export function fromWireError(e: WireError): StoreError;  // 'import-invalid' becomes an ImportError

// worker/tabs.ts
export interface BroadcastChannelLike {
  postMessage(msg: unknown): void;                        // like BroadcastChannel, never delivered to the sender
  addEventListener(type: 'message', fn: (e: { data: unknown }) => void): void;
  close(): void;
}
export interface OwnerHandle {
  call<M extends Method>(method: M, args: Args<M>): Promise<Result<M>>;
  status(): Omit<StoreStatus, 'role'>;
  close(): Promise<void>;                                 // Backend.close: closes the database and releases OPFS files
}
export interface Tabs {
  role(): 'owner' | 'forwarder' | null;                   // null while starting
  call<M extends Method>(method: M, args: Args<M>): Promise<Result<M>>;
  setHidden(hidden: boolean): Promise<void>;
  stop(): Promise<void>;                                  // closes the handle if owner and releases the lock
}
export function startOwnership(deps: {
  id: string;                                             // this worker's ID on the channel
  locks: LockManager | undefined;
  channel: BroadcastChannelLike;
  open(emit: (change: StoreChange) => void): Promise<OwnerHandle>;
  hidden: boolean;                                        // the page's visibility at start
  onChange(change: StoreChange): void;                    // to this worker's page
  onStatus(status: StoreStatus): void;
}): Tabs;
```

- The lock is `swk-store`, exclusive. Without `navigator.locks`, the worker owns the store right away.
- Every worker that isn't the owner keeps one request for the lock queued, so a closed or crashed owner hands over by itself.
- A forwarder posts calls on the channel with its ID and a call ID. The owner runs them and answers that worker. After every write, the owner broadcasts the change and its status, and every worker passes them to its page (a forwarder reports `role: 'forwarder'`).
- When a forwarder becomes owner, it runs its unanswered calls itself. Writes carry their own IDs, so a repeat changes nothing.
- **Handover on hide:** a forwarder whose page is visible posts a claim on the channel when it starts, when its page becomes visible, and when a new owner announces itself. It withdraws the claim when its page goes hidden. An owner hands over only while its page is hidden and a claim stands: it finishes in-flight calls, calls `close()` on its handle, releases the lock, and queues again. A hidden owner with no claim keeps the database open, so a lone tab never reopens it on every hide, and two hidden tabs never pass it back and forth. If the lock lands on another hidden tab first, that tab sees the standing claim and hands over again, so ownership ends with a visible tab.
- If `open()` rejects, the worker stays owner, reports `state: 'error'` with the error's code, rejects calls with it, and tries `open()` again on the next call.

- [x] **Step 1: Write the failing tests** in `tabs.test.ts` (node environment). Use a fake first-in-first-out `LockManager` that can drop a holder's lock as if its worker died, an in-memory channel bus that doesn't echo to the sender, and an `OwnerHandle` test double that runs `append` and `countUnsynced` on one `StoreCore` over a shared in-memory database and counts `open` and `close` calls:
  - With no Web Locks, the role is `'owner'`.
  - A second worker is a `'forwarder'`. Its append gets `seq` 2 after the owner's append got `seq` 1, and both workers' `onChange` got a change with `kind: 'append'`.
  - **Owner dies mid-call:** A runs B's forwarded append, and A's lock is dropped before A answers. B becomes owner and replays the call. `countUnsynced()` is 1, and the event has `seq` 1.
  - **Lone hidden owner:** after `A.setHidden(true)` with no other worker, A is still owner, `open` ran once, and `close` never ran.
  - **A visible tab claims:** A owns, and B (visible) waits. After `A.setHidden(true)`, B is `'owner'` and A is `'forwarder'`, A's `close` ran before B's `open`, and A's next append succeeds through B.
  - **Two hidden tabs don't bounce:** A owns, and B waits. After `B.setHidden(true)` and then `A.setHidden(true)`, A is still owner and `open` ran once in total. After `B.setHidden(false)`, B is owner, and `open` ran twice in total.
  - **The lock lands on a hidden tab first:** A owns, B (hidden) queued before C (visible). After `A.setHidden(true)`, C ends as owner with at most 3 opens in total, and one append from each of A, B, and C made meanwhile is stored exactly once.
  - **Open fails once:** the first `open()` rejects with `StoreError('unavailable')`. `onStatus` got `state: 'error'` with `error: 'unavailable'`, and the next call opens again and succeeds.
  - `toWireError` and `fromWireError` round-trip a `StoreError('quota')` and an `ImportError` with `reason: 'invalid-events'` and `invalidCount: 2`, and a plain `Error` becomes code `'unavailable'`.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/store/worker/tabs.test.ts`. Expected: FAIL.
- [x] **Step 3:** implement `rpc.ts` and `tabs.ts`.
- [x] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: PASS.
- [x] **Step 5 (controller):** commit message `feat(store): tab ownership with Web Locks and handover`.

### Task 6: Worker entry and client API

**Files:** create `src/store/worker/handlers.ts`, `src/store/worker/handlers.test.ts`, `src/store/worker/store.worker.ts`, `src/store/client.ts`, `src/store/client.test.ts`, `src/store/hooks.ts`, `src/store/store-boot.tsx`, `src/store/index.ts`, and `tests/e2e/store.spec.ts`. Modify `app/layout.tsx` to mount `<StoreBoot />`.

**Interfaces:**
- Consumes: Tasks 1 to 5.
- Produces:

```ts
// worker/handlers.ts
export type Handlers = { [M in Method]: (...args: Args<M>) => Promise<Result<M>> };
export function createHandlers(deps: {
  core: StoreCore;
  emit(change: StoreChange): void;       // tabs passes it to every page
  now(): number;
}): Handlers;                            // Task 7 adds `cache` to deps; Task 9 adds export, import, reset, and clear

// client.ts
export interface WorkerLike {
  postMessage(msg: PageToWorker): void;
  onmessage: ((e: { data: WorkerToPage }) => void) | null;
  onerror: ((e: unknown) => void) | null;
}
export function createClient(deps: {
  spawn(): WorkerLike | null;            // null when there is no window or Worker
  readForce(): string | null;            // localStorage 'swk-store-force-backend'; may throw
  isHidden(): boolean;
  onHiddenChange(listener: (hidden: boolean) => void): void;
}): StoreClient;                         // StoreClient: the non-hook functions index.ts exports below

// index.ts (Tasks 7 and 9 add the rest); each function calls one default client
export function append<T extends AppendableType>(event: NewEvent<T>): Promise<StoredEvent<T>>;
export function subscribe(listener: (change: StoreChange) => void): () => void;
export function getStatus(): StoreStatus;
export function onStatus(listener: (status: StoreStatus) => void): () => void;
export function useStoreStatus(): StoreStatus;
export function setSignedIn(signedIn: boolean, accountId?: string): Promise<void>; // accounts: on sign-in with the user ID, and on sign-out
export function deviceId(): Promise<string>;                          // for sync
export function listUnsynced(limit?: number): Promise<WireEvent[]>;  // default LIST_UNSYNCED_DEFAULT, ordered by (device, seq)
export function countUnsynced(): Promise<number>;
export function markSynced(ids: readonly string[]): Promise<void>;
export function mergeEvents(events: readonly unknown[]): Promise<{ added: number; rejected: number }>; // from sync, stored as synced
export function getMeta(key: `ext.${string}`): Promise<string | null>;
export function setMeta(key: `ext.${string}`, value: string): Promise<void>;
export type { StoreStatus, StoreChange } from './rpc';
export { StoreError, ImportError } and every type from events.ts;
```

- `append` fills `id = newEventId(at)`, `at = Date.now()`, and `day = localDay(at)` on the calling thread before posting, so a retry keeps the same ID.
- The client's first message is `init`, with `force` set to `'indexeddb'` or `'memory'` when `readForce()` returns one of them, and `null` otherwise (including when it throws), plus the page's visibility. Every `visibilitychange` posts `hidden`.
- The worker entry loads SQLite with the package's default export (`sqlite3InitModule()`) and calls `startOwnership`. Its `open()` runs `openBackend(sqlite3, { force })`, `StoreCore.open(backend.db, { afterWrite: () => backend.afterWrite() })`, and `createHandlers`, and returns an `OwnerHandle` whose `close()` is `backend.close()`. Answers carry errors through `toWireError`, and the client rethrows them with `fromWireError`.
- `setSignedIn(true, accountId)` stores `signed_in` as `'1'`. When `accountId` is given and differs from the `account` meta (or there is none), it first calls `core.markAllUnsynced()` and then stores `account`, so a device that synced to one account pushes all its events to the next one. `setSignedIn(false)` stores `'0'` and keeps `account`.
- `<StoreBoot />` starts the client on mount and sets `window.__swkStore` to the module's exports. `store-boot.tsx` declares `declare global { interface Window { __swkStore?: typeof import('./index') } }` for the e2e specs.

- [x] **Step 1: Spike the worker build first.** Write `store.worker.ts` with only `sqlite3InitModule()`, opening `:memory:`, and posting the SQLite version, and spawn it from a temporary call in `client.ts` with `new Worker(new URL('./worker/store.worker.ts', import.meta.url), { type: 'module', name: 'swk-store' })`. Run `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build`, start the server, and open `/` with Playwright MCP. Expected: the worker loads, `sqlite3.wasm` comes from `/_next/static/` with no 404, and the console has no error. If the wasm doesn't resolve, apply the `public/sqlite/` fallback from Global constraints and note it there. Remove the temporary call before going on.
- [x] **Step 2: Write the failing unit tests.** In `handlers.test.ts` (node environment, in-memory database):
  - `append` returns `seq` 1 and emits `{ kind: 'append', types: ['lesson.step'] }`.
  - `mergeEvents` of 2 new events returns `{ added: 2, rejected: 0 }`, leaves `countUnsynced()` unchanged, and emits `kind: 'merge'`.
  - **A new account:** 3 events, all marked synced. `setSignedIn(true, 'u1')` makes `countUnsynced()` 3 and `core.getMeta('signed_in')` `'1'`. After `markSynced` of all 3, `setSignedIn(false)` and then `setSignedIn(true, 'u1')` leave it at 0, and `setSignedIn(true, 'u2')` makes it 3 again.

  In `client.test.ts` (`// @vitest-environment node`, a fake `WorkerLike`):
  - An error answer comes back as a `StoreError` with the same code, and an `'import-invalid'` one as an `ImportError` with its `reason` and `invalidCount`.
  - The first message is `{ type: 'init', force: 'indexeddb', hidden: false }` when `readForce` returns `'indexeddb'`, and has `force: null` when it returns `'nonsense'` or throws.
  - Calls made before ready wait and resolve once the worker reports `ready`. They reject with `'unavailable'` if the worker reports `state: 'error'` or fires `onerror` first.
  - `append` posts an event whose `day` is `localDay(at)` and whose `id` is a v7 ID for that `at` (`parseInt(id.replaceAll('-', '').slice(0, 12), 16) === at`).
  - `listUnsynced()` posts the limit 500.
  - The module's own `append` (the default client, with no `window` in Node) rejects with `'unavailable'`.
- [x] **Step 3:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/store`. Expected: FAIL.
- [x] **Step 4:** implement the handlers, the worker entry, the client, the hooks, `StoreBoot`, and `index.ts`, and mount `<StoreBoot />` in `app/layout.tsx`. The client spawns the worker as in Step 1.
- [x] **Step 5:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck` and `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run lint`. Expected: PASS.
- [x] **Step 6: Write the e2e tests** in `tests/e2e/store.spec.ts`, using `window.__swkStore` (see Global constraints for project marks, errors, and URLs):
  - **Survives a reload:** append a `lesson.step` and reload. `listUnsynced()` has 1 event with the same `id`.
  - **Chromium uses OPFS** (Chromium): `getStatus()` includes `{ state: 'ready', backend: 'opfs', usingFallback: false }`.
  - **Forced fallback:** an init script sets `swk-store-force-backend` to `'indexeddb'`. Status shows `backend: 'indexeddb', usingFallback: true`, and an appended event survives a reload.
  - **Two tabs** (Chromium): pages A and B in one context each append, and both see 2 events. B's `subscribe` listener got A's change. Close A, then B appends, and a new page C sees 3. No `pageerror` fires.
  - **Hidden handover** (Chromium): pages A and B are open, both report `document.visibilityState === 'visible'` (check this first), and A is the owner. In A, define `document.visibilityState` as `'hidden'` and `document.hidden` as `true` (`Object.defineProperty` with `configurable: true`) and dispatch `visibilitychange`. Within 5 seconds B's `getStatus().role` is `'owner'` and A's is `'forwarder'`, both still show `backend: 'opfs'`, and an append from A is seen by both.
  - **Restart** (`desktop` only): `chromium.launchPersistentContext` in a fresh folder from `fs.mkdtempSync(path.join(os.tmpdir(), 'swk-store-profile-'))`, using the full URL. Append, close, relaunch on the same folder, and 1 event is there. Remove the folder afterwards.

  The offline case (the store opens with the network off) is in app-shell Task 5's offline spec, because it needs the service worker.
- [x] **Step 7:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test tests/e2e/store.spec.ts`. Expected: PASS, with the Chromium and `desktop` cases skipped in the other projects.
- [ ] **Step 8 (at the MVP, once a Vercel preview exists):** manual check on an iPhone (Safari, the installed app, and a private tab) and an Android phone in Chrome. From devtools, append, reload, and restart the browser. In the private tab, expect `usingFallback: true` and no error. In Safari, open two tabs, append in each, switch between them, and check that both see every event. If the console shows an OPFS error while switching, record its `name` here, because Task 4 retries only on `NoModificationAllowedError`. Record the results here.
- [x] **Step 9 (controller):** commit message `feat(store): worker entry and client API`.

### Task 7: View extension point

**Files:** create `src/store/views/index.ts`, `src/store/views/basics.ts`, `src/store/worker/view-cache.ts`, `src/store/worker/view-cache.test.ts`, and `src/store/views/types.test.ts`. Modify `src/store/views/define.ts`, `rpc.ts`, `worker/handlers.ts`, `worker/store.worker.ts`, `client.ts`, `hooks.ts`, `index.ts`, `testing/fixtures.ts`, and `tests/e2e/store.spec.ts`.

**Interfaces:**
- Consumes: `StoreCore.visible()` and `version()` (Task 3), `createHandlers` (Task 6), `randomEventSets` (Task 2), and `listLessonParams()` from `src/content/catalog.ts` (app-shell Task 4).
- Produces:

```ts
// views/define.ts additions (LessonRef and CatalogIndex are from Task 2)
export interface ViewContext {
  readonly now: number;                 // fixed for one computation
  readonly today: string;               // localDay(now)
  readonly catalog: CatalogIndex;
  view<R>(def: ViewDef<string, R>): R;  // another view's result for the same events; a cycle throws
}
export interface ViewDef<N extends string = string, R = unknown> {
  readonly name: N;
  compute(events: readonly ViewEvent[], ctx: ViewContext): R;   // R must be structured-cloneable
}
export function defineView<const N extends string, R>(def: ViewDef<N, R>): ViewDef<N, R>;

// views/index.ts: the extension point. A feature adds its view by appending it to VIEWS.
export const VIEWS = [summaryView] as const;          // Task 8 adds prefsView and lessonsView
export type ViewName = (typeof VIEWS)[number]['name'];
export type ViewResult<K extends ViewName> = ReturnType<Extract<(typeof VIEWS)[number], { name: K }>['compute']>;

// views/basics.ts
export interface SummaryView { events: number; lastAt: number | null }   // visible events
export const summaryView: ViewDef<'summary', SummaryView>;

// worker/view-cache.ts
export interface ViewCache {
  query(name: string): unknown;                       // throws StoreError('view-failed') naming the view
  timings(): Record<string, number | null>;           // every view in `views`: ms of its last compute, null before the first
}
export function createViewCache(deps: {
  core: Pick<StoreCore, 'visible' | 'version'>;
  views: readonly ViewDef[];
  catalog: CatalogIndex;
  now(): number;
  timeZone?: string;                                  // for ctx.today; the device zone by default
}): ViewCache;
// createHandlers deps gain `cache: ViewCache`

// rpc.ts CallMap additions
query: { args: [name: ViewName]; result: unknown };
viewTimings: { args: []; result: Record<string, number | null> };

// index.ts additions
export function query<K extends ViewName>(name: K): Promise<ViewResult<K>>;
export function useView<K extends ViewName>(name: K): ViewResult<K> | undefined;  // undefined until the first result; refreshes on every change
export function viewTimings(): Promise<Record<ViewName, number | null>>;         // every registered view: ms of its last compute

// testing/fixtures.ts addition: the same filtering and sorting the worker uses
export function runView<R>(def: ViewDef<string, R>, events: readonly WireEvent[],
  ctx?: Partial<{ now: number; today: string; catalog: CatalogIndex }>): R;  // defaults: now 1767355200000, catalog FIXTURE_CATALOG
```

- The worker builds `catalog` once as `{ lessons: listLessonParams() }` and makes one view cache over `VIEWS`. A result is cached per view until `core.version()` changes or `localDay(now(), timeZone)` changes, and is computed on its first query after that. `ctx.view` shares the cache. A throwing `compute`, or an unknown name, rejects that query with `StoreError('view-failed')`, with the view name in the message, and leaves other views and writes working.

- [x] **Step 1: Write the failing tests** in `view-cache.test.ts` (node environment, a core over in-memory SQLite, and a `now` the test controls):
  - A spy view queried twice computes once. After an append, the next query computes again (2 calls).
  - With `timeZone: 'UTC'` and `now` moved from 2026-01-01 23:59 to 2026-01-02 00:01, the spy computes again and sees `ctx.today === '2026-01-02'`.
  - View B uses `ctx.view(A)`. Querying B, then A, computes A once.
  - Two views passed in `views` that use each other reject with `'view-failed'`, and the message names both.
  - A throwing view rejects only its own query: another view resolves, and an append still works.
  - The spy receives no `reset` event, no hidden event, and no unknown type, in `(at, id)` order.
  - `summary` is `{ events: 0, lastAt: null }` when empty, and `{ events: 2, lastAt: <second event's at> }` after 2 events.
  - For seeds 1 to 20, `runView(summaryView, unionById(a, b))` equals `cache.query('summary')` on a core that merged the same rows, with `a` and `b` from `randomEventSets(seed)`.
  - `timings()` has a key for every view, `null` before its first query and a number after it.

  In `types.test.ts` (`import type` only, so nothing runs):
  - `expectTypeOf<ViewResult<'summary'>>().toEqualTypeOf<SummaryView>()`.
  - `expectTypeOf<ReturnType<typeof query<'summary'>>>().toEqualTypeOf<Promise<SummaryView>>()`.
  - `expectTypeOf<ReturnType<typeof useView<'summary'>>>().toEqualTypeOf<SummaryView | undefined>()`.
  - `expectTypeOf<'summary'>().toExtend<ViewName>()` and `expectTypeOf<'nope'>().not.toExtend<ViewName>()`.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/store`. Expected: FAIL.
- [x] **Step 3:** implement the files, add `query` and `viewTimings` to the call map and the handlers, and wire the view cache into the worker entry.
- [x] **Step 4:** add to `store.spec.ts` (Chromium): after tab A appends, `query('summary')` in tab B returns `events: 1`.
- [x] **Step 5:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/store && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test tests/e2e/store.spec.ts`. Expected: PASS.
- [x] **Step 6 (controller):** commit message `feat(store): view extension point with lazy cached views`.

### Task 8: Lessons and prefs views

**Files:** create `src/store/views/lessons.ts`, `src/store/views/lessons.test.ts`, and `src/store/views/basics.test.ts`. Modify `src/store/views/basics.ts` (add prefs), `src/store/views/index.ts`, and `tests/e2e/store.spec.ts`.

**Interfaces:**
- Consumes: `defineView`, `LessonRef`, `runView`, `FIXTURE_CATALOG`, `ev` (Tasks 2 and 7).
- Produces (`VIEWS` becomes `[summaryView, prefsView, lessonsView]`):

```ts
export type LessonStatus = 'not-started' | 'in-progress' | 'built';
export interface LessonState extends LessonRef {
  status: LessonStatus;
  builtBy: 'lesson' | 'diagnostic' | null;
  builtAt: number | null;
  lastStepId: string | null;      // latest lesson.step by (at, id); the lesson player resumes on this step
  stepsSeen: string[];            // distinct step IDs in first-seen order (steps visited, for progress display)
  lastTouchedAt: number | null;   // latest lesson.step, lesson.check, lesson.puzzle, lesson.probe, or lesson.done
}
export interface GroupState { built: number; total: number; next: string | null }
export interface LessonsView {
  lessons: Record<string, LessonState>;   // every catalog lesson, keyed by lesson ID
  units: Record<string, GroupState>;      // key "<course>/<unit>"
  courses: Record<string, GroupState>;    // key: course ID
  upNext: { lesson: string; reason: 'resume' | 'next' } | null;
}
export const lessonsView: ViewDef<'lessons', LessonsView>;
export interface PrefsView { exampleLang: 'pseudo' | 'python' | 'javascript' | 'go' }
export const prefsView: ViewDef<'prefs', PrefsView>;
```

- A lesson is `built` once it has a `lesson.done`, or once a passed diagnostic covers its unit: a `quiz.done` with `passed: true` whose `quiz.start` (same `quizId`) has `mode: 'diagnostic'` and `scope.kind: 'unit'`. Only a reset undoes it. `builtBy` and `builtAt` come from the first such event by `(at, id)`.
- `in-progress` means at least one `lesson.step` and not built.
- The resume step is `lastStepId`, the step the learner was last on, so "resumes on the same step" in `lessons/lesson-player` holds even after moving back.
- A group's `next` is its in-progress lesson with the latest `lastTouchedAt`. If none, it's the first not-started lesson in path order, and otherwise `null`. `upNext` applies the same rule to the whole catalog, with `reason: 'resume'` or `'next'`.
- Events for lessons not in the catalog are ignored.
- `prefs.exampleLang` is the latest `pref.example_lang` by `(at, id)`, or `'pseudo'` if there is none.

- [x] **Step 1: Write the failing tests** in `lessons.test.ts`, with `FIXTURE_CATALOG` and `runView`:
  - No events: every lesson is `'not-started'`. `units['data-structures/hash-maps']` is `{ built: 0, total: 3, next: 'hm-1' }`, `courses['data-structures']` is `{ built: 0, total: 5, next: 'hm-1' }`, and `upNext` is `{ lesson: 'hm-1', reason: 'next' }`.
  - Steps `s1`, `s2`, `s1` on `hm-1`: `'in-progress'`, `lastStepId: 's1'`, `stepsSeen: ['s1', 's2']`, and `upNext` is `{ lesson: 'hm-1', reason: 'resume' }`.
  - Adding `lesson.done` for `hm-1`: `'built'` with `builtBy: 'lesson'`. The unit is `{ built: 1, total: 3, next: 'hm-2' }`, the course has `built: 1`, and `upNext` is `{ lesson: 'hm-2', reason: 'next' }`.
  - A step on `hm-3`, then a step on `ll-1` 60,000 ms later: `upNext` is `{ lesson: 'll-1', reason: 'resume' }`, and the `hash-maps` unit's `next` is `'hm-3'`.
  - **Diagnostic pass:** `lesson.done` for `ll-1` at t1. Then `quiz.start { quizId: 'q1', mode: 'diagnostic', scope: { kind: 'unit', course: 'data-structures', unit: 'linked-lists' }, ... }`, and `quiz.done { quizId: 'q1', score: 9, passed: true }` at t2. `ll-1` has `builtBy: 'lesson'`, `ll-2` has `builtBy: 'diagnostic'` and `builtAt: t2`, and the unit is `{ built: 2, total: 2, next: null }`.
  - A failed diagnostic, a course-scope pass, and a daily quiz with `passed: true` build nothing.
  - `lesson.done` for `'gone'` adds no key and changes no count.
  - Two steps with the same `at` on `hm-1`: `lastStepId` is the one with the larger `id`.
  - `lesson.done` for `hm-1` (`dev-a`, `seq` 1) and a reset with `cutoff: { 'dev-a': 1 }`: `hm-1` is `'not-started'`.
  - `dev-a` finishes `hm-1` and `dev-b` finishes `hm-2`: both are built, and the course has `built: 2`.

  In `basics.test.ts`: `prefs` with no events is `'pseudo'`. `python` then `go` gives `'go'`. `go` at t2 from `dev-b` and `python` at t1 from `dev-a` gives `'go'`.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/store/views`. Expected: FAIL.
- [x] **Step 3:** implement both views in one pass over the events each, and register them.
- [x] **Step 4:** add to `store.spec.ts`: after a `lesson.step` on the stub lesson, `query('lessons')` gives `upNext` `{ lesson: 'collisions-and-load-factor', reason: 'resume' }`.
- [x] **Step 5:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/store && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test tests/e2e/store.spec.ts`. Expected: PASS.
- [x] **Step 6 (controller):** commit message `feat(store): lessons and prefs views`.

### Task 9: Export, import, reset, and clear

**Files:** create `src/store/transfer.ts`, `src/store/transfer.test.ts`, and `src/store/worker/reset.test.ts`. Modify `worker/core.ts`, `worker/handlers.ts`, `rpc.ts`, `client.ts`, `index.ts`, and `tests/e2e/store.spec.ts`.

**Interfaces:**
- Consumes: `StoreCore`, `createHandlers`, `createViewCache`, `parseWire`, the limits (Task 1).
- Produces:

```ts
// transfer.ts
export interface ExportFile { format: 'swekrunch-events'; version: 1; exportedAt: number; device: string; events: WireEvent[] }
export function buildExport(rows: readonly WireEvent[], device: string, now: number): ExportFile;
export function parseExport(text: string): WireEvent[];                     // throws ImportError
export function exportFileName(now: number, timeZone?: string): string;    // "swekrunch-progress-YYYY-MM-DD.json"
// StoreCore additions
reset(resetId: string, at: number, day: string): Promise<void>;
clear(token: string): Promise<void>;
// rpc.ts CallMap additions
exportAll: { args: []; result: string };                                    // the export file as JSON text
importMerge: { args: [file: Pick<Blob, 'size' | 'text'>]; result: { added: number } };
reset: { args: [ids: { resetId: string; at: number; day: string; clearToken: string }]; result: void };
clearDevice: { args: [token: string]; result: void };
// index.ts additions (used by app-shell Task 8 and accounts)
export function exportAll(): Promise<Blob>;                     // application/json; every stored row, reset events included, no synced flag
export function importMerge(file: Blob): Promise<{ added: number }>;
export function reset(): Promise<void>;
export function clearDevice(): Promise<void>;
export { exportFileName };
```

- `importMerge`, in order: `file.size > IMPORT_MAX_BYTES` rejects `'too-large'` before reading. A parse failure is `'not-json'`. A `format` other than `'swekrunch-events'`, or `events` not an array, is `'wrong-format'`. `version > 1` is `'newer-version'`. More than `IMPORT_MAX_EVENTS` is `'too-large'`. Any event failing `parseWire` is `'invalid-events'` with `invalidCount`. Any rejection adds nothing. Otherwise it runs `merge(events, 'import')`, so imported events push on the next sync. (`merge` checks the events again; that double work on import is accepted.)
- `reset()` when `signed_in` is `'1'`: the cutoff covers every device in `events`, plus this one. Each device's value is the maximum of its highest stored `seq` and every earlier reset's cutoff, and for this device also `last_seq`. Append the `reset` event with the caller's ID, delete the covered rows that aren't `reset` events, and emit `kind: 'reset'`. When not signed in, `reset()` calls `clearDevice()`.
- `clearDevice()`: in one transaction, delete every event and every meta key (including `signed_in` and `account`), then write a new `device`, `last_seq` 0, and `last_clear` set to the token. A repeat with the same token is skipped. It emits `kind: 'clear'`.
- Reset and clear IDs are made on the calling thread, like event IDs. `exportAll()` wraps the handler's text in `new Blob([text], { type: 'application/json' })`.

- [x] **Step 1: Write the failing tests.** In `transfer.test.ts`:
  - `parseExport(JSON.stringify(buildExport(rows, 'dev-a', now)))` deep-equals 3 fixture rows.
  - `exportFileName(Date.UTC(2026, 11, 13, 12), 'UTC')` is `'swekrunch-progress-2026-12-13.json'`.
  - Malformed files: `'not json {'` gives `'not-json'`. `'{"hello":1}'` and `'[]'` give `'wrong-format'`. `version: 2` gives `'newer-version'`. 3 good events plus one with `seq: -1` and one with `day: '2026-13-40'` give `'invalid-events'` with `invalidCount: 2`. 50,001 events give `'too-large'`.

  In `reset.test.ts` (node environment, through `createHandlers` over a core on in-memory SQLite and a view cache over `VIEWS` with `FIXTURE_CATALOG`):
  - A fake file `{ size: 26214401, text }` rejects `'too-large'`, and its `text` spy is never called.
  - After an `'invalid-events'` rejection, `countUnsynced()` is unchanged.
  - Importing the same file twice gives `{ added: 3 }`, then `{ added: 0 }`.
  - **Order doesn't matter** (seeds 1 to 50, `randomEventSets(seed)`): two fresh cores import A then B, and B then A. Their `lessons` and `summary` results are equal, and so are the sets of row IDs.
  - **Signed out:** with 3 events, `reset()` leaves `allRows()` empty and gives a new `deviceId`. The next append has `seq` 1, and the change is `'clear'`.
  - An export made before a signed-out reset imports back to `summary.events === 3`.
  - **Signed in:** `setSignedIn(true, 'u1')`, 3 own events, and merged `dev-b` events with `seq` 1 and 2. After `reset()`, `allRows()` holds only the reset event, with `cutoff` `{ [own]: 3, 'dev-b': 2 }` and `seq` 4. The next append has `seq` 5, and `summary.events` is 1.
  - Merging those `dev-b` events again gives `added: 2`, and `summary.events` stays 1.
  - A `dev-c` event with `seq` 1, merged after the reset, is visible.
  - A merged reset `{ [own]: 2 }` with an `at` in 2030 hides own `seq` 1 and 2. Own `seq` 3 with an `at` in 2026 stays visible.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/store`. Expected: FAIL.
- [x] **Step 3:** implement `transfer.ts` and the core, handler, call map, and client additions.
- [x] **Step 4:** add to `store.spec.ts` (see Global constraints for errors, Blobs, and URLs):
  - After 2 appends, the `exportAll()` text parses to 2 events.
  - That text, made into a Blob in a fresh context's page and imported, gives `{ added: 2 }` and an equal `lessons` result.
  - Importing `'{"x":1}'` rejects with `name: 'ImportError'` and `reason: 'wrong-format'`, and `summary.events` stays 0.
  - A signed-out `reset()` leaves `summary.events` at 0 after a reload.
- [x] **Step 5:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/store && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test tests/e2e/store.spec.ts`. Expected: PASS.
- [x] **Step 6 (controller):** commit message `feat(store): export, import, and reset with merge property tests`.

### Task 10: Performance check

**Files:** create `src/store/worker/perf.test.ts` and `tests/e2e/store-perf.spec.ts`. Modify `src/store/testing/fixtures.ts`.

**Interfaces:**
- Produces:
  - `makeCatalog(lessonCount: number): CatalogIndex`: course `perf`, with units of 5 lessons (`u1` holds `l1` to `l5`, `u2` holds `l6` to `l10`, and so on).
  - `makeLoad(count: number, seed: number, catalog: CatalogIndex = FIXTURE_CATALOG): WireEvent[]`. It's deterministic, uses 2 devices, and spreads `at` over 120 days. The mix is about 60% `lesson.step`, 15% `active`, 10% `lesson.check`, 5% `review.item`, 5% `quiz.answer`, and 5% split over `lesson.done`, `lesson.puzzle`, `lesson.probe`, and `heuristic.saved`. Lessons cycle over the given catalog plus 30 IDs not in it. One `reset` at the midpoint covers the first 10% of `dev-a`.

**What the limits mean.** The spec's target is 50 ms on a mid-range phone, and only the manual check in Step 6 measures a phone. The automated checks run at the speed of the machine running them: Playwright's `phone` project emulates the screen and touch, not the CPU, and CDP CPU throttling isn't used, because it isn't known to slow a dedicated worker, where the views run. So both checks time the whole path from one append until every view is fresh (not only `compute`), with tighter limits that act as tripwires. A round that rebuilds `visible()` on append (re-checking and re-sorting 10,000 events) or a view that makes extra passes should go over them, and Step 4 confirms that.

- [x] **Step 1: Write the failing tests:**
  - `makeLoad(10000, 1)` has 10,000 events, and calling it twice gives the same JSON. `makeCatalog(200).lessons` has 200 entries in 40 units.
  - `perf.test.ts` (node environment): merge `makeLoad(10000, 1, makeCatalog(200))` into a core on in-memory SQLite, and make a view cache over `VIEWS` with `makeCatalog(200)` and a fixed `now`. Run one warm-up round, then 9 rounds. A round is `performance.now()`, `await core.append(...)` of one `lesson.step`, `cache.query(name)` for every view in `VIEWS`, and `performance.now()`. Expect the median round under 10 ms, with `JSON.stringify(cache.timings())` as the failure message. 10 ms stands for the 50 ms phone target on a machine about 5 times faster than a mid-range phone.
  - `store-perf.spec.ts` (`phone` only): in Node, build `JSON.stringify(buildExport(makeLoad(10000, 1, { lessons: listLessonParams() }), 'perf', now))`, using the app's real catalog so the `lessons` view sees what the app has, and pass the text into the page. There, import it with `importMerge`, run one warm-up round, then 5 rounds of `performance.now()`, `await append(...)`, `await query(name)` for every key of `await viewTimings()`, and `performance.now()`. Expect the median round under 25 ms (the node budget plus the worker round trips, structured cloning, and an OPFS commit), with the `viewTimings()` result in the failure message. It iterates over every registered view, so views that Lessons adds later are covered too.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/store/worker/perf.test.ts`. Expected: FAIL, `makeLoad` missing.
- [x] **Step 3:** implement `makeLoad` and `makeCatalog`. If a limit fails, profile the slowest view first (`cache.timings()`).
- [x] **Step 4: Check that the limit can fail.** Temporarily make `append` in `core.ts` rebuild `visible()` with `visibleEvents(this.allRows())`, run `perf.test.ts`, and expect FAIL. Revert the change. If it passes anyway, record the measured median here and ask the user before changing the limit.
- [x] **Step 5:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/store && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test tests/e2e/store-perf.spec.ts --project=phone`. Expected: PASS.
- [ ] **Step 6 (at the MVP, once a Vercel preview exists):** manual check on a mid-range Android phone (about 4 GB of RAM, 2021 or newer): from remote devtools, run the same import and 5 rounds through `window.__swkStore` 3 times, and record the median here. If it's over 50 ms, record it and ask the user before changing the target or the code.
- [ ] **Step 7:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run verify`. Expected: PASS. Nothing in this plan needs the service worker, so this passes before app-shell Task 5.
- [x] **Step 8 (controller):** commit message `test(store): 10,000-event performance check`.

## Tracker

- [x] Task 1: Event schema, IDs, and days
- [x] Task 2: Event order, reset visibility, and fixtures
- [x] Task 3: SQLite core and migrations
- [x] Task 4: Storage backends and fallback
- [x] Task 5: Tab ownership
- [x] Task 6: Worker entry and client API (Step 8, the iPhone and Android check, at the MVP)
- [x] Task 7: View extension point
- [x] Task 8: Lessons and prefs views
- [x] Task 9: Export, import, reset, and clear
- [x] Task 10: Performance check (Step 6 at the MVP; Step 7, `verify`, is the lead's run)
