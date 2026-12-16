# Cheat sheet and FAQ

Part of **Lessons**. The saved rules of thumb, and the FAQ page that takes the place of an AI helper in v1.

## Spec

### Cheat sheet (needs a mockup first)

- Every rule of thumb the learner reaches is saved automatically (`heuristic.saved`).
- Rules are grouped by course and unit, each with a link back to its lesson.
- Search covers the rule text.
- The desktop side panel shows the latest saved rule. The nav shows the count.
- Rules in "how to spot it" form (from Core Patterns) are marked, because they're the ones worth rereading before a coding interview.
- Print view: a clean one-column layout for printing or saving as PDF. **(my call)**

### FAQ (needs a mockup first)

- Two sources:
  - **App questions** from `content/faq.yaml`: how progress is saved, what syncing does, what the streak counts, how review works, what happens on a missed day, and privacy.
  - **Lesson questions:** every lesson's common questions, grouped by course and unit, each linking to its lesson.
- Search covers questions and answers across both.
- A lesson question shows on the FAQ page as soon as the content ships, whether or not the learner has reached that lesson. **(my call)**

### Search

Client-side search over a small index built at build time and cached for offline use (for example MiniSearch). **(my call)**

## Acceptance

- Both pages work offline, and search answers within 100ms.
- Finishing a lesson's Rule of thumb step adds the rule to the cheat sheet, and the count updates.

## Motion

Kept minimal: search results update instantly, and expanding an answer opens smoothly (`animate`). Before the PR, run `find-animation-opportunities` on the feature and settle what it finds. Everything respects reduced motion (see the motion rules in `foundation/design-system`).

## Left to the builder

Search library, ranking, and highlighting.

## Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Scope:** the cheat sheet is the MVP (Milestone 1, Tasks 1 to 7). The FAQ is a later task group (Milestone 2, Tasks F1 to F5), outlined at the end and planned in detail from `main` when Milestone 2 starts.

**Goal:** a cheat sheet page that lists every rule of thumb the learner has reached, grouped by course and unit, searchable, with "how to spot it" rules marked, a clean print view, and the count and latest rule for Path home's nav and side panel.

**Architecture:**
- Which rules are saved comes from a new store view, `cheatSheet`, over `heuristic.saved` events.
- The rule text comes from a small rule index that the content build emits (like the FAQ index), so the page never loads whole lessons.
- A pure join drops saved IDs that content no longer has, so the count and the list always agree.
- Search is a tiny module of our own (fold case and accents, every word must match), which answers well under 100ms for hundreds of rules, so no library is needed for the cheat sheet. The FAQ decides on MiniSearch when it's planned.
- Print uses CSS only: rules hidden by a search are hidden on screen only, so printing always gives the full list.

**Tech stack:** as in puzzles-and-hints. No new dependencies.

