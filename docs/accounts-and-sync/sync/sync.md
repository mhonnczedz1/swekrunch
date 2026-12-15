# Sync

Part of **Accounts and sync**. Keeps a signed-in learner's devices in step by merging their event logs. Nothing is ever overwritten. Depends on `foundation/local-store` (events, the merge rule, reset) and `accounts` (sessions, the server database adapter, guards, rate limits, the account page).

**Plan approval:** approved by the lead as proxy (2026-12-15), with all 14 open decisions at the recommendations. Store changes S1 and S2 belong to Foundation (landing in local-store Task 10); do not touch `src/store`. Until they land, the 10k plus 10k merge test measures against the current rebuild and carries a documented budget note.
**Status display mockup approval:** pending (the user).

## Spec

### When it runs (signed in only)

- On app start (once the store is ready and the page is idle), a few seconds after a lesson, review session, quiz, or mock finishes, right after a reset, every 5 minutes while the app is visible, when the device comes back online, when the app becomes visible after more than 5 minutes, and from "Sync now" on the account page. **(my call)**
- Offline, events wait locally (`synced = 0`) and nothing is tried until the `online` event.
- **Never signed in means no request at all.** Sync starts only when the accounts hint (`swk-account` in `localStorage`) says signed in with `session: 'ok'`. Signed out, or with an expired session, no scheduler exists and nothing calls `/api/*`.
- **Never blocks the UI.** Every step is an `await` on `fetch` or on the store worker. The page checks only the outer shape of a response; events are validated inside the worker's merge. Merges go to the worker in chunks of 200 with a yield between them. Sync never runs during the first paint, and nothing in the app waits for it.
- **One tab at a time.** Each run takes the Web Lock `swk-sync` with `ifAvailable`; a tab that can't get it skips the run, because another tab is syncing. Without Web Locks, runs go ahead (they're idempotent).

### What syncs

- Every event in the local log, as stored: `id`, `device`, `seq`, `type`, `payload`, `at`, `day`. Unknown types (from a newer app version) sync too, so no device loses another's events. Behavioral stories sync, because they are the learner's progress (see `docs/overview.md`). Voice recordings never become events and never leave the device.
- Nothing else identifies the learner. The request has no device name, user agent, or user ID (the session decides the account). The server stores no IP address, receive time, or username with events, and never logs a payload.

### Protocol

One endpoint, `POST /api/sync`, with the session cookie, the accounts guards (`Origin`, `Content-Type: application/json`, size), and `Cache-Control: no-store` on every response:

```
request  { cursor: string | null, events: [ up to 500 unsynced events, at most 1 MiB in total ] }
response { accepted: [ event IDs ],
           rejected: [ { id, code: 'invalid' | 'seq-taken' } ],
           full: boolean,
           events: [ account events after the cursor ],
           cursor: string,
           more: boolean }
```

- **Push.** The server checks each event with the store's own `parseWire` and the 16 KB payload limit. Then, per event:
  - invalid: `rejected` with `invalid`
  - its `seq` is covered by the account's reset cutoff for its device (and it isn't a `reset`): `accepted`, but not stored, so a stale device can't bring covered events back
  - its `id` is already stored for this account: `accepted` (a retry)
  - its `(device, seq)` is already stored under another `id`: `rejected` with `seq-taken`
  - otherwise stored with the account's next sequence number, and `accepted`
- **Accepted means the server has it, or chose to drop it.** The client marks `accepted` and `rejected` IDs as synced, so neither is sent again, and counts the rejected ones for the status display. Their data stays on the device.
- **Pull.** In the same response, the server returns the account's events with a sequence number after `cursor`, in sequence order, up to 1,000 events or about 900 KB, and `more: true` when there may be more. Events stored by this same request are skipped (the device already has them), but the cursor still moves past them. The client merges what it gets with `mergeEvents` (stored as synced), saves the cursor, and calls again while it still has unsynced events or `more` is true.
- **The cursor** is the decimal string of the last sequence number the client has seen (`"0"` before the first). It's opaque to the client and kept per account in the store's meta as `ext.sync.cursor.<userId>`, so signing in to another account starts from the beginning. A cursor past the account's last sequence number (a restored database) starts again from `"0"`.
- **Retries are always safe.** Sending the same events twice changes nothing, and losing a response only means the next request repeats the push and the pull.
- **A new device** pulls everything, page by page, on its first sync.

### Server data

Server migration 2, `sync`, after accounts' migration 1:

```sql
CREATE TABLE events (
  user_id TEXT NOT NULL,
  sseq    INTEGER NOT NULL,          -- per-account order, assigned when stored
  id      TEXT NOT NULL,             -- the event's UUID v7
  device  TEXT NOT NULL,
  seq     INTEGER NOT NULL,
  type    TEXT NOT NULL,
  payload TEXT NOT NULL,             -- the validated payload as JSON
  at      INTEGER NOT NULL,
  day     TEXT NOT NULL,
  bytes   INTEGER NOT NULL,          -- UTF-8 length of payload
  PRIMARY KEY (user_id, id),
  UNIQUE (user_id, sseq),
  UNIQUE (user_id, device, seq)
) STRICT, WITHOUT ROWID;
CREATE TABLE sync_cutoffs (           -- the account's effective reset cutoff
  user_id TEXT NOT NULL,
  device  TEXT NOT NULL,
  seq     INTEGER NOT NULL,
  PRIMARY KEY (user_id, device)
) STRICT;
CREATE TABLE sync_state (
  user_id     TEXT PRIMARY KEY,
  next_sseq   INTEGER NOT NULL,       -- the next sequence number to hand out
  event_count INTEGER NOT NULL,
  event_bytes INTEGER NOT NULL
) STRICT;
```

- `UNIQUE (user_id, sseq)` makes the push optimistic: two pushes for one account at once can't take the same numbers, and the loser re-reads and tries again (up to 3 times). SQLite's single writer means numbers commit in order, so a pull never sees number 10 before number 9. Another `Db` implementation must keep that property.
- Every insert runs as `INSERT ... SELECT ... WHERE EXISTS (SELECT 1 FROM users WHERE id = ?)`, so a push racing with "Delete account" stores nothing for a deleted user.
- All three tables go into `ACCOUNT_DATA_TABLES`, so deleting the account deletes them in the same batch, along with the `sync:user:<id>` rate-limit rows.
- `users.last_sync_at` is set on a successful sync, at most once every 5 minutes per account (a conditional update), so `GET /api/account/me` can show it.

### Limits and rate limits (my call)

