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
- Every theme defines every style key. The reference lacks `rust`, `bush`, and `lamp` in light and `ghost` in dark, the same gap as the old `DARK.styles.lot` crash. Fallbacks: light `rust` uses `locked`, light `bush` uses `park`, dark `ghost` uses `locked`, and the light `lamp` draws nothing (like the light `slamp`). **(my call)**
- Scenes are data: `bounds` (world points to keep in view) replaces the `over` callbacks that 05 and 07 use only to grow the viewBox. `under` and `over` stay as optional layers for backgrounds and labels. **(my call)**
- `LIGHT.over` takes its dimension labels as input instead of the mockup's fixed text. The `stair` style (05 layout C, not approved) isn't ported. **(my call)**
- Tag text and item IDs are XML-escaped. An item with an `id` gets `data-id`, which rise-in uses. **(my call)**
- Two kinds of culling: `cullHidden` (the `cull` in 05, which drops covered cliff blocks) and viewport culling through `<VoxelScene lazy>`. **(my call)**
- The engine has no timings. Callers pass durations and easings from the design-system motion tokens. **(my call)**
- Scenes render on the client only, after the theme is known from `html[data-theme]`, so no scene ever paints in the wrong theme. **(my call)**
- A lab page at `/dev/engine` hosts the e2e checks and the 30-island performance check. It's a dev fixture, not a product screen, and uses the design-system gallery's gating (`page.gallery.tsx`), so production builds never include it. **(my call)**

## Acceptance

- Snapshot tests: fixed scenes render the same SVG as the reference engine, apart from intentional changes.
- An actor placed behind a building is drawn behind it, and in front when in front (tested on depth keys).
- Scrolling a path of 30 islands on a mid-range phone stays smooth (no long frames over 50ms).

## Motion