**Spec:** this document, `docs/design/explorations/07-path.html` (the side panel's cheat sheet card and the nav count), `docs/content/content-format/content-format.md` (rule steps, `spot`, the FAQ index), `docs/foundation/local-store/local-store.md` (`heuristic.saved`), `docs/lessons/lesson-player/lesson-player.md` (the Rule step), `docs/path-home/popovers-and-navigation/popovers-and-navigation.md`, and `CLAUDE.md`.

**What it builds on:**
- On `main` now: the store, the `lessons` view, the content types, and design-system Tasks 1 to 10 (`Card`, `Kicker`, `Button`, the tokens, and the gallery build).
- Not on `main` yet: content-format Task 10 (`content` from `@/content`) for Task 6, lesson-player Tasks 7 and 13 (the Rule step and the real route) for Task 6's end-to-end case, app-shell Task 5 for the offline case, and design-system Task 12 for Task 7.

### Global constraints

Everything in the puzzles-and-hints Global constraints applies, plus:

- The cheat sheet lists only rules the learner has reached. A rule's place is its course, then unit, then lesson in path order, then its order in the lesson.
- Print styles use the system colors `Canvas` and `CanvasText`, not theme tokens, so a dark theme never prints dark pages. That passes the no-raw-colors check, because they are keywords, not literals.
- **Exact copy** is `CHEAT_COPY` in Task 5.

### Review focus

1. **The same rule saved twice** (two devices, a replay, two tabs): expected that it's listed once and counted once, dated by its first save. (Task 2 test)
2. **A saved rule that content later retired** (its lesson or rule step removed): expected that it's left out of the list, and the count matches the list. (Task 5 test)
3. **Odd search input** (`3/4`, `O(n)`, `[`, mixed case, accents, only spaces, or no match): expected no error, spaces treated as an empty search, and a plain "No rules match" line. (Task 4 test)
4. **Printing with a search active:** expected the full list in one column, with no nav, search box, or buttons. (Task 6 test)
5. **No rules saved yet:** expected a short empty state that links to the up-next lesson, instead of an empty page. (Task 5 test)

### File structure

```
src/store/views/cheat-sheet.ts            cheatSheet view (added to VIEWS)
src/content/types.ts, src/content/api.ts, src/content/build/emit.ts   (modified) RuleEntry and loadRules (Content's files)
src/features/search/search.ts             fold, queryTokens, matches, highlight
src/features/cheat-sheet/join.ts          SavedRuleEntry, joinSaved, groupRules
src/features/cheat-sheet/copy.ts          CHEAT_COPY
src/features/cheat-sheet/cheat-sheet-page.tsx   CheatSheetPage (+ .module.css, print styles)
src/features/cheat-sheet/cheat-sheet-card.tsx   CheatSheetCard (for Path home's side panel)
src/features/cheat-sheet/use-cheat-sheet.ts     useCheatSheetSummary
src/features/cheat-sheet/cheat-sheet-route.tsx  CheatSheetRoute
src/features/cheat-sheet/dev/cheat-sheet-lab.tsx, app/dev/cheat-sheet/page.gallery.tsx
app/(learn)/cheat-sheet/page.tsx          (modified; placeholder.tsx deleted)
tests/gallery/cheat-sheet-lab.spec.ts, tests/e2e/cheat-sheet.spec.ts
docs/design/explorations/22-cheat-sheet.html
```

### Task 1: Cheat sheet mockup (mockup approval needed)

**Files:** create `docs/design/explorations/22-cheat-sheet.html`.

- [x] **Step 1: Build the mockup** on the design-system Task 1 token values, in a phone frame (390 wide, with the phone tabs) and a desktop frame (with the left nav from `07-path.html`), with a light and dark switch:
  - the page: the title, the count, the search field, rules grouped under course and unit headings, each rule's text, a "How to spot it" marker (a label, not only a color), and a "From <lesson title>" link
  - a search in progress: matched words marked, and the "<n> rules match" line
  - no match, and the empty state with the up-next link
  - the print view (one column, no nav, search, or buttons, in system colors), shown in a print-preview frame
  - the side panel card and the nav count as in `07-path.html`, for reference (already approved there)
- [x] **Step 2 (user): Get the approval.** Approved by the lead as proxy (2026-12-16), with changes: "More" as the fifth phone tab is fine; drop the "Print or save as PDF" button and the desktop "Jump to" rail (not in the spec); show Core Patterns locked as in `07-path.html`. The mockup was edited to match. Task 5 may start.
- [x] **Step 3:** commit `docs(design): cheat sheet mockup`.

### Task 2: The `cheatSheet` view

**Files:** create `src/store/views/cheat-sheet.ts` and `src/store/views/cheat-sheet.test.ts`. Modify `src/store/views/index.ts`, `src/store/views/types.test.ts`, and `src/features/lesson/steps/rule-step.tsx` (lesson-player Task 7).

**Interfaces:**
- Consumes: `defineView`, `runView`, `ev`, `FIXTURE_CATALOG`, and `LessonIO.useView`.
- Produces (`VIEWS` gains `cheatSheetView`):

```ts
export interface SavedRule { ruleId: string; lesson: string; savedAt: number }
export interface CheatSheetView {
  rules: SavedRule[];         // one per ruleId, from its first heuristic.saved by (at, id), in that order
  latest: SavedRule | null;   // the most recent first save
}
export const cheatSheetView: ViewDef<'cheatSheet', CheatSheetView>;
```

- Events for lessons not in the catalog are skipped. The rule step skips its `heuristic.saved` when `cheatSheet.rules` already has the rule ID.

- [x] **Step 1: Write the failing tests** (node environment):
  - No events: `{ rules: [], latest: null }`.
  - `r1` saved at t1 by `dev-a` and again at t3 by `dev-b`, and `r2` at t2: `rules` is r1 (savedAt t1), then r2, and `latest` is r2.
  - A save for a lesson not in the catalog is skipped. A save hidden by a `reset` is gone.
  - In `types.test.ts`: `expectTypeOf<ViewResult<'cheatSheet'>>().toEqualTypeOf<CheatSheetView>()`.
  - In the lesson player's tests: entering `fx-rule` twice in two mounts appends one `heuristic.saved`.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/store/views src/features/lesson`. Expected: FAIL.
- [x] **Step 3:** implement, register, and update the rule step.
- [x] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: PASS.
- [x] **Step 5 (controller):** commit `feat(store): cheatSheet view of saved rules`.

### Task 3: The rule index in the content build

These files belong to Content. Ask the lead first: Content may prefer to land this from `feature/content`, and then this task only checks that it's there.

**Files:** modify `src/content/types.ts`, `src/content/api.ts`, `src/content/build/emit.ts`, `src/content/build/emit.test.ts`, and `src/content/api.test.ts`.

**Interfaces:**
- Produces:

```ts
export type RuleEntry = { id: Id; lessonId: Id; courseId: Id; unitId: Id; text: Inline; spot: boolean };
// ContentLoaders gains: rules: () => Promise<RuleEntry[]>   (path order, then step order)
// ContentApi gains:     loadRules(): Promise<RuleEntry[]>
```

- `emitContent` writes `rules.ts` (`const data: RuleEntry[] = JSON.parse(...)`, with the generated-file header), and `loaders.ts` gets `rules: () => import('./rules.ts').then((m) => m.default)`. It's one small chunk, so the service worker precaches it like the other generated modules.

- [x] **Step 1: Write the failing tests:** for a fixture bundle with two lessons, each with one rule step (one `spot: true`), the emitted `rules.ts` deep-equals the two entries in path order. `createContentApi(catalog, loaders).loadRules()` resolves to them. Existing fixtures get a `rules` loader.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/content/build/emit.test.ts src/content/api.test.ts`. Expected: FAIL.
- [x] **Step 3:** implement.
- [x] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: PASS.
- [x] **Step 5 (controller):** commit `feat(content): rule index for the cheat sheet`.

### Task 4: Search

The FAQ reuses this module.

**Files:** create `src/features/search/search.ts` and `src/features/search/search.test.ts`.

**Interfaces:**

```ts
export function fold(s: string): string;                              // lowercase, accents removed, same length as s
export function queryTokens(q: string): string[];                     // fold, split on whitespace, drop empty and repeated
export function matches(text: string, tokens: readonly string[]): boolean;   // every token is a substring of fold(text); [] matches all
export function highlight(text: string, tokens: readonly string[]): { text: string; hit: boolean }[];  // merged ranges over the original text
```

- `fold` maps one UTF-16 unit at a time (lowercase, then the first unit of its NFD form when that is one unit), so ranges found in the folded text line up with the original. No regular expressions are built from input.

- [x] **Step 1: Write the failing tests:**
  - `queryTokens('  Grow  the  ')` is `['grow', 'the']`, and `queryTokens('   ')` is `[]`.
  - `matches('More than about 3/4 full? Grow the table.', ['3/4', 'grow'])` is true, `['grow', 'tree']` is false, and `['[']` doesn't throw.
  - `matches('Café rules', ['cafe'])` is true, and `fold('Café').length` is 4.
  - `highlight('Grow the table', ['the', 'grow'])` is `[{ text: 'Grow', hit: true }, { text: ' ', hit: false }, { text: 'the', hit: true }, { text: ' table', hit: false }]`.
  - Speed: 1,000 rule texts of about 80 characters, 50 queries. The median query is under 10 ms (a tripwire for the 100ms target).
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/search`. Expected: FAIL.
- [x] **Step 3:** implement.
- [x] **Step 4:** run it again. Expected: PASS.
- [x] **Step 5 (controller):** commit `feat(search): small folded-text search`.

### Task 5: The cheat sheet page, card, and summary (needs Task 1 approved)

**Files:** create `src/features/cheat-sheet/join.ts`, `copy.ts`, `cheat-sheet-page.tsx`, `cheat-sheet-page.module.css`, `cheat-sheet-card.tsx`, `use-cheat-sheet.ts`, `join.test.ts`, and `cheat-sheet-page.test.tsx`.

**Interfaces:**
- Consumes: Tasks 2 to 4, `Catalog` from `@/content/types`, `inlineText` and `MdInline`, `lessonHref` (lesson-player Task 13, or define it here first if this lands earlier), and `Card`, `Kicker`, and `Button` from `@/ui`.
- Produces:

```ts
// join.ts
export type SavedRuleEntry = RuleEntry & { savedAt: number };
export function joinSaved(view: CheatSheetView, rules: readonly RuleEntry[]): SavedRuleEntry[];   // drops IDs content doesn't have; place order (Global constraints)
export function groupRules(entries: readonly SavedRuleEntry[], catalog: Catalog):
  { course: { id: string; title: string }; units: { unit: { id: string; title: string }; rules: SavedRuleEntry[] }[] }[];
// cheat-sheet-page.tsx
export function CheatSheetPage(props: {
  catalog: Catalog;
  rules: readonly RuleEntry[];
  saved: CheatSheetView;
  upNext: { title: string; href: string } | null;
}): JSX.Element;
// cheat-sheet-card.tsx (Path home places it in the side panel)
export function CheatSheetCard(props: { count: number; latest: SavedRuleEntry | null }): JSX.Element;
// use-cheat-sheet.ts (Path home uses it for the nav count and the card)
export function useCheatSheetSummary(): { count: number; latest: SavedRuleEntry | null } | undefined;   // undefined until both the view and the rule index load
export const CHEAT_COPY: { ... };   // the table below
```

| Key | Text |
| --- | --- |
| `title` | Cheat sheet |
| `count` | `<n> rule(s) saved` |
| `searchLabel` | Search your rules |
| `matchCount`, `noMatch` | `1 rule matches` or `<n> rules match` / `No rules match "<query>".` |
| `empty` | Rules of thumb you reach in lessons are saved here. |
| `emptyLink` | Start `<lesson title>` |
| `spot` | How to spot it |
| `from` | From `<lesson title>` |
| `print` | Print or save as PDF |
| card | Kicker "Cheat sheet", then `<n> rules saved. Latest: "<rule text>"` (from `07-path.html`) |

- **Page:** the `h1`, the count, a labelled `<input type="search">`, a "Print or save as PDF" button (`window.print()`), and one `<section>` per course with an `h2`, then an `h3` per unit, then a list. Each item shows the rule text (`MdInline`, or the `highlight` parts as plain text with `<mark>` while a search is active), the spot label when `spot`, and the "From" link to `lessonHref`. The search filters on `inlineText(text)`. Items, units, and courses that don't match get `data-filtered`, which hides them on screen only. An `aria-live="polite"` line gives `matchCount` or `noMatch`. With no saved rules, the page shows `empty` and the `emptyLink` to `upNext`.
- **Print** (`@media print`): one column, `Canvas` and `CanvasText`, every `data-filtered` item shown, and the search, buttons, and both app navs (`:global(nav[aria-label="Main"])`, `:global(nav[aria-label="Tabs"])`) hidden.

- [x] **Step 1: Write the failing tests:**
  - `joinSaved`: a saved ID missing from `rules` is dropped, and the order follows the place order, not `savedAt`.
  - `groupRules`: two units in one course give one course group with two unit groups, in catalog order.
  - Page: 3 saved rules in 2 units show 2 unit headings and "3 rules saved". The `spot` rule shows "How to spot it". Each "From" link has the lesson's href.
  - Typing "grow" leaves 1 item without `data-filtered`, wraps "Grow" in `<mark>`, and the live line reads "1 rule matches". Typing "zzz" reads `No rules match "zzz".` Only spaces show every rule.
  - A saved rule content doesn't have is left out, and the count reads 2 of the 2 shown.
  - No saved rules: the empty text and a link to `upNext.href`.
  - `CheatSheetCard` with 12 rules reads `12 rules saved. Latest: "More than about 3/4 full? Grow the table."`
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/cheat-sheet`. Expected: FAIL.
- [x] **Step 3:** implement, with the styles approved in `22-cheat-sheet.html`.
- [x] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run lint`. Expected: PASS.
- [x] **Step 5 (controller):** commit `feat(cheat-sheet): page, print view, side panel card, and summary`.

### Task 6: The route, the lab, and Playwright (needs content-format Task 10; the end-to-end case needs lesson-player Task 13; offline needs app-shell Task 5)

**Files:** create `src/features/cheat-sheet/cheat-sheet-route.tsx`, `dev/cheat-sheet-lab.tsx`, `app/dev/cheat-sheet/page.gallery.tsx`, `tests/gallery/cheat-sheet-lab.spec.ts`, and `tests/e2e/cheat-sheet.spec.ts`. Modify `app/(learn)/cheat-sheet/page.tsx` and `tests/e2e/no-gallery.spec.ts` (`/dev/cheat-sheet` is a 404 in the production build), and delete `app/(learn)/cheat-sheet/placeholder.tsx`.

**Interfaces:**
- Produces `CheatSheetRoute(): JSX.Element` ('use client'). It reads `content.catalog`, `content.loadRules()` through React `use()` on a cached promise, and the `cheatSheet` and `lessons` views (for `upNext`), and renders `CheatSheetPage`. The lab renders `CheatSheetPage` with 40 generated rules over 3 courses, so it can run before content-format Task 10.

- [ ] **Step 1: Write the failing e2e tests:**
  - **Lab** (`tests/gallery/cheat-sheet-lab.spec.ts`, all 6 projects):
    - **Search speed:** a `MutationObserver` in the page records the time from each `input` event to the list's next change. Typing "grow" one key at a time keeps every gap under 100ms.
    - **Print:** with "grow" typed, `page.emulateMedia({ media: 'print' })` shows all 40 rules in one column (every item's left edge is equal), and no nav, search field, or button is visible.
    - **Layout:** at 200% text on a phone, nothing scrolls sideways.
  - **Real route** (`tests/e2e/cheat-sheet.spec.ts`):
    - **Rule step to cheat sheet:** play the reference lesson to its Rule step, then open `/cheat-sheet`. The rule is listed with a "From Collisions and load factor" link, and `query('cheatSheet')` has 1 rule.
    - **Empty state** on a fresh profile, with a link to the up-next lesson.
    - **Offline** (in `offline.spec.ts`, after app-shell Task 5): with the network off, `/cheat-sheet` loads, lists the saved rule, and search works.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- cheat-sheet-lab && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test tests/e2e/cheat-sheet.spec.ts`. Expected: FAIL.
- [ ] **Step 3:** implement the route and the lab.
- [ ] **Step 4:** run it again, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run verify`. Expected: PASS.
- [ ] **Step 5 (controller):** commit `feat(cheat-sheet): route, lab, and Playwright`. Tell the lead that `useCheatSheetSummary` and `CheatSheetCard` are on the branch for Path home's nav count and side panel.

### Task 7: Motion pass (needs design-system Task 12)

Kept minimal by the spec: search results change instantly, with no motion.

- [x] **Step 1 (done 2026-12-16: nothing in `src/features/cheat-sheet` animates; search results change instantly and the print view has no motion, so there was nothing to apply or remove):** run `find-animation-opportunities` on `src/features/cheat-sheet`, settle each finding (apply it on `motion` tokens, or note why not here), and check reduced motion. Expected: nothing animates, or only an opacity fade on the empty state.
- [x] **Step 2 (controller):** commit any changes as `feat(cheat-sheet): motion pass`, and commit the tracker. This ends the cheat sheet MVP phase.

### FAQ (Milestone 2, a later task group)

Planned in detail when Milestone 2 starts, from `main` as it is then. The outline, so the MVP work leaves room for it:

- **F1: FAQ mockup** (mockup approval needed): `23-faq.html` (or the next free number). App questions, lesson questions grouped by course and unit, search, and expanding an answer.
- **F2: App questions in `content/faq.yaml`**, the six topics in the spec, in `FaqSchema` (`id`, `q`, `a`), written originally and fact-checked like lessons. The format is Content's. The words are Lessons'.
- **F3: The FAQ search index:** over `content.loadFaq()` (`FaqIndex` is already emitted). Decide then between `search.ts` (Task 4) and MiniSearch, by measuring 100ms on a mid-range phone with every lesson question in the index.
- **F4: The FAQ page** at `app/(learn)/faq/page.tsx`: both sources, a link to each lesson, lesson questions shown whether or not the lesson was reached, and `<details>` answers.
- **F5: Playwright and motion:** offline, search under 100ms, the answer expanding smoothly (`animate`), and reduced motion.

## Tracker

- [x] Task 1: Cheat sheet mockup (user approval) (approved by the lead as proxy, 2026-12-16, with changes)
- [x] Task 2: `cheatSheet` view
- [x] Task 3: Rule index in the content build (coordinate with Content)
- [x] Task 4: Search
- [x] Task 5: Page, print view, card, summary (Task 1 approval)
- [x] Task 6: Route, lab, Playwright (content-format Task 10; lesson-player Task 13; offline after app-shell Task 5) (the offline case is in tests/e2e/offline.spec.ts)
- [x] Task 7: Motion pass (design-system Task 12): nothing animates, by the spec
- [ ] F1 to F5: FAQ (Milestone 2, planned then)
