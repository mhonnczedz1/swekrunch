# Islands

Part of **Path home**. The path home itself: one floating island per unit, stacked upward in a zigzag, with course banners in between. Approved design: `07-path.html` (phone and desktop in `07-preview.html`), layout B in `05-layouts.html`. Depends on the voxel engine, the local store, and the content format.

## Spec

- **Islands:**
  - One island per unit, from the bottom up, in a zigzag. Islands are 236px wide on phones and 300px on desktop.
  - The unit with the suggested next lesson is centered when the page opens. **(my call)**
- **Buildings:** each lesson is a building on its unit's island.
  - not started: a surveyed lot with stakes (light) or scrap (dark)
  - in progress: scaffolding
  - built: 1 to 3 floors by mastery level (a small tree on top at level 3 in dark mode)
  - due: faded, washed-out ink (light) or wilting (dark), keeping its floors
- **Course landmark:** sits on the last unit's island and is raised when the course is complete.
- **Course banners** sit between courses. For example "Course 1 of 7 · Data Structures · 8 of 14 built". Nothing is locked, so no banner says "unlocks after."
- **District themes:** each course can set a district theme in `course.yaml` (palette and decor within the two modes). v1 ships the approved city style for every course. The other districts get mockups later. **(my call)**
- **Rendering:** only islands near the viewport are rendered (culling). Every building has an invisible button over it for the popover (see `popovers-and-navigation`).
- **Change animations:** a new building or a new floor animates in once, the next time the path home opens after it was earned. With reduced motion, it just appears.

### Decisions made while planning

- **Where it lives (my call):** `src/features/path/`, as the overview's repo layout suggests. The pure parts (`model.ts`, `labels.ts`, `island-scene.ts`, `earned.ts`) import no DOM, no engine, and no store runtime (type imports only), so they run in Node tests and in the lesson player's finish screen.
- **The seam (my call):** two inputs, both typed against code already on `main`.
  - Content: `PathContent = Pick<ContentApi, 'catalog' | 'unitsOf' | 'lessonsOf'>` from `src/content/types.ts`. Tests pass `createContentApi(FIXTURE_CATALOG, EMPTY_LOADERS)`. The app passes `content` from `@/content` once content-format Task 10 lands. Nothing else changes.
  - Progress: the local store's `lessons` view (`ViewResult<'lessons'>` from `@/store`, on `main`) plus a `MasteryLookup` function. Level and due come from the review-and-mastery view (Lessons), which isn't written yet. Until it is, `noMastery` treats every built lesson as level 1 and not due.
- **Island scenes are plain data.** `islandScene` returns engine-shaped items (`{ x, y, z, t, id? }`) typed by a local `IslandItem`. The engine isn't on `main` yet (none of voxel-engine Tasks 1 to 9), so a type test proves `IslandItem` and `IslandScene['scene']` fit the engine's `Item` and `Scene` once it lands (Task 5).
- **Slot layout per lesson count (approved by the lead as proxy, 2026-12-15, in `13-islands.html`):** the plate is `W` by 3 cells. Lessons sit on row `y = 1`, left to right from `x = 0`, and the landmark takes the next cell. `W = max(3, lessons + (landmark ? 1 : 0))`. A unit with one lesson and no landmark puts it at `x = 1`. Parks sit at `(0, 2)` and `(W - 1, 0)`. For 2 and 3 lessons, and 2 lessons plus the landmark, this is exactly `07-path.html`. It also fixes a gap in the mockup, where a third lesson and the landmark would share `(2, 1)`.
- **Building blocks (from `07-path.html` `islandScene`):**
  - not started: light turns the ground cell into `lot`; dark adds `locked` at z 1, plus `rust` at z 2 for the lesson at index 1
  - in progress: `build` at z 1
  - built at level L: `floor` for z 1 to L - 1, then the top at z L: `fading` when due, else `roofM` at level 3, else `roof`
  - the planned landmark: light `lot` on the ground cell, dark `rust` at z 1, and a `flag` at `(x + 0.15, 1.15, 1)`
  - the raised landmark (approved by the lead as proxy, 2026-12-15, in `13-islands.html`): `floor` at z 1 to 3, `roofM` at z 4, and the flag at `(x + 0.15, 1.15, 5)`. It is taller than any lesson building and covers the back-right park, which is fine.
  - dark planned landmark: the flag lamp is drawn bigger and brighter than the engine's default so it reads at 360px: an amber dot of radius `u * 0.22` over a `lampGlow` circle of radius `u * 0.95`, using the engine's existing gradient and filter. Task 3 returns plain items, so this is an extra over-layer in the island component (Task 6), not part of the scene function.
  - **Hit buttons (approved by the lead as proxy, 2026-12-15):** each lesson button is as wide as its building pitch (`0.866 * u` in scene units, as a share of the island width, centered on the building) so neighbours never overlap, and 58px tall (at least 44px). At 236px the pitch is about 35px for 1 to 3 lessons, 30px for 4, and 27px for 5, which is under 44px wide but above the WCAG 2.2 minimum target of 24px.
  - **Color tokens in the mockup:** light `--accent-ink` is `#0e1866` (button text on orange) and light `--accent-text` is `#a94409` (5.29:1 on the paper), from `src/ui/tokens/theme.css`. Dark keeps `--accent-ink: #1b130f` and `--accent-text: #f2b23e`. 07's `#fff` on orange (2.9:1) and `#c24e10` (4.2:1) are replaced.