The actor handle supports smooth moves through world coordinates (for Swek's hops) and per-item rise-in animations, using transforms only (`animation-performance`). Before the PR, run `find-animation-opportunities` on the feature and settle what it finds. Everything respects reduced motion (see the motion rules in `foundation/design-system`).

## Left to the builder

Module layout, the exact React integration (string to DOM, or JSX), and memoization.

## Implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** a typed, DOM-free port of the reference voxel engine in `src/engine/`, proven to match the reference on fixed scenes, plus a React `<VoxelScene>` with an actor handle (place, hop, rise-in) and viewport culling that keeps a 30-island path smooth on a phone.

**Architecture:** the core is pure functions from scene data to strings: `render(scene, theme)` returns the viewBox, the markup, and the sorted depth keys. Themes are typed objects that must define every style key. `<VoxelScene>` injects the markup on the client, moves actors imperatively through a handle (no React renders), and leaves out the markup of scenes far from the visible area.

**Tech stack:** TypeScript 7.0.2, React 19.3.1, Next.js 16.5 (lab page only), Vitest 5.1.2 (node environment for the core, happy-dom for DOM and React), @playwright/test 1.66.0. No new dependencies.

**Spec:** this document, the reference `docs/design/explorations/voxel-engine.js`, and its callers: `05-layouts.html` (`cull`, `toScreen`), `07-path.html` (`islandScene`, hops), `04-city.html` (`placeSwek`, `districtScene`), and `06-lesson.html` (See it, feedback, finish). Also `docs/overview.md` and `CLAUDE.md`.

### Global constraints

- Everything in the app-shell plan's Global constraints applies (public registries, exact pins, `package-lock.json`, Node 26, no third-party scripts).
- Starts after app-shell Tasks 1 and 3 are merged (scaffold, `verify`, the Vitest and Playwright config, `html[data-theme]`).
- No new runtime or dev dependencies. React tests use `createRoot` and `act` from React 19, not a testing library.
- `src/engine/core/**`, `src/engine/themes/**`, and `src/engine/backdrop/**` never use `document`, `window`, `navigator`, `matchMedia`, `requestAnimationFrame`, or `performance`. An ESLint `no-restricted-globals` rule scoped to those folders enforces it. `@/engine` imports and renders in Node.
- DOM access happens only inside functions called on the client (`src/engine/dom/`, `src/engine/react/`), never at import time.
- The reference file is read-only. Tests read it from `docs/design/explorations/voxel-engine.js`.
- Parity: every fixture scene renders the same SVG as the reference after whitespace normalization. Each intended difference is listed in `REFERENCE_DIFFS` (`src/engine/testing/parity.ts`) with a one-line reason, and no parity fixture exercises one.
- Theme names are `'light'` and `'dark'`, the same values as `html[data-theme]`.
- The engine defines no durations or easings. Only `transform` and `opacity` animate. With reduced motion, moves place instantly and rise-in becomes an opacity fade.
- Tick the Tracker as tasks finish. Commit the tracker with Task 5 (core phase) and Task 9 (React, performance, and motion phase).

### Review focus

1. **An actor exactly on a depth tie** (its key equals an item's key, or two items share a key): expected that the actor draws in front of equal keys and equal-key items keep input order, every time (Task 1 and Task 5 tests).
2. **Very tall stacks** (a 12-floor tower with Swek on the roof or behind it): expected that Swek on the roof draws after every floor, Swek behind draws before them, and the viewBox includes the roof (Task 1 and Task 2 tests).
3. **Fractional coordinates** (flags at `.15` offsets, Swek mid-hop, cliffs at negative z): expected that depth keys stay in order so actors find the right slot, and that rounding matches the reference, including `-0.0` (Task 1 and Task 6 tests).
4. **A style key missing from one theme** (the past `DARK.styles.lot` crash): expected that every key renders in both themes, that a missing key is a type error, and that an unknown key fails with a message naming the key and the theme (Task 2 and Task 3 tests).
5. **30 islands on a phone, inside a scroll container:** expected no frame over 50ms with 4x CPU throttling, and markup only for islands near the visible area. `rootMargin` has to apply to the scroll container, not only the page, or islands just outside it never render (Task 8 test).

### File structure

```
src/engine/index.ts                   public DOM-free exports (core, themes, backdrop)
src/engine/core/types.ts              Vec3, Point, Item, Style, Theme, Scene, RenderResult, STYLE_KEYS, SPECIAL_KEYS
src/engine/core/project.ts            project, fmt, points, faceMaps, quad, edge, line, dot, wave
src/engine/core/rng.ts                rng
src/engine/core/depth.ts              depthKey, ACTOR_BIAS, actorKey, actorSlot, sortByDepth
src/engine/core/robot.ts              robot (Swek)
src/engine/core/render.ts             render, escapeXml
src/engine/core/svg.ts                DEFS_ID, DEFS_SVG, toSvgString
src/engine/core/cull.ts               cullHidden
src/engine/core/geometry.ts           toElementPoint
src/engine/core/hop.ts                footY, hopHeight, hopPoint, referenceSquash, squashTransform
src/engine/themes/textures.ts         texture helpers ported from the reference (not exported from @/engine)
src/engine/themes/light.ts            LIGHT
src/engine/themes/dark.ts             DARK
src/engine/themes/index.ts            THEMES
src/engine/backdrop/sky.ts            sky, skyline
src/engine/dom/defs.ts                ensureDefs
src/engine/dom/place-actor.ts         placeActor
src/engine/react/index.ts             '@/engine/react' exports
src/engine/react/voxel-scene.tsx      VoxelScene, useVoxelRender
src/engine/react/actor-motion.ts      the frame loop behind moveActor
src/engine/react/rise-in.ts           animateRiseIn
src/engine/react/use-near-viewport.ts
src/engine/react/voxel-backdrop.tsx   VoxelBackdrop
src/engine/testing/reference.ts       loadReference: runs voxel-engine.js in a Node VM
src/engine/testing/normalize.ts       normalizeSvg
src/engine/testing/fixtures.ts        fixture scenes, built for both the port and the reference
src/engine/testing/parity.ts          REFERENCE_DIFFS, adaptReferenceTheme
src/engine/dev/engine-lab.tsx         the lab's client component
app/dev/engine/page.gallery.tsx       the lab page (gallery builds only)
src/engine/**/*.test.ts(x)            Vitest, next to the code
tests/gallery/engine.spec.ts
```

### Task 1: Core geometry, depth keys, and the reference loader

**Files:** create `src/engine/core/types.ts`, `project.ts`, `rng.ts`, `depth.ts`, `src/engine/index.ts`, `src/engine/testing/reference.ts`, `src/engine/core/core.test.ts`, and `src/engine/core/depth.test.ts`. Modify `eslint.config.mjs`.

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
- Produces in `testing/reference.ts`: `loadReference()`, returning the reference's `P, f1, pts, maps, Q, L, LN, DOT, WAVE, rng, depthKey, robot, placeActor, render, LIGHT, DARK, sky, skyline`, the captured `defs` string, and `renderStrings(items, theme, u, o): { viewBox: string; markup: string }`, which renders a deep copy of `items` into a stub `{ setAttribute, innerHTML }` element. The loader (checked against the real file while planning):

```ts
const src = readFileSync(resolve(process.cwd(), 'docs/design/explorations/voxel-engine.js'), 'utf8') +
  '\n;globalThis.__ref = { P, f1, pts, maps, Q, L, LN, DOT, WAVE, rng, depthKey, robot, placeActor, render, LIGHT, DARK, sky, skyline };';
let defs = '';
const ctx = vm.createContext({ document: { body: { insertAdjacentHTML: (_: string, html: string) => { defs = html; } } } });
new vm.Script(src).runInContext(ctx);
```

- [ ] **Step 1: Write the failing tests.** Both files start with `// @vitest-environment node`. In `core.test.ts`:
  - `project`, `fmt`, `points`, `faceMaps`, `quad`, `edge`, `line`, and `dot` equal the reference for every x and y in `[-3, 0, 2.15, 29]`, z in `[-1, 0, 1.4, 12]`, and u in `[18, 30, 58]`.
  - `fmt(-0.04)` is `'-0.0'`, as in the reference.
  - `wave` equals `WAVE` when each side gets a fresh `rng(2, 1, 8)`.
  - The first 20 values of `rng` equal the reference for `(0, 0, 7)`, `(2.15, 1.15, 8)`, `(0, 0, 6)`, `(29, 29, 47)`, and `(-3, 5, 6)`.
  - Importing `@/engine` succeeds with `typeof document === 'undefined'`, and it exports `project` and `depthKey`. Later tasks add their names to this list.

  In `depth.test.ts`:
  - `depthKey(1, 2, 3)` is close to `6.003`.
  - Tie (Review focus 1): with `k = actorKey([0, 0, 2])`, `actorSlot([1, k, 3], [0, 0, 2])` is `2`. `actorSlot([], [0, 0, 0])` is `0`.
  - Equal keys keep input order: `sortByDepth` of `a (1,0,1)`, `b (0,1,1)` gives `a, b`, and the reversed input gives `b, a`. Same sum, different z: `(1,0,11)` sorts before `(0,0,12)`.
  - Tall stack (Review focus 2), floors at `(1, 1, z)` for z 1 to 12: `actorKey([0, 0, 1])` (behind) is below every floor's key; `actorKey([1, 1, 13])` (on the roof) is above every floor's key; `actorKey([2, 2, 1])` (in front) is above floors 1 and 2, the floors it overlaps on screen.
  - Fractional (Review focus 3): for 500 scenes of 40 items drawn with `rng(n, 0, 0)`, x and y in `[-3, 6]` in steps of 0.05 and integer z in `[-1, 40]`, `sortByDepth(items).map(depthKey)` never decreases.
  - Integer parity: for 200 random integer scenes, `sortByDepth` gives the same order as the reference comparator `(a.x + a.y + a.z) - (c.x + c.y + c.z) || a.z - c.z`.
- [ ] **Step 2:** `npx vitest run src/engine`. Expected: FAIL, the modules aren't found.
- [ ] **Step 3:** implement the modules. Keep `DX = 0.866` and `DY = 0.5` exactly. `rng` keeps the reference's XOR expression and constants as written, because `^` truncates to 32 bits and parity depends on it. Add the `no-restricted-globals` rule for the DOM-free folders.
- [ ] **Step 4:** `npx vitest run src/engine && npm run lint`. Expected: PASS.
- [ ] **Step 5:** commit: `feat(engine): typed projection, rng, and depth keys`.

### Task 2: `render`, `robot`, and tags

**Files:** create `src/engine/core/robot.ts`, `src/engine/core/render.ts`, `src/engine/testing/normalize.ts`, `src/engine/testing/fixtures.ts`, `src/engine/testing/parity.ts`, and `src/engine/core/render.test.ts`.

**Interfaces:**
- Consumes: everything from Task 1.
- Produces: `robot(at: { x: number; y: number; z: number }, u: number, c: RobotColors, track: Tracker): string`, ported verbatim, attribute order included.
- Produces: `render(scene: Scene, theme: Theme, layers?: RenderLayers): RenderResult`.
  - Output order: `layers.under(u)`, then each item as `<g data-k="<key.toFixed(4)>">` (plus `data-id` when the item has an `id`), then `layers.over(u, track)`, then the tags.
  - The bounds track every face, special, robot, tag box, and projected `scene.bounds` point.
  - `viewBox` holds the same `fmt`-rounded numbers as `viewBoxAttr`.
  - It never mutates `scene.items`.
  - An item type with no style and no special throws `Error('Unknown item type "<t>" in theme "<name>"')`.
- Produces: `escapeXml(s: string): string` for `&`, `<`, `>`, `"`, and `'`, used on tag text and IDs.
- Produces in `testing/`:
  - `normalizeSvg(s: string): string`, which is `s.replace(/\s+/g, ' ').replace(/>\s+</g, '><').replace(/\s+(\/?>)/g, '$1').trim()`.
  - `FIXTURES: readonly Fixture[]`, where `Fixture = { name: string; build(theme: ThemeName): { scene: Scene; layers?: RenderLayers; ref: { items: Item[]; u: number; o: object } } }`. One description feeds both sides, so they can't drift.
  - `adaptReferenceTheme(ref: object, name: ThemeName): Theme`, which adds `name`, moves `lamp` into `special` (or `() => ''`), and maps `over(u, track, dimensions)` to the reference's `over(u, track, !!dimensions)`.
  - `REFERENCE_DIFFS`, starting with: escaped tag text, `data-id`, sorting by `depthKey`, `bounds` in place of tracking callbacks, the added `id` on the defs `<svg>`, and the style fallbacks from Task 3.
- Fixtures, each in both themes:
  - `island-hash-maps`: the 07 `islandScene` with lessons at levels 2, 1, 0, at u 30 and pad 0.35, with the spots as `bounds` at z + 1.4
  - `island-not-started`: three unstarted lessons (lots in light; locked and rust in dark)
  - `island-due`: levels 1, 2, 1 with the first one due
  - `island-landmark`: two unstarted lessons plus the landmark and its flag at (2.15, 1.15, 1)
  - `district`: the 04 `districtScene` in its starting state, with roads in x, y, and the corner, parks, street lamps, a build, floors, roofs, roofM, fading, and one tag
  - `finish`: the 06 finish island at u 40, pad 0.4, robot at (2, 1, 2)
  - `see-buckets`: the 06 See it scene, with 5 buckets, a hot lot, and a stack, at u 34
  - `feedback-right` and `feedback-wrong`: the 06 modal (`learned` or `lot` under a robot) at u 26, pad 0.25
  - `yard`: `decor` on an empty 6 by 6 base with `free` always true, plus `under`, `over` with the 02 dimension labels, and one tag, at u 34
  - `every-style`: one block per style key that the reference theme has, plus a robot, a flag, a slamp, and (dark only) a lamp, in a row

- [ ] **Step 1: Write the failing tests** in `render.test.ts` (node environment):
  - For every fixture in both themes, rendered with `adaptReferenceTheme(ref.LIGHT or ref.DARK)`: `viewBoxAttr` equals the reference's `viewBox` exactly, and `normalizeSvg(markup)` equals `normalizeSvg` of the reference's `innerHTML`.
  - 50 random integer scenes (`rng(n, 4, 4)`, 30 items, types both reference themes share) match in both themes.
  - Deep-frozen input items render without throwing and keep their order.
  - An item `{ x: 0, y: 0, z: 0, t: 'base', id: 'L"1' }` renders `data-id="L&quot;1"`.
  - A tag with text `a<b & "c"` renders `a&lt;b &amp; &quot;c&quot;` and no raw `<b`.
  - `bounds: [[0, 0, 5]]` at u 30: `viewBox.y <= project(0, 0, 5, 30)[1] - 15`.
  - Tall stack (Review focus 2): floors at `(1, 1, 1..12)` on a 3 by 3 plate at u 30: `viewBox.y <= project(1, 1, 13, 30)[1] - 15`, and `actorSlot(result.keys, [1, 1, 13])` equals `result.keys.length`.
  - Unknown type (Review focus 4): `t: 'nope' as ItemType` throws `Unknown item type "nope" in theme "dark"`.
- [ ] **Step 2:** `npx vitest run src/engine/core/render.test.ts`. Expected: FAIL.
- [ ] **Step 3:** port `robot` and `render`. Use `sortByDepth` for ordering, read `bounds` and `tags` from the scene, and escape tag text and IDs.
- [ ] **Step 4:** run the same command. Expected: PASS.
- [ ] **Step 5:** commit: `feat(engine): render and robot match the reference`.

### Task 3: LIGHT and DARK themes, defs, and standalone SVG

**Files:** create `src/engine/themes/textures.ts`, `light.ts`, `dark.ts`, `index.ts`, `src/engine/core/svg.ts`, `src/engine/themes/themes.test.ts`, and `src/engine/themes/themes.type-test.ts`. Modify `src/engine/index.ts`.

**Interfaces:**
- Consumes: Tasks 1 and 2.
- Produces: `LIGHT: Theme`, `DARK: Theme`, and `THEMES: Record<ThemeName, Theme>`, each declared with `satisfies Theme`, so a missing style or special key is a type error.
- Style values are the reference's final state after all its `Object.assign` calls. For example, `LIGHT.styles.fading` is the washed-out ink version with `winA` windows, `DARK.styles.build` is `DARK.styles.current`, and `DARK.styles.lot` is `DARK.styles.base`.
- Fallbacks: `LIGHT.styles.rust = LIGHT.styles.locked`, `LIGHT.styles.bush = LIGHT.styles.park`, `DARK.styles.ghost = DARK.styles.locked`, and `LIGHT.special.lamp` returns `''`.
- `LIGHT.over(u, track, dimensions)` draws the dimension lines only when `dimensions` is given, using `dimensions.along` and `dimensions.across` in place of the fixed text. `DARK.over` ignores `dimensions`.
- Produces in `svg.ts`:
  - `DEFS_ID = 'swk-voxel-defs'`
  - `DEFS_SVG: string`, the reference's hidden defs `<svg>` with `id="swk-voxel-defs"` added
  - `toSvgString(result: RenderResult, opts?: { attrs?: Record<string, string>; withDefs?: boolean }): string`, for build-time use such as the app icon

- [ ] **Step 1: Write the failing tests.** In `themes.test.ts` (node environment):
  - Every fixture in both themes, rendered with `THEMES`, matches the reference (same assertions as Task 2).
  - The `yard` fixture, with `over` given `{ along: 'UNIT 1-5 · 14 LESSONS · 6 BUILT', across: 'COURSE 1 OF 5' }`, matches the reference's `over(u, track, true)`.
  - `decor` pushes the same items as the reference for `free = () => true` and for `free = (x) => x !== 0`.
  - Every key (Review focus 4): for each style key and theme, `render({ items: [{ x: 0, y: 0, z: 0, t: key }], u: 30 }, THEMES[name])` doesn't throw and contains `<polygon`. Each special key renders in both themes without throwing.
  - Fallbacks are the same objects: `DARK.styles.lot === DARK.styles.base`, `LIGHT.styles.rust === LIGHT.styles.locked`, `LIGHT.styles.bush === LIGHT.styles.park`, and `DARK.styles.ghost === DARK.styles.locked`.
  - `normalizeSvg(DEFS_SVG)` equals the reference's captured defs plus ` id="swk-voxel-defs"`.
  - `toSvgString(result, { withDefs: true })` starts with `<svg xmlns="http://www.w3.org/2000/svg" viewBox="<result.viewBoxAttr>"` and contains `<pattern id="hA_L"`.
  - The node import test also expects `render`, `THEMES`, `LIGHT`, `DARK`, and `toSvgString`.

  In `themes.type-test.ts`: a `Theme['styles']` object without `lot` and a `Theme['special']` object without `lamp`, each under `// @ts-expect-error`.
- [ ] **Step 2:** `npx vitest run src/engine && npm run typecheck`. Expected: FAIL.
- [ ] **Step 3:** port the textures and both themes as typed object literals (no runtime `Object.assign` chains). The helper names (`builtTex`, `holoTex`, `scrapTex`, `soilTex`, `grassTop`, `machineTex`, `metalTex`, `winA`, `scaffold`, `canopy`, and so on) stay internal to `textures.ts`.
- [ ] **Step 4:** run the same command. Expected: PASS.
- [ ] **Step 5:** commit: `feat(engine): light and dark themes with every style key`.

### Task 4: Backdrop and scene helpers

**Files:** create `src/engine/backdrop/sky.ts`, `src/engine/core/cull.ts`, `src/engine/core/geometry.ts`, and `src/engine/core/helpers.test.ts`. Modify `src/engine/index.ts`.

**Interfaces:**
- Produces: `sky(seed: number, moon: boolean): string` and `skyline(seed: number): string`, the full `<svg class="sky">` and `<svg class="skyline">` strings. They use the defs, so the page needs `ensureDefs` (Task 5).
- Produces: `cullHidden(items: readonly Item[]): Item[]` (the 05 `cull`). It drops a `cliff` when the cells at +x, +y, and +z are all solid. Solid means an item at integer x and y whose type isn't `robot`, `flag`, `slamp`, or `lamp`. No other items are dropped.
- Produces: `toElementPoint(viewBox: ViewBox, elementWidth: number, p: Point): Point` (the 05 `toScreen`), which scales by `elementWidth / viewBox.w` from the viewBox origin. Islands use it to place their invisible buttons.

- [ ] **Step 1: Write the failing tests** (node environment):
  - `sky(seed, moon)` and `skyline(seed)` equal the reference exactly for seeds 0 to 9, with the moon on and off.
  - A 3 by 3 plate at z 0 over cliffs at z -2 and -1 (27 items): `cullHidden` returns 19 items, and drops `(0,0,-2)` and `(0,0,-1)` but keeps `(2,0,-1)` (open at +x).
  - Replacing the plate block at (0, 0, 0) with a robot keeps `(0, 0, -1)`, and so does replacing it with a flag at (0.15, 0.15, 0). The input array is unchanged.
  - `toElementPoint({ x: -10, y: -20, w: 200, h: 100 }, 100, [10, 0])` is `[10, 10]`.
- [ ] **Step 2:** `npx vitest run src/engine/core/helpers.test.ts`. Expected: FAIL.
- [ ] **Step 3:** implement the three modules.
- [ ] **Step 4:** run the same command. Expected: PASS.
- [ ] **Step 5:** commit: `feat(engine): sky, skyline, hidden-block culling, element points`.

### Task 5: DOM placement, defs, and hop math

**Files:** create `src/engine/dom/defs.ts`, `src/engine/dom/place-actor.ts`, `src/engine/core/hop.ts`, `src/engine/dom/dom.test.ts` (happy-dom), and `src/engine/core/hop.test.ts` (node).

**Interfaces:**
- Produces: `ensureDefs(doc?: Document): void`. It inserts `DEFS_SVG` at the start of `doc.body` once, and later calls do nothing. It never removes the defs. `doc` defaults to the global document, read at call time.
- Produces: `placeActor(svg: SVGSVGElement, g: SVGGElement, at: Vec3, u: number, extraTransform?: string): void`. It moves `g` before the first direct child `g[data-k]` whose numeric `data-k` is greater than `actorKey(at)` (or to the end), only if `g` isn't already there. Then it sets `transform` to `translate(fmt(px),fmt(py))` plus `extraTransform`. It walks `svg.children` instead of using `:scope >` selectors.
- Produces in `hop.ts`:
  - `footY(u: number): number`, which is `project(0.5, 0.5, 0, u)[1]`
  - `hopHeight(from: Vec3, to: Vec3): number`, which is `0.9 + Math.max(0, to[2] - from[2]) * 0.5`
  - `hopPoint(from: Vec3, to: Vec3, t: number, height: number): Vec3`, linear in x, y, and z, plus `4 * height * t * (1 - t)` on z
  - `referenceSquash(t: number): number`, which is `t > 0.88 ? 1 - 0.16 * ((t - 0.88) / 0.12) : 1` (from 07-path)
  - `squashTransform(u: number, squash: number): string`, which is `''` when `squash` is 1, otherwise `` ` translate(0,${fmt(f)}) scale(${fmt(1 + (1 - squash) * 0.6)},${squash.toFixed(3)}) translate(0,${fmt(-f)})` `` with `f = footY(u)`

- [ ] **Step 1: Write the failing tests.** In `dom.test.ts`, the svg is built from the `finish` fixture's `render` output, without its robot item:
  - After `placeActor(svg, g, [0, 1, 2], 40)`, the number of `g[data-k]` siblings before `g` equals `actorSlot(result.keys, [0, 1, 2])`.
  - Tie (Review focus 1): with children `data-k="1.0000"`, `"2.0025"`, `"3.0000"` and an actor at `[0, 0, 2]`, `g` sits right after the middle child.
  - `placeActor(svg, g, [1, 0, 0], 30)` sets `transform` to `translate(26.0,15.0)`. With `squashTransform(30, 0.92)` as the extra, it's `translate(26.0,15.0) translate(0,15.0) scale(1.0,0.920) translate(0,-15.0)`.
  - Placing again at the same position doesn't call `svg.insertBefore` (spy).
  - For 20 positions, some of them fractional, the reference `placeActor` on a copy of the same svg gives the same sibling index and transform. If happy-dom can't run the reference's `:scope >` selector, drop this case and note it here.
  - `ensureDefs(document)` called twice leaves exactly one `#swk-voxel-defs`, and it contains `pattern#hA_L`.

  In `hop.test.ts`:
  - `hopHeight([0, 0, 1], [0, 0, 3])` is 1.9, and `hopHeight([0, 0, 3], [0, 0, 1])` is 0.9.
  - `hopPoint(a, b, 0, h)` equals `a`, and at `t = 1` it equals `b`. At `t = 0.5`, z is the midpoint plus `h`.
  - `referenceSquash` is 1 at 0.5, close to 0.92 at 0.94, and 0.84 at 1.
  - `squashTransform(30, 1)` is `''`, and `squashTransform(30, 0.92)` is ` translate(0,15.0) scale(1.0,0.920) translate(0,-15.0)`.
- [ ] **Step 2:** `npx vitest run src/engine`. Expected: FAIL.
- [ ] **Step 3:** implement the three modules.
- [ ] **Step 4:** run the same command. Expected: PASS.
- [ ] **Step 5:** tick Tasks 1 to 5 in the Tracker. Check `git status`, then commit them with the tracker: `feat(engine): DOM actor placement, defs, and hop math`.

### Task 6: `<VoxelScene>` and the actor handle

**Files:** create `src/engine/react/index.ts`, `voxel-scene.tsx`, `actor-motion.ts`, `voxel-backdrop.tsx`, and `voxel-scene.test.tsx`.

**Interfaces:**
- Consumes: `render`, `THEMES`, `robot`, `placeActor`, `ensureDefs`, `sky`, `skyline`, the hop helpers, and `useDocumentTheme` from `@/shell/use-document-theme` (app-shell Task 3).
- Produces from `@/engine/react`:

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
interface RiseInOptions { durationMs: number; staggerMs: number; easing: string; fadeMs: number; distance?: number; reducedMotion?: boolean }
interface LazyOptions { root?: RefObject<Element | null>; rootMargin?: string }
interface VoxelSceneHandle {
  placeActor(id: string, at: Vec3, pose?: ActorPose): void;
  moveActor(id: string, to: Vec3, opts: MoveOptions): Promise<MoveOutcome>;
  getActor(id: string): Vec3 | undefined;
  riseIn(ids: readonly string[], opts: RiseInOptions): Promise<void>;   // Task 7
}
interface VoxelSceneProps {
  scene: Scene;
  theme: ThemeName;
  layers?: RenderLayers;
  actors?: readonly ActorSpec[];
  lazy?: boolean | LazyOptions;                     // Task 8; default false
  label?: string;                                   // role="img" and aria-label; without it, aria-hidden="true"
  className?: string;
  ref?: Ref<VoxelSceneHandle>;                      // React 19 ref prop
}
function VoxelScene(props: VoxelSceneProps): JSX.Element;
function useVoxelRender(scene: Scene, theme: ThemeName, layers?: RenderLayers): RenderResult;
export { useDocumentTheme } from '@/shell/use-document-theme';   // re-export; app-shell owns and tests it
function VoxelBackdrop(props: { theme: ThemeName; seed: number; moon?: boolean; className?: string }): JSX.Element | null;
```

- Behavior:
  - On the server and during hydration, the component renders an empty `<svg>`. After mount, it calls `ensureDefs()`, sets `viewBox`, injects the markup with `dangerouslySetInnerHTML`, and sets `data-rendered="true"`. String-to-DOM is my call, because parity is string-based.
  - Each actor is a `<g class="voxel-actor" data-actor="<id>">` holding `robot({ x: 0, y: 0, z: 0 }, u, theme.robot, () => {})`, slotted by `placeActor`. When the markup changes (theme or scene), the actors are re-created at their live positions.
  - Handle calls never cause a React render.
  - `moveActor` runs on `requestAnimationFrame`. Each frame: `t = min(1, elapsed / durationMs)`, position `hopPoint(from, to, easing(t), height)`, then `placeActor` with `squashTransform(u, squash(t))`. The last frame places the actor at `to` with no squash.
  - A new `moveActor` or `placeActor` for the same ID interrupts the running move (it resolves `'interrupted'`), and the new move starts from the current position. Unmounting interrupts and cancels the frame. With reduced motion, the actor is placed at `to` and the promise resolves `'done'` without requesting a frame.
  - The `actors` prop is compared by value with its previous value. A changed `at` places that actor there at once. An equal value never snaps back an actor that was moved.
  - Labels printed on blocks (See it) go in `layers.over`, drawn after the items, as in 06-lesson.
  - `VoxelBackdrop` renders `sky` and `skyline` in dark mode and nothing in light mode.

- [ ] **Step 1: Write the failing tests** (happy-dom, `createRoot` and `act`, `vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })`):
  - `renderToString` of a scene contains `<svg` and no `<polygon`.
  - After mount, `viewBox` equals `render(scene, THEMES.light).viewBoxAttr`, the `g[data-k]` count equals the item count, and with two scenes mounted there is exactly one `#swk-voxel-defs`.
  - On the `finish` fixture with `actors={[{ id: 'swek', at: [2, 1, 2] }]}`, `g[data-actor="swek"]` has `actorSlot(keys, [2, 1, 2])` `g[data-k]` siblings before it, and its transform is the `fmt`-rounded `project(2, 1, 2, 40)`.
  - Once the mount settles, 10 `handle.placeActor` calls add no renders to a `<Profiler>` around the scene.
  - `moveActor('swek', [0, 1, 3], { durationMs: 480 })`: at 450ms the transform contains `scale(`. After 480ms and one more frame, it resolves `'done'`, `getActor` is `[0, 1, 3]`, and the transform has no `scale`.
  - Mid-hop (Review focus 3): a hop from `[0, 0, 1]` to `[2, 2, 1]` past a tower at `(1, 1, 1..6)`, sampled every frame. The count of `g[data-k]` before the actor never goes down, and it ends after floors 1 and 2 and before floor 3.
  - Interrupt: start a 480ms move, then at 200ms start another to `[2, 1, 2]`. The first resolves `'interrupted'`, and the second starts from `hopPoint(from, to, 200 / 480, h)`.
  - With `reducedMotion: true`, the move resolves `'done'`, `requestAnimationFrame` is never called (spy), and the actor is at `to`.
  - Switching the theme from light to dark mid-move turns the actor's top face fill to `#4fc0b6`, and the move still ends at `to`.
  - Unmounting mid-move resolves `'interrupted'` and calls `cancelAnimationFrame`. No frame runs after that.
  - Re-rendering with an equal new `actors` array after a move leaves the actor where it moved to. A changed `at` moves it there.
  - With `label="Hash Maps island"`, the svg has `role="img"` and that `aria-label`. Without a label, it has `aria-hidden="true"`.
  - `VoxelBackdrop` renders nothing in light mode. In dark mode it renders `svg.sky` and `svg.skyline`, and the defs exist.
