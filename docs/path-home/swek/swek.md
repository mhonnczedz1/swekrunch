# Swek

Part of **Path home**. The mascot: a small, original cube builder bot with a visor face, side ridges, and an antenna. It must never resemble Wall-E or any other existing character. Reference: the `robot()` drawing in `voxel-engine.js`, and Swek's behavior in `04-city.html` and `07-path.html`.

## Spec

- **On the path home:** Swek stands on the current lesson's building and idles by hopping between rooftops on that island. Hops move through world coordinates and are depth-sorted with `placeActor`, so Swek is never drawn over something in front of him.
- **In the feedback modal:** Swek stands on a built block when an answer is right, and on an empty lot when it isn't.
- **On the finish screen:** Swek stands on the new building.
- **Reduced motion:** Swek stands still and never hops.
- **Idle hopping** pauses when the tab is hidden, and after 60 seconds without interaction. **(my call)**
- Swek has no dialogue and no speech bubbles in v1. **(my call)**

## Acceptance

- Depth tests: Swek behind a tall building is hidden behind it, and in front when in front.
- No hopping with reduced motion (Playwright, emulating the media setting).
- The hop animation never drops frames over 50ms on a mid-range phone.

## Motion

The hop arc, squash on landing, and poses, tuned to the mockup's feel (`animate`, `apple-design`). Before the PR, run `find-animation-opportunities` on the feature and settle what it finds. Everything respects reduced motion (see the motion rules in `foundation/design-system`).

## Left to the builder

The hop easing and timing within the mockup's feel, and how a hop target is chosen.

## Plan

1. Swek as an engine actor with both themes.
2. The idle hop loop with depth-correct placement.
3. Poses for the modal and the finish screen.
4. Reduced motion and pause rules.

## Tracker

- [ ] Actor and themes
- [ ] Hop loop
- [ ] Modal and finish poses
- [ ] Reduced motion and pause
- [ ] Motion pass done (`find-animation-opportunities`, reduced motion checked)
