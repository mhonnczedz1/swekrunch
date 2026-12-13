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
| `lesson.check` | lesson, check ID, correct, attempt number, whether it was the Again variant |
| `lesson.puzzle` | lesson, puzzle ID, one event per Check press: correct, attempt number, hints used so far (0 to 2), revealed |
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
- **One tab owns the database.** The worker holding the Web Lock `swk-store` opens SQLite. Workers in other tabs forward calls to it over the `BroadcastChannel` `swk-store`. A tab that goes hidden hands the lock over, so a frozen background tab never blocks the visible one. **(my call)**
- **Every write carries an ID made by the caller** (the event ID, the reset event ID, or a clear token), so a call repeated after a handover changes nothing. **(my call)**
- **`seq` never goes back.** The highest `seq` this device has used is kept in the `meta` table, because a reset deletes rows. **(my call)**
- **Reset when signed in:** append the `reset` event, then delete the rows it covers locally (every `reset` event is kept). **Reset when not signed in:** `clearDevice()` deletes everything and makes a new device ID, so an export from before can be imported back. The accounts feature calls `setSignedIn()` on sign-in and sign-out, and `clearDevice()` for "sign out and clear". **(my call)**
- **Unknown event types** (from a newer app version on another device) are stored, exported, and synced, but views skip them. Payload checks allow extra keys for the same reason. **(my call)**
- **Import is all or nothing:** one bad event rejects the whole file. **Sync merge** skips bad events and counts them, so one bad row can't stall sync. **(my call)**
- **Payloads over 16 KB** are rejected at `append`, matching the sync limit. **(my call)**
- **Views** get the visible events (reset-covered events, `reset` events, and unknown types removed), sorted by `(at, id)`. Each view recomputes on its first query after a change or after the local day changes, and lives in memory only. **(my call)**
- **This feature's views** are `summary`, `prefs`, and `lessons` (status, last step, built counts, suggested next). Mastery level, next due date, and fading come from the review-and-mastery view on the extension point. A diagnostic builds lessons only through a unit-scope `quiz.done` with `passed: true`, so a course diagnostic logs one quiz per unit. **(my call)**
- **Builder choices settled:** plain SQL, plain `postMessage` with a typed request map, no extra libraries. The client is exposed as `window.__swkStore` for Playwright and for support from devtools. **(my call)**

## Acceptance

- Progress survives reloads, browser restarts, and app updates on Chrome, Safari, and the installed PWA.
- 10,000 events derive every view in under 50ms on a mid-range phone **(my call, the builder confirms the target)**.
- Merging the same events twice changes nothing, and merge order doesn't matter (property tests).

## Left to the builder

Table and index layout, the query layer (plain SQL or a light query builder), and the worker messaging library.

## Implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** an on-device SQLite event log in a Web Worker that every feature appends to and reads derived views from. It survives reloads and restarts, works with several tabs open, falls back safely when storage is limited, and merges, exports, imports, and resets without overwriting anything.

**Architecture:** `@sqlite.org/sqlite-wasm` on `opfs-sahpool` in a dedicated worker per tab. One worker owns the database through Web Locks, and the others forward to it. The logic lives in pure modules (event schemas, ordering and reset visibility, views, the export format), tested in Node against in-memory SQLite. The worker and client are thin. Views are registered in one list and computed in the owning worker.

**Tech stack:** the app-shell stack (Next.js 16.5, React 19.3, TypeScript 7.0, Vitest 5.1 with happy-dom, Playwright 1.66), plus `@sqlite.org/sqlite-wasm` 3.55.0-build1, `uuid` 14.0.3 (v7 IDs), and `zod` 4.6.7.

**Spec:** this document, plus `docs/overview.md`, `CLAUDE.md`, and the consumers in `lessons/review-and-mastery`, `lessons/streak`, `lessons/progress-stats`, `lessons/daily-quiz`, and `accounts-and-sync/sync`.

### Global constraints

- Everything in app-shell's Global constraints applies: public registry only, Node 26, exact pins with `package-lock.json`, no network calls except `/api/*`, and the phone, desktop, light, dark test matrix.
- Add exactly `"@sqlite.org/sqlite-wasm": "3.55.0-build1"`, `"uuid": "14.0.3"`, and `"zod": "4.6.7"` with `npm install --save-exact`. No other new dependencies (no Comlink, fast-check, or fake-indexeddb).
- The event fields and types table in the spec is the contract. A new type or field goes into that table in the same commit.
- `src/store` runs only in the browser. During prerender every call rejects with `StoreError` code `unavailable`, and hooks return the starting status.
- A view's `compute` is pure: no `Date.now()`, `Math.random()`, or I/O. Time comes from `ctx.now` and `ctx.today`.
- Store logic tests run in Vitest's `node` environment (`// @vitest-environment node`) against in-memory SQLite from the same package. If the package won't initialize under Node, stop and report. Don't add packages.
- If the bundler can't resolve `sqlite3.wasm` from the worker, copy it to `public/sqlite/` in a `postinstall` script, gitignore that copy (it's reproducible), and pass `locateFile`. Note the switch here.
- The worker chunk and `sqlite3.wasm` must be in the Serwist precache (app-shell Task 5). Task 5 here tests that the store opens offline.
- Limits: `PAYLOAD_MAX_BYTES = 16384`, `IMPORT_MAX_BYTES = 26214400` (25 MB), `IMPORT_MAX_EVENTS = 50000`, and `listUnsynced` returns 500 by default.
- Steps commit on `feature/foundation`, with the app-shell commit format (`feat(store): ...`). Run `git status` before each commit: nothing from `test-results/`, `playwright-report/`, `.next/`, or `/tmp` is staged.