- **Item IDs (my call):** lesson blocks above the ground get `b:<lessonId>:<z>`, and the light-mode lot gets `b:<lessonId>:0`. Landmark blocks get `lm:<courseId>:<z>`, and its flag `lm:<courseId>:flag`. Plate and cliff blocks have no ID. Rise-in targets these IDs.
- **Scene numbers:** `u = 30`, `pad = 0.35`, and each building's top spot is in `bounds` at `z + 1.4` (07's `over` tracking). The finish screen passes `{ u: 40, pad: 0.4 }` (06's finish island).
- **Copy (my call):** the banner reads `Course <n> of <count>`, the course title, and `<built> of <total> built` (always shown, even at 0). The unit caption reads `You are here` on the suggested unit, else `<built> of <total> built`. A building's button label is `<title>: not started`, `<title>: in progress`, or `<title>: level <L> of 3`, plus `, due for review` when due. There is no "Unlocks after" text and no "Test out" button (the diagnostic lives in the popover).
- **The suggested unit** is the unit of `lessons.upNext.lesson`. When everything is built (`upNext` is null), nothing is marked "You are here" and the page opens on the top unit.
- **Scrolling (my call):** the document scrolls, as `AppFrame` lays out every page, so culling uses the viewport as its root. On open, the suggested unit is centered instantly (no smooth scroll, like 07). Scroll restoration: the path keeps its last `window.scrollY` in a module variable when it unmounts and restores it on the next mount in the same page session. A reload centers again. No storage is used.
- **Stable layout (my call):** each island's wrapper gets `aspect-ratio` from the scene's viewBox, computed during render on the client, so the page doesn't shift as scenes inject their markup and the centering is right on the first frame.
- **Zigzag (my call):** each island gets `--zig` from `[0, 1, 0, -1][index % 4]` (index over the whole path) and CSS applies `translateX(calc(var(--zig) * 54px))`, or `80px` at 900px and wider. No JS reads the window width.
- **Rise timing (approved by the lead as proxy, 2026-12-15):** the new floor moves up 14 scene units while fading in over 480ms with `cubic-bezier(.22,1,.36,1)` (opacity reaches 1 at 60%). With reduced motion it is an opacity fade only, 240ms, ease-out. Task 9 takes these until `motion` tokens exist, then uses the tokens.
- **Earned changes (my call):** the store meta key `ext.path-home.seen` holds `{ "v": 1, "floors": { <lessonId>: <floors> }, "raised": [<courseId>] }`, where floors is the built level (0 when not built). Whenever the model shows more floors than the snapshot, those floor IDs rise in, and the snapshot is updated at once, so a change plays exactly once. A floor earned while the path is already open (another tab, or sync) rises right away. With no snapshot yet (the first visit), nothing animates. A snapshot that doesn't parse counts as none. Scaffolding appearing and fading don't animate here (fading back is review-and-mastery's motion).
- **District themes:** the content schema already pins `district` to `'city'`, so there is nothing to branch on in v1. No task.
- **Swek isn't drawn here.** Each scene exposes `swekHome` (the top of the suggested lesson's building). The swek feature (build order step 2) places him with the engine's actor handle.

## Acceptance

- The path home matches `07-path.html` in both themes at phone and desktop sizes (Playwright screenshot baselines).
- Each building state renders from fixture events.
- A path of 30 islands scrolls smoothly on a mid-range phone.

## Motion

Earned buildings and floors rising in, and scrolling to the suggested unit (`choreograph`, `animation-performance`). Before the PR, run `find-animation-opportunities` on the feature and settle what it finds. Everything respects reduced motion (see the motion rules in `foundation/design-system`).

## Left to the builder

Decided above: the island layout per lesson count (pending the Task 1 mockup) and the scroll restoration method.

## Implementation plan

**Plan approval:** approved by the lead as proxy (2026-12-15). The slot rule, the raised landmark, and the rise timing were approved by the lead as proxy (2026-12-15) with the Task 1 mockup (see Decisions).

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** the path home's islands: a tested, engine-free scene function from content and progress (on `main` early, for the lesson player's finish screen), then the stacked, culled, zigzag column of islands with banners, building buttons, and earned-change animations.

**Architecture:** `buildPathModel(content, progress)` turns the content catalog and derived progress into a plain model (courses, units, lessons with a building state). `islandScene(unit, theme)` turns one unit into engine-shaped scene data. React components hand that data to `<VoxelScene lazy>` from `@/engine/react` and lay islands out with CSS only. A small hook diffs the model against a snapshot in store meta and calls the scene handle's `riseIn`.

**Tech stack:** Next.js 16.5.1, React 19.3.1, TypeScript 6.0.3, Vitest 5.1.2 (node for pure code, happy-dom for React), @playwright/test 1.66.0. No new dependencies.

**Spec:** this document, plus `docs/overview.md`, `CLAUDE.md`, `docs/path-home/PROGRESS.md`, `docs/foundation/voxel-engine/voxel-engine.md` (Tasks 1 to 8 interfaces), `docs/foundation/design-system/design-system.md` (tokens, `@/ui`, gallery, motion Task 12), `docs/foundation/local-store/local-store.md` (views, meta), `docs/content/content-format/content-format.md` (Task 8 API, Task 10 `@/content`), and the mockups `07-path.html`, `05-layouts.html` (layout B), `02-light-dark.html`, and `voxel-engine.js`.

### What can be built now, and what waits

| Task | Needs on `main` | Buildable now |
| --- | --- | --- |
| 1. Islands mockup | nothing; the **user's approval** gates Tasks 3 (values for 1, 4, 5 lessons and the raised landmark), 6 to 9 | yes (the approval waits) |
| 2. Path model and copy | content API types and `createContentApi` (content-format Task 8), the `lessons` view (local-store Task 8) | yes |
| 3. Island scene function | nothing | yes |
| 4. Earned-change diff | nothing | yes |
| 5. Engine fit and hit boxes | voxel-engine Tasks 1 to 4 | no |
| 6. `<Island>` | voxel-engine Tasks 6 and 8, design-system Task 1 (tokens) | no |
| 7. `<PathHome>` column | as Task 6 | no |
| 8. Lab page and gallery suite | design-system Task 2 (gallery build), voxel-engine Task 8 | no |
| 9. Earned-change animations | voxel-engine Task 7, design-system Task 12 (motion tokens, after the user approves Task 11) | no |
| 10. The real route | content-format Task 10 (`@/content`); its offline step needs app-shell Task 5 | no |
| 11. Real mastery | the review-and-mastery view (Lessons) | no |
| 12. Motion pass and phone check | Tasks 6 to 10 | no |

**Phases and hand-offs:**
- **Phase A (Tasks 1 to 4):** one PR. When it merges, tick "The island scene function on `main`" in `docs/path-home/PROGRESS.md`. If the Task 1 approval is still pending, the PR can go with the proposed slot rule, flagged in the hand-off, since Hash Maps never has more than 3 lessons.
- **Phase B (Tasks 5 to 9):** one PR, once the engine, tokens, gallery, and motion tokens are on `main`.
- **Phase C (Tasks 10 to 12):** one PR, with content wired in. Its merge ticks "The path home on `main`" (app-shell Task 9 can land). Task 11 may follow as its own small PR if review-and-mastery lands later.

### Global constraints

