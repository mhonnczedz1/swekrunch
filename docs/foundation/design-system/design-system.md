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

### Decisions made while planning

- **CSS approach (my call):** each component gets a CSS Module, and global token files (`src/ui/tokens/*.css`) hold the CSS custom properties. There is no CSS framework. Next.js supports CSS Modules without an extra package, the styles are static files that work offline and with server components, and the tokens are the only shared vocabulary the components need.
- **AA fixes to approved colors (my call, shown in `10-contrast.html` for approval):**
  - Light `--accent-text` changes from `#c24e10` to `#a94409`, because the old value is 4.23:1 on paper.
  - Light text on orange (`--accent-ink`) changes from `#fff` to `#0e1866`, because white is 2.87:1.
  - Light `--ok` changes from `#2f7d4a` to `#2a7043`, because the old value is 4.39:1 on its background.
  - Light focus rings use `--focus` (`#a94409`), because the orange is 2.54:1 on paper.
  - Dark gets a new `--line-control` (`#927660`) for control outlines, because `#5a4434` is 1.78:1 on cards.
  - Figure text in the accent tone uses `--accent-text`, never the orange.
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

**Goal:** the tokens, themes, fonts, shared components, figure primitives, and motion tokens that every other feature builds on, shown in a dev-only gallery with screenshot baselines.

**Architecture:**
- Every color and size is a CSS custom property keyed on `html[data-theme]`.
- Each component is a small React client component with a CSS Module that reads only those properties. Components are controlled and keep no stored state.
- Pure logic (placement, keyboard handling, contrast, keyboard inset) is unit tested in Vitest.
- Behavior is tested in Playwright against a separate gallery build. Production builds never include the gallery.

**Tech stack:** Next.js 16.5.1 (`next/font/google` for Bricolage Grotesque, IBM Plex Sans, and IBM Plex Mono, self-hosted at build time), React 19.3.1, TypeScript 7.0.2, CSS Modules, Vitest 5.1.2 with happy-dom, and @playwright/test 1.66.0. No new npm dependencies.

**Spec:** this document, plus:
- `docs/overview.md` and `CLAUDE.md`
- `docs/foundation/app-shell/app-shell.md` (repo layout, scripts, test setup)
- the approved mockups `02-light-dark.html`, `06-lesson.html`, and `07-path.html`

**Depends on:** app-shell Task 1 (scaffold, `verify`, the 6 Playwright projects) and Task 3 (`applyTheme`, `data-theme`).

### Global constraints

- Everything in the app-shell Global constraints applies: public registries only, Node 26, exact pinned versions, and no third-party scripts or network calls.
- Every color is a custom property in `src/ui/tokens/theme.css`, defined for both `html[data-theme="light"]` and `html[data-theme="dark"]`. A test fails on any color literal anywhere else in `src/` or `app/`. The engine's palettes in `src/engine/` are exempt.
- Font sizes are in `rem` (1rem = 16px). Reading text is at least 1rem. Figure text renders at 11px or larger on a 360px-wide phone.
- WCAG AA in both themes: 4.5:1 for text, and 3:1 for large text, control outlines, and focus rings.
- Breakpoints:
  - 560px: side-by-side pairs stack.
  - 640px: the sheet becomes a centered dialog.
  - 900px: the path home switches to the desktop layout.
- Motion:
  - Only `transform` and `opacity` animate.
  - Durations and easings come from the motion tokens only.
  - Until Task 12, components open and close instantly.
- Tap targets are at least 44px tall (my call).
- Components never write to `localStorage` or to the local store.
- Other features import only from `@/ui` (the barrel `src/ui/index.ts`), never from a component's own file.
- **Gallery sections:** each component task adds its section to the gallery, with the demo state and `data-*` counters its tests read. It refreshes that section's baselines with `npm run test:gallery -- --update-snapshots` and adds its exports to `src/ui/index.ts`.
- **Gallery fallback:** production builds leave out the gallery route. If `pageExtensions` can't keep it out, fall back to a page that calls `notFound()` unless `SWK_GALLERY` is `1` at build time, and note the change here.
- **Screenshot baselines are Linux only.** They are made and compared in the public image `mcr.microsoft.com/playwright:v1.66.0-noble`, and CI runs on Linux as well. Behavior tests run on any OS. Docker is installed on the development Mac, so screenshot checks run locally before CI exists.
- **Mockups:** new visuals need an approved mockup. That means `10-contrast.html` (Task 1) and `11-motion.html` (Task 11). If those numbers are taken by then, use the next free ones.
- **Tracker:** tick it as each task finishes. Commit it with the last task of each phase: Tasks 1 to 10, then Tasks 11 and 12, then Task 13.

### Review focus

1. **Focus in the feedback dialog:** Tab and Shift+Tab inside the open dialog never reach the page behind it. When it closes (Esc, a backdrop tap, or its button), focus returns to the control that opened it, or to `<main>` if that control is gone. (Task 4 test)
2. **The bottom sheet on iOS:** its button sits above the home indicator, and a sheet that holds a text field stays above the on-screen keyboard. (Task 4 test)
3. **Muted and accent text contrast:** every token pair meets 4.5:1. The likeliest failures are muted text on dark cards and on the dark gradient, and orange-family text on light paper. (Task 1 test)
4. **Text at 200%:** with the root font size doubled on a phone, nothing scrolls sideways and no button label is clipped. In the dialog, the message scrolls and the button stays on screen. (Task 4 test, plus the gallery-wide check in Task 13)
5. **Reduced motion:** every shared animation becomes an opacity fade. Dismissing a sheet halfway through its opening reverses it smoothly and doesn't advance the lesson. (Task 12 test)

### File structure