### Review focus

1. **Two tabs open at once, both writing to the same OPFS database:** expected that one worker owns the database, the other tab's writes land through it with the next `seq`, both tabs see every change, and closing or hiding the owner hands over without lost or doubled events (Task 5 tests).
2. **Storage quota exceeded during a write:** expected that the write rejects with code `quota`, nothing partial is stored, earlier events are intact, `seq` doesn't advance, and the next write works once there's room (Task 3 for SQLite, Task 4 for the IndexedDB snapshot).
3. **A migration failing halfway:** expected that the whole migration rolls back, `user_version` stays at the last good number, no data is lost, the status shows `migration`, and the next start tries again (Task 3 test).
4. **Safari private mode, or a browser without OPFS, IndexedDB, or Web Locks:** expected that the store still opens (IndexedDB snapshot, then memory), `usingFallback` is true, `persistent` is false for memory, and nothing throws uncaught (Task 4 and Task 5 tests).
5. **Importing a malformed file** (not JSON, some other JSON, a newer format, one bad event among good ones, or an oversized file): expected a rejection with a plain reason and nothing added (Task 8 tests).

### File structure

```
src/store/
  index.ts                 public client API; re-exports types and hooks
  events.ts                event types, payload schemas, wire envelope, NewEvent, StoredEvent
  day.ts                   localDay()
  errors.ts                StoreError, ImportError, error codes
  log.ts                   compareEvents, effectiveCutoff, visibleEvents, unionById (pure)
  transfer.ts              export file format, parseExport, exportFileName (pure)
  rpc.ts                   request and response types shared by client and worker
  client.ts                spawns the worker, typed calls, status, subscribe
  hooks.ts                 useStoreStatus, useView
  store-boot.tsx           starts the store on mount, sets window.__swkStore
  views/define.ts          defineView, ViewDef, ViewContext, CatalogIndex
  views/index.ts           VIEWS, ViewName, ViewResult (the extension point)
  views/basics.ts          summary and prefs views
  views/lessons.ts         lessons view
  worker/store.worker.ts   worker entry
  worker/migrations.ts     MIGRATIONS, runMigrations
  worker/core.ts           StoreCore: tables, append, merge, reset, clear, meta
  worker/backend.ts        openBackend: opfs-sahpool, IndexedDB snapshot, memory
  worker/tabs.ts           Web Locks ownership, forwarding, handover
  worker/view-cache.ts     lazy cached views and timings
  testing/fixtures.ts      ev(), FIXTURE_CATALOG, runView(), makeLoad() for every feature's view tests
src/store/**/*.test.ts     Vitest, next to the code
tests/e2e/store.spec.ts, tests/e2e/store-perf.spec.ts
```

### Task 1: Event schema, IDs, and days

**Files:** create `src/store/events.ts`, `src/store/day.ts`, `src/store/errors.ts`, `src/store/events.test.ts`, `src/store/day.test.ts`. Modify `package.json` and `package-lock.json`.

**Interfaces:**
- Produces:

```ts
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
export function localDay(at: number, timeZone?: string): string;    // "YYYY-MM-DD", device zone by default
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
| `lesson.check` | `lesson`, `checkId`, `correct` (boolean), `attempt` (integer, 1 or more), `again` (boolean) |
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

- [ ] **Step 1:** `npm install --save-exact @sqlite.org/sqlite-wasm@3.55.0-build1 uuid@14.0.3 zod@4.6.7`, then check that `package.json` has no `^` and the lockfile URLs are on `registry.npmjs.org`.
- [ ] **Step 2: Write the failing tests.** In `src/store/events.test.ts`:
  - `checkPayload('lesson.puzzle', { lesson: 'hm-1', puzzleId: 'p1', correct: false, attempt: 1, hintsUsed: 3, revealed: false })` throws a `StoreError` with code `'invalid-event'`.
  - `checkPayload('lesson.done', { lesson: 'hm-1', extra: 1 })` returns an object that keeps `extra: 1`.
  - `checkPayload('story.saved', { storyId: 's1', fields: { body: 'x'.repeat(16384) } })` throws with code `'payload-too-large'`.
  - `parseWire` on a valid envelope with `type: 'future.thing'` returns `ok: true, known: false`. With `seq: 0`, with a v4 UUID as `id`, with `day: '2026-02-30'`, or with a known type and a bad payload, it returns `ok: false`.
  - `newEventId(1767268800000)` matches `/^[0-9a-f]{8}-[0-9a-f]{4}-7/`, and an ID made with a later `at` sorts after it as a string.
  - Type checks (run by `npm run typecheck`): `// @ts-expect-error` on `const r: NewEvent<'reset'>`, and on `const e: NewEvent<'lesson.done'> = { type: 'lesson.done', payload: { lessonId: 'x' } }`.

  In `src/store/day.test.ts`: `localDay(Date.UTC(2026, 0, 1, 16, 30), 'Asia/Manila')` is `'2026-01-02'`, the same time in `'America/Los_Angeles'` is `'2026-01-01'`, and `localDay(Date.UTC(2026, 2, 8, 10, 0), 'America/Los_Angeles')` is `'2026-03-08'`.
