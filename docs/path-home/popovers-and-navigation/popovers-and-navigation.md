# Popovers and navigation

Part of **Path home**. Building popovers, the Resume bar, the desktop nav and side panel, the phone header and tabs, and the More tab. Approved design: `07-path.html` (phone and desktop in `07-preview.html`), layout B in `05-layouts.html`, both themes from `02-light-dark.html`. The routes are owned by `foundation/app-shell`; this doc covers the navigation UI on top of them. Depends on the islands (`path-home/islands`), the design system, the local store, and the content format.

## Spec

### Popovers (tap any building)

| State | Shows | Action |
| --- | --- | --- |
| Not started | what the lesson covers | Start, and the unit's diagnostic (the unit can't be fully built while one of its lessons isn't started, so it always shows) |
| In progress | step N of M, "Your place is saved." | Resume |
| Built | level N, next review date | Practice |
| Due | level N, "Due for review" | Review now |

- The approved mockup also has Up soon and Locked states. Those are dropped, because nothing is locked. The updated mockup (Task 1) removes them, along with "Test out" (the diagnostic replaces it).
- The island with an open popover is raised above its neighbors.
- Scrolling more than 40px closes it. Esc and tapping outside close it. Focus moves into it without scrolling, and returns to the building when it closes.

### Phone

- **Resume bar** above the tabs: "Resume · step 6 of 9", the lesson title, and Go. When nothing is in progress, it shows the next lesson instead ("Up next · Hash Maps"). It is hidden only when everything is built. **(my call)**
- **Tabs:** Path, Courses, Review (with the due count), Mock, and **More** (Test yourself, Progress, FAQ, Cheat sheet, Stories, Settings, Account).
  - The approved mockup has FAQ as the fifth tab. More replaces it so the cheat sheet, stories, settings, and account have a home on phones. This changes the approved mockup, so it needs the Task 1 mockup approved first. **(my call)**
- **Header:** the logo, the streak, and the light and dark toggle. Only this logo row is sticky.
- **Daily quiz card** at the top of the path home, under the header row (it scrolls away with the path, it is not sticky): "Daily quiz · 7 questions", or "Done today, 6 of 7" once taken. **(my call)**

### Desktop

- **Left nav:** Path, Courses, Review (count), Daily quiz, Test yourself, Mock, Progress, Cheat sheet (count), FAQ, Stories, Settings, the light and dark toggle, and a quiet optional "Sign in to sync" link (or the username when signed in).
- **Right panel:** the streak (linking to Progress); the daily quiz; Up next with step progress; reviews due; course progress; the latest rule of thumb.

### Decisions made while planning

- **Where it lives (my call):**
  - The lesson popover, the Resume bar, the phone header, the daily card, and the right panel are part of the path home, in `src/features/path/` (`popover/` and `screen/`), next to the islands.
  - The nav that every page shows (the desktop left nav, the phone tabs, the theme toggle, and the shared counts) lives in `src/features/nav/`. `AppFrame` (`src/shell/app-frame.tsx`) keeps its two `<nav>` landmarks and renders `MainNav` and `PhoneTabs` from `@/features/nav` inside them. App-shell Task 4 left the styling and counts to Path home, and design-system Task 9 describes how the frame adopts `TabBar`.
  - The pure parts (`routes.ts`, `steps.ts`, `popover/content.ts`, `screen/resume.ts`, `screen/today.ts`, `nav/facts.ts`) import no DOM and no store runtime (type imports only), so they run in Node tests.
- **Facts that other features own are nullable (my call).** The counts and cards come from views that Lessons and Accounts haven't written yet. `NavFacts` holds one field per source, and each is `null` until that source is wired (Task 15). A `null` fact hides its badge or card. Nothing ever shows "0", "null", or a placeholder for a missing source. Until then:
  - `reviewDue` (the due lesson set): review-and-mastery, Milestone 2
  - `cheatSheet` (count and the latest rule): cheat-sheet-and-faq, the MVP
  - `streak`: streak, Milestone 2
  - `daily`: daily-quiz, Milestone 2
  - `username`: accounts, Milestone 3
  - next review dates for the Built popover: review-and-mastery (a `NextReviewLookup`, `noNextReview` until then)
- **What is built from code on `main` now:** the path model and building states (islands Task 2, from the `lessons` view), `upNext` and its `reason` (the `lessons` view), course progress (the model), lesson summaries and concepts (the catalog), and the lesson's steps (loaded with `content.loadLesson`).
- **Step N of M (my call):** the catalog has no step count, so the steps are loaded lazily with `loadLesson` (a `StepsLookup`), only for an in-progress lesson. N is the 1-based place of the `lessons` view's `lastStepId` in the lesson's steps (the step the player resumes on), and M is the step count. When the steps don't load (offline before precaching, a missing lesson) or `lastStepId` isn't one of them (content changed, an Again step), the count is left out: "Your place is saved." and "Resume". Steps before N show as done in the step progress, N as now, and the rest as to do.
- **Routes for actions (my call, the Lessons orchestrator confirms through the lead):**
  - Start, Resume, and Practice: `/learn/<course>/<unit>/<lesson>`. The lesson player knows a built lesson is a replay, so Practice needs no parameter.
  - The diagnostic: `/diagnostic/<course>/<unit>`.
  - Review now: `/review?lesson=<lesson>`.
  - The Resume bar and the Up next card: the lesson route.
- **Popover copy (my call):** the kicker is `<unit title> · Lesson <n> · <state>` (07), the dialog's name and its heading are the lesson title.

  | State | Kicker state | Body | Actions |
  | --- | --- | --- | --- |
  | Not started | `Not started` | the lesson's `summary`, else `Covers <concept titles, joined with "and">.` | `Start` (primary), `Already know this?` (quiet, named `Already know this? Take the <unit> diagnostic`) |
  | In progress | `In progress` | `Step <N> of <M>. Your place is saved.`, or `Your place is saved.` | `Resume` (primary) |
  | Built | `Level <L> of 3` | `Next review <when>.`, or `Built. Practice it any time.` while no date is known | `Practice` (secondary) |
  | Due | `Due for review` | `This one is fading. A quick review lifts it back up.` | `Review now` (primary) |

  `<when>` is `today`, `tomorrow`, `in <d> days` (2 to 13), or `in <round(d / 7)> weeks` (14 and up).
