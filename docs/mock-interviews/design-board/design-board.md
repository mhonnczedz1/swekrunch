# Design board

Part of **Mock interviews**. The drag-and-drop board for the high-level design step. It is not a freeform whiteboard (the user's decision). This is the most expensive single feature, so it starts with a mockup and a throwaway prototype.

## Spec

- **Palette:** client, CDN, load balancer, API gateway, service, database (SQL or NoSQL), cache, queue, object storage, search index, worker, and for AI problems, LLM API, embedding service, and vector database. Each problem can limit the palette.
- **Placing:** drag a part onto a snapped grid, then name it (for example "Tweet service").
- **Connecting:** tap one part, then the other, or drag from its edge. Arrows show direction.
- **Entities:** drag an entity chip (from the core entities step) onto a database, and add the key fields.
- **Checking:** for each API endpoint, the learner traces its route by tapping parts in order. The checker confirms the route follows real connections and passes through the part types the problem requires (for example, a write must reach a database). The reference design appears in the debrief.
- **Phone:** the board pans and zooms, and the palette is a bottom drawer.
- **Keyboard:** add parts from a menu, connect them by choosing from two lists, and trace routes the same way.
- **Look:** blueprint drawing in light mode, Scrap Garden colors in dark mode. Flat, not voxel. **(my call)**
- The board is saved as structured data (parts, links, entity placements) in `mock.step` events.

## Acceptance

- The URL shortener's high-level design can be built and checked by mouse, by touch, and by keyboard.
- A route that skips a required part type fails with a plain explanation.
- Boards with 25 parts stay smooth on a mid-range phone.

## Motion

Parts dropping onto the grid, links drawing between parts, and the route trace lighting up step by step (`gestures`, `choreograph`). Before the PR, run `find-animation-opportunities` on the feature and settle what it finds. Everything respects reduced motion (see the motion rules in `foundation/design-system`).

## Left to the builder

The rendering approach (SVG or HTML), the pan and zoom library, and the snapping grid size.

## Plan

1. Mockup approved (phone and desktop, both themes).
2. A throwaway prototype to test touch connecting and route tracing on a real phone. The lessons from it feed the real build.
3. The board model and route checker, with tests.
4. The board UI with pointer, touch, and keyboard.
5. Wiring into the system design mock, and Playwright suites.

## Tracker

- [ ] Mockup approved
- [ ] Prototype tried on a phone
- [ ] Model and route checker
- [ ] Board UI
- [ ] Wired into the mock, tested
- [ ] Motion pass done (`find-animation-opportunities`, reduced motion checked)