- [ ] **Step 3:** `npx vitest run src/store/events.test.ts src/store/day.test.ts`. Expected: FAIL, modules not found.
- [ ] **Step 4:** implement the three files. `checkPayload` measures the payload as UTF-8 JSON bytes against `PAYLOAD_MAX_BYTES`. `localDay` uses `Intl.DateTimeFormat('en-CA', { timeZone })`.
- [ ] **Step 5:** run the same command, then `npm run typecheck`. Expected: PASS.
- [ ] **Step 6:** commit: `feat(store): event schema, v7 IDs, and local days`.

### Task 2: Event order, reset visibility, and fixtures

**Files:** create `src/store/log.ts`, `src/store/log.test.ts`, and `src/store/testing/fixtures.ts`.

**Interfaces:**
- Consumes: `WireEvent`, `ViewEvent`, `parseWire`, `newEventId`, `localDay` (Task 1).
- Produces in `log.ts`:
  - `compareEvents(a: { at: number; id: string }, b: { at: number; id: string }): number`, by `at`, then `id`.
  - `effectiveCutoff(events: Iterable<WireEvent>): Record<string, number>`, the per-device maximum over every `reset` event's cutoff.
  - `isHidden(e: { device: string; seq: number }, cutoff: Record<string, number>): boolean`, true when `seq <= cutoff[device]`.
  - `visibleEvents(events: Iterable<WireEvent>): ViewEvent[]`. It drops hidden events, `reset` events, unknown types, and invalid events, then sorts with `compareEvents`.
  - `unionById(...lists: readonly (readonly WireEvent[])[]): WireEvent[]`. The first copy of each ID wins.
- Produces in `testing/fixtures.ts` (Task 6 adds `runView`, Task 9 adds `makeLoad`):
  - `ev<T extends EventType>(type: T, payload: PayloadOf<T>, opts?: { at?: number; device?: string; seq?: number; id?: string; day?: string }): StoredEvent<T>`. Defaults: `at` is `1767268800000` (2026-01-01 12:00 UTC) plus 60,000 times the call index, `device` is `'dev-a'`, `seq` is the next one for that device, `id` is a v7 ID made deterministic by passing `random` bytes built from the call index to `v7`, and `day` is `localDay(at, 'UTC')`.
  - `resetFixtures(): void` restarts the counters (call it in `beforeEach`).
  - `FIXTURE_CATALOG: CatalogIndex`: course `data-structures`, unit `hash-maps` with `hm-1`, `hm-2`, `hm-3`, then unit `linked-lists` with `ll-1`, `ll-2`. (`CatalogIndex` is defined in Task 6; declare it in `views/define.ts` now with only that type.)

- [ ] **Step 1: Write the failing tests** in `src/store/log.test.ts`:
  - Two events with the same `at` sort by `id`.
  - `dev-a` events with `seq` 1, 2, 3 and a reset with `cutoff: { 'dev-a': 2 }`: `visibleEvents` returns only `seq` 3.
  - A `dev-b` event with `seq` 1 stays visible under `cutoff: { 'dev-a': 5 }`.
  - The clock doesn't matter: under `cutoff: { 'dev-a': 5 }`, a `dev-a` event with `seq` 6 and an `at` a year before the reset is visible, and one with `seq` 2 and an `at` a year after is hidden.
  - Resets `{ a: 3, b: 1 }` and `{ a: 1, b: 4 }` give `effectiveCutoff` `{ a: 3, b: 4 }`.
  - `reset` events and unknown types never appear in `visibleEvents`.
  - Merge properties: a seeded generator (mulberry32, seeds 1 to 200) draws sets A and B of 0 to 40 events from a shared pool over 3 devices, each with 0 to 2 resets. For every seed: `visibleEvents(unionById(A, B))` deep-equals `visibleEvents(unionById(B, A))`, `unionById(A, A)` equals `unionById(A)`, and `visibleEvents(unionById(unionById(A, B), B))` equals `visibleEvents(unionById(A, B))`.
- [ ] **Step 2:** `npx vitest run src/store/log.test.ts`. Expected: FAIL.
- [ ] **Step 3:** implement `log.ts` and `fixtures.ts`.
- [ ] **Step 4:** run it again. Expected: PASS.
- [ ] **Step 5:** commit: `feat(store): event order, reset visibility, and fixtures`.

### Task 3: SQLite core and migrations

**Files:** create `src/store/worker/migrations.ts`, `src/store/worker/core.ts`, `src/store/worker/migrations.test.ts`, and `src/store/worker/core.test.ts`.

**Interfaces:**
- Consumes: Tasks 1 and 2.
- Produces:

