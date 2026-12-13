# Accounts

Part of **Accounts and sync**. Optional username and password accounts. Signing in is never a gate: it only adds backup and sync. No email is collected. Depends on `foundation/app-shell` and Turso.

## Spec

### Rules

- **Username:** 3 to 24 characters from `a-z`, `0-9`, `_`, `-`. Case-insensitive and unique, stored in lowercase. **(my call)**
- **Password:** 10 to 128 characters. No character-type rules, but a small blocklist of common passwords is rejected. **(my call)**
- **Recovery code:** four groups of four characters (for example `K7QD-M2XP-9RWT-4HZB`), with Copy and Download buttons.
  - Shown at sign-up. Sign-up finishes only after the learner ticks "I saved my recovery code."
  - **Also on the account page (the user's decision):** hidden by default behind "Show recovery code," which asks for the password again before revealing it **(my call)**, so someone holding an unlocked device can't read it. "Make a new code" replaces it, and the old one stops working.
  - The code is the only way to reset a forgotten password. Using it sets a new password, signs out every session, and makes a new code.
  - Because it has to be shown again later, the server keeps the code encrypted (AES-256-GCM, with the key in the Vercel environment variable `RECOVERY_CODE_KEY`), as well as an argon2id hash that's used to check it. **(my call)** If the database leaked without the key, the codes would still be safe.
- Losing both the password and the code loses the synced copy. Each device still keeps its own progress. The sign-up screen says this plainly.

### Endpoints (Next.js route handlers, Node runtime)

| Endpoint | Does |
| --- | --- |
| `POST /api/account/signup` | creates the account, returns the recovery code once, starts a session |
| `POST /api/account/signin` | starts a session |
| `POST /api/account/signout` | ends this session, or all of them with `{ everywhere: true }` |
| `POST /api/account/recover` | username, recovery code, new password; returns a new code |
| `POST /api/account/password` | changes the password (needs the current one) |
| `DELETE /api/account` | needs the password; deletes the account and every server-side event |
| `GET /api/account/me` | username, last sync time |
| `POST /api/account/recovery-code` | needs the password; returns the current recovery code (`Cache-Control: no-store`) |
| `POST /api/account/recovery-code/new` | needs the password; makes a new code and returns it |

### Security

- **Hashing:** passwords and recovery codes use argon2id (`@node-rs/argon2`) with at least the OWASP baseline settings (19 MiB memory, 2 iterations, 1 lane).
- **Sessions:**
  - a random 32-byte token, of which only its SHA-256 hash is stored
  - the cookie is `HttpOnly`, `Secure`, `SameSite=Lax`, and `Path=/`
  - it lasts 30 days and renews when used **(my call)**
- **Origin checks:** every request that changes data must carry an `Origin` header matching the site, with a JSON body.
- **Rate limits** are counted in Turso and answered with 429 and `Retry-After` **(my call)**:
  - sign-in failures: 5 per username and 20 per IP per 15 minutes
  - sign-up: 5 per IP per hour
  - recovery: 5 per username per hour
  - showing or renewing the recovery code: 5 per account per hour
- **Error messages:** sign-in failures always say "Username or password is wrong." Sign-up does reveal that a username is taken, which can't be avoided.
- All inputs are validated with Zod. Errors never echo secrets back, and logs never contain passwords, codes, or tokens.

### Data (Turso)

`users` (ID, username, password hash, recovery hash, recovery code encrypted with its nonce, created), `sessions` (token hash, user, expires, created), `rate_limits` (key, window start, count), plus the `events` table owned by `sync`.

### Screens (need a mockup first)

The account page covers sign up, sign in, the recovery code (hidden until the password is re-entered), recovery, change password, sign out (here or everywhere), delete account, and the sync status. It is reached from the quiet nav link and from settings, and is never shown as a popup or a wall.

### Signing in on a device that already has progress

Local events are merged into the account (see `sync`). The screen says "Progress on this device will be added to your account." Signing out keeps local progress on the device, with an option to clear it. **(my call)**

The local store needs to know: call `setSignedIn(true, userId)` from `@/store` (the account's user ID) after sign-in or sign-up, `setSignedIn(false)` after sign-out, and `clearDevice()` for "sign out and clear" (see `foundation/local-store`).

## Acceptance

- Unit tests for each rule, and integration tests against a local libSQL database for every endpoint, including each rate limit.
- A security pass by the main orchestrator: brute force, session theft (cookie flags), cross-site requests, recovery-code reuse, revealing the recovery code without the password or from a stolen session cookie alone, the code never appearing in logs or any cache, timing of failed sign-ins, and oversized inputs.
- The app with no account behaves exactly as before.

## Motion

Kept minimal: form feedback and the recovery code reveal (`animate`). Before the PR, run `find-animation-opportunities` on the feature and settle what it finds. Everything respects reduced motion (see the motion rules in `foundation/design-system`).

## Left to the builder

The query layer, the common-password list source, the cleanup schedule for expired sessions and rate-limit rows, and how the server reads the client IP on Vercel.

## Plan

1. Turso setup through the Vercel marketplace, the schema, and a local libSQL database for development and tests.
2. Hashing, sessions, the origin check, and rate limiting.
3. The endpoints with integration tests.
4. A mockup of the account page, approved by the user.
5. The account page.
6. The security pass and the Playwright suites.

## Tracker

- [ ] Turso and local database setup
- [ ] Hashing, sessions, origin check, rate limits
- [ ] Endpoints and tests
- [ ] Account page mockup approved
- [ ] Account page
- [ ] Security pass and Playwright
- [ ] Motion pass done (`find-animation-opportunities`, reduced motion checked)
