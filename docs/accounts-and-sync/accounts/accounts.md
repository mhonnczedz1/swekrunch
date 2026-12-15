# Accounts

Part of **Accounts and sync**. Optional username and password accounts. Signing in is never a gate: it only adds backup and sync. No email is collected. Depends on `foundation/app-shell`, `foundation/local-store`, `foundation/design-system`, and a server database behind a small adapter (local libSQL now, a hosted libSQL such as Turso later).

**Plan approval:** approved by the lead as proxy (2026-12-15), including the recommendation on all 13 open decisions. Two additions from the lead: (1) `crypto.argon2` needs Node 24.7 or newer, so `package.json` `engines.node` states the minimum (`>=24.7.0`), the hosting-adapter section states it, and the server fails at startup with a plain message when `crypto.argon2` is missing (Phase 1 Tasks 1 and 4); (2) the Phase 1 hand-off lists the exact attack cases tested, for the lead's security pass. Phase 2 stays gated on the `16-account.html` mockup, local-store Task 9, and design-system Task 12.

## Spec

### Rules

- **Username:** 3 to 24 characters from `a-z`, `0-9`, `_`, `-`. Case-insensitive and unique, stored in lowercase (the input is lowercased before it's checked). **(my call)**
- **Password:** 10 to 128 characters, counted in code points after Unicode NFC normalization. No character-type rules, but a small blocklist of common passwords is rejected (compared in lowercase). **(my call)**
- **Recovery code:** 16 characters in four groups of four (for example `K7QD-M2XP-9RWT-4HZB`), drawn from Crockford base32 (`0-9` and `A-Z` without `I`, `L`, `O`, `U`), so 80 random bits. Input is forgiving: case, spaces, and dashes are ignored, `O` reads as `0`, and `I` and `L` read as `1`. Copy and Download buttons. **(my call)**
  - Shown at sign-up. Sign-up finishes only after the learner ticks "I saved my recovery code." The account and session exist as soon as the server answers (it has to, to return the code), so the tick only gates leaving the code step. A learner who closes the tab early is signed in and can see the code later on the account page.
  - **Also on the account page (the user's decision):** hidden by default behind "Show recovery code," which asks for the password again before revealing it **(my call)**, so someone holding an unlocked device can't read it. "Make a new code" replaces it, and the old one stops working. A revealed code is cleared from the page when the tab is hidden or the learner leaves the page. **(my call)**
  - The code is the only way to reset a forgotten password. Using it sets a new password, signs out every session, makes a new code, and signs this device in with a fresh session. **(my call for the last part)**
  - Because it has to be shown again later, the server keeps the code encrypted (AES-256-GCM, with the key in the environment variable `RECOVERY_CODE_KEY`, the user ID as associated data), as well as an argon2id hash that's used to check it. **(my call)** If the database leaked without the key, the codes would still be safe.
  - The code never goes into `localStorage`, `sessionStorage`, IndexedDB, the local store, a URL, the service worker cache, or a log.
- Losing both the password and the code loses the synced copy. Each device still keeps its own progress. The sign-up screen says this plainly.
- **Changing the password** signs out every other session and keeps this one. **(my call)**

### Endpoints (Next.js route handlers, Node runtime)

Every response is JSON with `Cache-Control: no-store`. Request bodies are JSON, at most 4 KB.

| Endpoint | Body | Success | Does |
| --- | --- | --- | --- |
| `POST /api/account/signup` | `username`, `password` | 201 `{ userId, username, recoveryCode }` + cookie | creates the account, returns the recovery code once, starts a session |
| `POST /api/account/signin` | `username`, `password` | 200 `{ userId, username }` + cookie | starts a session |
| `POST /api/account/signout` | `{ everywhere?: true }` | 200 `{ ok: true }`, cookie cleared | ends this session, or all of them |
| `POST /api/account/recover` | `username`, `recoveryCode`, `newPassword` | 200 `{ userId, username, recoveryCode }` + cookie | new password, every session ended, new code, new session here |
| `POST /api/account/password` | `currentPassword`, `newPassword` | 200 `{ ok: true }` | changes the password, ends the other sessions |
| `DELETE /api/account` | `password` | 200 `{ ok: true }`, cookie cleared | deletes the account, its sessions, and every server-side event |
| `GET /api/account/me` | none | 200 `{ userId, username, lastSyncAt }` | `lastSyncAt` is `null` until `sync` writes it |
| `POST /api/account/recovery-code` | `password` | 200 `{ recoveryCode }` | returns the current recovery code |
| `POST /api/account/recovery-code/new` | `password` | 200 `{ recoveryCode }` | makes a new code and returns it |

Errors are `{ error: { code, message, field?, retryAfter? } }` **(my call)**:

| Status | `code` | When |
| --- | --- | --- |
| 400 | `invalid` | a field fails its rule; `field` names it, the message names the rule, never the value |
| 401 | `wrong-credentials` | sign-in, recovery, or a password re-check failed; always "Username or password is wrong." (recovery: "Username or recovery code is wrong.") |
| 401 | `signed-out` | no valid session |
| 403 | `origin` | the `Origin` check failed |
| 409 | `taken` | sign-up with a username in use |
| 413 | `too-large` | body over the limit |
| 415 | `json-only` | `Content-Type` isn't `application/json` |
| 429 | `rate-limited` | over a limit; `Retry-After` header and `retryAfter` in seconds |
| 503 | `unavailable` | accounts aren't configured on this server (no database URL or key) |
| 500 | `server` | anything else, with no detail |

### Security

- **Hashing (changed in planning, my call):** passwords and recovery codes use argon2id from Node's built-in `crypto.argon2` (added in Node 24.7, present in the Node 26 this repo pins), with at least the OWASP baseline settings: 19 MiB memory, 2 passes, 1 lane, a 16-byte salt, and a 32-byte tag. Hashes are stored as PHC strings (`$argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>`), so the settings can be raised later and old hashes are upgraded at the next successful sign-in. Why not `@node-rs/argon2`, which the first draft named: it's a native addon that has to be kept out of Next's server bundle and must match Vercel's platform, while the built-in needs no dependency. Why not scrypt: it's also built in and OWASP-acceptable, but argon2id is the first recommendation and is now built in too. On Vercel Hobby (one vCPU per function), one hash costs roughly 60 to 150 ms of CPU and 19 MiB of memory, well inside the function limits, and the rate limits cap how many hashes an attacker can make us run.
- **Sessions:**
  - a random 32-byte token (base64url), of which only its SHA-256 hash is stored
  - the cookie is `HttpOnly`, `Secure`, `SameSite=Lax`, and `Path=/`, named `__Host-swk_session` (the `__Host-` prefix forbids a `Domain` and requires `Secure`)
  - it lasts 30 days and renews when used, at most once a day per session, so reads don't write on every call **(my call)**
  - **Local http (my call):** `Secure` and the `__Host-` prefix are on whenever the configured site origin is `https://`. Local runs on `http://127.0.0.1` use the name `swk_session` without `Secure`, because WebKit drops `Secure` cookies over plain http and the Playwright WebKit projects would fail. A production deploy (`VERCEL_ENV=production`) with a non-https origin refuses to start accounts (503).
- **Origin checks:** every request that changes data must carry an `Origin` header matching an allowed origin, and a `Content-Type: application/json` body. A `Sec-Fetch-Site: cross-site` header is rejected too. Allowed origins are `SWK_SITE_ORIGIN` (comma-separated), plus, on Vercel, `https://$VERCEL_PROJECT_PRODUCTION_URL` and `https://$VERCEL_URL` (previews). A loopback origin (`http://127.0.0.1:<port>`) also allows `http://localhost:<port>`. **(my call)**
- **Rate limits** are counted in the server database, in fixed windows, and answered with 429 and `Retry-After` **(my call)**:
  - sign-in failures: 5 per username and 20 per IP per 15 minutes
  - sign-up: 5 per IP per hour
  - recovery: 5 per username per hour
  - showing or renewing the recovery code: 5 per account per hour
  - a wrong password on `password`, `DELETE /api/account`, `recovery-code`, or `recovery-code/new` counts as a sign-in failure for that username, so a stolen cookie can't be used to guess the password **(my call)**
  - Counters are taken before the password is checked and refunded on success, so parallel guesses can't slip past a limit. **(my call)**
  - IPs are stored only as a SHA-256 hash in the limit key. **(my call)**
- **Client IP:** on Vercel (`VERCEL=1`), the first entry of `x-forwarded-for`, which Vercel sets itself. Elsewhere, `x-forwarded-for` is trusted only when `SWK_TRUST_PROXY=1` (the Playwright server sets it so each test can use its own IP); otherwise every request counts as one local IP. **(my call)**
- **Error messages:** sign-in failures always say "Username or password is wrong." An unknown username still runs one argon2 check against a fixed dummy hash, so timing doesn't reveal which usernames exist. Sign-up does reveal that a username is taken, which can't be avoided.
- All inputs are validated with Zod. Errors never echo secrets back, and logs carry only an event name, the status, and the error code: no usernames, IPs, passwords, codes, or tokens. **(my call)**

### Data (server database)

```sql
CREATE TABLE users (
  id            TEXT PRIMARY KEY,         -- crypto.randomUUID(); the store's accountId
  username      TEXT NOT NULL UNIQUE,     -- lowercase
  password_hash TEXT NOT NULL,            -- PHC string
  recovery_hash TEXT NOT NULL,            -- PHC string of the normalized code
  recovery_enc  TEXT NOT NULL,            -- "v1.<nonce>.<ciphertext and tag>", base64url, AAD "user:<id>"
  created_at    INTEGER NOT NULL,
  last_sync_at  INTEGER                   -- written by sync
) STRICT;
CREATE TABLE sessions (
  token_hash TEXT PRIMARY KEY,            -- SHA-256 hex of the token
  user_id    TEXT NOT NULL,
  expires_at INTEGER NOT NULL,
  renewed_at INTEGER NOT NULL,
  created_at INTEGER NOT NULL
) STRICT;
CREATE INDEX sessions_user ON sessions (user_id);
CREATE INDEX sessions_expires ON sessions (expires_at);
CREATE TABLE rate_limits (
  key          TEXT NOT NULL,             -- "signin:user:<name>", "signin:ip:<sha256>", "signup:ip:<sha256>", "recover:user:<name>", "code:user:<id>"
  window_start INTEGER NOT NULL,
  count        INTEGER NOT NULL,
  PRIMARY KEY (key, window_start)
) STRICT;
CREATE INDEX rate_limits_window ON rate_limits (window_start);
CREATE TABLE schema_migrations (version INTEGER PRIMARY KEY, name TEXT NOT NULL, applied_at INTEGER NOT NULL) STRICT;
```

The `events` table is owned by `sync` and added as server migration 2. Deleting an account deletes from every table listed in `ACCOUNT_DATA_TABLES` (sessions now, events once sync adds it), plus the username's rate-limit rows, in one write batch. A test fails if any table with a `user_id` column is missing from that list. **(my call)**

Expired sessions and old rate-limit rows are deleted opportunistically: at most once an hour per server instance, on a sign-in or sign-up, up to 500 rows each. No cron job, so no extra secret. **(my call)**

### Hosting adapter

The server talks to its database only through `Db` in `src/server/db/adapter.ts` (execute one statement, or run a batch in one write transaction). `openDb(url)` picks the implementation from the URL:

- `file:` and `:memory:`: `@libsql/client` (Node build, local file), for development and tests.
- `libsql://` and `https://`: `@libsql/client/web` (plain `fetch`, no native code), for a hosted libSQL such as Turso on Vercel.

Swapping hosts later means setting `DATABASE_URL` and `DATABASE_AUTH_TOKEN` (the adapter also reads the `TURSO_DATABASE_URL` and `TURSO_AUTH_TOKEN` names the Vercel Turso integration sets), or adding another `Db` implementation. Nothing else changes. No hosted database, account, or secret is needed to build, test, or run either phase.

**Minimum Node version: 24.7.** Password hashing uses Node's built-in `crypto.argon2`, which exists from Node 24.7. `package.json` sets `engines.node` to `>=24.7.0`, and the server refuses to start with a plain message if `crypto.argon2` is missing. Vercel's Node version is the user's choice at deploy time: pick 24.x or newer (the repo itself runs Node 26). If an older Node is ever required, switch the hasher to `@node-rs/argon2` behind the same `Hasher` interface.

### Environment

`.env.example` lists names only:

```
# Accounts database. Local: file:.data/accounts.db. Hosted: a libsql:// URL.
DATABASE_URL=
DATABASE_AUTH_TOKEN=
# 32 random bytes, base64. Encrypts recovery codes at rest. Never reuse one across environments.
RECOVERY_CODE_KEY=
# The site's origin(s), comma-separated, for the Origin check and cookie flags.
SWK_SITE_ORIGIN=
# 1 only behind a proxy you control that sets x-forwarded-for (the Playwright server sets it).
SWK_TRUST_PROXY=
```

`npm run accounts:dev-env` writes a gitignored `.env.local` for `next dev`, with `DATABASE_URL=file:.data/accounts.db`, a freshly generated key, and this worktree's origin from `scripts/ports.mjs`. It never overwrites an existing `.env.local`. **(my call)**

### Screens (need a mockup first)

The account page covers sign up, sign in, the recovery code (hidden until the password is re-entered), recovery, change password, sign out (here, everywhere, or here and clear this device), delete account, and the sync status. It is reached from the quiet nav link and from settings, and is never shown as a popup or a wall.

- **Offline:** the page still opens (it's precached), shows the remembered username if signed in, and disables the forms with "Signing in needs a connection." Sign out needs a connection too, because the session cookie can only be cleared by the server. **(my call)**
- **Session expired:** "Your session ended. Sign in again to keep syncing," with the username filled in. Local work keeps going.
- **Not configured** (503): "Accounts aren't available right now." Nothing else changes.

### Signing in on a device that already has progress

Local events are merged into the account (see `sync`). The screen says "Progress on this device will be added to your account." Signing out keeps local progress on the device, with an option to clear it. **(my call)**

### The boundary with the local store

- After sign-up, sign-in, or recovery: `setSignedIn(true, userId)` from `@/store`. A different account than last time makes the store mark every local event unsynced, so this device's progress goes to the new account.
- After sign-out and after deleting the account: `setSignedIn(false)`. Local events stay.
- "Sign out and clear this device": `clearDevice()` after the server sign-out succeeds (local-store Task 9).
- **Only when the store is ready.** These calls wait for `getStatus().state === 'ready'`. If the store is starting or in `error` (for example `unavailable` because another tab still holds the OPFS files), the link is retried when the status turns ready, and on the next visit by `ensureLinked()`. The account code never calls them against a store that isn't ready, so a store that failed to open its OPFS data can't be linked or cleared in its place. While the store reports `usingFallback`, "Sign out and clear" says it clears only this browser's temporary copy. (The local store itself must never open an empty fallback when OPFS already held data; that rule is local-store Task 4 and Tasks 9 and 10, carried from the root `PROGRESS.md`.)
- **Resets are the store's, never ours.** Accounts never writes a `reset` event and never goes through `append` for one (`AppendableType` excludes it). The store's `reset()` writes it through its own path and picks account-wide or device-only from `signed_in`, which accounts keeps accurate. A session that expires leaves `signed_in` at `'1'` until the learner signs out, so a reset made meanwhile still applies to the account at the next sync. **(my call)**
- **The signed-in hint** lives in `localStorage` key `swk-account` as `{ userId, username, session: 'ok' | 'expired' }`, with no secret in it. It's read synchronously, works when the store is down, and other tabs follow it through the `storage` event. Without it the app makes no request to `/api/*` at all. **(my call)**

### What sync gets from accounts

- Server: `getAccountDeps()`, `requireSession(req, deps)` (returns `{ userId }` or a 401 `Response`), `readJson(req, schema, { maxBytes })` with the same origin and content-type checks, `rateLimit(deps, key, limit, windowMs)`, `SERVER_MIGRATIONS` (sync appends migration 2, `events`), `ACCOUNT_DATA_TABLES` (sync adds `'events'`), and the `users.last_sync_at` column.
- Client: `useAccount()`, `getAccount()`, `onAccountChange()`, `markSessionExpired()` (sync calls it on a 401), and `ensureLinked()`. The account page has a `<SyncStatusSlot />` that renders nothing until sync fills it.

## Acceptance

- Unit tests for each rule, and integration tests against a local libSQL database for every endpoint, including each rate limit.
- A security pass by the lead (checklist below): brute force, session theft (cookie flags), cross-site requests, recovery-code reuse, revealing the recovery code without the password or from a stolen session cookie alone, the code never appearing in logs or any cache, timing of failed sign-ins, and oversized inputs.
- The app with no account behaves exactly as before, and makes no request to `/api/*`.

## Motion

Kept minimal: form feedback and the recovery code reveal (`animate`). Before the PR, run `find-animation-opportunities` on the feature and settle what it finds. Everything respects reduced motion (see the motion rules in `foundation/design-system`).

## Left to the builder (settled in planning)

- **Query layer:** plain SQL with `?` arguments through the `Db` adapter. No query builder or ORM.
- **Common-password list:** see Open decisions.
- **Cleanup of expired sessions and rate-limit rows:** opportunistic, above.
- **Client IP on Vercel:** the first `x-forwarded-for` entry when `VERCEL=1`, above.

## Implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking. One reviewer subagent per task checks spec and quality together (`CLAUDE.md`).

**Goal:** optional accounts that a learner can create, sign in to, recover with a code, and delete, served by Next.js route handlers on a swappable libSQL adapter, with an account page that never gates anything and a lead security pass before each merge.

**Architecture:** pure modules for rules, hashing, sealing, sessions, guards, and rate limits in `src/server/accounts/`, all taking their dependencies (`Db`, clock, random bytes, hasher, config) as arguments. One handler per endpoint, tested by calling it with a real `Request` against a temp `file:` libSQL database. Route files in `app/api/account/` are one line each. The page lives in `src/features/account/`, talks to the API through a small client, and hands sign-in state to the local store through one link module.

**Tech stack:** what's on `main` (Next.js 16.5.1, React 19.3.1, TypeScript 6.0.3, Zod 4.6.7, Vitest 5.1.2, Playwright 1.66.0, Node 26), plus `@libsql/client`.

**Spec:** this document, plus `docs/overview.md`, `CLAUDE.md`, `foundation/local-store`, `foundation/design-system`, and `accounts-and-sync/sync`.

### New dependencies

| Package | Version | Why |
| --- | --- | --- |
| `@libsql/client` | `0.18.0` (exact) | One MIT client for `file:` and `:memory:` (local dev and tests) and `libsql://` (Turso), with a `fetch`-only `/web` entry for hosted use, so the native part never ships to Vercel. It brings `libsql` and its per-platform prebuilt binaries as optional dependencies, all from `registry.npmjs.org`. |

Nothing else. Hashing, AES-GCM, random bytes, SHA-256, and constant-time compares come from `node:crypto`. No cookie, rate-limit, or auth library: each piece is a few lines and tested here. No `server-only` package: it throws when imported under Vitest, so an ESLint boundary does that job instead (Task 1).

### Global constraints

- Prefix every `npm` and `npx` command with `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/`. Every command below has it. Pin exact versions and run `npm run lockfile:check` after any install.
- Local only: no hosted database, outside account, paid service, secret, or deploy. Tests make their own key with `crypto.randomBytes(32)` at run time; no key or token is ever committed.
- Product guardrails: no email field anywhere, no analytics or third-party scripts, no AI helper, and nothing in the app waits on an account.
- Server code lives in `src/server/**` and `app/api/**` only. Client code never imports it, and server code never imports `@/store`, `@/ui`, or `@/features`. Shared pure code (the rules and the request and response schemas) lives in `src/accounts/` and imports nothing from Node.
- Server tests begin with `// @vitest-environment node`. They use low-cost hash settings from the harness (`memoryKiB: 1024, passes: 1`) for speed; one test pins the production settings.
- Route handlers export `runtime = 'nodejs'` and `dynamic = 'force-dynamic'`, and never touch the database at import time, so `next build` needs no environment.
- Playwright runs against the production build on this worktree's port (`portsFor(process.cwd()).app`, 4150 here, 4173 in CI). Screenshots and other output go to `/tmp/swk-shots`, never the repo.
- **Commits:** implementers leave their work uncommitted. The controller commits each task's code with the message in its last step, after `git status` shows nothing from `.data/`, `.env.local`, `test-results/`, `playwright-report/`, `.next/`, or `/tmp`. Tracker ticks are made in this doc as tasks finish and committed only with the last commit of each phase (`CLAUDE.md`).
- Each phase ends with a rebase on `origin/main`, `npm run verify`, a push, and a PR with `gh pr create --base main --head feature/accounts-and-sync --body-file <summary>`. The lead runs the security pass before merging.

### Review focus

1. **Parallel wrong passwords** for one username: at most 5 get checked, the rest get 429 (Task 7 and Task 8 tests).
2. **A stolen cookie alone** can't reveal or renew the recovery code, change the password, or delete the account, and its wrong guesses count toward the limit (Task 9 and Task 10 tests).
3. **Two cold starts migrating at once** on the same database: each migration applies once and both continue (Task 2 test).
4. **The store isn't ready at sign-in** (starting, `error`, or a fallback): the link waits and retries, and never clears or links a store that isn't ready (Phase 2 Task 3 tests).
5. **Never signed in:** zero requests to `/api/*` on any route (Phase 2 Task 7 test).
6. **Oversized or lying bodies** (a `Content-Length` of 100 with a 10 MB body, or no length at all): rejected with 413 after reading at most 4 KB (Task 6 test).

### File structure

```
.env.example                              names only
scripts/accounts/dev-env.mjs              writes .env.local for next dev (never overwrites)
src/accounts/rules.ts                     username, password length, recovery-code format (pure, shared)
src/accounts/schema.ts                    Zod request and response shapes and error codes (shared)
src/server/db/adapter.ts                  Db, SqlStatement, SqlResult, openDb
src/server/db/env.ts                      dbConfigFromEnv
src/server/db/migrations.ts               SERVER_MIGRATIONS, migrate, ACCOUNT_DATA_TABLES
src/server/accounts/common-passwords.ts   the blocklist (generated once, committed with its source note)
src/server/accounts/hash.ts               createHasher, PROD_HASH_PARAMS, needsRehash
src/server/accounts/recovery.ts           newRecoveryCode
src/server/accounts/seal.ts               loadKey, seal, unseal
src/server/accounts/sessions.ts           tokens, createSession, readSession, endSession(s)
src/server/accounts/cookies.ts            sessionCookie, clearSessionCookie, readSessionCookie
src/server/accounts/config.ts             AccountsConfig, configFromEnv
src/server/accounts/http.ts               HttpError, json, readJson, clientIp, guard
src/server/accounts/log.ts                logEvent (the only logger)
src/server/accounts/rate-limit.ts         rateLimit, refund, LIMITS, cleanup
src/server/accounts/users.ts              user queries
src/server/accounts/handlers.ts           one function per endpoint
src/server/accounts/deps.ts               AccountDeps, getAccountDeps, requireSession
src/server/testing/harness.ts             makeDeps (temp file: DB), call(), TEST_HASH_PARAMS
app/api/account/**/route.ts               one line per method
src/features/account/api.ts               fetch client
src/features/account/state.ts             the swk-account hint, useAccount
src/features/account/store-link.ts        setSignedIn and clearDevice hand-off
src/features/account/*.tsx                the page's views
tests/e2e/accounts-api.spec.ts            HTTP checks against the production build
tests/e2e/account.spec.ts                 the page
tests/e2e/accounts-helpers.ts             unique users and IPs per test
docs/design/explorations/16-account.html  the mockup (16 to 19 are this feature's numbers, settled in the root PROGRESS.md)
```

## Phase 1: server core (PR 1)

### Task 1: Dependency, database adapter, environment, and the server boundary

**Files:** create `src/server/db/adapter.ts`, `src/server/db/env.ts`, `src/server/db/adapter.test.ts`, `src/server/lint-boundary.test.ts`, `.env.example`, `scripts/accounts/dev-env.mjs`, `scripts/accounts/dev-env.test.ts`. Modify `package.json`, `package-lock.json`, `eslint.config.mjs`, `.gitignore` (add `.data/`), and `next.config.ts` only if Step 2 needs it.

**Interfaces:**

```ts
// adapter.ts
export type SqlValue = string | number | bigint | null | Uint8Array;
export interface SqlStatement { sql: string; args?: readonly SqlValue[] }
export interface SqlResult { rows: Record<string, SqlValue>[]; rowsAffected: number }
export interface Db {
  execute(stmt: SqlStatement): Promise<SqlResult>;
  batch(stmts: readonly SqlStatement[]): Promise<SqlResult[]>;   // one write transaction, all or nothing
  close(): void;
}
export function openDb(config: { url: string; authToken?: string },
  load?: { node(): Promise<typeof import('@libsql/client')>; web(): Promise<typeof import('@libsql/client/web')> }): Promise<Db>;
// env.ts
export function dbConfigFromEnv(env: Record<string, string | undefined>): { url: string; authToken?: string } | null;
```

- `openDb` uses `load.node` for `file:` and `:memory:`, `load.web` for `libsql:` and `https:`, and throws for anything else. Rows come back as plain objects (`intMode: 'number'`).
- `dbConfigFromEnv` reads `DATABASE_URL` then `TURSO_DATABASE_URL`, and `DATABASE_AUTH_TOKEN` then `TURSO_AUTH_TOKEN`. Empty strings count as missing.
- ESLint: a new block for `src/server/**` and `app/api/**` allows `node:*` (keeping the content-build ban). A new pattern for every other file in `app/**` and `src/**` bans `@/server`, `@/server/**`, and relative paths into `server/`, with the message "Server code is for app/api and src/server only." Files in `src/server/**` ban `@/store`, `@/ui`, and `@/features`. Test files stay exempt as today.

- [x] **Step 1:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm install --save-exact @libsql/client@0.18.0`, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run lockfile:check`. Expected: no messages, and `package.json` lists it under `dependencies` with no `^`.
- [x] **Step 2: Spike.** A throwaway `app/api/spike/route.ts` that opens `file:/tmp/swk-spike.db`, runs `select sqlite_version()`, and returns it. `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build`, start with `npm run start -- -p 4150` (Bash `run_in_background`), and `curl` it. Expected: a version string. If the build fails to bundle `libsql`, add `serverExternalPackages: ['@libsql/client', 'libsql']` to `next.config.ts` and note it here. If `@libsql/client` won't load under Node 26 at all, stop and report: the fallback is a `node:sqlite` adapter for `file:` and `:memory:` (built in, SQLite 3.54) with `@libsql/client/web` kept for hosted URLs, and it needs the user's OK. Delete the spike route.
- [x] **Step 3: Write the failing tests.** In `adapter.test.ts`, against a temp `file:` database (`fs.mkdtempSync(path.join(os.tmpdir(), 'swk-db-'))`):
  - `execute` with `?` arguments round-trips a row, and integers come back as `number`.
  - A `batch` whose second statement fails leaves nothing from the first.
  - `openDb({ url: 'libsql://x.turso.io', authToken: 't' }, fakeLoaders)` calls only `web`, `:memory:` calls only `node`, and `postgres://x` throws naming the scheme.
  - `dbConfigFromEnv`: `DATABASE_URL` wins over `TURSO_DATABASE_URL`, the Turso names are used alone, and `{ DATABASE_URL: '' }` gives `null`.

  In `lint-boundary.test.ts` (same pattern as `src/content/lint-boundary.test.ts`): `@/server/accounts/handlers` is blocked from `app/(learn)/account/page.tsx`, `src/features/account/api.ts`, and `src/store/index.ts`. `node:crypto` is allowed in `src/server/accounts/hash.ts` and `app/api/account/signup/route.ts`, and still blocked in `src/features/account/api.ts`. `@/store` is blocked from `src/server/accounts/handlers.ts`. `@/server/accounts/handlers` is allowed from `app/api/account/signup/route.ts`.

  In `dev-env.test.ts`: on a temp folder named `swekrunch-accounts-and-sync`, it writes `.env.local` with `DATABASE_URL=file:.data/accounts.db`, a `RECOVERY_CODE_KEY` that decodes to 32 bytes, and `SWK_SITE_ORIGIN=http://127.0.0.1:4150`. A second run leaves the file unchanged and prints that it exists.
- [x] **Step 4:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/server scripts/accounts`. Expected: FAIL.
- [x] **Step 5:** implement, write `.env.example` as in the spec, and add `"accounts:dev-env": "node scripts/accounts/dev-env.mjs"` to `package.json`.
- [x] **Step 6:** run Step 4 again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run lint` and `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: PASS.
- [x] **Step 6b (lead addition):** add `"engines": { "node": ">=24.7.0" }` to `package.json` (check it doesn't break `verify` or CI, which use Node 26), and state the minimum Node version (24.7, for built-in `crypto.argon2`) in the hosting-adapter section of this doc, since Vercel's Node version is the user's deploy-time choice.
- [x] **Step 7 (controller):** commit `feat(accounts): libSQL adapter, env names, and the server import boundary`.

### Task 2: Server schema and migrations

**Files:** create `src/server/db/migrations.ts`, `src/server/db/migrations.test.ts`.

**Interfaces:**

```ts
export interface ServerMigration { version: number; name: string; statements: readonly string[] }
export const SERVER_MIGRATIONS: readonly ServerMigration[];   // 1: 'accounts' (the Data section); sync appends 2
export const ACCOUNT_DATA_TABLES: readonly string[];          // ['sessions']; sync adds 'events'
export function migrate(db: Db, migrations?: readonly ServerMigration[]): Promise<{ from: number; to: number }>;
```

- `schema_migrations` is created with `CREATE TABLE IF NOT EXISTS` first. Each pending migration runs as one `batch` together with its `INSERT INTO schema_migrations`. If the batch fails and a re-read shows that version already applied (another instance won the race), it carries on; otherwise it throws `Error('migration <n> (<name>) failed: <cause>')`. Versions must run 1 to n with no gaps, checked before anything runs.

- [x] **Step 1: Write the failing tests** (temp `file:` database):
  - A new database ends at version 1 with `users`, `sessions`, `rate_limits`, and `schema_migrations`, and a second `migrate` is a no-op (`{ from: 1, to: 1 }`).
  - A migration 2 whose second statement fails leaves version 1 and no trace of its first statement.
  - Two `migrate` calls started together on two `Db` handles to the same file both resolve, and `schema_migrations` has one row per version.
  - Migrations `[1, 3]` throw a message containing `2` before creating anything.
  - **Account data tables:** every table in `sqlite_master` with a `user_id` column (from `pragma_table_info`) is in `ACCOUNT_DATA_TABLES`. Adding a test-only migration with a `user_id` table makes this check fail (proves it can fail).
  - `users.username` is unique: a second insert of the same name fails.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/server/db`. Expected: FAIL.
- [x] **Step 3:** implement.
- [x] **Step 4:** run it again. Expected: PASS.
- [x] **Step 5 (controller):** commit `feat(accounts): server schema with race-safe migrations`.

### Task 3: Rules and shared schemas

**Files:** create `src/accounts/rules.ts`, `src/accounts/rules.test.ts`, `src/accounts/schema.ts`, `src/server/accounts/common-passwords.ts`, `src/server/accounts/common-passwords.test.ts`.

**Interfaces:**

```ts
// rules.ts (pure, used by the page for inline hints and by the server)
export const USERNAME = { min: 3, max: 24, pattern: /^[a-z0-9_-]+$/ } as const;
export const PASSWORD = { min: 10, max: 128 } as const;
export function normalizeUsername(input: string): string;                    // trim + lowercase
export function usernameProblem(name: string): 'length' | 'characters' | null;
export function normalizePassword(input: string): string;                    // NFC
export function passwordProblem(pw: string): 'length' | null;                // code points
export const RECOVERY_ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ';
export function normalizeRecoveryCode(input: string): string | null;         // 16 alphabet chars, or null
export function formatRecoveryCode(normalized: string): string;              // "XXXX-XXXX-XXXX-XXXX"
// schema.ts: Zod objects for each request body and response, ACCOUNT_ERROR_CODES, AccountError
// common-passwords.ts
export function isCommonPassword(pw: string): boolean;                       // lowercase lookup in a Set
```

- [x] **Step 1: Write the failing tests:**
  - `normalizeUsername('  Mhonn_1 ')` is `'mhonn_1'`. `usernameProblem` gives `'length'` for `'ab'` and a 25-character name, `'characters'` for `'a b'`, `'é-name'`, and `'a.b'`, and `null` for `'a-b_c9'`.
  - `passwordProblem` counts code points: nine emoji plus one letter is 10 and passes, and 129 characters gives `'length'`. `normalizePassword('e\u0301')` (an `e` plus a combining accent) equals `'\u00e9'`.
  - `normalizeRecoveryCode('k7qd m2xp-9rwt 4hzb')` is `'K7QDM2XP9RWT4HZB'`. `'O'` reads as `'0'`, `'I'` and `'L'` as `'1'`. A `'U'`, 15 or 17 characters, or punctuation other than spaces and dashes gives `null`.
  - Each request schema rejects an unknown extra key (`.strict()`), and a username over 24 characters is rejected before any lookup.
  - `isCommonPassword('Password123')` and `isCommonPassword('qwertyuiop')` are true, and a random 16-character string is false. Every list entry is 10 to 128 characters (shorter ones are already rejected by length).
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/accounts src/server/accounts/common-passwords.test.ts`. Expected: FAIL.
- [x] **Step 3:** implement. Build the blocklist once from the source chosen in Open decisions (lowercased, 10 to 128 characters, deduplicated), commit it as a `Set` in `common-passwords.ts` with a header comment naming the source, its license, and the filter used.
- [x] **Step 4:** run it again. Expected: PASS.
- [x] **Step 5 (controller):** commit `feat(accounts): username, password, and recovery-code rules`.

### Task 4: Hashing, recovery codes, and sealing

**Files:** create `src/server/accounts/hash.ts`, `recovery.ts`, `seal.ts`, and their tests, plus `src/server/testing/harness.ts` (only `TEST_HASH_PARAMS` and `TEST_KEY()` for now).

**Interfaces:**

```ts
// hash.ts
export interface HashParams { memoryKiB: number; passes: number; parallelism: number; tagLength: number }
export const PROD_HASH_PARAMS: HashParams;    // { memoryKiB: 19456, passes: 2, parallelism: 1, tagLength: 32 }
export interface Hasher { hash(secret: string): Promise<string>; verify(stored: string, secret: string): Promise<boolean> }
export function createHasher(params?: HashParams): Hasher;
export function needsRehash(stored: string, params: HashParams): boolean;
export const DUMMY_SECRET: string;            // hashed lazily once per hasher; verified on unknown usernames
// recovery.ts
export function newRecoveryCode(random: (n: number) => Uint8Array): string;   // formatted
// seal.ts
export function loadKey(b64: string | undefined): Uint8Array;                  // throws unless exactly 32 bytes
export function seal(key: Uint8Array, plaintext: string, aad: string, random: (n: number) => Uint8Array): string;
export function unseal(key: Uint8Array, sealed: string, aad: string): string; // throws on any tamper or wrong AAD
```

- `hash` uses `crypto.argon2('argon2id', ...)` (promisified) with a 16-byte salt and writes a PHC string. `verify` reads the parameters from the string, recomputes, and compares with `timingSafeEqual`. A malformed stored string returns `false`, never throws.
- `newRecoveryCode` takes 16 random bytes and maps each byte's low 5 bits to the alphabet (32 divides 256, so there's no bias).
- `seal` uses AES-256-GCM with a 12-byte nonce, giving `v1.<nonce>.<ciphertext+tag>` in base64url.

- [x] **Step 1: Write the failing tests:**
  - `verify(await hash('correct horse battery'), 'correct horse battery')` is true; a one-letter change is false; `verify('not-a-phc', 'x')` is false.
  - The PHC string from `createHasher(PROD_HASH_PARAMS)` starts with `$argon2id$v=19$m=19456,t=2,p=1$` (one slow test pins the production settings).
  - Two hashes of the same secret differ (salt). `needsRehash` is true for an `m=1024` hash against `PROD_HASH_PARAMS` and false for a production one.
  - `newRecoveryCode` with a fixed byte source gives a fixed code, matches `/^[0-9A-HJKMNP-TV-Z]{4}(-[0-9A-HJKMNP-TV-Z]{4}){3}$/`, and `normalizeRecoveryCode` of it round-trips.
  - `unseal(key, seal(key, code, 'user:u1', rnd), 'user:u1')` round-trips. Wrong AAD (`'user:u2'`), a flipped ciphertext byte, a different key, and a `v2.` prefix each throw. `loadKey` throws for a missing key, for 31 bytes, and for non-base64.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/server/accounts`. Expected: FAIL.
- [x] **Step 3:** implement. Check the stability index of `crypto.argon2` in the Node 26 docs, and if it's marked experimental, note it in Open decisions.
- [x] **Step 3b (lead addition):** export `assertArgon2Available()` from `hash.ts`. It throws `Error('Accounts need Node 24.7 or newer: crypto.argon2 is missing in Node <version>. Pick a newer Node version for the deployment.')` when `typeof crypto.argon2 !== 'function'`. `createHasher` calls it, and the server config (Task 6) calls it at startup so the failure is at boot, not on the first sign-up. Test it by injecting a crypto stub without `argon2` and asserting the message.
- [x] **Step 4:** run it again. Expected: PASS.
- [x] **Step 5 (controller):** commit `feat(accounts): argon2id hashing, recovery codes, and sealed storage`.

### Task 5: Sessions and cookies

**Files:** create `src/server/accounts/sessions.ts`, `cookies.ts`, and their tests.

**Interfaces:**

```ts
// sessions.ts
export const SESSION_MS = 30 * 86_400_000;
export const RENEW_AFTER_MS = 86_400_000;
export function newSessionToken(random: (n: number) => Uint8Array): { token: string; hash: string };
export function hashToken(token: string): string;                             // SHA-256 hex
export function createSession(db: Db, userId: string, now: number, random: (n: number) => Uint8Array): Promise<{ token: string; expiresAt: number }>;
export function readSession(db: Db, token: string, now: number): Promise<{ userId: string; tokenHash: string; expiresAt: number; renewed: boolean } | null>;
export function endSession(db: Db, tokenHash: string): Promise<void>;
export function endSessions(db: Db, userId: string, opts?: { except?: string }): Promise<void>;
// cookies.ts
export function cookieName(secure: boolean): '__Host-swk_session' | 'swk_session';
export function sessionCookie(token: string, expiresAt: number, now: number, secure: boolean): string;
export function clearSessionCookie(secure: boolean): string;
export function readSessionCookie(req: Request, secure: boolean): string | null;
```

- `readSession` returns `null` for unknown, expired, or malformed tokens (wrong length or not base64url, checked before any query). If `renewed_at` is over a day old it moves `expires_at` to `now + SESSION_MS`, and the handler then sends a fresh cookie.

- [ ] **Step 1: Write the failing tests** (temp `file:` database with migrations):
  - The stored row holds `hashToken(token)`, never the token, and no column in `sessions` equals the token.
  - A session read 29 days later is valid; at 30 days plus 1 ms it's `null`. Reading it at day 2 renews it (`renewed: true`, new expiry), and a second read the same day doesn't write (`rowsAffected` spy stays 0).
  - `endSessions(db, 'u1', { except: h })` leaves only `h` for `u1` and doesn't touch `u2`.
  - `readSession` with `'x'`, a 1 KB string, or a token with `;` returns `null` without a query (spy on `db.execute`).
  - `sessionCookie(t, exp, now, true)` contains `__Host-swk_session=`, `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`, `Max-Age=2592000`, and no `Domain`. With `secure` false: `swk_session=`, no `Secure`, everything else the same. `clearSessionCookie` has `Max-Age=0`.
  - `readSessionCookie` finds the cookie among several and ignores a cookie with the other name.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/server/accounts`. Expected: FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** run it again. Expected: PASS.
- [ ] **Step 5 (controller):** commit `feat(accounts): hashed session tokens and cookies`.

### Task 6: Config, request guards, and logging

**Files:** create `src/server/accounts/config.ts`, `http.ts`, `log.ts`, and their tests.

**Interfaces:**

```ts
// config.ts
export interface AccountsConfig { origins: readonly string[]; secureCookies: boolean; trustProxy: boolean; recoveryKey: Uint8Array }
export function configFromEnv(env: Record<string, string | undefined>): AccountsConfig | { unavailable: string };
// http.ts
export class HttpError extends Error { constructor(status: number, code: AccountErrorCode, message: string, extra?: { field?: string; retryAfter?: number }) }
export function json(status: number, body: unknown, headers?: HeadersInit): Response;   // always Cache-Control: no-store
export function errorResponse(e: unknown): Response;                                    // HttpError as is; anything else is 500 'server'
export function checkOrigin(req: Request, config: AccountsConfig): void;               // throws 403 'origin'
export function readJson<T>(req: Request, schema: ZodType<T>, opts: { config: AccountsConfig; maxBytes: number }): Promise<T>;
export function clientIp(req: Request, config: AccountsConfig): string;
// log.ts
export function logEvent(name: string, fields: { status: number; code?: string }): void;
```

- `configFromEnv` derives the origins as in the spec. `secureCookies` is true when every origin is `https://`. It returns `{ unavailable }` (never throws) when the key is missing or bad, when there are no origins, or when `VERCEL_ENV` is `production` and any origin is `http://`.
- `readJson`, in order: `checkOrigin` (missing `Origin`, a non-matching one, or `Sec-Fetch-Site: cross-site` gives 403); `Content-Type` must be `application/json` (parameters allowed) or 415; a `Content-Length` over `maxBytes` is 413 before reading; the body is read from the stream and stops with 413 as soon as it passes `maxBytes`; bad JSON is 400 `invalid`; the schema's first issue becomes 400 `invalid` with `field` and a message naming the rule, never the value.
- `logEvent` writes one `console.info` line of JSON: `{ event, status, code }`. Handlers never call `console` directly.

- [ ] **Step 1: Write the failing tests:**
  - Config: `SWK_SITE_ORIGIN=https://swekrunch.build-with-mhonn.dev` gives `secureCookies: true`. `http://127.0.0.1:4150` gives `false` and also allows `http://localhost:4150`. With `VERCEL=1`, `VERCEL_URL=pr-1.vercel.app` adds `https://pr-1.vercel.app`. `VERCEL_ENV=production` with an http origin, a missing key, and a 31-byte key each give `unavailable`.
  - Origin: a matching `Origin` passes; `https://evil.example`, `null`, a missing header, and `Sec-Fetch-Site: cross-site` with a matching origin each throw 403.
  - Content type: `text/plain` and `application/x-www-form-urlencoded` give 415; `application/json; charset=utf-8` passes.
  - Size: a 4,097-byte body gives 413; a stream that claims `Content-Length: 100` and sends 10 MB gives 413 after reading at most 8 KB (a counting stream); a body with no length header over the limit gives 413.
  - A schema failure on `password` gives `{ code: 'invalid', field: 'password' }`, and the response text doesn't contain the submitted password.
  - `clientIp`: with `trustProxy` false, `x-forwarded-for: 1.2.3.4` is ignored (`'local'`); with it true, `'1.2.3.4, 10.0.0.1'` gives `'1.2.3.4'`.
  - `errorResponse(new Error('db password=hunter2'))` is 500 with body `{ error: { code: 'server', message: 'Something went wrong.' } }`, and every response from `json` has `Cache-Control: no-store`.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/server/accounts`. Expected: FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** run it again. Expected: PASS.
- [ ] **Step 5 (controller):** commit `feat(accounts): origin, content-type, and size guards with redacted logging`.

### Task 7: Rate limits

**Files:** create `src/server/accounts/rate-limit.ts` and its test.

**Interfaces:**

```ts
export const LIMITS = {
  signinUser: { limit: 5, windowMs: 15 * 60_000 },
  signinIp: { limit: 20, windowMs: 15 * 60_000 },
  signupIp: { limit: 5, windowMs: 60 * 60_000 },
  recoverUser: { limit: 5, windowMs: 60 * 60_000 },
  codeUser: { limit: 5, windowMs: 60 * 60_000 },
} as const;
export interface Hit { key: string; windowStart: number }
export function rateLimit(db: Db, key: string, rule: { limit: number; windowMs: number }, now: number): Promise<Hit>;  // throws 429
export function refund(db: Db, hit: Hit): Promise<void>;
export function ipKey(prefix: 'signin' | 'signup', ip: string): string;   // "<prefix>:ip:<sha256 hex>"
export function cleanup(db: Db, now: number, state: { lastRun: number }): Promise<void>;
```

- `rateLimit` runs `INSERT INTO rate_limits (key, window_start, count) VALUES (?, ?, 1) ON CONFLICT (key, window_start) DO UPDATE SET count = count + 1 RETURNING count`. Over the limit, it throws `HttpError(429, 'rate-limited', ..., { retryAfter })`, where `retryAfter` is the seconds until the window ends, rounded up. `refund` lowers the count by 1, never below 0.
- `cleanup` runs at most once an hour (`state.lastRun`), deleting up to 500 expired sessions and 500 rate-limit rows from windows that ended over an hour ago.

- [ ] **Step 1: Write the failing tests** (temp `file:` database):
  - Five hits on one key pass, and the sixth throws 429 with `retryAfter` equal to the rest of the window. A hit in the next window passes.
  - **Parallel:** 20 `rateLimit` calls started together on one key let exactly 5 through.
  - After 5 hits and 1 refund, one more hit passes.
  - `ipKey('signin', '1.2.3.4')` doesn't contain `1.2.3.4`, and the same IP gives the same key.
  - `cleanup` deletes an expired session and an old window and keeps a live session and the current window. A second call within the hour does nothing (spy).
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/server/accounts/rate-limit.test.ts`. Expected: FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** run it again. Expected: PASS.
- [ ] **Step 5 (controller):** commit `feat(accounts): atomic fixed-window rate limits and cleanup`.

### Task 8: Sign up, sign in, sign out, and me

**Files:** create `src/server/accounts/users.ts`, `handlers.ts`, `deps.ts`, `src/server/accounts/handlers.signin.test.ts`. Extend `src/server/testing/harness.ts`.

**Interfaces:**

```ts
// deps.ts
export interface AccountDeps {
  db: Db; hasher: Hasher; config: AccountsConfig;
  now(): number; random(n: number): Uint8Array; cleanupState: { lastRun: number };
}
export function getAccountDeps(): Promise<AccountDeps>;        // memoized per process: env config, openDb, migrate; throws HttpError 503 'unavailable'
export function requireSession(req: Request, deps: AccountDeps): Promise<{ userId: string; tokenHash: string; renewCookie: string | null }>;  // throws 401 'signed-out'
// handlers.ts
export type Handler = (req: Request, deps: AccountDeps) => Promise<Response>;
export const handlers: { signup: Handler; signin: Handler; signout: Handler; me: Handler;
  recover: Handler; password: Handler; deleteAccount: Handler; showCode: Handler; newCode: Handler };
export function route(name: keyof typeof handlers): (req: Request) => Promise<Response>;  // getAccountDeps + handler + errorResponse + logEvent
// testing/harness.ts
export function makeDeps(overrides?: Partial<AccountDeps>): Promise<AccountDeps & { cleanup(): void }>;  // temp file: DB, TEST_HASH_PARAMS, TEST_KEY, origin http://127.0.0.1:4150, fixed clock
export function call(deps: AccountDeps, name: keyof typeof handlers, init: { method?: string; body?: unknown; cookie?: string; ip?: string; origin?: string | null }): Promise<{ status: number; body: Record<string, unknown> & { error?: AccountError }; cookie: string | null; headers: Headers }>;
```

- **signup:** `readJson`, `rateLimit(signupIp)`, check the username rule and the blocklist (400 `invalid`, `field: 'password'`, "That password is too common."), then hash the password, make a code, hash and seal it, insert the user (a unique-constraint error becomes 409 `taken`), create a session, and return 201. Opportunistic `cleanup`.
- **signin:** `rateLimit` on `signinIp` and `signinUser` first. Look up the user; an unknown user verifies the dummy hash. Wrong: 401 `wrong-credentials`, counters kept. Right: refund both, rehash if `needsRehash`, create a session, 200.
- **signout:** `requireSession`; `{ everywhere: true }` ends every session for the user, otherwise this one; clears the cookie. With no valid session it still clears the cookie and returns 200 (signing out is never an error).
- **me:** `requireSession`, then the user row; a renewed session also gets a fresh cookie.

- [ ] **Step 1: Write the failing tests** in `handlers.signin.test.ts`, through `call`:
  - Sign-up returns 201 with a code that matches the format, a session cookie, and `userId`. The `users` row has no column equal to the password or the code, and `unseal(recovery_enc)` equals the code.
  - Sign-up with `'Mhonn'` then `'mhonn'` gives 409 `taken`. A common password gives 400 with `field: 'password'`. A 2-character username gives 400 `field: 'username'`. A body with an `email` key gives 400 (strict schema).
  - The sixth sign-up from one IP in an hour is 429 with `Retry-After`; from another IP it passes.
  - Sign-in with the right password gives 200 and a cookie that `me` accepts. Unknown user and wrong password give the same status and identical bodies, and both call `hasher.verify` exactly once (spy).
  - Five wrong passwords, then the right one: 429 (the counter is kept). A different username from the same IP still works until 20 failures.
  - **Parallel:** 10 wrong sign-ins started together for one username give 5 responses of 401 and 5 of 429, and `hasher.verify` ran 5 times.
  - A right sign-in refunds: 4 wrong plus 1 right, then 4 more wrong, all 401 (no 429).
  - `me` without a cookie is 401 `signed-out`; with a cookie whose session was ended, 401. Every response has `Cache-Control: no-store`.
  - `signout` ends only this session; `{ everywhere: true }` ends both sessions of a user signed in twice; both clear the cookie. Signing out with no cookie gives 200.
  - A hash stored with `m=1024` is upgraded on the next right sign-in when the deps use higher settings.
  - The 503 path: `getAccountDeps` with an env missing `RECOVERY_CODE_KEY` makes `route('me')` return 503 `unavailable`.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/server/accounts`. Expected: FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** run it again. Expected: PASS.
- [ ] **Step 5 (controller):** commit `feat(accounts): sign up, sign in, sign out, and me`.

### Task 9: Recover, change password, and delete

**Files:** modify `src/server/accounts/handlers.ts`, `users.ts`. Create `src/server/accounts/handlers.manage.test.ts`.

- **recover:** `rateLimit(recoverUser)` first. Unknown user verifies the dummy hash. A code that fails `normalizeRecoveryCode` still counts. Right code and valid new password: in one `batch`, set the new password hash, the new code's hash and seal, and delete every session; then create a session here and return the new code.
- **password:** `requireSession`, `rateLimit(signinUser)` for the user, verify `currentPassword` (wrong: 401, counted), check `newPassword` rules and blocklist, update, `endSessions(except: this one)`, refund on success.
- **deleteAccount:** `requireSession`, `rateLimit(signinUser)`, verify `password`, then one `batch` deleting from every table in `ACCOUNT_DATA_TABLES`, the user's rate-limit rows (`signin:user:<name>`, `recover:user:<name>`, `code:user:<id>`), and the user. Clears the cookie.

- [ ] **Step 1: Write the failing tests:**
  - Recover with the sign-up code: 200, a new code different from the old one, and a cookie. The old password and the old cookie (from sign-up) stop working; the new password works.
  - **Reuse:** the same code again gives 401. The new code works once.
  - Recover with user A's code against user B: 401. Wrong code and unknown user give identical bodies and one dummy or real verify each.
  - The sixth recovery attempt for a username in an hour is 429, even if the sixth has the right code. A malformed code counts.
  - Change password with a wrong current password: 401, and it counts: after 5 wrong, a sign-in with the right password is 429. With the right one: 200, the other session is ended, this one still works, the new password signs in.
  - **Stolen cookie:** with only the cookie, `password` and `deleteAccount` without the password give 400, and with a wrong one 401; nothing changes.
  - Delete with the right password: 200, cookie cleared. Every table in `ACCOUNT_DATA_TABLES` and `users` has no row for that user, no `rate_limits` key contains the username or ID, the old cookie gets 401 from `me`, and the username can sign up again with a new `userId`.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/server/accounts`. Expected: FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** run it again. Expected: PASS.
- [ ] **Step 5 (controller):** commit `feat(accounts): recovery, password change, and account deletion`.

### Task 10: Showing and renewing the recovery code

**Files:** modify `src/server/accounts/handlers.ts`. Create `src/server/accounts/handlers.code.test.ts`.

- **showCode:** `requireSession`, `rateLimit(codeUser)` and `rateLimit(signinUser)`, verify `password` (wrong: 401, kept), `unseal` with AAD `user:<id>`, return `{ recoveryCode }`. Refund `signinUser` on success (the `codeUser` hit stays, so 5 reveals an hour is the cap).
- **newCode:** the same checks, then a new code, its hash and seal in one update, return it.

- [ ] **Step 1: Write the failing tests:**
  - Show with the right password returns the sign-up code, with `Cache-Control: no-store`. Without a cookie: 401 `signed-out`. With a cookie and no password: 400. With a cookie and a wrong password: 401.
  - The sixth show in an hour is 429 even with the right password, and a seventh after the window passes.
  - New code: the returned code differs, recovery with the old one fails, recovery with the new one works, and show returns the new one.
  - A `recovery_enc` with one byte flipped makes show return 500 `server`, the body has no detail, and the log line has `code: 'server'` and no code text.
  - **Logs never leak** (in this file and Tasks 8 and 9 via a shared `afterEach`): every `console.*` call made during the tests is captured, and none contains any password, recovery code, session token, or username used in that test.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/server/accounts`. Expected: FAIL.
- [ ] **Step 3:** implement, and add the shared log check to the harness.
- [ ] **Step 4:** run it again. Expected: PASS.
- [ ] **Step 5 (controller):** commit `feat(accounts): password-gated recovery code reveal and renewal`.

### Task 11: Route files, the Playwright server, and HTTP checks

**Files:** create `app/api/account/route.ts` (DELETE), `app/api/account/{signup,signin,signout,recover,password,me}/route.ts`, `app/api/account/recovery-code/route.ts`, `app/api/account/recovery-code/new/route.ts`, `tests/e2e/accounts-helpers.ts`, `tests/e2e/accounts-api.spec.ts`. Modify `playwright.config.ts` and `scripts/playwright-config.test.ts`.

- Each route file is `export const runtime = 'nodejs'; export const dynamic = 'force-dynamic'; export const POST = route('signup');` (or `GET`, `DELETE`).
- `playwright.config.ts` adds `webServer.env` (merged over `process.env`): `DATABASE_URL=file:<os.tmpdir()>/swk-accounts-e2e-<port>-<Date.now()>.db`, a `RECOVERY_CODE_KEY` from `crypto.randomBytes(32)` made when the config loads, `SWK_SITE_ORIGIN=<baseURL>`, and `SWK_TRUST_PROXY=1`. A real `.env.local` doesn't leak in, because these win.
- `accounts-helpers.ts`: `newUser(testInfo)` gives a unique username (`u` plus the worker index plus random hex, at most 24 characters) and a long random password; `uniqueIp(testInfo)` gives a `10.x.y.z` from the test's ID, set as `x-forwarded-for` on the request context or through `context.setExtraHTTPHeaders`; `noteSecret(value)` appends every password, code, and token a test sees to `/tmp/swk-accounts-secrets.txt` for the lead's log check (security pass item 6).

- [ ] **Step 1: Write the failing tests.** In `scripts/playwright-config.test.ts`: `webServer.env` has `DATABASE_URL` starting with `file:`, a key that decodes to 32 bytes, `SWK_SITE_ORIGIN` equal to `use.baseURL`, and `SWK_TRUST_PROXY` `'1'`.

  In `accounts-api.spec.ts` (`desktop` project only, `test.skip` on the others; the API doesn't depend on the device), with Playwright's `request` fixture and `Origin: <baseURL>`:
  - Sign up, `me` with the cookie (200, the username), sign out, `me` (401).
  - The `Set-Cookie` from sign-up has `HttpOnly`, `SameSite=Lax`, `Path=/`, and `Max-Age=2592000` (no `Secure` over http; the Secure case is Task 5's unit test).
  - A POST with `Origin: https://evil.example` is 403, and one with no `Origin` is 403. A `text/plain` POST is 415. A 5 KB body is 413.
  - Every `/api/account/*` response has `Cache-Control: no-store`. `GET /api/account/signup` is 405.
  - The sixth wrong sign-in from one `x-forwarded-for` is 429 with a `Retry-After` header.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test tests/e2e/accounts-api.spec.ts`. Expected: FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run scripts/playwright-config.test.ts`. Expected: PASS.
- [ ] **Step 5:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run verify`. Expected: PASS, including every existing suite unchanged.
- [ ] **Step 6 (controller):** commit `feat(accounts): API routes and HTTP checks against the production build`, with this doc's Phase 1 tracker ticks. Rebase on `origin/main`, run `verify` again, push, open PR 1 ("Accounts phase 1: server core"), and message the lead with the link, what to try to break (Review focus 1 to 3 and 6), and the security checklist below.

## Phase 2: the account page (PR 2)

**Needs on `main` before Task 2:** design-system Tasks 3 to 10 (buttons, sheet, tabs, cards) and Task 12 (motion tokens), and local-store Task 9 (`clearDevice` and `reset`). If any is missing when Phase 2 starts, tell the lead; Task 1 (the mockup) can go ahead without them.

### Task 1: Account page mockup (gated: the user approves before Task 4)

**Files:** create `docs/design/explorations/16-account.html` (16 to 19 are this feature's numbers, settled in the root PROGRESS.md).

- **Mockup approval:** pending (the user).

- [ ] **Step 1:** build a standalone HTML mockup from the approved references (`02-light-dark.html` for both styles, `05-layouts.html` layout B, `07-path.html` for the frame and nav), at phone (390 wide) and desktop (1280 wide), in light and dark, with a toggle for each. It uses the shared tokens and fonts from `10-contrast.html` and has no third-party scripts. States, each one switchable:
  - signed out: Sign in and Create account, with "Forgot your password? Use your recovery code"
  - the sign-up code step: the code in mono groups, Copy, Download, "Progress on this device will be added to your account," the plain warning about losing both, and the "I saved my recovery code" tick that enables Done
  - recovery: username, code, new password, then the new code step
  - signed in: the username, the sync status slot (an empty placeholder sync fills later), Show recovery code (password prompt, then the code), Make a new code, Change password, Sign out, Sign out everywhere, Sign out and clear this device, and Delete account (password plus typing the username)
  - session expired, offline, rate limited ("Too many tries. Try again in 15 minutes."), accounts unavailable, and a field error
  - Swek appears only where the approved style already puts it, and nowhere resembling another character.
- [ ] **Step 2:** prototype the two motion moments in the mockup with the shared timings from `12-motion.html` (or design-system Task 12's tokens): the code reveal and inline form feedback. Show the reduced-motion version (a fade) behind a toggle. Text and controls stay still.
- [ ] **Step 3:** check it with Playwright MCP at both sizes and both themes, screenshots to `/tmp/swk-shots`. Figure text is at least 11px on a phone, body text 16px, inputs 16px (no iOS zoom), and contrast is AA.
- [ ] **Step 4:** show it to the user and record the decision on the approval line above. Don't start Task 4 until it says approved.
- [ ] **Step 5 (controller):** commit `docs(design): account page mockup` (the mockup only; the tracker waits for the phase end).

### Task 2: API client and account state

**Files:** create `src/features/account/api.ts`, `api.test.ts`, `state.ts`, `state.test.ts`.

**Interfaces:**

```ts
// api.ts
export type ApiError = AccountError | { code: 'offline'; message: string };
export type ApiResult<T> = { ok: true; value: T } | { ok: false; error: ApiError };
export function createAccountApi(fetchImpl?: typeof fetch): {
  signup(b: SignupBody): Promise<ApiResult<{ userId: string; username: string; recoveryCode: string }>>;
  signin(b: SigninBody): Promise<ApiResult<{ userId: string; username: string }>>;
  signout(everywhere?: boolean): Promise<ApiResult<void>>;
  recover(b: RecoverBody): Promise<ApiResult<{ userId: string; username: string; recoveryCode: string }>>;
  changePassword(b: PasswordBody): Promise<ApiResult<void>>;
  deleteAccount(password: string): Promise<ApiResult<void>>;
  me(): Promise<ApiResult<{ userId: string; username: string; lastSyncAt: number | null }>>;
  showCode(password: string): Promise<ApiResult<{ recoveryCode: string }>>;
  newCode(password: string): Promise<ApiResult<{ recoveryCode: string }>>;
};
// state.ts
export type AccountState =
  | { kind: 'signed-out' }
  | { kind: 'signed-in'; userId: string; username: string; session: 'ok' | 'expired' };
export const ACCOUNT_KEY = 'swk-account';
export function getAccount(): AccountState;                         // never throws; bad or blocked storage reads as signed out
export function onAccountChange(fn: (s: AccountState) => void): () => void;   // includes other tabs, via 'storage'
export function useAccount(): AccountState;                         // 'signed-out' during prerender
export function rememberAccount(a: { userId: string; username: string }): void;
export function markSessionExpired(): void;
export function forgetAccount(): void;
```

- Every call uses `credentials: 'same-origin'`, `Content-Type: application/json`, and `cache: 'no-store'`. A network failure becomes `offline`. A response that isn't the expected shape becomes `{ code: 'server' }`.

- [ ] **Step 1: Write the failing tests** (happy-dom, a fake `fetch`):
  - `signin` posts JSON to `/api/account/signin` with `cache: 'no-store'`, and a 429 body comes back as `{ ok: false, error: { code: 'rate-limited', retryAfter: 900 } }`. A rejected `fetch` gives `offline`.
  - `getAccount()` with nothing stored, with `'not json'`, and with `localStorage.getItem` throwing is `{ kind: 'signed-out' }`.
  - `rememberAccount` then `getAccount` gives `session: 'ok'`; `markSessionExpired` gives `'expired'`; `forgetAccount` gives signed out. Listeners get each change, and a `storage` event from another tab reaches them.
  - The stored JSON never has a key other than `userId`, `username`, and `session`.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/account`. Expected: FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** run it again. Expected: PASS.
- [ ] **Step 5 (controller):** commit `feat(account): API client and signed-in hint`.

### Task 3: The local-store link

**Files:** create `src/features/account/store-link.ts`, `store-link.test.ts`.

**Interfaces:**

```ts
type StoreDeps = Pick<typeof import('@/store'), 'getStatus' | 'onStatus' | 'setSignedIn' | 'clearDevice'>;
export function createStoreLink(store: StoreDeps, opts?: { readyTimeoutMs?: number }): {
  signedIn(userId: string): Promise<'linked' | 'pending'>;   // 'pending' when the store isn't ready yet; links on the next ready status
  signedOut(opts: { clear: boolean }): Promise<'done' | 'store-not-ready'>;
  ensureLinked(): Promise<void>;                            // from the hint; idempotent
};
```

- `signedIn` waits up to `readyTimeoutMs` (default 10 s) for `state: 'ready'`, then calls `setSignedIn(true, userId)`. If the store is still not ready, it returns `'pending'` and links on the next `ready` status in this tab. `ensureLinked` does the same from the hint, and the account page calls it on mount. (Sync calls it too, when it starts.)
- `signedOut` never runs against a store that isn't ready: it returns `'store-not-ready'`, and the page says the device copy couldn't be updated and to try again. With `clear`, it calls `setSignedIn(false)` and then `clearDevice()`.

- [ ] **Step 1: Write the failing tests** (a fake store with a controllable status):
  - Ready store: `signedIn('u1')` calls `setSignedIn(true, 'u1')` once and returns `'linked'`.
  - **Store in `error` with `unavailable`** (OPFS held by a closing tab): `signedIn` returns `'pending'` and calls nothing. When the status turns `ready`, it calls `setSignedIn(true, 'u1')` once.
  - **Store `starting` forever:** after the timeout, `'pending'`; `clearDevice` and `setSignedIn` were never called.
  - `signedOut({ clear: true })` on a ready store calls `setSignedIn(false)` and then `clearDevice()`, in that order. On a store in `error`, it returns `'store-not-ready'` and calls neither.
  - `ensureLinked()` with a signed-in hint calls `setSignedIn(true, userId)`; with no hint it calls nothing; called twice it's harmless (the store's handler is idempotent for the same account).
  - The module never calls `reset` or `append` (the fake store has neither, so the types prove it, and a test asserts the fake's call log).
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/account`. Expected: FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** run it again. Expected: PASS.
- [ ] **Step 5 (controller):** commit `feat(account): hand sign-in state to the local store only when it is ready`.

### Task 4: Signed-out views: sign up, sign in, and recovery (after the mockup is approved)

**Files:** create `src/features/account/account-screen.tsx`, `signed-out.tsx`, `code-step.tsx`, `account.module.css`, and `account-screen.test.tsx`. Modify `app/(learn)/account/page.tsx` and delete `placeholder.tsx`.

- Build to the approved mockup with `@/ui` components and tokens only (no raw colors, no literal timings). Forms are real `<form>`s with labels, `autocomplete` set (`username`, `new-password`, `current-password`; the code field `off` with `autocapitalize="characters"` and `spellcheck={false}`), and inline hints from `src/accounts/rules.ts`.
- The code step: Copy uses `navigator.clipboard.writeText` (a failure says to copy by hand); Download makes `swekrunch-recovery-code.txt` from a Blob. Done is disabled until the tick. The code lives only in component state and is dropped on unmount and on `visibilitychange` to hidden.
- After a successful sign-up, sign-in, or recovery: `rememberAccount`, then `storeLink.signedIn(userId)`. A `'pending'` result shows "Signed in. This device's progress will be added once its storage is ready."
- Errors in plain words from `code`; a 429 turns `retryAfter` into minutes.

- [ ] **Step 1: Write the failing tests** (happy-dom, fake API and fake store link):
  - Sign up shows the code step; Done is disabled until the tick; Done shows the signed-in view. `rememberAccount` and `signedIn` were called with the returned `userId`.
  - The code isn't in `localStorage`, `sessionStorage`, or `document.cookie` at any point, and hiding the page clears it from the DOM.
  - A 409 shows "That username is taken." under the username field. A 429 with `retryAfter: 900` shows "Too many tries. Try again in 15 minutes."
  - Offline (`navigator.onLine` false): every submit is disabled and the offline note shows.
  - There's no email field in any view (no `type="email"`, no label containing "email").
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/account`. Expected: FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** run it again. Expected: PASS.
- [ ] **Step 5 (controller):** commit `feat(account): sign up, sign in, and recovery views`.

### Task 5: Signed-in views: code, password, sign out, and delete

**Files:** create `src/features/account/signed-in.tsx`, `sync-status-slot.tsx`, `signed-in.test.tsx`. Modify `account-screen.tsx`.

- On mount with a signed-in hint: `ensureLinked()`, then `me()`. A 401 calls `markSessionExpired()` and shows the expired view with the username filled in. Offline shows the remembered username and disables actions.
- Show recovery code and Make a new code each ask for the password inline, then reveal (Task 7 adds the motion). The code clears on hide and on leaving the page.
- Change password: current and new; success says other devices were signed out.
- Sign out, Sign out everywhere, Sign out and clear: server first; only on success, `storeLink.signedOut({ clear })` and `forgetAccount()`. While the store reports `usingFallback`, the clear option says it clears only this browser's temporary copy.
- Delete account: password plus typing the username; on success `storeLink.signedOut({ clear: false })` and `forgetAccount()`, then a note that this device kept its progress.
- `<SyncStatusSlot />` renders nothing; sync replaces its body.

- [ ] **Step 1: Write the failing tests:**
  - `me` returning 401 shows "Your session ended" and sets the hint to `expired`, without calling `setSignedIn(false)`.
  - Show code with a wrong password shows "Username or password is wrong." and no code; with the right one, the code; hiding the tab removes it.
  - Sign out and clear with a server failure changes nothing locally (no store call, hint kept). With success, the store link got `{ clear: true }` and the hint is gone.
  - Delete is disabled until the typed username matches, then calls `deleteAccount` with the password.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/account`. Expected: FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** run it again. Expected: PASS.
- [ ] **Step 5 (controller):** commit `feat(account): recovery code, password, sign out, and delete views`.

### Task 6: Motion

**Files:** modify `src/features/account/*.tsx` and `account.module.css`.

- [ ] **Step 1:** add the two approved moments with `animate` and the shared motion tokens: the code reveal (opacity and a small transform) and inline form feedback. Reduced motion swaps both for a fade. Text being read and the inputs stay still.
- [ ] **Step 2:** run `find-animation-opportunities` on `src/features/account`, settle each finding (apply with tokens, or reject with a one-line reason recorded here). If it feels heavy, run `remove-animations`.
- [ ] **Step 3 (controller):** commit `polish(account): code reveal and form feedback motion`.

### Task 7: End-to-end suites

**Files:** create `tests/e2e/account.spec.ts`. Modify `tests/e2e/accounts-helpers.ts`.

- [ ] **Step 1: Write the tests** (all 6 projects unless marked; each test uses `newUser` and `uniqueIp`):
  - **Never signed in, nothing leaves the device:** a fresh context visits every route from `routes.spec.ts` and the account page, and records zero requests to `/api/` and zero requests to any other origin.
  - Sign up, tick, Done: the signed-in view shows the username. An event appended through `window.__swkStore` before sign-up, then marked synced, is back in `listUnsynced()` after it (a new account marks everything unsynced, so the link ran).
  - Sign out and sign in again: the same username shows. Sign out and clear: `query('summary').events` is 0 after a reload.
  - Recovery with the saved code: signs in, shows a new code; the old code then fails with the plain message.
  - Show recovery code needs the password; the code is absent from `localStorage`, `sessionStorage`, Cache Storage keys, and `listUnsynced()` payloads.
  - Two tabs (Chromium): signing out in tab A updates tab B's account page without a reload.
  - Offline (Chromium, `context.setOffline(true)` after load): the page shows the offline note and disabled forms, and the rest of the app still works.
  - Six wrong sign-ins show the rate-limit message.
  - **Reset follows the account** (needs local-store Task 9): signed in, `reset()` leaves a `reset` event in `listUnsynced()`; signed out, `reset()` gives a new `deviceId()`.
  - Reduced motion (`reducedMotion: 'reduce'`): revealing the code runs only opacity animations (`getAnimations()`), tagged `@motion`.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test tests/e2e/account.spec.ts`. Expected: PASS in all 6 projects (marked cases skipped elsewhere).
- [ ] **Step 3:** with Playwright MCP, check the built page at phone and desktop, light and dark, against the mockup; screenshots to `/tmp/swk-shots`.
- [ ] **Step 4:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run verify`. Expected: PASS.
- [ ] **Step 5 (controller):** commit `test(account): end-to-end account flows`, with this doc's Phase 2 tracker ticks and `docs/accounts-and-sync/PROGRESS.md`. Rebase, `verify`, push, open PR 2 ("Accounts phase 2: account page"), and message the lead with the link, Review focus 4 and 5, and the checklist below.

## Security pass (the lead, before merging each PR)

The lead checks out the branch, runs `verify`, and works through the items that apply to the PR (Phase 1: 1 to 10 and 13; Phase 2: all). Results go on the PR as a comment.

1. **Brute force:** six wrong sign-ins for one username give 429 with `Retry-After`; 21 failures from one IP across usernames give 429; 20 parallel wrong attempts get at most 5 password checks (Task 8 test plus a manual `curl` loop against `next start`).
2. **Session theft:** in a production-like config (`SWK_SITE_ORIGIN=https://...`), the cookie is `__Host-swk_session` with `Secure`, `HttpOnly`, `SameSite=Lax`, `Path=/`, and no `Domain`. `document.cookie` in the page is empty. The token appears in no response body and no table. Sign out everywhere kills a copied cookie; a password change kills the others; recovery kills all.
3. **Cross-site requests:** a POST from another origin, with no `Origin`, with `Sec-Fetch-Site: cross-site`, or as a `text/plain` or form body is refused (403 or 415). `GET /api/account/me` changes nothing but the session expiry.
4. **Recovery-code reuse:** a used code fails; the old code fails after "Make a new code"; one account's code fails on another.
5. **Revealing the code:** no reveal without the password, even with a valid cookie; wrong passwords from a stolen cookie count toward the sign-in limit; the sixth reveal in an hour is 429.
6. **Never logged or cached:** start `next start` by hand on the worktree's port with the same env the Playwright config sets and its output in `/tmp/swk-accounts-server.log`, run the account suites with `PW_REUSE=1`, then grep the log for every password, code, and token the tests used (the e2e helper writes them to `/tmp/swk-accounts-secrets.txt`): no matches. Every `/api/account/*` response is `no-store`, and once app-shell Task 5 is on `main`, the service worker never caches `/api/*`.
7. **Timing:** unknown username and wrong password each run exactly one argon2 check (Task 8 spy). By hand, 50 of each against `next start` give medians within a few milliseconds of each other.
8. **Oversized inputs:** a 5 KB body is 413; a lying `Content-Length` is 413 without reading the whole stream; a 129-character password and a 25-character username are 400; an extra `email` key is 400.
9. **At rest:** a `.data/accounts.db` dump has no plaintext code or password; a wrong key or a tampered row makes reveal fail with a bare 500.
10. **Enumeration:** sign-in and recovery failures have identical bodies for unknown and known usernames.
11. **Guardrails (Phase 2):** a never-signed-in context makes zero `/api` and zero cross-origin requests on every route; there's no email field; no new third-party script or font request.
12. **The store boundary (Phase 2):** with the store forced to `memory` or held in `error`, sign-in doesn't link or clear it; the account code never writes a `reset` event or calls `append`.
13. **Dependencies:** `npm run lockfile:check` is clean, `@libsql/client` is pinned exactly, and `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm audit --omit=dev` has no high or critical finding (or each one is explained on the PR).

## Tracker

**Phase 1: server core (PR 1)**
- [ ] Task 1: Dependency, database adapter, environment, and the server boundary
- [ ] Task 2: Server schema and migrations
- [ ] Task 3: Rules and shared schemas
- [ ] Task 4: Hashing, recovery codes, and sealing
- [ ] Task 5: Sessions and cookies
- [ ] Task 6: Config, request guards, and logging
- [ ] Task 7: Rate limits
- [ ] Task 8: Sign up, sign in, sign out, and me
- [ ] Task 9: Recover, change password, and delete
- [ ] Task 10: Showing and renewing the recovery code
- [ ] Task 11: Route files, the Playwright server, and HTTP checks; PR 1 opened
- [ ] Lead security pass on PR 1, and merged

**Phase 2: the account page (PR 2)**
- [ ] Task 1: Account page mockup (approval pending)
- [ ] Task 2: API client and account state
- [ ] Task 3: The local-store link
- [ ] Task 4: Signed-out views
- [ ] Task 5: Signed-in views
- [ ] Task 6: Motion pass done (`find-animation-opportunities`, reduced motion checked)
- [ ] Task 7: End-to-end suites; PR 2 opened
- [ ] Lead security pass on PR 2, and merged

## Open decisions

1. **Hashing:** Node's built-in `crypto.argon2` (argon2id), recommended; switch to `@node-rs/argon2` only if Vercel's Node runtime at deploy time is older than 24.7.
2. **Common-password list:** the SecLists top 10,000 list (MIT), filtered to 10 to 128 characters and committed with attribution, recommended over writing our own list.
3. **Server migrations on a hosted database:** run lazily on the first request per instance (race-safe, Task 2), recommended over a separate deploy step.
4. **Hosted database:** Turso through the Vercel marketplace, recommended; it's only an env change behind the adapter, decided at deploy and not needed for either phase.
5. **Cookie on local http:** drop `Secure` and the `__Host-` prefix only when the configured origin is http (needed for WebKit tests), recommended.
6. **Password change:** sign out every other session, recommended.
7. **Recovery signs this device in:** yes, recommended, so the learner isn't asked for the new password straight away.
8. **Signed-in hint:** `localStorage` key `swk-account` (works when the store is down, no requests without it), recommended over the store's meta table.
9. **Expired session:** keep `signed_in` until the learner signs out, so resets stay account-wide, recommended.
10. **Rate-limit windows:** fixed windows (a burst of up to double at a window edge is accepted), recommended over sliding windows.
11. **Cleanup:** opportunistic on sign-in and sign-up, recommended over a Vercel cron job (which would need another secret).
12. **Sign out offline:** not offered (only the server can clear the cookie), recommended.
13. **Mockup number:** `16-account.html` (numbers 16 to 19 are ours, settled by the lead).
14. **`crypto.argon2` stability (unverified):** Task 4 asked to check its stability index in the Node 26 docs. nodejs.org returns 403 from this sandbox, so it couldn't be checked. It's built in and the tests (including interop with `crypto.argon2Sync` and the production settings) pass on Node 26. Check the docs page by hand before go-live; if it's marked experimental, the `Hasher` interface lets us swap in `@node-rs/argon2`.
