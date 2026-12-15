# Voxel engine

Part of **Foundation**. The isometric SVG renderer behind the path home, the finish screen, and the "See it" scenes. The reference is `docs/design/explorations/voxel-engine.js`.

## Spec

- Port the reference engine to a typed TypeScript module with no DOM access at import time, so it can run in tests and at build time.
- **Keep:**
  - `P` projection
  - painter's-algorithm sorting by `x + y + z` (with the small `z` tiebreak)
  - the `<g data-k>` depth wrapper on every item
  - `placeActor` to insert an actor at its correct depth
  - the LIGHT and DARK themes (styles, specials, robot, decor, sky, skyline)
  - the city styles (floor, roof, scaffold, road, park, metal, street lamp)
  - lots with stakes, the fading style, and seamless cliffs
- A React wrapper renders a scene into an `<svg>` and exposes a handle for placing and moving actors (Swek), without re-rendering the whole scene.
- Scenes are pure data (item lists), so path islands and finish screens can be built from derived state.
- Performance: the path home renders only the islands near the viewport (the culling used in `05-layouts.html`).

### Decisions made while planning

- `render` is pure: it returns the viewBox, the markup string, and the depth keys, and never touches an element. DOM code lives in `src/engine/dom/` and `src/engine/react/`. **(my call)**
- Items sort by `depthKey` (a stable sort) instead of the reference's two-part comparator. The order is the same for every integer scene. For fractional scenes with tall stacks, the reference leaves keys out of order (8 of 500 random scenes when checked), which can put `placeActor` in the wrong slot. **(my call)**
- Every theme defines every style key. The reference lacks `rust`, `bush`, and `lamp` in light and `ghost` in dark, the same gap as the old `DARK.styles.lot` crash. Fallbacks: light `rust` uses `locked`, light `bush` uses `park`, dark `ghost` uses `locked`, and the light `lamp` draws nothing (like the light `slamp`). **(my call)** They stand as designed and stay reviewable: the lab's gallery view shows each one, labelled (Rulings, 2).
- Scenes are data: `bounds` (world points to keep in view) replaces the `over` callbacks that 05 and 07 use only to grow the viewBox. `under` and `over` stay as optional layers for backgrounds and labels. **(my call)**
- `LIGHT.over` takes its dimension labels as input instead of the mockup's fixed text. The `stair` style (05 layout C, not approved) isn't ported. **(my call)**
- Tag text, dimension labels, and item IDs are XML-escaped. A tag's box width is measured on the raw text, then the text is escaped. An item with an `id` gets `data-id`, which rise-in uses. **(my call)**
- Two kinds of culling: `cullHidden` (the `cull` in 05, which drops covered cliff blocks) and viewport culling through `<VoxelScene lazy>`. `cullHidden` differs from 05 in two deliberate ways: a `lamp` is not solid (05 predates lamps), and a solid cell needs an integer `y` as well as an integer `x` (05 checks only `x`). **(my call)**
- The engine has no timings. Callers pass durations and easings from the design-system motion tokens. The engine keeps only geometry: the hop arc height and the squash window from 07-path. **(my call)**
- Scenes paint on the client only, after the theme is known from `html[data-theme]`, so no scene ever paints in the wrong theme. The server and the hydration render emit the `<svg>` with its `viewBox` (from the `theme` prop, which is the light server snapshot) and no markup, so the svg reserves its space and only a dark-theme viewBox difference (tag width) can shift it. **(my call)**
- `render` results are memoized per `(scene, theme, layers)` object, and `VoxelScene` and `useVoxelRender` share that cache, so a page that needs the viewBox for its own buttons doesn't render twice. **(my call)**
- `riseIn` called before the markup is in the DOM (on a hydrated load) is queued and runs right after the markup commits, before paint. **(my call)**
- Engine text is 10 to 11 user units (tags 11, dimension labels 10.5, axis letters 10). Its size on screen depends on the scale each caller draws the svg at, so each consumer (Path home, content-format figures) checks the 11px phone rule at its own scale. The engine and its lab don't. **(my call)**
- A lab page at `/dev/engine` hosts the e2e checks and the 30-island performance check. It's a dev fixture, not a product screen, and uses the design-system gallery's gating (`page.gallery.tsx`), so production builds never include it (Rulings, 1). **(my call)**

### Rulings (approved by the lead as proxy (2026-12-15))

These settle the open decisions from the pre-flight scan. The user can review and revert each one.

1. **`/dev/engine` is a dev-only fixture page**, like `/gallery`, so the mockup rule for new screens doesn't apply to it. It is absent from production builds, and `tests/e2e/no-gallery.spec.ts` checks that (`/dev/engine` is a 404 and no file in `.next/static` holds the lab's `data-engine-lab` marker). Task 8.
2. **The four "(my call)" style fallbacks stand as designed:** light `rust` uses `locked`, light `bush` uses `park`, dark `ghost` uses `locked`, and light `lamp` draws nothing. They are reviewable: the lab's gallery view marks each fallback cell `data-fallback="true"` with a visible "fallback" label, for a later visual review. Tasks 3 and 8.
3. **The 50ms long-frame check under 4x CPU throttle is a local and MVP check, not a CI gate**, because it flakes on shared runners. It runs only with `SWK_PERF=1` and one worker. CI (and every plain gallery run) runs a coarse check that holds on a slow runner: the count of rendered islands stays within a bound derived from the measured island height, the island at the scroller's center is always rendered, and no long animation frame exceeds 250ms without throttling. Task 8.
4. **The rise-in default distance follows the design-system `rise` preset once design-system Task 12 lands** (Task 11 is the motion prototypes, Task 12 exports the tokens and presets). Until then `RiseInOptions.distance` defaults to one block (`u` user units), documented on the type, and the engine holds no duration, easing, or distance token of its own. Task 9 reconciles. Tasks 7 and 9.

## Acceptance

- Snapshot tests: fixed scenes render the same SVG as the reference engine, apart from intentional changes.
- An actor placed behind a building is drawn behind it, and in front when in front (tested on depth keys).
- Scrolling a path of 30 islands on a mid-range phone stays smooth (no long frames over 50ms). Checked locally under 4x CPU throttle and on a phone at the MVP. CI runs the coarse check from Rulings, 3.

## Motion

