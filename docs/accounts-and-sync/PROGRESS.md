# Accounts and sync progress

<!-- progress-header: the root PROGRESS.md copies these four lines; npm run progress:check fails if they differ -->
- **Status:** spec only
- **Active:** no
- **Next:** write its detailed plans
- **Waiting on:** the MVP

Build order for the Accounts and sync orchestrator (Wave 3, after the MVP, for Milestone 3). Before building, write the detailed plans (Opus 5.5, high effort), from the code on `main`. Development and tests use a local libSQL database. Turso on Vercel is set up by the user when this wave starts.

## Build order

1. **accounts:** the schema, hashing and sessions, rate limits, the endpoints (including showing the recovery code), the account page mockup, then the page. The main session runs the security pass before merging.
2. **sync:** the events table and endpoint, the client sync loop, merging a device's existing progress at sign-in, the status display, and the two-device tests.

## Hand-offs other features wait on

None. Nothing else depends on accounts.

## Status

| Specific feature | Doc | Status |
| --- | --- | --- |
| Accounts | `accounts/accounts.md` | spec only |
| Sync | `sync/sync.md` | spec only |
