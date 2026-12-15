# Authoring content

Lessons are YAML plus a small `figures.tsx`. Every mistake fails `npm run content:check` with the file, line, and a plain message. Start from `content/templates/lesson.yaml` (the build never reads it). The Hash Maps unit is the worked example.

## Folder layout

```
content/
  path.yaml  retired.yaml  released-ids.txt
  courses/<course>/course.yaml
  courses/<course>/<unit>/unit.yaml
  courses/<course>/<unit>/<lesson>/
    lesson.yaml
    figures.tsx
    examples/python|javascript|go/...
```

Folder and file names equal the IDs. `unit.yaml` lists its lessons in order.

## IDs

- Kebab-case, at most 64 characters. `all` is reserved.
- Course, unit, lesson, question, and rule IDs are unique across all content. A `check` step's ID is a question ID. Other step IDs only need to be unique in their lesson.
- Once an ID has shipped, never change it and never reuse it. Learners' progress is stored against IDs.
- To remove shipped content, add its ID to `retired.yaml`. A shipped ID that disappears without that line fails the build, and a retired ID that comes back fails too.
- `npm run content:lock` appends new IDs to `released-ids.txt`. Run it when a unit ships, and commit the result. Never delete a line.

## Step kinds

Every field below is required unless marked optional. All steps carry `id` and `kind`.

| Kind | Fields |
| --- | --- |
| `hook` | `title`, `body`, `figure`, `figures` (optional) |
| `explain` | the same as `hook` |
| `see` | `title`, `body`, `figure`, `frames` (a list of `note` and `props`, at least one) |
| `check` | `question`, `body`, `figure`, a format (see Questions), `again`, `hints` (two), `concept`, `difficulty` |
| `build` | `body`, `figure` (optional), `puzzle` |
| `example` | `title`, `body`, `figure`, `figures` (optional), `pseudo` |
| `probe` | `question`, `body`, `figure`, `answer`, `answerFigure` (optional), `points` |
| `rule` | `text`, `body`, `figure`, `figures` (all optional), `spot` (default false) |
| `workshop` | `title`, `body`, `figure` (optional), `tool` (`mock` needs `ref`, the mock ID; `stories` needs `ref`, a story theme; `research` takes none) |

A lesson also has `id`, `title`, `summary` (optional), `sources` (at least one https link), `concepts`, `steps`, `pool`, `questions` (common questions, at least 3), and `review` (optional).

Every step but `build` and `rule` pairs its words with a figure. One idea per step. Plain words first, then the term. No time or step-count lines.

## Markdown

Bodies take a small subset: paragraphs, `##` and `###` headings, `**bold**`, `*italic*`, `` `code` ``, `-` and `1.` lists, `[text](https://...)` links, `:::card` and `:::analogy` containers (one level, closed by `:::`), and a `[[figure]]` or `[[figure:key]]` line to place a figure. Tables, quotes, raw HTML, images, `_emphasis_`, and indented code are errors. Put identifiers and symbols in code spans (`__hash__`, `O(n*m)`). Use straight quotes and spaces only (curly quotes and tabs are errors), and no em or en dashes.

## Figures

- Each figure ref has a `name`, a `caption` written as `"Fig. N · what it shows"` (numbered in lesson order), `props`, and an optional `alt` for a screen reader.
- Figures live in the lesson's `figures.tsx` and are registered with `defineFigures({ name: { props: zodSchema, Component } })`. `content:check` fails when a name isn't registered or the props don't fit the schema.
- Build them only from the `@/ui` primitives (`Figure`, `Label`, `Box`, `Arrow`, `Line`, `Buckets`, `Gauge`, `Tree`) in a 360-unit frame. Flat, with no animation: the player moves between `see` frames.
- Every piece of text goes through `Label` at size `sm` or larger (12.5 units or more). No raw `<text>`, and no font sizes from CSS classes.
- Never name a figure prop `key`.
- A `check` figure sets up the question and never shows the answer.
- A figure's numbers must match the text and the example code.

## Questions

Three formats: `choice` (the default: 3 to 6 options, one `answer`, a `why` on every option), `truefalse` (`answer` and `why`), and `match` (3 to 6 `pairs` and one `why`). Never "All of the above" or "None of the above".

### Pool rules

- At least 15 questions per lesson (checks plus `pool`), at least 3 at difficulty 3, and every concept covered (the build needs one question per concept, the house rule is at least 3).
- Each pool entry has `id`, `concept`, and `difficulty` (1 to 3). Use all three formats.
- No giveaways: the right answer must not be the longest, the only hedged one, the only one that echoes the question, or the only one with absolute words. True and false answers shouldn't lean one way. The build warns on the cases it can see, and the fact-checker reads for the rest.
- Every wrong option must be wrong, and believable. If it is right in any language the question allows, rewrite it.
- Each `check` has two hints (the third help level shows the answer) and an `again` with new numbers or keys that tests the same idea.

## Puzzles

A `build` step has `blocks` (each with an `id` of lowercase letters and digits, `text`, `indent`), `rules`, an `answer` (the block IDs in order), and two `hints`.

- A block with a `distractor` explanation is a wrong piece. It must not appear in `answer` or in any rule.
- Rules name only blocks in the answer. Types: `first`, `last`, `before` (`a` then `b`), `adjacent` (`b` right after `a`), and `indent` (`block` sits inside `parent`). Each rule has a `why`.
- `checkOrder` decides: a placed distractor fails first, then a missing block, then the first broken rule, whose `why` is shown with the offending block highlighted.
- The build fails if `answer` breaks its own rules, a rule names a distractor, or the reversed answer passes. Write rules tight enough that the right program is the only order that passes.

## Example files

An `example` step needs six files next to `lesson.yaml`: `examples/python/solution.py` and `test_solution.py`, `examples/javascript/solution.js` and `solution.test.js`, and `examples/go/solution.go` and `solution_test.go`. Each solution has one `region show` block at column 0, which is the code the learner sees. Use the standard library only, the same approach and names in all three languages, and no digits in test names. The full rules and the runner are in `docs/content/code-examples/code-examples.md`.

## Commands

| Command | What it does |
| --- | --- |
| `npm run content:build` | Loads `content/`, prints every issue, and writes `src/content/generated/` (gitignored). Runs before `dev`, `build`, `lint`, `typecheck`, and `test`. |
| `npm run content:check` | The strict build (new IDs must be in the ledger) plus the figure checks. Part of `verify`. |
| `npm run content:lock` | Adds the current IDs to `released-ids.txt`. |
| `npm run examples:test` | Runs every lesson's example tests in all three languages. |

## Process

1. A content agent drafts the unit from the outline, following this guide.
2. A separate fact-check agent checks every claim and every pool question against public sources, fills in `sources`, runs the examples, and lists what it changed. This step is never skipped.
3. The unit is one PR. The user reads it in the preview and approves it.

See `docs/content/course-outline/course-outline.md` for the full process and the syllabus. Text is always original: share frameworks and well-known ideas, never text, problems, or diagrams from other sites or books.

## License

Content text under `content/` is CC BY 4.0. Code examples under `content/**/examples/` are MIT, like the rest of the code.