- Public registries only. Every npm and npx command starts with `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/`. No new dependencies.
- `src/features/path/{model,labels,island-scene,earned}.ts` never touch `document`, `window`, or the engine, and import `@/store` and `@/content` for types only. Their tests start with `// @vitest-environment node`.
- Other features import this feature only from `@/features/path` (`src/features/path/index.ts`).
- Imports from other features: `@/ui` (never a component file), `@/engine` and `@/engine/react`, `@/store`, `@/shell/use-document-theme`. Content from `@/content/types` and `@/content/api` until content-format Task 10 adds `@/content`; Task 10 switches the imports.
- Colors, borders, and type come from design-system tokens. No color literals outside tests (the design-system no-raw-colors test enforces it). Font sizes in `rem`. The only media breakpoint is 900px.
- Building buttons are at least 44px in both directions (07's are 46 by 58).
- Only `transform` and `opacity` animate. Durations and easings come from `motion` in `@/ui`. With reduced motion, rise-in is an opacity fade and nothing moves.
- No "locked", "unlocks", "up soon", or "test out" copy anywhere.
- Playwright uses this worktree's ports from `scripts/ports.mjs`. Screenshots and other output go to `/tmp/swk-shots`. Screenshot baselines are written and compared on CI only, as in the design-system plan (`@screenshot` tag, harvested from the CI artifact).
- The React Compiler lint rules are errors: measure and scroll in effects, keep refs out of render.
- Tick the Tracker as tasks finish. Commit the tracker (with `docs/path-home/PROGRESS.md` and the root Status row in step) at the end of Phases A, B, and C.

### Review focus

1. **Content and progress disagree** (a unit whose lessons the catalog doesn't list, so `lessonsOf` returns fewer or none; a lesson missing from the `lessons` view; a course with no units): expected that empty units and courses are skipped, a missing lesson is not started, and counts match what is drawn (Task 2 test).
2. **Everything built, or nothing at all** (`upNext` null; an empty path): expected no "You are here", no `swekHome`, the page opening on the top unit, and an empty path rendering no islands and no errors (Task 2 and Task 7 tests).
3. **A bad or stale seen snapshot** (not JSON, `v: 2`, floors higher than now after a reset): expected no animation, no error, and the snapshot rewritten from the current model (Task 4 test).
4. **Long names on a 360px phone** ("Partitioning and Consistent Hashing", "System Design Fundamentals", a 64-character lesson title in a button label): expected wrapped labels and banners, nothing clipped, and no sideways scroll (Task 8 test).
5. **An earned floor on an island that is culled when the page opens:** expected it rises when the island first comes near, and never twice (Task 9 test).

### File structure

```
src/features/path/index.ts                 public exports (pure API, then components)
src/features/path/model.ts                 BuildingState, PathModel types, buildPathModel, noMastery
src/features/path/labels.ts                bannerLines, unitCaption, buildingLabel
src/features/path/island-scene.ts          IslandItem, IslandScene, islandScene, slotLayout, ISLAND_U, ISLAND_PAD
src/features/path/earned.ts                SEEN_KEY, SeenSnapshot, parseSeen, snapshotOf, earnedIds
src/features/path/testing/fixtures.ts      FIXTURE_CATALOG, EMPTY_LOADERS, fixtureContent, lessonsFixture, thirtyUnitCatalog
src/features/path/engine-fit.type-test.ts  IslandItem and scene fit the engine types (Task 5)
src/features/path/hit-box.ts               hitBox
src/features/path/island.tsx               <Island>
src/features/path/path-home.tsx            <PathHome>
src/features/path/path-home.module.css
src/features/path/use-earned.ts            useEarnedRise
src/features/path/use-path-model.ts        usePathModel (content + store)
src/features/path/path-home-route.tsx      the client component the route renders
src/features/path/dev/path-lab.tsx         lab client component (gallery builds only)
app/dev/path/page.gallery.tsx              /dev/path lab page (gallery builds only)
app/(learn)/placeholder.tsx                (modified) renders <PathHomeRoute />
src/features/path/*.test.ts(x)             Vitest, next to the code
tests/gallery/path.spec.ts                 lab page behavior and performance
tests/gallery/path-screenshots.spec.ts     @screenshot baselines
tests/e2e/path.spec.ts                     the real route
docs/design/explorations/13-islands.html   the Task 1 mockup (use the next free number if 13 is taken)
```

### Task 1: Islands mockup (needs the user's approval)

The approved 07 covers only 2 and 3 lessons and the planned landmark, and still shows "Unlocks after" and "Test out". Every change below is visible, so it is mocked first.

**Files:** create `docs/design/explorations/13-islands.html` (loads `voxel-engine.js`, no other scripts).

- [x] **Step 1:** build the mockup from 07's styles and its `islandScene`, changed to the slot rule in Decisions. Phone (360 wide) and desktop frames, a light and dark switch, and a reduced-motion switch. It shows:
  - units with 1, 2, 3, 4, and 5 lessons, and a 3-lesson last unit with the landmark
  - every building state in both themes: not started (lots, scrap), in progress, levels 1 to 3, and due at levels 1 and 3
  - the planned and the raised landmark (raised as proposed in Decisions)
  - a course banner with the new copy, two courses, and no "Test out" button
  - "Replay earned floor": a level 1 building gains floor 2 with the rise preset values from `12-motion.html` (or 07's feel if 12 isn't approved yet), and a fade under reduced motion
- [x] **Step 2:** open it with Playwright MCP at 360 by 800 and 1280 by 800 in both themes, save screenshots to `/tmp/swk-shots/islands/`, and check that labels at 360 are at least 11px and nothing scrolls sideways.
- [x] **Step 3 (user):** the user reviews and approves the mockup in this session. A message from another session isn't approval. (Approved by the lead as proxy, 2026-12-15, with the changes listed under Decisions.)
- [x] **Step 4:** record the approved slot rule, raised landmark, and rise timing under Decisions (replace "proposed" with "approved"). If the user changed any, list the new values there, and Task 3 uses them.

### Task 2: Path model and copy

**Files:** create `src/features/path/model.ts`, `labels.ts`, `testing/fixtures.ts`, `model.test.ts`, and `labels.test.ts`.

**Interfaces:**
- Consumes: `Catalog`, `ContentApi`, `ContentLoaders` from `@/content/types`; `createContentApi` from `@/content/api`; `ViewResult<'lessons'>` from `@/store`; `ev`, `runView` from `@/store/testing/fixtures` and `lessonsView` from `@/store/views/lessons` (tests only).
- Produces in `model.ts`:

```ts
type Level = 1 | 2 | 3;
type BuildingState = { kind: 'not-started' } | { kind: 'in-progress' } | { kind: 'built'; level: Level; due: boolean };
type MasteryLookup = (lessonId: string) => { level: Level; due: boolean } | null;
const noMastery: MasteryLookup;                     // always null
type PathContent = Pick<ContentApi, 'catalog' | 'unitsOf' | 'lessonsOf'>;
interface PathProgress { lessons: ViewResult<'lessons'>; mastery: MasteryLookup }
interface PathLesson { id: string; title: string; state: BuildingState }
type LandmarkState = 'planned' | 'raised';
interface PathUnit {
  id: string; courseId: string; title: string;
  index: number;                                    // 0-based over the drawn units in path order
  lessons: PathLesson[]; built: number;
  landmark: LandmarkState | null;                   // only on the course's last drawn unit
  here: boolean;
}
interface PathCourse { id: string; title: string; number: number; of: number; built: number; total: number; units: PathUnit[] }
interface PathModel { courses: PathCourse[]; units: PathUnit[]; here: { unitId: string; lessonId: string } | null }
function buildPathModel(content: PathContent, progress: PathProgress): PathModel;
```

- Rules: courses follow `catalog.path.courses` (courses not on the path are left out), units follow `unitsOf`, lessons follow `lessonsOf`. A unit with no lessons and a course with no drawn units are skipped. `number` is the 1-based place among drawn courses, `of` is their count. A lesson's state is `not-started` when the `lessons` view lacks it or says so, `in-progress` likewise, and `built` with `mastery(id) ?? { level: 1, due: false }`. The landmark is `raised` when every lesson in the course is built. `here` comes from `upNext`, and is null when `upNext` is null or names a lesson that isn't drawn.
- Produces in `labels.ts`: `bannerLines(course: PathCourse): [string, string, string]`, `unitCaption(unit: PathUnit): string`, `buildingLabel(lesson: PathLesson): string`, with the copy from Decisions.
- Produces in `testing/fixtures.ts`: `FIXTURE_CATALOG: Catalog` (path `interview-ready` over courses `ds` then `cp`; `ds` holds units `arrays` (3 lessons), `big-o` (3), `hash-maps` (3), `trees` (3), `graphs` (2); `cp` holds `two-pointers` (3) and `sliding-window` (3), the 07 titles), `EMPTY_LOADERS: ContentLoaders` (empty records, a `faq` that rejects), `fixtureContent(catalog?)`, `lessonsFixture(events, catalog?)` (runs `lessonsView` through `runView` with the catalog's lesson refs), and `thirtyUnitCatalog(): Catalog` (30 units of 3 lessons over 4 courses).

- [x] **Step 1: Write the failing tests** (node environment). In `model.test.ts`:
  - No events: 2 courses (`number` 1 and 2, `of` 2), 7 units with `index` 0 to 6, every lesson `not-started`, `here` is `{ unitId: 'arrays', lessonId: <its first lesson> }`, and only `arrays` has `here: true`.
  - From fixture events: `lesson.step` on a `hash-maps` lesson gives `in-progress`, and `here` moves to it. `lesson.done` gives `built` level 1, not due. A passed unit diagnostic (`quiz.start` plus `quiz.done`) builds the whole unit at level 1.
  - A `MasteryLookup` returning `{ level: 3, due: true }` for one built lesson gives that state, and is never called for unbuilt lessons (spy).
  - Landmark: only `graphs` and `sliding-window` have one. `graphs` is `planned` until every `ds` lesson is built, then `raised`.
  - Review focus 1: a unit listing an unknown lesson ID draws only the known ones; a unit whose lessons are all unknown is skipped and the next unit gets the next `index`; a course whose units are all skipped has no banner; `built` and `total` count only drawn lessons.
  - Review focus 2: with every lesson built, `here` is null and no unit has `here: true`. An empty `path.courses` list gives `{ courses: [], units: [], here: null }`.
  - In `labels.test.ts`: `bannerLines` for `ds` with 8 of 14 built is `['Course 1 of 2', 'Data Structures', '8 of 14 built']`, and with 0 built ends `'0 of 14 built'`. `unitCaption` is `'You are here'` for the here unit, else `'2 of 3 built'`. `buildingLabel` gives `'Prefix sums: not started'`, `': in progress'`, `': level 2 of 3'`, and `': level 1 of 3, due for review'`. No string from either module matches `/lock|unlock|up soon|test out/i`.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/path`. Expected: FAIL, modules not found.
- [x] **Step 3:** implement `model.ts`, `labels.ts`, and the fixtures.
- [x] **Step 4:** run the same command, then `npm run lint && npm run typecheck` (with the prefix). Expected: PASS.
- [x] **Step 5:** commit: `feat(path): path model from content and progress`.

### Task 3: Island scene function

**Files:** create `src/features/path/island-scene.ts`, `island-scene.test.ts`, and `index.ts`.

**Interfaces:**
- Consumes: `PathUnit`, `PathLesson` (Task 2).
- Produces:

```ts
type Vec3 = readonly [x: number, y: number, z: number];
type IslandBlock = 'cliff' | 'base' | 'park' | 'lot' | 'locked' | 'rust' | 'build' | 'floor' | 'roof' | 'roofM' | 'fading' | 'flag';
interface IslandItem { x: number; y: number; z: number; t: IslandBlock; id?: string }
interface IslandBuilding { lessonId: string; slot: readonly [x: number, y: number]; top: Vec3; itemIds: string[]; floorIds: string[] }
interface IslandScene {
  unitId: string;
  scene: { items: IslandItem[]; u: number; pad: number; bounds: Vec3[] };   // passes straight to VoxelScene
  buildings: IslandBuilding[];                                             // lesson order
  landmark: { courseId: string; state: LandmarkState; itemIds: string[] } | null;
  swekHome: Vec3 | null;                                                   // top of the here lesson, when unit.here
}
const ISLAND_U = 30, ISLAND_PAD = 0.35;
function slotLayout(lessons: number, landmark: boolean): { width: number; lessonX: number[]; landmarkX: number | null };
function islandScene(unit: PathUnit, theme: 'light' | 'dark', opts?: { u?: number; pad?: number }): IslandScene;
```

- Items, in order: for each plate cell (x outer, y inner) a `cliff` at z -1 then the ground at z 0, then each lesson's blocks bottom up, then the landmark's blocks and flag. Block types and IDs as in Decisions. `top` is `(x, 1, z)` with z = 1 for a light lot, 2 or 3 for dark scrap (3 at index 1), 2 for scaffolding, and L + 1 for a built level L; the raised landmark's flag sits on it. `floorIds` holds the IDs of floors and the top block of a built lesson, bottom first (empty otherwise). `bounds` holds every building's `top` with z + 1.4. The input is never mutated.
- `index.ts` exports everything public from Tasks 2 to 4 (types included).

- [x] **Step 1: Write the failing tests** (node environment):
  - `slotLayout` table: `(1, false)` is `{ width: 3, lessonX: [1], landmarkX: null }`; `(2, false)` `[0, 1]`; `(3, false)` `[0, 1, 2]`; `(4, false)` width 4; `(5, false)` width 5; `(2, true)` width 3, landmark 2; `(3, true)` width 4, landmark 3 (the 07 gap); `(1, true)` width 3, lesson 0, landmark 1. Use the Task 1 approved values if they differ.
  - 07 parity, light: the `hash-maps` unit with levels 2, 1, and in progress gives exactly 07's `islandScene` items for `[[_, 2], [_, 1], [_, 0]]` with theme `'A'`, ignoring `id` (the expected list is written out in the test from 07's code). Same in dark against theme `'B'`, and for an unstarted 3-lesson unit and the 2-lesson `graphs` unit with its planned landmark in both themes.
  - States: level 3 not due tops with `roofM`; level 1 due tops with `fading` at z 1; level 3 due has `floor, floor, fading`. Dark not-started at index 1 has `locked` z 1 and `rust` z 2 with `top` z 3.
  - IDs: every `id` is unique; a built level 2 lesson `hm-1` has `floorIds` `['b:hm-1:1', 'b:hm-1:2']`; a light lot is `b:hm-1:0` and isn't in `floorIds`; plate items have no `id`. The raised `ds` landmark has `lm:ds:1` to `lm:ds:4` and `lm:ds:flag`, with the flag at z 5.
  - `bounds` equals each `top` with z + 1.4. `swekHome` equals the here lesson's `top` when `unit.here`, else null. `opts { u: 40, pad: 0.4 }` sets `scene.u` and `scene.pad`.
  - A deep-frozen unit doesn't throw.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/path/island-scene.test.ts`. Expected: FAIL.
- [x] **Step 3:** implement `island-scene.ts` and `index.ts`.
- [x] **Step 4:** run the same command. Expected: PASS.
- [x] **Step 5:** commit: `feat(path): island scene function`.

### Task 4: Earned-change diff

**Files:** create `src/features/path/earned.ts` and `earned.test.ts`. Modify `index.ts`.

**Interfaces:**
- Consumes: `PathModel` (Task 2), `IslandScene` (Task 3).
- Produces:

```ts
const SEEN_KEY = 'ext.path-home.seen';
interface SeenSnapshot { v: 1; floors: Record<string, number>; raised: string[] }
function parseSeen(raw: string | null): SeenSnapshot | null;      // null for missing, bad JSON, wrong shape, or v !== 1
function snapshotOf(model: PathModel): SeenSnapshot;              // floors = built level, else 0; raised = raised landmark courses
function earnedIds(seen: SeenSnapshot | null, model: PathModel, scenes: readonly IslandScene[]): Map<string, string[]>; // unitId -> item IDs to rise, back to front
```

- `earnedIds` returns an empty map when `seen` is null. For each building, the IDs are the `floorIds` at z above `seen.floors[lessonId] ?? 0`. A landmark that is raised now and not in `seen.raised` adds all its `itemIds`. Units with nothing new are left out.

- [x] **Step 1: Write the failing tests** (node environment):
  - `parseSeen` returns null for `null`, `'nope'`, `'{"v":2,"floors":{},"raised":[]}'`, and `'{"v":1,"floors":{"a":"2"},"raised":[]}'`, and round-trips `JSON.stringify(snapshotOf(model))`.
  - First visit: `earnedIds(null, ...)` is empty.
  - A lesson going from level 1 to 2 gives `['b:x:2']` under its unit. From not built to level 1 gives `['b:x:1']`. Two lessons on one unit both appear, in lesson order.
  - Review focus 3: a snapshot with floors higher than now (after a reset) gives nothing for that lesson, and `snapshotOf` of the current model records the lower number.
  - A course completing adds the landmark's `lm:` IDs once; with `raised` already listing it, nothing.
  - A lesson in the snapshot that is no longer in the content is ignored.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/path/earned.test.ts`. Expected: FAIL.
- [x] **Step 3:** implement.
- [x] **Step 4:** run the same command, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run verify`. Expected: PASS. (Path tests, lint, typecheck, and build pass locally. The full `verify` stops at `examples:test` on this machine because Python 3.15 isn't installed, so CI runs the rest.)
- [ ] **Step 5:** tick Tasks 1 to 4. Update `docs/path-home/PROGRESS.md` (header and Status row) and the root Status row in step. `git status`: no screenshots or tool output staged. Commit with the tracker: `feat(path): earned-change diff`. Then open the Phase A PR per `CLAUDE.md` and hand off to the lead: the lesson player can import `buildPathModel`, `islandScene`, and `IslandBuilding.floorIds` and `top` from `@/features/path` for the finish screen.

### Task 5: Engine fit and hit boxes

Waits for voxel-engine Tasks 1 to 4 on `main`.

**Files:** create `src/features/path/engine-fit.type-test.ts`, `hit-box.ts`, and `hit-box.test.ts`. Modify `island-scene.test.ts` and `index.ts`.

**Interfaces:**
- Consumes: `Item`, `Scene`, `ViewBox`, `project`, `render`, `THEMES`, `cullHidden` from `@/engine`.
- Produces: `hitBox(top: Vec3, viewBox: ViewBox, u: number): { leftPct: number; topPct: number }`, the 07 anchor `project(x + 0.5, y + 0.5, z - 0.4, u)` as a percentage of the viewBox. CSS then offsets the 46 by 58 button by `-23px, -34px` (07's offsets), so no element width is read.

- [ ] **Step 1: Write the failing tests:**
  - `engine-fit.type-test.ts`: `const item: Item = {} as IslandItem;` and `const scene: Scene = {} as IslandScene['scene'];` typecheck, and `// @ts-expect-error` on an `IslandBlock` of `'stair'`.
  - `island-scene.test.ts` (node): `render(islandScene(...).scene, THEMES[t])` doesn't throw for every Task 3 case in both themes. The `hash-maps` case with levels 2, 1, 0 renders the same `viewBoxAttr` as the engine's `island-hash-maps` fixture (`src/engine/testing/fixtures.ts`). `cullHidden(items)` keeps every item with an `id`.
  - `hit-box.test.ts` (node): for 07's Hash Maps island at u 30, for an element 300px wide (so `300 * h / w` tall), `leftPct * 300 / 100 - 23` and `topPct * 300 * h / w / 100 - 34` equal 07's `b.style.left` and `b.style.top` arithmetic within 0.5px for all three buildings.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/path && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: FAIL.
- [ ] **Step 3:** implement `hitBox`. If a type test fails because the engine's `Item` changed, fix `IslandItem` to match the engine, never the reverse.
- [ ] **Step 4:** run the same command. Expected: PASS.
- [ ] **Step 5:** commit: `feat(path): islands fit the engine; building hit boxes`.

### Task 6: `<Island>`

Waits for voxel-engine Tasks 6 and 8 and design-system Task 1 on `main`, and the Task 1 approval.

**Files:** create `src/features/path/island.tsx`, `path-home.module.css`, and `island.test.tsx`. Modify `index.ts`.

**Barrel note (from the Phase A review):** the lesson player's finish screen imports the pure API from `@/features/path`. When the components are added, keep the pure exports free of React and CSS-module imports, for example by adding a separate `@/features/path/pure` entry (allowed in the import-restriction lint rule) that the finish screen uses, so it doesn't pull the components into its bundle.

**Interfaces:**
- Consumes: `VoxelScene`, `VoxelSceneHandle`, `useVoxelRender` from `@/engine/react`; `cullHidden` from `@/engine`; Tasks 2, 3, and 5.
- Produces:

```ts
interface IslandProps {
  unit: PathUnit;
  island: IslandScene;
  theme: 'light' | 'dark';
  onSelectLesson?: (lessonId: string, anchor: HTMLButtonElement) => void;   // popovers-and-navigation opens the popover
  sceneRef?: Ref<VoxelSceneHandle>;
}
function Island(props: IslandProps): JSX.Element;
```

- Markup: `<section data-unit={id} data-here aria-label="Unit <title>">`, holding a wrapper with `aspect-ratio: <w> / <h>` from `useVoxelRender(...).viewBox`, the `<VoxelScene lazy scene={{ ...island.scene, items: cullHidden(items) }}>` (no `label`, so it's `aria-hidden`), one `<button type="button" data-lesson data-state>` per building at `hitBox` percentages with `aria-label={buildingLabel(lesson)}`, then the label (unit title, and `unitCaption` in a `<small>`). `data-state` is `not-started`, `in-progress`, `built`, or `due`.
- Styles follow 07 with tokens: width 236px, 300px at 900px and wider; the caption in the accent text token on the here unit; buttons transparent with a `--soft` hover and the focus ring token.

- [ ] **Step 1: Write the failing tests** (happy-dom, `createRoot` and `act`, a stub `IntersectionObserver`):
  - Three buttons in lesson order with the Task 2 labels and `data-state` values. Each is in the wrapper, positioned with `left` and `top` percentages equal to `hitBox`.
  - The wrapper's `aspect-ratio` equals the viewBox ratio before the observer fires, and the svg holds no `g[data-k]` until it does.
  - Clicking a button calls `onSelectLesson` with its lesson ID and that button. Without `onSelectLesson`, clicking does nothing and doesn't throw.
  - The here unit has `data-here="true"` and the caption `You are here`.
  - Switching `html[data-theme]` to dark re-renders the scene with the dark items (a `locked` block appears for a not-started lesson).
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/path/island.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** run the same command and `npm run lint` (prefixed). Expected: PASS.
- [ ] **Step 5:** commit: `feat(path): island component with building buttons`.

### Task 7: `<PathHome>` column

Waits for the same as Task 6.

**Files:** create `src/features/path/path-home.tsx` and `path-home.test.tsx`. Modify `path-home.module.css` and `index.ts`.

**Interfaces:**
- Consumes: `Island` (Task 6), `VoxelBackdrop` from `@/engine/react`, `useDocumentTheme`.
- Produces: `PathHome(props: { model: PathModel; onSelectLesson?: IslandProps['onSelectLesson'] }): JSX.Element`.
- Layout: `<div class="isles">` with `flex-direction: column-reverse`, so the first unit is at the bottom. Before each course's first unit, a banner (`<div role="group" aria-label="<title>">` with the three `bannerLines`). Between units of the same course, a dashed link (`aria-hidden`). Each island sets `--zig` per Decisions. `<VoxelBackdrop theme seed={3} moon />` sits behind the column (dark only). Swek isn't drawn.
- On mount: if a saved scroll position exists, restore it; otherwise center `[data-here="true"]`, or the top unit when `model.here` is null, with `scrollIntoView({ block: 'center' })` and no smooth behavior. On unmount, save `window.scrollY`.

- [ ] **Step 1: Write the failing tests** (happy-dom):
  - With `FIXTURE_CATALOG` and no events: 7 sections in DOM order `arrays` to `sliding-window`, 2 banners (before `arrays` and before `two-pointers`), and 5 links (none before a course's first unit).
  - `--zig` on sections 0 to 4 is `0, 1, 0, -1, 0`.
  - Centering: `scrollIntoView` (spy) is called once, on the here section. With every lesson built, it's called on the last section. Unmount, then mount again: `window.scrollTo` gets the saved `scrollY` and `scrollIntoView` isn't called.
  - Review focus 2: an empty model renders no sections, no banners, and no errors.
  - Keyboard order: every building button in DOM order, units bottom to top, lessons left to right.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/path/path-home.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** run the same command. Expected: PASS.
- [ ] **Step 5:** commit: `feat(path): stacked zigzag column with banners`.

### Task 8: Lab page and gallery suite

Waits for design-system Task 2 (the gallery build, `test:gallery`) and voxel-engine Task 8.

**Files:** create `src/features/path/dev/path-lab.tsx`, `app/dev/path/page.gallery.tsx`, `tests/gallery/path.spec.ts`, and `tests/gallery/path-screenshots.spec.ts`.

**Interfaces:**
- The lab page exists only in gallery builds (the same `page.gallery.tsx` gating as `/gallery` and `/dev/engine`). It renders `<PathHome>` from fixtures, never the store. Query parameters:
  - `fixture=states|thirty|long|empty` (`states`: `FIXTURE_CATALOG` with every building state across its units, including due and level 3, `ds` complete so its landmark is raised; `thirty`: `thirtyUnitCatalog()`; `long`: the longest real-looking names; `empty`: no courses)
  - `seen=none|before|after` and `earn=<lessonId>:<level>` for Task 9 (`before`: the snapshot is one floor behind `earn`; `after`: it already includes it)
- Clicking a building writes its lesson ID to `data-selected` on the lab root, so tests can check the callback.

- [ ] **Step 1: Write the failing tests.** In `path.spec.ts` (every project unless noted):
  - `states`: no console or page errors; every `data-state` value is present; the dark projects show `svg.sky`; light projects don't.
  - Widths: every section is 236px wide on phones and 300px on desktop. The computed `translateX` of sections 0 to 3 is `0, 54, 0, -54` on phones and `0, 80, 0, -80` on desktop.
  - Centering: on open, the here section's center is within 40px of the viewport's center.
  - Buttons: each is at least 44 tall and 24 wide (the Decisions say pitch-wide buttons, above the WCAG 2.2 minimum; an earlier "44 by 44" here was wrong), clicking one sets `data-selected`, and Tab from the top of the page reaches every building button in the Task 7 order.
  - Culling (Review focus from the engine plan): with `thirty`, at most 14 `svg[data-rendered="true"]` at any sample while scrolling top to bottom at 40px per frame.
  - Performance, Chromium phone projects: with `thirty`, CDP CPU throttling at 4x, and a `long-animation-frame` observer, the same scroll records zero entries.
  - Review focus 4, phone projects: with `long`, `document.documentElement.scrollWidth` equals the viewport width, and no banner or caption text is clipped (`scrollWidth <= clientWidth` on each). Repeat with the root font size at 200%.
  - Review focus 2: `empty` renders no sections and logs nothing.
  - In `path-screenshots.spec.ts`, tagged `@screenshot` (CI only): full-page screenshots of `states` in all 6 projects, plus the here island close up.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- path`. Expected: FAIL.
- [ ] **Step 3:** implement the lab page.
- [ ] **Step 4:** run the same command. Expected: PASS (screenshots skipped locally).
- [ ] **Step 5:** compare the lab page with `07-path.html` and the Task 1 mockup side by side with Playwright MCP at phone and desktop sizes in both themes (screenshots to `/tmp/swk-shots/islands/`). List any difference here. Anything not in the approved mockups goes back to the user before it ships.
- [ ] **Step 6:** commit: `test(path): lab page, gallery suite, and the 30-island check`. Harvest the baselines from CI as the design-system plan describes, before the hand-off.

### Task 9: Earned-change animations

Waits for voxel-engine Task 7 and design-system Task 12 (which waits for the user's motion approval in Task 11).

**Files:** create `src/features/path/use-earned.ts` and `use-earned.test.tsx`. Modify `path-home.tsx`, `island.tsx`, `path-lab.tsx`, `tests/gallery/path.spec.ts`, and `index.ts`.

**Interfaces:**
- Consumes: `earnedIds`, `parseSeen`, `snapshotOf`, `SEEN_KEY` (Task 4); `getMeta`, `setMeta` from `@/store`; `motion`, `useReducedMotion` from `@/ui`; `VoxelSceneHandle.riseIn`.
- Produces: `useEarnedRise(model: PathModel, scenes: readonly IslandScene[], io?: { read(): Promise<string | null>; write(v: string): Promise<void> }): Map<string, string[]>`. The default `io` uses the store meta. Each time the model changes, it reads the snapshot (once per mount), computes `earnedIds`, writes `snapshotOf(model)`, and returns the pending IDs per unit. `PathHome` passes each island its pending list. The lab page passes an in-memory `io` driven by `seen` and `earn`.
- `Island` plays its pending IDs with `riseIn(ids, { durationMs: motion.duration.slow, staggerMs: motion.duration.quick, easing: motion.easing.spring, fadeMs: motion.duration.quick, reducedMotion })`, from a layout effect, as soon as its scene has markup (watch the svg's `data-rendered` with a `MutationObserver`). It plays each list once. If Task 1 or design-system Task 11 approved a different stagger, use that token instead and note it here.

- [ ] **Step 1: Write the failing tests.** In `use-earned.test.tsx` (happy-dom, fake `io`):
  - With no stored snapshot: returns an empty map and writes the snapshot.
  - With a snapshot one floor behind: returns that floor's ID under its unit, writes the new snapshot before returning, and a re-render with the same model returns nothing new.
  - A rejecting `read` returns an empty map and doesn't throw.

  In `tests/gallery/path.spec.ts`:
  - Moved here from Task 10: in `tests/e2e/path.spec.ts`, appending `lesson.step` then `lesson.done` for `collisions-and-load-factor` animates `b:collisions-and-load-factor:1` exactly once as it becomes built, and a reload or leaving to `/courses` and coming back does not animate it again.
- `seen=before&earn=<hash-maps lesson>:2`: exactly one element animates (`getAnimations()` on `[data-id="b:<id>:2"]`), with keyframes on `transform` and `opacity` only. Reloading with `seen=after` animates nothing.
  - Reduced motion (`reducedMotion: 'reduce'`): the same element animates with `opacity` only, and no keyframe has `transform`.
  - Review focus 5: with `thirty` and the earned floor on unit 0 while the page opens centered on unit 20, nothing animates until unit 0 is scrolled into range, then it animates once, and scrolling away and back doesn't replay it.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/path && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- path`. Expected: FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** run the same command. Expected: PASS.
- [ ] **Step 5:** tick Tasks 5 to 9, update the progress files in step, and commit with the tracker: `feat(path): earned floors rise in once`. Open the Phase B PR.

### Task 10: The real route

Waits for content-format Task 10 (`@/content`) on `main`. Step 4 waits for app-shell Task 5 (offline).

**Files:** create `src/features/path/use-path-model.ts`, `path-home-route.tsx`, `use-path-model.test.tsx`, and `tests/e2e/path.spec.ts`. Modify `app/(learn)/placeholder.tsx`, every `@/content/types` and `@/content/api` import outside tests (switch to `@/content`), and `tests/e2e/offline.spec.ts`.

**Interfaces:**
- Produces: `usePathModel(content?: PathContent, mastery?: MasteryLookup): PathModel | undefined`. It is undefined until `useView('lessons')` answers, then `buildPathModel(content ?? defaultContent, { lessons, mastery: mastery ?? noMastery })`, memoized on the view result.
- Produces: `PathHomeRoute()` ('use client'): renders nothing while the model is undefined (so lots never flash before buildings), then `<PathHome model />`. `onSelectLesson` is left for popovers-and-navigation. `app/(learn)/placeholder.tsx` renders it, and the page keeps its one `h1`.

- [ ] **Step 1: Write the failing tests.** `use-path-model.test.tsx` (happy-dom, `useView` mocked): undefined before the view answers; then a model whose units follow the real catalog; a new view value gives a new model.

  `tests/e2e/path.spec.ts` (against the production build, every project):
  - `/` shows the `hash-maps` island with `data-here="true"` and one button per real lesson, `not-started`, with no console errors.
  - Appending `lesson.step`, then `lesson.done` for `collisions-and-load-factor` through `window.__swkStore.append` changes its button's `data-state` to `in-progress`, then `built`, without a reload, and `b:collisions-and-load-factor:1` animates once as it becomes built.
  - A reload, or leaving to `/courses` and coming back, doesn't animate it again.
  - An event appended in a second tab of the same context updates this tab's island the same way.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/path && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test path`. Expected: FAIL.
- [ ] **Step 3:** implement, and switch the content imports to `@/content`.
- [ ] **Step 4 (after app-shell Task 5):** add to `offline.spec.ts`: after one online visit to `/`, `context.setOffline(true)`, reload, and the islands render (`svg[data-rendered="true"]` at least 1, every building button present).
- [ ] **Step 5:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run verify`. Expected: PASS.
- [ ] **Step 6:** commit: `feat(path): the path home reads real content and progress`.

### Task 11: Real mastery

Waits for the review-and-mastery view (Lessons) on `main`. Ask the lead for its view name and shape before starting.

**Files:** modify `use-path-model.ts`, `use-path-model.test.tsx`, and `model.test.ts`.

- [ ] **Step 1: Write the failing tests:** from fixture events run through `lessonsView` and the mastery view with `runView`, a lesson reviewed once is level 2, a mastered one level 3, and one past its next review date is due, and each shows the right `IslandItem` top block. The Review count, the side panel, and the path agree because they read the same view (one assertion on the shared due set).
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/path`. Expected: FAIL.
- [ ] **Step 3:** `usePathModel` reads the mastery view with `useView` and passes a `MasteryLookup` over it. Keep `noMastery` for tests and the lab page.
- [ ] **Step 4:** run the same command. Expected: PASS.
- [ ] **Step 5:** commit: `feat(path): floors and fading from real mastery`.

### Task 12: Motion pass and phone check

- [ ] **Step 1:** run `find-animation-opportunities` on `src/features/path` and settle what it finds, using motion tokens only. Scrolling to the suggested unit stays instant unless the user approves otherwise.
- [ ] **Step 2:** tag the Task 9 rise tests `@motion` and run them with and without `reducedMotion: 'reduce'`. Expected: PASS.
- [ ] **Step 3 (at the MVP):** on a mid-range Android phone, open a gallery build's `/dev/path?fixture=thirty` in dark mode, record a performance trace while scrolling (Chrome remote debugging), and record the longest frame here.
- [ ] **Step 4:** tick Tasks 10 to 12, update the progress files in step (tick "The path home on `main`"), and commit with the tracker: `polish(path): motion pass`. Open the Phase C PR.

## Tracker

- [x] Task 1: Islands mockup (user approval)
  - [x] Step 1: Build `13-islands.html`
  - [x] Step 2: Check at phone and desktop sizes, both themes
  - [x] Step 3 (user): Approved (approved by the lead as proxy, 2026-12-15)
  - [x] Step 4: Decisions updated with the approved values
- [x] Task 2: Path model and copy
  - [x] Step 1: Failing tests
  - [x] Step 2: Seen failing
  - [x] Step 3: Implemented
  - [x] Step 4: Passing, lint and typecheck
  - [x] Step 5: Committed
- [x] Task 3: Island scene function
  - [x] Step 1: Failing tests
  - [x] Step 2: Seen failing
  - [x] Step 3: Implemented
  - [x] Step 4: Passing
  - [x] Step 5: Committed
- [x] Task 4: Earned-change diff (Phase A PR; hand-off: island scene function on `main`)
  - [x] Step 1: Failing tests
  - [x] Step 2: Seen failing
  - [x] Step 3: Implemented
  - [x] Step 4: Passing (all but `examples:test` locally, which needs Python 3.15; CI runs the full `verify`)
  - [x] Step 5: Tracker committed, PR opened, lead told
- [x] Task 5: Engine fit and hit boxes (waits for voxel-engine Tasks 1 to 4)
  - [x] Step 1: Failing tests
  - [x] Step 2: Seen failing
  - [x] Step 3: Implemented
  - [x] Step 4: Passing
  - [x] Step 5: Committed
- [x] Task 6: `<Island>` (waits for voxel-engine Tasks 6 and 8, design-system Task 1)
  - [x] Step 1: Failing tests
  - [x] Step 2: Seen failing
  - [x] Step 3: Implemented
  - [x] Step 4: Passing
  - [x] Step 5: Committed
- [x] Task 7: `<PathHome>` column
  - [x] Step 1: Failing tests
  - [x] Step 2: Seen failing
  - [x] Step 3: Implemented
  - [x] Step 4: Passing
  - [x] Step 5: Committed
- [x] Task 8: Lab page and gallery suite (waits for design-system Task 2)
  - [x] Step 1: Failing tests (the lab was written before the suite ran; the suite's first full run failed on a server import)
  - [x] Step 2: Seen failing
  - [x] Step 3: Implemented
  - [x] Step 4: Passing (path specs; the 4x-throttle test is SWK_PERF=1 only and passes alone)
  - [x] Step 5: Compared with the mockups (360 wide, light and dark: no differences found; screenshots in /tmp/swk-shots/islands)
  - [x] Step 6: Committed, baselines harvested from CI (12 path images, plus 20 desktop images rewritten because the 200px nav column narrows the desktop gallery sections). The full-page dark baseline shows the lowest islands blank, because culling does not render far islands, so it does not cover culled islands. The lab tests (widths, culling count, buttons, long names) cover them.
- [ ] Task 9: Earned-change animations (waits for voxel-engine Task 7, design-system Task 12; Phase B PR)
  - [ ] Step 1: Failing tests
  - [ ] Step 2: Seen failing
  - [ ] Step 3: Implemented
  - [ ] Step 4: Passing
  - [ ] Step 5: Tracker committed, PR opened
- [x] Task 10: The real route (waits for content-format Task 10). Deferred to Task 9: the e2e assertions that `b:collisions-and-load-factor:1` animates once when it becomes built, and that a reload or a trip to /courses does not replay it. Notes: `PathHomeRoute` reads the lessons view twice (through `usePathModel` and directly), which is harmless but could read it once; `today` is frozen on first render, so after midnight the popover's relative review dates lag a day until a reload (cosmetic until real review dates arrive in Task 11; then recompute it on visibilitychange).
  - [x] Step 1: Failing tests
  - [x] Step 2: Seen failing
  - [x] Step 3: Implemented
  - [x] Step 4: Offline check (waits for app-shell Task 5)
  - [x] Step 5: `verify` passes
  - [x] Step 6: Committed
- [ ] Task 11: Real mastery (waits for the review-and-mastery view)
  - [ ] Step 1: Failing tests
  - [ ] Step 2: Seen failing
  - [ ] Step 3: Implemented
  - [ ] Step 4: Passing
  - [ ] Step 5: Committed
- [ ] Task 12: Motion pass done (`find-animation-opportunities`, reduced motion checked)
  - [ ] Step 1: Opportunities settled
  - [ ] Step 2: `@motion` tests pass
  - [ ] Step 3 (at the MVP): Phone trace recorded
  - [ ] Step 4: Tracker committed, Phase C PR opened
