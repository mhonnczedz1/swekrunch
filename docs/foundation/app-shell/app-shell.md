# App shell

Part of **Foundation**. Everything else runs inside this. Depends on nothing. Blocks every other feature.

## Spec

The Next.js app, its routes, offline support, install, settings, and CI.

### Routes

| Route | Screen |
| --- | --- |
| `/` | path home (the current learning path) |
| `/courses` | all courses with progress |
| `/courses/[course]` | course page: units and lessons, diagnostics |
| `/learn/[course]/[unit]/[lesson]` | lesson player |
| `/review` | review session |
| `/diagnostic/[course]/[unit]` | diagnostic quiz (a unit, or `all` for the course) |
| `/daily` | daily quiz |
| `/test-yourself` | Test yourself: pick a scope, take the challenge, see past results |
| `/progress` | progress stats |
| `/cheat-sheet` | saved rules of thumb |
| `/faq` | FAQ |
| `/mock`, `/mock/[mock]` | mock interview list and a mock run |
| `/stories` | STAR story builder |
| `/settings` | theme, example language, export, import, reset |
| `/account` | sign up, sign in, recovery, sign out, delete |

Every content route is generated at build time. Pages read progress from the local store on the client. No page needs the server.

### Offline and install

- Serwist precaches the app shell, every generated route, the fonts, the engine, and the content data. Once the first load finishes, the whole app works offline, including routes never visited. **(my call)**
- A new version installs in the background. A quiet "Update ready, reload" bar appears and never interrupts a lesson. **(my call)**
- The web app manifest uses the SWEKrunch name, a Swek icon (light and dark), and `display: standalone`, with the theme color following the mode.
- On iOS Safari, when the app isn't installed, a one-time dismissible tip explains Add to Home Screen and why it keeps progress safe. The app calls `navigator.storage.persist()` on first run. **(my call)**

### Settings

- Theme: Light, Dark, or System (default System). The choice is applied before first paint, so there is no flash.
- Default example language: Pseudo, Python, JavaScript, or Go. It is also set by the last tab used in a lesson.
- Export progress: download a JSON file of all events. Import merges a file's events using the sync merge rules. **(my call)**
- Reset progress: needs a typed confirmation. When signed in, it resets the account on every device (see the reset rules in `foundation/local-store`).
- Reduced motion follows the OS setting. No in-app toggle in v1. **(my call)**

### First visit (my call)

The app opens straight to the path home. A single welcome card says what SWEKrunch is, that no account is needed, and offers Start lesson 1, or Take the Data Structures diagnostic to find where to start. A design mockup comes first.

### CI

GitHub Actions runs on each PR: lint, typecheck, Vitest, the content schema check, the code-example tests, `next build`, and Playwright against the production build. The same steps run locally through one script (for example `npm run verify`). Vercel builds a preview for each PR and deploys `main` to production.

## Acceptance

- After the first load, every route works with the network off: navigation, lessons, review, and the cheat sheet.
- Lighthouse PWA installability passes, and the app installs on Chrome (Android, desktop) and Safari (iOS).
- Theme changes don't flash on load.
- `npm run verify` passes locally and in CI.

## Motion

Page transitions between routes, the update bar sliding in, and theme switching without a jarring flash (`animate`, `mobile-native`). Before the PR, run `find-animation-opportunities` on the feature and settle what it finds. Everything respects reduced motion (see the motion rules in `foundation/design-system`).

## Left to the builder

The exact Serwist setup, the caching strategy per asset type, the lint and format tools, and the script names.

## Implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a Next.js app that installs as a PWA, works fully offline after the first load, switches theme without a flash, and has one `npm run verify` that runs every check locally and in CI.

**Architecture:** Next.js App Router with every route generated at build time. Pages render on the client. A Serwist service worker precaches the whole build. Theme is a device preference in `localStorage`, applied by an inline script before first paint.

**Tech stack:** Next.js 16.5, React 19.3, TypeScript 7.0, Serwist 9.6 (`@serwist/turbopack`), Vitest 5.1 with happy-dom, Playwright 1.66, ESLint 10 with `eslint-config-next`.