```
src/ui/index.ts                     public barrel: every export below
src/ui/fonts.ts                     next/font/google declarations
src/ui/base.css                     reset, page background, type, focus ring
src/ui/tokens/theme.css             color, border, radius, and shadow tokens per theme
src/ui/tokens/scale.css             type scale, spacing, radii (same in both themes)
src/ui/tokens/motion.css            motion tokens (Task 12)
src/ui/tokens/index.ts              token names, breakpoints, figure text sizes
src/ui/tokens/contrast.ts           WCAG contrast helpers used by the tests
src/ui/button/                      Button, ButtonLink
src/ui/choice/                      Choice
src/ui/sheet/                       Sheet, keyboardInset
src/ui/feedback-dialog/             FeedbackDialog
src/ui/popover/                     Popover, placePopover
src/ui/tabs/                        Tabs, nextTabIndex
src/ui/progress/                    StepProgress, ProgressBar, clampRatio
src/ui/hint/                        HintControl, hintButtonLabel
src/ui/card/                        Card, Kicker, ResumeBar, TabBar
src/ui/figure/                      Figure, Label, Box, Arrow, Line, Buckets, Gauge, Tree
src/ui/motion/                      motion, motionPresets, playMotion, useReducedMotion
src/ui/gallery/                     gallery sections (imported only by the gallery page)
app/gallery/page.gallery.tsx        the dev-only gallery route (the voxel engine's lab at app/dev/engine/page.gallery.tsx uses the same gating)
playwright.gallery.config.ts        Playwright against the gallery build
scripts/gallery-tests.mjs           builds the gallery and runs its tests
tests/gallery/*.spec.ts             gallery behavior and screenshot suites
tests/gallery/__screenshots__/      Linux baselines (committed, the tests need them)
docs/design/explorations/10-contrast.html, 11-motion.html
```

Each component folder holds `<name>.tsx`, `<name>.module.css`, and a `*.test.ts` for any pure logic.

### Task 1: Tokens, themes, fonts, base styles

**Files:**
- Create:
  - the token files: `src/ui/tokens/theme.css`, `src/ui/tokens/scale.css`, `src/ui/tokens/index.ts`, `src/ui/tokens/contrast.ts`
  - styles and fonts: `src/ui/fonts.ts`, `src/ui/base.css`, `src/ui/index.ts`
  - tests: `src/ui/tokens/tokens.test.ts`, `src/ui/no-raw-colors.test.ts`, `tests/e2e/design-tokens.spec.ts`
  - the mockup: `docs/design/explorations/10-contrast.html`
- Modify: `app/layout.tsx` (import `base.css`, put `fontClassNames` on `<html>`, and export `viewport` with `viewportFit: 'cover'`).

**Interfaces:**
- Consumes: `applyTheme()` from app-shell Task 3, which sets `html[data-theme]`.
- Produces:
  - the custom properties below
  - `COLOR_TOKENS: readonly string[]` (every color token name)
  - `breakpoints = { stack: 560, dialog: 640, wide: 900 } as const`
  - `contrastRatio(fg: string, bg: string): number`
  - `composite(fg: string, bg: string): string`: lays an 8-digit hex over an opaque color and returns a 6-digit hex
  - `fontClassNames: string`

Color tokens. A * marks the AA fixes from the decisions list.

| Token | Light | Dark | Used for |
| --- | --- | --- | --- |
| `--bg` | `#f4f1e8` | `#17111d` | page base color |
| `--bg-image` | grid: `--grid-major` `#1b2a8f10` every 60px, `--grid-minor` `#1b2a8f07` every 12px | `linear-gradient(180deg, #0c0912 0%, #17111d 42%, #261819 78%, #34201a 100%)` | page background |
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
| `color-scheme` | `light` | `dark` |

Shared tokens in `scale.css`:
- **Fonts:**
  - `--font-display`: Bricolage Grotesque, variable with the `opsz` axis, used at weights 500 and 800
  - `--font-body`: IBM Plex Sans 400 and 600
  - `--font-mono`: IBM Plex Mono 400 and 600
- **Type:**
  - `--text-h1`: `clamp(1.5rem, 4.6vw, 2rem)`, line height 1.12, weight 800, tracking -0.015em
  - `--text-h2`: 1.1875rem, line height 1.2, weight 800
  - `--text-h3`: 1.125rem, line height 1.2, weight 800
  - `--text-body`: 1rem, line height 1.55
  - `--text-sm`: 0.875rem, line height 1.45
  - `--text-label`: 0.6875rem, mono 600, uppercase, tracking 0.06em (0.08em for kickers)
  - `--text-button`: 0.75rem, and `--text-button-lg`: 0.875rem. Both mono 600, uppercase, tracking 0.06em.
  - `--text-code`: 0.84375rem, line height 1.6
  - `--text-caption`: 0.6875rem, line height 1.4, mono, uppercase, tracking 0.05em
  - `--text-stat`: 2.75rem, line height 1, weight 800
- **Space:**
  - `--space-1` 0.25rem, `--space-2` 0.5rem, `--space-3` 0.75rem, `--space-4` 1rem, `--space-5` 1.25rem, `--space-6` 1.5rem, `--space-8` 2rem, `--space-10` 2.5rem
  - `--page-pad`: 18px. It is in px, so figures keep their width when text grows.
  - `--tap-min`: 44px
- **Radii:** `--radius-sm` 3px, `--radius` 4px, `--radius-pop` 6px, `--radius-dialog` 10px, `--radius-sheet` 14px.

- [ ] **Step 1: Build the contrast mockup.** In `10-contrast.html`, show each changed pair from the decisions list with the mockup value next to the new value. Use a phone frame and a desktop frame, in both themes.
- [ ] **Step 2 (user): Get the contrast approval.** The user approves the new values. Record the approval here. If the user rejects a value, choose another value that passes and ask again.
- [ ] **Step 3: Write the failing tests.**
  - In `tokens.test.ts`:
    - The light and dark blocks of `theme.css` define the same names, and both blocks contain every name in `COLOR_TOKENS`.
    - `contrastRatio('#ffffff', '#000000')` is 21, `contrastRatio('#1b2a8f', '#f4f1e8')` rounds to 10.48, and `composite('#1b2a8f14', '#fffdf8')` is `#edecf0`.
    - In each theme, these text pairs are at least 4.5:1:
      - `--ink`, `--muted`, and `--accent-text`, each on `--bg`, `--card`, `--code-bg`, and `--soft` laid over `--card`
      - `--accent-ink` on `--accent`
      - `--ok` on `--ok-bg` and on `--card`
      - `--bad` on `--bad-bg` and on `--card`

      In dark, `--bg` means each color stop of `--bg-image`.
    - `--focus` and `--line-control` are at least 3:1 on `--bg` (each stop) and on `--card`.
  - In `no-raw-colors.test.ts`: no `#rgb`, `#rrggbb`, `#rrggbbaa`, `rgb(`, or `hsl(` appears in `src/**` or `app/**` outside `src/ui/tokens/` and `src/engine/`. The failure lists the file and line.