- [ ] **Step 2:** `npx vitest run src/engine/react`. Expected: FAIL.
- [ ] **Step 3:** implement the components, the hooks, and the frame loop.
- [ ] **Step 4:** run the same command. Expected: PASS.
- [ ] **Step 5:** commit: `feat(engine): VoxelScene with an actor handle for hops`.

### Task 7: Rise-in animations

**Files:** create `src/engine/react/rise-in.ts` and `src/engine/react/rise-in.test.ts`. Modify `voxel-scene.tsx`.

**Interfaces:**
- Consumes: `RiseInOptions` (Task 6).
- Produces: `animateRiseIn(svg: SVGSVGElement, ids: readonly string[], u: number, opts: RiseInOptions): Promise<void>`.
  - Its targets are the direct-child `g[data-id]` elements in `ids`, ordered by `data-k`, so items go back to front and bottom floor first.
  - It calls `element.animate` with keyframes `[{ transform: 'translateY(<distance>px)', opacity: 0 }, { transform: 'translateY(0px)', opacity: 1 }]`, where `distance` defaults to `u` (one block). Options: `{ duration: durationMs, delay: index * staggerMs, easing, fill: 'backwards' }`.
  - With reduced motion, the keyframes are `[{ opacity: 0 }, { opacity: 1 }]`, with `duration: fadeMs` and no delay.
  - It resolves when every animation's `finished` settles. Unknown IDs are skipped, and an empty list resolves at once.
