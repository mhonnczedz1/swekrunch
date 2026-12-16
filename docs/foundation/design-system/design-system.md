# Design system

Part of **Foundation**. Tokens, themes, fonts, shared components, and the flat figure primitives used in lessons.

## Spec

### Themes (approved in `02-light-dark.html`)

- **Light: Blueprint to Build.** Paper `#f4f1e8`, ink `#1b2a8f`, orange accent `#ff6a1a`, and a faint blueprint grid. Unlearned lessons are surveyed lots with stakes.
- **Dark: Scrap Garden at night.** Stars, moon, skyline, a work lamp, scrap cubes, garden blocks, a teal machine, and amber `#f2b23e`.
- Every color is a CSS custom property, and both themes define the full set. Components use tokens only, never raw hex values.

### Type

Bricolage Grotesque for headings, IBM Plex Sans for body text, IBM Plex Mono for code and labels, all self-hosted with `next/font`. Body text is at least 16px. Figure text is at least 11px on a phone.

### Components (taken from the 06 and 07 mockups)

- Buttons: primary, secondary, and quiet.
- The feedback modal: a native `<dialog>`, shown as a bottom sheet on phones and centered at 640px and wider. It closes with Esc or a backdrop tap without moving on. It includes Swek.
- The popover used on the path home, the step progress bar, tabs (the example language tabs remember the last choice), the hint control, the Resume bar, the side panel cards, and the phone tab bar.
- Figure primitives: a 360-unit-wide SVG frame, boxes, arrows, plain connector lines, labels with halos, numbered captions, buckets, gauges, and trees. Each figure has a caption and a text alternative.

### Rules

- Focus states are visible in both themes. Contrast meets WCAG AA.
- Motion respects reduced motion. Decoration never animates in a way that pulls attention from a lesson.
- No glows or soft gradients on UI controls. Decoration belongs to the scene art.

### Motion

- **Shared tokens:** a few durations (quick for taps and toggles, base for sheets and popovers, slow for scene moments like a building rising) and easings (ease-out for entering, ease-in for leaving, a spring for things that land). Components use the tokens, never their own timings. Exact values are chosen with the `animate` skill and approved with the motion prototypes.
- **Where motion belongs:** buildings rising and floors added, Swek hopping and landing, the feedback sheet and popovers opening and closing, moving between lesson steps, puzzle blocks lifting and snapping into place, the quiz score counting up, and the streak calendar filling in.
- **Where it stays out:** text you're reading, and controls you use over and over while working (typing, tab switches, repeated Next presses stay instant or near instant). Nothing loops forever except Swek's idle hops, which pause by the rules in `path-home/swek`.
- **Smooth and interruptible:** only transforms and opacity are animated. A sheet or popover can be grabbed or closed mid-animation. Drag tracks the finger exactly.
- **Reduced motion:** movement is swapped for a short fade or an instant change, never removed in a way that hides what happened.
- **To move into the tokens later:** the lesson finish screen keeps `FLOOR_STAGGER` (150 ms between floors) and `RISE_DISTANCE` (16 px) in `src/features/lesson/lesson-motion.ts`, copied from the approved `12-motion.html`. They should become shared motion tokens.

### Decisions made while planning

- **CSS approach (my call):** each component gets a CSS Module, and global token files (`src/ui/tokens/*.css`) hold the CSS custom properties. There is no CSS framework. Next.js supports CSS Modules without an extra package, the styles are static files that work offline and with server components, and the tokens are the only shared vocabulary the components need.
- **AA fixes to approved colors (my call, shown in `10-contrast.html` for approval):**
  - Light `--accent-text` changes from `#c24e10` to `#a94409`, because the old value is 4.23:1 on paper.
  - Light text on orange (`--accent-ink`) changes from `#fff` to `#0e1866`, because white is 2.87:1.
  - Light `--ok` changes from `#2f7d4a` to `#2a7043`, because the old value is 4.39:1 on its background.
  - Light focus rings use `--focus` (`#a94409`), because the orange is 2.54:1 on paper.
  - Dark gets a new `--line-control` (`#927660`) for control outlines, because `#5a4434` is 1.78:1 on cards.
  - Figure text in the accent tone uses `--accent-text`, never the orange.
- **Selected choice and kickers (my call, shown in `11-choice-states.html` for approval):** a selected choice is marked with a `--focus` border and inset ring instead of the mockup's orange outline, which hid the focus ring and is 2.54:1 on paper. Every kicker uses one tracking value, 0.08em.
- **Figure text size (my call):** labels come in three sizes: 12.5, 13.5, and 15 units. The mockups' 11-unit text renders at 9.9px on a 360px phone with 18px page padding. 12.5 units renders at 11.25px there.
- **Text sizes (my call):** reading text is 16px. Supporting text in cards, popovers, and the side panel is 14px (the mockups use 13.5px). All font sizes are in `rem`, so the browser's text size setting applies.
- **Controlled components (my call):** no component stores anything. The open state, the selected tab, and the hint level come in as props, and changes go out through callbacks. The example language is stored by local-store as a `pref.example_lang` event.
- **Swek in the feedback dialog** is an `art` slot. The lesson player passes in the pose from `path-home/swek`, so the design system never imports the engine.
- **The popover** is a non-modal `role="dialog"` shown in the top layer (`popover="manual"`) at fixed coordinates. That way, scrolling in the path column and the stacking of islands can't clip it.
- **Choice buttons** (multiple-choice answers) are a shared component, because Check, review, the daily quiz, Test yourself, and diagnostics all use them.
- **The hint control** only handles display. `lessons/puzzles-and-hints` owns logging and revealing the answer.
- **Reduced motion:** the mockups' global `animation: none !important` rule is not carried over. Each shared animation has an opacity-only version instead.

## Acceptance

- A component gallery page (dev only) shows every component in both themes at phone and desktop sizes. Playwright takes screenshot baselines of it.
- The impeccable detector passes on the gallery.
- The gallery shows each motion token in use, and Playwright checks that reduced motion turns movement into fades.

## Left to the builder

CSS approach (CSS modules or plain CSS with tokens), file layout, and component API details.

## Implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Revised after the pre-flight scan (stage 2), and approved by the user:** the 9 findings are fixed, fonts stay on `next/font/google` (the user allows `fonts.gstatic.com` locally), screenshot baselines are written and compared only on CI (a PR that adds or changes baselines goes red, then green after the harvested baselines are committed), kicker tracking is 0.08em everywhere, and the selected-choice change waits for its mockup approval in Task 3.

**Goal:** the tokens, themes, fonts, shared components, figure primitives, and motion tokens that every other feature builds on, shown in a dev-only gallery with screenshot baselines.

**Architecture:**
- Every color and size is a CSS custom property keyed on `html[data-theme]`.
- Each component is a small React client component with a CSS Module that reads only those properties. Components are controlled and keep no stored state.
- Pure logic (placement, keyboard handling, contrast, keyboard inset) is unit tested in Vitest.
- Behavior is tested in Playwright against a separate gallery build. Production builds never include the gallery.

**Tech stack:** Next.js 16.5.1 with Turbopack (`next/font/google` for Bricolage Grotesque, IBM Plex Sans, and IBM Plex Mono, self-hosted at build time), React 19.3.1, TypeScript 6.0.3 (eslint-config-next needs a version below 6.1.0), CSS Modules, Vitest 5.1.2 with happy-dom, and @playwright/test 1.66.0. No new npm dependencies.

**Commands:** every `npm` and `npx` command runs with `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/` in front (the shell sets another registry that overrides `.npmrc`). The steps below write it out.

**Spec:** this document, plus:
- `docs/overview.md` and `CLAUDE.md`
- `docs/foundation/app-shell/app-shell.md` (repo layout, scripts, test setup)
- the approved mockups `02-light-dark.html`, `06-lesson.html`, and `07-path.html`

**Depends on:** app-shell Task 1 (scaffold, `verify`, the 6 Playwright projects), Task 2 (CI on GitHub Actions), Task 3 (`applyTheme`, `data-theme`), and Task 4 (`AppFrame` in `src/shell/app-frame.tsx`). The pre-step below finishes an app-shell follow-up before Task 1.

### Global constraints

- Everything in the app-shell Global constraints applies: public registries only, Node 26, exact pinned versions, and no third-party scripts or network calls.
- Every color is a custom property in `src/ui/tokens/theme.css`, defined for both `html[data-theme="light"]` and `html[data-theme="dark"]`. A test fails on any color literal anywhere else in `src/` or `app/`. Exempt: the engine's palettes in `src/engine/`, the theme-color constants in `src/shell/theme.ts` (a test ties them to `--bg`), and test files (`*.test.ts`, `*.test.tsx`), which assert expected values.
- Font sizes are in `rem` (1rem = 16px). Reading text is at least 1rem. Figure text renders at 11px or larger on a 360px-wide phone.
- WCAG AA in both themes: 4.5:1 for text, and 3:1 for large text, control outlines, and focus rings.
- Breakpoints:
  - 560px: side-by-side pairs stack.
  - 640px: the sheet becomes a centered dialog.
  - 900px: the path home switches to the desktop layout.

  CSS media queries repeat these numbers (`min-width: 640px`, or `width < 640px` for the phone side). A test in Task 1 fails on any other px value in a `@media` query under `src/`.
- **Page padding and safe areas:** the app frame adds only the safe-area insets (left and right always, top in standalone mode; see the pre-step). Screens put their reading content inside `--page-pad` (18px each side) themselves, because full-bleed parts (the lesson header and footer borders, the path column) must reach the edges. The gallery pads each section with `--page-pad`, so its checks measure a real phone column (324px wide at 360).
- Motion:
  - Only `transform` and `opacity` animate.
  - Durations and easings come from the motion tokens only.
  - Until Task 12, components open and close instantly.
- Tap targets are at least 44px tall (my call). One exemption: StepProgress segment buttons (Task 7) have a 24px hit area, the WCAG 2.5.8 AA minimum, because nine segments share a 324px header row and a 44px area would cover the header around them.
- Components never write to `localStorage` or to the local store.
- Other features import only from `@/ui` (the barrel `src/ui/index.ts`), never from a component's own file. The one exception is `@/ui/fonts`, which only `app/layout.tsx` imports: `next/font/google` is an empty module outside a Next build, so the barrel must never pull it in, or every Vitest test that imports `@/ui` throws.
- **Gallery sections:** each component task adds its section to the gallery: an `{ id, title }` entry in `src/ui/gallery/sections.ts` and its `Demo` in `src/ui/gallery/demos.tsx`, with the demo state and `data-*` counters its tests read. Gallery tests find everything inside `[data-section="<id>"]`, because the app frame's own nav links sit on the same page. The task adds its exports to `src/ui/index.ts`, runs the whole gallery suite, and handles its baselines as described next.
- **Screenshot baselines come from CI.** CI (GitHub Actions on `ubuntu-latest` x64, browsers from `npx playwright install --with-deps chromium webkit`) is the only place baselines are written or compared, so the OS, CPU, and fonts never differ between the baseline and the check. There is no Docker step.
  - `tests/gallery/screenshots.spec.ts` skips itself unless `CI` is set. Locally, `scripts/gallery-tests.mjs` leaves out `@screenshot` tests, prints `screenshots skipped: baselines are compared in CI only`, and refuses `--update-snapshots`. Every other gallery test runs on any OS.
  - A local run never writes a baseline, so nothing under `tests/gallery/__screenshots__/` is staged from a local run.
  - **A new section** needs nothing locally. **A visible change to an existing section:** `git rm tests/gallery/__screenshots__/*/<id>.png` in the same commit, so CI writes new ones.
  - **Harvest (whenever the branch is pushed with sections that have no baselines, at the latest at the end of Tasks 10, 12, and 13):** push the branch with the user's go-ahead, as for any PR. CI's `verify` fails at `test:gallery` with `A snapshot doesn't exist at ...` for exactly those sections in all 6 projects, and for nothing else (any other failure is a real one). Run `gh run download <run-id> -n gallery-baselines -D /tmp/swk-baselines` (or download the artifact from the run page and unzip it there), then `cp -R /tmp/swk-baselines/. tests/gallery/__screenshots__/`. Look at the new PNGs, check that `git status` lists only the expected files (6 per section), commit `test(ui): gallery baselines from CI`, and push. The next CI run passes.
  - The CI change that makes this work (an artifact upload) is part of Task 2.