- [ ] **Step 4:** `npx vitest run src/ui`. Expected: FAIL, the modules aren't found.
- [ ] **Step 5: Write the token files** with the values above, plus `contrast.ts`.
- [ ] **Step 6: Write `fonts.ts`.**
  - `Bricolage_Grotesque({ subsets: ['latin'], axes: ['opsz'], display: 'swap', variable: '--font-display' })`
  - `IBM_Plex_Sans({ subsets: ['latin'], weight: ['400', '600'], display: 'swap', variable: '--font-body' })`
  - `IBM_Plex_Mono` with the same options and `variable: '--font-mono'`
- [ ] **Step 7: Write `base.css`.** It needs:
  - a box-sizing reset, `-webkit-tap-highlight-color: transparent`, and `text-size-adjust: 100%`
  - the body on `--bg` and `--bg-image`, set in `--font-body` at `--text-body`
  - headings from the type tokens
  - `:focus-visible { outline: 3px solid var(--focus); outline-offset: 2px }`
  - a `.visually-hidden` utility

  Don't add a reduced-motion kill switch.
- [ ] **Step 8: Write `tests/e2e/design-tokens.spec.ts`**, for all 6 projects. On `/`:
  - `--ink` resolves to `#1b2a8f` in the light projects and to `#efdcbf` in the dark ones.
  - The body font size is 16px, and its font family is the Plex Sans family from next/font.
  - Every request the page makes is same origin, so the fonts are self-hosted.
  - `meta[name=viewport]` contains `viewport-fit=cover`.
- [ ] **Step 9:** `npx vitest run src/ui && npm run build && npx playwright test design-tokens`. Expected: PASS.
- [ ] **Step 10:** commit: `feat(ui): theme tokens, fonts, and base styles`.

### Task 2: Dev-only gallery and its test harness

**Files:**
- Create:
  - the gallery: `app/gallery/page.gallery.tsx`, `src/ui/gallery/gallery.tsx`, `src/ui/gallery/sections.ts`, `src/ui/gallery/tokens-section.tsx`
  - the harness: `playwright.gallery.config.ts`, `scripts/gallery-tests.mjs`
  - tests: `tests/gallery/gating.spec.ts`, `tests/gallery/screenshots.spec.ts`, `tests/e2e/no-gallery.spec.ts`
- Modify:
  - `next.config.ts`
  - `package.json` (scripts)
  - `.gitignore` (add `.next-gallery/`)
  - `scripts/verify.mjs` and `src/smoke.test.ts`: add `test:gallery` after `test:e2e`

**Interfaces:**
- Produces: `GALLERY_SECTIONS: readonly { id: string; title: string; Demo: ComponentType }[]` in `sections.ts`. Each later task appends its own section, and each section's root has `data-section="<id>"`.
- Produces npm scripts:
  - `build:gallery`: `SWK_GALLERY=1 next build`
  - `start:gallery`: `SWK_GALLERY=1 next start -p 4174`
  - `test:gallery`: `node scripts/gallery-tests.mjs`
- `next.config.ts`:
  - `pageExtensions: ['tsx', 'ts', ...(gallery ? ['gallery.tsx'] : [])]`
  - `distDir: gallery ? '.next-gallery' : '.next'`
  - `gallery` is `process.env.SWK_GALLERY === '1' || process.env.NODE_ENV === 'development'`

- [ ] **Step 1: Write the failing tests.**
  - `no-gallery.spec.ts`, against the normal production build: `/gallery` returns 404, and no file under `.next/static` contains `data-section`.
  - `gating.spec.ts`, against the gallery build:
    - `/gallery` returns 200 and shows `<h1>Component gallery</h1>`.
    - It renders one `[data-section]` per entry in `GALLERY_SECTIONS`.
    - The first section is `tokens`: one swatch per color token, with its name and its resolved value.
  - `screenshots.spec.ts`, tagged `@screenshot`: in all 6 projects, every section passes `expect(section).toHaveScreenshot(id + '.png')`.
- [ ] **Step 2:** `npm run build:gallery`. Expected: FAIL, the script is missing.
- [ ] **Step 3: Set up the gallery build.** Add the config, the scripts, the page, and the tokens section.
- [ ] **Step 4: Write the gallery Playwright config.**
  - `webServer`: `npm run start:gallery`, with `baseURL` `http://127.0.0.1:4174`
  - the same 6 projects as app-shell
  - `snapshotPathTemplate: 'tests/gallery/__screenshots__/{projectName}/{arg}{ext}'`
  - `expect.toHaveScreenshot: { maxDiffPixelRatio: 0.002 }` (animations are disabled by default)
- [ ] **Step 5: Write `gallery-tests.mjs`.**
  - It runs `build:gallery`, then Playwright with the gallery config.
  - On Linux it runs everything.
  - On any other OS it first runs everything except `@screenshot`. If `docker` exists, it then runs the `@screenshot` tests in the Playwright image (repo mounted, `npm ci` first). Otherwise it prints `screenshots skipped: run in CI or install Docker`.
  - It passes `--update-snapshots` through.
- [ ] **Step 6:** `npm run build && npx playwright test no-gallery && npm run test:gallery -- --update-snapshots && npm run test:gallery`. Expected: PASS, and the baselines are written.
- [ ] **Step 7:** `git status`: `.next-gallery/` is not staged, and `tests/gallery/__screenshots__/` is staged. Commit: `feat(ui): dev-only component gallery with screenshot baselines`.

