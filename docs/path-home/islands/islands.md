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

## Acceptance

- The path home matches `07-path.html` in both themes at phone and desktop sizes (Playwright screenshot baselines).
- Each building state renders from fixture events.
- A path of 30 islands scrolls smoothly on a mid-range phone.

## Motion

Earned buildings and floors rising in, and scrolling to the suggested unit (`choreograph`, `animation-performance`). Before the PR, run `find-animation-opportunities` on the feature and settle what it finds. Everything respects reduced motion (see the motion rules in `foundation/design-system`).

## Left to the builder

Island scene layout per lesson count (the mockups cover 2 to 4 lessons; 5 needs a layout), and the scroll restoration method.

## Plan

1. Build island scenes from the content and derived state (pure function, tested).
2. The stacked zigzag layout, banners, and culling.
3. Building states and the landmark.
4. Earned-change animations with reduced-motion handling.
5. Screenshot baselines and the performance check.

## Tracker

- [ ] Island scene function
- [ ] Layout, banners, culling
- [ ] Building states and landmark
- [ ] Change animations
- [ ] Baselines and performance
- [ ] Motion pass done (`find-animation-opportunities`, reduced motion checked)