**Spec:** this document, plus `docs/overview.md` and `CLAUDE.md`.

### Global constraints

- Public registries only (`registry.npmjs.org`). No Apple domains anywhere.
- Node 26 (`.nvmrc`), npm. Python 3.15 and Go 1.27 for the code examples.
- Pin exact versions in `package.json` (no `^`) and commit `package-lock.json`.
- No analytics, no third-party scripts, no network calls except `/api/*`.
- Every route works offline after the first load. Every UI check runs at phone and desktop sizes, in light and dark, and with reduced motion.
- New screens (settings, welcome) need an approved HTML mockup in `docs/design/explorations/` before they're built.
- If TypeScript 7 breaks `next build` type checking, pin the newest TypeScript 6 release and note it here.
  - **Applied (Task 1):** TypeScript is pinned to 6.0.3, because `eslint-config-next` 16.5.1 and `typescript-eslint` 8.75.0 both declare a `<6.1.0` peer range and typescript-eslint refuses to load on TS 7. `next build` type checking itself works on 7.0.2.
- If `@serwist/turbopack` can't precache every generated route, switch to `@serwist/next` with `next build --webpack` and note it here.
  - **Applied (Task 5):** no switch needed. `@serwist/turbopack` 9.6 serves the worker from `app/serwist/[path]/route.ts` (`/serwist/sw.js`, bundled by esbuild-wasm from `app/sw.ts`). Its default glob leaves out `.woff2` and `.wasm`, so the route sets `globPatterns` to cover `.next/static/**` (JS, CSS, fonts, the store worker chunk, and `sqlite3.wasm`) and `public/**`. The HTML of every route comes from `src/shell/precache-routes.ts` as `additionalPrecacheEntries` with one revision per build (`NEXT_PUBLIC_BUILD_ID` or the build time). The worker registers in production builds only, never in the gallery build.

### Review focus

1. **A stale service worker after a deploy:** the old version keeps serving forever. Expected: the update bar appears, and Reload loads the new build (Task 6 test).
2. **Offline navigation with a query string or a trailing slash** (`/review?from=path`, `/faq/`): expected to load from cache, not show the browser's offline page (Task 5 test).
3. **`localStorage` throwing** (Safari private mode, storage blocked): expected to fall back to the system theme with no error (Task 3 test).
4. **Going offline before precaching finishes on the first visit:** expected that the open page keeps working without a reload, that the next online visit finishes precaching, and that offline works right after `PRECACHE_DONE` without a reload (the worker calls `clients.claim()`) (Task 5 test).
5. **`navigator.storage.persist` missing or rejecting:** expected no crash and no repeated prompts (Task 7 test).

### File structure

```
package.json, package-lock.json, .nvmrc, tsconfig.json, next.config.ts
eslint.config.mjs, vitest.config.ts, playwright.config.ts
.gitignore, LICENSE (MIT), content/LICENSE (CC BY 4.0), README.md
scripts/verify.mjs                 runs every check in order, stops at the first failure
scripts/check-progress.mjs         checks the root PROGRESS.md Status table against each feature's header
.github/workflows/ci.yml
app/layout.tsx                     <html>, theme boot script, AppFrame
app/manifest.ts                    web app manifest
app/sw.ts                          service worker entry
app/(learn)/**/page.tsx            one placeholder page per route
src/shell/theme.ts                 theme preference and resolution
src/shell/theme-boot.ts            the inline pre-paint script (string)
src/shell/app-frame.tsx            nav (desktop) and tabs (phone) structure
src/shell/sw-register.tsx          registers the worker, exposes update state
src/shell/update-bar.tsx           "Update ready" bar
src/shell/install-tip.ts           when to show the iOS Add to Home Screen tip
src/shell/install-tip.tsx
src/shell/persist-storage.ts       one-time persistent storage request
src/content/catalog.ts             route params; a stub until content-format replaces the body
public/icons/                      swek-192.png, swek-512.png, swek-maskable-512.png, swek.svg
tests/e2e/*.spec.ts                Playwright suites
src/**/*.test.ts                   Vitest unit tests next to the code
```

### Task 0: Phase 0 setup (main session and the user, on `main`)