### Task 3: Buttons and choices

**Files:**
- Create: `src/ui/button/button.tsx`, `src/ui/button/button.module.css`, `src/ui/choice/choice.tsx`, `src/ui/choice/choice.module.css`, `src/ui/gallery/buttons-section.tsx`, `tests/gallery/buttons.spec.ts`
- Modify: `src/ui/gallery/sections.ts`, `src/ui/index.ts`

**Interfaces:**
- Produces:
  - `type ButtonVariant = 'primary' | 'secondary' | 'quiet'` and `type ButtonSize = 'md' | 'lg'`
  - `Button(props: { variant?: ButtonVariant; size?: ButtonSize } & ButtonHTMLAttributes<HTMLButtonElement> & { ref?: Ref<HTMLButtonElement> })`. The defaults are `primary` and `md`.
  - `ButtonLink(props: { href: string; variant?: ButtonVariant; size?: ButtonSize } & Omit<AnchorHTMLAttributes<HTMLAnchorElement>, 'href'>)`, built on `next/link`
  - `Choice(props: { selected: boolean; result?: 'right' | 'wrong' } & ButtonHTMLAttributes<HTMLButtonElement>)`
- Styles, from `06-lesson.html` (`.go`, `.ghost`, `.choice`) and `07-path.html` (`.btn`):
  - **All buttons:** `inline-flex`, centered, `min-height: var(--tap-min)`, labels wrap, `touch-action: manipulation`, `--radius`. When disabled: opacity 0.45 and no pointer events.
  - **Primary:** `--accent` fill, `--accent-ink` text, no border, `--shadow-primary`.
  - **Secondary:** transparent, with a `--border-w` solid `--line-control` border, and the text color inherited.
  - **Quiet:** no border or fill, `--muted` text, and an underline on hover only under `@media (hover: hover)`.
  - **Sizes:** `md` uses `--text-button` with 10px 14px padding (11px 14px for secondary). `lg` uses `--text-button-lg` with 13px 22px padding and `min-width: 150px`.
  - **Choice:** `aria-pressed={selected}`, full width, left-aligned `--text-body`, 13px 15px padding, `--card` fill, a `--border-w` solid `--line-control` border, and `--radius`.
    - Selected: `outline: 3px solid var(--accent); outline-offset: -1px`.
    - `right`: `--ok-bg` fill with an `--ok` border. `wrong`: `--bad-bg` fill with a `--bad` border.
    - A result also shows a check or cross glyph (`aria-hidden`) and visually hidden text: "Right answer" or "Your answer, not right". Color is never the only signal.
- Gallery section `buttons`: every variant at both sizes, enabled and disabled, plus four choices (idle, selected, right, wrong). The section shows a click counter in `data-clicks`.

- [ ] **Step 1: Write the failing test** `buttons.spec.ts`:
  - Every variant renders, and in the phone projects each is at least 44px tall.
  - Clicking the disabled primary leaves `data-clicks` unchanged.
  - When Tab reaches a button, its outline is 3px and its outline color equals the resolved `--focus`.
  - In a 200px-wide container, a long label wraps: `scrollWidth <= clientWidth`.
  - Clicking a choice toggles `aria-pressed`. The `right` choice's accessible name contains "Right answer".
- [ ] **Step 2:** `npm run test:gallery -- buttons`. Expected: FAIL.
- [ ] **Step 3: Implement `Button`, `ButtonLink`, and `Choice`**, plus the gallery section.
- [ ] **Step 4:** run the same command. Expected: PASS.
- [ ] **Step 5:** commit: `feat(ui): buttons and choices`.

### Task 4: Sheet and feedback dialog

**Files:**
- Create:
  - the sheet: `src/ui/sheet/sheet.tsx`, `src/ui/sheet/sheet.module.css`, `src/ui/sheet/keyboard-inset.ts`
  - the dialog: `src/ui/feedback-dialog/feedback-dialog.tsx`, `src/ui/feedback-dialog/feedback-dialog.module.css`
  - the gallery section: `src/ui/gallery/dialog-section.tsx`
  - tests: `src/ui/sheet/keyboard-inset.test.ts`, `src/ui/sheet/sheet-css.test.ts`, `tests/gallery/dialog.spec.ts`
- Modify: `src/ui/gallery/sections.ts`, `src/ui/index.ts`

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
  returnFocusFallback?: () => HTMLElement | null; // default: document.querySelector('main')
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
- **Scroll lock:** while the sheet is open, `<html>` gets `overflow: hidden`, so the page behind doesn't scroll on iOS.
- **Phone layout (under 640px):**
  - The dialog uses `position: fixed; inset: auto 0 var(--kb-inset, 0px) 0; width: 100%; margin: 0; max-height: calc(100dvh - max(24px, env(safe-area-inset-top)))`.
  - The panel has a 2px border in the tone color, no bottom border, and `--radius-sheet` top corners.
  - The body scrolls (`overflow-y: auto; overscroll-behavior: contain`).
  - The footer padding is `16px 22px max(16px, env(safe-area-inset-bottom))`.
- **Wide layout (640px and wider):**
  - The dialog uses `inset: 0; margin: auto; width: min(520px, calc(100% - 48px)); height: fit-content` with `--radius-dialog` corners.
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

- [ ] **Step 1: Write the failing unit tests.**
  - `keyboard-inset.test.ts`:
    - `keyboardInset(800, { height: 500, offsetTop: 0 })` is 300.
    - `keyboardInset(800, { height: 800, offsetTop: 0 })` is 0.
    - `keyboardInset(800, { height: 460, offsetTop: 40 })` is 300.
    - `keyboardInset(800, { height: 900, offsetTop: 0 })` is 0.
  - `sheet-css.test.ts` reads `sheet.module.css`:
    - The footer rule's `padding-bottom` contains `env(safe-area-inset-bottom)`.
    - The phone rule's bottom inset uses `var(--kb-inset`.
