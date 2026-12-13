# SWEKrunch

An open-source, Duolingo-style interview prep app that works offline as a PWA. Start with `docs/overview.md` for the what and why.

## Run it

```sh
npm ci
npm run dev       # local dev server
npm run verify    # every check, in order, stopping at the first failure
```

`npm run test:e2e` starts its own server on this worktree's port (see `scripts/ports.mjs`; 4110 for `swekrunch-foundation`, 4173 in CI) and fails if something already uses that port, so a stale server can't make it pass. To reuse a server you started yourself, set `PW_REUSE=1`. Manual check: run `python3 -m http.server <port>` on that port, then `npx playwright test`. It should fail with "already used".

## Licenses

Code is MIT (`LICENSE`). Everything under `content/` is CC BY 4.0 (`content/LICENSE`).