- **Gallery fallback:** production builds leave out the gallery route. If `pageExtensions` can't keep it out, fall back to a page that calls `notFound()` unless `SWK_GALLERY` is `1` at build time, and note the change here.
- **Fonts in this environment:** `next/font/google` downloads the font files from `fonts.gstatic.com` at build time. The user is allowing that domain in this environment's network sandbox. Until they do, `npm run build` and `npm run test:gallery` fail locally on the font download. That is expected: stop and ask the user, and don't switch to local fonts or edit the sandbox allowlist. CI and Vercel are not affected.
- **Lint:** `eslint-config-next` turns on the React Compiler rules of `eslint-plugin-react-hooks` as errors (`set-state-in-effect`, `refs`, `purity`, `immutability`). Measure layout in effects or event handlers and keep refs out of render, or `verify` fails at `lint`.
- **Mockups:** new visuals need an approved mockup. That means `10-contrast.html` (Task 1), `11-choice-states.html` (Task 3), and `12-motion.html` (Task 11). If those numbers are taken by then, use the next free ones.
- **Tracker:** tick it as each task finishes. Commit it with the last task of each phase: the pre-step and Tasks 1 to 10, then Tasks 11 and 12, then Task 13.

### Review focus

1. **Focus in the feedback dialog:** Tab and Shift+Tab inside the open dialog never reach the page behind it. When it closes (Esc, a backdrop tap, or its button), focus returns to the control that opened it, or to `<main>` if that control is gone. (Task 4 test)
2. **The bottom sheet on iOS:** its button sits above the home indicator, and a sheet that holds a text field stays above the on-screen keyboard. (Task 4 test)
3. **Muted and accent text contrast:** every token pair meets 4.5:1. The likeliest failures are muted text on dark cards and on the dark gradient, and orange-family text on light paper. (Task 1 test)
4. **Text at 200%:** with the root font size doubled on a phone, nothing scrolls sideways and no button label is clipped. In the dialog, the message scrolls and the button stays on screen. (Task 4 test, plus the gallery-wide check in Task 13)
5. **Reduced motion:** every shared animation becomes an opacity fade. Dismissing a sheet halfway through its opening reverses it smoothly and doesn't advance the lesson. (Task 12 test)

### File structure

```
src/ui/index.ts                     public barrel: every export below except fonts.ts
src/ui/fonts.ts                     next/font/google declarations (imported only by app/layout.tsx, as @/ui/fonts)
src/ui/base.css                     reset, page background, type, focus ring
src/ui/tokens/theme.css             color, border, radius, and shadow tokens per theme
src/ui/tokens/scale.css             type scale, spacing, radii (same in both themes)
src/ui/tokens/motion.css            motion tokens (Task 12)
src/ui/tokens/index.ts              token names, breakpoints, figure text sizes
src/ui/tokens/contrast.ts           WCAG contrast helpers used by the tests
src/ui/raw-colors.ts                findRawColors, the scanner behind the no-raw-colors test
src/ui/button/                      Button, ButtonLink
src/ui/kicker/                      Kicker
src/ui/choice/                      Choice
src/ui/sheet/                       Sheet, keyboardInset
src/ui/feedback-dialog/             FeedbackDialog
src/ui/popover/                     Popover, placePopover
src/ui/tabs/                        Tabs, nextTabIndex
src/ui/progress/                    StepProgress, ProgressBar, clampRatio
src/ui/hint/                        HintControl, hintButtonLabel
src/ui/card/                        Card, ResumeBar, TabBar
src/ui/figure/                      Figure, Label, Box, Arrow, Line, Buckets, Gauge, Tree
src/ui/motion/                      motion, motionPresets, playMotion, useReducedMotion
src/ui/gallery/sections.ts          section ids and titles only (the Playwright specs import it)
src/ui/gallery/demos.tsx            section id to Demo component (imported only by the gallery page)
src/ui/gallery/*-section.tsx        the demos
app/gallery/page.gallery.tsx        the dev-only gallery route (the voxel engine's lab at app/dev/engine/page.gallery.tsx uses the same gating)
playwright.gallery.config.ts        Playwright against the gallery build (extends playwright.config.ts)
scripts/gallery-tests.mjs           builds the gallery and runs its tests (planGalleryRun is unit tested)
tests/gallery/*.spec.ts             gallery behavior and screenshot suites
tests/gallery/__screenshots__/      baselines written by CI (committed, the tests need them)
docs/design/explorations/10-contrast.html, 11-choice-states.html, 12-motion.html
```

Each component folder holds `<name>.tsx`, `<name>.module.css`, and a `*.test.ts` for any pure logic.

### Pre-step: safe-area insets on the app frame (app-shell follow-up)

A small app-shell change that the controller runs before Task 1, as its own commit (`fix(shell): safe-area insets on the app frame`). It closes the lead's pending follow-up and gives the design system a frame whose edges are safe on a notched phone. It stays layout only, so it needs no tokens and no mockup: insets are 0 everywhere except on a notched or home-indicator device, where they keep content out from under the hardware.

**Files:**
- Modify: `src/shell/app-frame.module.css`
- Create: `src/shell/app-frame-css.test.ts`