This task is the reviewer session's, not an orchestrator's. Steps marked **(user)** need the user.

- [x] **Step 1:** `git init -b main` in the project root. Add `.gitignore` with the list from `CLAUDE.md`, plus `LICENSE` (MIT) and `content/LICENSE` (CC BY 4.0).
- [x] **Step 2:** `git status` and check that nothing from `.playwright-mcp/`, `.impeccable/`, or `.superpowers/` is staged. Commit `CLAUDE.md`, `docs/`, `.gitignore`, and the licenses: `git commit -m "docs: plan, design references, and project rules"`.
- [x] **Step 3:** create the feature worktrees and branches (all six were created up front, and idle ones wait until their stage in the root `PROGRESS.md`): `git worktree add ../swekrunch-foundation -b feature/foundation`, and the same for `content`, `lessons`, `path-home`, `accounts-and-sync`, and `mock-interviews`.

**Pull requests (since stage 2):** the GitHub remote exists, so hand-offs are real PRs on `github.com/mhonnczedz1/swekrunch` (see Development workflow in `CLAUDE.md`):
- The orchestrator rebases on `origin/main`, runs `npm run verify`, pushes its branch (`--force-with-lease` after a rebase), opens the PR with `gh pr create --base main --head feature/<name> --body-file <summary>`, and messages the link to the lead.
- The lead reviews the branch locally, tries to break it, posts the result with `gh pr comment`, and merges with `gh pr merge --merge` only if nothing breaks and the branch contains the current `origin/main`.
- `verify` runs locally until CI lands (Task 2).

- [x] **Step 4 (user):** create the public GitHub repo `swekrunch`. The main session adds the remote and pushes `main` and any open feature branches. Done in stage 2: the user created `github.com/mhonnczedz1/swekrunch`, and `main` is pushed.

