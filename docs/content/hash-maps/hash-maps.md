# Hash Maps unit

Part of **Content**. The first unit of the Data Structures course and the content of Milestone 1 (the MVP): three lessons, their question pools, puzzles, worked examples in three languages, and figures.

## Spec

- Course `data-structures`, unit `hash-maps`, three lessons in this order (course-outline, approved by the lead as proxy):
  1. `how-hashing-works`, "How hashing works" (new, this plan).
  2. `collisions-and-load-factor`, "Collisions and load factor" (the reference lesson, ported by content-format Task 9; not written here).
  3. `sets-counting-and-grouping`, "Sets, counting, and grouping" (new, this plan).
- Each lesson takes 12 to 15 minutes, teaches one idea per step, and pairs words with a visual in every step except `build` and `rule` (content-format's figure decisions).
- Each lesson has at least 15 pool questions (checks plus `pool`), at least 3 at difficulty 3, every concept covered, in the three formats (the user's decision), with no giveaways by length or wording (the user's decision).
- Each lesson has one `example` step with Python, JavaScript, and Go files tested by `npm run examples:test` (code-examples), and one `build` puzzle in language-agnostic pseudo-code that passes `validatePuzzle`.
- Lesson 1 builds on nothing (Big-O comes later in the course but is written later, so lesson 1 explains O(1) and O(n) in plain words on first use). Lesson 3 builds on lessons 1 and 2.
- All text, problems, and figures are original. Each lesson lists the public sources it was checked against. No AI helper, no points or rewards, no time or step-count meta lines.
- A separate fact-check agent verifies every claim and every pool question, fills in `sources`, runs the examples, and lists what it changed (course-outline step 2). The user reads the unit when back; until then it is logged as "awaiting the user's read-through".

## Acceptance

- `content:build` over the real tree reports `3 lessons, 61 questions` for the unit with no errors and no Test yourself warnings (61 clears the 60-question warning for the unit, course, and path).
- `examples:test` reports 3 examples, all passing, and breaking either new example fails it with that example's folder named.
- Each new lesson's test pins its step IDs and kinds, its concepts and pool shape, a unique valid puzzle order plus at least one rejected wrong order, and figure numbers that match its own example code.
- `checkFigureRefs` passes for both new lessons (every figure exists, props parse, no text under 12.5 units).
- The fact-check change lists are recorded under the tracker.

## Left to the builder

The exact wording of every step, question, option, `why`, hint, and common question; the analogies' details; figure layout and coordinates (within the approved figure sheet); which public pages go in `sources`; and how the figure dump writes its HTML.

## Implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** lessons 1 and 3 of Hash Maps written, tested, fact-checked, and illustrated, then wired into the unit next to the reference lesson so the whole unit loads, locks its IDs, and passes `verify`.

**Architecture:** each lesson is `lesson.yaml`, `figures.tsx`, and an `examples/` folder under `content/courses/data-structures/hash-maps/<lesson>/`. Until content-format Task 9 adds `path.yaml`, `course.yaml`, and `unit.yaml`, each lesson's Vitest test loads it through a small helper that copies the lesson folder into a temp content tree with those three files (and a stub `figures.tsx` if the lesson has none yet), then calls `loadContent`. Task 8 deletes the helper and points the tests at the real tree with `--strict`. Figures are flat only, built from the design-system primitives in `@/ui`.

**Tech stack:** what content-format and code-examples pinned: Node 26, Vitest 5.1.2, Zod 4.6.7, yaml 2.9.1, React 19.3.1, Python 3.15 with pytest 9.2.0, Go 1.27. No new packages.

**Spec:** this document, plus `CLAUDE.md`, `docs/content/course-outline/course-outline.md` (authoring and fact-check process), `docs/content/content-format/content-format.md` (the format, decisions, and Task 9), `docs/content/code-examples/code-examples.md` (the example rules), `src/content/schema/lesson.ts` and `common.ts`, `docs/design/explorations/06-lesson.html` (voice, step style, and figure style; never copy its text into lessons 1 and 3), and `docs/foundation/design-system/design-system.md` Task 10 (the primitives' API).

### Decisions made while planning

- **Slugs, titles, and ID prefixes (my call):** lesson IDs above. Question IDs `hw-check-<n>` and `hw-pool-<n>` (lesson 1), `scg-check-<n>` and `scg-pool-<n>` (lesson 3), so they never clash with `lf-`. Rule IDs `hash-then-mod` and `seen-it-use-a-set`.
- **Pool size (my call, the lead can lower it):** 22 questions per new lesson (lesson 1: 2 checks and 20 pool; lesson 3: 3 checks and 19 pool). With the reference lesson's 17 the unit has 61, which clears cross-check 13's Test yourself warning for the unit, course, and path. The minimum would be 15 each.
- **Flat figures only (my call):** lessons 1 and 3 use no voxel scene, so they never wait on voxel-engine Task 6. Their `see` steps use flat figures with frame props, which `FigureView` already supports.
- **Figure sheet first (my call, needs the lead's ruling):** CLAUDE.md requires new visuals to be mocked and approved first. The approved lesson screen (`06-lesson.html`) doesn't change, but every figure in lessons 1 and 3 is new, so Task 6 draws them all on one standalone sheet, `docs/design/explorations/08-hash-maps-figures.html`, for the lead to approve as proxy. This also lets figure design proceed before the primitives reach `main`.
- **Unit order and the mockup kicker:** the outline puts "Collisions and load factor" second. The mockup's "Lesson 3 of 3" kicker predates the outline and is computed by the Lessons player from the catalog, so no content changes.
- **Content-format Task 9 adjustment (needs the lead's ruling):** once lessons 1 and 3 are on the branch, cross-check 2 requires `unit.yaml` to list every lesson folder, so Task 9 Step 3 lists all three, and its Step 9 expects no Test yourself warnings instead of three. Task 7 (figures) must be done before Task 9 runs, since a listed lesson with figure refs needs a real `figures.tsx`.
- **Isolated loading before Task 9 (my call):** `src/content/build/isolated-lessons.ts` (in `build/`, where `node:fs` is allowed). It is test-only and is deleted in Task 8.
- **Shown code (my call):** each example shows both of its functions in one `region show` block. Lesson 3's shown code uses the plain idioms (`dict.get`, `setdefault`, `Map` get-or-default, Go zero values), and the step text names `Counter`, `defaultdict`, and `Map.groupBy` as shortcuts.
- **Word budget (my call):** each lesson's titles, bodies, see notes, check questions, and probe answer total 600 to 1,300 words (pool and common questions excluded). The test enforces it.
- **Already decided elsewhere:** question formats, no giveaways, and the MIT license for examples are the user's decisions; build and workshop steps without figures was confirmed by the user.

### Order of work and blockers

| Task | Blocked by | When |
| --- | --- | --- |
| 1. Lesson 1 example | nothing | now |
| 2. Lesson 1 `lesson.yaml` and test | Task 1 | now |
| 3. Lesson 3 example | nothing | now, in parallel with 1 and 2 |
| 4. Lesson 3 `lesson.yaml` and test | Tasks 2 (helper) and 3 | now |
| 5. Fact-check lessons 1 and 3 | Tasks 2 and 4 | now |
| 6. Figure sheet and the phase 1 PR | Task 5 | now; the lead approves the sheet |
| 7. `figures.tsx` for lessons 1 and 3 | the approved sheet (design-system Task 10 landed on `main` with PR #16 and is merged into this branch) | after Task 6 |
| 8. Wire the unit and lock IDs | content-format Task 9 (which waits on design-system Task 10 and voxel-engine Task 6) | after Task 9 |
| 9. `content:check`, `verify`, and the hand-off | content-format Task 10 | after Task 10 |

Phase 1 (Tasks 1 to 6) is one PR. Task 7 is phase 2. Tasks 8 and 9 are phase 3, one PR each or together, whichever lands first. Don't write local copies of the primitives to get around Task 7's blocker.

### Global constraints

- Public registries only. Every `npm` and `npx` command is prefixed with `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/`. The fact-checker reads public sites only (docs.python.org, peps.python.org, developer.mozilla.org, tc39.es, go.dev, docs.oracle.com, and the like).
- YAML: straight quotes and spaces only; the markdown subset from content-format (identifiers such as `__hash__` and symbols such as `O(n*m)` in code spans); no "All of the above" or "None of the above"; no em or en dashes in lesson text, to match the house style.
- IDs come from this plan. After `content:lock` runs (Task 8, or content-format Task 9 if it runs first), an ID never changes; a change after that means a line in `content/retired.yaml`.
- Examples follow code-examples: the six files from `EXAMPLE_FILES`, standard library only, one `region show` block at column 0, the same approach and names in all three languages, and these five tests each. **Test names hold no digits**, because the Go name split keeps a digit stuck to the letter before it (`TestStaysA32Bit` reads `stays a32 bit`).
- Example tests use ASCII keys only, so Python code points, JavaScript code units, and Go bytes agree.
- Figures: flat, built only from `Figure`, `Label`, `Box`, `Arrow`, `Line`, `Buckets`, `Gauge`, and `Tree` from `@/ui`; every piece of text through `Label` at size `sm` or larger (no raw `<text>`, no font sizes from CSS classes, which `checkFigureRefs` can't see); a 360-unit frame; theme colors through the primitives' tones; no animation inside a figure (the Lessons player moves between frames).
- A check's figure sets up the question and never shows the answer.
- Lessons 1 and 3 never use the keys `cat`, `dog`, `owl`, or `elk`, which lesson 2 gives illustrative hashes (cat hashes to 7), so the unit never gives one key two different hashes. Lessons 1 and 3 don't restate lesson 2's thresholds (Java 0.75, Python about two-thirds).
- Screenshots and dumps go to `/tmp/swk-shots`. Never commit `.venv/`, `__pycache__/`, `.pytest_cache/`, or generated content. Check what is staged before every commit. Each task commits its own files; tracker ticks ride along with the last commit of each phase.

### Pedagogy rules

- One idea per step. Every step but `build` and `rule` has a figure next to its words.
- Every concept after the hook is exercised in the lesson by a check, the build, or the probe, and by at least 3 questions in the pool (checks included).
- Each check has two hints and an `again` variant with new numbers or new keys, testing the same idea.
- The rule step is the recap: one line for the cheat sheet. Common questions (`questions`, at least 3) answer what a learner would ask next.
- Plain words first, then the term. A term is defined in the step that first uses it.

### Lesson 1: How hashing works

Concepts: `direct-lookup` (jump to a bucket instead of scanning: average O(1) against O(n)), `hash-functions`, `bucket-index`, `good-hashes`, `hashable-keys`.

| # | Step ID | Kind | Idea | Concept | Figure | Minutes |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `hook` | hook | an original analogy (a wall of numbered parts drawers: a fixed rule turns a part's name into a drawer number, so nobody searches) | direct-lookup | `drawers` | 1 |
| 2 | `hash-function` | explain | a hash function turns a key into a whole number; same key, same number; worked on `"ab"` | hash-functions | `hashSteps` | 1.25 |
| 3 | `build-hash` | build | order the pieces of `hashKey(key)` | hash-functions | none | 1.5 |
| 4 | `to-a-bucket` | see | mod the hash by the number of buckets to get an index from 0 to size - 1; 4 frames placing keys in 8 buckets | bucket-index | `bucketRow` | 1.5 |
| 5 | `hw-check-1` | check | a hash and a bucket count: which bucket | bucket-index | `modCheck` | 0.75 |
| 6 | `good-hash` | explain | what makes a hash good: deterministic, fast, spreads keys evenly; equal keys need equal hashes, different keys may share one (collisions are the next lesson) | good-hashes | `spread` | 1.25 |
| 7 | `hw-check-2` | check | which of four hash rules spreads names worst | good-hashes | `keyRow` | 0.75 |
| 8 | `keys-hold-still` | explain | a key's hash comes from its contents, so a key must not change while it is in the map; what each language does | hashable-keys | `movedKey` | 1.25 |
| 9 | `bucket-of` | example | `hashKey` and `bucketOf` in every tab; why lookups are O(1) on average | bucket-index | `trace` | 1.5 |
| 10 | `lists-as-keys` | probe | "Why can't a Python list be a dict key, when a tuple can?" | hashable-keys | `listVsTuple` | 1.5 |
| 11 | `hash-then-mod` | rule | same key, same hash, then mod by the table size | | `hashThenMod` | 0.5 |

About 12.75 minutes.

**Key facts it must get right:**
- A hash function maps a key to an integer. For a hash map it must be deterministic for as long as the map exists. Python randomizes `str` and `bytes` hashes per process (since 3.3, unless `PYTHONHASHSEED` is set), so the same string can hash differently in two runs; never store `hash()` values across runs.
- Equal keys must have equal hashes. Equal hashes don't mean equal keys, so a lookup still compares the key itself.
- Good means deterministic, fast, and evenly spread. Picking a bucket doesn't need a cryptographic hash such as SHA-256, which is much slower. Don't claim maps never use strong hashes: Python's string hash is SipHash, a keyed hash chosen to resist deliberate collisions (lesson 2 covers seeds).
- Bucket index = hash mod bucket count, from 0 to count - 1. Many real tables keep a power-of-two size and use a bit mask, which equals mod for non-negative hashes. `%` on a negative number is negative in JavaScript, Go, Java, and C (`-7 % 5` is `-2`), but not in Python with a positive divisor (`3`), which is why the JavaScript and Go hashes are unsigned.
- Average O(1) for lookup, insert, and delete when keys spread well; worst case O(n) when they pile up (lesson 2). Hashing a string costs time in proportion to its length, not to the number of entries.
- Python: `list`, `dict`, and `set` are unhashable (`TypeError: unhashable type: 'list'`); a tuple is hashable only when every item is; `frozenset` is hashable; a class that defines `__eq__` without `__hash__` becomes unhashable. Go: map keys must be comparable, so slices, maps, and functions can't be keys (a compile error), while arrays and structs of comparable fields can. JavaScript: `Map` matches keys with SameValueZero, so objects and arrays match by identity, not contents; plain-object keys become strings. The spec requires `Map` and `Set` to be sublinear on average, not to be hash tables, so say engines use hash tables, not that the spec does.
- Worked values for the polynomial hash (`h = (h * 31 + code(c)) mod 2^32`, starting at 0): `hashKey("a")` 97, `"ab"` 3105, `"ba"` 3135; `bucketOf("ab", 8)` 1, `bucketOf("ba", 8)` 7.

**Puzzle `build-hash`:** blocks start `h` at 0 (`a`), loop over the characters (`b`), update `h` with the multiply, add, and mod (`c`, indent 1), and return `h` (`d`). Distractors: adding a random number to `h` (why: the same key must always get the same hash), and adding the code without multiplying (why: plain sums ignore order, so `"ab"` and `"ba"` collide). Rules: `first a`, `indent c in b`, `last d`. The only valid order is `a, b, c, d`; `[a, d, b, c]` fails on `last d` with highlight `d`.

**Example (`bucket-of`):**

| | Python | JavaScript | Go |
| --- | --- | --- | --- |
| hash | `hash_key(key)`: an `int` from 0 to 2^32 - 1 | `hashKey(key)`: the same, with `Math.imul` and `>>> 0` each step | `func HashKey(key string) uint32` (wraps by type) |
| bucket | `bucket_of(key, size)` | `bucketOf(key, size)` | `func BucketOf(key string, size int) int` |

JavaScript exports with one `export { hashKey, bucketOf };` line after the region. The `pseudo` in `lesson.yaml` follows the same two functions.

| Test | Then |
| --- | --- |
| hash is the same every time | `"ab"` hashed twice gives equal values |
| hash of an empty key is zero | `""` gives 0 |
| hash matches the worked values | `"a"` 97, `"ab"` 3105, `"ba"` 3135 |
| long key stays in range | 200 `z` characters give a value in 0 to 2^32 - 1, equal to one number pinned in all three languages (computed by the Python version, confirmed in JavaScript and Go) |
| bucket lands inside the table | `"ab"` in 8 is 1, `"ba"` in 8 is 7, every key in 1 bucket is 0, and for sizes 1 to 16 and keys `""`, `"a"`, `"ab"`, `"ba"`, `"zebra"`, and the long key, the bucket is in 0 to size - 1 |

**Pool** (the writer authors the wording, four options for choice, and every `why`):

| ID | Concept | Diff | Format | Asks | Right answer |
| --- | --- | --- | --- | --- | --- |
| `hw-check-1` | bucket-index | 1 | choice | hash 3105, 8 buckets: which bucket (`again`: hash 3135) | 1 (`again`: 7) |
| `hw-check-2` | good-hashes | 2 | choice | which rule spreads names worst | the name's length |
| `hw-pool-1` | direct-lookup | 1 | choice | unsorted list of 1,000 names: checks to find one, worst case | 1,000 |
| `hw-pool-2` | direct-lookup | 1 | truefalse | a hash map finds a key by checking every entry from the start | false |
| `hw-pool-3` | direct-lookup | 2 | choice | what a hash map spends for fast lookups | extra memory (buckets, some empty) |
| `hw-pool-4` | direct-lookup | 2 | truefalse | lookup stays O(1) even when every key lands in one bucket | false |
| `hw-pool-5` | direct-lookup | 1 | choice | average lookup cost with a good hash | O(1) |
| `hw-pool-6` | direct-lookup | 3 | choice | cost of hashing a string key of length k | O(k), whatever the entry count |
| `hw-pool-7` | hash-functions | 1 | truefalse | within one run, the same key always gets the same hash | true |
| `hw-pool-8` | hash-functions | 2 | choice | `h = h * 31 + code`, b 98, a 97: hash of `"ba"` | 3135 |
| `hw-pool-9` | hash-functions | 3 | truefalse | Python's `hash()` gives a string such as `"fox"` the same value in every run | false |
| `hw-pool-10` | bucket-index | 1 | choice | hash 23, 4 buckets | 3 |
| `hw-pool-11` | bucket-index | 2 | choice | why take the mod | the index always lands in 0 to size - 1 |
| `hw-pool-12` | bucket-index | 3 | choice | JavaScript `-7 % 5` | -2 (so hashes are kept non-negative) |
| `hw-pool-13` | bucket-index | 2 | match | hash to bucket, 8 buckets: 9, 16, 23, 12 | 1, 0, 7, 4 |
| `hw-pool-14` | good-hashes | 1 | choice | the rule every hash function must keep | equal keys give equal hashes |
| `hw-pool-15` | good-hashes | 2 | truefalse | two different keys can have the same hash | true |
| `hw-pool-16` | good-hashes | 2 | choice | hash by first letter: `ant`, `ape`, `axe` | all in one bucket |
| `hw-pool-17` | good-hashes | 3 | choice | why maps don't pick buckets with SHA-256 | much slower than picking a bucket needs |
| `hw-pool-18` | hashable-keys | 1 | match | a list-like key in Python, Go, JavaScript | `TypeError`; won't compile; allowed but matched by identity |
| `hw-pool-19` | hashable-keys | 2 | choice | a key's contents change after insert | the lookup checks another bucket and misses |
| `hw-pool-20` | hashable-keys | 3 | truefalse | in Python, a tuple holding a list can't be a dict key | true |

22 questions, 5 at difficulty 3, 6 true or false (3 true), 2 matching, 14 multiple choice (the right option longest in at most 4).

### Lesson 2: Collisions and load factor

Owned by content-format Task 9 (step table, 17 questions, 11 figures including the voxel `bucketScene`). This plan only keeps lessons 1 and 3 consistent with it (Global constraints) and lists it in `unit.yaml` (Task 8). Lesson 3 may cite its worst case (O(n) when keys pile into one bucket) without re-teaching it.

### Lesson 3: Sets, counting, and grouping

Concepts: `picking-a-structure`, `sets`, `counting`, `grouping`, `iteration-order`, `composite-keys`.

| # | Step ID | Kind | Idea | Concept | Figure | Minutes |
| --- | --- | --- | --- | --- | --- | --- |
| 1 | `hook` | hook | an original analogy (sorting bins on a building site: "seen it?", "how many?", "which go together?") | picking-a-structure | `bins` | 1 |
| 2 | `sets` | explain | a set is a hash map with keys and no values; add, check, remove in O(1) on average; Python `set`, JavaScript `Set`, Go `map[T]struct{}` | sets | `setVsMap` | 1.25 |
| 3 | `first-repeat` | build | order the pieces of "return the first item seen twice" with a set | sets | none | 1.5 |
| 4 | `counting` | explain | a map from key to a count; what each language does with a missing key | counting | `tallyTable` | 1.25 |
| 5 | `scg-check-1` | check | a word list: the tally | counting | `wordList` | 0.75 |
| 6 | `grouping` | see | a map from key to a list; frames add one word at a time, grouped by length | grouping | `groupRows` | 1.5 |
| 7 | `scg-check-2` | check | a word list grouped by length: one group, in order | grouping | `wordList` | 0.75 |
| 8 | `iteration-order` | explain | what order keys come back in, per language, and to sort when order matters | iteration-order | `orderRuns` | 1.25 |
| 9 | `scg-check-3` | check | why a Go program prints map keys in a different order each run | iteration-order | `orderRuns` (neutral props) | 0.75 |
| 10 | `tally-and-group` | example | `tally` and `groupByLength` in every tab | counting | `trace` | 1.5 |
| 11 | `point-keys` | probe | "You need to count how often each (x, y) point appears. What do you use as the key?" | composite-keys | `pointKeys` | 1.5 |
| 12 | `seen-it-use-a-set` | rule | asked "seen it?" reach for a set; "how many?" or "which together?" a map (`spot: true`) | | `seenSet` | 0.5 |

About 13.5 minutes.

**Key facts it must get right:**
- A set stores each key once; add, membership, and remove are O(1) on average (worst case O(n), lesson 2). Membership in a list is O(n), so checking m items against a list of n is O(n * m), against a set O(n + m) including building it. Building a set costs O(n), so for one single check a scan is no slower.
- Go has no set type in its standard library (check against Go 1.27); `map[T]struct{}` (no value storage) and `map[T]bool` are the usual stand-ins, so a question can't treat `map[T]bool` as wrong.
- Counting: Python `counts[w] = counts.get(w, 0) + 1`, or `collections.Counter`; `counts[w] += 1` on a plain dict raises `KeyError` for a new key, while `defaultdict(int)` doesn't. JavaScript: `m.set(w, (m.get(w) ?? 0) + 1)`; without the default, `undefined + 1` stores `NaN`. Go: `counts[w]++` works because a missing key reads as 0.
- Grouping: Python `setdefault(k, []).append(v)` or `defaultdict(list)`; JavaScript get-or-create on a `Map`, or `Map.groupBy` and `Object.groupBy` (ES2024; check they exist in Node 26); Go `groups[k] = append(groups[k], v)` works because appending to a nil slice is fine.
- Order: a Python dict keeps insertion order (a language guarantee since 3.7); updating a key keeps its place, deleting and re-adding moves it to the end; a Python `set` has no order guarantee, and `dict.fromkeys(items)` dedupes in first-seen order. JavaScript `Map` and `Set` iterate in insertion order; plain objects list integer-like keys first in ascending order, then string keys in insertion order. Go leaves map order unspecified and the runtime varies it on purpose; sort the keys when order matters (`slices.Sorted(maps.Keys(m))`, Go 1.23 and later). Java `HashMap` has no order; `LinkedHashMap` keeps insertion order.
- Composite keys: a Python tuple `(x, y)`; a Go struct or array `[2]int{x, y}`; in JavaScript a string such as `` `${x},${y}` ``, since arrays match by identity. A joined key needs a separator: `1` and `23` against `12` and `3` both give `"123"` without one.
- A hash map keeps no sorted order, so "keys in sorted order" or "the smallest key above x" means sorting or a tree map.

**Puzzle `first-repeat`:** blocks make an empty set `seen` (`a`), loop over the items (`b`), return the item if it is in `seen` (`c`, indent 1), add the item to `seen` (`d`, indent 1), and return nothing (`e`). Distractors: checking whether the item is in `items` (why: every item is in its own list, so it returns the first one), and removing the item from `seen` (why: that forgets it was seen). Rules: `first a`, `indent c in b`, `indent d in b`, `before c d` (check before adding, or every item looks like a repeat), `last e`. The only valid order is `a, b, c, d, e`; `[a, b, d, c, e]` fails on `before c d` with highlight `d`.

**Example (`tally-and-group`):**

| | Python | JavaScript | Go |
| --- | --- | --- | --- |
| tally | `tally(words)`: `dict[str, int]` | `tally(words)`: `Map` of word to count | `func Tally(words []string) map[string]int` |
| group | `group_by_length(words)`: `dict[int, list[str]]` | `groupByLength(words)`: `Map` of length to array | `func GroupByLength(words []string) map[int][]string` |

| Test | Given | Then |
| --- | --- | --- |
| tally counts repeated words | `oak, elm, oak, ash, oak` | oak 3, elm 1, ash 1, and 3 keys |
| tally of an empty list is empty | no words | an empty map (Go: length 0) |
| tally keeps different cases apart | `Oak, oak` | `Oak` 1 and `oak` 1 |
| group puts each word under its length | `oak, pine, elm, fir, birch` | 3: oak, elm, fir (in input order); 4: pine; 5: birch |
| group of an empty list is empty | no words | an empty map |

No test depends on key order, since Go's varies.

**Pool:**

| ID | Concept | Diff | Format | Asks | Right answer |
| --- | --- | --- | --- | --- | --- |
| `scg-check-1` | counting | 1 | choice | tally `oak, elm, oak, ash, oak`: how many keys (`again`: another list) | 3 |
| `scg-check-2` | grouping | 2 | choice | `oak, pine, elm, fir, birch` by length: group 3 | oak, elm, fir |
| `scg-check-3` | iteration-order | 2 | choice | why Go prints map keys in a new order each run | Go leaves map order unspecified and varies it |
| `scg-pool-1` | picking-a-structure | 1 | match | seen it? / how many? / which share a trait? / what's third? | set; map of counts; map of lists; list |
| `scg-pool-2` | picking-a-structure | 2 | choice | keys needed in sorted order often | sort them (or use a tree map); a hash map keeps no order |
| `scg-pool-3` | picking-a-structure | 3 | truefalse | building a set first always makes a single membership check faster | false |
| `scg-pool-4` | sets | 1 | truefalse | a set holds each value at most once | true |
| `scg-pool-5` | sets | 1 | choice | what Go programs use as a set | a map with empty-struct (or bool) values |
| `scg-pool-6` | sets | 2 | choice | `list(dict.fromkeys(["b", "a", "b", "c"]))` | `["b", "a", "c"]` |
| `scg-pool-7` | iteration-order | 3 | choice | order of a printed Python `set` | no guaranteed order |
| `scg-pool-8` | counting | 1 | choice | tally `oak, elm, oak` | oak 2, elm 1 |
| `scg-pool-9` | counting | 2 | choice | Python `counts[w] += 1`, plain dict, new word | `KeyError` |
| `scg-pool-10` | counting | 2 | choice | JavaScript `m.set(w, m.get(w) + 1)`, new word | stores `NaN` |
| `scg-pool-11` | counting | 2 | truefalse | in Go, `counts[w]++` works for a word not yet in the map | true |
| `scg-pool-12` | grouping | 1 | choice | what a grouping map holds per key | a list of the items |
| `scg-pool-13` | grouping | 2 | choice | Go `groups[n] = append(groups[n], w)` for a new `n` | works (append to a nil slice) |
| `scg-pool-14` | grouping | 3 | match | the grouping idiom in Python, JavaScript, Go | `defaultdict(list)`; `Map.groupBy`; append to `m[k]` |
| `scg-pool-15` | iteration-order | 1 | truefalse | ranging over a Go map visits keys in the order they were added | false |
| `scg-pool-16` | iteration-order | 3 | truefalse | a Python dict gives its keys back in insertion order | true |
| `scg-pool-17` | composite-keys | 1 | choice | Python key for the point (2, 3) | the tuple `(2, 3)` |
| `scg-pool-18` | composite-keys | 2 | choice | JavaScript `m.set([2, 3], 1)` then `m.get([2, 3])` | `undefined` |
| `scg-pool-19` | composite-keys | 3 | choice | joined with no separator: (1, 23) and (12, 3) | the same key, `"123"` |

22 questions, 5 at difficulty 3, 5 true or false (3 true), 2 matching, 15 multiple choice (the right option longest in at most 5).

### Figures

Lesson 1: `drawers`, `hashSteps`, `bucketRow` (`{ size = 8, placed: [key, hash, bucket][], hot?: number }`, one frame per key), `modCheck` (`{ hash, buckets }`), `spread`, `keyRow`, `movedKey`, `trace`, `listVsTuple`, `hashThenMod`. Lesson 3: `bins`, `setVsMap`, `tallyTable`, `wordList` (`{ words }`), `groupRows` (`{ words, hot?: number }`), `orderRuns` (`{ show: 'all' | 'neutral' }`), `trace`, `pointKeys`, `seenSet`. Props without a default are required. Captions follow content-format's figure decision.

### Subagent briefs

Every agent is started with `model` and `effort` set: Sonnet 5.5 (`claude-sonnet-5-5`) at medium for writers, fact-checkers, figure builders, and reviewers; Haiku 5.5 (`claude-haiku-5-5`) at medium for test and `verify` runs.

- **Example writer gets:** the lesson's Example section above (API and test tables), code-examples' Global constraints and the reference files in `collisions-and-load-factor/examples/` as the pattern, and the digit rule for test names. **Returns:** the six files, `node scripts/examples/run.ts` output, the break-it result, and the pinned long-key value.
- **Lesson writer gets:** the lesson's section above (concepts, step table, key facts, puzzle, pool table, figure names), the Global constraints and Pedagogy rules, `src/content/schema/lesson.ts` and `common.ts`, content-format's Lesson spec and decisions (markdown subset, figure refs, giveaways), `06-lesson.html` for voice only, and CLAUDE.md's Product guardrails. It never reads Hello Interview, LeetCode, or course books while writing. **Returns:** the files, the test output, the word count, every claim it wants fact-checked (with the language and version), and any deviation from the tables.
- **Fact-checker gets:** the lesson folder, the lesson's Key facts list, Review focus 1 to 4 and 6, the pool rules, and the instruction to check every sentence, every option (one right answer; every wrong option wrong in every language the question allows), every `why` and hint, the puzzle, and every number against public sources for Python 3.15, Node 26, and Go 1.27. It may run small snippets in `/tmp` (`python3 -c`, `node -e`, `go run`) and `node scripts/examples/run.ts`. It edits the files directly, keeps IDs unchanged, and fills in `sources`. **Returns:** approved or not, the change list (ID or field, what changed, why, source URL), sources added, doubts it couldn't settle, and the runner's summary line.
- **Figure builder gets:** the Figures list, the step tables, the approved sheet (Task 7), the primitives' API from design-system Task 10, and the figure rules in Global constraints. **Returns:** files, test output, and the Playwright MCP check results (screenshots in `/tmp/swk-shots`).
- **Reviewer gets:** the task's section of this plan, the diff (`git diff main...HEAD -- <files>`), and the Review focus list. It checks spec and quality together and tries to break the work. **Returns:** approved, or a numbered list of changes.
- **Test runner (Haiku) gets:** the exact commands. **Returns:** what passed and failed, with the exact failure output, and fixes nothing.

### Review focus

1. **Giveaways by length or wording:** the right option the longest, the only hedged one ("on average", "usually"), the only one that echoes the question, absolute words only in wrong options, true or false answers that lean one way. Cross-check 14 catches length; the reviewer reads for the rest.
2. **Wrong options that are actually right:** `map[T]bool` as a wrong Go set, "O(1)" against "O(1) on average", a plain JavaScript object as a map, a list that works but is slow. Each wrong option must be wrong in every language the question allows.
3. **Puzzles with two orders:** a wrong program the rules accept, or a correct one they reject. The tests pin the unique order and one rejected order; the reviewer tries swapping each pair of blocks.
4. **Hash and complexity details:** Python's per-run string hashing, "O(1)" without "average", hashing cost growing with key length, mod against a mask, negative `%`, the JavaScript spec's wording about hash tables, Go's map order, the 3.7 dict guarantee, tuples holding lists, a true or false statement that fails on an edge case (a deleted and re-added key).
5. **Figures:** text under 12.5 units, text sized by a CSS class, a check figure that shows the answer, numbers in a figure that disagree with the text or the example code (the see-frame test), and keys that clash with lesson 2.
6. **Copied phrasing or problems:** search distinctive sentences on the web; neither example may restate a LeetCode problem's text or setup.
7. **Shape:** a step with two ideas, a step with words and no visual, a step-count or time line, or a test name with a digit.

### File structure

```
content/courses/data-structures/hash-maps/how-hashing-works/
  lesson.yaml, figures.tsx
  examples/python/solution.py, test_solution.py
  examples/javascript/solution.js, solution.test.js
  examples/go/solution.go, solution_test.go
content/courses/data-structures/hash-maps/sets-counting-and-grouping/
  (the same files)
content/courses/data-structures/hash-maps/unit.yaml      (modified in Task 8) lists all three lessons
content/released-ids.txt                                  (modified in Task 8 by content:lock)
src/content/build/isolated-lessons.ts    test helper: load lesson folders in a temp tree (deleted in Task 8)
src/content/lesson-text.ts               lessonTextIssues: meta lines, dashes, and the word budget
src/content/how-hashing-works.test.ts, sets-counting-and-grouping.test.ts   lesson tests (node environment)
src/content/hash-maps-figures.test.tsx   figure tests for lessons 1 and 3, and the optional HTML dump
docs/design/explorations/08-hash-maps-figures.html       the figure sheet
docs/content/hash-maps/hash-maps.md, docs/content/PROGRESS.md, PROGRESS.md   (modified) trackers
```

### Task 1: Lesson 1 example

**Files:** create the six files under `how-hashing-works/examples/`.

- [x] **Step 1:** write the three test files per lesson 1's test table. Run `node scripts/examples/run.ts`. Expected: exit 1, listing the three missing solution files.
- [x] **Step 2:** write the three solutions per the API table, each with one `region show` block holding both functions. Compute the long-key value with the Python version and pin it in all three test files.
- [x] **Step 3:** Haiku runs `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run examples:test`. Expected: `examples: 2 examples, all tests passed in python, javascript, and go.`, then the tools suite passes.
- [x] **Step 4: Break it.** In each language in turn, drop the mod from `bucketOf` and rerun. Expected: exit 1, `bucket lands inside the table` failing, and one summary line naming that language's folder. Revert byte for byte, and record the result under the tracker.
- [x] **Step 5:** reviewer. Then `git status --short`: only the six files, no `__pycache__`. Commit: `content(hash-maps): How hashing works example in Python, JavaScript, and Go`.

### Task 2: Lesson 1 lesson.yaml and its test

**Files:** create `src/content/build/isolated-lessons.ts`, `src/content/lesson-text.ts`, `src/content/how-hashing-works.test.ts`, and `how-hashing-works/lesson.yaml`.

**Interfaces:**

```ts
// isolated-lessons.ts (node only)
function loadIsolatedLessons(lessonDirs: readonly string[]): { bundle: ContentBundle | null; issues: ContentIssue[] };
// copies each folder (skipping __pycache__ and .pytest_cache) into a temp content/courses/data-structures/hash-maps/,
// writes path.yaml (interview-ready), course.yaml (data-structures), and unit.yaml (hash-maps, these lessons in order),
// adds `export default {};` as figures.tsx where a lesson has none, runs loadContent, and removes the temp tree on exit
// lesson-text.ts (pure, no node imports)
function lessonTextIssues(lesson: Lesson): string[];
// over every string in the lesson: step-count or time lines (/\b(step|lesson|part)\s+\d+\s+of\s+\d+\b/i,
// /\b\d+\s*min(ute)?s?\b/i) and em or en dashes; over titles, bodies, see notes, check questions, and the probe
// answer: a word count outside 600 to 1,300; [] when clean
```

- [ ] **Step 1: Write the failing test** (node environment), on `loadIsolatedLessons([<lesson 1 folder>])`:
  - No errors. Warnings only of the Test yourself kind.
  - Step IDs and kinds exactly as lesson 1's step table; concepts exactly the five IDs.
  - `questionPool` holds the 22 IDs in the pool table, each with its concept, difficulty, and format; at least 3 per concept; no issue mentions "gives it away" or "longest option"; at least 3 common questions.
  - Both checks have `again` and two hints. `lessonTextIssues` is `[]`. `sources` has at least 3 entries, with hosts including `docs.python.org`, `go.dev`, and `developer.mozilla.org` or `tc39.es`.
  - The puzzle: `validatePuzzle` is `[]`, `checkOrder` passes `answer`, fails `[a, d, b, c]` with highlight `d`, and fails with reason `distractor` when either distractor is added.
  - Each `to-a-bucket` frame's bucket equals `bucketOf(key, size)` from the JavaScript example, loaded with `await import(pathToFileURL(<solution.js>).href)` (dynamic, so typecheck doesn't need types for it).
  - `exampleCode.python` contains `def bucket_of`, and `pseudo` contains `mod`.
- [ ] **Step 2:** Haiku runs `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/content/how-hashing-works.test.ts`. Expected: FAIL (no `lesson.yaml`).
- [ ] **Step 3:** the lesson writer writes `lesson.yaml` per lesson 1's section, with first-draft `sources`.
- [ ] **Step 4:** Haiku reruns it, plus `npm run lint` and `npm run typecheck` (prefixed). Expected: PASS.
- [ ] **Step 5:** reviewer. Commit: `content(hash-maps): How hashing works lesson text, checks, puzzle, and pool`.

### Task 3: Lesson 3 example

**Files:** create the six files under `sets-counting-and-grouping/examples/`.

- [x] **Step 1:** write the three test files per lesson 3's test table. `node scripts/examples/run.ts`. Expected: exit 1, listing the missing solutions.
- [x] **Step 2:** write the solutions per the API table, with the plain idioms in the shown region.
- [x] **Step 3:** Haiku runs `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run examples:test`. Expected: `examples: 3 examples, all tests passed in python, javascript, and go.` (2 if Task 1 hasn't landed yet), then the tools suite passes.
- [x] **Step 4: Break it.** In each language, make `tally` start every count at 1 and never add; expected `tally counts repeated words` failing with that folder named. Revert, and record it.
- [x] **Step 5:** reviewer. Commit: `content(hash-maps): Sets, counting, and grouping example in Python, JavaScript, and Go`.

### Task 4: Lesson 3 lesson.yaml and its test

**Files:** create `src/content/sets-counting-and-grouping.test.ts` and `sets-counting-and-grouping/lesson.yaml`.

- [ ] **Step 1: Write the failing test,** the same shape as Task 2's, with lesson 3's tables: its 12 steps, six concepts, 22 questions, three checks, and puzzle (`[a, b, d, c, e]` fails with highlight `d`). In place of the see-frame check: each `groupRows` frame's groups equal `groupByLength(words)` from the JavaScript example, compared as sorted entries. `exampleCode.go` contains `func Tally`.
- [ ] **Step 2:** Haiku runs `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/content/sets-counting-and-grouping.test.ts`. Expected: FAIL.
- [ ] **Step 3:** the lesson writer writes `lesson.yaml`.
- [ ] **Step 4:** Haiku reruns both lesson tests together (`loadIsolatedLessons` with both folders also passes, so the two lessons share no question or rule ID), plus lint and typecheck. Expected: PASS.
- [ ] **Step 5:** reviewer. Commit: `content(hash-maps): Sets, counting, and grouping lesson text, checks, puzzle, and pool`.

### Task 5: Fact-check lessons 1 and 3

- [ ] **Step 1:** start two fact-checkers in parallel, one per lesson, with the brief above.
- [ ] **Step 2:** record each approval and change list under the tracker. A change that would alter an ID, a step's kind, or the pool table's right answer comes back to the orchestrator first; if it is right, update this plan's table in the same commit.
- [ ] **Step 3:** Haiku runs both lesson tests and `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run examples:test`. Expected: PASS and `3 examples, all tests passed`.
- [ ] **Step 4:** reviewer reads the fact-check diff (Review focus 1 to 4 and 6). Commit: `content(hash-maps): fact-check How hashing works and Sets, counting, and grouping`.

### Task 6: Figure sheet and the phase 1 PR

> **Ruling, approved by the lead as proxy (2026-12-16):** the separate `08-hash-maps-figures.html` sheet is dropped. Task 7 builds `figures.tsx` straight on the `@/ui` primitives, and the `SWK_FIGURE_DUMP` page (light and dark, 360 and 1280 wide) is the standalone page the lead approves. Task 6's sheet steps (1 to 3) are replaced by that. Task 7 now comes before the phase 1 PR, and the PR carries the figures. Content-format Task 10 comes after Task 7, because its real catalog needs `figures.tsx`.

**Files:** create `docs/design/explorations/08-hash-maps-figures.html`. Modify this doc's tracker, `docs/content/PROGRESS.md`, and the Content row of the root `PROGRESS.md`.

- [ ] **Step 1:** the figure builder draws every figure in the Figures list on one standalone page, grouped by lesson and step, each with its caption, using the final numbers and keys from the fact-checked YAML. It uses the approved tokens (`02-light-dark.html`, as amended by `10-contrast.html`), the 360-unit frame, and the design-system text sizes (12.5, 13.5, and 15 units, not the old mockups' 11), with a light and dark switch and a phone and desktop width.
- [ ] **Step 2:** check it with Playwright MCP on its `file:` URL at 360x740 and 1280x800, in light and dark: no clipped labels, every figure readable, nothing animated. Screenshots go to `/tmp/swk-shots`.
- [ ] **Step 3:** send the sheet to the lead for approval as proxy. Record "approved by the lead as proxy (2026-12-15)" and any requested changes under the tracker.
- [ ] **Step 4:** update `docs/content/PROGRESS.md` (Hash Maps row: phase 1 in review; the header's Next and Waiting on) and copy the header into the root Status table. Haiku runs `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run verify`. Expected: every step passes, `examples:test` reports 3 examples, and `content:check` is still skipped.
- [ ] **Step 5:** commit the sheet and the trackers (`docs(hash-maps): figure sheet; phase 1 done`), rebase on `origin/main`, rerun `verify`, push, open the PR with `gh pr create --base main --head feature/content --body-file <file>`, and message the lead: what changed, the decisions above that need its ruling, and Review focus 1 to 7.

### Task 7: figures.tsx for lessons 1 and 3

Design-system Task 10 (PR #16) is on `main` and merged into this branch, so only the approved sheet (Task 6) blocks this task.

**Files:** create both `figures.tsx` files and `src/content/hash-maps-figures.test.tsx`.

- [ ] **Step 1: Write the failing test** (node environment): each `figures.tsx` exports exactly its names from the Figures list; `checkFigureRefs` over both lessons' `figureRefs` (from `loadIsolatedLessons`) returns `[]`; each figure renders with a non-empty `aria-label` and one `<figcaption>`; neither source file contains `<text`, `fontSize`, or `className`. When `SWK_FIGURE_DUMP` is set to a path under `/tmp`, the test also writes every figure into one HTML page there with the design-system CSS, for the browser check.
- [ ] **Step 2:** Haiku runs `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/content/hash-maps-figures.test.tsx`. Expected: FAIL.
- [ ] **Step 3:** the figure builder ports the approved sheet onto the primitives.
- [ ] **Step 4:** rerun it, plus lint and typecheck. Expected: PASS. Then rerun with `SWK_FIGURE_DUMP=/tmp/swk-shots/hash-maps-figures.html` and check the page with Playwright MCP at 360x740 and 1280x800, in light and dark, against the approved sheet.
- [ ] **Step 5:** a fact-checker compares every number and label in both `figures.tsx` files with the YAML and the examples, and lists any change.
- [ ] **Step 6:** run `find-animation-opportunities` on both `figures.tsx` files. Expected: nothing to add, since figures are static and the player moves between frames; record the result.
- [ ] **Step 7:** reviewer (Review focus 5). Commit with the tracker: `content(hash-maps): figures for How hashing works and Sets, counting, and grouping`. Open the phase 2 PR as in Task 6 Step 5.

### Task 8: Wire the unit and lock the IDs

Blocked until content-format Task 9 is on this branch.

**Files:** modify `unit.yaml`, `content/released-ids.txt`, both lesson tests, and the figure test; delete `src/content/build/isolated-lessons.ts`.

- [ ] **Step 1:** `unit.yaml` lists `how-hashing-works`, `collisions-and-load-factor`, and `sets-counting-and-grouping`, in that order (if Task 9 already did this, check it and move on).
- [ ] **Step 2:** switch both lesson tests and the figure test to `loadContent('content', { strict: true })`, and delete the helper. Haiku runs `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npx vitest run src/content`. Expected: PASS, including Task 9's reference tests.
- [ ] **Step 3:** `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run content:lock`. Expected: `content:lock: added N IDs` (0 if Task 9 locked them). Then `node scripts/content/build.ts --strict`. Expected: `content: 1 path, 1 course, 1 unit, 3 lessons, 61 questions, 0 mocks`, no errors, and no warnings.
- [ ] **Step 4:** `git diff content/released-ids.txt`: only added lines. Commit: `content(hash-maps): list all three lessons in the unit and lock their IDs`.

### Task 9: content:check, verify, and the hand-off

Blocked until content-format Task 10 is on this branch.

- [ ] **Step 1:** Haiku runs `NPM_CONFIG_REGISTRY=https://registry.npmjs.org/ npm run content:check` and then `verify`. Expected: both pass, with no Test yourself warnings.
- [ ] **Step 2: Break it,** one at a time, reverting each: a lesson 1 figure label at 11 units (expected: `content:check` fails with the 12.5 message at the step's line); a puzzle rule in lesson 3 that names a distractor (expected: the build fails at the `puzzle` key); deleting `hw-pool-20` (expected: `content:check` reports the ID as shipped and gone). Record the results.
- [ ] **Step 3:** tick the tracker; set the Hash Maps row in `docs/content/PROGRESS.md` to "done, awaiting the user's read-through", tick "The Hash Maps unit complete" there, update the header, and copy it into the root Status table. `npm run progress:check` (prefixed). Expected: PASS.
- [ ] **Step 4:** tick Hash Maps in `docs/content/course-outline/course-outline.md`'s tracker. Commit, rebase, rerun `verify`, push, open the PR, and message the lead.

### Hand-offs

- **content-format Task 9:** `unit.yaml` lists all three lessons; Step 9 expects no Test yourself warnings; its `content:lock` also locks lessons 1 and 3, so their fact-check must be finished first (Task 5); and Task 7 runs before it.
- **content-format Task 11 (authoring guide):** point to these two lessons as models, and include the no-digits rule for example test names and the check-figure rule.
- **Lessons:** lessons 1 and 3 have flat `see` steps (frames carry props for an ordinary figure), up to three checks per lesson, and a `spot: true` rule in lesson 3. The "Lesson N of 3" kicker comes from the catalog.
- **Lead:** the rulings needed (pool size 22, the figure sheet, the Task 9 adjustment) and the unit's read-through, which waits for the user.

## Tracker

- [x] Plan approved by the lead as proxy (2026-12-15), with the three rulings: 22 questions per new lesson (61 total), the standalone `08-hash-maps-figures.html` mockup before `figures.tsx`, and the content-format Task 9 adjustment
- [x] Task 1: Lesson 1 example (break-it: dropping the mod from `bucketOf` fails `bucket lands inside the table` in Python, JavaScript, and Go, naming each folder. Review found the JavaScript `>>> 0` step unprotected, because the pinned long-key value is below 2^31; fixed by pinning `hash("zzzzzz") == 3609181632` and `bucketOf("zzzzzz", 5) == 2` in all three languages, and a `| 0` mutant now fails two tests. Note for the lesson text: the hash is ASCII-only here, since Python hashes code points, JavaScript UTF-16 code units, and Go UTF-8 bytes)
- [x] Task 2: Lesson 1 lesson.yaml and its test (22 questions, 44 tests pass)
- [x] Task 3: Lesson 3 example (break-it: a `tally` that starts every count at 1 and never adds fails `tally counts repeated words` in Python, JavaScript, and Go, naming each folder; the reviewer's other mutants were all caught)
- [x] Task 4: Lesson 3 lesson.yaml and its test (22 questions, 48 tests pass)
- [x] Task 5: Fact-check lessons 1 and 3 (2026-12-16). Both approved, no ID, kind, or right answer changed. The checkers could not open web pages (proxy refused), so claims were verified by running Python 3.15.2, Node 26.0.0, and Go 1.27.4, and the sources are from the checkers' knowledge of the public docs (the "since 3.3" hash randomization wording is the one item worth a read against docs.python.org).
  - Lesson 1: `good-hash` and `hw-pool-9` say randomization stays on unless `PYTHONHASHSEED` is a fixed number; `hw-pool-19` question now says the map hashes by contents (a JavaScript `Map` matches by identity); five sources added.
  - Lesson 3: `scg-check-2` again option d `why` corrected; `scg-check-3` again options evened out in length (a length giveaway); `scg-pool-2` options reworded so only the right one doesn't stand apart; `iteration-order` says non-negative whole numbers; the "any value as a key" common question mentions JavaScript identity; three sources added.
- [x] Task 6: Figure sheet and the phase 1 PR (replaced by the ruling above Task 6: no separate sheet. The `SWK_FIGURE_DUMP` pages for lessons 1 and 3 were checked at 360 and 1280 wide in light and dark with a separate headless Chromium, since the Playwright MCP browser was held by another session, and approved by the lead as proxy (2026-12-16))
- [x] Task 7: figures.tsx for lessons 1 and 3 (the figure builders compared every number with the YAML and the example code in their tests. The visual check found `key` is a reserved React prop, so lesson 1's three figures showed "undefined"; the prop is now `word`, and both figure tests fail on "undefined" or "NaN" text. `find-animation-opportunities` skipped: figures are static and the player moves between frames)
- [x] Task 8: Wire the unit and lock the IDs (done by content-format Task 10: `unit.yaml` lists all three lessons, `content:lock` wrote `released-ids.txt` with 92 IDs, and the strict build reports `1 path, 1 course, 1 unit, 3 lessons, 61 questions, 0 mocks` with no warnings. Deviation: the lesson tests keep `loadIsolatedLessons`, since `content:check` already builds the real tree strictly; the helper stays as test-only code)
- [x] Task 9: content:check, verify, and the hand-off (break-it, all reverted: a lesson 1 figure text at 11 units fails `content:check` with `how-hashing-works/lesson.yaml:40:13 Figure "drawers" draws text at 11 units. Figure text must be at least 12.5`; lesson 3's `last` rule naming distractor `f` fails the build with `lesson.yaml:67:5 Rule 5 names distractor "f"`; deleting `hw-pool-20` fails with `"question:hw-pool-20" shipped and is gone`)
- [x] Lesson 2 (Collisions and load factor) written here instead of by content-format Task 9, with `bucketScene` as a flat stand-in, and fact-checked (2026-12-16): approved, eight small edits, no ID, kind, or right answer changed. Edits: `lf-pool-3` options a and c, `lf-pool-4` option d `why`, `lf-pool-5` `why`, `lf-pool-8` options a and b (length tie), the `lf-pool-14` seed pair, `lf-pool-16` option b `why`, and the probe answer (no "small" tree, "can't easily pick"). Sources from the OpenJDK and CPython source on GitHub; the docs.oracle.com and docs.python.org pages were blocked, so the PYTHONHASHSEED wording is from knowledge. Open note: why-collisions and chaining have 2 pool questions each (17 questions over 6 concepts), and Java's O(log n) holds only for distinct hashes or Comparable keys, which the lesson doesn't say
- [x] Unit awaiting the user's read-through (lessons 1, 2, and 3)