The actor handle supports smooth moves through world coordinates (for Swek's hops) and per-item rise-in animations, using transforms only (`animation-performance`). Before the PR, run `find-animation-opportunities` on the feature and settle what it finds. Everything respects reduced motion (see the motion rules in `foundation/design-system`).

## Left to the builder

Module layout, the exact React integration (string to DOM, or JSX), and memoization. The plan below picks string to DOM and a shared render cache; anything it leaves open stays with the builder.

## Implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Revised after the pre-flight scan, and approved by the lead as proxy (2026-12-15):** findings F1 to F15 are fixed in the tasks below, and the four open decisions are settled in Rulings.

**Goal:** a typed, DOM-free port of the reference voxel engine in `src/engine/`, proven to match the reference on fixed scenes, plus a React `<VoxelScene>` with an actor handle (place, hop, rise-in) and viewport culling that keeps a 30-island path smooth on a phone.

**Architecture:** the core is pure functions from scene data to strings: `render(scene, theme)` returns the viewBox, the markup, and the sorted depth keys. Themes are typed objects that must define every style key. `<VoxelScene>` injects the markup on the client, moves actors imperatively through a handle (no React renders), and leaves out the markup of scenes far from the visible area.

**Tech stack:** TypeScript 6.0.3 (eslint-config-next needs a version below 6.1.0), React 19.3.1 with @types/react 19.3.3, Next.js 16.5.1 (lab page only), Vitest 5.1.2 (node environment for the core, happy-dom 21.0.4 for DOM and React), @playwright/test 1.66.0. No new dependencies.

**Commands:** every `npm` and `npx` command runs with `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/` in front (the shell sets another registry that overrides `.npmrc`). The steps below write it out.

**Spec:** this document, the reference `docs/design/explorations/voxel-engine.js`, and its callers: `05-layouts.html` (`cull`, `toScreen`), `07-path.html` (`islandScene`, hops), `04-city.html` (`placeSwek`, `districtScene`), and `06-lesson.html` (See it, feedback, finish). Also `docs/overview.md`, `CLAUDE.md`, and the design-system Global constraints and motion section (`docs/foundation/design-system/design-system.md`).

**Depends on:** app-shell Tasks 1 and 3 (scaffold, `verify`, the Vitest and Playwright config, `html[data-theme]`, `useDocumentTheme`), both merged. Task 8 needs design-system Task 2 (the gallery build and `test:gallery`). Task 9 needs design-system Task 12 (motion tokens and presets).

### Global constraints

- Everything in the app-shell plan's Global constraints applies (public registries, exact pins, `package-lock.json`, Node 26, no third-party scripts).
- No new runtime or dev dependencies. React tests use `createRoot`, `hydrateRoot`, and `act` from React 19, not a testing library.
- **TypeScript settings** (`tsconfig.json`): `erasableSyntaxOnly` (no enums, namespaces, or parameter properties), `verbatimModuleSyntax` (types come in with `import type`), and `allowImportingTsExtensions`. There is no global `JSX` namespace with @types/react 19.3.3: components return `ReactElement` (imported as a type from `react`). Every `@ts-expect-error` carries a description, or `@typescript-eslint/ban-ts-comment` fails lint.
- **Imports:** relative imports inside `src/engine` carry their `.ts` or `.tsx` extension, as `src/content/schema` does, so the DOM-free part can also run under Node's type stripping at build time. `src/engine/core/types.ts` imports nothing, so Playwright specs can load `STYLE_KEYS` and `SPECIAL_KEYS` from it.
- **DOM-free core:** `src/engine/core/**`, `src/engine/themes/**`, `src/engine/backdrop/**`, and `src/engine/index.ts` never use `document`, `window`, `navigator`, `matchMedia`, `requestAnimationFrame`, `cancelAnimationFrame`, or `performance`. An ESLint `no-restricted-globals` block scoped to those paths enforces it, with `**/*.test.ts` and `**/*.test.tsx` ignored (tests may check `typeof document`). `@/engine` imports and renders in Node.
- DOM access happens only inside functions called on the client (`src/engine/dom/`, `src/engine/react/`, `src/engine/dev/`), never at import time. DOM code calls bare `requestAnimationFrame`, `cancelAnimationFrame`, and `performance.now()` (not `window.` ones), so Vitest's fake timers and spies see them.
- **Node modules:** the repo's ESLint block bans `node:*` imports in `src/**`. `src/engine/testing/reference.ts` is the one engine file added to that block's `ignores`. Only test files and `src/engine/testing/expect-parity.ts` import it. `fixtures.ts`, `parity.ts`, and `normalize.ts` stay browser-safe, because the lab imports `fixtures.ts`.
- **React Compiler lint** (`react-hooks/refs`, `set-state-in-effect`, `immutability`, `globals`, `purity` are errors): no ref reads in render, no synchronous `setState` in an effect body, and client-only flags come from `useSyncExternalStore`.
- The reference file is read-only. Tests read it from `docs/design/explorations/voxel-engine.js`.
- Parity: every parity case renders the same SVG as the reference after `normalizeSvg`. Each intended difference is listed in `REFERENCE_DIFFS` (`src/engine/testing/parity.ts`) with a one-line reason, and a guard test (Task 2) proves no parity case exercises an output difference.
- Theme names are `'light'` and `'dark'`, the same values as `html[data-theme]`.
- The engine defines no durations, easings, or distance tokens. Only `transform` and `opacity` animate. With reduced motion, moves place instantly and rise-in becomes an opacity fade. The one place with timing literals is the lab's `LAB_MOTION` constant in `src/engine/dev/`, until Task 9 replaces it with the design-system tokens.
- Colors: `src/ui/no-raw-colors.test.ts` skips all of `src/engine/`. `app/dev/engine/page.gallery.tsx` is scanned and holds no color literal.
- `/dev/engine` exists only in dev and gallery builds (Rulings, 1). The lab never renders `data-section`, so the gallery's `gating.spec.ts` and the `data-section` production check are unaffected, and it needs no screenshot baseline.
- **Tracker and progress:** tick the Tracker as tasks finish. Commit the tracker, together with the Voxel engine row of the Status table in `docs/foundation/PROGRESS.md`, at the end of each phase: Task 5 (core), Task 8 (React and performance, which ends with the PR hand-off), and Task 9 (motion pass, a later stage). If the four-line header of `docs/foundation/PROGRESS.md` changes, copy it into the root `PROGRESS.md` Status table in the same commit. `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run progress:check` must pass. Hand-off ticks ("voxel-engine Task 6 on `main`") are made after the merge, not in these commits.

### Review focus

1. **An actor exactly on a depth tie** (its key equals an item's key, or two items share a key): expected that the actor draws in front of equal keys and equal-key items keep input order, every time (Task 1 and Task 5 tests).
2. **Very tall stacks** (a 12-floor tower with Swek on the roof or behind it): expected that Swek on the roof draws after every floor, Swek behind draws before them, and the viewBox includes the roof (Task 1 and Task 2 tests).
3. **Fractional coordinates** (flags at `.15` offsets, Swek mid-hop, cliffs at negative z): expected that `actorSlot` matches a brute-force count so actors find the right slot, and that rounding matches the reference, including `-0.0` (Task 1 tests, and the Task 6 mid-hop test).
4. **A style key missing from one theme** (the past `DARK.styles.lot` crash): expected that every key renders in both themes, that a missing key is a type error, and that an unknown key fails with a message naming the key and the theme (Task 2 and Task 3 tests).
5. **30 islands on a phone, inside a scroll container:** expected markup only for islands near the visible area (a bound derived from the island height), the island at the scroller's center always rendered, and no frame over 50ms with 4x CPU throttling in the local `SWK_PERF=1` run (CI checks no frame over 250ms, Rulings, 3). `rootMargin` has to apply to the scroll container, not only the page, or islands just outside it never render (Task 8 tests).
6. **A hydrated page load on a dark page:** expected that no light-theme markup is ever committed, and that `riseIn` hides its items before their first paint even though the markup arrives after hydration (Task 6 and Task 7 tests, Task 8 rise test).

### File structure

```
src/engine/index.ts                   '@/engine': public DOM-free exports (core, themes, backdrop, hop math)
src/engine/core/types.ts              Vec3, Point, Item, Style, Theme, Scene, RenderResult, STYLE_KEYS, SPECIAL_KEYS (imports nothing)
src/engine/core/project.ts            project, fmt, points, faceMaps, quad, edge, line, dot, wave
src/engine/core/rng.ts                rng
src/engine/core/depth.ts              depthKey, ACTOR_BIAS, actorKey, actorSlot, sortByDepth
src/engine/core/robot.ts              robot (Swek)
src/engine/core/render.ts             render, cachedRender, escapeXml
src/engine/core/svg.ts                DEFS_ID, DEFS_SVG, toSvgString
src/engine/core/cull.ts               cullHidden
src/engine/core/geometry.ts           toElementPoint
src/engine/core/hop.ts                footY, hopHeight, hopPoint, referenceSquash, squashTransform
src/engine/themes/textures.ts         texture helpers ported from the reference (not exported from @/engine)
src/engine/themes/light.ts            LIGHT
src/engine/themes/dark.ts             DARK
src/engine/themes/index.ts            THEMES
src/engine/backdrop/sky.ts            sky, skyline
src/engine/dom/index.ts               '@/engine/dom': ensureDefs, placeActor
src/engine/dom/defs.ts                ensureDefs
src/engine/dom/place-actor.ts         placeActor
src/engine/react/index.ts             '@/engine/react' exports
src/engine/react/types.ts             ActorSpec, ActorPose, MoveOptions, MoveOutcome, RiseInOptions, LazyOptions, VoxelSceneHandle, VoxelSceneProps
src/engine/react/voxel-scene.tsx      VoxelScene ('use client')
src/engine/react/use-voxel-render.ts  useVoxelRender (shares cachedRender with VoxelScene)
src/engine/react/use-mounted.ts       useMounted (useSyncExternalStore: false on the server and during hydration)
src/engine/react/actor-motion.ts      the frame loop behind moveActor
src/engine/react/rise-in.ts           animateRiseIn
src/engine/react/use-near-viewport.ts useNearViewport
src/engine/react/voxel-backdrop.tsx   VoxelBackdrop ('use client')
src/engine/testing/reference.ts       loadReference: runs voxel-engine.js in a Node VM (the one engine file allowed node: imports)
src/engine/testing/expect-parity.ts   expectParity (tests only: imports reference.ts and vitest)
src/engine/testing/normalize.ts       normalizeSvg (browser-safe)
src/engine/testing/fixtures.ts        FIXTURES, PARITY_CASES (browser-safe: the lab imports it)
src/engine/testing/parity.ts          REFERENCE_DIFFS, adaptReferenceTheme (browser-safe)
src/engine/dev/engine-lab.tsx         the lab's client component ('use client')
app/dev/engine/page.gallery.tsx       the lab page (dev and gallery builds only; reads searchParams)
src/engine/engine-lint.test.ts        the engine's ESLint rules
src/engine/**/*.test.ts(x)            Vitest, next to the code
tests/gallery/engine.spec.ts          lab checks against the gallery build
tests/e2e/no-gallery.spec.ts          (modified) /dev/engine is absent from production
```

### Task 1: Core geometry, depth keys, and the reference loader

**Files:** create `src/engine/core/types.ts`, `project.ts`, `rng.ts`, `depth.ts`, `src/engine/index.ts`, `src/engine/testing/reference.ts`, `src/engine/core/core.test.ts`, `src/engine/core/depth.test.ts`, and `src/engine/engine-lint.test.ts`. Modify `eslint.config.mjs`.

**Interfaces:**
- Produces in `types.ts`:

```ts
type Vec3 = readonly [x: number, y: number, z: number];
type Point = readonly [x: number, y: number];
type Rng = () => number;
type Tracker = (pts: readonly Point[]) => void;
type FaceMap = (s: number, t: number) => Point;
interface FaceMaps { top: FaceMap; left: FaceMap; right: FaceMap }
type ThemeName = 'light' | 'dark';
const STYLE_KEYS = ['base', 'locked', 'rust', 'bush', 'learned', 'current', 'ghost', 'mastered', 'fading',
  'lot', 'floor', 'roof', 'roofM', 'build', 'road', 'park', 'cliff'] as const;
const SPECIAL_KEYS = ['flag', 'slamp', 'lamp'] as const;
type StyleKey = (typeof STYLE_KEYS)[number];
type SpecialKey = (typeof SPECIAL_KEYS)[number];
type ItemType = StyleKey | SpecialKey | 'robot';
interface Item { x: number; y: number; z: number; t: ItemType; id?: string; dir?: 'x' | 'y' | ''; sprout?: boolean }
type Texture = (m: FaceMaps, r: Rng, u: number, it: Item) => string;
interface Style { top: string; left: string; right: string; stroke?: string; sw?: number; dash?: string; op?: number; tex?: Texture; texUnder?: Texture }
type Special = (it: Item, u: number, track: Tracker) => string;
interface RobotColors { top: string; left: string; right: string; stroke: string; visor: string; eye: string; ridge: string; ant: string; glow?: boolean }
interface TagStyle { cw: number; draw(tx: number, ty: number, ly: number, w: number, text: string): string }
interface DimensionLabels { along: string; across: string }
interface Theme {
  name: ThemeName;
  styles: Record<StyleKey, Style>;
  special: Record<SpecialKey, Special>;
  robot: RobotColors;
  tag: TagStyle;
  decor(into: Item[], free: (x: number, y: number) => boolean): void;
  under(u: number): string;
  over(u: number, track: Tracker, dimensions?: DimensionLabels): string;
}
interface Tag { x: number; y: number; z: number; text: string }
interface Scene { items: readonly Item[]; u: number; pad?: number /* default 0.5 */; tags?: readonly Tag[]; bounds?: readonly Vec3[] }
interface RenderLayers { under?: (u: number) => string; over?: (u: number, track: Tracker) => string }
interface ViewBox { x: number; y: number; w: number; h: number }
interface RenderResult { viewBox: ViewBox; viewBoxAttr: string; markup: string; keys: readonly number[] }
```

- Produces in `project.ts` (reference name in brackets): `project(x, y, z, u): Point` [`P`], `fmt(n): string` [`f1`], `points(ps: readonly Point[]): string` [`pts`], `faceMaps(x, y, z, u): FaceMaps` [`maps`], `quad(m: FaceMap, s0, t0, s1, t1): string` [`Q`], `line(a: Point, b: Point, attrs?: string): string` [`LN`], `edge(m: FaceMap, s0, t0, s1, t1, attrs?: string): string` [`L`], `dot(a: Point, r: number, attrs?: string): string` [`DOT`], `wave(m: FaceMap, t: number, r: Rng, attrs: string): string` [`WAVE`].
- Produces: `rng(x: number, y: number, z: number): Rng`.
- Produces in `depth.ts`: `depthKey(x, y, z): number` (`x + y + z + z * 0.001`), `ACTOR_BIAS = 0.0005`, `actorKey(at: Vec3): number` (`depthKey(...at) + ACTOR_BIAS`), `actorSlot(keys: readonly number[], at: Vec3): number` (index of the first key strictly greater than `actorKey(at)`, else `keys.length`), and `sortByDepth<T extends { x: number; y: number; z: number }>(items: readonly T[]): T[]` (a stable, ascending copy).
- Produces in `index.ts`: the types above (as `export type`) and the values `STYLE_KEYS`, `SPECIAL_KEYS`, `project`, `fmt`, `points`, `faceMaps`, `quad`, `edge`, `line`, `dot`, `wave`, `rng`, `depthKey`, `ACTOR_BIAS`, `actorKey`, `actorSlot`, `sortByDepth`. Later tasks add to it.
- Produces in `testing/reference.ts`: `loadReference()` (memoized, one VM per test file), returning the reference's `P, f1, pts, maps, Q, L, LN, DOT, WAVE, rng, depthKey, robot, placeActor, render, LIGHT, DARK, sky, skyline`, the captured `defs` string, and `renderStrings(items, theme, u, o): { viewBox: string; markup: string }`, which renders a deep copy of `items` into a stub `{ setAttribute, innerHTML }` element. The loader (checked against the real file while planning):

```ts
const src = readFileSync(resolve(process.cwd(), 'docs/design/explorations/voxel-engine.js'), 'utf8') +
  '\n;globalThis.__ref = { P, f1, pts, maps, Q, L, LN, DOT, WAVE, rng, depthKey, robot, placeActor, render, LIGHT, DARK, sky, skyline };';
let defs = '';
const ctx = vm.createContext({ document: { body: { insertAdjacentHTML: (_: string, html: string) => { defs = html; } } } });
new vm.Script(src).runInContext(ctx);
```

- Produces in `eslint.config.mjs`:
  - `'src/engine/testing/reference.ts'` added to the `ignores` of the existing Node-only block (the one whose `files` are `app/**` and `src/**`), so its `node:fs`, `node:path`, and `node:vm` imports pass.
  - A new block: `files: ['src/engine/core/**/*.ts', 'src/engine/themes/**/*.ts', 'src/engine/backdrop/**/*.ts', 'src/engine/index.ts']`, `ignores: ['**/*.test.ts', '**/*.test.tsx']`, rule `no-restricted-globals` as an error for `document`, `window`, `navigator`, `matchMedia`, `requestAnimationFrame`, `cancelAnimationFrame`, and `performance`, each with the message `The engine core is DOM-free. DOM code goes in src/engine/dom/ or src/engine/react/.`

- [x] **Step 1: Write the failing tests.** All three files start with `// @vitest-environment node`. In `core.test.ts`:
  - `project`, `fmt`, `points`, `faceMaps`, `quad`, `edge`, `line`, and `dot` equal the reference for every x and y in `[-3, 0, 2.15, 29]`, z in `[-1, 0, 1.4, 12]`, and u in `[18, 30, 58]`.
  - `fmt(-0.04)` is `'-0.0'`, as in the reference.
  - `wave` equals `WAVE` when each side gets a fresh `rng(2, 1, 8)`.
  - The first 20 values of `rng` equal the reference for `(0, 0, 7)`, `(2.15, 1.15, 8)`, `(0, 0, 6)`, `(29, 29, 47)`, and `(-3, 5, 6)`.
  - Public exports: with `typeof document === 'undefined'`, `Object.keys(await import('@/engine')).sort()` equals the test's sorted `EXPORTS` list, which starts as the Task 1 values above. Each later task adds its names to `EXPORTS`.

  In `depth.test.ts`:
  - `depthKey(1, 2, 3)` is close to `6.003`.
  - Tie (Review focus 1): with `k = actorKey([0, 0, 2])`, `actorSlot([1, k, 3], [0, 0, 2])` is `2`. `actorSlot([], [0, 0, 0])` is `0`.
  - Equal keys keep input order: `sortByDepth` of `a (1,0,1)`, `b (0,1,1)` gives `a, b`, and the reversed input gives `b, a`. Same sum, different z: `(1,0,11)` sorts before `(0,0,12)`.
  - Tall stack (Review focus 2), floors at `(1, 1, z)` for z 1 to 12: `actorKey([0, 0, 1])` (behind) is below every floor's key; `actorKey([1, 1, 13])` (on the roof) is above every floor's key; `actorKey([2, 2, 1])` (in front) is above floors 1 and 2, the floors it overlaps on screen.
  - Fractional (Review focus 3): 500 scenes of 40 items drawn with `rng(n, 0, 0)`, x and y in `[-3, 6]` in steps of 0.05, integer z in `[-1, 40]`. For each scene and 20 actor positions drawn the same way (z in steps of 0.1), `actorSlot(sortByDepth(items).map((it) => depthKey(it.x, it.y, it.z)), at)` equals the brute-force count `items.filter((it) => depthKey(it.x, it.y, it.z) <= actorKey(at)).length`. This compares the sorted slot with an order-free count, so it fails if the sort is wrong.
  - Why the sort changed: in at least one of those 500 scenes, the keys taken in the reference comparator's order `(a.x + a.y + a.z) - (c.x + c.y + c.z) || a.z - c.z` decrease somewhere (8 scenes when checked while planning).
  - Integer parity: for 200 random integer scenes, `sortByDepth` gives the same order as the reference comparator.

  In `engine-lint.test.ts` (same pattern as `src/content/lint-boundary.test.ts`, `ESLint.lintText` with a `filePath`, counting only `no-restricted-globals`, `no-restricted-imports`, and `no-restricted-syntax` messages):
  - `export const t = document.title;` in `src/engine/core/x.ts`, and `export const w = window.innerWidth;` in `src/engine/themes/x.ts`, each give one `no-restricted-globals` message.
  - The same code gives none in `src/engine/core/x.test.ts`, `src/engine/dom/x.ts`, and `src/engine/react/x.tsx`.
  - `import { readFileSync } from 'node:fs'; export { readFileSync };` passes in `src/engine/testing/reference.ts` and is blocked in `src/engine/testing/fixtures.ts` and `src/engine/core/x.ts`.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/engine`. Expected: FAIL, the modules aren't found and the lint cases fail.
- [x] **Step 3:** implement the modules and the ESLint edit. Keep `DX = 0.866` and `DY = 0.5` exactly. `rng` keeps the reference's XOR expression and constants as written, because `^` truncates to 32 bits and parity depends on it.
- [x] **Step 4:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/engine && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run lint && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: PASS. `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/content/lint-boundary` still passes (the content rule is unchanged).
- [x] **Step 5:** check `git status`, then commit: `feat(engine): typed projection, rng, and depth keys`.

### Task 2: `render`, `robot`, and tags

**Files:** create `src/engine/core/robot.ts`, `src/engine/core/render.ts`, `src/engine/testing/normalize.ts`, `src/engine/testing/fixtures.ts`, `src/engine/testing/parity.ts`, `src/engine/testing/expect-parity.ts`, and `src/engine/core/render.test.ts`. Modify `src/engine/index.ts` and `src/engine/core/core.test.ts` (`EXPORTS`).

**Interfaces:**
- Consumes: everything from Task 1.
- Produces: `robot(at: { x: number; y: number; z: number }, u: number, c: RobotColors, track: Tracker): string`, ported verbatim, attribute order included.
- Produces: `render(scene: Scene, theme: Theme, layers?: RenderLayers): RenderResult`.
  - Output order: `layers.under(u)`, then each item as `<g data-k="<key.toFixed(4)>">` (plus `data-id` when the item has an `id`), then `layers.over(u, track)`, then the tags.
  - The bounds track every face, special, robot, tag box, and projected `scene.bounds` point.
  - A tag's box width is `text.length * theme.tag.cw + 18` on the raw text. The text is escaped after measuring.
  - `viewBox` holds the same `fmt`-rounded numbers as `viewBoxAttr`.
  - It never mutates `scene.items`.
  - An item type with no style and no special throws `Error('Unknown item type "<t>" in theme "<name>"')`.
- Produces: `cachedRender(scene: Scene, theme: Theme, layers?: RenderLayers): RenderResult`, which memoizes `render` in nested `WeakMap`s keyed by the `scene`, `theme`, and `layers` objects (one shared key object stands for "no layers"). Callers keep those objects stable (module constants or `useMemo`) to hit the cache. It touches no DOM.
- Produces: `escapeXml(s: string): string` for `&`, `<`, `>`, `"`, and `'`, used on tag text, dimension labels, and IDs.
- Produces in `index.ts`: `render`, `cachedRender`, `robot`, `escapeXml`.
- Produces in `testing/` (all browser-safe except `expect-parity.ts`):
  - `normalizeSvg(s: string): string`, which is `s.replace(/\s+/g, ' ').replace(/>\s+</g, '><').replace(/\s+(\/?>)/g, '$1').trim()`.
  - `ReferenceOptions = { pad?: number; tags?: Tag[]; under?: (u: number) => string; over?: (u: number, track: Tracker) => string }`, the reference `render`'s `o`.
  - `FixtureThemes = { port: Theme; ref: Theme }`. `port` is the theme under test; `ref` is the adapted reference theme.
  - `Fixture = { name: string; build(themes: FixtureThemes): { scene: Scene; layers?: RenderLayers; reference: { items: Item[]; u: number; o: ReferenceOptions } } }`. One description feeds both sides, so they can't drift. `scene` and `layers` use `port` (its `decor`, `under`, and `over`); `reference.items` and `reference.o` use `ref`.
  - `FIXTURES: readonly Fixture[]` (listed below) and `PARITY_CASES: readonly Fixture[]`, which is `FIXTURES` plus 50 random integer scenes named `random-<n>` (`rng(n, 4, 4)`, 30 items, only types both reference themes share).
  - `adaptReferenceTheme(ref: object, name: ThemeName): Theme`, which adds `name`, moves `lamp` into `special` (or `() => ''`), and maps `over(u, track, dimensions)` to the reference's `over(u, track, !!dimensions)`. It is typed `Theme` but holds only the keys the reference has, so code that needs the reference's own key list reads `Object.keys(ref.styles)`.
  - `REFERENCE_DIFFS: readonly { id: ReferenceDiffId; reason: string }[]`, with the ids `escaped-text`, `data-id`, `depth-sort`, `bounds`, `defs-id`, `style-fallbacks`, and `dimension-labels`, each with a one-line reason. `bounds` is an API change with the same output: fixture reference sides keep a tracking `o.over`, as 05 and 07 do.
  - `expectParity(fixture: Fixture, name: ThemeName, port: Theme): void` in `expect-parity.ts`. It builds the fixture with `{ port, ref: adaptReferenceTheme(<reference LIGHT or DARK>, name) }`, renders `render(scene, port, layers)` and `renderStrings(reference.items, <reference LIGHT or DARK>, reference.u, reference.o)`, and asserts that `viewBoxAttr` equals the reference's `viewBox` exactly and that `normalizeSvg(markup)` equals `normalizeSvg` of the reference's `innerHTML`. Only tests import it.
- Fixtures, each in both themes:
  - `island-hash-maps`: the 07 `islandScene` with lessons at levels 2, 1, 0, at u 30 and pad 0.35, with the spots as `bounds` at z + 1.4 (the reference side tracks the same points in `o.over`)
  - `island-not-started`: three unstarted lessons (lots in light; locked and rust in dark)
  - `island-due`: levels 1, 2, 1 with the first one due
  - `island-landmark`: two unstarted lessons plus the landmark and its flag at (2.15, 1.15, 1)
  - `district`: the 04 `districtScene` in its starting state, with roads in x, y, and the corner, parks, street lamps, a build, floors, roofs, roofM, fading, and one tag
  - `finish`: the 06 finish island at u 40, pad 0.4, robot at (2, 1, 2), with no layers
  - `see-buckets`: the 06 See it scene, with 5 buckets, a hot lot, and a stack, at u 34
  - `feedback-right` and `feedback-wrong`: the 06 modal (`learned` or `lot` under a robot) at u 26, pad 0.25
  - `yard`: `decor` on an empty 6 by 6 base with `free` always true, plus `under`, `over` with the dimension labels `{ along: 'UNIT 1-5 · 14 LESSONS · 6 BUILT', across: 'COURSE 1 OF 5' }` (the reference's fixed text, so its side calls `over(u, track, true)`), and one tag, at u 34
  - `every-style`: one block per key in `Object.keys(ref.styles)`, plus a robot, a flag, a slamp, and (dark only) a lamp, in a row

  Until Task 3, tests pass the adapted reference as both `port` and `ref`, so the `yard` fixture's `decor`, `under`, and `over` are only proven against the ported themes in Task 3.

- [x] **Step 1: Write the failing tests** in `render.test.ts` (node environment):
  - Parity: for every case in `PARITY_CASES`, in both themes, `expectParity(case, name, adaptReferenceTheme(ref.LIGHT or ref.DARK, name))`.
  - `REFERENCE_DIFFS` guard (F9): the ids are exactly the seven above, and every `reason` is non-empty. For every case in `PARITY_CASES` in both themes (built with the adapted reference as both themes): no item has an `id`; no tag text or dimension label contains `&`, `<`, `>`, `"`, or `'`; the reference comparator puts `reference.items` in the same order as `sortByDepth`; and every item type exists in that reference theme (`styles`, `special`, `lamp`, or `robot`), so no fallback is exercised.
  - Deep-frozen input items render without throwing and keep their order.
  - An item `{ x: 0, y: 0, z: 0, t: 'base', id: 'L"1' }` renders `data-id="L&quot;1"`.
  - A tag with text `a<b & "c"` renders `a&lt;b &amp; &quot;c&quot;` and no raw `<b`, and its `viewBoxAttr` equals that of the same scene with the tag text `abcdefghi` (the same 9 raw characters).
  - `bounds: [[0, 0, 5]]` at u 30: `viewBox.y <= project(0, 0, 5, 30)[1] - 15`.
  - Tall stack (Review focus 2): floors at `(1, 1, 1..12)` on a 3 by 3 plate at u 30: `viewBox.y <= project(1, 1, 13, 30)[1] - 15`, and `actorSlot(result.keys, [1, 1, 13])` equals `result.keys.length`.
  - Unknown type (Review focus 4): `t: 'nope' as ItemType` throws `Unknown item type "nope" in theme "dark"`.
  - `cachedRender` with the same scene, theme, and layers returns the same object (`toBe`). Another theme or another layers object returns a different one, equal to a fresh `render`.
  - `EXPORTS` in `core.test.ts` adds `render`, `cachedRender`, `robot`, and `escapeXml`.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/engine`. Expected: FAIL.
- [x] **Step 3:** port `robot` and `render`, and write the testing helpers. Use `sortByDepth` for ordering, read `bounds` and `tags` from the scene, and escape tag text and IDs.
- [x] **Step 4:** run the same command, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run lint && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: PASS.
- [x] **Step 5:** check `git status`, then commit: `feat(engine): render and robot match the reference`.

### Task 3: LIGHT and DARK themes, defs, and standalone SVG

**Files:** create `src/engine/themes/textures.ts`, `light.ts`, `dark.ts`, `index.ts`, `src/engine/core/svg.ts`, `src/engine/themes/themes.test.ts`, and `src/engine/themes/themes.type-test.ts`. Modify `src/engine/index.ts` and `src/engine/core/core.test.ts` (`EXPORTS`).

**Interfaces:**
- Consumes: Tasks 1 and 2.
- Produces: `LIGHT: Theme`, `DARK: Theme`, and `THEMES: Record<ThemeName, Theme>`, each declared with `satisfies Theme`, so a missing style or special key is a type error.
- Style values are the reference's final state after all its `Object.assign` calls. For example, `LIGHT.styles.fading` is the washed-out ink version with `winA` windows, `DARK.styles.build` is `DARK.styles.current`, and `DARK.styles.lot` is `DARK.styles.base`.
- Shared style objects (`DARK.styles.lot === DARK.styles.base`, `DARK.styles.build === DARK.styles.current`, and the fallbacks) are named consts declared before the theme literal, which then uses them by name.
- Fallbacks: `LIGHT.styles.rust = LIGHT.styles.locked`, `LIGHT.styles.bush = LIGHT.styles.park`, `DARK.styles.ghost = DARK.styles.locked`, and `LIGHT.special.lamp` returns `''`. Each carries a `// fallback (Rulings, 2)` comment.
- `LIGHT.over(u, track, dimensions)` draws the dimension lines only when `dimensions` is given, using `escapeXml(dimensions.along)` and `escapeXml(dimensions.across)` in place of the fixed text. `DARK.over` ignores `dimensions`.
- Produces in `svg.ts`:
  - `DEFS_ID = 'swk-voxel-defs'`
  - `DEFS_SVG: string`, the reference's hidden defs `<svg>` with ` id="swk-voxel-defs"` inserted right after `<svg`
  - `toSvgString(result: RenderResult, opts?: { attrs?: Record<string, string>; withDefs?: boolean }): string`, for build-time use such as the app icon
- Produces in `index.ts`: `LIGHT`, `DARK`, `THEMES`, `DEFS_ID`, `DEFS_SVG`, `toSvgString`.

- [x] **Step 1: Write the failing tests.** In `themes.test.ts` (node environment):
  - Parity: every case in `PARITY_CASES`, in both themes, passes `expectParity(case, name, THEMES[name])`. This includes `yard` with its dimension labels, so there is no separate `over` case.
  - `decor` pushes the same items as the reference for `free = () => true` and for `free = (x) => x !== 0`.
  - Every key (Review focus 4): for each style key and theme, `render({ items: [{ x: 0, y: 0, z: 0, t: key }], u: 30 }, THEMES[name])` doesn't throw and contains `<polygon`. Each special key renders in both themes without throwing.
  - Fallbacks are the same objects: `DARK.styles.lot === DARK.styles.base`, `LIGHT.styles.rust === LIGHT.styles.locked`, `LIGHT.styles.bush === LIGHT.styles.park`, and `DARK.styles.ghost === DARK.styles.locked`.
  - `normalizeSvg(DEFS_SVG)` equals `normalizeSvg(defs.replace('<svg', '<svg id="swk-voxel-defs"'))`, where `defs` is the reference's captured string.
  - `toSvgString(result, { withDefs: true })` starts with `<svg xmlns="http://www.w3.org/2000/svg" viewBox="<result.viewBoxAttr>"` and contains `<pattern id="hA_L"`.
  - `EXPORTS` in `core.test.ts` adds `LIGHT`, `DARK`, `THEMES`, `DEFS_ID`, `DEFS_SVG`, and `toSvgString`.

  In `themes.type-test.ts` (checked by `typecheck` only; Vitest doesn't pick it up). Each value is exported so `no-unused-vars` passes:

```ts
import type { Theme } from '../core/types.ts';
declare const noLot: Omit<Theme['styles'], 'lot'>;
declare const noLamp: Omit<Theme['special'], 'lamp'>;
// @ts-expect-error a styles object without lot is not a Theme['styles']
export const missingLot: Theme['styles'] = noLot;
// @ts-expect-error a special object without lamp is not a Theme['special']
export const missingLamp: Theme['special'] = noLamp;
```
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/engine && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: FAIL.
- [x] **Step 3:** port the textures and both themes as typed object literals (no runtime `Object.assign` chains). The helper names (`builtTex`, `holoTex`, `scrapTex`, `soilTex`, `grassTop`, `machineTex`, `metalTex`, `winA`, `scaffold`, `canopy`, and so on) stay internal to `textures.ts`.
- [x] **Step 4:** run the same command, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run lint`. Expected: PASS.
- [x] **Step 5:** check `git status`, then commit: `feat(engine): light and dark themes with every style key`.

### Task 4: Backdrop and scene helpers

**Files:** create `src/engine/backdrop/sky.ts`, `src/engine/core/cull.ts`, `src/engine/core/geometry.ts`, and `src/engine/core/helpers.test.ts`. Modify `src/engine/index.ts` and `src/engine/core/core.test.ts` (`EXPORTS`).

**Interfaces:**
- Produces: `sky(seed: number, moon: boolean): string` and `skyline(seed: number): string`, the full `<svg class="sky">` and `<svg class="skyline">` strings. They use the defs, so the page needs `ensureDefs` (Task 5), which `VoxelBackdrop` calls (Task 6).
- Produces: `cullHidden(items: readonly Item[]): Item[]` (the 05 `cull`). It drops a `cliff` when the cells at +x, +y, and +z are all solid. Solid means an item at integer x and integer y whose type isn't `robot`, `flag`, `slamp`, or `lamp`. No other items are dropped. The two differences from 05 (`lamp`, integer `y`) are deliberate (Decisions).
- Produces: `toElementPoint(viewBox: ViewBox, elementWidth: number, p: Point): Point` (the 05 `toScreen`), which scales by `elementWidth / viewBox.w` from the viewBox origin. Islands use it to place their invisible buttons.
- Produces in `index.ts`: `sky`, `skyline`, `cullHidden`, `toElementPoint`.

- [x] **Step 1: Write the failing tests** (node environment):
  - `normalizeSvg(sky(seed, moon))` and `normalizeSvg(skyline(seed))` equal `normalizeSvg` of the reference's output for seeds 0 to 9, with the moon on and off.
  - A 3 by 3 plate at z 0 over cliffs at z -2 and -1 (27 items): `cullHidden` returns 19 items, and drops `(0,0,-2)` and `(0,0,-1)` but keeps `(2,0,-1)` (open at +x).
  - Replacing the plate block at (0, 0, 0) with a robot keeps `(0, 0, -1)`, and so does replacing it with a lamp, or with a flag at (0.15, 0.15, 0). The input array is unchanged.
  - `toElementPoint({ x: -10, y: -20, w: 200, h: 100 }, 100, [10, 0])` is `[10, 10]`.
  - `EXPORTS` in `core.test.ts` adds `sky`, `skyline`, `cullHidden`, and `toElementPoint`.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/engine`. Expected: FAIL.
- [x] **Step 3:** implement the three modules.
- [x] **Step 4:** run the same command, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run lint && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: PASS.
- [x] **Step 5:** check `git status`, then commit: `feat(engine): sky, skyline, hidden-block culling, element points`.

### Task 5: DOM placement, defs, and hop math

**Files:** create `src/engine/dom/index.ts`, `src/engine/dom/defs.ts`, `src/engine/dom/place-actor.ts`, `src/engine/core/hop.ts`, `src/engine/dom/dom.test.ts` (happy-dom), and `src/engine/core/hop.test.ts` (node). Modify `src/engine/index.ts`, `src/engine/core/core.test.ts` (`EXPORTS`), this doc's Tracker, and `docs/foundation/PROGRESS.md`.

**Interfaces:**
- Produces: `ensureDefs(doc?: Document): void`. It inserts `DEFS_SVG` at the start of `doc.body` once, and later calls do nothing. It never removes the defs. `doc` defaults to the global document, read at call time.
- Produces: `placeActor(svg: SVGSVGElement, g: SVGGElement, at: Vec3, u: number, extraTransform?: string): void`. It moves `g` before the first direct child `g[data-k]` whose numeric `data-k` is greater than `actorKey(at)` (or to the end), only if `g` isn't already there. Then it sets `transform` to `translate(fmt(px),fmt(py))` plus `extraTransform`. It walks `svg.children` instead of using `:scope >` selectors. Its doc comment notes that it compares the rounded `data-k` (4 decimals) while `actorSlot` uses unrounded keys: the two agree on every tie and differ only for keys within 5e-5 of `actorKey`.
- Produces in `dom/index.ts` (the public path `@/engine/dom`, the overview's "Engine API" `placeActor`): `ensureDefs` and `placeActor`.
- Produces in `hop.ts` (exported from `@/engine`):
  - `footY(u: number): number`, which is `project(0.5, 0.5, 0, u)[1]`
  - `hopHeight(from: Vec3, to: Vec3): number`, which is `0.9 + Math.max(0, to[2] - from[2]) * 0.5`
  - `hopPoint(from: Vec3, to: Vec3, t: number, height: number): Vec3`, linear in x, y, and z, plus `4 * height * t * (1 - t)` on z
  - `referenceSquash(t: number): number`, which is `t > 0.88 ? 1 - 0.16 * ((t - 0.88) / 0.12) : 1` (from 07-path)
  - `squashTransform(u: number, squash: number): string`, which is `''` when `squash` is 1, otherwise `` ` translate(0,${fmt(f)}) scale(${fmt(1 + (1 - squash) * 0.6)},${squash.toFixed(3)}) translate(0,${fmt(-f)})` `` with `f = footY(u)`

- [x] **Step 1: Write the failing tests.** In `dom.test.ts`, the svg is built from the `finish` fixture's `render` output, without its robot item:
  - After `placeActor(svg, g, [0, 1, 2], 40)`, the number of `g[data-k]` siblings before `g` equals `actorSlot(result.keys, [0, 1, 2])`.
  - Tie (Review focus 1): with children `data-k="1.0000"`, `"2.0025"`, `"3.0000"` and an actor at `[0, 0, 2]`, `g` sits right after the middle child.
  - `placeActor(svg, g, [1, 0, 0], 30)` sets `transform` to `translate(26.0,15.0)`. With `squashTransform(30, 0.92)` as the extra, it's `translate(26.0,15.0) translate(0,15.0) scale(1.0,0.920) translate(0,-15.0)`.
  - Placing again at the same position doesn't call `svg.insertBefore` (spy).
  - For 20 positions, some of them fractional, the reference `placeActor` on a copy of the same svg gives the same sibling index and transform. happy-dom 21.0.4 runs the reference's `:scope >` selector (checked in the pre-flight scan), so this case is required.
  - `ensureDefs(document)` called twice leaves exactly one `#swk-voxel-defs`, and it contains `pattern#hA_L`.
  - `Object.keys(await import('@/engine/dom')).sort()` is `['ensureDefs', 'placeActor']`.

  In `hop.test.ts`:
  - `hopHeight([0, 0, 1], [0, 0, 3])` is 1.9, and `hopHeight([0, 0, 3], [0, 0, 1])` is 0.9.
  - `hopPoint(a, b, 0, h)` equals `a`, and at `t = 1` it equals `b`. At `t = 0.5`, z is the midpoint plus `h`.
  - `referenceSquash` is 1 at 0.5, close to 0.92 at 0.94, and 0.84 at 1.
  - `squashTransform(30, 1)` is `''`, and `squashTransform(30, 0.92)` is ` translate(0,15.0) scale(1.0,0.920) translate(0,-15.0)`.
  - `EXPORTS` in `core.test.ts` adds `footY`, `hopHeight`, `hopPoint`, `referenceSquash`, and `squashTransform`.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/engine`. Expected: FAIL.
- [x] **Step 3:** implement the four modules.
- [x] **Step 4:** run the same command, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run lint && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: PASS.
- [x] **Step 5 (end of the core phase):** tick Tasks 1 to 5 in the Tracker. In `docs/foundation/PROGRESS.md`, set the Voxel engine row of the Status table to `5 of 9` and `Tasks 1 to 5 done; 6 to 8 next`. If the four-line header changes, copy it into the root `PROGRESS.md` in the same commit. Run `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run progress:check`. Check `git status`, then commit them with the code: `feat(engine): DOM actor placement, defs, and hop math`.

### Task 6: `<VoxelScene>` and the actor handle

**Files:** create `src/engine/react/index.ts`, `types.ts`, `voxel-scene.tsx`, `use-voxel-render.ts`, `use-mounted.ts`, `actor-motion.ts`, `voxel-backdrop.tsx`, and `voxel-scene.test.tsx`.

**Interfaces:**
- Consumes: `render`, `cachedRender`, `THEMES`, `robot`, `placeActor`, `ensureDefs`, `sky`, `skyline`, the hop helpers, and `useDocumentTheme` from `@/shell/use-document-theme` (app-shell Task 3).
- Produces in `types.ts`, and from `@/engine/react`:

```ts
interface ActorSpec { id: string; at: Vec3 }        // drawn with robot() in the scene's theme
interface ActorPose { squash?: number }             // 1 = standing
interface MoveOptions {
  durationMs: number;                               // a design-system motion token
  height?: number;                                  // arc height in blocks; default hopHeight(from, to); 0 = straight line
  squash?: (t: number) => number;                   // default referenceSquash
  easing?: (t: number) => number;                   // default linear, as in the mockups
  reducedMotion?: boolean;                          // default: matchMedia('(prefers-reduced-motion: reduce)') at call time
}
type MoveOutcome = 'done' | 'interrupted';
interface RiseInOptions {
  durationMs: number; staggerMs: number; easing: string; fadeMs: number;   // design-system motion tokens
  distance?: number;                                // in the svg's user units; default u (one block) until Task 9 (Rulings, 4)
  reducedMotion?: boolean;
}
interface LazyOptions { root?: RefObject<Element | null>; rootMargin?: string }
interface VoxelSceneHandle {
  placeActor(id: string, at: Vec3, pose?: ActorPose): void;
  moveActor(id: string, to: Vec3, opts: MoveOptions): Promise<MoveOutcome>;
  getActor(id: string): Vec3 | undefined;
  riseIn(ids: readonly string[], opts: RiseInOptions): Promise<void>;   // Task 6 stub, Task 7 implements
}
interface VoxelSceneProps {
  scene: Scene;
  theme: ThemeName;
  layers?: RenderLayers;
  actors?: readonly ActorSpec[];
  lazy?: boolean | LazyOptions;                     // Task 6 stub, Task 8 implements; default false
  label?: string;                                   // role="img" and aria-label; without it, aria-hidden="true"
  className?: string;
  ref?: Ref<VoxelSceneHandle>;                      // React 19 ref prop
}
```

- Produces from `@/engine/react` (with the types above):

```ts
function VoxelScene(props: VoxelSceneProps): ReactElement;                       // voxel-scene.tsx
function useVoxelRender(scene: Scene, theme: ThemeName, layers?: RenderLayers): RenderResult;   // cachedRender(scene, THEMES[theme], layers) in a useMemo
function useMounted(): boolean;                                                  // false on the server and during hydration
export { useDocumentTheme } from '@/shell/use-document-theme';                   // re-export; app-shell owns and tests it
function VoxelBackdrop(props: { theme: ThemeName; seed: number; moon?: boolean; className?: string }): ReactElement | null;
```

- Behavior:
  - `voxel-scene.tsx` and `voxel-backdrop.tsx` start with `'use client'`.
  - `useMounted()` is `useSyncExternalStore(subscribeNever, () => true, () => false)`, never state set in an effect (`react-hooks/set-state-in-effect`).
  - The svg always gets `viewBox` from `useVoxelRender(scene, theme, layers)`. On the server and during hydration (`useMounted()` false), it holds no markup and has `data-rendered="false"`. Callers pass `theme` from `useDocumentTheme()`, which is also a `useSyncExternalStore`, so both hooks leave their server snapshots in the same post-hydration render and the markup never commits in the server's light theme on a dark page.
  - Once mounted, the svg gets the markup through `dangerouslySetInnerHTML` and `data-rendered="true"`. String to DOM is my call, because parity is string-based. `ensureDefs()` runs in a layout effect, before the first paint with markup.
  - Each actor is a `<g class="voxel-actor" data-actor="<id>">` holding `robot({ x: 0, y: 0, z: 0 }, u, theme.robot, () => {})`, created and slotted by `placeActor` in a layout effect keyed on the markup. When the markup changes (theme or scene), React resets the svg's content, and the actors are re-created at their live positions.
  - The handle comes from `useImperativeHandle`. Handle calls never cause a React render.
  - `moveActor` runs on bare `requestAnimationFrame` (`actor-motion.ts`). The start time is `performance.now()` at the call. Each frame: `t = min(1, (performance.now() - start) / durationMs)`, position `hopPoint(from, to, easing(t), height)`, then `placeActor` with `squashTransform(u, squash(t))`. The last frame places the actor at `to` with no squash. The actor's live position (what `getActor` returns, and where an interrupting move starts) is the position of the last drawn frame.
  - A new `moveActor` or `placeActor` for the same ID interrupts the running move (it resolves `'interrupted'`), and the new move starts from the live position. Unmounting interrupts and cancels the frame. With reduced motion, the actor is placed at `to` and the promise resolves `'done'` without requesting a frame.
  - The `actors` prop is compared by value with its previous value, which is kept in a ref read and written only inside the layout effect (`react-hooks/refs`). A changed `at` places that actor there at once. An equal value never snaps back an actor that was moved.
  - Labels printed on blocks (See it) go in `layers.over`, drawn after the items, as in 06-lesson.
  - Task 6 stubs: `riseIn` resolves at once without animating (Task 7 replaces it), and `lazy` is accepted but treated as always near (Task 8 replaces it). No Task 6 test covers either.
  - `VoxelBackdrop` renders nothing in light mode, on the server, and during hydration. Once mounted in dark mode, it calls `ensureDefs()` in a layout effect and renders `<div className={className} aria-hidden="true">` holding `sky(seed, moon ?? false) + skyline(seed)` through `dangerouslySetInnerHTML`. The engine ships no CSS: the caller positions `.sky` and `.skyline` through `className` (Path home owns the CSS, after 07-path).

- [x] **Step 1: Write the failing tests** (happy-dom, `createRoot`, `hydrateRoot`, and `act`, `vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })`). Fake frames land every 16ms from when the timers are installed, and each move starts at clock 0. Where a test depends on frame timing, it computes the last drawn frame's `t` as `Math.floor(ms / 16) * 16 / durationMs` and compares positions with `toBeCloseTo(value, 6)`. If the fake frame spacing differs, derive `t` from the recorded `performance.now()` of the last frame, never from the call time.
  - `renderToString` of a scene contains `<svg`, `data-rendered="false"`, and `viewBox="<render(scene, THEMES.light).viewBoxAttr>"`, and no `<polygon`.
  - After mount, the `g[data-k]` count equals the item count, and with two scenes mounted there is exactly one `#swk-voxel-defs`.
  - Dark hydration (F6): with `document.documentElement.dataset.theme = 'dark'`, a parent that passes `theme={useDocumentTheme()}` is rendered with `renderToString` (light viewBox, no markup), put in a container, and hydrated with `hydrateRoot` inside `act`. A `MutationObserver` on the container (subtree, child list, and attributes) checks every added node's subtree for a fill that appears in `render(scene, THEMES.light).markup` and not in the dark markup (picked by the test from the two outputs): it never finds one. At the end, `viewBox` is the dark `viewBoxAttr`, the markup is the dark markup, and `onRecoverableError` was never called.
  - Shared render: a sibling calling `useVoxelRender(scene, 'light')` with the same scene object gets the same object (`toBe`) as `cachedRender(scene, THEMES.light)`.
  - On the `finish` fixture with `actors={[{ id: 'swek', at: [2, 1, 2] }]}`, `g[data-actor="swek"]` has `actorSlot(keys, [2, 1, 2])` `g[data-k]` siblings before it, and its transform is the `fmt`-rounded `project(2, 1, 2, 40)`.
  - Once the mount settles, 10 `handle.placeActor` calls add no renders to a `<Profiler>` around the scene.
  - `moveActor('swek', [0, 1, 3], { durationMs: 480 })`: after advancing 450ms, the last frame was at 448ms (`t` about 0.93, past 0.88), so the transform contains `scale(`. After advancing to 480ms, the frame at `t = 1` places it at the target. Once microtasks flush, the promise resolves `'done'`, `getActor` is `[0, 1, 3]`, and the transform has no `scale`.
  - Mid-hop (Review focus 3): a hop from `[0, 0, 1]` to `[2, 2, 1]` past a tower at `(1, 1, 1..6)`, sampled every frame. The count of `g[data-k]` before the actor never goes down, and it ends after floors 1 and 2 and before floor 3.
  - Interrupt (F8): start a 480ms move, advance 200ms, then start another to `[2, 1, 2]`. The first resolves `'interrupted'`. Right after the second call, before any frame, `getActor` equals `hopPoint(from, to, t, h)` with `t = Math.floor(200 / 16) * 16 / 480` (the frame at 192ms), and the second move's first frame starts from there.
  - With `reducedMotion: true`, the move resolves `'done'`, `requestAnimationFrame` is never called (spy), and the actor is at `to`.
  - Switching the theme from light to dark mid-move turns the actor's top face fill to `#4fc0b6`, and the move still ends at `to`.
  - Unmounting mid-move resolves `'interrupted'` and calls `cancelAnimationFrame`. No frame runs after that.
  - Re-rendering with an equal new `actors` array after a move leaves the actor where it moved to. A changed `at` moves it there.
  - With `label="Hash Maps island"`, the svg has `role="img"` and that `aria-label`. Without a label, it has `aria-hidden="true"`.
  - `VoxelBackdrop` renders nothing in light mode and in `renderToString`. Mounted in dark mode it renders `svg.sky` and `svg.skyline`, and `#swk-voxel-defs` exists.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/engine/react`. Expected: FAIL.
- [x] **Step 3:** implement the components, the hooks, and the frame loop.
- [x] **Step 4:** run the same command, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run lint && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck` (the React Compiler rules run in `lint`). Expected: PASS.
- [x] **Step 5:** check `git status`, then commit: `feat(engine): VoxelScene with an actor handle for hops`.

### Task 7: Rise-in animations

**Files:** create `src/engine/react/rise-in.ts` and `src/engine/react/rise-in.test.tsx`. Modify `voxel-scene.tsx`.

**Interfaces:**
- Consumes: `RiseInOptions` (Task 6, `types.ts`).
- Produces: `animateRiseIn(svg: SVGSVGElement, ids: readonly string[], u: number, opts: RiseInOptions): Promise<void>`.
  - Its targets are the direct-child `g[data-id]` elements in `ids`, ordered by `data-k`, so items go back to front and bottom floor first. These wrappers carry no `transform` attribute, so the CSS transform overrides nothing.
  - It calls `element.animate` with keyframes `[{ transform: 'translateY(<distance>px)', opacity: 0 }, { transform: 'translateY(0px)', opacity: 1 }]`, where `distance` is `opts.distance ?? u`: one block, in the svg's user units (CSS px on an SVG child are user units). That default holds until Task 9 (Rulings, 4). Options: `{ duration: durationMs, delay: index * staggerMs, easing, fill: 'backwards' }`.
  - With reduced motion, the keyframes are `[{ opacity: 0 }, { opacity: 1 }]`, with `duration: fadeMs` and no delay.
  - It resolves when every animation's `finished` settles. Unknown IDs are skipped, and an empty list resolves at once.
- `handle.riseIn(ids, opts)` (F5):
  - When the svg has `data-rendered="true"`, it calls `animateRiseIn` at once.
  - Otherwise (on the server snapshot during hydration, or before mount), it queues the call and returns a promise for it. The scene runs queued calls in its layout effect right after the markup and actors commit, before paint, so `fill: 'backwards'` hides the items before their first paint. A caller can call it from its own `useLayoutEffect` on any load.
  - Unmounting resolves queued calls without animating. (Task 8 adds: a lazy scene that isn't near resolves at once.)

- [x] **Step 1: Write the failing tests**, with `Element.prototype.animate` stubbed as `vi.fn(() => ({ finished: Promise.resolve(), cancel: vi.fn() }))`:
  - Three IDs passed out of order are animated in `data-k` order, with delays 0, 60, and 120 for `staggerMs: 60`, and `translateY(30px)` at u 30 with no `distance`. With `distance: 12`, it's `translateY(12px)`.
  - Every keyframe has only `transform` and `opacity` keys.
  - Reduced motion: the keyframes hold only `opacity`, `duration` equals `fadeMs`, and `delay` is 0.
  - Unknown IDs are ignored, and `[]` resolves without calling `animate`.
  - Hydrated load (F5): the `finish` fixture with IDs on three items. A parent calls `handle.riseIn` for them from its own `useLayoutEffect`. Its server HTML comes from `renderToString`, then it is hydrated with `hydrateRoot` inside `act`. While the svg is empty, the promise is pending and `animate` hasn't been called. A `MutationObserver` on the container checks, for every added `g[data-id]` of the three, that `animate` was already called on it when the record is delivered (records arrive after the synchronous commit and its layout effects). In the end `animate` was called once per ID, and the promise resolves.
  - Client mount (`createRoot`): the same three items, with the same check and the same result.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/engine/react/rise-in.test.tsx`. Expected: FAIL.
- [x] **Step 3:** implement `animateRiseIn` and wire `handle.riseIn` to it, with the queue.
- [x] **Step 4:** run `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/engine/react && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run lint && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: PASS.
- [x] **Step 5:** check `git status`, then commit: `feat(engine): rise-in animations with a reduced-motion fade`.

### Task 8: Viewport culling, the lab page, and the performance check

**Files:** create `src/engine/react/use-near-viewport.ts`, `src/engine/react/lazy.test.tsx`, `src/engine/dev/engine-lab.tsx`, `app/dev/engine/page.gallery.tsx`, and `tests/gallery/engine.spec.ts`. Modify `voxel-scene.tsx`, `tests/e2e/no-gallery.spec.ts`, this doc's Tracker, and `docs/foundation/PROGRESS.md`. Depends on design-system Task 2 (the gallery build and `test:gallery`).

**Interfaces:**
- Produces: `useNearViewport(ref: RefObject<Element | null>, opts: LazyOptions, enabled: boolean): boolean`.
  - Hooks can't be conditional, so `VoxelScene` always calls it, with `enabled = !!lazy`. When `enabled` is false it returns true and creates no observer.
  - Whether `IntersectionObserver` exists comes from `useSyncExternalStore` (client: `typeof IntersectionObserver !== 'undefined'`; server: `true`). When it is missing, the hook returns true.
  - Otherwise, the near state starts `false` (`useState`) and is set only from the observer's callback (never synchronously in an effect). The observer is created in a passive `useEffect`, after the commit, so `opts.root?.current` is set by then: `root = opts.root?.current ?? null`, `rootMargin = opts.rootMargin ?? '100% 0px'`. It is disconnected on cleanup and recreated when `enabled`, `rootMargin`, or the root element changes. It's true while the element intersects.
- `lazy` on `VoxelScene`: while the scene isn't near, the svg keeps its `viewBox` (from the shared `useVoxelRender`, so a culled scene costs one cached render and the layout doesn't shift) but holds no markup, with `data-rendered="false"`. Actors keep their live positions and return when the scene is near again. `moveActor` resolves `'done'` at once with the actor at `to`, and `riseIn` resolves at once.
- Lab page (Rulings, 1):
  - `app/dev/engine/page.gallery.tsx` is an async server component. It reads `searchParams` (a `Promise` in Next 16) and passes `view`, `islands`, and `scroller` to `<EngineLab>`, so nothing calls `useSearchParams` (which would need a `<Suspense>` boundary to build). Unknown values fall back to the defaults.
  - `src/engine/dev/engine-lab.tsx` starts with `'use client'`. Its root carries `data-engine-lab` (the marker the production check looks for) and never renders `data-section`. It follows `useDocumentTheme()`.
  - `view=gallery` (default): one cell per key, `[data-style-key="<key>"]` for each `STYLE_KEYS` entry and `[data-special-key="<key>"]` for each `SPECIAL_KEYS` entry, each a `VoxelScene` of that one item, plus a `VoxelBackdrop`. The fallback cells (light `rust`, `bush`, and `lamp`; dark `ghost`) carry `data-fallback="true"` and a visible "fallback" label, for the later visual review (Rulings, 2).
  - `view=path`: `islands=<n>` islands (default 30, clamped to 1 to 60) built from the `island-*` fixtures in turn (`build({ port: THEMES[theme], ref: THEMES[theme] })`), each `lazy`. With `scroller=1`, they sit in an `overflow: auto` column like 07-path's `#pathcol`, passed as `lazy.root`. Swek stands on the middle island.
  - `view=hop`: one island with Swek and a Hop button that calls `moveActor`.
  - `view=rise`: one island whose three items get `riseIn` from a `useLayoutEffect`.
  - The lab adds IDs to the island items itself (`<island index>-<item index>`), because the fixtures carry none (`data-id` is a reference difference).
  - Timings: the lab's literals live in one `LAB_MOTION` constant (hop 480ms; rise 520ms, 60ms stagger, 120ms fade, `cubic-bezier(.2, .8, .2, 1)`), until Task 9 replaces them with the design-system tokens.
  - Ready marker: after mount and two animation frames, the lab sets `data-ready="true"` and `data-mount-ms` (`Math.round(performance.now())`, the time from navigation start) on its root through a ref, not state.

- [x] **Step 1: Write the failing tests.** In `lazy.test.tsx` (happy-dom, with a stub `IntersectionObserver` that records its callback, element, and options):
  - With `lazy` and no intersection, the svg has `data-rendered="false"`, its `viewBox`, and zero `g[data-k]`.
  - After an intersection, the markup and the actor appear. After the scene leaves, they're removed. An actor moved through the handle while hidden comes back at its new position.
  - The observer gets `rootMargin: '100% 0px'` and the element from `lazy.root`, and is created only after mount.
  - Without `lazy`, no observer is created.
  - With no `IntersectionObserver` global, a lazy scene renders right away.
  - `riseIn` on a hidden lazy scene resolves at once without calling `animate`.

  In `tests/gallery/engine.spec.ts` (run against the gallery build):
  - Gallery, every project: `/dev/engine?view=gallery` logs no console errors or page errors, every `[data-style-key]` and `[data-special-key]` cell for `STYLE_KEYS` and `SPECIAL_KEYS` (imported from `src/engine/core/types.ts`) holds a `g[data-k]`, there are 3 `[data-fallback="true"]` cells in light and 1 in dark, and the dark projects show `svg.sky`.
  - 30 islands (Review focus 5), in a `test.describe` tagged `@perf` with `test.describe.configure({ mode: 'serial' })`, skipped unless `browserName === 'chromium'` and the project name starts with `phone` (so `phone` and `phone-dark`, not the WebKit phones):
    - Each run waits for `[data-engine-lab][data-ready="true"]`, attaches `data-mount-ms` as a test annotation, then starts a `PerformanceObserver` for `long-animation-frame` without `buffered`, so the 30-island first mount stays out of the measured window.
    - It measures the island height `h` (the first island's bounding box) and the visible height `H` (the viewport, or the scroller with `scroller=1`). The bound is `Math.ceil(3 * H / h) + 2`: `rootMargin: '100% 0px'` keeps about three heights of islands, plus one partial island at each edge.
    - It scrolls from the bottom to the top at 40px per frame and samples every frame.
    - Coarse check (every run, CI included, Rulings, 3): at every sample, the count of `svg[data-rendered="true"]` is at least 1 and at most the bound, and no `long-animation-frame` entry is longer than 250ms. Run once with the page scrolling and once with `scroller=1`. In the scroller run, the island at the scroller's center is rendered at every sample.
    - Strict check (only with `SWK_PERF=1`, skipped otherwise, so CI never runs it): the same two runs with 4x CPU throttling set through CDP `Emulation.setCPUThrottlingRate`, expecting zero `long-animation-frame` entries (only frames over 50ms are reported).
  - Culled Swek: after Swek's island is scrolled out of range and back, `g[data-actor="swek"]` has the same transform as before.
  - Hop, `view=hop`: a `MutationObserver` records every value of the actor's `transform`. Clicking Hop gives more than 3 distinct values between the start and the target, and the last one is the target. With `reducedMotion: 'reduce'`, it changes exactly once, to the target.
  - Rise, `view=rise` (a full page load, so the hydrated path): an init script (`page.addInitScript`) installs a `MutationObserver` that records `el.getAnimations().length` for each `g[data-id]` when its insertion record is delivered. Each of the three items had exactly one animation by then, so it was hidden before its first paint. Its keyframes use only `transform` and `opacity`. After pausing every animation in `document.getAnimations()` and setting `currentTime = 0`, each item's computed opacity is `'0'`. With reduced motion, the keyframes hold only `opacity`.

  In `tests/e2e/no-gallery.spec.ts`, add (Rulings, 1): `/dev/engine` returns 404, and no file in `.next/static` contains `data-engine-lab`.
- [x] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/engine && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- engine`. Expected: FAIL.
- [x] **Step 3:** implement `useNearViewport`, the `lazy` prop, and the lab page.
- [x] **Step 4:** run the same command, then:
  - `SWK_PERF=1 NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- --grep @perf --workers=1` (the strict check, locally). Record the `data-mount-ms` values for both runs here.
  - `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test no-gallery` (the production check).
  - `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run lint && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`.

  Expected: PASS.
- [x] **Step 5 (end of the React and performance phase):** tick Tasks 6 to 8 in the Tracker. In `docs/foundation/PROGRESS.md`, set the Voxel engine row to `8 of 9 (Task 8 phone check at the MVP)` and `Tasks 1 to 8 done; Task 9 waits on design-system Task 12`. If the four-line header changes, copy it into the root `PROGRESS.md` in the same commit. Run `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run progress:check`. Check `git status` (no test output, traces, or screenshots staged), then commit with the code: `feat(engine): viewport culling and the 30-island performance check`. Run `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run verify` before the hand-off.
- [ ] **Step 6 (at the MVP; it doesn't block ticking Task 8):** check on a mid-range Android phone in dark mode, recording a performance trace while scrolling (Chrome remote debugging). The lab isn't in production or preview builds, so use either a local gallery build reached over the local network (`/dev/engine?view=path&scroller=1`) or the real path home on the MVP preview. Record the longest frame here.

### Task 9: Motion pass

Starts after design-system Task 12 (motion tokens and the `rise` and `land` presets in `@/ui`) is on this branch.

- [ ] **Step 1:** run `find-animation-opportunities` on `src/engine/react` and `src/engine/dev`, and settle what it finds. Timings stay with the callers' design-system tokens, never in the engine.
- [ ] **Step 2: Reconcile with the design-system motion presets** (Rulings, 4):
  - The lab's `LAB_MOTION` literals become the `motion` tokens from `@/ui`: rise uses the `rise` preset's duration and easing, the reduced-motion fade uses `quick`, and the hop and the stagger use the values the Task 11 approval assigns them. `LAB_MOTION` is removed.
  - `RiseInOptions.distance` defaults to the `rise` preset's start offset (`translateY(16px)` in the starting table, or the approved value), read from `motionPresets.rise` in `@/ui` and converted to user units by the svg's scale (`viewBox.w / svg.clientWidth`), so the engine keeps no copy of the number. Update the Task 7 default-distance test to match, and update the comment on `RiseInOptions.distance`.
  - `land`: the engine's only squash stays the hop squash in the `moveActor` frame loop (`referenceSquash`, geometry from 07-path), and the engine defines no second `land`. `land` is never played on `g.voxel-actor`, because a CSS transform animation would override the position held in its `transform` attribute. If the approved finish sequence needs `land`'s curve, the caller passes it through `MoveOptions.easing` and `MoveOptions.squash`.
- [ ] **Step 3:** tag the Task 8 hop and rise tests `@motion`, then run `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- --grep @motion` (the gallery config, where those specs live). Expected: PASS. With `reducedMotion: 'reduce'`, `getAnimations()` holds only opacity, and the actor's transform changes only for the final placement.
- [ ] **Step 4:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/engine && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run lint && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: PASS.
- [ ] **Step 5 (end of the motion phase):** tick Task 9 in the Tracker. In `docs/foundation/PROGRESS.md`, set the Voxel engine row to `9 of 9 (Task 8 phone check at the MVP)`. If the four-line header changes, copy it into the root `PROGRESS.md` in the same commit. Run `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run progress:check`. Check `git status`, then commit with the tracker: `polish(engine): motion pass`.

## Tracker

- [x] Task 1: Core geometry, depth keys, reference loader
- [x] Task 2: `render`, `robot`, and tags
- [x] Task 3: Themes, defs, standalone SVG
- [x] Task 4: Backdrop and scene helpers
- [x] Task 5: DOM placement, defs, hop math
- [x] Task 6: `VoxelScene` and the actor handle
- [x] Task 7: Rise-in animations
- [x] Task 8: Viewport culling, lab page, performance check
- [ ] Task 9: Motion pass done (`find-animation-opportunities`, reduced motion checked)
- [ ] At the MVP: phone performance trace (Task 8 Step 6; not needed to tick Task 8)