- [ ] **Step 2: Write the failing e2e tests** in `dialog.spec.ts` (all projects unless noted):
  - **Open:** opening moves focus to the action button, and the dialog's labelled title reads "Not quite.".
  - **Focus stays in:** record every `focusin` target on `document`. Press Tab 6 times, then Shift+Tab 6 times. No recorded target is outside the dialog.
  - **Esc:** the dialog closes, `data-dismissed` is 1, `data-advanced` is 0, and focus is back on the Check button.
  - **Backdrop:**
    - A tap at (5, 5) closes the dialog. `data-advanced` stays 0, and focus is back on Check.
    - A pointer that goes down on the message and comes up on the backdrop leaves the dialog open.
  - **Action:** `data-advanced` is 1 and the dialog closes. With the opener removed, focus lands on `<main>`, and no page error is logged.
  - **Layout:**
    - At 639px wide, the panel's bottom equals the viewport bottom and its width equals the viewport width.
    - At 640px, the left and right gaps are equal within 1px, and the width is `min(520, vw - 48)`.
  - **Text at 200%:** at 390x844, add the style `html { font-size: 32px }`.
    - `documentElement.scrollWidth <= innerWidth`.
    - The action button's rect is fully inside the viewport.
    - The body's `scrollHeight` is greater than its `clientHeight` and it scrolls.
  - **Keyboard** (phone and phone-webkit): in `sheet-input`, override `visualViewport.height` to `innerHeight - 300` and dispatch `resize`. The panel's bottom edge sits 300px above the viewport bottom.
  - **Art:** the `art` wrapper is `aria-hidden="true"`.
- [ ] **Step 3:** `npx vitest run src/ui/sheet && npm run test:gallery -- dialog`. Expected: FAIL.
- [ ] **Step 4: Implement `Sheet`, `keyboardInset`, and `FeedbackDialog`**, plus the gallery section.
- [ ] **Step 5:** run the same command. Expected: PASS.
- [ ] **Step 6 (at the MVP, once a Vercel preview exists): Check on real devices.** Use an iPhone with a home indicator, in Safari and in the installed app.
  - The action button sits fully above the indicator.
  - In `sheet-input`, the field and the button stay visible while the keyboard is open.

  Record the result here.
- [ ] **Step 7:** commit: `feat(ui): bottom sheet and feedback dialog`.

### Task 5: Popover

**Files:**
- Create: `src/ui/popover/popover.tsx`, `src/ui/popover/popover.module.css`, `src/ui/popover/place.ts`, `src/ui/popover/place.test.ts`, `src/ui/gallery/popover-section.tsx`, `tests/gallery/popover.spec.ts`
- Modify: `src/ui/gallery/sections.ts`, `src/ui/index.ts`

**Interfaces:**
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
  - focus moving outside both the popover and the anchor
- **Look** (`07-path.html` `.pop`):
  - width 250px. Under 900px, the width is `min(270px, calc(100vw - 40px))`.
  - `--card` fill, a 1.5px solid `--line` border, `--radius-pop`, 14px 16px padding, and `--shadow-pop`
  - kicker in `--accent-text`, title at `--text-h3`, body text `--text-sm` in `--muted`
- **Gallery section `popover`:**
  - A scrollable column holds three anchors that look like buildings, one of them near the right edge.
  - Each popover holds a Resume button.
  - `data-close-reason` shows the last close reason.

- [ ] **Step 1: Write the failing unit tests** in `place.test.ts`. The anchor is 46x58, the size is 250x120, and the viewport is 1280x800.
  - With the anchor at left 500, top 400: `placement` is `'above'`, `top` is 274, `left` is 398, and `originX` is 125.
  - With the anchor at left 1250: `left` is 1018, which is 12px from the right edge.
  - With the anchor at left 0: `left` is 12.
  - With the anchor at top 60: `placement` is `'below'` and `top` is 124.
- [ ] **Step 2: Write the failing e2e tests** in `popover.spec.ts`:
  - **Open:** Enter on an anchor opens the popover, focus lands on Resume, and the column's `scrollTop` doesn't change.
  - **Top layer:** `matches(':popover-open')` is true.
  - **Esc:** it closes with `escape`, and focus goes back to the anchor.
  - **Outside tap:** it closes with `outside`.
  - **Scroll:** scrolling the column 30px leaves it open. Scrolling 50px in total closes it with `scroll`.
  - **Tab away:** Tab past Resume closes it with `focusout`.
  - **Right edge:** for the anchor near the right edge, the popover's right edge is at most `innerWidth - 12`.
- [ ] **Step 3:** `npx vitest run src/ui/popover && npm run test:gallery -- popover`. Expected: FAIL.
- [ ] **Step 4: Implement `placePopover` and `Popover`**, plus the gallery section.
- [ ] **Step 5:** run the same command. Expected: PASS.
- [ ] **Step 6:** commit: `feat(ui): popover`.

### Task 6: Tabs

**Files:**
- Create: `src/ui/tabs/tabs.tsx`, `src/ui/tabs/tabs.module.css`, `src/ui/tabs/keys.ts`, `src/ui/tabs/keys.test.ts`, `src/ui/gallery/tabs-section.tsx`, `tests/gallery/tabs.spec.ts`
- Modify: `src/ui/gallery/sections.ts`, `src/ui/index.ts`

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

- [ ] **Step 1: Write the failing unit tests** in `keys.test.ts`:
  - `nextTabIndex('ArrowRight', 3, 4)` is 0.
  - `nextTabIndex('ArrowLeft', 0, 4)` is 3.
  - `nextTabIndex('Home', 2, 4)` is 0.
  - `nextTabIndex('End', 0, 4)` is 3.
  - `nextTabIndex('a', 1, 4)` is null.
- [ ] **Step 2: Write the failing e2e tests** in `tabs.spec.ts`:
  - **Click:** clicking Go selects it, shows Go's panel, and makes the count 1. Clicking Go again leaves the count at 1.
  - **Keyboard:** ArrowRight from Go wraps to Pseudo, and focus follows. Home and End work.
  - **Controlled:** "Set from store: Python" selects Python, and the count doesn't change.
  - **No storage:** after several switches, `localStorage.length` is unchanged.
  - **No motion:** right after a switch, `document.getAnimations().length` is 0.