- `handle.riseIn(ids, opts)` calls it on the scene's svg. Called from a `useLayoutEffect`, it hides the items before first paint, because of `fill: 'backwards'`.

- [ ] **Step 1: Write the failing tests**, with `Element.prototype.animate` stubbed as `vi.fn(() => ({ finished: Promise.resolve(), cancel: vi.fn() }))`:
  - Three IDs passed out of order are animated in `data-k` order, with delays 0, 60, and 120 for `staggerMs: 60`, and `translateY(30px)` at u 30.
  - Every keyframe has only `transform` and `opacity` keys.
  - Reduced motion: the keyframes hold only `opacity`, `duration` equals `fadeMs`, and `delay` is 0.
  - Unknown IDs are ignored, and `[]` resolves without calling `animate`.
- [ ] **Step 2:** `npx vitest run src/engine/react/rise-in.test.ts`. Expected: FAIL.
- [ ] **Step 3:** implement `animateRiseIn` and wire `handle.riseIn` to it.
- [ ] **Step 4:** run the same command. Expected: PASS.
- [ ] **Step 5:** commit: `feat(engine): rise-in animations with a reduced-motion fade`.

### Task 8: Viewport culling, the lab page, and the performance check

**Files:** create `src/engine/react/use-near-viewport.ts`, `src/engine/react/lazy.test.tsx`, `src/engine/dev/engine-lab.tsx`, `app/dev/engine/page.gallery.tsx`, and `tests/gallery/engine.spec.ts`. Depends on design-system Task 2 (the gallery build and `test:gallery`). Modify `voxel-scene.tsx`.

