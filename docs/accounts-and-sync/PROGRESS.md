# Accounts and sync progress

<!-- progress-header: the root PROGRESS.md copies these four lines; npm run progress:check fails if they differ -->
- **Status:** accounts Phase 1 in progress (Tasks 1 to 4 done), parked
- **Active:** no
- **Next:** accounts Phase 1 Task 5 (sessions and cookies)
- **Waiting on:** the MVP

Build order for the Accounts and sync orchestrator (Wave 3, after the MVP, for Milestone 3). Before building, write the detailed plans (Opus 5.5, high effort), from the code on `main`. Development and tests use a local libSQL database behind the server's DB adapter. The hosting choice (Turso on Vercel) is an env change made by the user at deploy time; neither accounts phase needs it.

## Build order

1. **accounts** (plan in `accounts/accounts.md`, approved by the lead as proxy):
   - **Phase 1, PR 1:** server core, Tasks 1 to 11 (adapter, schema, rules, hashing, sessions, guards, rate limits, every endpoint, HTTP checks). The lead runs the security pass before merging.
   - **Phase 2, PR 2:** the account page. Task 1 (the mockup) needs the user's approval before Task 4. Tasks 2 to 7 need design-system Tasks 3 to 10 and 12, and local-store Task 9, on `main`. The lead runs the security pass again before merging.
2. **sync:** the events table and endpoint, the client sync loop, merging a device's existing progress at sign-in, the status display, and the two-device tests.

## Hand-offs other features wait on

None. Nothing else depends on accounts.

## Status

| Specific feature | Doc | Status |
| --- | --- | --- |
| Accounts | `accounts/accounts.md` | plan approved by the lead as proxy, Phase 1 Tasks 1 to 4 done |
| Sync | `sync/sync.md` | plan drafted, not started |

**Parked until the MVP lands (lead's call, 2026-12-16):** Phase 1 Tasks 1 to 4 are committed (adapter, schema, rules, hashing, recovery codes, sealing). Resume at Task 5 when the lead says so. No PR yet.
