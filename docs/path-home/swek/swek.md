# Swek

Part of **Path home**. The mascot: a small, original cube builder bot with a visor face, side ridges, and an antenna. It must never resemble Wall-E or any other existing character. Reference: the `robot()` drawing in `voxel-engine.js`, and Swek's behavior in `04-city.html` and `07-path.html` (hops), and `06-lesson.html` (the feedback modal and finish screen). Depends on the voxel engine (`placeActor`, the actor handle), the islands feature (`islandScene`, `swekHome`), and the design-system motion tokens.

## Spec

- **On the path home:** Swek stands on the top of the suggested lesson's building (the "You are here" unit) and idles by hopping between rooftops on that island. Hops move through world coordinates and are depth-sorted with `placeActor`, so Swek is never drawn over something in front of him.
- **When nothing is suggested** (every lesson built): Swek stands on the last building of the top unit. **(approved by the lead as proxy (2026-12-16), from `14-swek.html`)**
- **Idle hops:** a random built rooftop on his island, a short rest, then back home, repeated (07's loop). A hop over a taller building clears it. With no built rooftop on his island, he stands still.
- **When the suggested lesson changes while the path is open** (another tab, or sync): on the same island he hops to the new building; on another island he appears there. There is only ever one Swek.
- **In the feedback modal:** Swek stands on a built block when an answer is right, and on an empty lot when it isn't.
- **On the finish screen:** Swek lands on the new building after it rises.
- **Reduced motion:** Swek stands still and never hops. On the finish screen he is already standing on the building. A changed suggestion moves him at once.
- **Idle hopping** pauses when the tab is hidden, when his island is scrolled out of range, and after 60 seconds without interaction. **(my call)**
- Swek has no dialogue and no speech bubbles in v1. **(my call)**

### Decisions made while planning

- **Where it lives (my call):** `src/features/swek/`, imported only from `@/features/swek`. The pure parts (`stage.ts`, `poses.ts`, `spot.ts`, `idle-machine.ts`, `idle-driver.ts`) import no DOM, no engine, and no store, and use types only from `@/features/path`. They run in Node tests now, before the engine lands.
- **The stubbed renderer (my call):** Swek talks to the engine only through `SwekStage`, a local interface with the two handle methods he uses (`placeActor`, `moveActor`), typed to match voxel-engine Task 6's `VoxelSceneHandle`. Tests drive a fake stage (`testing/fake-stage.ts`) that copies the engine's rules: a new move or place for the same ID interrupts the running move (it resolves `'interrupted'`). Task 6 proves `VoxelSceneHandle` is assignable to `SwekStage` once the engine is on `main`.
- **Swek's look:** exactly the engine's `robot()` with each theme's `robot` colors. This feature adds no parts and no expressions. Never add treads, arms, a neck, binocular or goggle eyes, a mouth, or a speech bubble. Any change to his look needs a mockup, an approval, and a check that he resembles no existing character.
- **Where he stands (my call):** `swekSpot(model, scenes)` picks the unit and the spot. With `model.here`, it is that unit and its scene's `swekHome`. Otherwise it is the top drawn unit (the last in `model.units`) and the `top` of its last building. Hop targets are the `top`s of that unit's built buildings, in lesson order, leaving out home. The landmark is never a target in v1.
- **Hop arcs (my call):** the base height is the engine's `hopHeight` (`0.9 + max(0, to.z - from.z) * 0.5`). When a building between home and target (same row, x strictly between) is taller than the arc, the height grows so that Swek's cell origin stays at least `HOP_CLEARANCE = 0.1` above that building's top whenever it is within 0.5 of the building's x. The arc is concave, so checking the two ends of that range is enough: for each end with parameter `t` in (0, 1), `height >= (top.z + 0.1 - lerp(from.z, to.z, t)) / (4 * t * (1 - t))`.
- **The idle loop (07's numbers, my call):** `IDLE_TIMING = { periodMs: 3400, restMs: 650, quietMs: 60000 }`. These schedule the loop and aren't animation timings, so they live here, not in the motion tokens. The hop itself lasts `motion.duration.slow` and the finish landing `motion.duration.base` (both from `@/ui`), with the engine's default linear easing and `referenceSquash` landing, as in 07.
- **The idle state machine (my call):** a pure reducer with explicit time (`idleReduce(state, event, now, random)`), so every rule is tested without timers. A small driver runs its effects through `SwekStage` and one `setTimeout` at `nextWake(state)`.
  - Phases: `standing` (at home), `out` (hopping to a target), `resting` (on it), `back` (hopping home).
  - Pause reasons: `hidden`, `offscreen`, `quiet`, `reduced`. **Paused means standing at home:** pausing during a hop or a rest places Swek at home at once, which interrupts the engine's move.
  - Quiet is checked when a hop is due: if 60 seconds have passed since the last interaction, the hop is skipped and the loop pauses until the next interaction. So Swek stops within one period after a minute of quiet.
  - Interactions are `pointerdown`, `keydown`, `wheel`, `touchstart`, and `scroll` on `window` (passive, capture). Resuming from any pause waits a full period before the next hop.
- **Changed suggestions (my call):** `retarget` with a different `homeLessonId` hops to the new home (or places him there when paused). The same lesson with a different `home` (a theme switch moves the top of dark scrap) places him without a hop. If Swek is out or resting on a building that is no longer a target (it gained a floor), he heads home at once.
- **No snapping back:** the scene's `actors` prop holds the home from when Swek's island first rendered (kept in state per unit). Later moves go through the handle, so the engine never snaps him to a stale prop.
- **Feedback poses (from `06-lesson.html`):** a single block, `learned` when right or `lot` when wrong, at (0, 0, 0), with a `robot` item at (0, 0, 1), at u 26 and pad 0.25. The robot is a static item (no actor), so the pose matches the engine's `feedback-right` and `feedback-wrong` fixtures. `<SwekPose>` fills the feedback dialog's 72px `art` slot and is `aria-hidden`.
- **Finish pose (from `06-lesson.html`):** the lesson player builds the island with `islandScene(unit, theme, { u: 40, pad: 0.4 })`, and `finishPose(island, lessonId)` returns Swek's spot (`at`, the new building's `top`, which is 06's (2, 1, 2) for the third Hash Maps lesson), his starting point `from` (`LAND_DROP = 1.5` blocks above), and the IDs to rise. The lesson player runs the sequence: `riseIn(riseIds)`, then it adds the Swek actor at `from` and calls `playLanding`, then the text appears. `playLanding` is a straight drop (`height: 0`). With reduced motion, it only places him at `at`.
- **Mockup (approved by the lead as proxy (2026-12-16), after the browser checks; Swek must not resemble Wall-E):** the approved mockups show Swek only on scaffolding, and never over a taller building. His spot on a lot or on dark scrap, the all-built spot, the arc over a tower, resting partly hidden behind one, the pause rules, and a changed suggestion are new, so Task 1 mocks them first. The feedback poses are 06's, unchanged.

## Acceptance

- Depth tests: Swek behind a tall building is hidden behind it, and in front when in front.
- A hop over a taller building clears its roof.
- No hopping with reduced motion (Playwright, emulating the media setting).
- No hopping while the tab is hidden, while his island is culled, or after 60 seconds without interaction; any interaction resumes it.
- The feedback poses match `06-lesson.html` in both themes.
- The hop animation never drops frames over 50ms on a mid-range phone.

## Motion

The hop arc, squash on landing, and poses, tuned to the mockup's feel (`animate`, `apple-design`). Before the PR, run `find-animation-opportunities` on the feature and settle what it finds. Everything respects reduced motion (see the motion rules in `foundation/design-system`).

## Left to the builder

Decided above: how a hop target is chosen (a random built rooftop on his island, as in 07), the arc height, and the idle schedule. The hop easing stays the engine's default (linear, as in 07) unless the Task 1 mockup approves another.

## Implementation plan

**Plan approval:** approved by the lead as proxy (2026-12-15), with these rulings: the idle schedule stays in the swek feature; the hop uses the `slow` token (520ms); Swek stands on the top unit's last building when everything is built, subject to the `14-swek.html` mockup, which the lead reviews. The lead relays the finish-screen contract (rise the building, then add Swek and call `playLanding`, then show the text) to Lessons.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Swek as a tested, engine-free set of pure parts (poses, spot, hop arcs, and the idle state machine with its driver) on `main` early, then the feedback pose component the lesson player needs, then Swek idling on the path home with depth-correct hops and every pause rule.

**Architecture:** pure functions turn the path model and island scenes into Swek's spot, targets, and arc heights. `idleReduce` is a reducer from events (tick, arrived, interact, pause, resume, retarget) and the time to a new state plus effects (`place`, `hop`). `startIdleHops` runs those effects through a `SwekStage`, which is the engine's `VoxelSceneHandle` in the app and a fake in tests. React hooks wire it to the island's scene, visibility, interactions, reduced motion, and culling.

**Tech stack:** Next.js 16.5.1, React 19.3.1, TypeScript 6.0.3, Vitest 5.1.2 (node for pure code, happy-dom for React), @playwright/test 1.66.0. No new dependencies.

**Spec:** this document, plus `docs/overview.md`, `CLAUDE.md`, `docs/path-home/PROGRESS.md`, `docs/path-home/islands/islands.md` (Tasks 2, 3, 6 to 10 interfaces), `docs/foundation/voxel-engine/voxel-engine.md` (Tasks 1 to 8, the actor handle), `docs/foundation/design-system/design-system.md` (Task 4 `FeedbackDialog` `art`, Tasks 11 and 12 motion), `docs/lessons/lesson-player/lesson-player.md` (feedback and finish), and the mockups `07-path.html`, `06-lesson.html`, `04-city.html`, and `voxel-engine.js`.

### What can be built now, and what waits

None of the engine, the design system, or `src/features/path` is on `main` yet. Tasks 2 to 5 are pure logic and a state machine behind the stubbed `SwekStage`, so they are built now. Tasks 3 and 5 use islands Tasks 2 and 3 (`PathModel`, `IslandScene`, `Vec3`, and the fixtures), which come first on this same branch.

| Task | Needs | Buildable now |
| --- | --- | --- |
| 1. Swek mockup | nothing; the **approval** gates the Task 3 values (all-built spot, clearance) and Tasks 8 to 10 | yes (the approval waits) |
| 2. Stage contract and poses | islands Task 3 on this branch (`Vec3`, `IslandScene`) | yes |
| 3. Spot and hop arcs | islands Tasks 2 and 3 on this branch | yes |
| 4. Idle state machine | Task 3 | yes |
| 5. Idle driver | Tasks 2 and 4 | yes |
| 6. Engine fit and depth | voxel-engine Tasks 1 to 6 on `main` | no |
| 7. `<SwekPose>` | voxel-engine Task 6 | no |
| 8. `useSwekOnIsland` | voxel-engine Tasks 6 and 8, design-system Task 12 (motion tokens and `useReducedMotion`) | no |
| 9. Swek on the path home | islands Tasks 6 and 7, Task 8 | no |
| 10. Lab page and gallery suite | design-system Task 2 (gallery build), voxel-engine Task 8, Task 9 | no |
| 11. The real route | islands Task 10 | no |
| 12. Motion pass and phone check | Tasks 8 to 11 | no |

**Phases and hand-offs:**
- **Phase A (Tasks 1 to 5):** one PR, after the islands Phase A PR merges (it builds on it). If the Task 1 approval is still pending, the PR can go with the proposed values, flagged in the hand-off. Tell the lead that the pose data (`feedbackScene`, `finishPose`, `playLanding`) is on `main` for the Lessons plan.
- **Phase B (Tasks 6 and 7):** one small PR as soon as voxel-engine Task 6 is on `main`, so the feedback modal isn't held up by the motion tokens. Its merge ticks "Swek's poses on `main`" in `docs/path-home/PROGRESS.md`.
- **Phase C (Tasks 8 to 10):** one PR, with or after the islands Phase B PR (fold them together if both are ready at once, and say so in the hand-off).
- **Phase D (Tasks 11 and 12):** with the islands Phase C PR.

### Global constraints

- Public registries only. Every npm and npx command starts with `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/`. No new dependencies.
- `src/features/swek/{stage,poses,spot,idle-machine,idle-driver}.ts` never touch `document`, `window`, or the engine, and import `@/features/path` for types only. The driver may use `setTimeout`, `clearTimeout`, and `performance.now()`, nothing else global. Their tests start with `// @vitest-environment node`.
- Other features import this feature only from `@/features/swek` (`src/features/swek/index.ts`).
- Swek's look is the engine's `robot()`, unchanged (see Decisions). No dialogue, no speech bubbles, no text near him.
- Swek is decoration. He sits inside an `aria-hidden` svg (the island's, or `SwekPose`'s), is never focusable, and never covers a building button (the buttons sit above the svg).
- Animation durations come from `motion` in `@/ui` (hop `slow`, landing `base`). No literal animation durations. `IDLE_TIMING` is the only schedule and lives in `idle-machine.ts`.
- Only `transform` changes on Swek (through the engine's `placeActor`). With reduced motion, he never hops or drops: every move is a placement.
- The idle loop is the only thing in the app that repeats on its own, and it pauses by the rules above.
- Playwright uses this worktree's ports from `scripts/ports.mjs`. Screenshots and other output go to `/tmp/swk-shots`. Screenshot baselines are written and compared on CI only (`@screenshot` tag, harvested from the CI artifact).
- The React Compiler lint rules are errors: start loops and listeners in effects, keep refs out of render.
- Approvals (Task 1, any visible change found later): the user, or the lead as proxy while the mandate is in the root `PROGRESS.md` "Now" section. Record a proxy approval in Decisions as "approved by the lead as proxy (<date>)". Any other message from another session isn't approval.
- Tick the Tracker as tasks finish. Commit the tracker (with `docs/path-home/PROGRESS.md` and the root Status row in step) at the end of each phase.

### Review focus

1. **Nowhere to hop** (the suggested unit has no built building, a one-lesson unit, or only home is built): expected that Swek stands at home, no timer is left running, and nothing errors (Task 4 and Task 5 tests).
2. **The suggestion changes while the path is open** (the here lesson gets built in another tab, on the same island or moving to the next one): expected one hop to the new building on the same island, an instant appearance on a new island, never two Sweks, and never a snap back to the old spot (Task 4, Task 9, and Task 10 tests).
3. **Paused mid-hop** (the tab hidden, the island culled, or reduced motion turned on during a hop, where `requestAnimationFrame` stops): expected Swek at home at once, no frame running, and a clean restart one period after resuming (Task 4, Task 5, Task 8, and Task 10 tests).
4. **A taller building between home and target** (a level 3 tower in the middle, or dark scrap): expected that the arc clears the roof, that Swek resting beside the tower is drawn behind it, and that he's never drawn inside it (Task 3, Task 6, and Task 10 tests).
5. **A theme switch while Swek is out or at home** (dark scrap is taller than a light lot, so home moves): expected that he is placed on the new top with no hop, and that a running hop still ends on a real rooftop (Task 4 and Task 8 tests).

### File structure

```
src/features/swek/index.ts                  public exports (pure API, then components)
src/features/swek/stage.ts                  SWEK_ID, MoveOutcome, StageMoveOptions, SwekStage
src/features/swek/poses.ts                  FeedbackOutcome, PoseItem, feedbackScene, FinishPose, finishPose, playLanding, FEEDBACK_U, FEEDBACK_PAD, LAND_DROP
src/features/swek/spot.ts                   SwekSpot, swekSpot, hopHeightOver, HOP_CLEARANCE
src/features/swek/idle-machine.ts           IDLE_TIMING, PauseReason, IdleInput, IdleState, IdleEvent, IdleEffect, idleInit, idleReduce, nextWake
src/features/swek/idle-driver.ts            IdleHopper, startIdleHops
src/features/swek/testing/fake-stage.ts     FakeStage, createFakeStage
src/features/swek/engine-fit.type-test.ts   the engine fits SwekStage and the pose types (Task 6)
src/features/swek/swek-pose.tsx             <SwekPose>
src/features/swek/swek-pose.module.css
src/features/swek/use-swek-on-island.ts     useSwekOnIsland
src/features/swek/dev/swek-lab.tsx          lab client component (gallery builds only)
app/dev/swek/page.gallery.tsx               /dev/swek lab page (gallery builds only)
src/features/path/island.tsx                (modified) actors and sectionRef props
src/features/path/path-home.tsx             (modified) places Swek on his island
src/features/swek/*.test.ts(x)              Vitest, next to the code
tests/gallery/swek.spec.ts                  lab page behavior, pauses, depth, performance
tests/gallery/swek-screenshots.spec.ts      @screenshot baselines
tests/gallery/path.spec.ts                  (modified) one Swek on the path lab
tests/e2e/path.spec.ts                      (modified) Swek on the real route
docs/design/explorations/14-swek.html       the Task 1 mockup (use the next free number if 14 is taken)
```

### Task 1: Swek mockup (needs approval)

Every Swek state below that 07 and 06 don't already show is visible, so it is mocked first.

**Files:** create `docs/design/explorations/14-swek.html` (loads `voxel-engine.js`, no other scripts).

- [x] **Step 1:** build the mockup from 07's styles, `islandScene` (with the islands slot rule), and its `hop`. Phone (360 wide) and desktop frames, a light and dark switch, a reduced-motion switch, and a 5x slow switch. It shows:
  - Swek at home on every kind of here building in both themes: a light lot (z 1), dark scrap (z 2, and z 3 at index 1), and scaffolding (z 2)
  - the all-built spot: the top unit's last building, with no "You are here"
  - an island with levels 1, 3, and in progress: Swek hops from home over the level 3 tower to the level 1 roof with the `hopHeightOver` arc, rests there partly hidden behind the tower, and hops back
  - the idle loop at the proposed numbers (hop 520ms, the `slow` token, or 12-motion's value if approved; rest 650ms; every 3400ms), with a "Simulate a quiet minute" button that stops him at home until a key or tap
  - "Build the here lesson" on a 4-lesson unit: Swek hops to the next building
  - the finish landing: the new building rises, then Swek drops 1.5 blocks with the squash (use 12-motion's sequence if approved)
  - the right and wrong feedback poses at 72px, as in 06, for side-by-side review
  - a note listing what makes Swek original (cube body, flat visor with two small eyes, side ridges, one antenna) and what is never added (treads, arms, a neck, binocular eyes, a mouth)
- [x] **Step 2:** open it with Playwright MCP at 360 by 800 and 1280 by 800 in both themes, with reduced motion on and off, and save screenshots to `/tmp/swk-shots/swek/`. Check that nothing scrolls sideways and that Swek never stands inside or over the front of the tower.
- [x] **Step 3 (user, or the lead as proxy):** approved by the lead as proxy (2026-12-16), not by the user directly; the user's own sign-off is still open.
- [x] **Step 4:** (no value changed; the Decisions marked "shown in the Task 1 mockup" are now approved, the rest stay my call) record the approved all-built spot, clearance, idle numbers, landing drop, and hop duration under Decisions (replace "my call" with "approved"). If any value changed, list it there, and Tasks 3 and 4 use it.

### Task 2: Stage contract and poses

**Files:** create `src/features/swek/stage.ts`, `poses.ts`, `testing/fake-stage.ts`, `poses.test.ts`, and `index.ts`.

**Interfaces:**
- Consumes: `Vec3`, `IslandScene` from `@/features/path` (islands Task 3); `islandScene`, `buildPathModel`, `fixtureContent`, `lessonsFixture`, `noMastery` for tests.
- Produces in `stage.ts`:

```ts
const SWEK_ID = 'swek';
type MoveOutcome = 'done' | 'interrupted';
interface StageMoveOptions { durationMs: number; height?: number; reducedMotion?: boolean }
interface SwekStage {                       // a subset of voxel-engine's VoxelSceneHandle
  placeActor(id: string, at: Vec3, pose?: { squash?: number }): void;
  moveActor(id: string, to: Vec3, opts: StageMoveOptions): Promise<MoveOutcome>;
}
```

- Produces in `poses.ts`:

```ts
type FeedbackOutcome = 'right' | 'wrong';
interface PoseItem { x: number; y: number; z: number; t: 'learned' | 'lot' | 'robot' }
const FEEDBACK_U = 26, FEEDBACK_PAD = 0.25, LAND_DROP = 1.5;
function feedbackScene(outcome: FeedbackOutcome): { items: PoseItem[]; u: number; pad: number };   // a fresh object each call
interface FinishPose { unitId: string; lessonId: string; scene: IslandScene['scene']; at: Vec3; from: Vec3; riseIds: string[] }
function finishPose(island: IslandScene, lessonId: string): FinishPose;   // throws Error('Lesson "<id>" is not on unit "<unitId>"')
function playLanding(stage: SwekStage, pose: Pick<FinishPose, 'at' | 'from'>,
  opts: { durationMs: number; reducedMotion: boolean; id?: string }): Promise<MoveOutcome>;
```

- `finishPose`: `at` is the building's `top`, `from` is `at` with z + `LAND_DROP`, `riseIds` is its `floorIds`, `scene` is `island.scene` as is.
- `playLanding`: without reduced motion, `placeActor(id, from)` then `moveActor(id, at, { durationMs, height: 0, reducedMotion: false })`, returning its outcome. With reduced motion, `placeActor(id, at)` only, resolving `'done'`. `id` defaults to `SWEK_ID`.
- Produces in `testing/fake-stage.ts`: `createFakeStage(): FakeStage`, where `FakeStage extends SwekStage` adds `calls: Array<{ op: 'place'; id: string; at: Vec3 } | { op: 'move'; id: string; to: Vec3; opts: StageMoveOptions }>`, `at(id): Vec3 | undefined` (the last placed or arrived spot), `moving: boolean`, and `settle(outcome?: 'done' | 'reject')`, which ends the pending move (`'done'` moves the actor to `to`). A `placeActor` or `moveActor` for an ID with a pending move resolves that move `'interrupted'` first.
- `index.ts` exports everything public from Tasks 2 to 5 (types included), but not `testing/`.

- [ ] **Step 1: Write the failing tests** in `poses.test.ts` (node environment):
  - `feedbackScene('right')` is `{ items: [{ x: 0, y: 0, z: 0, t: 'learned' }, { x: 0, y: 0, z: 1, t: 'robot' }], u: 26, pad: 0.25 }`, and `'wrong'` has `t: 'lot'` on the block. Two calls return different arrays.
  - `finishPose` on the `hash-maps` unit (levels 2, 1, 1 after the third lesson is built) from `islandScene(unit, 'light', { u: 40, pad: 0.4 })`: for the third lesson, `at` is `[2, 1, 2]` (06's robot spot), `from` is `[2, 1, 3.5]`, `riseIds` is `['b:<id>:1']`, and `scene.u` is 40. The same in dark.
  - `finishPose` with an unknown lesson ID throws `Lesson "nope" is not on unit "hash-maps"`.
  - `playLanding` on a fake stage, not reduced: `calls` are a place at `from`, then a move to `at` with `{ durationMs: 240, height: 0, reducedMotion: false }`. Settling `'done'` resolves `'done'`, and `stage.at('swek')` is `at`.
  - `playLanding` with `reducedMotion: true`: one place at `at`, no move, resolves `'done'`.
  - Fake stage: a `placeActor` during a pending move resolves that move `'interrupted'`.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/swek`. Expected: FAIL, modules not found.
- [ ] **Step 3:** implement `stage.ts`, `poses.ts`, `testing/fake-stage.ts`, and `index.ts`.
- [ ] **Step 4:** run the same command, then `npm run lint && npm run typecheck` (with the prefix). Expected: PASS.
- [ ] **Step 5:** commit: `feat(swek): stage contract, feedback and finish poses`.

### Task 3: Spot and hop arcs

**Files:** create `src/features/swek/spot.ts` and `spot.test.ts`. Modify `index.ts`.

**Interfaces:**
- Consumes: `PathModel`, `IslandScene`, `Vec3` (islands Tasks 2 and 3).
- Produces:

```ts
interface SwekSpot { unitId: string; homeLessonId: string; home: Vec3; targets: Vec3[]; tops: Vec3[] }
const HOP_CLEARANCE = 0.1;
function swekSpot(model: PathModel, scenes: readonly IslandScene[]): SwekSpot | null;
function hopHeightOver(from: Vec3, to: Vec3, tops: readonly Vec3[]): number;
```

- `swekSpot` follows Decisions. `tops` holds every building's `top` on that unit, in lesson order. It returns null for an empty model, or when the unit's scene is missing from `scenes` or has no buildings.
- `hopHeightOver` follows Decisions: the base is `0.9 + Math.max(0, to[2] - from[2]) * 0.5`, and only `tops` on the same y with x strictly between `from[0]` and `to[0]` count.

- [ ] **Step 1: Write the failing tests** (node environment), with models from `buildPathModel(fixtureContent(), { lessons: lessonsFixture(events), mastery })` and scenes from `islandScene` for every unit:
  - No events, light: `unitId` `arrays`, `homeLessonId` its first lesson, `home` `[0, 1, 1]` (a lot), `targets` `[]`. Dark: `home` `[0, 1, 2]` (scrap).
  - The 07 state (`hash-maps` at levels 2, 1, and the third in progress): `home` `[2, 1, 2]`, `targets` `[[0, 1, 3], [1, 1, 2]]`, `tops` all three.
  - Every lesson built: `unitId` `sliding-window`, `home` is its third building's `top`, `targets` are the other two `top`s.
  - Review focus 1: a here unit with no other built lesson (`hash-maps` with only its third lesson in progress) has `targets` `[]`; an empty model gives null; scenes missing the here unit give null.
  - `hopHeightOver([2, 1, 2], [1, 1, 3], [])` is 1.4 (07's formula). `hopHeightOver([0, 1, 3], [2, 1, 2], [[1, 1, 2]])` is 0.9.
  - Review focus 4: `hopHeightOver([2, 1, 2], [0, 1, 2], [[0, 1, 2], [1, 1, 4], [2, 1, 2]])` is close to 2.8, and swapping `from` and `to` gives the same. For that height, `z` of the arc at the cell-origin x 0.5 and 1.5 is at least 4.1.
  - A top on another row (y 2) or outside the segment never changes the height.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/swek/spot.test.ts`. Expected: FAIL.
- [ ] **Step 3:** implement `spot.ts` (use the Task 1 approved values if they differ).
- [ ] **Step 4:** run the same command. Expected: PASS.
- [ ] **Step 5:** commit: `feat(swek): where Swek stands, and arcs that clear taller buildings`.

### Task 4: Idle state machine

**Files:** create `src/features/swek/idle-machine.ts` and `idle-machine.test.ts`. Modify `index.ts`.

**Interfaces:**
- Consumes: `hopHeightOver` (Task 3), `MoveOutcome` (Task 2).
- Produces:

```ts
const IDLE_TIMING = { periodMs: 3400, restMs: 650, quietMs: 60000 } as const;
type PauseReason = 'hidden' | 'offscreen' | 'quiet' | 'reduced';
interface IdleInput { homeLessonId: string | null; home: Vec3 | null; targets: readonly Vec3[]; tops: readonly Vec3[] }   // a SwekSpot fits
type IdlePhase = 'standing' | 'out' | 'resting' | 'back';
interface IdleState {
  input: IdleInput; phase: IdlePhase;
  at: Vec3 | null;                        // where Swek stands, or is heading
  paused: readonly PauseReason[];
  lastInteraction: number; nextHopAt: number | null; restUntil: number | null;
}
type IdleEvent =
  | { type: 'tick' } | { type: 'arrived'; outcome: MoveOutcome } | { type: 'interact' }
  | { type: 'pause'; reason: PauseReason } | { type: 'resume'; reason: Exclude<PauseReason, 'quiet'> }
  | { type: 'retarget'; input: IdleInput };
type IdleEffect = { type: 'place'; at: Vec3 } | { type: 'hop'; to: Vec3; height: number };
interface IdleStep { state: IdleState; effects: IdleEffect[] }
function idleInit(input: IdleInput, now: number, paused?: readonly PauseReason[]): IdleStep;
function idleReduce(state: IdleState, event: IdleEvent, now: number, random: () => number): IdleStep;
function nextWake(state: IdleState): number | null;   // standing: nextHopAt; resting: restUntil; otherwise or paused: null
```

- Rules (Vec3s compare by value):
  - `idleInit` places at `home` (no effect when null), sets `lastInteraction = now`, and sets `nextHopAt = now + periodMs` when unpaused and there's a target other than home.
  - `tick` while standing and unpaused, at or after `nextHopAt`: if `now - lastInteraction >= quietMs`, add `quiet` and clear `nextHopAt`. Otherwise hop to `targets[min(n - 1, floor(random() * n))]` (home left out), with `height = hopHeightOver(at, to, tops)`, and go `out`. A `tick` in `resting` at or after `restUntil` hops home and goes `back`.
  - `arrived 'done'`: from `out` to `resting` (`restUntil = now + restMs`); from `back` to `standing` (`nextHopAt = now + periodMs`). `'interrupted'`, or an arrival while standing, changes nothing.
  - `pause`: adds the reason once. Outside `standing`, it places at home and goes `standing`. `nextHopAt` is cleared.
  - `resume` removes the reason. `interact` sets `lastInteraction = now` and removes `quiet`. Either one, when it leaves nothing paused, sets `nextHopAt = now + periodMs`.
  - `retarget`: see Decisions. A null home means standing, no effects, and no wake.
- Nothing is mutated: the input state and arrays are left as they were.

- [ ] **Step 1: Write the failing tests** (node environment), with home `H = [2, 1, 2]`, targets `A = [0, 1, 3]` and `B = [1, 1, 2]`, and time in ms:
  - Init at 0: effects `[place H]`, `nextWake` 3400. With targets `[]` or `[H]`, `nextWake` is null (Review focus 1).
  - One full cycle: `tick` at 3399 does nothing; at 3400 with `random = () => 0.6`, it hops to `B` with height 0.9; `arrived 'done'` at 3920 rests until 4570; `tick` at 4570 hops to `H`; `arrived` at 5090 is standing, with `nextWake` 8490. `random = () => 0.9999` picks the last target.
  - Quiet: standing with `lastInteraction` 0 and `nextHopAt` 61200, a tick at 61200 pauses `quiet` with no hop and a null wake. With an `interact` at 2000, the same tick hops. An `interact` at 70000 while quiet sets `nextWake` 73400.
  - Review focus 3: `pause 'hidden'` while `out` places at `H` and goes standing; a later `arrived 'interrupted'` changes nothing; `resume 'hidden'` at 9000 sets `nextWake` 12400. With `hidden` and `offscreen` both set, resuming one keeps it paused. `pause 'reduced'` at init places at `H` and never hops on any tick.
  - Review focus 2: `retarget` with a new `homeLessonId` and home `[3, 1, 2]` while standing hops there (`back`); while paused it places there. A null home gives no effects and a null wake.
  - Review focus 5: `retarget` with the same `homeLessonId` and home `[2, 1, 3]` places there with no hop, in any phase. While `resting` on `B`, a retarget whose targets no longer include `B` hops home.
  - A deep-frozen state passed to `idleReduce` doesn't throw.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/swek/idle-machine.test.ts`. Expected: FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** run the same command. Expected: PASS.
- [ ] **Step 5:** commit: `feat(swek): idle hop state machine`.

### Task 5: Idle driver

**Files:** create `src/features/swek/idle-driver.ts` and `idle-driver.test.ts`. Modify `index.ts`.

**Interfaces:**
- Consumes: Task 4, `SwekStage` and `createFakeStage` (Task 2).
- Produces:

```ts
interface IdleHopper {
  retarget(input: IdleInput): void;
  interact(): void;
  pause(reason: PauseReason): void;
  resume(reason: Exclude<PauseReason, 'quiet'>): void;
  dispose(): void;
  state(): IdleState;
}
function startIdleHops(stage: SwekStage, input: IdleInput,
  opts: { hopMs: number; paused?: readonly PauseReason[]; random?: () => number; id?: string }): IdleHopper;
```

- It runs each effect at once: `place` calls `stage.placeActor(id, at)`, and `hop` calls `stage.moveActor(id, to, { durationMs: hopMs, height, reducedMotion: false })` and feeds its outcome back as `arrived` (a rejected move counts as `'done'`, and the error isn't rethrown). After each event, it keeps exactly one `setTimeout` for `nextWake` (clamped at 0 ms), which sends `tick`, and changes the timer only when `nextWake` changes. Time is `performance.now()`. `id` defaults to `SWEK_ID`, `random` to `Math.random`. After `dispose`, no timer is pending and late outcomes do nothing.

- [ ] **Step 1: Write the failing tests** (node environment, `vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })`, the fake stage, the Task 4 `H`, `A`, `B`, and `hopMs: 520`):
  - Start: one place at `H`, and `vi.getTimerCount()` is 1.
  - After 3400ms: one move to a target with `{ durationMs: 520, height: 0.9 or 1.4, reducedMotion: false }`. `settle('done')`, 650ms, then a move to `H`. `settle('done')`, 3400ms, then the next move.
  - Review focus 3: `pause('hidden')` during a move places at `H`, the move resolves `'interrupted'`, and 20 s of timers add no calls. `resume('hidden')`, then a move after 3400ms.
  - Review focus 1: with no targets, 20 s add no calls and `vi.getTimerCount()` is 0.
  - `interact()` called 100 times between hops doesn't change the timer count or the next hop time.
  - A move that rejects still leads to the rest and the hop home.
  - `dispose()` during a move: timer count 0, and settling the move afterward adds no calls.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/swek/idle-driver.test.ts`. Expected: FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** run the same command, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run verify`. Expected: PASS.
- [ ] **Step 5:** tick Tasks 1 to 5. Update `docs/path-home/PROGRESS.md` (header and Status row) and the root Status row in step. `git status`: no screenshots or tool output staged. Commit with the tracker: `feat(swek): idle hop driver`. Then open the Phase A PR per `CLAUDE.md` and hand off to the lead (proposed values flagged if Task 1 is still pending).

### Task 6: Engine fit and depth

Waits for voxel-engine Tasks 1 to 6 on `main`.

**Files:** create `src/features/swek/engine-fit.type-test.ts` and `depth.test.ts`. Modify `poses.test.ts` and `spot.test.ts`.

**Interfaces:**
- Consumes: `Scene`, `render`, `THEMES`, `actorSlot`, `hopHeight`, `hopPoint` from `@/engine`; `VoxelSceneHandle` from `@/engine/react`; the engine's `FIXTURES` (`src/engine/testing/fixtures.ts`).

- [ ] **Step 1: Write the failing tests:**
  - `engine-fit.type-test.ts`: `const stage: SwekStage = {} as VoxelSceneHandle;`, `const s: Scene = feedbackScene('right');`, and `const f: Scene = finishPose(...).scene;` typecheck. If one fails because the engine changed, fix the Swek type to match the engine, never the reverse.
  - `poses.test.ts` (node): `render(feedbackScene(o), THEMES[t])` equals the render of the engine's `feedback-right` or `feedback-wrong` fixture for both outcomes and themes (`viewBoxAttr` and markup).
  - `spot.test.ts` (node): `hopHeightOver(a, b, [])` equals `hopHeight(a, b)` for every pair of tops in the 07 `hash-maps` island.
  - `depth.test.ts` (node), on the `tower` unit (levels 1, 3, in progress; `T` is the tower's lesson ID), in both themes, with `keys = render(scene, THEMES[t]).keys` and `slot = (at) => actorSlot(keys, at)`:
    - Behind (Review focus 4): resting at `[0, 1, 2]`, `slot` is at most the index of the key of `b:T:2`, so Swek draws before the tower's z 2 and z 3 blocks.
    - In front: at home `[2, 1, 2]`, `slot` is after the keys of `b:T:1` and `b:T:2`.
    - Over the tower: for 60 samples of `hopPoint([2, 1, 2], [0, 1, 2], t, hopHeightOver(...))`, every sample with x in [0.5, 1.5] has z of at least 4.1, and its slot is after every `b:T:` key.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/swek && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run typecheck`. Expected: FAIL.
- [ ] **Step 3:** fix whatever the engine types or fixtures show (types follow the engine).
- [ ] **Step 4:** run the same command. Expected: PASS.
- [ ] **Step 5:** commit: `test(swek): Swek fits the engine and sorts at the right depth`.

### Task 7: `<SwekPose>`

Waits for voxel-engine Task 6 on `main`.

**Files:** create `src/features/swek/swek-pose.tsx`, `swek-pose.module.css`, and `swek-pose.test.tsx`. Modify `index.ts`.

**Interfaces:**
- Consumes: `VoxelScene`, `useDocumentTheme` from `@/engine/react`; `feedbackScene` (Task 2).
- Produces: `SwekPose(props: { outcome: FeedbackOutcome; className?: string }): JSX.Element`. It renders `<VoxelScene scene={feedbackScene(outcome)} theme={useDocumentTheme()} />` with no `label` (so it's `aria-hidden`), and fills its box (`display: block; width: 100%; height: 100%`), which is the dialog's 72px `art` slot. The lesson player uses `<FeedbackDialog art={<SwekPose outcome={ok ? 'right' : 'wrong'} />} />`.

- [ ] **Step 1: Write the failing tests** (happy-dom, `createRoot` and `act`):
  - `renderToString` holds an `<svg` and no `<polygon`.
  - After mount, the svg has `aria-hidden="true"`, two `g[data-k]`, and markup equal to `render(feedbackScene(o), THEMES.light).markup` for each outcome.
  - Switching `html[data-theme]` to dark re-renders with the robot's top fill `#4fc0b6`.
  - In a 72px square parent, the svg's computed width and height are `100%`.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/swek/swek-pose.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** run the same command, then `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run verify`. Expected: PASS.
- [ ] **Step 5:** tick Tasks 6 and 7, update the progress files in step (tick "Swek's poses on `main`" at merge), and commit with the tracker: `feat(swek): feedback pose component`. Open the Phase B PR and hand off to the lead for Lessons: `SwekPose` for the dialog's `art`, and `finishPose` plus `playLanding` (with `motion.duration.base`) for the finish screen, in the order in Decisions.

### Task 8: `useSwekOnIsland`

Waits for voxel-engine Tasks 6 and 8 and design-system Task 12 on `main`.

**Files:** create `src/features/swek/use-swek-on-island.ts` and `use-swek-on-island.test.tsx`. Modify `index.ts`.

**Interfaces:**
- Consumes: `startIdleHops` (Task 5), `SwekSpot` (Task 3); `ActorSpec`, `VoxelSceneHandle` from `@/engine/react`; `motion`, `useReducedMotion` from `@/ui`.
- Produces:

```ts
function useSwekOnIsland(spot: SwekSpot | null): {
  actors: readonly ActorSpec[];                    // [{ id: SWEK_ID, at }] with the home from when this unit was first seen; [] when spot is null
  sceneRef: RefObject<VoxelSceneHandle | null>;    // pass to the island's VoxelScene
  sectionRef: RefObject<HTMLElement | null>;       // pass to the island's <section>
};
```

- In an effect, once `sceneRef.current` is set and `spot` isn't null, it starts `startIdleHops(handle, spot, { hopMs: motion.duration.slow, paused })` and disposes it when the unit changes or on unmount. A spot with the same unit and different values (compared by value) calls `retarget`.
- Pauses: `hidden` from `document.visibilityState` (`visibilitychange`); `offscreen` while the section's svg doesn't have `data-rendered="true"` (a `MutationObserver` on that attribute); `reduced` from `useReducedMotion()`. Interactions call `interact()` from passive capture listeners on `window`. Every listener and observer is removed on cleanup.

- [ ] **Step 1: Write the failing tests** (happy-dom, a harness that renders a `<section ref>` around `<VoxelScene actors ref>` for the `hash-maps` and `four` scenes, a `matchMedia` stub, no `IntersectionObserver` global so scenes render at once, and fake timers for `setTimeout`, `requestAnimationFrame`, and `performance`):
  - Mount: one `g[data-actor="swek"]`, and `handle.getActor('swek')` is home.
  - After 3400ms plus 520ms of frames, `getActor` is a target, and after 650 + 520 more, home again.
  - Review focus 3: hiding the document (stub `visibilityState`, dispatch `visibilitychange`) during a hop puts him at home in the same tick; 20 s pass with no change; visible again, he hops 3400ms later. Setting the svg's `data-rendered` to `false` does the same.
  - Reduced motion on (the stub matches) during a hop: home at once, and 20 s with no change.
  - Quiet: 61 s with no input, then 10 s with no change; a `keydown` on `window` leads to a hop 3400ms later.
  - Review focus 2: on `four`, a new spot with the next lesson as home: the `actors` prop keeps the first home, `getActor` passes through more than 3 spots and ends at the new home.
  - Review focus 5: a spot with the same `homeLessonId` and a new home (the dark top) places him there with no frames in between.
  - Unmount: `vi.getTimerCount()` is 0, and `removeEventListener` was called for every listener added.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/swek/use-swek-on-island.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** run the same command and `npm run lint` (prefixed). Expected: PASS.
- [ ] **Step 5:** commit: `feat(swek): idle hops on an island scene, with every pause rule`.

### Task 9: Swek on the path home

Waits for islands Tasks 6 and 7, and Task 8.

**Files:** modify `src/features/path/island.tsx`, `island.test.tsx`, `path-home.tsx`, and `path-home.test.tsx`.

**Interfaces:**
- Consumes: `swekSpot`, `useSwekOnIsland`.
- Produces: `IslandProps` gains `actors?: readonly ActorSpec[]` (passed to `VoxelScene`) and `sectionRef?: Ref<HTMLElement>` (on the `<section>`). `PathHome` memoizes `swekSpot(model, scenes)` on the model and theme, calls `useSwekOnIsland(spot)`, and passes its three values to the island whose `unit.id` is `spot.unitId` only.

- [ ] **Step 1: Write the failing tests** (happy-dom):
  - `island.test.tsx`: with `actors`, the scene holds one `g[data-actor="swek"]`; without, none. `sectionRef` gets the `<section>`.
  - `path-home.test.tsx`: no events, exactly one `g[data-actor="swek"]` in the whole column, inside the `arrays` section. Every lesson built: it's inside `sliding-window`. An empty model: none, and no error.
  - Review focus 2: re-rendering with a model whose here unit moved from `hash-maps` to `trees` leaves exactly one Swek, inside `trees`.
  - Swek never takes focus: Tab order over the building buttons is unchanged from islands Task 7.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/features/path`. Expected: FAIL.
- [ ] **Step 3:** implement.
- [ ] **Step 4:** run the same command. Expected: PASS.
- [ ] **Step 5:** commit: `feat(path): Swek stands on the suggested building`.

### Task 10: Lab page and gallery suite

Waits for design-system Task 2 (the gallery build, `test:gallery`), voxel-engine Task 8, islands Task 8, and the Task 1 approval.

**Files:** create `src/features/swek/dev/swek-lab.tsx`, `app/dev/swek/page.gallery.tsx`, `tests/gallery/swek.spec.ts`, and `tests/gallery/swek-screenshots.spec.ts`. Modify `tests/gallery/path.spec.ts`.

**Interfaces:**
- The lab page exists only in gallery builds (the same `page.gallery.tsx` gating as `/dev/path`). It renders from fixtures, never the store, and follows `useDocumentTheme()`. Query parameters:
  - `view=island|pose|finish`
  - `fixture=hash-maps|tower|four|alone|all-built` for `island` (`hash-maps`: 07's levels 2, 1, in progress; `tower`: levels 1, 3, in progress; `four`: level 1, in progress, then two not started, with a `data-advance` button that builds the here lesson; `alone`: three not started; `all-built`: one unit, all built)
  - `random=<0..1>` fixes the target pick; `spacer=1` adds 3 screens of space below the island, so it can be scrolled out of range
- `window.__swkLab = { getActor(): Vec3 | undefined }` exposes the handle's `getActor('swek')` for tests (lab only). `view=finish` has a Replay button that runs the finish sequence on the `hash-maps` finish pose.

- [ ] **Step 1: Write the failing tests.** In `swek.spec.ts` (every project unless noted; `page.clock.install()` before `goto` for the timing cases, then `page.clock.runFor`):
  - `hash-maps`: no console or page errors; one `g[data-actor="swek"]`; `getActor` is `[2, 1, 2]`. After 3400ms, sampling every 16ms for 520ms gives more than 10 distinct spots, ending on a target, then home after 650 + 520ms.
  - Depth (Review focus 4), `tower&random=0`: resting on `[0, 1, 2]`, Swek's index among the svg's children is below that of `g[data-id="b:<T>:2"]`. At home, it's above that of `b:<T>:2`. During the hop, every sample with x in [0.5, 1.5] has z of at least 4.1.
  - `alone`: 20 s with one spot (Review focus 1). `all-built`: Swek on the last building's `top`.
  - Reduced motion (`reducedMotion: 'reduce'`): `hash-maps` keeps one spot for 20 s; on `four`, `data-advance` moves him to the new home in one step.
  - Hidden: override `document.visibilityState` to `'hidden'` and dispatch `visibilitychange`: home at once, one spot for 20 s, then visible, and he hops within 3400 + 520ms.
  - Offscreen, `spacer=1`: scroll the island out of range, run 20 s, sample `getActor` throughout: one spot (home). Scroll back, and he hops within 3400 + 520ms.
  - Quiet: 61 s, then one spot for 10 s; `page.keyboard.press('Shift')`, then a hop within 3400 + 520ms.
  - Review focus 2, `four`: after `data-advance`, the first sample isn't the new home, and he ends there.
  - Theme switch mid-hop: flip `html[data-theme]`; the hop ends on a target, and there's still one `g[data-actor="swek"]`.
  - `pose`: two svgs, each `aria-hidden="true"`, 72 by 72, with two `g[data-k]`.
  - `finish`: Replay; after the rise, the actor's `transform` holds `scale(` on some frame and he ends at `[2, 1, 2]`. With reduced motion, his `transform` takes one value.
  - Performance, Chromium phone projects, no clock: CDP CPU throttling at 4x and a `long-animation-frame` observer through two full hop cycles on `hash-maps` record zero entries.
  - In `path.spec.ts`: on `fixture=states`, exactly one `g[data-actor="swek"]`, inside `[data-here="true"]`; on `fixture=empty`, none.
  - In `swek-screenshots.spec.ts`, tagged `@screenshot` (CI only): `hash-maps` with Swek at home, `pose`, and the end of `finish`, in all 6 projects.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- swek path`. Expected: FAIL.
- [ ] **Step 3:** implement the lab page.
- [ ] **Step 4:** run the same command. Expected: PASS (screenshots skipped locally).
- [ ] **Step 5:** compare the lab page with `07-path.html`, `06-lesson.html`, and the Task 1 mockup side by side with Playwright MCP at phone and desktop sizes in both themes (screenshots to `/tmp/swk-shots/swek/`). List any difference here. Anything not in the approved mockups goes back for approval before it ships.
- [ ] **Step 6:** tick Tasks 8 to 10, update the progress files in step, and commit with the tracker: `test(swek): lab page and gallery suite`. Harvest the baselines from CI before the hand-off, then open the Phase C PR.

### Task 11: The real route

Waits for islands Task 10 on `main` (or on this branch).

**Files:** modify `tests/e2e/path.spec.ts` and `tests/e2e/offline.spec.ts`.

- [ ] **Step 1: Write the failing tests** (against the production build, every project):
  - `/`: exactly one `g[data-actor="swek"]`, inside `[data-here="true"]`, and no console errors.
  - Appending `lesson.step` then `lesson.done` for the here lesson through `window.__swkStore.append`: Swek's `transform` changes and he stays the only Swek, now on the new here island or building. With `reducedMotion: 'reduce'`, the `transform` changes exactly once.
  - Offline (in `offline.spec.ts`, after one online visit and `context.setOffline(true)`, then a reload): Swek is on the here island.
- [ ] **Step 2:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run build && NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx playwright test path offline`. Expected: the new cases fail only where the real route differs from the lab (Task 9 already wired Swek in); note each failure here.
- [ ] **Step 3:** fix each failure in Swek's code (the wiring is Task 9's), never by loosening a test.
- [ ] **Step 4:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run verify`. Expected: PASS.
- [ ] **Step 5:** commit: `test(swek): Swek on the real path home, online and offline`.

### Task 12: Motion pass and phone check

- [ ] **Step 1:** run `find-animation-opportunities` on `src/features/swek` and settle what it finds, with motion tokens only. Nothing new loops, and nothing moves on the feedback pose.
- [ ] **Step 2:** tag the Task 10 hop, landing, and reduced-motion tests `@motion` and run `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run test:gallery -- --grep @motion`. Expected: PASS.
- [ ] **Step 3 (at the MVP):** on a mid-range Android phone, open a gallery build's `/dev/swek?view=island&fixture=tower` in dark mode, record a performance trace over two hop cycles (Chrome remote debugging), and record the longest frame here (it must be under 50ms).
- [ ] **Step 4:** tick Tasks 11 and 12, update the progress files in step, and commit with the tracker: `polish(swek): motion pass`. Open the Phase D PR (or add it to the islands Phase C PR).

## Tracker

- [x] Task 1: Swek mockup (approval)
  - [x] Step 1: Build `14-swek.html`
  - [x] Step 2: Check at phone and desktop sizes, both themes, reduced motion
  - [x] Step 3 (user, or the lead as proxy): Approved by the lead as proxy (2026-12-16)
  - [x] Step 4: Decisions updated with the approved values
- [x] Task 2: Stage contract and poses
  - [x] Step 1: Failing tests
  - [x] Step 2: Seen failing
  - [x] Step 3: Implemented
  - [x] Step 4: Passing, lint and typecheck
  - [x] Step 5: Committed
- [x] Task 3: Spot and hop arcs
  - [x] Step 1: Failing tests
  - [x] Step 2: Seen failing
  - [x] Step 3: Implemented
  - [x] Step 4: Passing
  - [x] Step 5: Committed
- [x] Task 4: Idle state machine
  - [x] Step 1: Failing tests
  - [x] Step 2: Seen failing (skipped by the implementer; mutation-tested by the reviewer instead, 8 gaps closed in a follow-up commit)
  - [x] Step 3: Implemented
  - [x] Step 4: Passing
  - [x] Step 5: Committed
- [x] Task 5: Idle driver (Phase A PR)
  - [x] Step 1: Failing tests
  - [x] Step 2: Seen failing
  - [x] Step 3: Implemented
  - [x] Step 4: Passing, `verify` passes
  - [x] Step 5: Tracker committed, PR opened, lead told
- [x] Task 6: Engine fit and depth (waits for voxel-engine Tasks 1 to 6)
  - [x] Step 1: Failing tests
  - [x] Step 2: Seen failing (skipped: the engine already matched, so the tests passed first)
  - [x] Step 3: Fixed to the engine
  - [x] Step 4: Passing
  - [x] Step 5: Committed
- [x] Task 7: `<SwekPose>` (waits for voxel-engine Task 6; Phase B PR; hand-off: Swek's poses on `main`)
  - [x] Step 1: Failing tests
  - [x] Step 2: Seen failing
  - [x] Step 3: Implemented
  - [x] Step 4: Passing, `verify` passes
  - [x] Step 5: Tracker committed, PR opened, lead told
- [ ] Task 8: `useSwekOnIsland` (waits for voxel-engine Tasks 6 and 8, design-system Task 12)
  - [ ] Step 1: Failing tests
  - [ ] Step 2: Seen failing
  - [ ] Step 3: Implemented
  - [ ] Step 4: Passing
  - [ ] Step 5: Committed
- [ ] Task 9: Swek on the path home (waits for islands Tasks 6 and 7)
  - [ ] Step 1: Failing tests
  - [ ] Step 2: Seen failing
  - [ ] Step 3: Implemented
  - [ ] Step 4: Passing
  - [ ] Step 5: Committed
- [ ] Task 10: Lab page and gallery suite (waits for design-system Task 2, islands Task 8; Phase C PR)
  - [ ] Step 1: Failing tests
  - [ ] Step 2: Seen failing
  - [ ] Step 3: Implemented
  - [ ] Step 4: Passing
  - [ ] Step 5: Compared with the mockups
  - [ ] Step 6: Tracker committed, baselines harvested, PR opened
- [ ] Task 11: The real route (waits for islands Task 10)
  - [ ] Step 1: Failing tests
  - [ ] Step 2: Seen failing
  - [ ] Step 3: Fixed
  - [ ] Step 4: `verify` passes
  - [ ] Step 5: Committed
- [ ] Task 12: Motion pass done (`find-animation-opportunities`, reduced motion checked)
  - [ ] Step 1: Opportunities settled
  - [ ] Step 2: `@motion` tests pass
  - [ ] Step 3 (at the MVP): Phone trace recorded
  - [ ] Step 4: Tracker committed, Phase D PR opened