**Interfaces:**
- Produces: `useNearViewport(ref: RefObject<Element | null>, opts: LazyOptions): boolean`. It uses an `IntersectionObserver` with `root = opts.root?.current ?? null` and `rootMargin = opts.rootMargin ?? '100% 0px'`. It's true while the element intersects, and always true when `IntersectionObserver` is missing.
- `lazy` on `VoxelScene`: while the scene isn't near, the svg keeps its `viewBox` (so the layout doesn't shift) but holds no markup, with `data-rendered="false"`. Actors keep their live positions and return when the scene is near again. `moveActor` resolves `'done'` at once with the actor at `to`, and `riseIn` resolves at once.
- The lab page `/dev/engine` exists only in gallery builds, like `/gallery`. Its query parameters:
  - `view=gallery|path|hop|rise`
  - `islands=<n>` (default 30)
  - `scroller=1`, which puts the islands inside an `overflow: auto` column like 07-path's `#pathcol` and passes it as `lazy.root`

  It builds islands from the `island-*` fixtures, puts Swek on the middle island, and follows `useDocumentTheme()`. In `view=rise`, it calls `riseIn` on three items from a `useLayoutEffect`.

- [ ] **Step 1: Write the failing tests.** In `lazy.test.tsx` (happy-dom, with a stub `IntersectionObserver` that records its callback and options):
  - With `lazy` and no intersection, the svg has `data-rendered="false"`, its `viewBox`, and zero `g[data-k]`.
  - After an intersection, the markup and the actor appear. After the scene leaves, they're removed. An actor moved through the handle while hidden comes back at its new position.
  - The observer gets `rootMargin: '100% 0px'` and the element from `lazy.root`.
  - With no `IntersectionObserver` global, the scene renders right away.

  In `tests/gallery/engine.spec.ts` (run against the gallery build):
  - Gallery, every project: `/dev/engine?view=gallery` logs no console errors or page errors, every style-key cell holds a `g[data-k]`, and the dark projects show `svg.sky`.
  - 30 islands (Review focus 5), on the Chromium phone projects in light and dark:
    - Set CPU throttling to 4x through CDP `Emulation.setCPUThrottlingRate`, and observe `long-animation-frame` entries with a `PerformanceObserver`.
    - Scroll from the bottom to the top at 40px per frame.
    - Expect zero `long-animation-frame` entries (only frames over 50ms are reported), and at most 14 `svg[data-rendered="true"]` at any sample.
    - Run it once with the page scrolling and once with `scroller=1`. In the scroller run, the island at the scroller's center is rendered at every sample.
  - Culled Swek: after Swek's island is scrolled out of range and back, `g[data-actor="swek"]` has the same transform as before.
  - Hop, `view=hop`: clicking Hop gives the actor's `transform` more than 10 distinct values. With `reducedMotion: 'reduce'`, it changes exactly once, to the target.
  - Rise, `view=rise`: each of the three items has one animation whose keyframes use only `transform` and `opacity`, and on the first frame after mount its computed opacity is `'0'`. With reduced motion, the keyframes hold only `opacity`.