```ts
export interface Migration { version: number; name: string; up(db: Sqlite3Db): void }
export const MIGRATIONS: readonly Migration[];      // version 1: the tables below
export function runMigrations(db: Sqlite3Db, migrations: readonly Migration[]): { from: number; to: number };
export interface PendingEvent { id: string; type: AppendableType; payload: unknown; at: number; day: string }
export class StoreCore {
  static open(db: Sqlite3Db, opts?: { migrations?: readonly Migration[]; afterWrite?: () => Promise<void> }): StoreCore;
  readonly deviceId: string;
  append(e: PendingEvent): Promise<StoredEvent>;     // a repeated id returns the stored copy
  merge(raw: readonly unknown[], source: 'sync' | 'import'): Promise<{ added: number; rejected: number }>;
  visible(): readonly ViewEvent[];                   // kept in memory, sorted
  version(): number;                                 // goes up on every change
  allRows(): WireEvent[];
  listUnsynced(limit: number): WireEvent[];          // ordered by (device, seq)
  countUnsynced(): number;
  markSynced(ids: readonly string[]): Promise<void>;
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

- Meta keys: `device` (from `crypto.randomUUID()` on first open), `last_seq`, `signed_in` (`'0'` or `'1'`), `last_clear`, and `ext.*` for other features.
- `runMigrations` runs each pending migration in its own `BEGIN IMMEDIATE` transaction and sets `PRAGMA user_version` inside it. On an error it rolls back and throws `StoreError('migration')` with a message that names the version and the cause. A `user_version` above the highest known version throws `StoreError('newer-schema')` and writes nothing. Versions must run 1 to n with no gaps.
- `append` runs in one transaction: `seq = last_seq + 1`, insert, then store `last_seq`. `SQLITE_FULL` (13), or a cause named `QuotaExceededError`, becomes `StoreError('quota')` after rollback.
- `merge` checks each event with `parseWire`, uses `INSERT OR IGNORE`, sets `synced` to 1 for `'sync'` and 0 for `'import'`, raises `last_seq` to the highest merged `seq` from this device, and runs in one transaction.
- `afterWrite` runs after each commit. If it throws, the core reloads its in-memory events and `last_seq` from the database and rethrows.

- [ ] **Step 1: Write the failing tests** (node environment, in-memory database). In `core.test.ts`:
  - The first open creates a device ID and sets `user_version` to 1. Reopening the same database keeps the ID.
  - Three appends get `seq` 1, 2, 3.
  - An append with an existing `id` returns the first copy, and `countUnsynced()` stays 1.
  - An invalid payload rejects with `'invalid-event'` and stores nothing.
  - **Quota:** with `PRAGMA max_page_count` set to the current page count plus 2, appending 2 KB `story.saved` events eventually rejects with code `'quota'`. The earlier rows are intact, and `last_seq` equals the highest stored `seq`. After `PRAGMA max_page_count = 1073741823`, the next append gets that `seq` plus 1.
  - Merging 3 new events returns `{ added: 3, rejected: 0 }`, and merging them again returns `{ added: 0, rejected: 0 }`. A list of 4 with one bad envelope returns `rejected: 1`.
  - A merge from `'sync'` leaves `countUnsynced()` unchanged, and one from `'import'` raises it.
  - Merging this device's event with `seq` 10 makes the next append `seq` 11.
  - `listUnsynced(2)` returns the 2 lowest `(device, seq)`, and `markSynced` of those lowers `countUnsynced()` by 2.
  - `setMeta('ext.sync.cursor', 'c1')` then `getMeta('ext.sync.cursor')` returns `'c1'`.

  In `migrations.test.ts`:
  - **Failing halfway:** seed a version 1 database with 3 events. Open with `[v1, { version: 2, name: 'extra', up: db => { db.exec('CREATE TABLE extra (x)'); throw new Error('boom'); } }]`. Expect a `StoreError` with code `'migration'` and a message containing `'migration 2'`, `user_version` 1, no `extra` in `sqlite_master`, and 3 events. Opening with a working version 2 then gives `user_version` 2 and 3 events.
  - A database at `user_version` 9 throws `'newer-schema'`, and its events are untouched.
  - Migrations `[1, 3]` throw before running anything.
- [ ] **Step 2:** `npx vitest run src/store/worker`. Expected: FAIL.
- [ ] **Step 3:** implement both files with plain SQL and prepared statements.
- [ ] **Step 4:** run it again. Expected: PASS.
- [ ] **Step 5:** commit: `feat(store): SQLite core with migrations, seq, and quota handling`.

### Task 4: Storage backends and fallback

**Files:** create `src/store/worker/backend.ts` and `src/store/worker/backend.test.ts`.

**Interfaces:**
- Consumes: `StoreCore` (Task 3).
- Produces:

```ts
export type BackendKind = 'opfs' | 'indexeddb' | 'memory';
export interface Backend { kind: BackendKind; persistent: boolean; db: Sqlite3Db; afterWrite(): Promise<void>; close(): Promise<void> }
export interface SnapshotStore { load(): Promise<Uint8Array | null>; save(bytes: Uint8Array): Promise<void> }
export function idbSnapshotStore(): Promise<SnapshotStore>;   // IndexedDB "swk-store", object store "snapshot", key "main"
export function openBackend(sqlite3: Sqlite3Static, deps?: {
  force?: BackendKind;
  openOpfs?: () => Promise<Sqlite3Db>;     // default: installOpfsSAHPoolVfs({ name: 'swk', initialCapacity: 6 }), file "/swekrunch.db"
  openSnapshots?: () => Promise<SnapshotStore>;
}): Promise<Backend>;
```

- The chain is OPFS, then the IndexedDB snapshot, then memory. Each failure is caught and logged once with `console.warn('[store] ...')`, and the next one is tried. `force` starts the chain at that kind. The client reads `localStorage` key `swk-store-force-backend` (`'indexeddb'` or `'memory'`) and passes it, so tests (including app-shell Task 8) can force the fallback.
- The snapshot backend loads saved bytes into an in-memory database with `sqlite3_deserialize`. `afterWrite` exports with `sqlite3_js_db_export` and saves. If saving rejects, it restores the last good bytes into the database, then throws `StoreError('quota')` for `QuotaExceededError` and `StoreError('unavailable')` otherwise.
- `persistent` is false only for `memory`.

- [ ] **Step 1: Write the failing tests** (node environment, fake snapshot store):
  - **Safari private mode:** `openOpfs` rejects with `new DOMException('', 'UnknownError')`. The result has `kind: 'indexeddb'` and `persistent: true`.
  - `openSnapshots` also rejects with `InvalidStateError`: `kind: 'memory'`, `persistent: false`, and no throw.
  - With `force: 'indexeddb'`, the `openOpfs` spy is never called.
  - With the default `openOpfs` in Node (no OPFS), `openBackend` falls back without throwing.
  - Snapshot round trip: a core on the snapshot backend appends 2 events. A new backend on the same fake store opens a core with 2 events and the same device ID.
  - **Snapshot quota:** after 1 append, the fake store's next `save` rejects with `QuotaExceededError`. The append rejects with `'quota'`, `countUnsynced()` is still 1, a core reopened from the fake store has 1 event, and the next append succeeds with `seq` 2.
- [ ] **Step 2:** `npx vitest run src/store/worker/backend.test.ts`. Expected: FAIL.
- [ ] **Step 3:** implement `backend.ts`.
- [ ] **Step 4:** run it again. Expected: PASS.
- [ ] **Step 5:** commit: `feat(store): OPFS backend with IndexedDB and memory fallback`.

### Task 5: Worker, tab ownership, and client API

**Files:** create `src/store/rpc.ts`, `src/store/worker/tabs.ts`, `src/store/worker/tabs.test.ts`, `src/store/worker/store.worker.ts`, `src/store/client.ts`, `src/store/client.test.ts`, `src/store/hooks.ts`, `src/store/store-boot.tsx`, `src/store/index.ts`, and `tests/e2e/store.spec.ts`. Modify `app/layout.tsx` to mount `<StoreBoot />`.

**Interfaces:**
- Consumes: Tasks 1 to 4.
- Produces in `src/store/index.ts` (Tasks 6 and 8 add the rest):

```ts
export function append<T extends AppendableType>(event: NewEvent<T>): Promise<StoredEvent<T>>;
export function subscribe(listener: (change: StoreChange) => void): () => void;
export function getStatus(): StoreStatus;
export function onStatus(listener: (status: StoreStatus) => void): () => void;
export function useStoreStatus(): StoreStatus;
export function setSignedIn(signedIn: boolean): Promise<void>;      // accounts calls this on sign-in and sign-out
export function deviceId(): Promise<string>;                          // for sync
export function listUnsynced(limit?: number): Promise<WireEvent[]>;  // default 500, ordered by (device, seq)
export function countUnsynced(): Promise<number>;
export function markSynced(ids: readonly string[]): Promise<void>;
export function mergeEvents(events: readonly unknown[]): Promise<{ added: number; rejected: number }>; // from sync, stored as synced
export function getMeta(key: `ext.${string}`): Promise<string | null>;
export function setMeta(key: `ext.${string}`, value: string): Promise<void>;
export interface StoreStatus {
  state: 'starting' | 'ready' | 'error';
  backend: BackendKind | null;
  usingFallback: boolean;      // backend is not 'opfs' (false while starting)
  persistent: boolean;
  role: 'owner' | 'forwarder' | null;
  error: StoreErrorCode | null;  // the last failure; 'quota' clears on the next successful write
}
export interface StoreChange { kind: 'append' | 'merge' | 'reset' | 'clear'; types: readonly string[] }
export { StoreError, ImportError } and every type from events.ts;
```

- `append` fills `id = newEventId(at)`, `at = Date.now()`, and `day = localDay(at)` on the calling thread before posting, so a retry keeps the same ID.
- `rpc.ts` maps each method name to its argument and result types. Calls are `{ reqId, method, args }`, answers are `{ reqId, ok: true, value }` or `{ reqId, ok: false, error: { code, message, reason?, invalidCount? } }`, and the client rethrows a `StoreError` or `ImportError`.
- `tabs.ts`: `startOwnership(deps: { locks: LockManager | undefined; channel: BroadcastChannelLike; open(): Promise<OwnerHandle> }): Tabs`, with `Tabs = { role(): 'owner' | 'forwarder'; call(method, args): Promise<unknown>; setHidden(hidden: boolean): Promise<void> }`.
  - The lock is `swk-store`, exclusive. Without `navigator.locks`, the worker owns the store right away.
  - A forwarder posts calls on the channel. The owner answers the caller and broadcasts `{ change }` and `{ status }` after every write. Every worker passes those to its page.
  - When a forwarder becomes owner, it runs its unanswered calls itself. Writes carry their own IDs, so a repeat changes nothing.
  - The page posts `hidden` on `visibilitychange`. A hidden owner finishes in-flight calls, closes the database, releases the lock, and queues for it again (it gets it straight back if no other tab is waiting).
- `<StoreBoot />` starts the client on mount and sets `window.__swkStore` to the module's exports.

- [ ] **Step 1: Write the failing unit tests.** In `tabs.test.ts` (node environment, a fake first-in-first-out `LockManager`, an in-memory channel bus, and one shared in-memory database):
  - With no Web Locks, the worker's role is `'owner'`.
  - A second worker is a `'forwarder'`. Its append gets `seq` 2, and both workers receive a `change` with `kind: 'append'`.
  - **Handover:** owner A receives B's forwarded append and is closed before it answers. B becomes owner and replays the call. `countUnsynced()` is 1, and the event has `seq` 1.
  - A hidden owner hands over: A owns and B waits. After `A.setHidden(true)`, B is `'owner'` and A is `'forwarder'`, and A's next append succeeds through B.

  In `client.test.ts`: an error from the worker comes back as a `StoreError` with the same code. Calls made before ready wait, and they reject with `'unavailable'` if the worker fails to start. With no `window`, `append` rejects with `'unavailable'`.
- [ ] **Step 2:** `npx vitest run src/store`. Expected: FAIL.
- [ ] **Step 3:** implement the worker entry (init sqlite, `openBackend`, `StoreCore.open`, `startOwnership`), the client, the hooks, and `StoreBoot`. The client spawns `new Worker(new URL('./worker/store.worker.ts', import.meta.url), { type: 'module', name: 'swk-store' })`.
- [ ] **Step 4:** run it again. Expected: PASS.
- [ ] **Step 5: Write the e2e tests** in `tests/e2e/store.spec.ts`, using `window.__swkStore`:
  - **Survives a reload** (all 6 projects): append a `lesson.step` and reload. `listUnsynced()` has 1 event with the same `id`.
  - **Chromium uses OPFS:** `getStatus()` includes `{ state: 'ready', backend: 'opfs', usingFallback: false }`.
  - **Forced fallback:** an init script sets `swk-store-force-backend` to `'indexeddb'`. Status shows `backend: 'indexeddb', usingFallback: true`, and an appended event survives a reload.
  - **Two tabs:** pages A and B in one context each append, and both see 2 events. B's `subscribe` listener got A's change. Close A, then B appends, and a new page C sees 3. No `pageerror` fires.
  - **Restart** (Chromium, `launchPersistentContext` in a fresh `/tmp/swk-store-profile-*` folder): append, close, relaunch, and 1 event is there.
  - **Offline** (Chromium): load `/`, wait for `PRECACHE_DONE`, go offline, and reload. Status is `'ready'`, and an append resolves.
- [ ] **Step 6:** `npm run build && npx playwright test store`. Expected: PASS (the OPFS, restart, and offline cases on Chromium projects only).
- [ ] **Step 7 (at the MVP, once a Vercel preview exists):** manual check on an iPhone (Safari, the installed app, and a private tab) and an Android phone in Chrome. From devtools, append, reload, and restart the browser. In the private tab, expect `usingFallback: true` and no error. Record the results here.
- [ ] **Step 8:** commit: `feat(store): worker, tab ownership, and client API`.

### Task 6: View extension point

**Files:** create `src/store/views/define.ts`, `src/store/views/index.ts`, `src/store/views/basics.ts`, `src/store/worker/view-cache.ts`, `src/store/worker/view-cache.test.ts`, and `src/store/views/types.test.ts`. Modify `client.ts`, `hooks.ts`, `index.ts`, `store.worker.ts`, `testing/fixtures.ts`, and `tests/e2e/store.spec.ts`.

**Interfaces:**
- Consumes: `StoreCore.visible()` and `version()` (Task 3), and `listLessonParams()` from `src/content/catalog.ts` (app-shell Task 4).
- Produces:

```ts
// views/define.ts
export interface LessonRef { course: string; unit: string; lesson: string }
export interface CatalogIndex { lessons: readonly LessonRef[] }        // path order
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
export const VIEWS = [summaryView] as const;          // Task 7 adds prefsView and lessonsView
export type ViewName = (typeof VIEWS)[number]['name'];
export type ViewResult<K extends ViewName> = ReturnType<Extract<(typeof VIEWS)[number], { name: K }>['compute']>;