| Limit | Value | Over it |
| --- | --- | --- |
| Request body | 1 MiB | 413 `too-large`; the client halves its push and tries again |
| Events per push | 500 | 400 `invalid` |
| Event payload | 16 KB (as in the store) | that event is `rejected` with `invalid` |
| Events per pull page | 1,000, or about 900 KB | `more: true` |
| Events per account | 50,000 (the store's import limit) | `full: true`: new events aren't stored and stay unsynced; pulls still work |
| Payload bytes per account | 25 MB (the store's import limit) | `full: true`, the same way |
| Devices in the account's reset cutoff | 1,000 | that `reset` is `rejected` with `invalid` |
| Requests per account | 300 per 15 minutes, fixed window, counted before any work | 429 `rate-limited` with `Retry-After` |

- `reset` events are always accepted while the account is full, because they free space.
- The request limit replaces the earlier "60 syncs per hour": the first sync of a full account takes about 150 requests (100 pushes of 500 and 50 pulls of 1,000). Normal use is under 30 requests an hour.
- A request with no valid session gets 401 before any rate limit or events query, so unauthenticated calls cost one session lookup at most.

### Reset: its own path, never `append`

- Reset is the store's: `reset()` writes the `reset` event through its own path (`AppendableType` excludes it), with a cutoff of the highest `seq` this device has seen from every device. Sync never writes or edits a `reset` event, and never calls `append` for one. It only pushes what `listUnsynced()` returns and merges what it pulls.
- **Propagates account-wide.** A `reset` change in the store triggers a sync at once. On the server, a stored `reset` raises `sync_cutoffs` to the per-device maximum, deletes the account's covered events that aren't `reset` events (freeing space), and updates the counts, all in the push's batch. `reset` events are never deleted, so every device, including one that joins later, gets them.
- **Not resurrected.** A covered event pushed again later (a lost response, a device that switched accounts, a stale device) is accepted and dropped. A new device never receives covered events, because they're gone from the server.
- **Not replayed against new work.** Cutoffs are per device `seq`, never clocks, so merging the same reset again, late, or in any order hides exactly the same events. Work a device did that the resetting device hadn't seen stays visible (the store's rule). A server-wide cutoff would be worse: it could hide work an offline device did after the reset was pressed.
- **Best effort before a reset.** `syncBeforeReset()` (for the settings page) runs one sync, with a 5-second limit, when signed in and online, so the reset covers other devices' latest synced work. It resolves either way and never blocks the reset.

### Conflict rules

- **Append-only.** The server and every device keep a union of events by `id`. Nothing is updated in place, so a merge can only add.
- **Deterministic.** Every view is a pure function of the visible events, ordered by `(at, id)`, so any arrival order gives the same result. Full-replacement events (`story.saved`, `research.saved`) and preferences take the latest by `(at, id)`; a `story.deleted` competes by the same order. A wrong clock can only move its own events in that order.
- **`(device, seq)` clashes** are rejected on both sides (the store does the same in `merge`), so a reset cutoff always means the same events everywhere.
- **The streak** is never stored or synced as a number. It's derived from the merged events' `day` fields, so devices share one streak. A day counted on either device counts once. A merge can only add days (only a reset removes them), so syncing never lowers the streak. Active time on one `day` adds up across devices (the streak feature's call; recommended). The "Day 5" tick plays only on the finish screen of the device where the day newly counted; a merge that fills a day in shows no celebration.

### Signing in on a device that already has progress

- Accounts calls `setSignedIn(true, userId)`. For a different account than last time, the store marks every local event unsynced. The next sync pushes them in pages of 500 and pulls the account's events in pages of 1,000. Nothing is lost on either side. The account page says "Progress on this device will be added to your account."
- **Merge cost.** Today, `StoreCore.merge` rebuilds `visible()` from `allRows()` (re-parsing and re-sorting every row) whenever it adds anything. Measured while planning, in Node on the dev machine, merging 1,000-event pages into a store of 10,000 to 20,000 events took about 0.2 to 0.5 s per page, mostly that rebuild (`allRows()` alone took 0.2 to 0.6 s). On a mid-range phone that is several seconds of a busy worker during a first sync, against the local-store Task 10 budget of 10 ms per append round in Node (25 ms in the browser, 50 ms on a phone).
- **Budget (my call):** with `makeLoad(10000, 1)` in the store, one `mergeEvents` call of 200 events plus refreshing every view takes under 40 ms (median, Node), and the Task 10 append round is still under 10 ms afterwards. Meeting it needs the store's merge to insert new visible events into the sorted list (as `append` already does) and rebuild only when the batch holds a `reset`. That change is store hand-off S1 below.

### The device's real storage, never an empty stand-in

- Sync runs only when the store reports `state: 'ready'`. In `starting` or `error` (for example `unavailable`, when another tab still holds the OPFS files), it waits and shows "This device's storage isn't ready, so sync is paused."
- The store must never open an empty fallback when OPFS already held this device's data (store hand-off S2): otherwise a signed-in device would show an empty path, and its real progress would sit unsynced in OPFS. With a fallback the store chose honestly (OPFS never worked here, or Safari private mode), sync runs normally, and the status says the browser uses temporary storage, so the account keeps the copy.

### Status display (needs the mockup first)

Fills the account page's `<SyncStatusSlot />`. One status line, plus "Sync now":

| State | Line |
| --- | --- |
| synced | "Synced just now" / "Last synced 12 minutes ago" |
| waiting | adds "3 changes waiting to sync" |
| syncing | "Syncing" (first sync after sign-in: "Adding this device's progress to your account") |
| offline | "Offline. Changes sync when you're back online." |
| retrying | "Couldn't reach the server. Trying again in 2 minutes." / rate limited: "Synced too often. Trying again in 4 minutes." |
| session expired | "Your session ended. Sign in again to keep syncing." (the account page's expired view takes over) |
| unavailable | "Sync isn't available right now." |
| account full | "Your account is full. New progress stays on this device." |
| rejected | "2 changes couldn't be added to your account. They stay on this device." |
| storage not ready | "This device's storage isn't ready, so sync is paused." |
| temporary storage | adds "This browser is using temporary storage. Your account keeps a copy." |

- "Sync now" is disabled offline, while syncing, and during a `Retry-After`. Errors are plain words, never codes.
- The relative time updates once a minute; the line text itself doesn't animate.
- Other tabs and reloads show the last result through `localStorage` key `swk-sync` (`{ userId, lastSyncAt }`, no secret, cleared on sign-out).

### Edge cases

- **A wrong device clock** can affect which edit of a story or checklist wins, that device's due dates, and its streak days. It can't hide or wipe progress, because resets use per-device counters.
- **Deleting the account** deletes the server events, cutoffs, and counts. Devices keep their local copy and stop syncing.
- **An expired session** (401) calls `markSessionExpired()` and stops sync until the learner signs in again. Local work keeps going, and nothing retries the dead session.
- **Signing out, or "Sign out and clear"** stops the scheduler before the store is touched. A run in progress stops after its current step and doesn't merge or save a cursor for an account that's no longer signed in.
- **Switching accounts on one device** pushes the whole local log to the new account (the store's rule).
- **The `memory` fallback** loses its cursor on reload, so it pulls the whole account again each time. Accepted.

## Acceptance

- Two-device tests (two Playwright browser contexts, one account): both finish different lessons offline, come online, and end with the same derived state. A reset on one reaches the other and isn't undone by the other's stale pushes.
- A property test: any interleaving of appends, pushes, pulls, resets, dropped requests, and dropped responses across three devices ends with the same derived state on every device, equal to the views of the union, with no duplicates or gaps on the server.
- Killing the network mid-sync and retrying leaves no duplicates or gaps.
- The sign-in merge meets the budget above, and the UI stays responsive during a first sync.
- Never signed in: zero requests to `/api/*`, even with timers, online, and visibility events.

## Motion

Kept minimal: a small syncing indicator (opacity only, using the design-system motion tokens) and a fade when the status line changes. Text being read and "Sync now" stay still. Reduced motion: the indicator is static and the line swaps without a fade. Prototyped in the mockup and approved with it. Before the PR, run `find-animation-opportunities` on the feature and settle what it finds.

## Left to the builder (settled in planning)

- **Backoff:** 30 s, 1, 2, 4, 8, 16, then every 30 minutes, with plus or minus 20% jitter, reset by a success, the `online` event, or "Sync now". A 429 waits for `Retry-After` instead.
- **Indexes:** the table keys above cover every query (`(user_id, sseq)` for pulls, `(user_id, id)` and `(user_id, device, seq)` for pushes).
- **Background scheduling:** `setTimeout` chains (no `setInterval`), paused while hidden, and no Background Sync API (it needs the service worker and isn't in Safari).

## Implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking. One reviewer subagent per task checks spec and quality together (`CLAUDE.md`).

**Goal:** a signed-in learner's devices converge on the same progress through `POST /api/sync`, with idempotent pushes, cursor pulls, resets that can't be undone by stale devices, a status line on the account page, and zero requests for anyone who never signs in.

**Architecture:** shared pure request and response schemas in `src/sync/`. On the server, a pure classifier and a repository over accounts' `Db` adapter in `src/server/sync/`, one handler, and a one-line route. On the client, in `src/features/sync/`: a transport, a single-run engine that talks to the store through a narrow port, a scheduler that owns the triggers, backoff, and gating, a status model, a boot component, and the status view. The engine and scheduler take every dependency as an argument, so Node tests run real `StoreCore` devices against the real handler on a temp `file:` database, in-process.

**Tech stack:** what's on `main` plus accounts' `@libsql/client`. No new dependencies.

**Spec:** this document, plus `accounts-and-sync/accounts`, `foundation/local-store`, `foundation/design-system`, `docs/overview.md`, and `CLAUDE.md`.

### Needs

| Before | Needs on `main` (or on this branch) |
| --- | --- |
| Phase 1 | accounts Phase 1 (PR 1): `Db`, `SERVER_MIGRATIONS`, `ACCOUNT_DATA_TABLES`, `requireSession`, `readJson`, `rateLimit`, `LIMITS`, `logEvent`, the route wrapper, the test harness (`makeDeps`, `call`), and the Playwright `webServer.env` |
| Phase 2 | accounts Phase 2 Tasks 2, 3, and 5 (`getAccount`, `onAccountChange`, `markSessionExpired`, `ensureLinked`, `<SyncStatusSlot />`); local-store Tasks 9 and 10 (`reset`, `clearDevice`, `makeLoad`); store hand-offs S1 and S2; design-system Tasks 3 to 10 and 12 (for Task 8 only) |

**Store hand-offs** (`src/store` belongs to Foundation; the lead routes these, see Open decisions 5 and 6):

- **S1, incremental merge.** `StoreCore.merge` keeps the events it adds that are visible under the current cutoff, sorts them, and merges them into a copy of `visibleList` (one linear pass), instead of `visibleEvents(allRows())`. It rebuilds from `allRows()` only when the batch added a `reset`. Tests: the existing "in-memory view matches the table" property still passes, now also over merges in chunks of 1 to 300; a new `src/store/worker/merge-perf.test.ts` holds the budget from the spec; and, as in local-store Task 10 Step 4, putting the full rebuild back makes it fail.
- **S2, no empty stand-in for OPFS.** After the first `ready` with `backend: 'opfs'`, the page sets `localStorage` `swk-store-opfs` to `'1'` and sends `opfsUsed` in the worker's `init` message. When `opfsUsed` is true and `force` isn't set, any OPFS failure (not only `NoModificationAllowedError`) rejects with `StoreError('unavailable')` instead of falling back. Tests in `backend.test.ts` (an `UnknownError` with `opfsUsed` gives `unavailable` and never calls `openSnapshots`; without it, the old fallback) and `client.test.ts` (the marker and the `init` field).

### Global constraints

- Everything in accounts' Global constraints applies: the npm registry prefix on every `npm` and `npx` command (every command below has it), local libSQL or the in-process harness only, no hosted database, outside account, secret, or deploy, no email, no analytics or third-party scripts, and nothing waits on an account.
- **Boundaries.** Server code in `src/server/**` and `app/api/**` only. `src/sync/` is shared and pure (Zod only). The server may import exactly `@/store/events` (pure: Zod, `uuid`, and `./errors`) for `parseWire` and the limits, through one ESLint exception; nothing else from `@/store`. `src/features/sync/` never imports `@/server`.
- **Every server query is scoped.** Each SQL statement in `src/server/sync/` that touches `events`, `sync_cutoffs`, or `sync_state` has `user_id = ?`, bound to the session's user ID, never to anything from the body. A test checks it (Phase 1 Task 4).
- **The store port.** The engine uses only `deviceId`, `listUnsynced`, `countUnsynced`, `markSynced`, `mergeEvents`, `getMeta`, and `setMeta` (`ext.sync.*` keys), plus `getStatus`, `onStatus`, and `subscribe` in the scheduler. Never `append`, `reset`, `clearDevice`, or `setSignedIn` (accounts' `ensureLinked` does the linking).
- Server tests begin with `// @vitest-environment node` and use accounts' harness. Client engine tests that run devices use `StoreCore` over in-memory SQLite in the node environment, as the store's own tests do.
- Playwright runs against the production build on this worktree's port (`portsFor(process.cwd()).app`, 4150 here, 4173 in CI), with accounts' `webServer.env`. Each test makes its own user. Screenshots and other output go to `/tmp/swk-shots`, never the repo.
- **Commits:** implementers leave their work uncommitted. The controller commits each task with the message in its last step, after `git status` shows nothing from `.data/`, `.env.local`, `test-results/`, `playwright-report/`, `.next/`, or `/tmp`. Tracker ticks are made in this doc as tasks finish and committed only with the last commit of each phase.
- Each phase ends with a rebase on `origin/main`, `npm run verify`, a push, and a PR from `feature/accounts-and-sync`. The lead runs the security pass below before merging. Phase 1 can open as soon as accounts PR 1 is merged, even while accounts Phase 2 waits on the design system; anything else on the branch that isn't on `main` goes into that PR too, so say so in its body.

### Review focus

1. **Stale device after a reset:** covered events pushed again are accepted and not stored; a new device pulls no covered events; later work from the stale device stays (Phase 1 Task 4, Phase 2 Tasks 6 and 10).
2. **Two pushes for one account at once,** and a push racing "Delete account": no duplicate or skipped sequence numbers, and nothing left for a deleted user (Phase 1 Task 4).
3. **Lost responses:** the server applied the push, the client never heard; the retry adds nothing and the cursor ends in the same place (Phase 2 Tasks 3, 6, and 10).
4. **Never signed in, or session expired:** zero `/api` requests over 30 fake minutes with online, offline, visibility, and store change events (Phase 2 Tasks 5 and 10).
5. **First sync on a device with 10,000 events into an account with 10,000:** the merge budget holds and the page stays responsive (Phase 2 Tasks 4 and 10).
6. **The store not ready, or a fallback:** no request while `starting` or `error`; with a forced fallback, sync works and says so (Phase 2 Tasks 5 and 10).

### File structure

```
src/sync/protocol.ts                     SYNC_LIMITS, Cursor, SyncRequest, SyncResponse (shared, pure)
src/server/sync/migration.ts             SYNC_MIGRATION (server migration 2), SYNC_TABLES
src/server/sync/classify.ts              validation and per-event classification (pure)
src/server/sync/repo.ts                  push and pull queries
src/server/sync/handler.ts               syncHandler
src/server/sync/*.test.ts                tests, including the query-scope check
app/api/sync/route.ts                    POST only
src/features/sync/api.ts                 createSyncTransport
src/features/sync/engine.ts              runSync: one push and pull run
src/features/sync/scheduler.ts           createSyncScheduler: triggers, backoff, gating
src/features/sync/status.ts              SyncStatus, describeStatus, the swk-sync hint, useSyncStatus
src/features/sync/sync-boot.tsx          <SyncBoot />, window.__swkSync, syncBeforeReset
src/features/sync/sync-status.tsx        the slot's content
src/features/sync/sync-status.module.css
src/features/sync/testing/devices.ts     in-process devices and server for the Node tests
tests/e2e/sync-api.spec.ts               HTTP checks
tests/e2e/sync.spec.ts                   two-device and status suites
tests/e2e/sync-helpers.ts                sign a context in, seed an account, count requests
docs/design/explorations/17-sync-status.html   the mockup (16 to 19 are this feature's numbers)
```

Modified: `src/server/db/migrations.ts` (append migration 2, extend `ACCOUNT_DATA_TABLES`), `src/server/accounts/rate-limit.ts` (`LIMITS.syncUser`), `src/server/accounts/handlers.ts` (delete the `sync:user:<id>` rows), `src/accounts/schema.ts` (only if the route wrapper needs a new error code), `eslint.config.mjs`, `app/layout.tsx` (mount `<SyncBoot />`), and accounts' `sync-status-slot.tsx`.

## Phase 1: the server endpoint (PR 3)

### Task 1: Shared protocol and the import boundary

**Files:** create `src/sync/protocol.ts`, `src/sync/protocol.test.ts`, and extend `src/server/lint-boundary.test.ts`. Modify `eslint.config.mjs`.

**Interfaces:**

```ts
export const SYNC_LIMITS = {
  requestMaxBytes: 1_048_576, pushMaxEvents: 500, pushTargetBytes: 900_000,
  pullMaxEvents: 1000, pullMaxBytes: 900_000,
  accountMaxEvents: 50_000, accountMaxBytes: 26_214_400, accountMaxDevices: 1000,
} as const;
export const Cursor: z.ZodType<string>;          // /^(0|[1-9]\d{0,14})$/
export const SyncRequest: z.ZodType<{ cursor: string | null; events: unknown[] }>;   // strict, events max 500
export const RejectedEvent: z.ZodType<{ id: string; code: 'invalid' | 'seq-taken' }>;
export const SyncResponse: z.ZodType<{ accepted: string[]; rejected: RejectedEvent[]; full: boolean;
  events: unknown[]; cursor: string; more: boolean }>;   // not strict, so a newer server can add keys
export type SyncRequestBody = z.infer<typeof SyncRequest>;
export type SyncResponseBody = z.infer<typeof SyncResponse>;
```

- [ ] **Step 1: Write the failing tests.** `SyncRequest` accepts `{ cursor: null, events: [] }` and `{ cursor: '42', events: [{}] }`. It rejects 501 events, a `cursor` of `'-1'`, `'01'`, `'1e3'`, or 16 digits, and an extra `userId` or `device` key. `SyncResponse` keeps working with an extra key. In `lint-boundary.test.ts`: `@/store/events` is allowed from `src/server/sync/classify.ts`, `@/store` and `@/store/worker/core` are still blocked there, `@/sync/protocol` is allowed from `src/server/sync/handler.ts` and `src/features/sync/api.ts`, and `node:crypto` is blocked in `src/sync/protocol.ts`.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/sync src/server/lint-boundary.test.ts`. Expected: FAIL.
- [ ] **Step 3:** implement, and add the one ESLint exception.
- [ ] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run lint`. Expected: PASS.
- [ ] **Step 5 (controller):** commit `feat(sync): shared sync protocol and the server import boundary`.

### Task 2: Migration 2 and deleting with the account

**Files:** create `src/server/sync/migration.ts`, `src/server/sync/migration.test.ts`. Modify `src/server/db/migrations.ts`, `src/server/accounts/rate-limit.ts`, `src/server/accounts/handlers.ts`, and accounts' `handlers.manage.test.ts`.

**Interfaces:**

```ts
export const SYNC_TABLES = ['events', 'sync_cutoffs', 'sync_state'] as const;
export const SYNC_MIGRATION: ServerMigration;   // { version: 2, name: 'sync', statements: [the Server data SQL] }
// rate-limit.ts
LIMITS.syncUser = { limit: 300, windowMs: 15 * 60_000 };   // key "sync:user:<id>"
```

- [ ] **Step 1: Write the failing tests** (temp `file:` database):
  - A new database migrates to version 2 with the three tables; a database at version 1 with users in it migrates to 2 and keeps them.
  - Accounts' "every table with a `user_id` column is in `ACCOUNT_DATA_TABLES`" test passes with the three tables (and failed before they were listed).
  - `events` rejects a second row with the same `(user_id, id)`, the same `(user_id, sseq)`, or the same `(user_id, device, seq)`, and accepts the same `id` for another user.
  - In `handlers.manage.test.ts`: after a user has rows in all three tables and a `sync:user:<id>` rate-limit row, "Delete account" leaves none of them, and another user's rows are untouched.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/server`. Expected: FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** run it again. Expected: PASS.
- [ ] **Step 5 (controller):** commit `feat(sync): events tables as server migration 2, deleted with the account`.

### Task 3: Classifying a push (pure)

**Files:** create `src/server/sync/classify.ts`, `classify.test.ts`.

**Interfaces:**

```ts
export interface ValidEvent extends WireEvent { json: string; bytes: number }    // payload JSON as stored
export interface Classified {
  candidates: ValidEvent[];          // in request order, first copy of each id, resets included
  coveredIds: string[];              // accepted but not stored
  rejected: { id: string; code: 'invalid' | 'seq-taken' }[];
  cutoff: Record<string, number>;    // the account's cutoff raised by the batch's resets
}
export function classify(raw: readonly unknown[], cutoff: Readonly<Record<string, number>>,
  limits?: { maxDevices: number }): Classified;
```

- Each item goes through `parseWire` and the 16 KB payload check; a failure is `invalid` (an item without a string `id` is skipped, since it can't be answered). `reset` payloads raise the cutoff first, so events in the same batch that a new reset covers are covered too. A reset that would take the cutoff past `maxDevices` devices is `invalid`. A second event in the batch with the `(device, seq)` of an earlier one but another `id` is `seq-taken`.

- [ ] **Step 1: Write the failing tests:**
  - A valid `lesson.done`, an unknown type `future.thing`, and an event with `seq: 0` give two candidates and one `invalid`.
  - A 16,385-byte `story.saved` payload is `invalid`.
  - With cutoff `{ a: 5 }`: `a`'s `seq` 5 is covered, 6 is a candidate, and `b`'s `seq` 1 is a candidate.
  - A batch with `a` seq 1 to 3 and a reset `{ a: 2 }` (from `b`) gives covered seq 1 and 2, candidates seq 3 and the reset, and `cutoff` `{ a: 2 }`. The same batch in reverse order gives the same result.
  - A reset is never covered, even when its own device and `seq` fall under the cutoff.
  - The same `id` twice gives one candidate. Two ids with one `(device, seq)` give one candidate and one `seq-taken`.
  - A reset whose cutoff lists 1,001 devices is `invalid`; with 1,000 it passes.
  - A device named `__proto__` in a cutoff is kept as data (the store's `cutoffFrom` rule).
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/server/sync/classify.test.ts`. Expected: FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** run it again. Expected: PASS.
- [ ] **Step 5 (controller):** commit `feat(sync): classify pushed events against validity and the reset cutoff`.

### Task 4: Push and pull queries

**Files:** create `src/server/sync/repo.ts`, `repo.test.ts`, `scope.test.ts`.

**Interfaces:**

```ts
export interface PushResult { accepted: string[]; rejected: RejectedEvent[]; full: boolean; storedIds: ReadonlySet<string> }
export function push(db: Db, userId: string, events: readonly unknown[], now: number): Promise<PushResult>;
export function pull(db: Db, userId: string, cursor: string | null, skip: ReadonlySet<string>):
  Promise<{ events: WireEvent[]; cursor: string; more: boolean }>;
```

- **push:** read `sync_state` (created on first use with the `WHERE EXISTS` guard) and `sync_cutoffs`, `classify`, then look up which candidate `id`s and `(device, seq)` pairs are already stored for this user (in chunks of 100 arguments). Existing `id`: accepted. Clash: `seq-taken`. If the new non-reset events would pass either account cap, they're left out of `accepted` and `full` is true. Then one `batch`: the inserts with `sseq` from `next_sseq` up, the cutoff upserts (`MAX`), the deletes of newly covered non-reset events, the `sync_state` update (counts recomputed from `events` when anything was deleted), and `UPDATE users SET last_sync_at = ? WHERE id = ? AND (last_sync_at IS NULL OR last_sync_at < ? - 300000)`. A unique-constraint failure on `sseq` means another push won: re-read and retry, up to 3 times, then throw.
- **pull:** `SELECT ... FROM events WHERE user_id = ? AND sseq > ? ORDER BY sseq LIMIT 1001`. A cursor past `next_sseq - 1` counts as `"0"`. Take rows until 1,000 or `pullMaxBytes`, skip any in `skip` (but move the cursor past them), and set `more` when rows were left.

- [ ] **Step 1: Write the failing tests** (temp `file:` database, migrated, two users made through the harness):
  - Pushing 3 events gives 3 accepted with `sseq` 1 to 3. Pushing them again gives 3 accepted, still 3 rows.
  - A pull from `null` returns them in push order with cursor `'3'` and `more: false`. A pull from `'3'` returns none. A pull from `'999'` returns all 3 (a future cursor starts again).
  - 2,500 events pulled from `null` come in pages of 1,000, 1,000, and 500, with `more` true, true, false, and every event exactly once. Payloads of 15 KB stop a page at about 900 KB.
  - `skip` leaves out the given ids but the cursor still covers them.
  - **Reset:** push `a` seq 1 to 5, then a reset `{ a: 3 }` from `b`. The rows for `a` seq 1 to 3 are gone, the reset row is kept, `event_count` and `event_bytes` match the remaining rows, and a new pull from `null` returns `a` seq 4, 5 and the reset only. Pushing `a` seq 1 to 3 again: accepted, not stored.
  - **Isolation:** user B pulling from `null` gets none of A's events. B pushing an event with A's `id`, device, and `seq` stores it for B and leaves A's row as it was.
  - `seq-taken`: a second push of `a` seq 2 with a different `id` is rejected with that code and stores nothing.
  - **Caps:** with test limits of 10 events, an 11th event gives `full: true`, isn't accepted, and isn't stored, while a reset in the same push is stored. The bytes cap behaves the same.
  - **Two at once:** two `Db` handles on one file push 200 different events each, started together. Both resolve, there are 400 rows, and `sseq` is exactly 1 to 400.
  - **Delete race:** a push of 200 events started together with accounts' delete batch for the same user, 20 times over. Afterwards no table has a row for that user.
  - `last_sync_at` is set on the first push and not written again within 5 minutes (statement spy), then written after.
  - In `scope.test.ts`: every SQL string in `src/server/sync/*.ts` (collected from the source with a regex over template and string literals) that names `events`, `sync_cutoffs`, or `sync_state` contains `user_id = ?` or binds `user_id` in its `INSERT` column list. A fixture string without it makes the check fail (proves it can fail).
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/server/sync`. Expected: FAIL.
- [ ] **Step 3:** implement. Pass the account caps as an optional argument (default `SYNC_LIMITS`) so the cap tests can lower them.
- [ ] **Step 4:** run it again. Expected: PASS.
- [ ] **Step 5 (controller):** commit `feat(sync): idempotent pushes, cursor pulls, and reset pruning`.

### Task 5: The sync handler

**Files:** create `src/server/sync/handler.ts`, `handler.test.ts`. Modify accounts' route wrapper only if it can't take a handler from outside accounts (then generalize it to `route(handler, name)`; the accounts tests must still pass unchanged).

- **syncHandler:** `requireSession` (401 before anything else), `rateLimit(LIMITS.syncUser)` on `sync:user:<userId>`, `readJson(req, SyncRequest, { maxBytes: SYNC_LIMITS.requestMaxBytes })`, `push`, then `pull` with `skip` set to `storedIds`, and 200 with the response (plus a renewed cookie when the session renewed). `logEvent('sync', { status, code })` only.

- [ ] **Step 1: Write the failing tests** (through the harness `call`, signed up users):
  - Without a cookie: 401 `signed-out`, and no query touched `events` (statement spy).
  - A push of 2 events and `cursor: null` returns both in `accepted` and no `events` (they were stored by this request), with cursor `'2'`. A second device's request from `null` then gets both.
  - A body with `userId` is 400. 501 events is 400. A 1.1 MiB body is 413. `text/plain` is 415. A foreign `Origin` is 403. Every response has `Cache-Control: no-store`.
  - The 301st request in 15 minutes is 429 with `Retry-After`; another user still gets 200.
  - **Logs never leak:** a pushed `story.saved` whose fields hold a unique canary string, and the session token: neither appears in any captured `console.*` output (accounts' shared check).
  - The response never contains another user's event, in a test that interleaves two users' pushes and pulls.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/server`. Expected: FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** run it again. Expected: PASS, including every accounts test.
- [ ] **Step 5 (controller):** commit `feat(sync): POST /api/sync handler`.

### Task 6: Route file and HTTP checks

**Files:** create `app/api/sync/route.ts`, `tests/e2e/sync-api.spec.ts`.

- `export const runtime = 'nodejs'; export const dynamic = 'force-dynamic'; export const POST = ...;` No `GET`, so it answers 405.

- [ ] **Step 1: Write the failing tests** (`desktop` project only, Playwright `request` with `Origin: <baseURL>`, users from accounts' `newUser`):
  - Sign up, push 3 events, and pull them from a second request context signed in as the same user.
  - Without a cookie, 401. `GET /api/sync` is 405. A cross-origin POST is 403. A 1.1 MiB body is 413. Every response is `no-store`.
  - Two users can't see each other's events.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test tests/e2e/sync-api.spec.ts`. Expected: FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run verify`. Expected: PASS.
- [ ] **Step 5 (controller):** commit `feat(sync): sync route and HTTP checks`, with this doc's Phase 1 tracker ticks. Rebase on `origin/main`, run `verify` again, push, open PR 3 ("Sync phase 1: server endpoint"), and message the lead with the link, Review focus 1 and 2, and security pass items 1 to 8 and 11.

## Phase 2: the client loop, sign-in merge, and status (PR 4)

### Task 1: Status mockup (gated: the user approves before Task 8)

**Files:** create `docs/design/explorations/17-sync-status.html`.

- [ ] **Step 1:** build a standalone mockup of the account page's sync slot inside the approved account page frame (`16-account.html` if approved by then, otherwise the frame from `07-path.html` and `05-layouts.html` layout B), at phone (390 wide) and desktop (1280 wide), in light and dark, with toggles. Every state in the spec's table is switchable, plus "Sync now" enabled, disabled, and waiting for `Retry-After`. Shared tokens and fonts from `10-contrast.html`, no third-party scripts, no Swek unless the approved style puts it there.
- [ ] **Step 2:** prototype the syncing indicator and the status line fade with the shared timings (`12-motion.html` or design-system Task 12's tokens), with a reduced-motion toggle (static indicator, no fade).
- [ ] **Step 3:** check it with Playwright MCP at both sizes and both themes, screenshots to `/tmp/swk-shots`: body text 16px, any figure text at least 11px on a phone, AA contrast, and the line never wraps into "Sync now" on a 320-wide phone.
- [ ] **Step 4:** show it to the user and record the decision on the approval line at the top of this doc. Don't start Task 8 until it says approved.
- [ ] **Step 5 (controller):** commit `docs(design): sync status mockup`.

### Task 2: Transport and status model

**Files:** create `src/features/sync/api.ts`, `api.test.ts`, `status.ts`, `status.test.ts`.

**Interfaces:**

```ts
// api.ts
export type SyncFailure =
  | { code: 'offline' } | { code: 'signed-out' } | { code: 'rate-limited'; retryAfter: number }
  | { code: 'too-large' } | { code: 'unavailable' } | { code: 'server' } | { code: 'invalid' };
export function createSyncTransport(fetchImpl?: typeof fetch): {
  post(body: SyncRequestBody): Promise<{ ok: true; value: SyncResponseBody } | { ok: false; error: SyncFailure }>;
};
// status.ts
export type SyncStatus =
  | { kind: 'off' }
  | { kind: 'idle'; lastSyncAt: number | null; waiting: number; rejected: number; full: boolean; fallback: boolean }
  | { kind: 'syncing'; first: boolean; waiting: number; fallback: boolean }
  | { kind: 'offline'; waiting: number }
  | { kind: 'retrying'; at: number; reason: 'network' | 'server' | 'rate-limited'; waiting: number }
  | { kind: 'paused'; reason: 'session-expired' | 'unavailable' | 'store-not-ready' | 'problem' };
export function describeStatus(s: SyncStatus, now: number): { line: string; extra: string[]; canSyncNow: boolean };
export const SYNC_KEY = 'swk-sync';
export function readSyncHint(userId: string): { lastSyncAt: number | null };   // never throws
export function writeSyncHint(userId: string, lastSyncAt: number): void;
export function clearSyncHint(): void;
export function useSyncStatus(): SyncStatus;                                   // 'off' during prerender
```

- `post` sends `credentials: 'same-origin'`, `cache: 'no-store'`, and JSON. A rejected `fetch` is `offline`. It checks only the response's outer shape with `SyncResponse` (a bad shape is `server`); events stay `unknown` for the worker to check.

- [ ] **Step 1: Write the failing tests** (happy-dom, a fake `fetch`):
  - A 200 comes back typed; a 429 with `Retry-After: 240` gives `retryAfter: 240`; 401, 413, 503, and 500 map to their codes; a 200 with `{ accepted: 'x' }` is `server`.
  - `describeStatus` gives every line in the spec's table, word for word (one assertion per state), "Synced just now" under a minute and "Last synced 12 minutes ago" at 12 minutes, and `canSyncNow` false while offline, syncing, or retrying for a rate limit.
  - No line contains an error code, a number of bytes, or the word "error".
  - `swk-sync` holds only `userId` and `lastSyncAt`; a hint for another user reads as `null`; bad JSON or a throwing `localStorage` reads as `null`.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/sync`. Expected: FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** run it again. Expected: PASS.
- [ ] **Step 5 (controller):** commit `feat(sync): transport and plain-words status`.

### Task 3: One sync run

**Files:** create `src/features/sync/engine.ts`, `engine.test.ts`, `src/features/sync/testing/devices.ts`.

**Interfaces:**

```ts
export type SyncStorePort = Pick<typeof import('@/store'),
  'deviceId' | 'listUnsynced' | 'countUnsynced' | 'markSynced' | 'mergeEvents' | 'getMeta' | 'setMeta'>;
export interface RunDeps {
  userId: string;
  store: SyncStorePort;
  transport: ReturnType<typeof createSyncTransport>;
  ensureLinked(): Promise<void>;
  stillCurrent(): boolean;               // false once the account changed or the device was cleared
  yieldToMain(): Promise<void>;
  maxRequests?: number;                  // 200
  mergeChunk?: number;                   // 200
}
export type RunOutcome =
  | { ok: true; pushed: number; pulled: number; rejected: number; full: boolean }
  | { ok: false; error: SyncFailure | { code: 'stopped' }; pushed: number; pulled: number };
export function runSync(deps: RunDeps): Promise<RunOutcome>;
// testing/devices.ts
export function makeDevice(sqlite3, name: string): Promise<{ core: StoreCore; port: SyncStorePort; handlers: Handlers }>;
export function makeServer(): Promise<{ deps: AccountDeps; signUp(): Promise<{ userId: string; cookie: string }>;
  transport(cookie: string, faults?: Faults): ReturnType<typeof createSyncTransport>; cleanup(): void }>;
```

- A run: `ensureLinked()`, read the cursor (`ext.sync.cursor.<userId>`), then loop: take `listUnsynced(500)` and trim it to `pushTargetBytes` of JSON (a single event over it can't exist, since the store caps payloads at 16 KB), post, merge the returned events in chunks of `mergeChunk` with `yieldToMain()` between, `markSynced(accepted + rejected ids)`, add the rejected count to `ext.sync.rejected.<userId>`, then save the cursor. Stop when nothing was sent and `more` is false, after `maxRequests`, or when `stillCurrent()` turns false (checked after every await; no merge or cursor write after that). On 413, halve the push size and repeat, down to 1. A push that got neither accepted nor rejected for any event (and not `full`) ends with `server`, so a run can't spin.
- `testing/devices.ts` runs real `StoreCore` devices (in-memory SQLite, `createHandlers`, a view cache over `VIEWS` with `FIXTURE_CATALOG`) against the real `syncHandler` through the harness, with `Faults` that drop a request before the server, or drop the response after it. It uses relative imports where Playwright needs them.

- [ ] **Step 1: Write the failing tests** (node environment, `devices.ts`):
  - Device A appends 3 events and runs: the server has 3, A's `countUnsynced()` is 0, and the cursor is saved. Device B runs and its `lessons` and `summary` views equal A's.
  - 1,200 unsynced events go up in 3 pushes; 2,500 server events come down over 3 pages; `mergeEvents` was called with at most 200 events each time, with a yield between calls.
  - **Lost response:** the first response is dropped after the server applied it. The run ends `offline`. The next run accepts the same ids again, the server still has each once, and both devices converge.
  - **Lost request:** the same, with the request dropped before the server.
  - `seq-taken` and `invalid` rejections are marked synced (not sent again) and counted in `ext.sync.rejected.<userId>`.
  - `full: true` leaves those events unsynced, finishes the pull, and reports `full`.
  - `stillCurrent()` turning false after the first response: no `mergeEvents`, `markSynced`, or `setMeta` after that point, and the outcome is `stopped`.
  - 413 on a 500-event push: the next tries are 250, then 125, and the run finishes.
  - The engine never calls a store method outside `SyncStorePort` (the port is a recording proxy).
  - Signing in to a second account on device A (`setSignedIn(true, 'u2')` through its handlers) makes the next run start from cursor `null` and push everything.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/sync`. Expected: FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** run it again. Expected: PASS.
- [ ] **Step 5 (controller):** commit `feat(sync): push and pull run with chunked merges and safe retries`.

### Task 4: Sign-in merge against the budget

**Files:** create `src/features/sync/sign-in-merge.test.ts`. Needs S1 on `main` (if it isn't, run Step 2 anyway, record the numbers here, and tell the lead; Tasks 5 to 7 can go ahead).

- [ ] **Step 1: Write the failing tests** (node environment, `devices.ts`, `makeLoad` from local-store Task 10):
  - Device B pushes `makeLoad(10000, 2)` to the account. Device A holds `makeLoad(10000, 1)` from another account (so `setSignedIn` marks it all unsynced), signs in, and runs to the end. Both devices end with equal views, the server has 20,000 events with no duplicate `id` and no gap in `sseq`, and A's `countUnsynced()` is 0.
  - **Budget:** during that run, the median `mergeEvents` call (timed around the port) is under 40 ms, and afterwards the local-store Task 10 round (one append plus every view) has a median under 10 ms. The failure message prints the medians.
  - With a cancelled run halfway (`stillCurrent` turns false), a second run finishes the job with the same end state.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/sync/sign-in-merge.test.ts`. Expected: PASS with S1, FAIL on the budget without it.
- [ ] **Step 3:** if the budget fails with S1 in place, profile with `viewTimings()` and the merge timings first; change `mergeChunk` only within 100 to 300, and ask the lead before changing the budget.
- [ ] **Step 4 (controller):** commit `test(sync): sign-in merge of 10,000 into 10,000 events within budget`.

### Task 5: The scheduler

**Files:** create `src/features/sync/scheduler.ts`, `scheduler.test.ts`.

**Interfaces:**

```ts
export function createSyncScheduler(deps: {
  run(userId: string, isCurrent: () => boolean): Promise<RunOutcome>;
  account: { get(): AccountState; onChange(fn: (s: AccountState) => void): () => void; markSessionExpired(): void };
  store: Pick<typeof import('@/store'), 'getStatus' | 'onStatus' | 'subscribe' | 'countUnsynced'>;
  env: { online(): boolean; onOnline(fn: () => void): void; onOffline(fn: () => void): void;
    hidden(): boolean; onHidden(fn: (hidden: boolean) => void): void;
    setTimeout(fn: () => void, ms: number): unknown; clearTimeout(t: unknown): void; now(): number; random(): number };
  lock?: (fn: () => Promise<void>) => Promise<boolean>;   // navigator.locks 'swk-sync', ifAvailable; false when held
  onStatus(s: SyncStatus): void;
}): { start(): void; stop(): void; syncNow(): Promise<RunOutcome | null>; status(): SyncStatus };
```

- Runs only when the account is `signed-in` with `session: 'ok'`, the store is `ready`, and the device is online. One run at a time per tab, and the lock across tabs. Triggers, backoff, and the 5-minute visible interval are as in the spec. A store change of kind `reset` runs at once; `lesson.done`, `review.session`, `quiz.done`, or `mock.done` runs after 3 s (debounced); kind `clear` makes the current run stop. On `signed-out`: 401 calls `markSessionExpired()` and pauses; 503 pauses until reload; `invalid` pauses as `problem`; 429 waits for `retryAfter`.

- [ ] **Step 1: Write the failing tests** (fake env, fake timers, a fake store with a controllable status, a `run` spy):
  - **Signed out: nothing.** With a signed-out account, 30 fake minutes with online, offline, visibility, and store change events call `run` zero times (a `fetch` that throws if called is wired through, too).
  - Signed in and ready: one run after start; a `lesson.done` change runs once 3 s later even after three changes; a `reset` change runs at once; every 5 minutes while visible; nothing while hidden; becoming visible after 6 minutes runs once.
  - Offline: no runs, status `offline`; `online` runs at once and resets the backoff.
  - Store `starting` or `error`: no runs, status `paused` with `store-not-ready`; turning `ready` runs once.
  - Failures: `offline` or `server` retries at 30 s, 1 min, 2 min (with `random` fixed at 0.5), and a success resets it; `rate-limited` with `retryAfter: 240` waits 240 s and `syncNow()` meanwhile does nothing; `signed-out` calls `markSessionExpired()` once and then runs nothing over 30 minutes; `unavailable` pauses until `stop`/`start`.
  - An account change to another user stops the current run (`isCurrent()` turns false) and starts again for the new user. A `clear` change stops it.
  - A held lock skips the run and doesn't count as a failure.
  - Status: `syncing` during a run, then `idle` with `lastSyncAt` and `waiting` from `countUnsynced()`, refreshed on every store change.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/sync`. Expected: FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** run it again. Expected: PASS.
- [ ] **Step 5 (controller):** commit `feat(sync): scheduler with triggers, backoff, and account and store gating`.

### Task 6: Convergence property test

**Files:** create `src/features/sync/convergence.test.ts`.

- [ ] **Step 1: Write the test** (node environment, `devices.ts`, `mulberry32`, three devices on one account, seeds 1 to 100, 60 steps each). Each step picks one action: an append of a random known event on a device; one request (a push and pull) on a device; a full run on a device; a `reset()` on a device (local-store Task 9's handler); or a dropped request or dropped response on the next request. Then every device runs to the end twice. Expect:
  - every device's `lessons` and `summary` views and visible event ids are equal, and equal to `runView` over the union of every event any device made, under the union of every reset;
  - the server has each id at most once, no event covered by a stored reset (other than resets), and every event that some device made and no reset covers;
  - the visible set on every device is a superset of what it was before its last run, except for events a merged reset covers (a merge never loses progress).
  The failure message prints the seed and the action list.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/sync/convergence.test.ts`. Expected: PASS (it runs against Tasks 3 to 5). If a seed fails, fix the cause, and keep that seed as a named regression case.
- [ ] **Step 3:** check that it can fail: temporarily make the server store covered events again (skip the cutoff in `classify`), expect FAIL on some seed, and revert.
- [ ] **Step 4 (controller):** commit `test(sync): convergence over random interleavings with faults and resets`.

### Task 7: Boot, test hook, and the reset hand-off

**Files:** create `src/features/sync/sync-boot.tsx`, `sync-boot.test.tsx`. Modify `app/layout.tsx`.

**Interfaces:**

```ts
export function SyncBoot(): null;                         // mounted next to <StoreBoot />
export function syncBeforeReset(timeoutMs?: number): Promise<void>;   // for app-shell Task 8; never rejects
declare global { interface Window { __swkSync?: { status(): SyncStatus; syncNow(): Promise<RunOutcome | null> } } }
```

- `<SyncBoot />` reads the account hint on mount and on every `onAccountChange`. Signed in with `session: 'ok'`: it creates the scheduler (once per user) with the real transport, store, `ensureLinked`, `navigator.locks`, and `requestIdleCallback` (or `setTimeout`) as the first-run delay. Anything else: it stops the scheduler, clears `swk-sync` on sign-out, and creates nothing.

- [ ] **Step 1: Write the failing tests** (happy-dom, fakes for the store, account, and `fetch`):
  - With no hint, mounting `<SyncBoot />` and advancing 30 minutes creates no scheduler and calls `fetch` zero times; `window.__swkSync.status()` is `off`.
  - A hint appearing through a `storage` event starts it; removing it stops it and clears `swk-sync`.
  - `syncBeforeReset()` when signed in and online runs once and resolves; offline or signed out it resolves at once without a request; with a hanging `fetch` it resolves after its timeout.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/sync`. Expected: FAIL.
- [ ] **Step 3:** implement, and mount `<SyncBoot />` in `app/layout.tsx` after `<StoreBoot />`. Message the lead that `syncBeforeReset` is ready for app-shell Task 8 (Foundation calls it before `reset()` when signed in).
- [ ] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: PASS.
- [ ] **Step 5 (controller):** commit `feat(sync): start sync only for a signed-in session`.

### Task 8: Status display (after the mockup is approved)

**Files:** create `src/features/sync/sync-status.tsx`, `sync-status.module.css`, `sync-status.test.tsx`. Modify accounts' `src/features/account/sync-status-slot.tsx` to render `<SyncStatus />`.

- Built to the approved mockup with `@/ui` components and tokens only. The line is a `role="status"` region (`aria-live="polite"`), so a screen reader hears changes without the text moving. "Sync now" calls the scheduler's `syncNow()` (the same one `window.__swkSync` exposes) and shows `syncing` at once.

- [ ] **Step 1: Write the failing tests** (happy-dom, a fake status source):
  - Each state renders its line from `describeStatus`, and "Sync now" is disabled exactly when `canSyncNow` is false.
  - The relative time moves from "just now" to "Last synced 1 minute ago" when the fake clock passes a minute, without re-rendering anything else.
  - Signed out, the slot renders nothing.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/sync src/features/account`. Expected: FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** run it again. Expected: PASS.
- [ ] **Step 5 (controller):** commit `feat(sync): sync status on the account page`.

### Task 9: Motion

**Files:** modify `src/features/sync/sync-status.tsx` and `sync-status.module.css`.

- [ ] **Step 1:** add the two approved moments with `animate` and the shared motion tokens: the syncing indicator (opacity only) and the line change (opacity). Reduced motion: a static indicator and no fade.
- [ ] **Step 2:** run `find-animation-opportunities` on `src/features/sync`, and settle each finding (apply with tokens, or reject with a one-line reason recorded here). If it feels heavy, run `remove-animations`.
- [ ] **Step 3 (controller):** commit `polish(sync): status indicator and line fade`.

### Task 10: Two-device and status suites

**Files:** create `tests/e2e/sync.spec.ts`, `tests/e2e/sync-helpers.ts`.

- `sync-helpers.ts`: `signInContext(context, user)` signs up or in through `context.request` (with `Origin` and accounts' `uniqueIp`), then writes the `swk-account` hint with an init script, so each context is one device on one account. `seedAccount(request, user, events)` pushes events in 500s straight to `/api/sync`. `apiRequests(page)` records every request to `/api/` and to any other origin.
- Two-device cases run in `desktop` and `phone-webkit` (one Chromium and one WebKit engine); status cases in all 6 projects; the performance case in `phone` only. Each test makes its own user.

- [ ] **Step 1: Write the tests:**
  - **Offline, different lessons, same state:** contexts A and B, signed in, synced once. Both `setOffline(true)`, A appends a `lesson.done` for one lesson and B for another (through `window.__swkStore`), both go online, and after `__swkSync.syncNow()` on A, B, then A, their `query('lessons')` and `query('summary')` are equal and both lessons are built.
  - **Existing progress joins the account:** A has 5 events before signing in to an account B already uses. After both sync, each has the other's events.
  - **Reset reaches the other device and isn't undone:** A and B synced. B goes offline and appends X. A resets (`reset()`), which syncs at once. B comes online and syncs: B's older events are hidden, X stays visible, and A shows X after its next sync. A third, fresh context signed in to the account ends equal to both and has no covered event in `listUnsynced()` or its view.
  - **Network killed mid-sync:** on A, the first `/api/sync` response is dropped after the server answered (`route.fetch()` then `route.abort()`). `syncNow()` again: A and B end equal, and the account's event count from a fresh pull equals the number of events made.
  - **Never signed in:** a fresh context with `page.clock.install()` loads every route from `routes.spec.ts`, runs 30 fake minutes, goes offline and online, and fires `visibilitychange`: zero requests to `/api/` and to other origins.
  - **Session expired:** B signs out everywhere. A's next sync shows "Your session ended. Sign in again to keep syncing.", and 30 fake minutes later A has made exactly one `/api/sync` request since.
  - **Forced fallback:** with `swk-store-force-backend` set to `'indexeddb'`, A syncs normally and shows the temporary storage line.
  - **Status display:** at phone and desktop, light and dark, the slot shows synced, waiting, offline (`setOffline`), and retrying (a routed 500), screenshots to `/tmp/swk-shots`. With `reducedMotion: 'reduce'`, `getAnimations()` on the slot during a sync has only opacity animations or none, tagged `@motion`.
  - **First sync stays responsive** (`phone`): seed the account with `makeLoad(10000, 2)` and import `makeLoad(10000, 1)` into A before signing in. While A's first sync runs, 20 `append` calls from the page have a p95 round trip under 250 ms, a `longtask` `PerformanceObserver` sees no main-thread task over 100 ms, and the sync finishes within 60 s on the dev machine. The failure message prints the numbers.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test tests/e2e/sync.spec.ts`. Expected: PASS in all 6 projects (marked cases skipped elsewhere).
- [ ] **Step 3:** with Playwright MCP, check the built account page's slot at phone and desktop, light and dark, against the mockup; screenshots to `/tmp/swk-shots`.
- [ ] **Step 4:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run verify`. Expected: PASS.
- [ ] **Step 5 (controller):** commit `test(sync): two-device, reset, fault, and status suites`, with this doc's Phase 2 tracker ticks and `docs/accounts-and-sync/PROGRESS.md`. Rebase, `verify`, push, open PR 4 ("Sync phase 2: client loop, sign-in merge, and status"), and message the lead with the link, Review focus 3 to 6, and the full security pass.

## Security pass (the lead, before merging each PR)

The lead checks out the branch, runs `verify`, works through the items that apply (PR 3: 1 to 8 and 11; PR 4: all), and posts the results on the PR.

1. **Authorization on every query:** `POST /api/sync` without a cookie, with an ended session, or with a malformed cookie is 401, and no `events` query ran (Task 5 spy). The scope test is in place and fails on a planted unscoped query.
2. **`user_id` scoping:** the body can't name an account (`userId` is 400). User B can't read A's events, and pushing A's exact ids, devices, and `seq`s as B leaves A's rows unchanged (Task 4 and Task 6 tests, plus a manual `curl` with two cookies against `next start`).
3. **Delete with the account:** after "Delete account", `events`, `sync_cutoffs`, `sync_state`, and the `sync:user:<id>` rows are empty for that user, including after the 20-round delete race (Task 4); the old cookie gets 401 from `/api/sync`.
4. **Payload validation:** every event goes through `parseWire` and the 16 KB cap; one bad event is a per-event `invalid`, never a 500; 501 events is 400; a 1.1 MiB body (and a lying `Content-Length`) is 413; a bad cursor is 400; unknown types are stored but size-capped; a 1,001-device reset is rejected.
5. **Nothing that identifies a person:** the `events` table has no IP, user agent, username, or receive time; requests carry no device name; a canary string in a pushed story never shows up in server logs (Task 5), and `/tmp/swk-accounts-server.log` from accounts' item 6 has no payload text after the sync suites run.
6. **Caps and rate limit:** the 301st request in 15 minutes is 429 with `Retry-After`; an account at its event or byte cap gets `full: true` and still pulls; a reset still gets in.
7. **Reset can't be undone or misused:** covered events pushed again aren't stored; `reset` rows are never deleted; one account's reset can't touch another account's rows.
8. **Cross-site and caching:** a cross-origin POST is 403, `text/plain` is 415, `GET` is 405, every response is `no-store`, and once app-shell Task 5 is on `main`, the service worker never caches `/api/sync`.
9. **Client guardrails (PR 4):** never signed in, zero `/api` and zero cross-origin requests over 30 fake minutes; an expired session makes no further requests; `swk-sync` holds only `userId` and `lastSyncAt`; no new third-party script or font request.
10. **The store boundary (PR 4):** sync never calls `append`, `reset`, `clearDevice`, or `setSignedIn` (the recording port in Task 3), never runs while the store is `starting` or `error`, and S2 is on `main` (an OPFS failure on a device that used OPFS gives `unavailable`, not an empty store).
11. **Dependencies:** no new package; `npm run lockfile:check` is clean.

## Tracker

**Phase 1: the server endpoint (PR 3)**
- [ ] Task 1: Shared protocol and the import boundary
- [ ] Task 2: Migration 2 and deleting with the account
- [ ] Task 3: Classifying a push
- [ ] Task 4: Push and pull queries
- [ ] Task 5: The sync handler
- [ ] Task 6: Route file and HTTP checks; PR 3 opened
- [ ] Lead security pass on PR 3, and merged

**Phase 2: client loop, sign-in merge, and status (PR 4)**
- [ ] Store hand-offs S1 (incremental merge) and S2 (no empty stand-in for OPFS) on `main`
- [ ] Task 1: Status mockup (approval pending)
- [ ] Task 2: Transport and status model
- [ ] Task 3: One sync run
- [ ] Task 4: Sign-in merge against the budget
- [ ] Task 5: The scheduler
- [ ] Task 6: Convergence property test
- [ ] Task 7: Boot, test hook, and the reset hand-off
- [ ] Task 8: Status display
- [ ] Task 9: Motion pass done (`find-animation-opportunities`, reduced motion checked)
- [ ] Task 10: Two-device and status suites; PR 4 opened
- [ ] Lead security pass on PR 4, and merged

## Open decisions

1. **Rate limit:** 300 requests per account per 15 minutes, recommended over "60 syncs an hour", which a first sync of a full account would exceed.
2. **Pull echo:** skip events stored by the same request but still return this device's own events from earlier requests (a device that lost rows gets them back), recommended.
3. **Account full:** keep pulling, leave new events unsynced on the device, always accept resets, and say so plainly, recommended over rejecting the whole request.
4. **Caps:** 50,000 events and 25 MB per account (the store's import limits) and 1,000 devices in a reset cutoff, recommended for v1; revisit with compaction if a real account passes 80%.
5. **S1 (incremental merge) owner:** Foundation, as a local-store follow-up task, recommended; if Foundation is busy, the lead lets sync make it in PR 4 with the store's own tests.
6. **S2 (OPFS marker) owner and escape hatch:** Foundation, with a settings option to use temporary storage if OPFS stays broken on a device, recommended.
7. **Reset coverage:** only what the resetting device has seen (the store's rule) plus `syncBeforeReset()` from settings, recommended over a server-wide cutoff, which could hide work done after the reset on an offline device.
8. **Switching accounts on one device** pushes the whole local log to the new account, recommended as is (it's what the device shows), with the sign-in note saying so.
9. **Stories** sync as plain JSON in `events`, with no extra encryption at rest and never logged, recommended (the overview says stories sync; recordings never do).
10. **Where the status shows:** the account page only, no badge in the nav, recommended (no nagging).
11. **Mockup number:** `17-sync-status.html` (numbers 16 to 19 are ours, settled by the lead).
12. **One tab syncs:** the Web Lock `swk-sync` with `ifAvailable`, recommended over tying sync to the store's owner tab, which may be hidden.
13. **Sequence numbers:** per account, assigned in the push's transaction, recommended over a global row ID, which would show other accounts' activity through the gaps.
14. **`last_sync_at`:** written at most every 5 minutes per account, recommended, so pulls with nothing new don't write.
