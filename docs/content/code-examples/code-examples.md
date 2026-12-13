# Code examples

Part of **Content**. The real-language versions of each worked example, and the tests that keep them correct.

## Spec

- Each lesson with an `example` step has exactly these six files (fixed by content-format): `examples/python/solution.py` and `test_solution.py`, `examples/javascript/solution.js` and `solution.test.js`, and `examples/go/solution.go` and `solution_test.go`. The pseudo version sits inline in `lesson.yaml`.
- The lesson shows the solution file. One optional `region show` / `endregion` block limits what is shown. Test files are never shown. The content build copies the shown code into the lesson data, so the tabs work offline and never read files at runtime.
- Standard library only, idiomatic style, and comments only where a learner would get stuck. **(my call)**
- All three languages solve the same problem with the same approach and the same names where the language allows, so switching tabs compares like with like.
- CI runs `pytest`, `node --test`, and `go test ./...` over every example. Version pins live in the repo (for example `.python-version`, `.nvmrc`, `go.mod`).
- The tab chosen last is remembered across lessons (see `foundation/app-shell` settings).

## Acceptance

- A broken example fails `npm run verify` locally and in CI.
- The content build fails if a lesson's example step is missing any language.
- Each example's tests cover the normal case and at least two edge cases (empty input, duplicates, and so on).

## Left to the builder

Test runner configuration, the folder for shared test helpers, and the syntax highlighter.

## Plan

1. Example folder layout and the runner script for the three languages.
2. CI job for examples.
3. Port the Hash Maps reference example in all three languages.
4. Code tabs in the lesson player read the files (with the Lessons team).

## Tracker

- [ ] Layout and runner script
- [ ] CI job
- [ ] Reference example ported
- [ ] Tabs read from files