// views/basics.ts
export interface SummaryView { events: number; lastAt: number | null }   // visible events
export const summaryView: ViewDef<'summary', SummaryView>;

// index.ts additions
export function query<K extends ViewName>(name: K): Promise<ViewResult<K>>;
export function useView<K extends ViewName>(name: K): ViewResult<K> | undefined;  // undefined until the first result; refreshes on every change
export function viewTimings(): Promise<Record<string, number>>;                    // ms of each view's last compute

// testing/fixtures.ts addition: the same filtering and sorting the worker uses
export function runView<R>(def: ViewDef<string, R>, events: readonly WireEvent[],
  ctx?: Partial<{ now: number; today: string; catalog: CatalogIndex }>): R;  // defaults: now 1767355200000, catalog FIXTURE_CATALOG
```

- The worker builds `catalog` once from `listLessonParams()`. A result is cached per view until `core.version()` changes or `localDay(now)` changes, and is computed on its first query after that. `ctx.view` shares the cache. A throwing `compute` rejects that query with `StoreError('view-failed')`, with the view name in the message, and leaves other views and writes working.

- [ ] **Step 1: Write the failing tests** in `view-cache.test.ts` (node environment):
  - A spy view queried twice computes once. After an append, the next query computes again (2 calls).
  - With the clock moved from 2026-01-01 23:59 to 2026-01-02 00:01 (UTC), the spy computes again and sees `ctx.today === '2026-01-02'`.
  - View B uses `ctx.view(A)`. Querying B, then A, computes A once.
  - Views that use each other reject with `'view-failed'`, and the message names both.
  - A throwing view rejects only its own query: another view resolves, and an append still works.
  - The spy receives no `reset` event, no hidden event, and no unknown type, in `(at, id)` order.
  - `summary` is `{ events: 0, lastAt: null }` when empty, and `{ events: 2, lastAt: <second event's at> }` after 2 events.
  - For 20 seeded event sets, `runView(summaryView, events)` equals the worker's query.

  In `types.test.ts`: `expectTypeOf(query('summary')).resolves.toEqualTypeOf<SummaryView>()`, and `// @ts-expect-error` on `query('nope')`.
- [ ] **Step 2:** `npx vitest run src/store`. Expected: FAIL.
- [ ] **Step 3:** implement the files, and add `query` and `viewTimings` to the call map.
- [ ] **Step 4:** add to `store.spec.ts`: after tab A appends, `query('summary')` in tab B returns `events: 1`.
- [ ] **Step 5:** `npx vitest run src/store && npm run typecheck && npm run build && npx playwright test store`. Expected: PASS.
- [ ] **Step 6:** commit: `feat(store): view extension point with lazy cached views`.

### Task 7: Lessons and prefs views

**Files:** create `src/store/views/lessons.ts` and `src/store/views/lessons.test.ts`. Modify `src/store/views/basics.ts` (add prefs), its test file `src/store/views/basics.test.ts`, `src/store/views/index.ts`, and `tests/e2e/store.spec.ts`.

**Interfaces:**
- Consumes: `defineView`, `runView`, `FIXTURE_CATALOG`, `ev` (Tasks 2 and 6).
- Produces (`VIEWS` becomes `[summaryView, prefsView, lessonsView]`):

```ts
export type LessonStatus = 'not-started' | 'in-progress' | 'built';
export interface LessonState extends LessonRef {
  status: LessonStatus;
  builtBy: 'lesson' | 'diagnostic' | null;
  builtAt: number | null;
  lastStepId: string | null;      // latest lesson.step by (at, id)
  stepsSeen: string[];            // distinct step IDs in first-seen order; resume goes to the first step not in it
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
- A group's `next` is its in-progress lesson with the latest `lastTouchedAt`. If none, it's the first not-started lesson in path order, and otherwise `null`. `upNext` applies the same rule to the whole catalog, with `reason: 'resume'` or `'next'`.
- Events for lessons not in the catalog are ignored.
- `prefs.exampleLang` is the latest `pref.example_lang` by `(at, id)`, or `'pseudo'` if there is none.

- [ ] **Step 1: Write the failing tests** in `lessons.test.ts`, with `FIXTURE_CATALOG` and `runView`:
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
- [ ] **Step 2:** `npx vitest run src/store/views`. Expected: FAIL.
- [ ] **Step 3:** implement both views in one pass over the events each, and register them.
- [ ] **Step 4:** add to `store.spec.ts`: after a `lesson.step` on the stub lesson, `query('lessons')` gives `upNext` `{ lesson: 'collisions-and-load-factor', reason: 'resume' }`.
- [ ] **Step 5:** `npx vitest run src/store && npm run build && npx playwright test store`. Expected: PASS.
- [ ] **Step 6:** commit: `feat(store): lessons and prefs views`.

### Task 8: Export, import, reset, and clear

**Files:** create `src/store/transfer.ts`, `src/store/transfer.test.ts`, and `src/store/worker/reset.test.ts`. Modify `worker/core.ts`, `store.worker.ts`, `rpc.ts`, `client.ts`, `index.ts`, and `tests/e2e/store.spec.ts`.

**Interfaces:**
- Consumes: `StoreCore`, `parseWire`, the limits (Global constraints).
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
// index.ts additions (used by app-shell Task 8 and accounts)
export function exportAll(): Promise<Blob>;                     // application/json; every stored row, reset events included, no synced flag
export function importMerge(file: Blob): Promise<{ added: number }>;
export function reset(): Promise<void>;
export function clearDevice(): Promise<void>;
export { exportFileName };
```

- `importMerge`, in order: `file.size > IMPORT_MAX_BYTES` rejects `'too-large'` before reading. A parse failure is `'not-json'`. A `format` other than `'swekrunch-events'`, or `events` not an array, is `'wrong-format'`. `version > 1` is `'newer-version'`. More than `IMPORT_MAX_EVENTS` is `'too-large'`. Any event failing `parseWire` is `'invalid-events'` with `invalidCount`. Any rejection adds nothing. Otherwise it runs `merge(events, 'import')`, so imported events push on the next sync.
- `reset()` when `signed_in` is `'1'`: the cutoff covers every device in `events`, plus this one. Each device's value is the maximum of its highest stored `seq` and every earlier reset's cutoff, and for this device also `last_seq`. Append the `reset` event with the caller's ID, delete the covered rows that aren't `reset` events, and emit `kind: 'reset'`. When not signed in, `reset()` calls `clearDevice()`.
- `clearDevice()`: in one transaction, delete every event and every meta key, then write a new `device`, `last_seq` 0, and `last_clear` set to the token. A repeat with the same token is skipped. It emits `kind: 'clear'`.

- [ ] **Step 1: Write the failing tests.** In `transfer.test.ts`:
  - `parseExport(JSON.stringify(buildExport(rows, 'dev-a', now)))` deep-equals 3 fixture rows.
  - `exportFileName(Date.UTC(2026, 11, 13, 12), 'UTC')` is `'swekrunch-progress-2026-12-13.json'`.
  - Malformed files: `'not json {'` gives `'not-json'`. `'{"hello":1}'` and `'[]'` give `'wrong-format'`. `version: 2` gives `'newer-version'`. 3 good events plus one with `seq: -1` and one with `day: '2026-13-40'` give `'invalid-events'` with `invalidCount: 2`. 50,001 events give `'too-large'`.

  In `reset.test.ts` (node environment, through the worker's method handlers):
  - A fake Blob with `size: 26214401` rejects `'too-large'`, and its `text()` spy is never called.
  - After an `'invalid-events'` rejection, `countUnsynced()` is unchanged.
  - Importing the same file twice gives `{ added: 3 }`, then `{ added: 0 }`.
  - **Order doesn't matter** (seeds 1 to 50): two fresh cores import A then B, and B then A. Their `lessons` and `summary` results are equal, and so are the sets of row IDs.
  - **Signed out:** with 3 events, `reset()` leaves `allRows()` empty and gives a new `deviceId`. The next append has `seq` 1, and the change is `'clear'`.
  - An export made before a signed-out reset imports back to `summary.events === 3`.
  - **Signed in:** `setSignedIn(true)`, 3 own events, and merged `dev-b` events with `seq` 1 and 2. After `reset()`, `allRows()` holds only the reset event, with `cutoff` `{ [own]: 3, 'dev-b': 2 }` and `seq` 4. The next append has `seq` 5, and `summary.events` is 1.
  - Merging those `dev-b` events again gives `added: 2`, and `summary.events` stays 1.
  - A `dev-c` event with `seq` 1, merged after the reset, is visible.
  - A merged reset `{ [own]: 2 }` with an `at` in 2030 hides own `seq` 1 and 2. Own `seq` 3 with an `at` in 2026 stays visible.
- [ ] **Step 2:** `npx vitest run src/store`. Expected: FAIL.
- [ ] **Step 3:** implement `transfer.ts` and the core, worker, and client additions. Reset and clear IDs are made on the calling thread, like event IDs.
- [ ] **Step 4:** add to `store.spec.ts`:
  - After 2 appends, `exportAll()` text parses to 2 events.
  - That Blob imported into a fresh context gives `{ added: 2 }` and an equal `lessons` result.
  - Importing `'{"x":1}'` rejects with `name: 'ImportError'` and `reason: 'wrong-format'`, and `summary.events` stays 0.
  - A signed-out `reset()` leaves `summary.events` at 0 after a reload.
- [ ] **Step 5:** `npx vitest run src/store && npm run build && npx playwright test store`. Expected: PASS.
- [ ] **Step 6:** commit: `feat(store): export, import, and reset with merge property tests`.

### Task 9: Performance check

**Files:** create `src/store/worker/perf.test.ts` and `tests/e2e/store-perf.spec.ts`. Modify `src/store/testing/fixtures.ts`.

**Interfaces:**
- Produces: `makeLoad(count: number, seed: number): WireEvent[]`. It's deterministic, uses 2 devices, and spreads `at` over 120 days. The mix is about 60% `lesson.step`, 15% `active`, 10% `lesson.check`, 5% `review.item`, 5% `quiz.answer`, and 5% split over `lesson.done`, `lesson.puzzle`, `lesson.probe`, and `heuristic.saved`. Lessons cycle over the catalog plus 30 IDs not in it. One `reset` at the midpoint covers the first 10% of `dev-a`.

- [ ] **Step 1: Write the failing tests:**
  - `makeLoad(10000, 1)` has 10,000 events, and calling it twice gives the same JSON.
  - `perf.test.ts` (node environment): load 10,000 into a core and warm up once. Then 5 rounds of "append one event, query every view in `VIEWS`". The median of each round's summed compute time is under 50 ms.
  - `store-perf.spec.ts` (the `phone` project, Chromium only): set CDP `Emulation.setCPUThrottlingRate` to `{ rate: 4 }`, `importMerge` the `makeLoad(10000, 1)` file, append one event, query every view name, and expect the sum of `viewTimings()` to be under 50 ms. It iterates over every registered view, so views that Lessons adds later are covered too.
- [ ] **Step 2:** `npx vitest run src/store/worker/perf.test.ts`. Expected: FAIL, `makeLoad` missing.
- [ ] **Step 3:** implement `makeLoad`. If a time limit fails, profile the slowest view first.
- [ ] **Step 4:** `npx vitest run src/store && npm run build && npx playwright test store-perf --project=phone`. Expected: PASS.
- [ ] **Step 5 (at the MVP, once a Vercel preview exists):** manual check on a mid-range Android phone (about 4 GB of RAM, 2021 or newer): run the same import and timings from remote devtools 3 times, and record the median here. If it's over 50 ms, record it and ask the user before changing the target or the code.
- [ ] **Step 6:** `npm run verify`. Expected: PASS.
- [ ] **Step 7:** commit: `test(store): 10,000-event performance check`.

## Tracker

- [ ] Task 1: Event schema, IDs, and days
- [ ] Task 2: Event order, reset visibility, and fixtures
- [ ] Task 3: SQLite core and migrations
- [ ] Task 4: Storage backends and fallback
- [ ] Task 5: Worker, tab ownership, and client API
- [ ] Task 6: View extension point
- [ ] Task 7: Lessons and prefs views
- [ ] Task 8: Export, import, reset, and clear
- [ ] Task 9: Performance check