- [ ] **Step 3:** `npx vitest run src/ui/tabs && npm run test:gallery -- tabs`. Expected: FAIL.
- [ ] **Step 4: Implement `Tabs` and `nextTabIndex`**, plus the gallery section.
- [ ] **Step 5:** run the same command. Expected: PASS.
- [ ] **Step 6:** commit: `feat(ui): controlled tabs`.

### Task 7: Step progress and progress bar

**Files:**
- Create: `src/ui/progress/step-progress.tsx`, `src/ui/progress/progress-bar.tsx`, `src/ui/progress/progress.module.css`, `src/ui/progress/ratio.ts`, `src/ui/progress/ratio.test.ts`, `src/ui/gallery/progress-section.tsx`, `tests/gallery/progress.spec.ts`
- Modify: `src/ui/gallery/sections.ts`, `src/ui/index.ts`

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
  - With `onJump`, each segment is a `<button>` with that text as its name, a hit area 24px tall, and the bar centered in it. The `now` segment has `aria-current="step"`.
  - Fills: `done` uses `--progress-fill`, `now` uses `--accent`, and `todo` uses `--soft` with a 1px border. The border is `--line-faint`, or `--line-control` when the segments are buttons. Corner radius is 2px.
- **ProgressBar:**
  - `role="progressbar"` with `aria-valuemin="0"`, `aria-valuemax`, `aria-valuenow`, and `aria-label`.
  - 10px tall, with a `--border-w` `--line` border, 5px radius, and `overflow: hidden`.
  - The fill is `--progress-fill`, at a width of `clampRatio(value, max)`.
- **Gallery section `progress`:**
  - a 9-step header bar with `onJump`, where `data-last-jump` shows the last index
  - a card-size bar without `onJump`
  - a ProgressBar at 8 of 14

- [ ] **Step 1: Write the failing unit tests** in `ratio.test.ts`:
  - `clampRatio(4, 7)` is `4 / 7`.
  - `clampRatio(9, 7)` is 1.
  - `clampRatio(-1, 7)` is 0.
  - `clampRatio(0, 0)` is 0.
- [ ] **Step 2: Write the failing e2e tests** in `progress.spec.ts`:
  - **Segments:** the header bar has 9 segments.
  - **Jump:** clicking the third segment sets `data-last-jump` to 2.
  - **Hit area:** each segment button is at least 24px tall.
  - **Current step:** `aria-current="step"` is on the `now` segment.
  - **ProgressBar:** `aria-valuenow` is 8, `aria-valuemax` is 14, and the fill is 57% of the track width, within 1px.
- [ ] **Step 3:** `npx vitest run src/ui/progress && npm run test:gallery -- progress`. Expected: FAIL.
- [ ] **Step 4: Implement `StepProgress`, `ProgressBar`, and `clampRatio`**, plus the gallery section.
- [ ] **Step 5:** run the same command. Expected: PASS.
- [ ] **Step 6:** commit: `feat(ui): step progress and progress bar`.

### Task 8: Hint control

**Files:**
- Create: `src/ui/hint/hint-control.tsx`, `src/ui/hint/hint.module.css`, `src/ui/hint/copy.ts`, `src/ui/hint/copy.test.ts`, `src/ui/gallery/hint-section.tsx`, `tests/gallery/hint.spec.ts`
- Modify: `src/ui/gallery/sections.ts`, `src/ui/index.ts`

**Interfaces:**
- Consumes: `Button` (Task 3), the secondary variant at size `md`.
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
  - The title is a kicker in `--accent-text`, and the text is `--text-body`.
  - The card list has `aria-live="polite"`.
  - The button sits 14px below the cards.
- **Focus:** when the button disappears at level 3, focus moves to the "Answer shown" card (`tabindex="-1"`).
- **Gallery section `hints`:** the demo holds `level` in state, and `data-requests` logs every value passed to `onRequest`.

- [ ] **Step 1: Write the failing unit tests** in `copy.test.ts`:
  - `hintButtonLabel(0)` is "Need a hint?".
  - `hintButtonLabel(1)` is "Another hint".
  - `hintButtonLabel(2)` is "Show the answer".
  - `hintButtonLabel(3)` is null.
- [ ] **Step 2: Write the failing e2e tests** in `hint.spec.ts`:
  - **Three presses:** they show "Hint 1", then "Hint 2", then "Answer shown", and `data-requests` is `1,2,3`.
  - **After the answer:** the button is gone, and focus is on the "Answer shown" card.
  - **Hidden:** with `hidden`, there is no button, and the cards already shown stay.
- [ ] **Step 3:** `npx vitest run src/ui/hint && npm run test:gallery -- hint`. Expected: FAIL.
- [ ] **Step 4: Implement `HintControl` and `hintButtonLabel`**, plus the gallery section.
- [ ] **Step 5:** run the same command. Expected: PASS.
- [ ] **Step 6:** commit: `feat(ui): three-level hint control`.

### Task 9: Cards, Resume bar, phone tab bar

**Files:**
- Create: `src/ui/card/card.tsx`, `src/ui/card/resume-bar.tsx`, `src/ui/card/tab-bar.tsx`, `src/ui/card/card.module.css`, `src/ui/gallery/cards-section.tsx`, `tests/gallery/cards.spec.ts`
- Modify: `src/ui/gallery/sections.ts`, `src/ui/index.ts`

**Interfaces:**
- Produces:

```ts
function Card(props: { tone?: 'default' | 'hot' | 'analogy'; as?: 'div' | 'section' | 'article' | 'aside' }
  & HTMLAttributes<HTMLElement>): JSX.Element;
function Kicker(props: { tone?: 'muted' | 'accent'; children: ReactNode }): JSX.Element;
function ResumeBar(props: { href: string; kicker: string; title: string; actionLabel?: string; ariaLabel: string }): JSX.Element;
function TabBar(props: { items: readonly { href: string; label: string; count?: number; current?: boolean }[] }): JSX.Element;
```