- **Resume bar copy (my call):** in progress: kicker `Resume · step 6 of 9` (or `Resume`), named `Resume <title>, step 6 of 9` (or `Resume <title>`). Next: kicker `Up next · <unit title>`, named `Start <title>, up next in <unit title>`. The action reads `Go` in both. The whole bar is one link to the lesson.
- **Right panel copy (my call):** streak `<n> day streak` (a link to `/progress`); daily as on the phone card; Up next: kicker `Up next · <unit>`, the title, step progress when in progress, and `Resume · step <N>` (or `Resume`, or `Start`); review: `<n> lesson(s) due`, `From <unit titles>.` and `Start review`, or `Nothing due` with no button; course: kicker `<path title> · Course <n> of <count>`, the course title, `<built> of <total> lessons built`, and a progress bar; cheat sheet: `<n> rules saved. Latest: "<rule>"` (or `1 rule saved.`). The 07 review card's "About 6 minutes" is dropped (no time meta lines). The course shown is the course of the suggested unit, else the last course.
- **Nav counts:** Review shows the due lesson count and Cheat sheet the saved rule count, each only when above 0. The count is visible, and the link's name adds a hidden word: `Review 7 due`, `Cheat sheet 12 saved`. The account link reads `Sign in to sync`, or the username (named `<username> account`).
- **The More tab (my call):** it stays a native `<details>` (it works before hydration and from the keyboard). It closes on Esc (focus back on its summary), on a pointerdown outside it, on any link tap inside it (including the current page), and on navigation (already on `main`). When the current page is one of its items, its summary gets `aria-current="true"` and the current tab style.
- **Theme toggle:** one button that switches to the other resolved theme and stores it as an explicit preference (`writeThemePref` and `applyTheme` from `src/shell/theme.ts`), so a later system change no longer flips it. Settings keeps Light, Dark, and System. It reads `Dark mode` or `Light mode` in the nav and `Dark` or `Light` in the phone header (07).
- **Layout (my call, confirmed by the Task 1 mockup):**
  - Desktop (900px and wider): the frame's nav column is 200px. On the path home, the main column is a grid of `minmax(0, 1fr)` and a right panel of `clamp(220px, 24vw, 300px)` (220px at 900, 300px at 1250 and wider). At exactly 900px that leaves the path column 480px, room for a 300px island and its 80px zigzag on each side. The panel is `position: sticky` at the top and scrolls on its own when taller than the viewport.
  - Phone: only the header's logo row (logo, streak, toggle) is sticky at the top. The daily card sits under it and scrolls away with the page, so it takes no room on a short screen or at 200% text; the path opens centered on the suggested unit. The Resume bar is fixed 10px above the tab bar, 12px from each side, and the path gets that much extra space at its end.
  - The frame defines `--tabbar-h` (design-system Task 9's height: `10px + var(--tap-min) + max(12px, env(safe-area-inset-bottom)) + var(--border-w)`) and reserves it at the end of `.content`.
- **Approved by the lead as proxy (2026-12-16, after the browser checks), from `docs/design/explorations/15-navigation.html`. The selected-tab underline color stays the user's call.** Later tasks use these values:
  - **Layout widths:** nav column 200px; right panel `clamp(220px, 24vw, 300px)`; path column 480px at exactly 900px. The daily card wrapping to two lines in the 220px panel at 900px is accepted. Island 236px wide on the phone (54px zigzag) and 300px on desktop (80px zigzag).
  - **Header and daily card:** under 900px only the logo row (logo, streak, toggle) is sticky. The daily card sits under it and scrolls away with the path (the path opens centered on the suggested unit). The Resume bar is fixed 10px above the tabs, 12px from each side.
  - **Copy:** as in the popover, Resume bar, panel, and nav tables above. The popovers use the kicker `<unit> · Lesson <n> · <state>`. The streak is a number with "days" or "day streak", with no icon or reward.
  - **Tabs:** Path, Courses, Review (count badge), Mock, More. Labels are mono caps at 11px, capped at 13px when the text is enlarged. The current tab is accent text with a 2px underline. More is marked the same way when the current page is one of its 7 items. The More list is a card panel above the bar, at most the screen height minus the tab bar minus 16px, scrolling inside, links at least 44px, above the Resume bar.
  - **Press states:** tabs and nav links only tint the background (`--soft`), with no animation. The Resume bar moves 2px (light, and its shadow shrinks to 2px) or scales to .985 (dark), 120ms, and with reduced motion it only dims to .8. The popover grows from its building (8px of movement and a scale from .94, 180ms, ease-out), and with reduced motion it only fades (120ms).
  - **Accepted as is:** building buttons as narrow as 27px wide (5-lesson units on a phone, as in 13), and the AA contrast numbers (accent text 5.87:1 on the card and 5.29:1 on the page in light, 8.64:1 in dark; the light orange button text 5.46:1).
- **The page heading:** the path home's one `<h1>` is the logo text `SWEKrunch` in the phone header. At 900px and wider it is visually hidden (the nav shows the logo, `aria-hidden`).
- **The popover on the path (my call):** the design-system `Popover` (top layer, non-modal `role="dialog"`) does the placement, closing, and focus. The path home adds:
  - `aria-haspopup="dialog"` on every building button, and `aria-expanded` on the open one
  - the popover rendered in the DOM right after the open building's button, so Tab past its last action lands on the next building in path order (and closes it through `focusout`)
  - activating the open building again closes it
  - `data-open="true"` on its island section, raised with `z-index: 1`
  - its content follows the model while open: a state change from another tab updates it in place. If its lesson disappears from the model, it is no longer rendered.

## Acceptance

- Every popover state renders from fixture events, and each action goes to the right route.
- Keyboard: Tab reaches every building in order, Enter opens its popover, and Esc closes it and returns focus.
- The Resume bar, the Review count, and the side panel agree with the derived state.
- Every screen part is checked at phone and desktop sizes (and at exactly 900px), in light and dark, offline, and with reduced motion.

## Motion

Popovers grow from the tapped building, and tabs and the Resume bar respond to taps without flashes (`animate`, `mobile-native`). Before the PR, run `find-animation-opportunities` on the feature and settle what it finds. Everything respects reduced motion (see the motion rules in `foundation/design-system`).

## Left to the builder

Decided above: the building focus order (DOM order, from islands Task 7) and the popover placement near screen edges (design-system `placePopover`). Left: the exact spacing inside cards and headers, within the Task 1 mockup.

## Implementation plan

**Plan approval:** approved by the lead as proxy (2026-12-15), with these rulings: Practice reuses `/learn/...` and Review goes to `/review?lesson=<id>` (the lead relays this to Lessons); "step N of M" loads the lesson's steps on demand, with no content-format change; Lessons and Accounts name their views and result shapes for Task 15 (the lead relays this); the `15-navigation.html` mockup settles the 900px layout and the sticky phone header with the daily card.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** the path home's popovers, Resume bar, phone header, daily card, and right panel, plus the app-wide desktop nav, phone tabs, More tab, and theme toggle, all driven by derived state with tested copy and full keyboard support.

**Architecture:** pure functions turn the islands' `PathModel`, the `lessons` view, the catalog, lazily loaded steps, and a nullable `NavFacts` into copy and hrefs. Small presentational components render that copy with `@/ui` parts (Popover, Card, ResumeBar, TabBar, StepProgress, ProgressBar, Button). Thin connected wrappers read the store, the pathname, and the theme. `AppFrame` hosts the nav, and `PathHomeScreen` composes the path home.

**Tech stack:** Next.js 16.5.1, React 19.3.1, TypeScript 6.0.3, Vitest 5.1.2 (node for pure code, happy-dom for React), @playwright/test 1.66.0. No new dependencies.

**Spec:** this document, plus `docs/overview.md`, `CLAUDE.md`, `docs/path-home/PROGRESS.md`, `docs/path-home/islands/islands.md` (Tasks 2, 6 to 8, and 10 interfaces), `docs/foundation/app-shell/app-shell.md` (Task 4 frame, "Left for Path home", Tasks 3 and 5), `docs/foundation/design-system/design-system.md` (Tasks 1 to 3, 5, 7, 9, and 12), `docs/foundation/local-store/local-store.md` (the `lessons` view, `useView`), `docs/content/content-format/content-format.md` (Task 8 API, Task 10 `@/content`), and the mockups `07-path.html`, `05-layouts.html` (layout B), and `02-light-dark.html`.

### What can be built now, and what waits

"Now" means on this branch once islands Task 2 (`PathModel`, `buildPathModel`, the fixtures) is in, with nothing more from `main`.

| Task | Needs | Buildable now |
| --- | --- | --- |
| 1. Navigation mockup | nothing; the **user's approval** gates Tasks 7, 8, 9 (look), 11, and 12 | yes (the approval waits) |
| 2. Popover copy and routes | islands Task 2 | yes |
| 3. Steps and Resume copy | islands Task 2; content types (on `main`) | yes |
| 4. Nav facts and panel copy | islands Task 2 | yes |
| 5. More tab behavior | Task 4 | yes |
| 6. Theme toggle | nothing (app-shell Task 3 is on `main`) | yes |
| 7. Desktop nav | design-system Tasks 1 and 2, Task 1 approval | no |
| 8. Phone tabs and More | design-system Task 9 (`TabBar`), Task 1 approval | no |
| 9. Lesson popover | design-system Tasks 3 (`ButtonLink`, `Kicker`) and 5 (`Popover`) | no |
| 10. Popover on the path | islands Tasks 6 to 8, Task 9 | no |
| 11. Phone header, daily card, Resume bar | design-system Tasks 3 and 9, Task 10 | no |
| 12. Right panel | design-system Tasks 7 and 9, Task 11 | no |
| 13. The real route | islands Task 10 (which needs content-format Task 10); Step 5 needs app-shell Task 5 (offline) | no |
| 14. Motion pass and phone check | design-system Task 12 (after the user approves design-system Task 11), Tasks 7 to 13 | no |
| 15. Facts from Lessons and Accounts | each source's view on `main` (table in Task 15) | no, one source at a time |

**Phases and hand-offs:**
- **Phase A (Tasks 1 to 6):** one PR, which can go with the islands Phase A PR. If the Task 1 approval is still pending, the PR goes without it, flagged in the hand-off: nothing in Phase A has a new look except the unstyled toggle that 07 already shows.
- **Phase B (Tasks 7 to 12):** one PR, with or after the islands Phase B PR, once the design-system tasks above and the islands lab page are on `main`.
- **Phase C (Tasks 13 and 14):** one PR, together with islands Phase C. Its merge is part of "The path home on `main`" in `docs/path-home/PROGRESS.md`.
- **Task 15:** a small PR per source as it lands. The cheat sheet count belongs to the MVP. The rest follow in Milestones 2 and 3.

### Global constraints

- Public registries only. Every npm and npx command starts with `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/`. No new dependencies.
- The pure modules (`src/features/path/{routes,steps}.ts`, `src/features/path/popover/content.ts`, `src/features/path/screen/{resume,today}.ts`, `src/features/nav/facts.ts`) never touch `document`, `window`, or React, and import `@/store`, `@/content`, and other features for types only. Their tests start with `// @vitest-environment node`.
- Other features import this code only from `@/features/path` and `@/features/nav` (each folder's `index.ts`). `src/shell/app-frame.tsx` imports `@/features/nav`.
- Allowed imports: `@/ui` (never a component file), `@/store`, `localDay` from `@/store/day`, `@/shell/theme` and `@/shell/use-document-theme`, `next/link` and `next/navigation`. Content from `@/content/types` and `@/content/api` until content-format Task 10 adds `@/content`, then from `@/content` (Task 13 switches).
- Colors, borders, radii, shadows, and type come from design-system tokens (no color literals outside tests; the design-system test enforces it). Font sizes in `rem`. The only media breakpoint is 900px (`min-width: 900px`, or `width < 900px`). Layout widths in px are allowed outside media queries.
- Every link and button is at least `--tap-min` (44px) tall. Building buttons keep the islands' 46 by 58.
- Only `transform` and `opacity` animate, with durations and easings from `motion` in `@/ui`. Controls used again and again (tabs, nav links, the More summary, the theme toggle) start no animation. No tap highlight flash (`-webkit-tap-highlight-color: transparent`). With reduced motion, the popover only fades.
- Copy: no "locked", "unlocks", "up soon", or "test out". The streak is a number only: no rewards, points, nags, or "don't lose your streak". Signing in is a quiet optional link, never a prompt or a gate. No analytics, no third-party scripts, no network calls (the lazily loaded lesson modules are part of the build and precached).
- No shown text ever contains `null`, `undefined`, or `NaN`, and a count of 0 never shows a badge.
- Playwright uses this worktree's ports from `scripts/ports.mjs` (4140 for the app, 4141 for the gallery). Screenshots and other output go to `/tmp/swk-shots`. Screenshot baselines are written and compared on CI only (`@screenshot`, harvested from the CI artifact, as in the design-system plan).
- happy-dom has no Popover API. Tests that render `Popover` stub `HTMLElement.prototype.showPopover` and `hidePopover` (and `matches(':popover-open')` through a flag) in the test file.
- The React Compiler lint rules are errors: measure and scroll in effects or handlers, keep refs out of render, no `Date.now()` in render (use `useToday`, Task 13).
- Tick the Tracker as tasks finish. Commit the tracker (with `docs/path-home/PROGRESS.md` and the root Status row in step) at the end of Phases A, B, and C.

### Review focus

1. **A saved place that no longer fits the lesson** (`lastStepId` not among the steps after a content change, an Again step ID, `loadLesson` rejecting offline): expected the count left out ("Your place is saved.", "Resume"), no step progress bars, and no error (Task 3 and Task 9 tests).
2. **Exactly 900px wide, and 899px:** expected one nav visible, and the nav, the zigzag path, and the right panel never scrolling sideways (Task 7 and Task 12 tests).
3. **Progress changing while a popover is open** (an event from another tab, a theme switch, the lesson leaving the model): expected the content to update in place on the same anchor and stay open and placed, and a vanished lesson to close it without an error (Task 10 test).
4. **Long titles and 200% text on a 360px phone:** expected the popover inside the viewport with wrapped text, the Resume bar title cut with an ellipsis without overflowing, nav labels with counts unclipped, and the open More list scrolling inside the viewport above the Resume bar (Task 8, 10, and 11 tests).
5. **Facts unknown or zero** (the MVP has no streak, review, or daily views; 0 due; 0 rules saved; everything built): expected no badge, no empty card, no Up next card when everything is built, and no `0`, `null`, `undefined`, or `NaN` text (Task 4 test and Task 12 test).

### File structure

```
src/features/nav/index.ts                   public exports
src/features/nav/facts.ts                   NavFacts, EMPTY_FACTS, NavItem, mainNavItems, accountItem, tabItems, MORE_ITEMS, isCurrent, moreIsCurrent
src/features/nav/use-nav-facts.ts           useNavFacts
src/features/nav/theme-toggle.tsx           ThemeToggle, nextTheme
src/features/nav/main-nav.tsx               MainNavList, MainNav
src/features/nav/main-nav.module.css
src/features/nav/phone-tabs.tsx             PhoneTabList, PhoneTabs
src/features/nav/phone-tabs.module.css
src/features/nav/testing/facts.ts           FULL_FACTS, MVP_FACTS, LONG_FACTS
src/features/nav/dev/nav-lab.tsx            lab client component (gallery builds only)
app/dev/nav/page.gallery.tsx                /dev/nav lab page (gallery builds only)
src/shell/app-frame.tsx                     (modified) MainNav and PhoneTabs inside the two navs
src/shell/app-frame.module.css              (modified) column widths, --tabbar-h
src/shell/more-menu.tsx                     (modified) closing rules, aria-current
src/shell/nav-link.tsx                      (modified) uses isCurrent
src/features/path/routes.ts                 lessonHref, diagnosticHref, reviewHref
src/features/path/steps.ts                  LessonStep, StepsLookup, STEP_LABELS, contentSteps, stepPosition, stepBars
src/features/path/use-lesson-steps.ts       useLessonSteps
src/features/path/use-today.ts              useToday (Task 13)
src/features/path/popover/content.ts        PopoverContent, popoverContent, relativeDay, NextReviewLookup, noNextReview
src/features/path/popover/lesson-popover.tsx    LessonPopoverBody, PathPopover
src/features/path/popover/lesson-popover.module.css
src/features/path/popover/use-path-popover.ts   usePathPopover
src/features/path/screen/resume.ts          ResumeTarget, resumeTarget, resumeCopy
src/features/path/screen/today.ts           courseCard, upNextCard, reviewCard, dailyLine, ruleLine
src/features/path/screen/phone-header.tsx   PhoneHeader
src/features/path/screen/daily-card.tsx     DailyCard
src/features/path/screen/path-resume-bar.tsx    PathResumeBar
src/features/path/screen/today-panel.tsx    TodayPanel
src/features/path/screen/screen.module.css
src/features/path/path-home-screen.tsx      PathHomeScreen (composes everything on the path home)
src/features/path/{island,path-home}.tsx    (modified) openLessonId, popover slot, aria-expanded
src/features/path/dev/path-lab.tsx          (modified) renders PathHomeScreen, facts and live parameters
src/features/path/path-home-route.tsx       (modified, Task 13) renders PathHomeScreen
src/features/path/use-path-model.ts         (modified, Task 13) usePathData
app/(learn)/page.tsx                        (modified, Task 13) the h1 moves into PhoneHeader
**/*.test.ts(x)                             Vitest, next to the code
tests/e2e/nav.spec.ts                       frame nav, More, theme toggle, 900px (production build)
tests/e2e/routes.spec.ts                    (modified, Task 7) nav order test reads [data-label]
tests/e2e/path-screen.spec.ts               the real route (Task 13)
tests/e2e/offline.spec.ts                   (modified, Task 13)
tests/gallery/nav.spec.ts                   nav lab
tests/gallery/path-popover.spec.ts          popovers on the path lab
tests/gallery/path-screen.spec.ts           header, daily card, Resume bar, right panel
tests/gallery/path-screen-screenshots.spec.ts   @screenshot baselines
docs/design/explorations/15-navigation.html the Task 1 mockup (14 is taken by 14-swek.html)
```

### Task 1: Navigation mockup (needs the user's approval)

07 shows FAQ as the fifth tab, the Up soon and Locked popovers with "Test out", a shorter left nav, no daily card, and a review card with a time line. Every change below is visible, so it is mocked first.

**Files:** create `docs/design/explorations/15-navigation.html` (loads `voxel-engine.js`, no other scripts), built from 07's styles and its island drawing.

- [x] **Step 1:** build the mockup. Frames: phone 360 by 800, desktop 1280 by 800, and desktop 900 by 800. Switches: light and dark, reduced motion, and facts (`MVP`: no streak, review, or daily, cheat sheet count 0; `full`; `everything built`). It shows:
  - phone: the sticky header row (logo, streak, toggle) with the daily card in both states under it (the card scrolls away, it is not sticky), the path, the Resume bar in both variants (resume with a step count, up next) plus a 64-character title, and the tabs with the Review count and More closed and open (7 items, the current item marked, More marked when the current page is inside it), plus the open More list at 200% text, scrolling
  - the four popover states with the copy from Decisions (not started with a summary and with the concepts fallback, in progress with and without a count, built with and without a next review date, due), near the left and right edges on the phone and on the desktop
  - desktop: the left nav with every item, the counts, the logo, the toggle, and `Sign in to sync` (plus the username variant); the right panel with every card (both daily states, review with a count and with nothing due) and the MVP set (Up next and course progress only); the 900px frame with nothing scrolling sideways
  - motion: the popover growing from its building (`pop-enter` from `12-motion.html`, or 07's feel if 12 isn't approved yet), the tab press state, the Resume bar press, and the reduced-motion fades
- [x] **Step 2:** open it with Playwright MCP at 360 by 800, 900 by 800, and 1280 by 800 in both themes, save screenshots to `/tmp/swk-shots/navigation/`, and check that nothing scrolls sideways and text at 360 is at least 11px.
- [x] **Step 3 (user):** approved by the lead as proxy (2026-12-16), not by the user directly; the user's own sign-off is still open (see Decisions). The user reviews and approves the mockup in this session (or names the lead as proxy for it; record who approved). A message from another session isn't approval by itself.
- [x] **Step 4:** (done, under Decisions, marked approved by the lead as proxy) record the approved layout widths, header and daily card placement, copy, and press states under Decisions (mark them approved). If the user changed any, list the new values there; later tasks use them.

### Task 2: Popover copy and routes

**Files:** create `src/features/path/routes.ts`, `src/features/path/steps.ts` (only the `StepPosition` type for now; Task 3 fills the file), `src/features/path/popover/content.ts`, `routes.test.ts`, and `popover/content.test.ts`. Modify `src/features/path/index.ts`.

**Interfaces:**
- Consumes: `PathUnit`, `PathLesson`, `buildPathModel`, `noMastery` (islands Task 2); `fixtureContent`, `lessonsFixture`, `FIXTURE_CATALOG` from `src/features/path/testing/fixtures.ts` (islands Task 2, tests only); `LessonSummary` from `@/content/types`.
- Produces in `steps.ts`: `interface StepPosition { n: number; of: number }` (1-based).
- Produces in `routes.ts`:

```ts
type UnitRef = { courseId: string; id: string };
function lessonHref(unit: UnitRef, lessonId: string): string;   // `/learn/<courseId>/<unitId>/<lessonId>`, each part encodeURIComponent'd
function diagnosticHref(unit: UnitRef): string;                 // `/diagnostic/<courseId>/<unitId>`
function reviewHref(lessonId: string): string;                  // `/review?lesson=<lessonId>`
```

- Produces in `popover/content.ts`:

```ts
type PopoverActionKind = 'start' | 'diagnostic' | 'resume' | 'practice' | 'review';
interface PopoverAction { kind: PopoverActionKind; label: string; href: string; variant: 'primary' | 'secondary' | 'quiet'; ariaLabel?: string }
interface PopoverContent { label: string; kicker: string; title: string; body: string; actions: PopoverAction[] }
interface PopoverInput {
  unit: PathUnit;
  lesson: PathLesson;                                   // one of unit.lessons
  summary: Pick<LessonSummary, 'summary' | 'concepts'> | undefined;
  position: StepPosition | null;                        // in-progress only
  nextReview: string | null;                            // YYYY-MM-DD, built only
  today: string;                                        // YYYY-MM-DD
}
type NextReviewLookup = (lessonId: string) => string | null;
const noNextReview: NextReviewLookup;                   // always null
function relativeDay(day: string, today: string): string | null;   // null when either isn't a valid YYYY-MM-DD
function popoverContent(input: PopoverInput): PopoverContent;
```

- Copy exactly as the Decisions table. `<n>` in the kicker is the lesson's 1-based place in `unit.lessons`. Concept titles join with `Intl.ListFormat('en', { type: 'conjunction' })`. `relativeDay` counts whole days between the two dates in UTC; 0 or fewer is `today`. A built lesson whose `relativeDay` is null uses the fallback body.

- [ ] **Step 1: Write the failing tests** (node environment). Build the model with `buildPathModel(fixtureContent(...), { lessons: lessonsFixture(events), mastery })` and use the `hash-maps` unit (course `ds`). Tests derive catalog variants with spreads (a lesson with a summary, one without, one with a single concept) rather than editing the islands fixtures.
  - `routes.test.ts`: `lessonHref({ courseId: 'ds', id: 'hash-maps' }, 'hm-1')` is `/learn/ds/hash-maps/hm-1`; `diagnosticHref` is `/diagnostic/ds/hash-maps`; `reviewHref('hm-1')` is `/review?lesson=hm-1`; an ID with a space is encoded.
  - Not started, with summary `How a hash map finds a value in one step.`: kicker `Hash Maps · Lesson 1 · Not started`, `label` and `title` the lesson title, body the summary, and actions `[{ kind: 'start', label: 'Start', href: lessonHref, variant: 'primary' }, { kind: 'diagnostic', label: 'Already know this?', href: '/diagnostic/ds/hash-maps', variant: 'quiet', ariaLabel: 'Already know this? Take the Hash Maps diagnostic' }]`.
  - Not started without a summary: concepts `Buckets`, `Hashing`, `Load factor` give `Covers Buckets, Hashing, and Load factor.`; one concept gives `Covers Buckets.`
  - In progress (a `lesson.step` event), position `{ n: 6, of: 9 }`: kicker ends `· In progress`, body `Step 6 of 9. Your place is saved.`, actions `[Resume, primary, lessonHref]`. Position null: body `Your place is saved.`
  - Built at level 2 (a `MasteryLookup`), next review `2026-01-05`, today `2026-01-02`: kicker ends `· Level 2 of 3`, body `Next review in 3 days.`, actions `[Practice, secondary, lessonHref]`. Next review null: body `Built. Practice it any time.`
  - Due at level 1: kicker ends `· Due for review`, body `This one is fading. A quick review lifts it back up.`, actions `[Review now, primary, '/review?lesson=<id>']`.
  - `relativeDay` table, all with today `2026-01-02` unless noted: same day `today`; `2026-01-03` `tomorrow`; `2026-01-05` `in 3 days`; `2026-01-15` `in 13 days`; `2026-01-16` `in 2 weeks`; `2026-01-22` `in 3 weeks`; `2025-12-30` `today`; `('2027-01-01', '2026-12-31')` `tomorrow`; `('nope', '2026-01-02')` null.
  - No string in any result, over every state and both position and review cases, matches `/lock|unlock|up soon|test out|null|undefined|NaN/i`.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/path/routes.test.ts src/features/path/popover`. Expected: FAIL, modules not found.
- [ ] **Step 3:** implement both files and export them from `index.ts`.
- [ ] **Step 4:** run the same command, then `npm run lint && npm run typecheck` (with the prefix). Expected: PASS.
- [ ] **Step 5:** commit: `feat(path): popover copy and action routes`.

### Task 3: Steps and Resume copy

**Files:** create `src/features/path/steps.ts`, `use-lesson-steps.ts`, `screen/resume.ts`, `steps.test.ts`, `use-lesson-steps.test.tsx`, and `screen/resume.test.ts`. Modify `index.ts`.

**Interfaces:**
- Consumes: `PathModel`, `PathUnit` (islands Task 2); `BuiltLesson`, `ContentApi` from `@/content/types`; `ViewResult<'lessons'>` from `@/store`; `lessonHref` (Task 2).
- Produces in `steps.ts`:

```ts
type StepKindName = BuiltLesson['steps'][number]['kind'];
interface LessonStep { id: string; kind: StepKindName }
type StepsLookup = (lessonId: string) => Promise<readonly LessonStep[]>;
const STEP_LABELS: Record<StepKindName, string>;        // Hook, Explain, See it, Check, Build, Worked example, Probe, Rule of thumb, Workshop
// StepPosition is already here from Task 2
function contentSteps(content: Pick<ContentApi, 'loadLesson'>): StepsLookup;
function stepPosition(steps: readonly LessonStep[] | null, lastStepId: string | null): StepPosition | null;
function stepBars(steps: readonly LessonStep[], position: StepPosition): { id: string; label: string; state: 'done' | 'now' | 'todo' }[];
```

- Produces in `use-lesson-steps.ts` ('use client'): `useLessonSteps(lessonId: string | null, lookup: StepsLookup): readonly LessonStep[] | null | undefined`. `undefined` while loading, `null` when `lessonId` is null or the lookup rejects, the steps when it resolves. A stale answer for an earlier `lessonId` is ignored. One call per `lessonId`, cached in a module `Map` per lookup.
- Produces in `screen/resume.ts`:

```ts
interface ResumeTarget { lessonId: string; title: string; unit: PathUnit; reason: 'resume' | 'next' }
interface ResumeCopy { href: string; kicker: string; title: string; actionLabel: string; ariaLabel: string }
function resumeTarget(model: PathModel, upNext: ViewResult<'lessons'>['upNext']): ResumeTarget | null;   // null when upNext is null or names a lesson that isn't drawn
function resumeCopy(target: ResumeTarget, position: StepPosition | null): ResumeCopy;                    // copy from Decisions
```

- [ ] **Step 1: Write the failing tests.**
  - `steps.test.ts` (node): `contentSteps` over a fake `loadLesson` resolving 9 steps returns `{ id, kind }` pairs only; a rejecting `loadLesson` rejects. `stepPosition(nine, 's6')` is `{ n: 6, of: 9 }`; `stepPosition(nine, 'again-s4')`, `stepPosition(null, 's1')`, and `stepPosition(nine, null)` are null (Review focus 1). `stepBars(nine, { n: 6, of: 9 })` has 5 `done`, `now` at index 5, and 3 `todo`, with labels from `STEP_LABELS` (`hook` is `Hook`, `see` is `See it`, `example` is `Worked example`, `rule` is `Rule of thumb`). `STEP_LABELS` has a key for every step kind (a type test: `satisfies Record<StepKindName, string>`).
  - `use-lesson-steps.test.tsx` (happy-dom, `createRoot` and `act`): undefined while pending, then the steps; null when the lookup rejects (Review focus 1); null for a null ID with the lookup never called; switching from `a` to `b` while `a` is pending shows `b`'s steps even when `a` resolves last; the same ID twice calls the lookup once.
  - `resume.test.ts` (node): with a `lesson.step` on the third `hash-maps` lesson, `resumeTarget` is `{ reason: 'resume', unit: <hash-maps>, lessonId, title }`; with no events it is `reason: 'next'` on the first `arrays` lesson; `upNext` null gives null; an `upNext` naming an unknown lesson gives null. `resumeCopy` for resume with `{ n: 6, of: 9 }` gives `{ href: lessonHref, kicker: 'Resume · step 6 of 9', title, actionLabel: 'Go', ariaLabel: 'Resume <title>, step 6 of 9' }`; with null, kicker `Resume` and name `Resume <title>`; for next, kicker `Up next · Arrays` and name `Start <title>, up next in Arrays`.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/path/steps.test.ts src/features/path/use-lesson-steps.test.tsx src/features/path/screen`. Expected: FAIL.
- [ ] **Step 3:** implement and export.
- [ ] **Step 4:** run the same command. Expected: PASS.
- [ ] **Step 5:** commit: `feat(path): step position and Resume copy`.

### Task 4: Nav facts and panel copy

**Files:** create `src/features/nav/facts.ts`, `use-nav-facts.ts`, `testing/facts.ts`, `index.ts`, `facts.test.ts`, `src/features/path/screen/today.ts`, and `today.test.ts`. Modify `src/shell/app-frame.tsx` and `src/shell/nav-link.tsx` (no visible change).

**Interfaces:**
- Consumes: `PathModel`, `PathCourse` (islands Task 2); `ResumeTarget` (Task 3); `StepPosition`, `LessonStep`, `stepBars` (Task 3); `lessonHref` (Task 2).
- Produces in `nav/facts.ts`:

```ts
interface DailyFact { questions: number; done: { right: number; of: number } | null }
interface NavFacts {
  reviewDue: { lessons: readonly string[] } | null;     // due lesson IDs, path order
  cheatSheet: { count: number; latest: string | null } | null;
  streak: number | null;
  daily: DailyFact | null;
  username: string | null;
}
const EMPTY_FACTS: NavFacts;                            // every field null
interface NavItem { href: string; label: string; count?: number; hint?: string }   // hint: hidden words after the count, or after the label
function mainNavItems(facts: NavFacts): NavItem[];      // the 11 AppFrame items in order, Review and Cheat sheet with counts
function accountItem(facts: NavFacts): NavItem;         // { href: '/account', label: 'Sign in to sync' } or { label: username, hint: 'account' }
function tabItems(facts: NavFacts): NavItem[];          // Path, Courses, Review (count), Mock
const MORE_ITEMS: readonly NavItem[];                   // Test yourself, Progress, FAQ, Cheat sheet, Stories, Settings, Account
function isCurrent(href: string, pathname: string): boolean;   // the rule now in nav-link.tsx
function moreIsCurrent(pathname: string): boolean;
```

  `count` is set only when above 0. Review's hint is `due`, Cheat sheet's `saved`.
- Produces `useNavFacts(): NavFacts` ('use client'), returning `EMPTY_FACTS` until Task 15 wires sources.
- Produces in `nav/testing/facts.ts`: `FULL_FACTS` (7 due lessons over Arrays, Big-O, and Hash Maps from the islands fixture, 12 rules with latest `More than about 3/4 full? Grow the table.`, streak 12, daily `{ questions: 7, done: null }`, username `mhonn`), `MVP_FACTS` (`EMPTY_FACTS` with `cheatSheet: { count: 0, latest: null }`), and `LONG_FACTS` (counts 999, a 32-character username, a 140-character rule).
- Produces in `path/screen/today.ts`:

```ts
interface CourseCard { kicker: string; title: string; line: string; built: number; total: number }
function courseCard(model: PathModel, pathTitle: string): CourseCard | null;
interface UpNextCard { kicker: string; title: string; href: string; actionLabel: string; bars: ReturnType<typeof stepBars> | null }
function upNextCard(target: ResumeTarget, position: StepPosition | null, steps: readonly LessonStep[] | null): UpNextCard;
interface ReviewCard { title: string; body: string | null; action: { label: 'Start review'; href: '/review' } | null }
function reviewCard(due: NonNullable<NavFacts['reviewDue']>, model: PathModel): ReviewCard;
function dailyLine(daily: DailyFact): string;
function ruleLine(cheat: NonNullable<NavFacts['cheatSheet']>): string | null;
```

  Copy from Decisions. `reviewCard` counts only lessons the model draws, and lists their unit titles once each, in path order.
- `AppFrame` builds its lists from `mainNavItems(EMPTY_FACTS)`, `accountItem(EMPTY_FACTS)`, `tabItems(EMPTY_FACTS)`, and `MORE_ITEMS`. `NavLink` uses `isCurrent`.

- [ ] **Step 1: Write the failing tests** (node environment).
  - `facts.test.ts`: `mainNavItems(EMPTY_FACTS)` hrefs and labels equal the current AppFrame list, with no `count`; with `FULL_FACTS`, Review has count 7 and hint `due`, Cheat sheet count 12 and hint `saved`; with `reviewDue: { lessons: [] }` and `cheatSheet: { count: 0, latest: null }`, neither has a count. `accountItem` gives `Sign in to sync` for null and `{ href: '/account', label: 'mhonn', hint: 'account' }` for `mhonn`. `tabItems(FULL_FACTS)` is 4 items with Review count 7. `MORE_ITEMS` labels in order. `isCurrent`: `('/', '/')` true, `('/', '/courses')` false, `('/courses', '/courses/ds')` true, `('/review', '/reviewer')` false. `moreIsCurrent('/settings')` true, `('/')` false, `('/review')` false.
  - `today.test.ts`: `courseCard(model, 'Interview ready')` with no events is `{ kicker: 'Interview ready · Course 1 of 2', title: 'Data Structures', line: '0 of 14 lessons built', built: 0, total: 14 }`; with every lesson built it is the `cp` course; an empty model gives null. `upNextCard` for resume with `{ n: 6, of: 9 }` has kicker `Up next · Hash Maps`, action `Resume · step 6`, and 9 bars; with null position, `Resume` and no bars; for next, `Start` and no bars. `reviewCard` for one `hash-maps` lesson: `1 lesson due`, `From Hash Maps.`, the Start review action; for lessons over Arrays, Big-O, and Hash Maps: `3 lessons due`, `From Arrays, Big-O, and Hash Maps.`; for `[]`: `Nothing due`, null body, null action; an unknown lesson ID isn't counted. `dailyLine` gives `Daily quiz · 7 questions` and `Done today, 6 of 7`. `ruleLine` gives `12 rules saved. Latest: "More than about 3/4 full? Grow the table."`, `1 rule saved. Latest: "..."`, `12 rules saved.` with no latest, and null for 0.
  - Review focus 5: every string returned by every function above, for `EMPTY_FACTS`, `MVP_FACTS`, `FULL_FACTS`, and the zero cases, matches neither `/null|undefined|NaN/` nor `/lock|up soon|test out|reward|points|don't lose/i`.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/nav src/features/path/screen/today.test.ts`. Expected: FAIL.
- [ ] **Step 3:** implement, export, and switch `AppFrame` and `NavLink` to the shared items and rule.
- [ ] **Step 4:** run the same command, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test routes`. Expected: PASS (the frame looks and behaves the same).
- [ ] **Step 5:** commit: `feat(nav): nav facts, shared items, and panel copy`.

### Task 5: More tab behavior

Closes the gaps app-shell Task 4 left for Path home: More stays open after Escape, after a tap outside, and after a tap on a link to the current page; More gets no current marking.

**Files:** modify `src/shell/more-menu.tsx` and `src/shell/app-frame.tsx`. Create `src/shell/more-menu.test.tsx` and `tests/e2e/nav.spec.ts`.

**Interfaces:**
- Consumes: `moreIsCurrent` (Task 4).
- Produces: `MoreMenu(props: { children: ReactNode })` keeps its signature. While open, it listens (and only then) for `keydown` Escape on the document (closes, focuses the `summary`, `preventDefault`), `pointerdown` outside the `details` (closes, focus stays where it goes), and `click` on any `a` inside it (closes). The `summary` gets `aria-current="true"` when `moreIsCurrent(usePathname())`. Listeners attach in an effect keyed on the `toggle` event, never in render.

- [ ] **Step 1: Write the failing tests.**
  - `more-menu.test.tsx` (happy-dom, `vi.mock('next/navigation')` with a settable pathname): Escape while open closes it and focuses the summary; Escape while closed doesn't move focus; a pointerdown on `document.body` closes it, and one inside the list doesn't; a click on a link inside closes it with the pathname unchanged; the summary has `aria-current="true"` on `/settings` and none on `/`.
  - `tests/e2e/nav.spec.ts` (phone projects; skip at 900 and wider): open More, press Escape: Settings is hidden and the summary is focused. Open More, `page.mouse.click` at the center of `<main>`: closed. On `/settings`, open More and tap Settings: closed, still on `/settings`. On `/settings`, the More summary has `aria-current="true"`; on `/` it has none.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/shell/more-menu.test.tsx && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test nav routes`. Expected: FAIL (new cases).
- [ ] **Step 3:** implement.
- [ ] **Step 4:** run the same command. Expected: PASS in all 6 projects.
- [ ] **Step 5:** commit: `fix(shell): More closes on Escape, outside taps, and link taps`.

### Task 6: Theme toggle

**Known (Task 5 and 6 review):** the toggle's server render always says "Dark mode", so a dark-theme user sees the label flip to "Light mode" after hydration (no console error). Accepted for the MVP; revisit with the nav work in Task 7 if it looks bad.

**Files:** create `src/features/nav/theme-toggle.tsx` and `theme-toggle.test.tsx`. Modify `src/features/nav/index.ts`, `src/shell/app-frame.tsx` (the toggle goes in the Main nav, after the links and before the account link), and `tests/e2e/nav.spec.ts`.

**Interfaces:**
- Consumes: `writeThemePref`, `applyTheme`, `THEME_COLOR_DARK`, `THEME_COLOR_LIGHT` from `@/shell/theme`; `useDocumentTheme` from `@/shell/use-document-theme`.
- Produces: `nextTheme(current: 'light' | 'dark'): 'light' | 'dark'` and `ThemeToggle(props: { compact?: boolean }): JSX.Element`, a `<button type="button">` reading `Dark mode` or `Light mode` (`Dark` or `Light` when compact), naming the theme it switches to. A click calls `writeThemePref(next)` then `applyTheme(next)`. Unstyled beyond layout until Task 7.

- [ ] **Step 1: Write the failing tests.**
  - `theme-toggle.test.tsx` (happy-dom): `nextTheme('light')` is `'dark'` and back. In light it reads `Dark mode` (compact `Dark`); after `data-theme="dark"` it reads `Light mode`. A click stores `swk-theme` as `dark`, sets `data-theme="dark"`, and sets the `theme-color` meta to `THEME_COLOR_DARK`. With `localStorage.setItem` throwing, a click still switches the theme.
  - `nav.spec.ts` (desktop projects): the Main nav has one toggle. Clicking it flips `data-theme`; the choice survives a reload; then `page.emulateMedia({ colorScheme })` to the other scheme leaves `data-theme` unchanged. In the dark project, loading `/` logs no console error (no hydration warning).
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/nav && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test nav`. Expected: FAIL.
- [ ] **Step 3:** implement, export, and place it in `AppFrame`.
- [ ] **Step 4:** run the same command, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run verify`. Expected: PASS.
- [ ] **Step 5:** tick Tasks 1 to 6. Update `docs/path-home/PROGRESS.md` (header and Status row) and the root Status row in step. `git status`: no screenshots or tool output staged. Commit with the tracker: `feat(nav): light and dark toggle in the nav`. Then open the Phase A PR per `CLAUDE.md` (or add these commits to the islands Phase A PR if it isn't open yet) and hand off to the lead, flagging whether the Task 1 approval is recorded.

### Task 7: Desktop nav

Waits for design-system Tasks 1 and 2 on `main`, and the Task 1 approval.

**Files:** create `src/features/nav/main-nav.tsx`, `main-nav.module.css`, `main-nav.test.tsx`, `dev/nav-lab.tsx`, `app/dev/nav/page.gallery.tsx`, and `tests/gallery/nav.spec.ts`. Modify `src/shell/app-frame.tsx`, `app-frame.module.css`, `tests/e2e/nav.spec.ts`, `tests/e2e/routes.spec.ts`, and `src/features/nav/index.ts`.

**Interfaces:**
- Consumes: Tasks 4 and 6; tokens and `.visually-hidden` from design-system Task 1.
- Produces:

```ts
function MainNavList(props: { items: readonly NavItem[]; account: NavItem; pathname: string }): JSX.Element;
function MainNav(): JSX.Element;   // 'use client': MainNavList with useNavFacts() and usePathname()
```

- Markup inside the frame's `<nav aria-label="Main">`: the logo (`SWE` plus `Krunch` in the accent text token, `aria-hidden`), a `<ul>` of links, a spacer, the `ThemeToggle`, then the account link with a dashed `--line` border. Each link holds `<span data-label>`, then the count `<span data-count aria-hidden="true">` when set, then `<span class="visually-hidden">` with the count and hint (` 7 due`), so its name is `Review 7 due`. The current link has `aria-current="page"`.
- Styles from 07's `nav` mapped to tokens: mono uppercase labels, the count at weight 600 pushed to the end, the current link with `--ink` fill and `--card` text in light, and `--soft` fill, `--accent-text` text, and an inset 3px `--accent` bar in dark. `min-height: var(--tap-min)`.
- `app-frame.module.css`: at 900px and wider, `grid-template-columns: 200px minmax(0, 1fr)`, and the nav is `position: sticky`, full viewport height, with its own scroll.
- The lab page (gallery builds only, the `page.gallery.tsx` gating) renders `MainNavList` inside `<nav aria-label="Main demo">` from `facts=empty|mvp|full|long` and `path=<pathname>` query parameters.
- `routes.spec.ts`'s nav order test reads each link's `[data-label]` text.

- [ ] **Step 1: Write the failing tests.**
  - `main-nav.test.tsx` (happy-dom): with `FULL_FACTS`, links in order with names `Review 7 due` and `Cheat sheet 12 saved`, the account link `mhonn account` to `/account`; `aria-current` only on the link `isCurrent` picks for the pathname; with `EMPTY_FACTS` no `[data-count]` exists.
  - `tests/gallery/nav.spec.ts` (desktop projects): with `facts=full&path=/review`, Review is current and its computed background differs from the other links'; every link and the toggle are at least 44px tall; with `facts=long`, every link has `scrollWidth <= clientWidth + 1`, also with the root font size at 200%.
  - `tests/e2e/nav.spec.ts` (Chromium desktop, viewport set per test): at 900 by 800 the Main nav is visible and Tabs hidden, at 899 by 800 the reverse; at 900 by 800 the nav column is 200px wide and `document.documentElement.scrollWidth <= innerWidth` on `/`, `/courses`, and `/settings` (Review focus 2, frame part).
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/nav && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- nav && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test nav routes`. Expected: FAIL.
- [ ] **Step 3:** implement, wire `MainNav` into `AppFrame`, and add the lab page.
- [ ] **Step 4:** run the same command. Expected: PASS.
- [ ] **Step 5:** commit: `feat(nav): desktop nav with counts, toggle, and account link`.

### Task 8: Phone tabs and More

Waits for design-system Task 9 (`TabBar`) on `main`, and the Task 1 approval.

**Files:** create `src/features/nav/phone-tabs.tsx`, `phone-tabs.module.css`, and `phone-tabs.test.tsx`. Modify `src/shell/app-frame.tsx`, `app-frame.module.css`, `app-frame-css.test.ts`, `src/shell/more-menu.tsx` (styles), `src/features/nav/dev/nav-lab.tsx`, `tests/gallery/nav.spec.ts`, `tests/e2e/nav.spec.ts`, and `index.ts`.

**Interfaces:**
- Consumes: `TabBar` from `@/ui`; `tabItems`, `MORE_ITEMS`, `isCurrent` (Task 4); `MoreMenu` (Task 5).
- Produces:

```ts
function PhoneTabList(props: { items: readonly NavItem[]; pathname: string }): JSX.Element;   // TabBar with current computed, MoreMenu as trailing
function PhoneTabs(): JSX.Element;                                                          // 'use client', connected
```

- Adopt `TabBar` as design-system Task 9 describes: `AppFrame` keeps `<nav aria-label="Tabs">`, passes `<MoreMenu>` as `trailing`, removes its own `.tabs > ul` rule and the `padding-block-end` on `.tabs`, defines `--tabbar-h` on `.frame`, and sets `.content`'s `padding-block-end` to `var(--tabbar-h)`.
- The open More list: a `--card` panel with a `--line` border and `--radius-pop`, above the bar at the right edge, `max-block-size: calc(100dvh - var(--tabbar-h) - 16px)` with its own scroll, links at least `--tap-min` tall, and a `z-index` above the Resume bar (Task 11). The summary styled as a tab, with the current tab style when `aria-current="true"`.

- [ ] **Step 1: Write the failing tests.**
  - `app-frame-css.test.ts`: `.frame` defines `--tabbar-h`; `.content`'s `padding-block-end` is `var(--tabbar-h)`; no `.tabs > ul` block exists; `.tabs` has no `padding-block-end`; the existing inset tests still pass.
  - `phone-tabs.test.tsx` (happy-dom): 5 cells; `aria-current="page"` on Review at `/review/x`; the More summary is the fifth cell.
  - `tests/e2e/nav.spec.ts` (phone projects): the tab list's computed background isn't `rgba(0, 0, 0, 0)` (the "no background" gap); `<main>`'s computed `padding-bottom` is at least the tab list's height; tab links have a transparent `-webkit-tap-highlight-color`.
  - `tests/gallery/nav.spec.ts` (phone projects, the lab renders `PhoneTabList` in `<nav aria-label="Tabs demo">`): with `facts=full`, the Review tab's name includes `7`; More opens with 7 links, each at least 44px tall; Review focus 4: with the root font size at 200%, the open list's top is at least 0, its bottom is above the bar, and it scrolls (`scrollHeight > clientHeight`).
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/shell src/features/nav && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- nav && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test nav routes`. Expected: FAIL.
- [ ] **Step 3:** implement and adopt `TabBar` in the frame.
- [ ] **Step 4:** run the same command. Expected: PASS.
- [ ] **Step 5:** commit: `feat(nav): phone tab bar with counts and the More tab`.

### Task 9: Lesson popover

Waits for design-system Tasks 3 and 5 on `main`.

**Notes from the Task 2 and 3 reviews:** `popoverContent` returns `body: ''` for a lesson with no summary and no concepts (the spec has no fallback copy), so the renderer must skip an empty body, not draw an empty paragraph. `useLessonSteps` needs a stable lookup (a module constant or memoized), so create `contentSteps(...)` once at module scope.

**Files:** create `src/features/path/popover/lesson-popover.tsx`, `lesson-popover.module.css`, `use-path-popover.ts`, `lesson-popover.test.tsx`, and `use-path-popover.test.tsx`. Modify `index.ts`.

**Interfaces:**
- Consumes: `Popover`, `PopoverCloseReason`, `ButtonLink`, `Kicker` from `@/ui`; `popoverContent`, `NextReviewLookup` (Task 2); `useLessonSteps`, `stepPosition`, `StepsLookup` (Task 3).
- Produces:

```ts
function LessonPopoverBody(props: { content: PopoverContent }): JSX.Element;   // Kicker (accent), <h2> title at --text-h3, body at --text-sm in --muted, actions in a wrapping row
interface OpenPopover { lessonId: string; anchor: HTMLButtonElement }
function usePathPopover(): {
  open: OpenPopover | null;
  select: (lessonId: string, anchor: HTMLButtonElement) => void;   // the same lesson again closes it
  close: (reason: PopoverCloseReason) => void;
};
interface PathPopoverProps {
  open: OpenPopover | null;
  model: PathModel;
  lessons: ViewResult<'lessons'>;
  content: Pick<ContentApi, 'getLesson'>;
  steps: StepsLookup;
  nextReview: NextReviewLookup;
  today: string;
  onClose: (reason: PopoverCloseReason) => void;
}
function PathPopover(props: PathPopoverProps): JSX.Element | null;
```

- `PathPopover` finds the open lesson and its unit in `model` (null when missing, Review focus 3), loads steps only when its state is `in-progress`, and renders `<Popover open anchor label={content.label} onClose>` around `LessonPopoverBody`. Actions are `ButtonLink`s with the action's variant, `size="md"`, and `aria-label` when set.

- [ ] **Step 1: Write the failing tests** (happy-dom, Popover API stubbed per Global constraints, plain `<button>` anchors):
  - `LessonPopoverBody`: the kicker, an `h2` with the title, the body, and links in action order with their hrefs and names.
  - `usePathPopover`: `select('a', btnA)` opens `a`; `select('a', btnA)` again closes; `select('b', btnB)` while `a` is open switches to `b`; `close('escape')` clears.
  - `PathPopover`: for an in-progress lesson, the lookup is called once with its ID and the body becomes `Step 6 of 9. Your place is saved.` after it resolves; for a built lesson the lookup is never called; a rejecting lookup gives `Your place is saved.` (Review focus 1); an open lesson missing from the model renders nothing and doesn't throw; re-rendering with a model where that lesson is built shows `Level 1 of 3` on the same anchor.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/path/popover`. Expected: FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** run the same command and `npm run lint` (prefixed). Expected: PASS.
- [ ] **Step 5:** commit: `feat(path): lesson popover from derived state`.

### Task 10: Popover on the path

**Known (Task 10 review):** the desktop gallery check "a theme switch keeps the popover open and in place" is `test.fixme` because dark mode makes the top island about 57px taller and Chromium's scroll anchoring then moves the page. It applies at phone widths only. Not a user problem: the theme toggle is in the nav, and clicking it is an outside click that closes the popover. Still to add: a gallery test that an outside click on the path home closes the popover.

Waits for islands Tasks 6 to 8 on this branch (with their `main` dependencies), and Task 9.

**Files:** create `src/features/path/path-home-screen.tsx`, `path-home-screen.test.tsx`, and `tests/gallery/path-popover.spec.ts`. Modify `island.tsx`, `path-home.tsx`, `path-home.module.css`, `dev/path-lab.tsx`, and `index.ts`.

**Interfaces:**
- Consumes: `Island`, `PathHome` (islands Tasks 6 and 7); Task 9.
- Produces (islands props, extended):
  - `IslandProps` adds `openLessonId?: string | null` and `popover?: ReactNode`. Every building button gets `aria-haspopup="dialog"` and `aria-expanded={lesson.id === openLessonId}`, and `popover` renders right after the open lesson's button. The section gets `data-open="true"` when one of its lessons is open.
  - `PathHome` props add `openLessonId` and `popover`, passed to the island that holds the lesson.
- Produces:

```ts
interface PathScreenProps {
  model: PathModel;
  lessons: ViewResult<'lessons'>;
  content: Pick<ContentApi, 'getLesson' | 'catalog'>;
  steps: StepsLookup;
  nextReview: NextReviewLookup;
  today: string;
  facts: NavFacts;                                  // used from Task 11
  heading?: boolean;                                // Task 11: the phone header logo is the page h1
  onSelectLesson?: (lessonId: string) => void;      // the lab's spy
}
function PathHomeScreen(props: PathScreenProps): JSX.Element;
```

- `path-home.module.css`: `section[data-open="true"] { position: relative; z-index: 1 }`.
- The lab page renders `PathHomeScreen` (keeping `data-selected` through `onSelectLesson`), with `today=2026-01-02`, a fake `StepsLookup` (9 steps for every lesson), a fake `NextReviewLookup` (`2026-01-05` for built lessons), and new parameters: `live=1` exposes `window.__pathLab = { setState(lessonId, state), remove(lessonId) }`, which rebuild the model.

- [ ] **Step 1: Write the failing tests.**
  - `path-home-screen.test.tsx` (happy-dom, engine stubs as in islands Task 7): clicking a building opens a dialog named by its lesson title, sets `aria-expanded="true"` on it and `data-open` on its section; the dialog is the next sibling of that button; clicking it again closes it.
  - `tests/gallery/path-popover.spec.ts` (all projects, `fixture=states`):
    - Each `data-state` (`not-started`, `in-progress`, `built`, `due`): clicking one opens the dialog with the Task 2 kicker and the exact action hrefs.
    - Keyboard: focus the first building and press Enter: the dialog opens, its first action is focused, and `window.scrollY` doesn't change. Esc: it closes and the building is focused. Enter again, then Tab past the last action: it closes and the next building in DOM order is focused.
    - The open section's computed `z-index` is above its neighbors'.
    - Scrolling 30px leaves it open; 50px in total closes it.
    - Phone projects: for the rightmost building on a `--zig: 1` island, the dialog's box is within 12px of both viewport edges.
    - Review focus 3 (`live=1`): with an in-progress popover open, `setState(id, 'built')` changes the body to `Next review in 3 days.`, the dialog stays open, and the building button is the same element (a handle taken before is still `isConnected`). Switching `data-theme` while open keeps it open within 2px of its old top. `remove(id)` removes the dialog and logs no error.
    - Review focus 4 (phone projects, `fixture=long`): the dialog is inside the viewport and its text doesn't overflow (`scrollWidth <= clientWidth`), also with the root font size at 200%.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/path && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- path`. Expected: FAIL.
- [ ] **Step 3:** implement. The islands' own gallery tests (`path.spec.ts`) must still pass.
- [ ] **Step 4:** run the same command. Expected: PASS.
- [ ] **Step 5:** commit: `feat(path): building popovers on the path home`.

### Task 11: Phone header, daily card, and Resume bar

**Built trimmed (the lead's ruling, MVP has no streak, review, or daily):** `PhoneHeader` (logo as the page h1, compact toggle, streak markup only when a streak exists) and `PathResumeBar`; no `DailyCard`. The h1 moved from `app/(learn)/page.tsx` into the header, and the route draws the header alone until the store answers so the server page always has its h1. **Known (Task 11 review):** the header remounts once when the store answers (the route's early return and `PathHomeScreen` have different root types), which would drop focus on the toggle only if it was pressed within that instant; and in the installed app the sticky header's top padding adds the notch inset on top of the frame's own at scroll position 0. Both are cosmetic, left for the motion pass. The daily card and streak arrive with Milestone 2.

Waits for design-system Tasks 3 and 9 on `main`, the Task 1 approval, and Task 10.

**Files:** create `src/features/path/screen/phone-header.tsx`, `daily-card.tsx`, `path-resume-bar.tsx`, `screen.module.css`, `screen.test.tsx`, and `tests/gallery/path-screen.spec.ts`. Modify `path-home-screen.tsx`, `dev/path-lab.tsx` (`facts=empty|mvp|full|done|long`, from Task 4's fixtures; `done` is `FULL_FACTS` with the daily quiz taken, 6 of 7), and `index.ts`.

**Interfaces:**
- Consumes: `ResumeBar`, `Card` from `@/ui`; `ThemeToggle` (Task 6); `resumeTarget`, `resumeCopy` (Task 3); `dailyLine` (Task 4); `useLessonSteps`, `stepPosition` (Task 3).
- Produces:

```ts
function PhoneHeader(props: { streak: number | null; daily: DailyFact | null; heading?: boolean }): JSX.Element;   // the sticky row (logo as h1 when heading, streak, compact toggle), then the DailyCard outside the sticky row, so it scrolls away
function DailyCard(props: { daily: DailyFact | null }): JSX.Element | null;                                      // one link to /daily named by dailyLine
function PathResumeBar(props: { target: ResumeTarget | null; lastStepId: string | null; steps: StepsLookup }): JSX.Element | null;
```

- Streak markup: `<p><span class="visually-hidden">Streak: </span><b>12</b> days</p>`, left out when null.
- Layout per Decisions: under 900px the header's logo row is sticky (above the islands, below the top layer; the daily card is not sticky and scrolls away) and the Resume bar fixed at `inset-block-end: calc(var(--tabbar-h) + 10px)`, `inset-inline: 12px`. At 900px and wider, the header's logo row is visually hidden (the h1 stays in the document), and the daily card and Resume bar aren't shown.

- [ ] **Step 1: Write the failing tests.**
  - `screen.test.tsx` (happy-dom): `PhoneHeader` renders an `h1` only when `heading`; streak text `Streak: 12 days` with 12 and no streak element with null. `DailyCard` is a link to `/daily` named `Daily quiz · 7 questions`, or `Done today, 6 of 7`, and renders nothing for null. `PathResumeBar` is named `Resume <title>, step 6 of 9` once steps resolve, `Resume <title>` while they load or fail, and renders nothing for a null target.
  - `tests/gallery/path-screen.spec.ts` (phone projects): with `facts=full`, the header shows the streak and toggles the theme, the daily card links to `/daily`, and with `facts=mvp` neither the streak nor the daily card exists. With an in-progress lesson in `states`, the Resume bar links to that lesson; with every lesson built (`fixture=built`, add it to the lab), there is no Resume bar. The bar's bottom is above the tab bar's top. At the bottom of the page, the first unit's label is above the bar. With More open, `elementFromPoint` at the More list's center is inside the list (above the bar). Review focus 4: with `fixture=long`, the bar's title is cut (`scrollWidth > clientWidth`) and the bar is at most `innerWidth - 24` wide; at 200% root font size, `scrollWidth <= innerWidth`. The bar has a transparent tap highlight.
  - Desktop projects: the daily card and Resume bar aren't visible; the page has one `h1`.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/path/screen && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- path-screen`. Expected: FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** run the same command. Expected: PASS.
- [ ] **Step 5:** commit: `feat(path): phone header, daily card, and Resume bar`.

### Task 12: Right panel

**Built trimmed (the lead's ruling, MVP set only):** `TodayPanel` draws each card only when its data exists, so with the MVP facts it shows Up next and course progress, plus the cheat sheet card once its count is above 0. The `@screenshot` spec `path-screen-screenshots.spec.ts` is not written; the `path-states` baselines come from the path screenshots spec (it now also hides the fixed Resume bar). **Known (Task 12 review, minor):** each card is a named region inside the `Today` aside, which adds nested landmarks; a streak of 0 would show "0 day streak" (the header does the same); one gallery selector assumes `data-here` is on an ancestor of the in-progress building.

Waits for design-system Tasks 7 and 9 on `main`, the Task 1 approval, and Task 11.

**Files:** create `src/features/path/screen/today-panel.tsx`, `today-panel.test.tsx`, and `tests/gallery/path-screen-screenshots.spec.ts`. Modify `path-home-screen.tsx`, `screen.module.css`, `tests/gallery/path-screen.spec.ts`, and `index.ts`.

**Interfaces:**
- Consumes: `Card`, `StepProgress`, `ProgressBar`, `ButtonLink`, `Kicker` from `@/ui`; `courseCard`, `upNextCard`, `reviewCard`, `dailyLine`, `ruleLine` (Task 4); `resumeTarget` (Task 3).
- Produces: `TodayPanel(props: { model: PathModel; target: ResumeTarget | null; lessons: ViewResult<'lessons'>; facts: NavFacts; steps: StepsLookup; pathTitle: string }): JSX.Element`, an `<aside aria-label="Today">` with, in order and each only when its data exists: the streak (a link to `/progress` named `12 day streak`), the daily card, Up next (a `hot` Card with `StepProgress size="card"` labeled `Lesson progress` when bars exist), review, course progress (`ProgressBar` labeled `Course progress`), and the cheat sheet card (a link to `/cheat-sheet`).
- `PathHomeScreen` at 900px and wider: the grid from Decisions, with the panel sticky.

- [ ] **Step 1: Write the failing tests.**
  - `today-panel.test.tsx` (happy-dom): with `FULL_FACTS` and an in-progress lesson, the six cards in order with their copy, 9 step segments with `aria-current="step"` on the sixth, and `aria-valuenow` and `aria-valuemax` equal to the course's built and total. With `MVP_FACTS`, only Up next and course progress (no streak, daily, review, or cheat sheet card, and no `[data-count]`), and the panel's text doesn't match `/null|undefined|NaN/` (Review focus 5). With every lesson built, no Up next card. A review set of `[]` shows `Nothing due` and no link.
  - `tests/gallery/path-screen.spec.ts` (desktop projects):
    - Acceptance: with `fixture=states&facts=full`, the Up next title equals the title of the in-progress building on `[data-here="true"]`, and the review card's number equals the count of `[data-state="due"]` buildings (in the path lab, `facts=full` replaces `reviewDue` with the lab model's due lessons, so the path and the card read one due set).
    - Review focus 2: at 900 by 800 and 1280 by 800, `scrollWidth <= innerWidth` with the `states` fixture, and the panel is 220px and 300px wide.
    - The panel scrolls on its own at 900 by 600 with `facts=long`.
  - `path-screen-screenshots.spec.ts`, tagged `@screenshot` (CI only): `facts=full` and `facts=mvp` in all 6 projects, plus one with an in-progress popover open.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/path/screen && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- path-screen`. Expected: FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** run the same command, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run verify`. Expected: PASS (screenshots skipped locally).
- [ ] **Step 5:** compare the lab pages with `15-navigation.html` side by side with Playwright MCP at 360, 900, and 1280 wide in both themes (screenshots to `/tmp/swk-shots/navigation/`). List any difference here. Anything not in the approved mockup goes back to the user before it ships.
- [ ] **Step 6:** tick Tasks 7 to 12, update the progress files in step, and commit with the tracker: `feat(path): right panel with today's cards`. Harvest the baselines from CI as the design-system plan describes, then open the Phase B PR (or add to the islands Phase B PR).

### Task 13: The real route

Waits for islands Task 10 (and so content-format Task 10). Step 5 waits for app-shell Task 5 (offline).

**Files:** create `src/features/path/use-today.ts`, `use-today.test.tsx`, and `tests/e2e/path-screen.spec.ts`. Modify `path-home-route.tsx`, `use-path-model.ts`, `use-path-model.test.tsx`, `app/(learn)/page.tsx`, `tests/e2e/offline.spec.ts`, and every `@/content/types` or `@/content/api` import outside tests in this doc's files (switch to `@/content`).

**Interfaces:**
- Produces: `usePathData(content?: PathContent, mastery?: MasteryLookup): { model: PathModel; lessons: ViewResult<'lessons'> } | undefined`, one `useView('lessons')` for both, so the islands, the popover, the Resume bar, and the panel always read the same result. `usePathModel` stays as `usePathData(...)?.model`.
- Produces: `useToday(): string` ('use client'), `localDay(Date.now())` through `useSyncExternalStore`, re-read on `visibilitychange` and every 60 seconds; `''` on the server (`relativeDay` then returns null and the fallback body shows).
- `PathHomeRoute` renders `<PathHomeScreen heading model lessons content={content} steps={contentSteps(content)} nextReview={noNextReview} today={useToday()} facts={useNavFacts()} />`. `app/(learn)/page.tsx` renders only `<PathHomeRoute />`, since the h1 is now in the header. While the data is undefined, the route renders only the header (so the h1 is always there). `routes.spec.ts` checks that the `h1` is visible; the visually hidden pattern keeps a 1px box, which Playwright counts as visible. If the desktop projects still fail there, change only the `/` case to `toBeAttached` and record it here.

- [ ] **Step 1: Write the failing tests.**
  - `use-path-model.test.tsx`: `usePathData` returns the model and the same `lessons` object it was built from.
  - `use-today.test.tsx`: returns `localDay(now)`; after the fake clock passes midnight and a `visibilitychange`, it returns the new day.
  - `tests/e2e/path-screen.spec.ts` (production build, every project; steps read from the generated `src/content/generated/lessons/collisions-and-load-factor.ts`):
    - `/` has one `h1`. With no events, the `collisions-and-load-factor` popover's actions are `Start` to `/learn/data-structures/hash-maps/collisions-and-load-factor` and `Already know this?` to `/diagnostic/data-structures/hash-maps`; clicking Start shows the lesson route's `h1`.
    - After appending `lesson.step` with the sixth step's ID through `window.__swkStore.append`: the popover reads `Step 6 of 9. Your place is saved.`, the phone Resume bar is named `Resume Collisions and load factor, step 6 of 9`, and the desktop Up next card shows `Resume · step 6` with the sixth segment current. Its links go to the lesson route.
    - After `lesson.done`: the popover reads `Level 1 of 3` and `Built. Practice it any time.`, with Practice to the lesson route. After `lesson.done` for every lesson in the generated catalog, there is no Resume bar and no Up next card (Review focus 2 of the islands plan).
    - An event appended in a second tab of the same context updates this tab's open popover the same way.
    - At 900 by 800 (Chromium desktop): `scrollWidth <= innerWidth` on `/`.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/path && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test path-screen routes nav`. Expected: FAIL.
- [ ] **Step 3:** implement, and switch the content imports to `@/content`.
- [ ] **Step 4:** run the same command. Expected: PASS.
- [ ] **Step 5 (after app-shell Task 5):** add to `offline.spec.ts` (Chromium): after one online visit to `/` and `PRECACHE_DONE`, append the step event, go offline, and reload: the popover shows `Step 6 of 9`, and its Resume link opens the lesson route's `h1`.
- [ ] **Step 6:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run verify`. Expected: PASS. Commit: `feat(path): popovers, Resume bar, and panel on the real path home`.

### Task 14: Motion pass and phone check

Waits for design-system Task 12 (motion tokens, and the `pop-` presets wired into `Popover`), which waits for the user's motion approval in design-system Task 11.

**Files:** modify what the pass turns up; create `tests/gallery/nav-motion.spec.ts`.

- [ ] **Step 1:** run `find-animation-opportunities` on `src/features/nav`, `src/features/path/popover`, and `src/features/path/screen`, and settle what it finds, using motion tokens only. Tabs, nav links, the More summary, and the toggle stay still. The Resume bar press follows the Task 1 approval.
- [ ] **Step 2: Write the tests** in `nav-motion.spec.ts`, tagged `@motion`, against the lab pages:
  - Opening a popover starts exactly one Animation on the dialog, with keyframes on `transform` and `opacity` only, and a `transform-origin` x within 1px of the building's center measured from the dialog's left edge.
  - With `reducedMotion: 'reduce'`, the same open animates `opacity` only.
  - Esc 60ms after opening: one Animation with `playbackRate < 0`, the dialog closed within `motion.duration.base + 100`ms, and focus on the building.
  - A tab tap, opening More, and the theme toggle start no Animation (`document.getAnimations()` is empty after each).
- [ ] **Step 3:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- nav-motion`, with and without reduced motion. Expected: PASS.
- [ ] **Step 4 (at the MVP):** on an iPhone (Safari and the installed app) and a mid-range Android phone, against the first Vercel preview: open and close popovers near both edges, tap through the tabs and More, use the Resume bar, and switch themes, with reduced motion on and off. Record any flash, jank, or overlap here.
- [ ] **Step 5:** tick Tasks 13 and 14, update the progress files in step (with the islands Phase C, tick "The path home on `main`"), and commit with the tracker: `polish(path): popover and nav motion pass`. Open the Phase C PR.

### Task 15: Facts from Lessons and Accounts

Each source waits for its view (or endpoint) on `main`. Before each, ask the lead for the view's name and result shape. Each source is its own small PR.

| Fact | Source | Expected by |
| --- | --- | --- |
| `cheatSheet` | the cheat sheet view (cheat-sheet-and-faq); the latest rule's text comes from content | the MVP |
| `reviewDue` and the `NextReviewLookup` | the review-and-mastery view (the same view as islands Task 11) | Milestone 2 |
| `streak` | the streak view | Milestone 2 |
| `daily` | the daily-quiz view | Milestone 2 |
| `username` | accounts (`GET /api/account/me` state, read the way accounts exposes it) | Milestone 3 |

**Files:** modify `src/features/nav/use-nav-facts.ts`, `src/features/nav/facts.ts` (one `from<Source>(result)` mapper per source), `use-nav-facts.test.tsx` (create with the first source), `facts.test.ts`, and for `reviewDue` also `path-home-route.tsx` (pass a real `NextReviewLookup`).

For each source:
- [ ] **Step 1: Write the failing tests:** the mapper turns a fixture result (run through `runView` with `ev` events) into the `NavFacts` field; `useNavFacts` (with `useView` mocked) returns it, and still returns null for that field while the view is undefined; for `reviewDue`, one assertion that the path's due buildings, the Review count, and the panel's review card come from the same due set.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/nav`. Expected: FAIL.
- [ ] **Step 3:** implement the mapper and read the view with `useView` in `useNavFacts`.
- [ ] **Step 4:** run the same command, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run verify`, with an e2e case in `path-screen.spec.ts` that appends the source's events and checks the badge or card. Expected: PASS.
- [ ] **Step 5:** tick the source in the Tracker and commit: `feat(nav): <fact> from the <source> view`.

## Tracker

- [x] Task 1: Navigation mockup (user approval)
  - [x] Step 1: Build `15-navigation.html`
  - [x] Step 2: Check at 360, 900, and 1280 wide, both themes
  - [x] Step 3 (user): Approved by the lead as proxy (2026-12-16)
  - [x] Step 4: Decisions updated with the approved values
- [x] Task 2: Popover copy and routes
  - [x] Step 1: Failing tests
  - [x] Step 2: Seen failing
  - [x] Step 3: Implemented
  - [x] Step 4: Passing, lint and typecheck
  - [x] Step 5: Committed
- [x] Task 3: Steps and Resume copy
  - [x] Step 1: Failing tests
  - [x] Step 2: Seen failing
  - [x] Step 3: Implemented
  - [x] Step 4: Passing
  - [x] Step 5: Committed
- [x] Task 4: Nav facts and panel copy
  - [x] Step 1: Failing tests
  - [x] Step 2: Seen failing
  - [x] Step 3: Implemented, frame on shared items
  - [x] Step 4: Passing, routes suite unchanged
  - [x] Step 5: Committed
- [x] Task 5: More tab behavior
  - [x] Step 1: Failing tests
  - [x] Step 2: Seen failing
  - [x] Step 3: Implemented
  - [x] Step 4: Passing in all 6 projects
  - [x] Step 5: Committed
- [x] Task 6: Theme toggle (Phase A PR)
  - [x] Step 1: Failing tests
  - [x] Step 2: Seen failing
  - [x] Step 3: Implemented, in the Main nav
  - [x] Step 4: Passing, `verify` passes
  - [x] Step 5: Tracker committed, PR opened, lead told
- [x] Task 7: Desktop nav (waits for design-system Tasks 1 and 2, Task 1 approval)
  - [x] Step 1: Failing tests
  - [x] Step 2: Seen failing
  - [x] Step 3: Implemented, lab page added
  - [x] Step 4: Passing
  - [x] Step 5: Committed
- [x] Task 8: Phone tabs and More (waits for design-system Task 9, Task 1 approval)
  - [x] Step 1: Failing tests
  - [x] Step 2: Seen failing
  - [x] Step 3: Implemented, `TabBar` adopted
  - [x] Step 4: Passing
  - [x] Step 5: Committed
- [x] Task 9: Lesson popover (waits for design-system Tasks 3 and 5)
  - [x] Step 1: Failing tests
  - [x] Step 2: Seen failing
  - [x] Step 3: Implemented
  - [x] Step 4: Passing, lint
  - [x] Step 5: Committed
- [x] Task 10: Popover on the path (waits for islands Tasks 6 to 8)
  - [x] Step 1: Failing tests
  - [x] Step 2: Seen failing
  - [x] Step 3: Implemented, islands suites still pass
  - [x] Step 4: Passing
  - [x] Step 5: Committed
- [x] Task 11: Phone header, daily card, Resume bar
  - [x] Step 1: Failing tests
  - [x] Step 2: Seen failing
  - [x] Step 3: Implemented
  - [x] Step 4: Passing
  - [x] Step 5: Committed
- [x] Task 12: Right panel (Phase B PR)
  - [x] Step 1: Failing tests
  - [x] Step 2: Seen failing
  - [x] Step 3: Implemented
  - [x] Step 4: Passing, `verify` passes
  - [x] Step 5: Compared with the mockup
  - [x] Step 6: Tracker committed, baselines harvested, PR opened
- [ ] Task 13: The real route (waits for islands Task 10 and content-format Task 10)
  - [ ] Step 1: Failing tests
  - [ ] Step 2: Seen failing
  - [ ] Step 3: Implemented, content imports switched
  - [ ] Step 4: Passing
  - [ ] Step 5: Offline check (waits for app-shell Task 5)
  - [ ] Step 6: `verify` passes, committed
- [ ] Task 14: Motion pass done (`find-animation-opportunities`, reduced motion checked; Phase C PR)
  - [ ] Step 1: Opportunities settled
  - [ ] Step 2: `@motion` tests written
  - [ ] Step 3: Passing with and without reduced motion
  - [ ] Step 4 (at the MVP): Phone check recorded
  - [ ] Step 5: Tracker committed, Phase C PR opened
- [ ] Task 15: Facts from Lessons and Accounts
  - [ ] Cheat sheet count and latest rule (the MVP)
  - [ ] Review due set and next review dates (Milestone 2)
  - [ ] Streak (Milestone 2)
  - [ ] Daily quiz (Milestone 2)
  - [ ] Username (Milestone 3)