**Rules:**
- `.frame` gets `padding-left: env(safe-area-inset-left)` and `padding-right: env(safe-area-inset-right)` (physical sides, because the insets are physical).
- `@media (display-mode: standalone) { .frame { padding-top: env(safe-area-inset-top) } }`. In the browser, Safari's own bar covers the top inset, so only the installed app needs it. Screens then never add the top inset again (the lesson header uses a plain top padding).
- `.tabs` (fixed, so the frame padding doesn't reach it) gets the same `padding-left` and `padding-right`. Its existing `padding-block-end: env(safe-area-inset-bottom)` stays until path-home adopts `TabBar` (Task 9 notes).
- Nothing else changes.

- [x] **Step 1: Write the failing test** `app-frame-css.test.ts`. It reads `app-frame.module.css` as text, strips comments, and finds rule blocks by selector:
  - The top-level `.frame` block has `padding-left` containing `env(safe-area-inset-left)` and `padding-right` containing `env(safe-area-inset-right)`.
  - A `@media (display-mode: standalone)` block holds a `.frame` rule whose `padding-top` contains `env(safe-area-inset-top)`.
  - The top-level `.tabs` block has the same `padding-left` and `padding-right`.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/shell/app-frame-css`. Expected: FAIL.
- [x] **Step 3:** edit `app-frame.module.css` as above.
- [x] **Step 4:** run the same command, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test`. Expected: PASS (the existing e2e suites see no change, since insets are 0 in emulation).
- [x] **Step 5:** commit: `fix(shell): safe-area insets on the app frame`.

### Task 1: Tokens, themes, fonts, base styles

**Files:**
- Create:
  - the token files: `src/ui/tokens/theme.css`, `src/ui/tokens/scale.css`, `src/ui/tokens/index.ts`, `src/ui/tokens/contrast.ts`
  - styles and fonts: `src/ui/fonts.ts`, `src/ui/base.css`, `src/ui/index.ts`
  - the scanner: `src/ui/raw-colors.ts`
  - tests: `src/ui/tokens/tokens.test.ts`, `src/ui/no-raw-colors.test.ts`, `src/ui/index.test.ts`, `tests/e2e/design-tokens.spec.ts`
  - the mockup: `docs/design/explorations/10-contrast.html` (done in Steps 1 and 2)
- Modify: `app/layout.tsx`. Import, in this order, `@/ui/tokens/theme.css`, `@/ui/tokens/scale.css`, and `@/ui/base.css`, and put `fontClassNames` (from `@/ui/fonts`, not the barrel) on `<html>` next to the existing `suppressHydrationWarning`. Keep the existing `metadata` and `viewport` exports exactly as they are (`viewport` already has `viewportFit: 'cover'`); don't add a second export.

**Interfaces:**
- Consumes: `applyTheme()` from app-shell Task 3, which sets `html[data-theme]`, and `THEME_COLOR_LIGHT` and `THEME_COLOR_DARK` from `src/shell/theme.ts` (only in a test).
- Produces:
  - the custom properties below
  - `COLOR_TOKENS: readonly string[]` (every color token name)
  - `breakpoints = { stack: 560, dialog: 640, wide: 900 } as const`
  - `contrastRatio(fg: string, bg: string): number`
  - `composite(fg: string, bg: string): string`: lays an 8-digit hex over an opaque color and returns a 6-digit hex
  - `findRawColors(text: string): { line: number; match: string }[]` in `src/ui/raw-colors.ts`
  - `fontClassNames: string` from `src/ui/fonts.ts` only (not in the barrel)

Color tokens. A * marks the AA fixes from the decisions list.

| Token | Light | Dark | Used for |
| --- | --- | --- | --- |
| `--bg` | `#f4f1e8` | `#17111d` | page base color |
| `--grid-major` | `#1b2a8f10` | `transparent` | blueprint grid lines every 60px |
| `--grid-minor` | `#1b2a8f07` | `transparent` | blueprint grid lines every 12px |
| `--bg-image` | four layers: `linear-gradient(var(--grid-major) 1px, transparent 1px)`, the same at `90deg`, then the same two with `--grid-minor` | `linear-gradient(180deg, #0c0912 0%, #17111d 42%, #261819 78%, #34201a 100%)` | page background |
| `--ink` | `#1b2a8f` | `#efdcbf` | text, strokes |
| `--muted` | `#4a558f` | `#b9a486` | supporting text |
| `--card` | `#fffdf8` | `#2a1e18` | cards, sheet, popover |
| `--code-bg` | `#f6f3ea` | `#1d1511` | code blocks |
| `--soft` | `#1b2a8f14` | `#f2b23e14` | tints, highlighted buckets |
| `--line` | `#1b2a8f` | `#5a4434` | card and divider borders |
| `--line-faint` | `#1b2a8f55` | `#5a4434` | step segments that aren't buttons |
| `--line-control` | `#1b2a8f` | `#927660`* | outlines of choices, secondary buttons, tabs, hint cards |
| `--accent` | `#ff6a1a` | `#f2b23e` | primary fill, hot borders, figure strokes |
| `--accent-ink` | `#0e1866`* | `#1b130f` | text on `--accent` |
| `--accent-text` | `#a94409`* | `#f2b23e` | kickers, accent text, accent figure labels |
| `--focus` | `#a94409`* | `#f2b23e` | focus ring |
| `--ok`, `--ok-bg` | `#2a7043`*, `#e6f2e9` | `#9ad66a`, `#22301a` | right answers |
| `--bad`, `--bad-bg` | `#b4400c`, `#fbe9df` | `#f08a5a`, `#3a1f14` | wrong answers |
| `--progress-fill` | `#1b2a8f` | `#86c95a` | done steps, progress fill |
| `--backdrop` | `#0b0d1f66` | `#000000aa` | dialog backdrop |
| `--bar-bg` | `#f4f1e8ee` | `#160f0cee` | phone tab bar, lesson footer |
| `--panel-bg` | `transparent` | `#0d0a0e99` | desktop nav and side panel |
| `--fig-halo` | `var(--card)` | `var(--card)` | halo behind figure labels |

Other tokens that differ by theme (light, then dark):

| Token | Light | Dark |
| --- | --- | --- |
| `--border-w` | `1.5px` | `1px` |
| `--radius-card` | `4px` | `6px` |
| `--shadow-card` | `none` | `inset 0 1px 0 #ffffff10, 0 8px 20px #0006` |
| `--shadow-hot` | `5px 5px 0 var(--accent)` | `inset 0 1px 0 #ffffff14, 0 8px 22px #00000080` |
| `--shadow-primary` | `4px 4px 0 var(--ink)` | `0 2px 0 #8a5a14, 0 6px 14px #0006` |
| `--shadow-pop` | `5px 5px 0 var(--line)` | `0 10px 28px #0003` |
| `--shadow-resume` | `4px 4px 0 var(--accent)` | `none` |
| `--bg-size` | `60px 60px, 60px 60px, 12px 12px, 12px 12px` | `auto` |
| `color-scheme` | `light` | `dark` |

Shared tokens in `scale.css`:
- **Fonts:** next/font writes its own custom properties (`--nf-display`, `--nf-body`, `--nf-mono`) on `<html>` through `fontClassNames`. `scale.css` builds the public names on top of them, so each name has exactly one definition:
  - `--font-display`: `var(--nf-display, system-ui), system-ui, sans-serif`. Bricolage Grotesque, variable with the `opsz` axis, used at weights 500 and 800.
  - `--font-body`: `var(--nf-body, system-ui), system-ui, sans-serif`. IBM Plex Sans 400 and 600.
  - `--font-mono`: `var(--nf-mono, ui-monospace), ui-monospace, monospace`. IBM Plex Mono 400 and 600.

  The fallbacks never name a Plex or Bricolage family, so the Step 8 font check fails if next/font isn't wired up.
- **Type:**
  - `--text-h1`: `clamp(1.5rem, 4.6vw, 2rem)`, line height 1.12, weight 800, tracking -0.015em
  - `--text-h2`: 1.1875rem, line height 1.2, weight 800
  - `--text-h3`: 1.125rem, line height 1.2, weight 800
  - `--text-body`: 1rem, line height 1.55
  - `--text-sm`: 0.875rem, line height 1.45
  - `--text-label`: 0.6875rem, mono 600, uppercase, tracking 0.06em. Kickers use 0.08em (Task 3 `Kicker`).
  - `--text-button`: 0.75rem, and `--text-button-lg`: 0.875rem. Both mono 600, uppercase, tracking 0.06em.
  - `--text-code`: 0.84375rem, line height 1.6
  - `--text-caption`: 0.6875rem, line height 1.4, mono, uppercase, tracking 0.05em
  - `--text-stat`: 2.75rem, line height 1, weight 800
- **Space:**
  - `--space-1` 0.25rem, `--space-2` 0.5rem, `--space-3` 0.75rem, `--space-4` 1rem, `--space-5` 1.25rem, `--space-6` 1.5rem, `--space-8` 2rem, `--space-10` 2.5rem
  - `--page-pad`: 18px. It is in px, so figures keep their width when text grows. Screens and the gallery apply it; the frame doesn't (see Global constraints).
  - `--tap-min`: 44px
- **Radii:** `--radius-sm` 3px, `--radius` 4px, `--radius-pop` 6px, `--radius-dialog` 10px, `--radius-sheet` 14px.

- [x] **Step 1: Build the contrast mockup.** In `10-contrast.html`, show each changed pair from the decisions list with the mockup value next to the new value. Use a phone frame and a desktop frame, in both themes.
- [x] **Step 2 (user): Get the contrast approval.** The user approves the new values. Record the approval here. If the user rejects a value, choose another value that passes and ask again.
  - **Approved (stage 2):** the user approved all six changes in `10-contrast.html` as listed: `--accent-text` light `#a94409`, `--accent-ink` light `#0e1866`, `--ok` light `#2a7043`, `--focus` light `#a94409`, `--line-control` dark `#927660`, and light figure labels on `--accent-text`. All 10 changed measurements and the 42 unchanged pairs pass.
- [x] **Step 3: Write the failing tests.**
  - In `tokens.test.ts` (it reads `theme.css` and `scale.css` as text):
    - The light and dark blocks of `theme.css` define the same names, and both blocks contain every name in `COLOR_TOKENS` (which includes `--grid-major` and `--grid-minor`).
    - `contrastRatio('#ffffff', '#000000')` is 21, `contrastRatio('#1b2a8f', '#f4f1e8')` rounds to 10.48, and `composite('#1b2a8f14', '#fffdf8')` is `#edecf0`.
    - In each theme, these text pairs are at least 4.5:1:
      - `--ink`, `--muted`, and `--accent-text`, each on `--bg`, `--card`, `--code-bg`, and `--soft` laid over `--card`
      - `--accent-ink` on `--accent`
      - `--ok` on `--ok-bg` and on `--card`
      - `--bad` on `--bad-bg` and on `--card`

      In dark, `--bg` means each color stop of `--bg-image`.
    - `--focus` and `--line-control` are at least 3:1 on `--bg` (each stop) and on `--card`.
    - The light `--bg` equals `THEME_COLOR_LIGHT` and the dark `--bg` equals `THEME_COLOR_DARK` (from `src/shell/theme.ts`), so the browser bar color can't drift from the page.
    - **Breakpoints in CSS:** every `Npx` value inside an `@media` prelude in any `src/**/*.css` file is one of the `breakpoints` values. The failure names the file and the value. (`src/shell/app-frame.module.css` already uses 900.)
  - In `no-raw-colors.test.ts`:
    - **The scanner can fail:** `findRawColors` finds `#abc`, `#a1b2c3`, `#a1b2c3d4`, `rgb(`, `rgba(`, `hsl(`, and `hsla(` with their line numbers, and finds nothing in `color: var(--ink)`, `href="#main"`, or `#12345` (5 digits).
    - **The tree is clean:** no file under `src/` or `app/` (`.ts`, `.tsx`, `.css`) has a match, except files in `src/ui/tokens/` and `src/engine/`, the file `src/shell/theme.ts`, and test files (`*.test.ts`, `*.test.tsx`). The failure lists each file and line.
  - In `index.test.ts`: `import * as ui from '@/ui'` loads in Vitest, exports `breakpoints`, `COLOR_TOKENS`, and `contrastRatio`, and has no `fontClassNames`. This fails if `fonts.ts` ever reaches the barrel, because `next/font/google` is an empty module under Vitest.
- [x] **Step 4:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/ui`. Expected: FAIL, the modules aren't found.
- [x] **Step 5: Write the token files** with the values above, plus `contrast.ts`, `raw-colors.ts` (hex: `/#(?:[0-9a-f]{8}|[0-9a-f]{6}|[0-9a-f]{3,4})\b/i`; functions: `/\b(?:rgba?|hsla?)\(/i`), and the barrel `src/ui/index.ts`, which exports the tokens module only for now. Keep sample color literals out of `raw-colors.ts` comments, since the scanner reads that file too.
- [x] **Step 6: Write `fonts.ts`.**
  - `Bricolage_Grotesque({ subsets: ['latin'], axes: ['opsz'], display: 'swap', variable: '--nf-display' })`
  - `IBM_Plex_Sans({ subsets: ['latin'], weight: ['400', '600'], display: 'swap', variable: '--nf-body' })`
  - `IBM_Plex_Mono` with the same options and `variable: '--nf-mono'`
  - `fontClassNames` joins the three `.variable` class names.
- [x] **Step 7: Write `base.css`.** It needs:
  - a box-sizing reset, `-webkit-tap-highlight-color: transparent`, and `text-size-adjust: 100%`
  - the body on `--bg`, with `background-image: var(--bg-image)` and `background-size: var(--bg-size)`, set in `--font-body` at `--text-body`
  - headings from the type tokens
  - `:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px }`
  - a `.visually-hidden` utility

  Don't add a reduced-motion kill switch. Then wire `app/layout.tsx` as described under Files.
- [x] **Step 8: Write `tests/e2e/design-tokens.spec.ts`**, for all 6 projects. On `/`:
  - `--ink` (read with `getPropertyValue` on `<html>`, trimmed) is `#1b2a8f` in the light projects and `#efdcbf` in the dark ones.
  - The body font size is 16px, and its computed `font-family` matches `/IBM[ _]Plex[ _]Sans/` (next/font may rename the family with a hash, so match loosely).
  - Fonts are self-hosted: the page loads at least one `.woff2` response, and every request it makes is same origin.

  The viewport meta is already checked by `tests/e2e/smoke.spec.ts`, so don't repeat it.
- [x] **Step 9:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/ui && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test`. Expected: PASS. Notes:
  - If the build fails downloading from `fonts.gstatic.com`, the sandbox allowance isn't in place yet (see Global constraints). Stop and ask the user.
  - The full e2e run includes `theme.spec.ts`, which fails on any console warning. If Chromium logs that a preloaded font "was preloaded using link preload but not used", set `preload: false` on the font whose file goes unused on the placeholder routes (Plex Mono first), and record which one here.
- [x] **Step 10:** commit: `feat(ui): theme tokens, fonts, and base styles`. Include `10-contrast.html`.

### Task 2: Dev-only gallery and its test harness

**Files:**
- Create:
  - the gallery: `app/gallery/page.gallery.tsx`, `src/ui/gallery/gallery.tsx`, `src/ui/gallery/sections.ts`, `src/ui/gallery/demos.tsx`, `src/ui/gallery/tokens-section.tsx`
  - the harness: `playwright.gallery.config.ts`, `scripts/gallery-tests.mjs`, `scripts/gallery-tests.d.mts` (types for the test, like the other scripts)
  - tests: `scripts/gallery-tests.test.ts`, `tests/gallery/gating.spec.ts`, `tests/gallery/screenshots.spec.ts`, `tests/e2e/no-gallery.spec.ts`
- Modify:
  - `next.config.ts`
  - `package.json` (scripts)
  - `tsconfig.json`: add `".next-gallery/types/**/*.ts"` and `".next-gallery/dev/types/**/*.ts"` to `include`, after the two `.next` entries. A gallery build (and `next dev`, which uses `.next-gallery`) adds exactly these two lines itself when they are missing, which would leave the tracked file dirty after every run.
  - `.github/workflows/ci.yml`: the baseline artifact step below.
- Already in place, no change: `.gitignore`, `eslint.config.mjs`, and the `tsconfig.json` `exclude` list already cover `.next-gallery/`; `scripts/verify.mjs` `STEPS` and `src/smoke.test.ts` already list `test:gallery` last (it prints "skipped" until the script exists).

**Interfaces:**
- Produces:
  - `GALLERY_SECTIONS: readonly { id: GallerySectionId; title: string }[]` in `sections.ts`, declared `as const` so `GallerySectionId` is the union of the ids. It holds no components and imports nothing, so Playwright specs can import it (a spec that pulls in `next/link` fails to load in the Playwright runner).
  - `GALLERY_DEMOS: Record<GallerySectionId, ComponentType>` in `demos.tsx`. The type makes a missing or extra demo a type error.
  - Each later task appends one entry to each file. The gallery renders each section as `<section data-section="<id>" aria-labelledby=...>` with an `<h2>` title and `padding-inline: var(--page-pad)`.
- Produces npm scripts:
  - `build:gallery`: `SWK_GALLERY=1 next build`
  - `start:gallery`: `SWK_GALLERY=1 next start -p 4174`
  - `test:gallery`: `node scripts/gallery-tests.mjs`
- `next.config.ts`:
  - `pageExtensions: ['tsx', 'ts', ...(gallery ? ['gallery.tsx'] : [])]`
  - `distDir: gallery ? '.next-gallery' : '.next'`
  - `gallery` is `process.env.SWK_GALLERY === '1' || process.env.NODE_ENV === 'development'`
- `scripts/gallery-tests.mjs` exports `planGalleryRun({ ci, args }: { ci: boolean; args: string[] }): { playwrightArgs: string[]; note: string | null }`, which throws on a local `--update-snapshots` (or `-u`). `main()` runs `npm run build:gallery`, then `npx playwright test --config playwright.gallery.config.ts ...playwrightArgs`, and prints `note` when it is set. It spawns both without a shell (`spawnSync(cmd, argsArray, { stdio: 'inherit' })`), so arguments pass through unchanged, and exits with the first non-zero status. `ci` is `Boolean(process.env.CI)`, and `args` are all the arguments after `--`, forwarded in order, so `npm run test:gallery -- buttons` runs only `buttons.spec.ts`.
  - CI: `playwrightArgs` is `args` unchanged, and `note` is null.
  - Locally: `playwrightArgs` is `['--grep-invert', '@screenshot', ...args]`, and `note` is `screenshots skipped: baselines are compared in CI only`.
  - Locally with `--update-snapshots` or `-u`: it throws `Baselines come from CI. See "Screenshot baselines come from CI" in docs/foundation/design-system/design-system.md.`
- `playwright.gallery.config.ts` imports the app config (`import base from './playwright.config'`) and reuses `base.projects`, so the 6 projects are defined once. It sets:
  - `testDir: './tests/gallery'`
  - `use: { ...base.use, baseURL: 'http://127.0.0.1:4174' }`
  - `webServer`: `npm run start:gallery`, at that URL, with `reuseExistingServer: process.env.PW_REUSE === '1'` (the same no-reuse rule as the app config)
  - `snapshotPathTemplate: 'tests/gallery/__screenshots__/{projectName}/{arg}{ext}'`
  - `expect.toHaveScreenshot: { maxDiffPixelRatio: 0.002, scale: 'css' }` (`'css'` is already the default in 1.66; it is written out so device pixel ratio never enters the baselines; animations are disabled by default)
- `.github/workflows/ci.yml`: add this step right after `- run: npm run verify`, before the existing report upload, using the same pinned action:

  ```yaml
      - name: Upload gallery baselines
        if: failure()
        uses: actions/upload-artifact@cf430e030ddbb5b0abf93d22962f4752f3646cd9 # v7.0.2
        with:
          name: gallery-baselines
          path: tests/gallery/__screenshots__/
          retention-days: 7
          if-no-files-found: ignore
  ```

  When a baseline is missing, Playwright writes it into `__screenshots__/` and fails the test, so this artifact holds the new baselines for the harvest (Global constraints).

- [x] **Step 1: Write the failing tests.**
  - `scripts/gallery-tests.test.ts` (`// @vitest-environment node`, like `scripts/playwright-config.test.ts`):
    - `planGalleryRun({ ci: false, args: ['buttons'] })` returns `['--grep-invert', '@screenshot', 'buttons']` and the note.
    - `planGalleryRun({ ci: true, args: ['buttons', '--project=phone'] })` returns the args unchanged and a null note.
    - `planGalleryRun({ ci: false, args: ['--update-snapshots'] })` and the same with `-u` throw a message containing `Baselines come from CI`.
    - The gallery config: `testDir` ends with `tests/gallery`, `baseURL` uses port 4174, the project names equal those of `playwright.config.ts`, and `reuseExistingServer` is false unless `PW_REUSE=1` (stub the env as the existing test does).
  - `no-gallery.spec.ts`, against the normal production build: `/gallery` returns 404, and no file under `.next/static` contains `data-section`.
  - `gating.spec.ts`, against the gallery build:
    - `/gallery` returns 200 and shows `<h1>Component gallery</h1>`.
    - It renders exactly one `[data-section]` per entry in `GALLERY_SECTIONS`, in the same order and with the same ids.
    - The first section is `tokens`: one swatch per name in `COLOR_TOKENS`, each with its name and its resolved value (`getPropertyValue`, trimmed; `--bg-image` shows its gradient text).
    - In the phone projects at 360x740, the `tokens` section's content box (`clientWidth` minus its inline padding) is 324px wide. Task 10's 11px check relies on this.
  - `screenshots.spec.ts`: `test.skip(!process.env.CI, 'Screenshot baselines are compared in CI only')` at the top, then one test per `GALLERY_SECTIONS` entry, tagged `@screenshot`, in all 6 projects: `expect(page.locator('[data-section="<id>"]')).toHaveScreenshot(id + '.png')` after `page.addStyleTag({ content: style })` (Playwright 1.66's `toHaveScreenshot` takes `stylePath`, not an inline `style`), where `style` is `nav[aria-label="Main"], nav[aria-label="Tabs"] { visibility: hidden !important }` so the frame's sticky nav and fixed tab bar never cover or join a section.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run scripts/gallery-tests && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build:gallery`. Expected: FAIL, the module and the script are missing.
- [x] **Step 3: Set up the gallery build.** Add the `next.config.ts` change, the `tsconfig.json` lines, the scripts, the page, `sections.ts`, `demos.tsx`, and the tokens section.
- [x] **Step 4: Write the gallery Playwright config** as specified above.
- [x] **Step 5: Write `gallery-tests.mjs`** with `planGalleryRun` and `main()` as specified (guard `main()` the way `scripts/verify.mjs` does, so the test can import the file), plus `gallery-tests.d.mts`.
- [x] **Step 6:** run, in order (each with the registry prefix):
  - `npx vitest run scripts/gallery-tests`
  - `npm run build && npx playwright test no-gallery`
  - `npm run test:gallery`: the gating suite passes and the note is printed.
  - `npm run test:gallery -- -u`: it stops with the "Baselines come from CI" message.
  - `git diff --exit-code tsconfig.json`: run `git add tsconfig.json` right after Step 3, so this compares the file after the gallery builds with the staged version. It must show no change.

  Expected: PASS for each, and no file appears under `tests/gallery/__screenshots__/`.
- [x] **Step 7:** `git status`: `.next-gallery/` is not staged, `tsconfig.json` shows only the two added lines, and nothing under `tests/gallery/__screenshots__/` exists (the `tokens` baselines arrive with the first harvest). Commit: `feat(ui): dev-only component gallery and its test harness`.

### Task 3: Buttons, kicker, and choices

**Files:**
- Create:
  - the components: `src/ui/button/button.tsx`, `src/ui/button/button.module.css`, `src/ui/kicker/kicker.tsx`, `src/ui/kicker/kicker.module.css`, `src/ui/choice/choice.tsx`, `src/ui/choice/choice.module.css`
  - the gallery section: `src/ui/gallery/buttons-section.tsx`
  - tests: `tests/gallery/buttons.spec.ts`
  - the mockup: `docs/design/explorations/11-choice-states.html`
- Modify: `src/ui/gallery/sections.ts`, `src/ui/gallery/demos.tsx`, `src/ui/index.ts`

**Interfaces:**
- Produces:
  - `type ButtonVariant = 'primary' | 'secondary' | 'quiet'` and `type ButtonSize = 'md' | 'lg'`
  - `Button(props: { variant?: ButtonVariant; size?: ButtonSize } & ButtonHTMLAttributes<HTMLButtonElement> & { ref?: Ref<HTMLButtonElement> })`. The defaults are `primary` and `md`.
  - `ButtonLink(props: { href: string; variant?: ButtonVariant; size?: ButtonSize } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>)`, built on `next/link`
  - `Kicker(props: { tone?: 'muted' | 'accent'; children: ReactNode }): JSX.Element`. The default is `accent`. It is here, with the other small atoms, because the popover (Task 5), the hint cards (Task 8), and the cards (Task 9) all use it.
  - `Choice(props: { selected: boolean; result?: 'right' | 'wrong' } & ButtonHTMLAttributes<HTMLButtonElement>)`
- Styles, from `06-lesson.html` (`.go`, `.ghost`, `.choice`, `.kicker`) and `07-path.html` (`.btn`):
  - **All buttons:** `inline-flex`, centered, `min-height: var(--tap-min)`, labels wrap, `touch-action: manipulation`, `--radius`. When disabled: opacity 0.45 and no pointer events.
  - **Primary:** `--accent` fill, `--accent-ink` text, no border, `--shadow-primary`.
  - **Secondary:** transparent, with a `--border-w` solid `--line-control` border, and the text color inherited.
  - **Quiet:** no border or fill, `--muted` text, and an underline on hover only under `@media (hover: hover)`.
  - **Sizes:** `md` uses `--text-button` with 10px 14px padding (11px 14px for secondary). `lg` uses `--text-button-lg` with 13px 22px padding and `min-width: 150px`.
  - **Kicker:** `--text-label` (0.6875rem, mono 600, uppercase) with 0.08em tracking, in `--accent-text` (`accent`) or `--muted` (`muted`). One tracking value for every kicker (the mockups use 0.06em to 0.08em in different places), shown in `11-choice-states.html` for approval.
  - **Choice:** `aria-pressed={selected}`, full width, left-aligned `--text-body`, 13px 15px padding, `--card` fill, a `--border-w` solid `--line-control` border, and `--radius`.
    - **Selected (changed from the mockup, needs approval in Step 2):** `border-color: var(--focus); box-shadow: inset 0 0 0 2px var(--focus)`. Selection never uses `outline`, so the global `:focus-visible` ring (3px `--focus`, offset 2px) still shows on a focused selected choice. The mockup's `outline: 3px solid var(--accent)` hid the focus ring and is 2.54:1 on light paper; `--focus` passes 3:1 in both themes (Task 1 test). In light the selection turns rust; in dark it stays amber.
    - `right`: `--ok-bg` fill with an `--ok` border. `wrong`: `--bad-bg` fill with a `--bad` border. When a result is set, the inset ring of a selected choice takes the result color (`--ok` or `--bad`).
    - A result also shows a check or cross glyph (`aria-hidden`) and visually hidden text: "Right answer" or "Your answer, not right". Color is never the only signal.
- Gallery section `buttons`:
  - every variant at both sizes, enabled and disabled, with a click counter in `data-clicks`
  - a 200px-wide container holding a secondary button with a long label
  - a `Kicker` in each tone
  - five choices: idle, selected, right, wrong (selected), and one more idle choice for the toggle test

- [x] **Step 1: Build the mockup** `11-choice-states.html` (it can be built while Tasks 1 and 2 run, so the approval doesn't hold up this task). Use a phone frame and a desktop frame, in light and dark, with the Task 1 token values:
  - the lesson Check step from `06-lesson.html` with four choices: idle, selected, selected with the keyboard focus ring, and after Check (right, and the selected wrong one)
  - the mockup's selected style next to the new one, with the contrast of each against paper and card
  - a second panel with the three kickers (lesson, popover, side card) at their mockup tracking next to the shared 0.08em
- [x] **Step 2 (user): Get the approval.** The user approves the selected-choice style and the kicker tracking. Record the approval here. If the user rejects one, choose another style that passes 3:1 and keeps `outline` free for focus, and ask again. **Don't start Step 3 until the approval is recorded.**
  - **Approved (stage 2):** the user approved the new selected-choice style (`border-color: var(--focus)` plus an inner `--focus` ring) and one kicker tracking of 0.08em everywhere, as shown in `11-choice-states.html`.
- [x] **Step 3: Write the failing test** `buttons.spec.ts`. Every locator is scoped to `[data-section="buttons"]`.
  - Every variant renders, and in the phone projects each is at least 44px tall.
  - Clicking the disabled primary with `click({ force: true })` (a plain click waits forever on a disabled button) leaves `data-clicks` unchanged.
  - **Focus ring:** when Tab reaches a button, its computed `outline-width` is `3px` and its `outline-color` equals the resolved `--focus`. Resolve `--focus` by giving a probe element `color: var(--focus)` and reading its computed `color`, since computed colors are `rgb(...)`.
  - **Wrapping:** in the 200px container, the long label wraps: `scrollWidth <= clientWidth`, and the button is taller than 44px.
  - **Choices:** clicking the idle choice toggles `aria-pressed`. The `right` choice's accessible name contains "Right answer".
  - **Selected style:** the selected choice's computed `border-color` and the color in its `box-shadow` equal the resolved `--focus`, and its `outline-style` is `none` until it is focused. After focusing it with the keyboard, `outline-width` is `3px` and `outline-color` is the resolved `--focus`.
  - **Kicker:** each kicker's computed `letter-spacing` is 0.08 times its font size, within 0.1px, and the `accent` one's color is the resolved `--accent-text`.
- [x] **Step 4:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- buttons`. Expected: FAIL.
- [x] **Step 5: Implement `Button`, `ButtonLink`, `Kicker`, and `Choice`**, plus the gallery section, and export them from the barrel.
- [x] **Step 6:** run the same command, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery` (every gallery suite) and `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: PASS.
- [x] **Step 7:** baselines: the `buttons` section is new, so there is nothing to remove (see Global constraints). Commit: `feat(ui): buttons, kicker, and choices`. Include `11-choice-states.html`.

### Task 4: Sheet and feedback dialog

**Files:**
- Create:
  - the sheet: `src/ui/sheet/sheet.tsx`, `src/ui/sheet/sheet.module.css`, `src/ui/sheet/keyboard-inset.ts`
  - the dialog: `src/ui/feedback-dialog/feedback-dialog.tsx`, `src/ui/feedback-dialog/feedback-dialog.module.css`
  - the gallery section: `src/ui/gallery/dialog-section.tsx`
  - tests: `src/ui/sheet/keyboard-inset.test.ts`, `src/ui/sheet/sheet-css.test.ts`, `tests/gallery/dialog.spec.ts`
- Modify: `src/ui/gallery/sections.ts`, `src/ui/gallery/demos.tsx`, `src/ui/index.ts`

**Interfaces:**
- Consumes: `Button` (Task 3).
- Produces:

```ts
type SheetTone = 'neutral' | 'ok' | 'bad';
function Sheet(props: {
  open: boolean;
  onDismiss: () => void;              // Esc or a backdrop tap; never means "go on"
  labelledBy: string;
  describedBy?: string;
  tone?: SheetTone;                   // border: --line, --ok, or --bad
  initialFocus?: RefObject<HTMLElement | null>;  // default: first focusable in the footer
  returnFocusFallback?: () => HTMLElement | null; // default: document.querySelector('main'); made focusable if needed
  footer?: ReactNode;                 // action area, padded above the home indicator
  children: ReactNode;                // scrollable body
}): JSX.Element;

function keyboardInset(innerHeight: number, viewport: { height: number; offsetTop: number }): number;

function FeedbackDialog(props: {
  open: boolean;
  tone: 'ok' | 'bad';
  title: string;          // for example "Nice." or "Not quite."
  message: string;        // the option's "why" text
  note?: string;          // for example the puzzle retry line or the retry-success line
  actionLabel: string;    // "Continue" or "Try again"
  onAction: () => void;   // the caller decides whether this advances
  onDismiss: () => void;  // Esc or backdrop: close only, never advance
  art?: ReactNode;        // Swek's pose, 72px square, rendered aria-hidden
}): JSX.Element;
```

- **Opening and closing:**
  - When `open` becomes true, call `showModal()`. When it becomes false, call `close()`.
  - The `cancel` event (Esc) is prevented and calls `onDismiss`, so the parent stays in control of `open`.
  - A tap counts as a backdrop tap only when both the pointerdown target and the click target are the `<dialog>` element itself.
- **Focus:**
  - On open, remember `document.activeElement`.
  - On close, focus that element if it is still connected. Otherwise focus `returnFocusFallback()`. Both use `preventScroll`.
  - The fallback may not be focusable (the frame's `<main>` has no `tabindex`, and `focus()` on it does nothing). If it has no `tabindex` attribute and isn't a natively focusable element, the Sheet sets `tabindex="-1"` on it first. No shell change is needed.
- **Scroll lock:** while the sheet is open, `<html>` gets `overflow: hidden`, so the page behind doesn't scroll on iOS.
- **The `<dialog>` box (both layouts):** reset the UA styles for `dialog:modal`: `max-width: none; padding: 0; border: 0; background: transparent; color: inherit`. The panel (border, fill, radius) is a child that fills the box. Without the reset, the UA `max-width: calc(100% - 6px - 2em)` keeps the phone sheet narrower than the viewport, and the UA padding would count as a backdrop tap.
- **Phone layout (under 640px, written `@media (width < 640px)`):**
  - The dialog uses `position: fixed; inset: auto 0 var(--kb-inset, 0px) 0; width: 100%; margin: 0; max-height: calc(100dvh - max(24px, env(safe-area-inset-top)))`.
  - The panel has a 2px border in the tone color, no bottom border, and `--radius-sheet` top corners.
  - The body scrolls (`overflow-y: auto; overscroll-behavior: contain`).
  - The footer padding is `16px 22px max(16px, env(safe-area-inset-bottom))`.
- **Wide layout (640px and wider):**
  - The dialog uses `inset: 0; margin: auto; width: min(520px, calc(100% - 48px)); height: fit-content; max-height: calc(100dvh - 48px)` with `--radius-dialog` corners.
  - The body padding is 24px 24px 10px, and the footer padding is 14px 24px 22px.
- **Keyboard inset:** while the sheet is open, `keyboardInset(innerHeight, visualViewport)` is written to `--kb-inset` on every `visualViewport` resize and scroll event.
- **Backdrop:** `::backdrop` uses `--backdrop`.
- **FeedbackDialog layout:**
  - `art` sits on the left with a 14px gap.
  - The title is `--font-display` 800 at 1.3125rem, colored `--ok` or `--bad`.
  - The message is `--text-body`. The note is `--text-sm` in `--muted`, and it isn't rendered when empty.
  - The action is a full-width primary `lg` button in the footer.
- **Gallery section `feedback-dialog`:**
  - A Check button opens a bad-tone dialog with a long message.
  - Counters: `data-advanced` (actions) and `data-dismissed`.
  - A toggle removes the Check button when the action runs.
  - A second demo, `sheet-input`, is a Sheet that holds a text field.
  - A 72px placeholder fills `art` until `path-home/swek` provides the pose.

- [x] **Step 1: Write the failing unit tests.**
  - `keyboard-inset.test.ts`:
    - `keyboardInset(800, { height: 500, offsetTop: 0 })` is 300.
    - `keyboardInset(800, { height: 800, offsetTop: 0 })` is 0.
    - `keyboardInset(800, { height: 460, offsetTop: 40 })` is 300.
    - `keyboardInset(800, { height: 900, offsetTop: 0 })` is 0.
  - `sheet-css.test.ts` reads `sheet.module.css` as text:
    - The footer rule's padding (the `padding` shorthand, or `padding-bottom` or `padding-block-end`) contains `env(safe-area-inset-bottom)`. The plan writes the shorthand, so a check on `padding-bottom` alone would never find it.
    - The phone rule's `inset` uses `var(--kb-inset`.
    - The dialog rule sets `max-width: none` and `padding: 0`.
- [x] **Step 2: Write the failing e2e tests** in `dialog.spec.ts` (all projects unless noted). Locators are scoped to `[data-section="feedback-dialog"]` or to the open dialog. Use web-first assertions (`await expect(dialog).toBeHidden()`, `toBeFocused()`), never an immediate `isVisible()`, so the tests still hold when Task 12 makes closing wait for an exit animation.
  - **Open:** opening moves focus to the action button, and the dialog's labelled title reads "Not quite.".
  - **Focus stays in:** record every `focusin` target on `document`. Press Tab 6 times, then Shift+Tab 6 times. At least one `focusin` was recorded, no recorded target is outside the dialog, and after the last key the dialog contains `document.activeElement`. (Without the first and last checks, focus leaving the document would record nothing and pass.)
  - **Esc:** the dialog closes, `data-dismissed` is 1, `data-advanced` is 0, and focus is back on the Check button.
  - **Backdrop:**
    - A tap at (5, 5) closes the dialog. `data-advanced` stays 0, and focus is back on Check.
    - A pointer that goes down on the message and comes up on the backdrop leaves the dialog open.
  - **Action:** `data-advanced` is 1 and the dialog closes. With the opener removed, focus lands on `<main>` (`toBeFocused()`, which fails if focus stays on `<body>`), and no page error is logged.
  - **Layout:**
    - At 639px wide, the panel's bottom equals the viewport bottom and its width equals the viewport width.
    - At 640px, the left and right gaps are equal within 1px, and the width is `min(520, vw - 48)`.
  - **Text at 200%:** at 390x844, add the style `html { font-size: 32px }`.
    - `documentElement.scrollWidth <= innerWidth`.
    - The action button's rect is fully inside the viewport.
    - The body's `scrollHeight` is greater than its `clientHeight` and it scrolls.
  - **Keyboard** (phone and phone-webkit): in `sheet-input`, override `visualViewport.height` to `innerHeight - 300` and dispatch `resize`. The panel's bottom edge sits 300px above the viewport bottom.
  - **Art:** the `art` wrapper is `aria-hidden="true"`.
- [x] **Step 3:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/ui/sheet && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- dialog`. Expected: FAIL.
- [x] **Step 4: Implement `Sheet`, `keyboardInset`, and `FeedbackDialog`**, plus the gallery section.
- [x] **Step 5:** run the same command, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery`. Expected: PASS.
- [ ] **Step 6 (at the MVP, once a Vercel preview exists): Check on real devices.** Use an iPhone with a home indicator, in Safari and in the installed app.
  - The action button sits fully above the indicator.
  - In `sheet-input`, the field and the button stay visible while the keyboard is open.

  Record the result here.
- [x] **Step 7:** baselines: the section is new, so there is nothing to remove. Commit: `feat(ui): bottom sheet and feedback dialog`.

### Task 5: Popover

**Files:**
- Create: `src/ui/popover/popover.tsx`, `src/ui/popover/popover.module.css`, `src/ui/popover/place.ts`, `src/ui/popover/place.test.ts`, `src/ui/gallery/popover-section.tsx`, `tests/gallery/popover.spec.ts`
- Modify: `src/ui/gallery/sections.ts`, `src/ui/gallery/demos.tsx`, `src/ui/index.ts`

**Interfaces:**
- Consumes: `Kicker` (Task 3).
- Produces:

```ts
type PopoverCloseReason = 'escape' | 'outside' | 'scroll' | 'focusout';
function Popover(props: {
  open: boolean;
  anchor: HTMLElement | null;           // the control that opened it; focus returns here
  label: string;                        // accessible name
  onClose: (reason: PopoverCloseReason) => void;
  scrollContainer?: HTMLElement | null; // more than 40px of scroll closes it; default window
  children: ReactNode;
}): JSX.Element;

function placePopover(input: {
  anchor: { left: number; top: number; width: number; height: number };
  size: { width: number; height: number };
  viewport: { width: number; height: number };
  gap?: number;     // default 6
  margin?: number;  // default 12
}): { left: number; top: number; placement: 'above' | 'below'; originX: number };
```

- **Element:** `role="dialog"`, `aria-label={label}`, `popover="manual"`, `position: fixed`, placed by `placePopover`.
- **Placement:**
  - The popover sits above the anchor, centered on it, and is clamped to `margin` from the viewport edges.
  - It flips below when there isn't room above.
  - `originX` is the anchor's center measured from the popover's left edge. Task 12 uses it so the popover grows from the building.
  - It is placed again on resize, and on any scroll of 40px or less.
- **Focus:**
  - On open, focus the first enabled button or link inside it, with `preventScroll: true`. If there is none, focus the popover itself (`tabindex="-1"`).
  - When it closes while focus is inside it, focus returns to `anchor`.
- **Closing:** it closes on:
  - Esc
  - a pointerdown outside both the popover and the anchor
  - a scroll of more than 40px from the position at open
  - focus moving to an element outside both the popover and the anchor. A `focusout` whose `relatedTarget` is null (the window lost focus, for example an app switch) doesn't close it.
- **Look** (`07-path.html` `.pop`):
  - width 250px. Under 900px, the width is `min(270px, calc(100vw - 40px))`.
  - `--card` fill, a 1.5px solid `--line` border, `--radius-pop`, 14px 16px padding, and `--shadow-pop`
  - a `Kicker` (accent tone), the title at `--text-h3`, and body text `--text-sm` in `--muted`
- **Gallery section `popover`:**
  - A scrollable column holds three anchors that look like buildings, one of them near the right edge.
  - Each popover holds a Resume button.
  - `data-close-reason` shows the last close reason.

- [x] **Step 1: Write the failing unit tests** in `place.test.ts`. The anchor is 46x58, the size is 250x120, and the viewport is 1280x800.
  - With the anchor at left 500, top 400: `placement` is `'above'`, `top` is 274, `left` is 398, and `originX` is 125.
  - With the anchor at left 1250: `left` is 1018, which is 12px from the right edge.
  - With the anchor at left 0: `left` is 12.
  - With the anchor at top 60: `placement` is `'below'` and `top` is 124.
- [x] **Step 2: Write the failing e2e tests** in `popover.spec.ts`:
  - **Open:** Enter on an anchor opens the popover, focus lands on Resume, and the column's `scrollTop` doesn't change.
  - **Top layer:** `matches(':popover-open')` is true.
  - **Esc:** it closes with `escape`, and focus goes back to the anchor.
  - **Outside tap:** it closes with `outside`.
  - **Scroll:** scrolling the column 30px leaves it open. Scrolling 50px in total closes it with `scroll`.
  - **Tab away:** Tab past Resume closes it with `focusout`.
  - **Window blur:** dispatching a `focusout` with `relatedTarget: null` on the focused Resume button leaves it open.
  - **Right edge:** for the anchor near the right edge, the popover's right edge is at most `innerWidth - 12`.
- [x] **Step 3:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/ui/popover && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- popover`. Expected: FAIL.
- [x] **Step 4: Implement `placePopover` and `Popover`**, plus the gallery section.
- [x] **Step 5:** run the same command, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery`. Expected: PASS.
- [x] **Step 6:** baselines: the section is new, so there is nothing to remove. Commit: `feat(ui): popover`.

### Task 6: Tabs

**Files:**
- Create: `src/ui/tabs/tabs.tsx`, `src/ui/tabs/tabs.module.css`, `src/ui/tabs/keys.ts`, `src/ui/tabs/keys.test.ts`, `src/ui/gallery/tabs-section.tsx`, `tests/gallery/tabs.spec.ts`
- Modify: `src/ui/gallery/sections.ts`, `src/ui/gallery/demos.tsx`, `src/ui/index.ts`

**Interfaces:**
- Produces:

```ts
function Tabs<T extends string>(props: {
  label: string;                                   // tablist name, e.g. "Example language"
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;                    // not called when the current tab is chosen again
  children: ReactNode;                             // the panel for `value`
}): JSX.Element;

function nextTabIndex(key: string, index: number, count: number): number | null;
// ArrowRight and ArrowLeft wrap, Home is 0, End is count - 1, any other key is null
```

- **How the lesson uses it:** the lesson player passes the latest `pref.example_lang` as `value`, and `onChange` appends a new event. Tabs keeps no state of its own and never touches storage.
- **Roles:**
  - The tablist carries `aria-label`.
  - Each tab has `role="tab"`, `aria-selected`, and `aria-controls` set to the panel id (from `useId`).
  - Tabs use a roving tabindex: 0 on the selected tab, -1 on the rest.
  - The panel has `role="tabpanel"`, `aria-labelledby` set to the selected tab, and `tabindex="0"`.
- **Keys:** activation is automatic. The arrow keys, Home, and End move focus and call `onChange`. The switch is instant, with no animation.
- **Look** (`06-lesson.html` `.tabs`):
  - The list has a `--border-w` bottom border in `--line-control`.
  - Each tab is mono 600 at 0.75rem, not uppercase, in `--muted`, with `min-height: var(--tap-min)` and 12px side padding.
  - The selected tab is `--ink` with a 3px `--accent` bottom border that overlaps the list border.
- **Gallery section `tabs`:**
  - The demo holds Pseudo, Python, JavaScript, and Go in React state.
  - `data-change-count` counts calls to `onChange`.
  - A "Set from store: Python" button changes `value` from outside the component.

- [x] **Step 1: Write the failing unit tests** in `keys.test.ts`:
  - `nextTabIndex('ArrowRight', 3, 4)` is 0.
  - `nextTabIndex('ArrowLeft', 0, 4)` is 3.
  - `nextTabIndex('Home', 2, 4)` is 0.
  - `nextTabIndex('End', 0, 4)` is 3.
  - `nextTabIndex('a', 1, 4)` is null.
- [x] **Step 2: Write the failing e2e tests** in `tabs.spec.ts`:
  - **Click:** clicking Go selects it, shows Go's panel, and makes the count 1. Clicking Go again leaves the count at 1.
  - **Keyboard:** ArrowRight from Go wraps to Pseudo, and focus follows. Home and End work.
  - **Controlled:** "Set from store: Python" selects Python, and the count doesn't change.
  - **No storage:** after several switches, `localStorage.length` is unchanged.
  - **No motion:** right after a switch, `document.getAnimations().length` is 0.
- [x] **Step 3:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/ui/tabs && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- tabs`. Expected: FAIL.
- [x] **Step 4: Implement `Tabs` and `nextTabIndex`**, plus the gallery section.
- [x] **Step 5:** run the same command, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery`. Expected: PASS.
- [x] **Step 6:** baselines: the section is new, so there is nothing to remove. Commit: `feat(ui): controlled tabs`.

### Task 7: Step progress and progress bar

**Files:**
- Create: `src/ui/progress/step-progress.tsx`, `src/ui/progress/progress-bar.tsx`, `src/ui/progress/progress.module.css`, `src/ui/progress/ratio.ts`, `src/ui/progress/ratio.test.ts`, `src/ui/gallery/progress-section.tsx`, `tests/gallery/progress.spec.ts`
- Modify: `src/ui/gallery/sections.ts`, `src/ui/gallery/demos.tsx`, `src/ui/index.ts`

**Interfaces:**
- Produces:

```ts
type StepState = 'done' | 'now' | 'todo';
function StepProgress(props: {
  steps: readonly { id: string; label: string; state: StepState }[];
  label: string;                      // e.g. "Lesson progress"
  onJump?: (index: number) => void;   // when set, each segment is a button
  size?: 'header' | 'card';           // header: 8px bars, 4px gap; card: 6px bars, 3px gap
}): JSX.Element;
function ProgressBar(props: { value: number; max: number; label: string }): JSX.Element;
function clampRatio(value: number, max: number): number;   // 0 to 1, and 0 when max is 0
```

- **StepProgress:**
  - It renders an `<ol aria-label={label}>` with one segment per step, in grid columns `repeat(n, 1fr)`.
  - Each segment has visually hidden text such as "Step 3 of 9, Explain, done". Nothing visible says the step count.
  - With `onJump`, each segment is a `<button>` with that text as its name, a hit area 24px tall, and the bar centered in it. This is the one exemption from the 44px rule (Global constraints). The `now` segment has `aria-current="step"`.
  - Fills: `done` uses `--progress-fill`, `now` uses `--accent`, and `todo` uses `--soft` with a 1px border. The border is `--line-faint`, or `--line-control` when the segments are buttons. Corner radius is 2px.
- **ProgressBar:**
  - `role="progressbar"` with `aria-valuemin="0"`, `aria-valuemax`, `aria-valuenow`, and `aria-label`.
  - 10px tall, with a `--border-w` `--line` border, 5px radius, and `overflow: hidden`.
  - The fill is `--progress-fill`, at a width of `clampRatio(value, max)`.
- **Gallery section `progress`:**
  - a 9-step header bar with `onJump`, where `data-last-jump` shows the last index
  - a card-size bar without `onJump`
  - a ProgressBar at 8 of 14

- [x] **Step 1: Write the failing unit tests** in `ratio.test.ts`:
  - `clampRatio(4, 7)` is `4 / 7`.
  - `clampRatio(9, 7)` is 1.
  - `clampRatio(-1, 7)` is 0.
  - `clampRatio(0, 0)` is 0.
- [x] **Step 2: Write the failing e2e tests** in `progress.spec.ts`:
  - **Segments:** the header bar has 9 segments.
  - **Jump:** clicking the third segment sets `data-last-jump` to 2.
  - **Hit area:** each segment button is at least 24px tall.
  - **Current step:** `aria-current="step"` is on the `now` segment.
  - **ProgressBar:** `aria-valuenow` is 8, `aria-valuemax` is 14, and the fill's width is `8 / 14` of the track's `clientWidth` (the inside of its border), within 1px. Measured against the outer width, the border alone puts it 1.1 to 1.7px off.
- [x] **Step 3:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/ui/progress && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- progress`. Expected: FAIL.
- [x] **Step 4: Implement `StepProgress`, `ProgressBar`, and `clampRatio`**, plus the gallery section.
- [x] **Step 5:** run the same command, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery`. Expected: PASS.
- [x] **Step 6:** baselines: the section is new, so there is nothing to remove. Commit: `feat(ui): step progress and progress bar`.

### Task 8: Hint control

**Files:**
- Create: `src/ui/hint/hint-control.tsx`, `src/ui/hint/hint.module.css`, `src/ui/hint/copy.ts`, `src/ui/hint/copy.test.ts`, `src/ui/gallery/hint-section.tsx`, `tests/gallery/hint.spec.ts`
- Modify: `src/ui/gallery/sections.ts`, `src/ui/gallery/demos.tsx`, `src/ui/index.ts`

**Interfaces:**
- Consumes: `Button` (Task 3), the secondary variant at size `md`, and `Kicker` (Task 3).
- Produces:

```ts
type HintLevel = 0 | 1 | 2 | 3;   // 0 nothing shown, 1 first nudge, 2 both nudges, 3 answer shown
function HintControl(props: {
  hints: readonly [string, string];
  level: HintLevel;
  onRequest: (next: 1 | 2 | 3) => void;  // caller logs it; at 3 the caller shows the answer
  answerNote: string;                    // body of the "Answer shown" card at level 3
  hidden?: boolean;                      // hide the button, e.g. once solved
}): JSX.Element;
function hintButtonLabel(level: HintLevel): string | null;
```

- **Copy** (from `06-lesson.html`): the button reads "Need a hint?", then "Another hint", then "Show the answer". At level 3 there is no button. The cards are titled "Hint 1", "Hint 2", and "Answer shown".
- **Cards:**
  - Each card has a dashed `--border-w` `--line-control` border and 12px 14px padding.
  - The title is a `Kicker` (accent tone), and the text is `--text-body`.
  - The card list has `aria-live="polite"`.
  - The button sits 14px below the cards.
- **Focus:** when the button disappears at level 3, focus moves to the "Answer shown" card (`tabindex="-1"`).
- **Gallery section `hints`:** the demo holds `level` in state, `data-requests` logs every value passed to `onRequest`, and a "Hide" toggle sets `hidden`.

- [x] **Step 1: Write the failing unit tests** in `copy.test.ts`:
  - `hintButtonLabel(0)` is "Need a hint?".
  - `hintButtonLabel(1)` is "Another hint".
  - `hintButtonLabel(2)` is "Show the answer".
  - `hintButtonLabel(3)` is null.
- [x] **Step 2: Write the failing e2e tests** in `hint.spec.ts`:
  - **Three presses:** they show "Hint 1", then "Hint 2", then "Answer shown", and `data-requests` is `1,2,3`.
  - **After the answer:** the button is gone, and focus is on the "Answer shown" card.
  - **Hidden:** after one press, the Hide toggle sets `hidden`: there is no button, and the "Hint 1" card stays.
- [x] **Step 3:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/ui/hint && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- hint`. Expected: FAIL.
- [x] **Step 4: Implement `HintControl` and `hintButtonLabel`**, plus the gallery section.
- [x] **Step 5:** run the same command, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery`. Expected: PASS.
- [x] **Step 6:** baselines: the section is new, so there is nothing to remove. Commit: `feat(ui): three-level hint control`.

### Task 9: Cards, Resume bar, phone tab bar

**Files:**
- Create: `src/ui/card/card.tsx`, `src/ui/card/resume-bar.tsx`, `src/ui/card/tab-bar.tsx`, `src/ui/card/card.module.css`, `src/ui/gallery/cards-section.tsx`, `tests/gallery/cards.spec.ts`
- Modify: `src/ui/gallery/sections.ts`, `src/ui/gallery/demos.tsx`, `src/ui/index.ts`

**Interfaces:**
- Consumes: `Kicker` (Task 3).
- Produces:

```ts
function Card(props: { tone?: 'default' | 'hot' | 'analogy'; as?: 'div' | 'section' | 'article' | 'aside' }
  & HTMLAttributes<HTMLElement>): JSX.Element;
function ResumeBar(props: { href: string; kicker: string; title: string; actionLabel?: string; ariaLabel: string }): JSX.Element;
function TabBar(props: {
  items: readonly { href: string; label: string; count?: number; current?: boolean }[];
  trailing?: ReactNode;   // one more cell after the links, e.g. the More disclosure (it has no route)
}): JSX.Element;
```

- **Card:**
  - `--card` fill, a `--border-w` solid `--line` border, `--radius-card`, 16px 18px padding, and `--shadow-card`.
  - `hot`: an `--accent` border (1.5px in dark) and `--shadow-hot`.
  - `analogy`: a 5px `--accent` left border.
  - Card kickers use `Kicker` from Task 3 (`muted`, or `accent` in a hot card).
- **ResumeBar** (`07-path.html` `.resume`):
  - The whole bar is one link, named by `ariaLabel`.
  - 12px gap, 10px 12px 10px 14px padding, `--card` fill, a 1.5px `--accent` border, `--radius-pop`, and `--shadow-resume`.
  - The `kicker` text renders in a `Kicker`. The title is `--font-display` 800 at 0.9375rem, on one line with an ellipsis.
  - `actionLabel` (default "Go") is styled like a primary `md` button.
- **TabBar** (`07-path.html` `.tabs`):
  - It renders only a `<ul>`. The `<nav aria-label="Tabs">` comes from AppFrame.
  - One `<li>` per item, plus one more for `trailing` when it is set. The list is a grid with `repeat(n, 1fr)` over all the cells, padding `10px 6px max(12px, env(safe-area-inset-bottom))`, a `--border-w` `--line` top border, and the `--bar-bg` fill.
  - Labels are mono, 0.6875rem, uppercase. Each link, and a `summary` inside `trailing`, is at least `--tap-min` tall and fills its cell.
  - **Current item:** the caller computes `current`. TabBar doesn't read the URL. In the app, that means a small client wrapper with `usePathname()` and the same rule as `src/shell/nav-link.tsx`. The current item has `aria-current="page"` and uses `--accent-text` at 600.
  - The count badge is at least 16px wide, with 0 4px padding, 8px radius, `--accent` fill, `--accent-ink` text, at 0.65625rem.
  - **Height:** `10px + var(--tap-min) + max(12px, env(safe-area-inset-bottom)) + var(--border-w)`, so 67.5px in light and 67px in dark without an inset. The frame must reserve that much at the end of the page.
  - **Adopting it in the frame (path-home's job, not this task):** `AppFrame` keeps the `<nav aria-label="Tabs">`, passes the More disclosure as `trailing`, and removes its own `.tabs > ul` rule and the `padding-block-end` on `.tabs`. Otherwise `.tabs > ul` (more specific) overrides TabBar's grid and padding, and the bottom inset counts twice. `.content`'s `padding-block-end` grows from `4rem + inset` to the TabBar height above.
- **Gallery section `cards`:**
  - each card tone
  - a ResumeBar with a long title, in a 320px-wide container
  - a TabBar with Path (current), Courses, Review (count 7), and Mock, plus a `trailing` `<details><summary>More</summary>...</details>` with two links. It sits inside its own `<nav aria-label="Tabs demo">`, so it never collides with the frame's Tabs nav.

- [x] **Step 1: Write the failing e2e tests** in `cards.spec.ts`. Every locator is scoped to `[data-section="cards"]`, because the frame's own Main and Tabs navs also have Path and Review links.
  - **Resume bar at 320px wide:** the accessible name equals `ariaLabel`, and the title is cut with an ellipsis (`scrollWidth > clientWidth` on the title). The bar itself doesn't overflow.
  - **Tab bar:** the current item has `aria-current="page"` and no other item has it, the Review link's name includes "7", the list has 5 cells, every link and the More `summary` are at least 44px tall, and the list's height is 67.5px in the light projects and 67px in the dark ones, within 0.5px.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- cards`. Expected: FAIL.
- [x] **Step 3: Implement `Card`, `ResumeBar`, and `TabBar`**, plus the gallery section.
- [x] **Step 4:** run the same command, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery`. Expected: PASS.
- [x] **Step 5:** baselines: the section is new, so there is nothing to remove. Commit: `feat(ui): cards, resume bar, phone tab bar`.

### Task 10: Figure primitives

**Files:**
- Create: `src/ui/figure/figure.tsx`, `label.tsx`, `box.tsx`, `arrow.tsx`, `line.tsx`, `buckets.tsx`, `gauge.tsx`, `tree.tsx`, `tones.ts`, and `figure.test.tsx` (all in `src/ui/figure/`), plus `src/ui/gallery/figures-section.tsx` and `tests/gallery/figures.spec.ts`
- Modify: `src/ui/tokens/index.ts` (add `FIG_TEXT`), `src/ui/gallery/sections.ts`, `src/ui/gallery/demos.tsx`, `src/ui/index.ts` (the primitives and `FIG_TEXT`; content-format's figure check reads `FIG_TEXT.sm`)

**Interfaces:**
- Consumed by: `content/content-format` lesson figures (`figures.tsx` in each lesson).
- Produces:

```ts
type FigTone = 'ink' | 'muted' | 'accent' | 'ok' | 'bad';
type FigTextSize = 'sm' | 'md' | 'lg';
const FIG_TEXT = { sm: 12.5, md: 13.5, lg: 15 } as const;   // SVG units

function Figure(props: { width?: number; height: number; alt: string; caption: string;
  number?: number; mini?: boolean; children: ReactNode }): JSX.Element;            // width default 360
function Label(props: { x: number; y: number; children: string | number; size?: FigTextSize;
  weight?: 400 | 600; tone?: FigTone; anchor?: 'start' | 'middle' | 'end';
  font?: 'mono' | 'sans'; halo?: boolean }): JSX.Element;                          // sm, 400, ink, middle, mono
function Box(props: { x: number; y: number; w: number; h: number; rx?: number; tone?: FigTone;
  fill?: 'card' | 'soft' | 'none'; strokeWidth?: number; dashed?: boolean }): JSX.Element;  // rx 3, ink, card, 1.5
function Arrow(props: { from: [number, number]; to: [number, number]; via?: [number, number];
  tone?: 'ink' | 'accent'; strokeWidth?: number }): JSX.Element;                   // 1.4
function Line(props: { from: [number, number]; to: [number, number]; tone?: FigTone;
  strokeWidth?: number; dash?: string }): JSX.Element;                             // 1.4
function Buckets(props: { x: number; y: number; count: number; size: number; gap?: number;
  hot?: readonly number[]; items?: Readonly<Record<number, readonly string[]>> }): JSX.Element;  // gap 6
function Gauge(props: { x: number; y: number; width: number; value: number | null; threshold: number;
  thresholdLabel: string; valueLabel?: string }): JSX.Element;
function Tree(props: { nodes: readonly { x: number; y: number; label: string; hot?: boolean }[];
  edges: readonly (readonly [number, number])[]; r?: number }): JSX.Element;         // r 16
```

These are ports of the `06-lesson.html` helpers (`fig`, `tx`, `rc`, `ar`, `buckets`, `gauge`, and the tree in `figTree`).

- **Figure** is `fig`:
  - a `<figure>` with `max-width: round(width * 1.25)px`
  - an `<svg viewBox="0 0 {width} {height}" role="img" aria-label={alt}>` at `width: 100%; height: auto`. The mockup's `max-height: 300px` is dropped, because it shrinks text.
  - arrow markers for ink and accent in `<defs>`, with ids from `useId` stripped to `[A-Za-z0-9_-]`
  - a `<figcaption>` that reads `Fig. {number} · {caption}` when `number` is set, in `--text-caption` and `--muted`. `mini` turns off the uppercase.
- **Colors:** fills and strokes are set as `style="fill: var(--...)"`, so a theme change needs no re-render.
- **Tones:**
  - A Label in the `accent` tone fills with `--accent-text`. Strokes in the `accent` tone use `--accent`.
  - `halo` adds `stroke: var(--fig-halo); stroke-width: 3; paint-order: stroke`.
- **Buckets:** same geometry as `buckets()`.
  - Each bucket's index sits above it (`sm`, muted).
  - The first key is centered in the bucket (`sm`, 600).
  - Extra keys chain downward: a 12-unit connector, then a box 20 units tall, every 32 units.
  - Hot buckets get the `soft` fill and an accent stroke at 2.2.
- **Gauge:** same as `gauge()`, but the threshold text comes from `thresholdLabel` instead of being hard-coded. The fill is accent when `value > threshold`, otherwise ink.
- **Tree:** circles of radius `r` with the card fill. A hot node gets an accent stroke at 2.2. Edges are ink at 1.4.
- **Porting old sizes:** mockup text at 11 units becomes `sm`, 11.5 and 12 become `md`, and 12.5 and up become `lg`. A figure may need its spacing adjusted.
- **Gallery section `figures`:** ports of `figGauge`, `figChain`, `figResize`, and `figTree` from `06-lesson.html`.

- [x] **Step 1: Write the failing unit tests** in `figure.test.tsx`, using `renderToStaticMarkup`:
  - **Figure:** `<Figure height={66} alt="Load factor gauge" caption="Load factor, with the resize line" number={3}>` renders:
    - `viewBox="0 0 360 66"`, `role="img"`, and `aria-label="Load factor gauge"`
    - a figcaption that reads `Fig. 3 · Load factor, with the resize line`
    - `max-width: 450px`
  - **Markers:** two Figures rendered in one tree (one `renderToStaticMarkup` call over a fragment holding both) have different marker ids. Two separate calls would reuse the same `useId` value and prove nothing.
  - **Label:** `size="sm"` renders `font-size="12.5"`, and `tone="accent"` fills with `var(--accent-text)`.
  - **Buckets:** `count={5} hot={[2]} items={{ 2: ['cat', 'dog', 'elk'] }}` renders 7 rects and 2 connector lines, and bucket 2 has an accent stroke at width 2.2.
  - **Gauge:**
    - `value={0.8} threshold={0.75}` with width 344 at x 8 draws a fill rect 275.2 wide in the accent color, and the threshold line at x 266.
    - `value={null}` draws no fill rect.
  - **Tree:** 7 nodes and 6 edges render 7 circles and 6 lines.
  - **Types:** leaving out `alt` or `caption` is a type error (checked with `// @ts-expect-error`). Vitest doesn't typecheck, so this check runs in `npm run typecheck` (Steps 3 and 5); an unused `@ts-expect-error` fails it.
- [x] **Step 2: Write the failing e2e tests** in `figures.spec.ts`, in the phone projects at 360x740, scoped to `[data-section="figures"]`:
  - Every 360-unit figure's svg is at most 324px wide, so the check below measures a real padded phone column and not the full viewport.
  - Every `<text>` in the section renders at 11px or larger. The rendered size is `font-size * (svg width / viewBox width)`.
  - Every figure has a non-empty `aria-label` and a figcaption.
- [x] **Step 3:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/ui/figure && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- figures`. Expected: FAIL.
- [x] **Step 4: Implement the primitives**, plus the gallery section.
- [x] **Step 5:** run the same command, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery`. Expected: PASS.
- [x] **Step 6: Commit** `feat(ui): figure primitives`. Commit the tracker with it, since this ends the first phase.
- [x] **Step 7: Harvest the baselines** before the hand-off (Global constraints): push with the user's go-ahead, let CI write the baselines for every section so far, commit them from the `gallery-baselines` artifact, and push again. The hand-off waits for a green CI run.

### Task 11: Motion prototypes (needs the user's approval)

**Files:**
- Create: `docs/design/explorations/12-motion.html` (11 is the choice-states mockup from Task 3). It loads `voxel-engine.js`.

**Record:** `12-motion.html` is approved by the lead as proxy (2026-12-16). Rulings: `restore` stays its own preset (opacity only, slow, out; not folded into `fade-in`); `land` stays at base duration; under reduced motion the finish floors fade in together. Approved values: quick 120ms, base 240ms, slow 520ms; `out` `cubic-bezier(.2, .8, .2, 1)`, `in` `cubic-bezier(.4, 0, 1, 1)`, `spring` the `linear()` curve at 8% overshoot; scene values rise 16, land height 24, squash 8%, floor stagger 150ms.

- [x] **Step 1: Build three prototypes.** Use the `animate` skill for the sheet, `choreograph` for the two sequences, and `apple-design` for the spring. Show each prototype in a phone frame and a desktop frame, with switches for light and dark, reduced motion, and 5x slow, plus a Replay button.
  1. **Feedback sheet:**
     - On the phone frame it slides up from the bottom. On desktop it pops in, centered. The backdrop fades.
     - Esc or a backdrop tap during the opening reverses it from where it is.
     - Its button closes it.
  2. **Finish screen:** the new building rises floor by floor, then Swek lands on it with a small squash, then the heading and text appear, in that order.
  3. **Review adding a floor:** a faded building returns to full color, then a new floor drops on and settles.

  A panel at the top lists the token values in use, and the user can edit them live.
  - Starting durations: quick 120ms, base 240ms, slow 520ms.
  - Starting easings:
    - `out` is `cubic-bezier(.2, .8, .2, 1)`, the mockup's sheet curve.
    - `in` is `cubic-bezier(.4, 0, 1, 1)`.
    - `spring` is a CSS `linear()` curve with about 8% overshoot.
  - Under reduced motion, every movement becomes a quick opacity fade.
- [x] **Step 2: Check performance in Chrome DevTools** at a phone size: no frame over 50ms, and only `transform` and `opacity` animate.
- [x] **Step 3 (user): Get the motion approval.** The user reviews all three prototypes at phone and desktop sizes, in light and dark, with and without reduced motion, and approves them.
- [x] **Step 4: Record the result.** Copy the approved values, and which duration and easing each preset uses, into the Task 12 table.
- [x] **Step 5:** commit: `docs(design): motion prototypes`.

### Task 12: Motion tokens and shared animations (after Task 11 is approved)

**Files:**
- Create:
  - the tokens: `src/ui/tokens/motion.css`, `src/ui/motion/tokens.ts`
  - the animations: `src/ui/motion/presets.ts`, `src/ui/motion/play-motion.ts`, `src/ui/motion/use-reduced-motion.ts`
  - the gallery section: `src/ui/gallery/motion-section.tsx`
  - tests: `src/ui/motion/motion.test.ts`, `tests/gallery/motion.spec.ts`
- Modify: `src/ui/sheet/sheet.tsx`, `src/ui/sheet/sheet.module.css`, `src/ui/popover/popover.tsx`, `src/ui/gallery/sections.ts`, `src/ui/gallery/demos.tsx`, `src/ui/index.ts`

**Interfaces:**
- Consumes: `Sheet` (Task 4), and `Popover` with the `originX` and `placement` that `placePopover` returns (Task 5).
- Produces:

```ts
const motion: {
  duration: { quick: number; base: number; slow: number };   // ms
  easing: { out: string; in: string; spring: string };
};
// CSS: --dur-quick, --dur-base, --dur-slow, --ease-out, --ease-in, --ease-spring
type MotionName = 'sheet-enter' | 'sheet-exit' | 'dialog-enter' | 'dialog-exit'
  | 'pop-enter' | 'pop-exit' | 'rise' | 'land' | 'fade-in' | 'fade-out' | 'restore';
const motionPresets: Record<MotionName, { keyframes: Keyframe[]; reduced: Keyframe[];
  duration: keyof typeof motion.duration; easing: keyof typeof motion.easing }>;
function playMotion(el: Element, name: MotionName, opts?: { reduced?: boolean; origin?: string }): Animation;
function useReducedMotion(): boolean;   // follows matchMedia('(prefers-reduced-motion: reduce)')
```

The preset table below is the approved mapping from Task 11 (`12-motion.html`). `spring` is `linear(0, 0.035, 0.124, 0.245, 0.381, 0.517, 0.645, 0.758, 0.854, 0.931, 0.99, 1.031, 1.059, 1.074, 1.08, 1.078, 1.072, 1.063, 1.053, 1.042, 1.031, 1.022, 1.014, 1.007, 1.002, 0.998, 1)`. `rise` moves `translateY(16px)`; `land` falls 24px on the `in` curve (keyframes at offsets 0, .12 opacity in, .55 squash `scale(1.04, .92)`, 1 settled; the `spring` easing applies to the settle segment). Under reduced motion, every preset becomes an opacity-only fade of the same direction at `quick`.

| Preset | Movement | Duration | Easing |
| --- | --- | --- | --- |
| `sheet-enter` | `translateY(100%)` to none | base | out |
| `sheet-exit` | none to `translateY(100%)` | quick | in |
| `dialog-enter` | `translateY(12px) scale(.98)` at opacity 0, to none | base | out |
| `dialog-exit` | the reverse of `dialog-enter` | quick | in |
| `pop-enter` | `scale(.92)` at opacity 0, to none, from `origin` | base | out |
| `pop-exit` | the reverse of `pop-enter` | quick | in |
| `rise` | `translateY(16px)` at opacity 0, to none | slow | spring |
| `land` | `translateY(-24px)` to none, with a small `scaleY` squash at the end | base | spring |
| `fade-in`, `fade-out` | opacity only | quick | out, in |
| `restore` | opacity only (a color cross-fade between two copies of a building) | slow | out |

- **Sheet:**
  - On open, it calls `showModal()`, then plays `sheet-enter` under 640px or `dialog-enter` at 640px and wider.
  - On close, if the enter animation is still running, it calls `reverse()` on it. Otherwise it plays the exit preset. `close()` runs when the animation finishes.
  - If `open` turns true again during the exit, it reverses the exit.
  - The panel never has more than one running Animation.
  - The backdrop fades with a CSS transition on `--dur-base` and `--ease-out`.
- **Popover:** it uses the same logic with the `pop-` presets and `origin` set to `${originX}px ${placement === 'above' ? '100%' : '0%'}`.
- **Engine and lessons:** `rise` and `land` are exported for the voxel engine, the finish screen, and review.
- **Gallery section `motion`:** one demo for each token (`data-token`) and each preset, each with a Replay button.

- [x] **Step 1: Write the failing unit tests** in `motion.test.ts`:
  - **CSS matches TS:** the `--dur-*` values (in ms) and `--ease-*` strings in `motion.css` equal `motion`.
  - **Properties:** every preset's `keyframes` animate only `transform` and `opacity`, and every `reduced` list animates only `opacity`.
  - **playMotion:** against a fake element that records `animate(keyframes, options)`:
    - `options.duration` equals `motion.duration[preset.duration]` and `options.easing` equals the easing token.
    - With `reduced: true`, the keyframes are the `reduced` ones.
  - **No literal timings:** no file in `src/ui` outside `src/ui/tokens/motion.css` sets `transition` or `animation` with a literal time such as `200ms` or `.2s`.
- [x] **Step 2: Write the failing e2e tests** in `motion.spec.ts`:
  - **Tokens in use:** Replay on each token demo starts an Animation whose `effect.getTiming().duration` and `easing` equal the token.
  - **Reduced motion:** with `reducedMotion: 'reduce'`, open the feedback dialog, open a popover, and replay `rise` and `land`. Every Animation from `document.getAnimations()` has keyframes with `opacity` only.
  - **Interruption:**
    - Open the dialog demo and press Esc after 60ms.
    - The panel has exactly one Animation, with a `playbackRate` below 0.
    - The dialog is closed within base + 100ms.
    - `data-advanced` is 0.
  - **Still controls:** a tab switch, a choice tap, and a hint press start no Animation.
- [x] **Step 3:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/ui/motion && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- motion`. Expected: FAIL.
- [x] **Step 4: Implement the tokens, the presets, `playMotion`, and `useReducedMotion`.** Wire them into Sheet and Popover, and add the gallery section.
- [x] **Step 5:** run the same command, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery`. Expected: PASS. Baselines: `motion` is new. If wiring motion into Sheet and Popover changes how the `feedback-dialog` or `popover` sections look at rest, `git rm` their PNGs (Global constraints).
- [x] **Step 6: Commit** `feat(ui): motion tokens and shared animations`. Commit the tracker with it.
- [ ] **Step 7: Harvest the baselines** for `motion` (and any removed ones) before the hand-off, as in Task 10 Step 7.

### Task 13: Gallery sweep

**Files:**
- Create: `tests/gallery/text-scale.spec.ts`.
- Modify: whatever the checks below turn up.

- [x] **Step 1: Write the test** `text-scale.spec.ts`. It runs in the phone projects, with the style `html { font-size: 32px }` added. In every `[data-section]` (the frame's own navs are not part of the check):
  - `documentElement.scrollWidth <= innerWidth`.
  - Every button and link has `scrollWidth <= clientWidth + 1`, so no label is clipped.

  Run it and fix what fails.
- [x] **Step 2: Run the `impeccable` detector** on the gallery build, at phone and desktop sizes, in both themes. Fix every finding, or record here why it stays.
- [x] **Step 3: Run `find-animation-opportunities`** on `src/ui`. Apply what it accepts, using only the motion tokens.
  - **Result (Step 1):** all sections pass at `font-size: 32px` in the 4 phone projects (44 tests). One catch while writing it: under mobile emulation the layout viewport grows with wide content, so `innerWidth` is not a usable limit. The page check compares `scrollWidth` with `page.viewportSize().width` instead. Checked that it fails at 120px (523px over).
  - **Result (Step 2):** the detector scans a URL in light mode only (no theme switch), at 390x844 and 1280x800; both sizes gave the same findings, and the dark theme uses the same markup. Findings, none changed:
    - `side-tab` (5px left border on a rounded box): the approved Analogy card (`card.module.css`). It is the spec'd look from the approved mockups, so it stays.
    - `heading-rhythm` on three gallery h2s ("Buttons, kicker, and choices", "Sheet and feedback dialog", "Figure primitives"): this is the dev-only gallery's own layout, not an app screen. A section top margin did not clear it, so it stays rather than shift the harness.
    - Advisory `em-dash-overuse` (25): false positive. The source has no em dashes; the detector counts the `--token` names shown in the tokens section. Advisory `straggler` ("tree"): a gallery caption, left.
  - **Result (Step 3):** no change. The approved motion (Task 11, `12-motion.html`) already covers sheet, dialog, popover, and the rise and land moments. Choices, tabs, and hint presses are deliberately still (see "Still controls"). The one candidate left was a press scale on `Button`, tens of presses a day with feedback as its purpose, but it is a visible change to an approved component with no approved mockup, so it is not applied. Offer it for the next motion mockup round.
- [ ] **Step 4:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run verify`, which now ends with `test:gallery`. Expected: every step passes locally (screenshots skipped). Then, after Step 6, push: CI's `verify` passes, with the screenshot baselines matching in all 6 projects. Sections whose look changed in this task have their PNGs removed and harvested again (Global constraints).
- [ ] **Step 5 (at the MVP): Check on real devices.** Open the gallery on an iPhone and an Android phone, in both themes and with reduced motion on. Record the result here.
- [x] **Step 6: Commit** `polish(ui): gallery sweep, text scaling, detector findings`. Commit the tracker with it.

## Open questions for the user

These came out of the PR 16 review. None is changed yet.

**(a) Orange `--accent` as a non-text indicator is under 3:1 in light mode.** WCAG 1.4.11 asks 3:1 for UI indicators. `--accent` (#ff6a1a light, #f2b23e dark) is used as one in these places:
- `src/ui/tabs/tabs.module.css`: the selected tab underline.
- `src/ui/card/card.module.css`: the Hot card border, the Analogy 5px left border, and the resume bar border.
- `src/ui/progress/progress.module.css`: the current step segment (`.now`).
- `src/ui/figure/tones.ts`, `tree.tsx`, `gauge.tsx`: accent strokes and fills in figures (hot node outline, gauge fill above the threshold, accent arrowheads).
- `src/ui/card/card.module.css` (count badge, resume action) and `src/ui/button/button.module.css` (primary): a fill behind `--accent-ink` text, where the text contrast counts, not the fill. Hard shadows (`--shadow-hot`, `--shadow-resume`) are decoration.

Measured with `contrastRatio` from `src/ui/tokens/contrast.ts`:

| Theme | Surface | `--accent` | `--focus` |
| --- | --- | --- | --- |
| light | paper (`--bg`) | 2.54 | 5.29 |
| light | card | 2.82 | 5.87 |
| dark | paper (`--bg`) | 9.89 | 9.89 |
| dark | card | 8.64 | 8.64 |

Dark mode passes. Light mode fails on both surfaces. This is the approved look, so it needs the user's answer and an approved mockup before any change. One passing option: use `--focus` (#a94409) for the indicator in light mode and keep amber in dark. In light mode the tab underline, Hot border, and current step segment would turn from orange to rust. Another is to keep the orange and add a second cue (a heavier or darker edge) next to it.

**(b) Log: only the `latin` font subset is loaded.** Non-Latin text (for example Arabic) falls back to system fonts. With such fallbacks the Choice glyph and `.resumeAction` can overflow by 18 to 90px at 360px. Not an MVP concern.

**(c) Note for the Lessons feature:** a Popover inside a Sheet puts two Esc listeners on `document`. Decide there which one handles Esc first.

**(d) Tidy later:** a few px and rem values in `card.module.css`, `tabs.module.css`, and the Sheet padding are not tokens.

## Tracker

- [x] Pre-step: safe-area insets on the app frame (app-shell follow-up)
- [x] Task 1: Tokens, themes, fonts, base styles (contrast mockup approved first)
- [x] Task 2: Dev-only gallery and test harness
- [x] Task 3: Buttons, kicker, and choices (choice-states mockup approved first)
- [x] Task 4: Sheet and feedback dialog
- [x] Task 5: Popover
- [x] Task 6: Tabs
- [x] Task 7: Step progress and progress bar
- [x] Task 8: Hint control
- [x] Task 9: Cards, Resume bar, phone tab bar
- [x] Task 10: Figure primitives (ends with the first baseline harvest)
- [x] Task 11: Motion prototypes (user approval; approved by the lead as proxy, 2026-12-16)
- [x] Task 12: Motion tokens and shared animations (Step 7, the baseline harvest, waits for the push)
- [x] Task 13: Gallery sweep (Step 4's push and Step 5, real devices, wait for the push and the MVP)