- **Card:**
  - `--card` fill, a `--border-w` solid `--line` border, `--radius-card`, 16px 18px padding, and `--shadow-card`.
  - `hot`: an `--accent` border (1.5px in dark) and `--shadow-hot`.
  - `analogy`: a 5px `--accent` left border.
- **Kicker:** `--text-label` with 0.07em tracking, in `--muted` or `--accent-text`.
- **ResumeBar** (`07-path.html` `.resume`):
  - The whole bar is one link, named by `ariaLabel`.
  - 12px gap, 10px 12px 10px 14px padding, `--card` fill, a 1.5px `--accent` border, `--radius-pop`, and `--shadow-resume`.
  - The title is `--font-display` 800 at 0.9375rem, on one line with an ellipsis.
  - `actionLabel` (default "Go") is styled like a primary `md` button.
- **TabBar** (`07-path.html` `.tabs`):
  - It renders only a `<ul>`. The `<nav aria-label="Tabs">` comes from AppFrame.
  - The list is a grid with `repeat(n, 1fr)`, padding `10px 6px max(12px, env(safe-area-inset-bottom))`, a `--border-w` `--line` top border, and the `--bar-bg` fill.
  - Labels are mono, 0.6875rem, uppercase. Each link is at least `--tap-min` tall.
  - The current item has `aria-current="page"` and uses `--accent-text` at 600.
  - The count badge is at least 16px wide, with 0 4px padding, 8px radius, `--accent` fill, `--accent-ink` text, at 0.65625rem.
- **Gallery section `cards`:**
  - each card tone
  - a ResumeBar with a long title
  - a TabBar with Path (current), Courses, Review (count 7), Mock, and More

- [ ] **Step 1: Write the failing e2e tests** in `cards.spec.ts`:
  - **Resume bar at 320px wide:** the accessible name equals `ariaLabel`, and the title is cut with an ellipsis (`scrollWidth > clientWidth` on the title). The bar itself doesn't overflow.
  - **Tab bar:** the current item has `aria-current="page"`, the Review link's name includes "7", and every link is at least 44px tall.
- [ ] **Step 2:** `npm run test:gallery -- cards`. Expected: FAIL.
- [ ] **Step 3: Implement `Card`, `Kicker`, `ResumeBar`, and `TabBar`**, plus the gallery section.
- [ ] **Step 4:** run the same command. Expected: PASS.
- [ ] **Step 5:** commit: `feat(ui): cards, resume bar, phone tab bar`.

### Task 10: Figure primitives

**Files:**
- Create: `src/ui/figure/figure.tsx`, `label.tsx`, `box.tsx`, `arrow.tsx`, `line.tsx`, `buckets.tsx`, `gauge.tsx`, `tree.tsx`, `tones.ts`, and `figure.test.tsx` (all in `src/ui/figure/`), plus `src/ui/gallery/figures-section.tsx` and `tests/gallery/figures.spec.ts`
- Modify: `src/ui/tokens/index.ts` (add `FIG_TEXT`), `src/ui/gallery/sections.ts`, `src/ui/index.ts`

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

- [ ] **Step 1: Write the failing unit tests** in `figure.test.tsx`, using `renderToStaticMarkup`:
  - **Figure:** `<Figure height={66} alt="Load factor gauge" caption="Load factor, with the resize line" number={3}>` renders:
    - `viewBox="0 0 360 66"`, `role="img"`, and `aria-label="Load factor gauge"`
    - a figcaption that reads `Fig. 3 · Load factor, with the resize line`
    - `max-width: 450px`
  - **Markers:** two Figures on the same page have different marker ids.
  - **Label:** `size="sm"` renders `font-size="12.5"`, and `tone="accent"` fills with `var(--accent-text)`.
  - **Buckets:** `count={5} hot={[2]} items={{ 2: ['cat', 'dog', 'elk'] }}` renders 7 rects and 2 connector lines, and bucket 2 has an accent stroke at width 2.2.
  - **Gauge:**
    - `value={0.8} threshold={0.75}` with width 344 at x 8 draws a fill rect 275.2 wide in the accent color, and the threshold line at x 266.
    - `value={null}` draws no fill rect.
  - **Tree:** 7 nodes and 6 edges render 7 circles and 6 lines.
  - **Types:** leaving out `alt` or `caption` is a type error (checked with `// @ts-expect-error`).
- [ ] **Step 2: Write the failing e2e tests** in `figures.spec.ts`, in the phone projects at 360x740:
  - Every `<text>` in the section renders at 11px or larger. The rendered size is `font-size * (svg width / viewBox width)`.
  - Every figure has a non-empty `aria-label` and a figcaption.
- [ ] **Step 3:** `npx vitest run src/ui/figure && npm run test:gallery -- figures`. Expected: FAIL.
- [ ] **Step 4: Implement the primitives**, plus the gallery section.
- [ ] **Step 5:** run the same command. Expected: PASS.
- [ ] **Step 6: Commit** `feat(ui): figure primitives`. Commit the tracker with it, since this ends the first phase.

### Task 11: Motion prototypes (needs the user's approval)

**Files:**
- Create: `docs/design/explorations/11-motion.html`. It loads `voxel-engine.js`.

- [ ] **Step 1: Build three prototypes.** Use the `animate` skill for the sheet, `choreograph` for the two sequences, and `apple-design` for the spring. Show each prototype in a phone frame and a desktop frame, with switches for light and dark, reduced motion, and 5x slow, plus a Replay button.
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
- [ ] **Step 2: Check performance in Chrome DevTools** at a phone size: no frame over 50ms, and only `transform` and `opacity` animate.
- [ ] **Step 3 (user): Get the motion approval.** The user reviews all three prototypes at phone and desktop sizes, in light and dark, with and without reduced motion, and approves them.
- [ ] **Step 4: Record the result.** Copy the approved values, and which duration and easing each preset uses, into the Task 12 table.
- [ ] **Step 5:** commit: `docs(design): motion prototypes`.

### Task 12: Motion tokens and shared animations (after Task 11 is approved)

