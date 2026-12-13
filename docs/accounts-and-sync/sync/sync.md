# Sync

Part of **Accounts and sync**. Keeps a signed-in learner's devices in step by merging their event logs. Nothing is ever overwritten. Depends on `foundation/local-store` (events and the merge rule) and `accounts`.

## Spec

### When it runs (signed in only)

On app start, after a lesson, review session, or mock finishes, every 5 minutes while the app is visible, when the device comes back online, and from "Sync now" on the account page. Offline, events wait locally (`synced = 0`). **(my call)**

### Protocol

`POST /api/sync`, with the session cookie:

```
request  { device, cursor, events: [ up to 500 unsynced events ] }
response { accepted: [ event IDs ], events: [ server events after cursor ], cursor, more }
```

- The server stores events with `INSERT OR IGNORE` keyed on (user, event ID), and gives each new row an increasing sequence number.
- The response returns events with a sequence after the client's cursor (up to 1,000 per page; `more` means call again). The client applies them with the local-store merge and marks its accepted events as synced.
- A new device pulls everything, page by page, on its first sync.
- Retries are always safe: sending the same events twice changes nothing.

### Limits (my call)

Requests up to 1 MB, event payloads up to 16 KB (stories are the largest), 50,000 events per account, and 60 syncs per account per hour. Anything over a limit gets a clear error, and the local data is never touched.

### Edge cases

- **A wrong device clock** can affect which edit of a story or checklist wins (the latest `at`), that device's due dates, and its streak days. It can't hide or wipe progress, because resets use per-device counters (see `foundation/local-store`).
- **A reset** while signed in is a synced `reset` event, so every device applies it.
- **Deleting the account** deletes the server events. Devices keep their local copy and stop syncing.
- **An expired session** pauses sync, and the account page asks the learner to sign in again. Local work keeps going.

### Status

The account page shows "Last synced," the number of events waiting, and any error in plain words.

## Acceptance

- Two-device tests (two browser contexts in Playwright): both finish different lessons offline, come online, and end with the same derived state.
- A property test: any interleaving of pushes and pulls ends with the same derived state on every device.
- Killing the network mid-sync and retrying leaves no duplicates or gaps.

## Left to the builder

Background scheduling details, backoff on errors, and table indexes.

## Plan

1. The `events` table and the sync endpoint with integration tests.
2. The client sync loop, cursor storage, paging, and backoff.
3. Sign-in merge of the device's existing progress. The local store marks every local event unsynced when `setSignedIn` gets a different account than last time. Keep the pull cursor per account (for example `ext.sync.cursor.<userId>`), so a new account's first pull starts from the beginning.
4. Status on the account page.
5. Two-device Playwright tests and the property test.

## Tracker

- [ ] Events table and endpoint
- [ ] Client sync loop
- [ ] Sign-in merge
- [ ] Status display
- [ ] Two-device and property tests