- [ ] **Step 2:** `npx vitest run src/engine && npm run test:gallery -- engine`. Expected: FAIL.
- [ ] **Step 3:** implement `useNearViewport`, the `lazy` prop, and the lab page.
- [ ] **Step 4:** run the same command. Expected: PASS.
- [ ] **Step 5 (at the MVP):** manual check on a mid-range Android phone: on a gallery build reachable from the phone, open `/dev/engine?view=path&scroller=1` in dark mode, record a performance trace while scrolling (Chrome remote debugging), and record the longest frame here.
- [ ] **Step 6:** commit: `feat(engine): viewport culling and the 30-island performance check`.

### Task 9: Motion pass

- [ ] **Step 1:** run `find-animation-opportunities` on `src/engine/react`, and settle what it finds. Timings stay with the callers' design-system tokens, never in the engine.
- [ ] **Step 2:** tag the Task 8 hop and rise tests `@motion`, then run `npx playwright test --grep @motion`. With `reducedMotion: 'reduce'`, `getAnimations()` holds only opacity, and the actor's transform changes only for the final placement.
- [ ] **Step 3:** tick Tasks 6 to 9 in the Tracker. Check `git status`, then commit with the tracker: `polish(engine): motion pass`.

## Tracker

- [ ] Task 1: Core geometry, depth keys, reference loader
- [ ] Task 2: `render`, `robot`, and tags
- [ ] Task 3: Themes, defs, standalone SVG
- [ ] Task 4: Backdrop and scene helpers
- [ ] Task 5: DOM placement, defs, hop math
- [ ] Task 6: `VoxelScene` and the actor handle
- [ ] Task 7: Rise-in animations
- [ ] Task 8: Viewport culling, lab page, performance check
- [ ] Task 9: Motion pass done (`find-animation-opportunities`, reduced motion checked)