**Files:**
- Create:
  - the tokens: `src/ui/tokens/motion.css`, `src/ui/motion/tokens.ts`
  - the animations: `src/ui/motion/presets.ts`, `src/ui/motion/play-motion.ts`, `src/ui/motion/use-reduced-motion.ts`
  - the gallery section: `src/ui/gallery/motion-section.tsx`
  - tests: `src/ui/motion/motion.test.ts`, `tests/gallery/motion.spec.ts`
- Modify: `src/ui/sheet/sheet.tsx`, `src/ui/sheet/sheet.module.css`, `src/ui/popover/popover.tsx`, `src/ui/gallery/sections.ts`, `src/ui/index.ts`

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
  | 'pop-enter' | 'pop-exit' | 'rise' | 'land' | 'fade-in' | 'fade-out';
const motionPresets: Record<MotionName, { keyframes: Keyframe[]; reduced: Keyframe[];
  duration: keyof typeof motion.duration; easing: keyof typeof motion.easing }>;
function playMotion(el: Element, name: MotionName, opts?: { reduced?: boolean; origin?: string }): Animation;
function useReducedMotion(): boolean;   // follows matchMedia('(prefers-reduced-motion: reduce)')
```

The preset table below is the starting mapping. Replace it with the approved one from Task 11. Under reduced motion, every preset becomes an opacity-only fade of the same direction at `quick`.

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

- **Sheet:**
  - On open, it calls `showModal()`, then plays `sheet-enter` under 640px or `dialog-enter` at 640px and wider.
  - On close, if the enter animation is still running, it calls `reverse()` on it. Otherwise it plays the exit preset. `close()` runs when the animation finishes.
  - If `open` turns true again during the exit, it reverses the exit.
  - The panel never has more than one running Animation.
  - The backdrop fades with a CSS transition on `--dur-base` and `--ease-out`.
- **Popover:** it uses the same logic with the `pop-` presets and `origin` set to `${originX}px ${placement === 'above' ? '100%' : '0%'}`.
- **Engine and lessons:** `rise` and `land` are exported for the voxel engine, the finish screen, and review.
- **Gallery section `motion`:** one demo for each token (`data-token`) and each preset, each with a Replay button.

- [ ] **Step 1: Write the failing unit tests** in `motion.test.ts`:
  - **CSS matches TS:** the `--dur-*` values (in ms) and `--ease-*` strings in `motion.css` equal `motion`.
  - **Properties:** every preset's `keyframes` animate only `transform` and `opacity`, and every `reduced` list animates only `opacity`.
  - **playMotion:** against a fake element that records `animate(keyframes, options)`:
    - `options.duration` equals `motion.duration[preset.duration]` and `options.easing` equals the easing token.
    - With `reduced: true`, the keyframes are the `reduced` ones.
  - **No literal timings:** no file in `src/ui` outside `src/ui/tokens/motion.css` sets `transition` or `animation` with a literal time such as `200ms` or `.2s`.
- [ ] **Step 2: Write the failing e2e tests** in `motion.spec.ts`:
  - **Tokens in use:** Replay on each token demo starts an Animation whose `effect.getTiming().duration` and `easing` equal the token.
  - **Reduced motion:** with `reducedMotion: 'reduce'`, open the feedback dialog, open a popover, and replay `rise` and `land`. Every Animation from `document.getAnimations()` has keyframes with `opacity` only.
  - **Interruption:**
    - Open the dialog demo and press Esc after 60ms.
    - The panel has exactly one Animation, with a `playbackRate` below 0.
    - The dialog is closed within base + 100ms.
    - `data-advanced` is 0.
  - **Still controls:** a tab switch, a choice tap, and a hint press start no Animation.
- [ ] **Step 3:** `npx vitest run src/ui/motion && npm run test:gallery -- motion`. Expected: FAIL.
- [ ] **Step 4: Implement the tokens, the presets, `playMotion`, and `useReducedMotion`.** Wire them into Sheet and Popover, and add the gallery section.
- [ ] **Step 5:** run the same command, then `npm run test:gallery -- --update-snapshots` for the `motion` section. Expected: PASS.
- [ ] **Step 6: Commit** `feat(ui): motion tokens and shared animations`. Commit the tracker with it.

### Task 13: Gallery sweep

**Files:**
- Create: `tests/gallery/text-scale.spec.ts`.
- Modify: whatever the checks below turn up.

- [ ] **Step 1: Write the test** `text-scale.spec.ts`. It runs in the phone projects, with the style `html { font-size: 32px }` added. In every section:
  - `documentElement.scrollWidth <= innerWidth`.
  - Every button and link has `scrollWidth <= clientWidth + 1`, so no label is clipped.

  Run it and fix what fails.
- [ ] **Step 2: Run the `impeccable` detector** on the gallery build, at phone and desktop sizes, in both themes. Fix every finding, or record here why it stays.
- [ ] **Step 3: Run `find-animation-opportunities`** on `src/ui`. Apply what it accepts, using only the motion tokens.
- [ ] **Step 4:** `npm run verify`, which now ends with `test:gallery`. Expected: every step passes, and the screenshot baselines match in all 6 projects.
- [ ] **Step 5 (at the MVP): Check on real devices.** Open the gallery on an iPhone and an Android phone, in both themes and with reduced motion on. Record the result here.
- [ ] **Step 6: Commit** `polish(ui): gallery sweep, text scaling, detector findings`. Commit the tracker with it.

## Tracker

- [ ] Task 1: Tokens, themes, fonts, base styles (contrast mockup approved first)
- [ ] Task 2: Dev-only gallery and test harness
- [ ] Task 3: Buttons and choices
- [ ] Task 4: Sheet and feedback dialog
- [ ] Task 5: Popover
- [ ] Task 6: Tabs
- [ ] Task 7: Step progress and progress bar
- [ ] Task 8: Hint control
- [ ] Task 9: Cards, Resume bar, phone tab bar
- [ ] Task 10: Figure primitives
- [ ] Task 11: Motion prototypes (user approval)
- [ ] Task 12: Motion tokens and shared animations
- [ ] Task 13: Gallery sweep