**At the MVP:**
- [ ] **Step 5 (user):** in Vercel, import the repo as a new project (framework Next.js), and add the domain `swekrunch.build-with-mhonn.dev`. At the DNS host for `build-with-mhonn.dev`, add the CNAME record `swekrunch` that Vercel shows.
- [ ] **Step 6 (user):** add Turso from the Vercel marketplace and connect it to the project. This can wait until Milestone 3.
- [x] **Step 7:** in GitHub branch protection for `main`, require the CI check and a PR. Done in stage 2 (the user's decision): every change to `main` needs a PR, a passing `verify` check, and a branch up to date with `main`, with no admin bypass and no direct or force pushes.

### Task 1: Scaffold and `verify`

**Files:** create everything in the file structure above except `app/sw.ts`, `app/manifest.ts`, `src/shell/*` (later tasks), and the icons. Pages are created in Task 4.

**Interfaces:**
- Produces: npm scripts `dev`, `build`, `start`, `lint`, `typecheck`, `test`, `test:e2e`, `progress:check`, `lockfile:check`, `verify`. `content:check`, `examples:test`, and `test:gallery` are listed from the start and print "skipped" until content-format, code-examples, and design-system add those scripts.
- Produces: `scripts/verify.mjs` reads an ordered `STEPS` array of `[label, command]` (the first is `lockfile:check`) and skips steps whose npm script doesn't exist yet.
- Produces: `scripts/check-lockfile.mjs`, run as `npm run lockfile:check`. It exports `checkLockfile(text)` and `checkLockfileFile(path)` (messages, `[]` when clean) and exits 1 when any `resolved` URL in `package-lock.json` is not on `https://registry.npmjs.org/`, or the lockfile is missing or unparseable. Workspace links (`link: true`) are fine.
- Produces: Playwright never reuses a server already on the app port (verify fails if the port is busy). The app port comes from `portsFor(process.cwd()).app` in `scripts/ports.mjs`: each worktree folder owns a fixed block of 10 ports (`swekrunch-foundation` is 4110, gallery 4111), `SWK_PORT` overrides, CI uses 4173, and an unknown folder fails with a clear message. `PW_REUSE=1` opts in. The smoke test asserts the heading text "SWEKrunch".
- Produces: `scripts/check-progress.mjs`, run as `npm run progress:check`. It exports `readHeader(markdown: string): { status: string; active: string; next: string; waitingOn: string }` (from the four `- **Field:** value` lines after the `progress-header` comment) and `checkProgress(root: string): string[]` (one message per mismatch, `[]` when everything agrees). It compares each `docs/<feature>/PROGRESS.md` header with that feature's row in the root `PROGRESS.md` Status table (the row whose link points at the file), and reports a missing header, a missing row, or a field that differs (the header must be the four lines directly after the comment, in order; a row linking a nonexistent file, a row with other than 5 cells, and duplicate rows are errors; cells split on unescaped pipes and `\|` is unescaped before comparing): `docs/content/PROGRESS.md: Next is "content-format Task 2" but the root Status table says "content-format Task 1".` It exits 1 when there are messages.

- [x] **Step 1: Write the failing test** `src/smoke.test.ts`:

```ts
import { test, expect } from 'vitest';
import { STEPS } from '../scripts/verify.mjs';
test('verify runs checks in the agreed order', () => {
  expect(STEPS.map(([label]) => label)).toEqual(
    ['lockfile:check', 'progress:check', 'lint', 'typecheck', 'test', 'content:check', 'examples:test', 'build', 'test:e2e', 'test:gallery']);
});
```

  Also `scripts/check-progress.test.ts`, on a temp folder with a root file and two feature files:
  - Matching headers and rows give `[]`.
  - Changing one feature's `Next` gives exactly the mismatch message above.
  - A feature file with no header, and a feature with no root row, each give one message naming the file.
  - `checkProgress` on the real repo gives `[]`.
- [x] **Step 2:** `npx vitest run src/smoke.test.ts scripts/check-progress.test.ts`. Expected: FAIL, cannot find `scripts/verify.mjs`.
- [x] **Step 3:** create the Next.js app (App Router, TypeScript, no Tailwind, `src/` aliases `@/*` → `src/*`), pin the versions from the tech stack, and write `scripts/verify.mjs` and `scripts/check-progress.mjs` (plain Node, no dependencies). `verify` runs each step with `npm run <label>`, skips missing scripts with a "skipped" line, and exits non-zero on the first failure.
- [x] **Step 4:** `playwright.config.ts`: `webServer` runs `npm run start -- -p <app port>` (the build comes from `verify`); `baseURL` is `http://127.0.0.1:<app port>`, where the port is `portsFor(process.cwd()).app` from `scripts/ports.mjs` (4173 in CI). Projects: `desktop` (Desktop Chrome, 1280x800), `phone` (Pixel 7), `phone-webkit` (iPhone 15), each in light and dark via `colorScheme`, so 6 projects. Add `tests/e2e/smoke.spec.ts`: `/` returns 200 and shows an `<h1>`.
- [x] **Step 5:** `npm run verify`. Expected: lint, typecheck, test, build, and e2e pass, and content, examples, and gallery print "skipped". Run the server with the Bash tool's `run_in_background` if starting it by hand.
- [x] **Step 6:** `git status`: no `.next/`, `test-results/`, or `playwright-report/` staged. Commit: `chore: scaffold Next.js app with verify script`.

### Task 2: CI (right after Task 4), then Vercel previews (at the MVP)

The user moved CI up in stage 2, once the GitHub remote existed: Steps 1 to 3 run right after Task 4, as their own PR. Vercel previews stay at the MVP (Step 4, after Task 0 Step 5).

**Files:** create `.github/workflows/ci.yml`.

- [x] **Step 1:** the workflow runs on pull requests and pushes to `main`, on `ubuntu-latest`: `actions/setup-node` (from `.nvmrc`, npm cache), `actions/setup-python` (3.15), `actions/setup-go` (1.27), `git fetch origin main` (the content-format released-IDs check compares against `main`; or check out with `fetch-depth: 0`), `npm ci`, `npx playwright install --with-deps chromium webkit`, then `npm run verify`. On failure, it uploads `playwright-report/` as an artifact (never committed).
- [x] **Step 2:** open the PR for this task. Expected: CI runs on it and passes.
- [x] **Step 3:** commit: `ci: run verify on every PR`.
- [ ] **Step 4 (at the MVP, after Task 0 Step 5):** Vercel builds a preview for each PR. Open a PR and expect a preview URL.

### Task 3: Theme preference with no flash

**Files:** create `src/shell/theme.ts`, `src/shell/theme-boot.ts`, `src/shell/use-document-theme.ts`, `src/shell/theme.test.ts`, `src/shell/use-document-theme.test.tsx`, and `tests/e2e/theme.spec.ts`. Modify `app/layout.tsx`.

**Interfaces:**
- Produces: `type ThemePref = 'light' | 'dark' | 'system'`, `THEME_KEY = 'swk-theme'`, `readThemePref(): ThemePref`, `writeThemePref(p: ThemePref): void`, `resolveTheme(p: ThemePref, prefersDark: boolean): 'light' | 'dark'`, and `applyTheme(t: 'light' | 'dark'): void`, which sets `document.documentElement.dataset.theme` and the `theme-color` meta tag.
- Produces: `THEME_BOOT_SCRIPT: string`, inlined as the first element React renders in `<head>`. Next 16 hoists its stylesheet links and async scripts above it, so it runs after the CSS loads but still before `<body>` is parsed and before first paint (checked in Task 4).
- Produces: `useDocumentTheme(): 'light' | 'dark'` in `src/shell/use-document-theme.ts`. It follows `html[data-theme]` through a `MutationObserver` and returns `'light'` on the server. It is the one hook every feature uses to read the current theme (the voxel engine re-exports it from `@/engine/react`).
- The design system styles `html[data-theme="light"]` and `html[data-theme="dark"]`.

- [x] **Step 1: Write the failing tests** in `src/shell/theme.test.ts`:
  - `resolveTheme('system', true)` is `'dark'`, and `resolveTheme('system', false)` is `'light'`.
  - `resolveTheme('light', true)` is `'light'`.
  - With `localStorage.getItem` throwing, `readThemePref()` returns `'system'`.
  - With a stored `'nonsense'`, it returns `'system'`.
  - Running `THEME_BOOT_SCRIPT` with a stored `'dark'` sets `data-theme="dark"`.
  - In `src/shell/use-document-theme.test.tsx`: setting `document.documentElement.dataset.theme = 'dark'` re-renders a consumer with `'dark'`, and `renderToString` gives `'light'`.
  - With `localStorage` throwing, running `THEME_BOOT_SCRIPT` doesn't throw, and `data-theme` follows `matchMedia('(prefers-color-scheme: dark)')`.
- [x] **Step 2:** `npx vitest run src/shell/theme.test.ts`. Expected: FAIL, the module isn't found.
- [x] **Step 3:** implement the functions. The boot script is a self-contained IIFE string with try/catch around storage. It also listens for system scheme changes while the preference is `'system'`.
- [x] **Step 4:** `tests/e2e/theme.spec.ts`. An init script stores `'dark'` and records every `data-theme` mutation. After `goto('/')`, expect `data-theme="dark"` and exactly zero later mutations (no flash). A second case uses `colorScheme: 'dark'` and no stored value.
- [x] **Step 5:** `npx vitest run src/shell && npm run build && npx playwright test theme`. Expected: PASS.
- [x] **Step 6:** commit: `feat(shell): theme preference applied before first paint`.

### Task 4: Routes and the app frame

**Files:** create every page in the routes table under `app/(learn)/` (for example `app/(learn)/learn/[course]/[unit]/[lesson]/page.tsx`), `src/content/catalog.ts`, `src/shell/app-frame.tsx`, and `tests/e2e/routes.spec.ts`. Modify `app/layout.tsx`.

**Interfaces:**
- Produces in `src/content/catalog.ts` (signatures are fixed; content-format replaces the bodies):
  - `listCourseParams(): { course: string }[]`
  - `listUnitParams(): { course: string; unit: string }[]`
  - `listLessonParams(): { course: string; unit: string; lesson: string }[]`
  - `listMockParams(): { mock: string }[]`

  The stub returns `data-structures` / `hash-maps` / `collisions-and-load-factor` and mock `url-shortener`.
- Every dynamic route exports `generateStaticParams` from the catalog and `dynamicParams = false`. The diagnostic route adds `unit: 'all'` for each course.
- Every page is a thin server component that renders `<h1>` plus a client component placeholder named after the route. Feature teams replace the placeholders.
- Produces `AppFrame({ children })` with two navs:
  - `<nav aria-label="Main">` (desktop, 900px and wider, matching `07-path.html` and the design-system breakpoints): the link list from `path-home/popovers-and-navigation`.
  - `<nav aria-label="Tabs">` (phone): Path, Courses, Review, Mock, More.

  Links only, unstyled beyond layout. The Path home team styles them and adds counts.

- [x] **Step 1: Write the failing test** `tests/e2e/routes.spec.ts`. For each route (`/`, `/courses`, `/courses/data-structures`, `/learn/data-structures/hash-maps/collisions-and-load-factor`, `/review`, `/diagnostic/data-structures/hash-maps`, `/daily`, `/test-yourself`, `/progress`, `/cheat-sheet`, `/faq`, `/mock`, `/mock/url-shortener`, `/stories`, `/settings`, `/account`): the response is 200, one `<h1>` is visible, and the expected nav is visible for the viewport (Main on desktop, Tabs on phone). An unknown lesson returns 404.
- [x] **Step 2:** `npm run build && npx playwright test routes`. Expected: FAIL (404s).
- [x] **Step 3:** create the catalog stub, the pages, and `AppFrame`.
- [x] **Step 4:** run the same command. Expected: PASS in all 6 projects.
- [x] **Step 5:** commit: `feat(shell): every route as a static placeholder with the app frame`.

**Left for Path home:** More stays open after Escape, after a tap outside, and after tapping a link to the current page; the tab bar has no background; More items get no `aria-current`; no test at exactly 900px.

### Task 5: Offline support

**Files:** create `app/sw.ts`, `src/shell/sw-register.tsx`, and `tests/e2e/offline.spec.ts`. Modify `next.config.ts` and `app/layout.tsx`.

**Interfaces:**
- Produces: `useServiceWorker(): { ready: boolean; updateWaiting: boolean; applyUpdate(): void }` from `sw-register.tsx`.
- The worker precaches the full build manifest, including every generated route, fonts, and `/_next/static/*`.
- Navigations use network-first with a 3-second timeout, then fall back to the cached page, matched with `ignoreSearch: true` and with trailing slashes normalized.
- `/api/*` is never cached.
- The worker posts `{ type: 'PRECACHE_DONE' }` to clients when installation finishes.

- [x] **Step 1: Write the failing test** `tests/e2e/offline.spec.ts`:
  - Load `/` and wait for `PRECACHE_DONE`. Then `context.setOffline(true)` and visit every route from Task 4 that was never visited: each shows its `<h1>`.
  - Offline, `/review?from=path` and `/faq/` load from cache.
  - A request to `/api/anything` while offline fails normally and isn't served from cache.
  - Going offline right after first paint, before `PRECACHE_DONE`: the open page stays usable and logs no uncaught error. Going back online and reloading completes precaching, and then offline navigation works without another reload.
  - **The local store opens offline** (moved here from `foundation/local-store`, since it needs the service worker): load `/`, wait for `PRECACHE_DONE`, go offline, and reload. `window.__swkStore.getStatus()` reaches `state: 'ready'`, and an `append` resolves. This fails unless the precache includes the store's worker chunk and `sqlite3.wasm`.

  Chromium projects only: WebKit in Playwright doesn't run service workers reliably, so iOS offline is checked by hand on a device.
- [x] **Step 2:** `npm run build && npx playwright test offline --project=desktop --project=phone`. Expected: FAIL.
- [x] **Step 3:** set up Serwist per its Next.js docs (see the Global constraints fallback rule) and register the worker from `layout.tsx` in production builds only.
- [x] **Step 4:** run the same command. Expected: PASS.
- [ ] **Step 5:** manual check on an iPhone (Safari and the installed app) and an Android phone: load once, turn on airplane mode, open three routes. Before the MVP there's no preview URL, so do this at the MVP against the first Vercel preview, and record the result in this doc.
- [x] **Step 6:** commit: `feat(shell): precache every route and work offline`.

### Task 6: Update bar

**Files:** create `src/shell/update-bar.tsx`, `src/shell/update-bar.test.tsx`, and `tests/e2e/update.spec.ts`.

**Interfaces:**
- Consumes: `useServiceWorker()` (Task 5).
- Produces: `<UpdateBar />`. When `updateWaiting` is true, it shows "Update ready" and a Reload button. It is hidden on `/learn/*`, `/review`, `/daily`, `/test-yourself`, `/diagnostic/*`, and `/mock/*` routes until the learner leaves them. Reload calls `applyUpdate()`: skip waiting, then reload once `controllerchange` fires.

- [x] **Step 1: Write the failing tests.** In the unit test: with `updateWaiting` true on `/`, the text "Update ready" and a "Reload" button render; on `/learn/a/b/c`, nothing renders; clicking Reload calls `applyUpdate` once.
  `tests/e2e/update.spec.ts` (Chromium):
  - Serve build A and load `/`.
  - Rebuild with a changed `NEXT_PUBLIC_BUILD_ID`, restart, and reload.
  - Expect the bar. Click Reload, and expect the page to show the new build ID (rendered in a hidden `<meta name="build-id">`).
- [x] **Step 2:** run them. Expected: FAIL.
- [x] **Step 3:** implement `<UpdateBar />` and mount it in `AppFrame`.
- [x] **Step 4:** run them. Expected: PASS.
- [x] **Step 5:** commit: `feat(shell): quiet update bar that never interrupts a lesson`.

### Task 7: Install support

**Files:** create `app/manifest.ts`, `public/icons/*`, `src/shell/install-tip.ts`, `src/shell/install-tip.tsx`, `src/shell/persist-storage.ts`, their unit tests, and `tests/e2e/manifest.spec.ts`.

**Interfaces:**
- Produces: `shouldShowInstallTip(env: { isIosSafari: boolean; isStandalone: boolean; dismissed: boolean }): boolean`. It is true only for iOS Safari, not standalone, and not dismissed. Dismissal is stored in `localStorage` key `swk-install-tip-dismissed`.
- Produces: `requestPersistentStorage(): Promise<'granted' | 'denied' | 'unsupported'>`. It asks once per device (key `swk-persist-asked`) and never throws.

- [x] **Step 1: Write the failing tests.**
  - `shouldShowInstallTip` covers all 8 combinations.
  - `requestPersistentStorage` returns `'unsupported'` when `navigator.storage` is undefined, `'denied'` when `persist()` rejects, and `'granted'` when it resolves true.
  - A second call doesn't call `persist()` again.
  - `manifest.spec.ts`: `/manifest.webmanifest` has `name: "SWEKrunch"`, `display: "standalone"`, `start_url: "/"`, and icons at 192 and 512 plus a maskable 512.
- [x] **Step 2:** run them. Expected: FAIL.
- [x] **Step 3:** draw `swek.svg` from the engine's `robot()` (Swek on a single block, on the paper color) and export the three PNGs once. They're committed as assets the app needs to run. Implement the manifest (with `theme_color` `#f4f1e8`), the tip (a dismissible card with plain steps), and the storage request (called once after the first lesson step, not on page load).
- [x] **Step 4:** run them. Expected: PASS. Then run Lighthouse's installability check against the local production build (and again on the first Vercel preview at the MVP), and record the results here.
  - **Result (before the MVP):** Lighthouse could not be run in this environment (the install of the tool was denied by the sandbox), so installability rests on `tests/e2e/manifest.spec.ts` (name, standalone display, start URL, theme color, 192 and 512 icons, a maskable 512, every icon URL resolves). Run Lighthouse's installability check against the first Vercel preview at the MVP.
  - Deviations: the tip component is `src/shell/install-tip-card.tsx` (a `.tsx` next to `install-tip.ts` would shadow the import). The persistent-storage request is exported but has no caller yet: it is wired after the first lesson step once the lesson player exists. The icons were drawn from `robot()` with a one-off script and exported once; `public/icons/swek.svg` is the source.
- [x] **Step 5:** commit: `feat(shell): manifest, icons, iOS install tip, persistent storage`.

### Task 8: Settings (after the settings mockup is approved, and after local-store Tasks for export, import, and reset)

**Files:** create `docs/design/explorations/08-settings.html` (mockup), `src/features/settings/settings-screen.tsx`, its tests, and `tests/e2e/settings.spec.ts`. Modify `app/(learn)/settings/page.tsx`.

**Interfaces:**
- Consumes: theme functions (Task 3), and from `@/store` (`foundation/local-store`): `exportAll()`, `exportFileName(now)`, `importMerge(file)` (rejects with `ImportError` and a `reason`), `reset()`, `append({ type: 'pref.example_lang', payload: { lang } })`, `useView('prefs')`, and `useStoreStatus()`.

- [ ] **Step 1:** build the mockup (phone and desktop, light and dark) and get the user's approval. Record the approval here.
- [ ] **Step 2: Write the failing e2e tests:**
  - Choosing Dark sets `data-theme="dark"` and survives a reload.
  - Choosing Python as the example language makes the next lesson open on the Python tab.
  - Export downloads a `.json` whose events match the store.
  - Importing that file into a fresh context leaves the same lesson built.
  - Reset needs the typed word `reset` and then shows a fresh path.
  - With the storage fallback forced (an init script sets `localStorage` key `swk-store-force-backend` to `'indexeddb'`), `useStoreStatus().usingFallback` is true and the warning shows.
- [ ] **Step 3:** run them. Expected: FAIL.
- [ ] **Step 4:** implement the screen to match the mockup.
- [ ] **Step 5:** run them. Expected: PASS at both sizes and in both themes.
- [ ] **Step 6:** commit: `feat(settings): theme, example language, export, import, reset`.

### Task 9: First-visit welcome (after the welcome mockup is approved, and after the content catalog and path home exist)

**Files:** create `docs/design/explorations/09-welcome.html`, `src/features/welcome/welcome-card.tsx`, and `tests/e2e/welcome.spec.ts`.

**Interfaces:**
- Produces: `<WelcomeCard />`, shown when `useView('summary')` reports `events === 0` and `swk-welcome-dismissed` isn't set. Actions: "Start lesson 1" goes to the first lesson in path order. "Take the Data Structures diagnostic" goes to `/diagnostic/data-structures/all`. A close button dismisses it.

- [ ] **Step 1:** build the mockup, get approval, and record it here.
- [ ] **Step 2: Write the failing test:** a fresh context sees the card. Each action goes to its route. After any event exists, or after dismissing, the card is gone on reload.
- [ ] **Step 3:** run it. Expected: FAIL.
- [ ] **Step 4:** implement the card.
- [ ] **Step 5:** run it. Expected: PASS.
- [ ] **Step 6:** commit: `feat(shell): first-visit welcome card`.

### Task 10: Motion pass

- [ ] **Step 1:** run `find-animation-opportunities` on `src/shell` and `src/features/settings`. Apply what it accepts using the design-system motion tokens.
- [ ] **Step 2:** `npx playwright test --grep @motion`, where the shell tests tagged `@motion` run with `reducedMotion: 'reduce'` and assert that no transform animation runs (`getAnimations()` holds only opacity).
- [ ] **Step 3:** commit: `polish(shell): motion pass`.

## Tracker

- [ ] Task 0: local git and worktrees (done); GitHub repo (done); branch protection (done); Vercel, DNS (at the MVP)
- [x] Task 1: Scaffold and `verify`
- [ ] Task 2: CI (done, first run green on PR #2); Vercel previews (at the MVP)
- [x] Task 3: Theme with no flash
- [x] Task 4: Routes and app frame
- [x] Task 5: Offline support (Step 5, the real-device check, is pending until the first Vercel preview)
- [x] Task 6: Update bar
- [x] Task 7: Install support (Lighthouse and the storage-request call site wait for the MVP and the lesson player)
- [ ] Task 8: Settings (mockup approved first)
- [ ] Task 9: Welcome card (mockup approved first)
- [ ] Task 10: Motion pass
