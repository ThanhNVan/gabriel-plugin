# Eval and training for a project

Each project has its own test questions and ranking weights, in its private folder `~/.gabriel/sets/<name>/`.

Key ideas:
- Test questions live in `eval-cases.json`, one object per case.
- Gabriel suggests cases. You rewrite them in your own words, then save them.
- Eval scores the map. Strict means the right doc and section are shown.
- Retraining keeps new weights only when the strict count is not lower.
- Leave-one-area-out is the honest score for new questions.
- Good questions use your own words and some symptoms.

## Case format

Cases live in `eval-cases.json`. The file holds a list. Each case is one object.

- `id`: a short id like `E-1`. The part before the last `-` is the area.
- `q`: the question, in your own words.
- `doc`: a regular expression for the doc file, like `cooking\.md$`.
- `sec`: the section heading, as a regular expression or as plain text (case-insensitive). A heading with `(` or `[` matches itself. Optional.
- `code`: a regular expression for a code name. Optional.
- `any`: pass when the doc or the code matches.
- `none`: the question is unrelated. The map must return nothing.
- `notProject` (with `none`): the question is not about this project. Only a block of this project counts as a leak.
- `set`: a group name, like `dev` or `held`. Training uses these groups.
- `tier`: `easy`, `middle` or `hard`. Optional.
- `project`: the project the question is about. No value means the default project.
- `fn` and `file`: an exact case. `fn` is a function name, like `parsePin`. `file` is a regular expression for its code file, with forward slashes.
- `cwd`: the folder the prompt comes from, for routing tests. A case can also set its own `"cwd"`.
- `half`: `tune` or `check`. See `--half` below.

Matching ignores case.

## Suggest, review, save

1. Run `node eval/suggest-cases.ts --project <name>`. It writes `eval-cases.suggested.json`, with one case per section.
2. Rewrite each question in your own words. Do not copy the heading. A heading is too easy to match.
3. Save the file as `eval-cases.json`. The script never writes that file.

## Score the map

Run `node eval/eval-map.ts --project <name>`. It runs every case and prints a summary. If the eval cannot read a map, it prints no score and exits 1.

- `--all` scores every project that has a cases file.
- `--route` lets the real router pick the project. An answer from another project counts as a miss. `--cwd <dir>` routes as if the prompt came from that folder.
- `--half tune|check` runs only the cases with that `half` value. A case with no `half` runs in both. Tune on one half, and judge on the other.
- `--min 0.7` exits with 1 when the strict pass rate is under 70%, or when an unrelated question shows a map.
- `--why` gives a reason for each miss: `section-rank` (the right section was a candidate but not shown), `not-in-pool`, `wrong-doc`, `code-only-miss`, `code-rank` or `code-not-in-pool`.
- `--fails` also lists each failed `fn` case with its reason.
- `--json <file>` writes one row per case, with the shown docs and code.
- `--report` writes `notes/EVAL-MK.md` in the project's private folder.
- `--chain <seeds>,<max>,<stem>` tries other values for the "two links away" step. See [ADDING-DOCS](ADDING-DOCS.md), section 10.
- `--rank <file>` scores another ranking file, such as a candidate.
- `--session-gate` keeps the session gate on. Use it with `--route` and `--cwd <folder>`.
- `--chain 4,3,3` tries the "two links away" step with these values. Without it, the project's `chain` setting is used.
- `--rerank` runs the local reranker before scoring, as the prompt hook does.
- `--no-repo` skips the exact lines from the repo folder. Use it for a "before" run.
- `--json <file>` writes one row per case: the shown docs, the top candidates, the shown code and the reason.
- `--fails` also prints `exact-miss <id>` for each failed `fn` case, with the reason.

Other `--code-*` flags try other values for the class names added by meaning. The header of `eval/eval-map.ts` lists them. The environment variable `GABRIEL_GENERIC_SPEC=0` turns off the generic-words rule, to compare runs.

Terms in the summary:

- **Strict**: the right doc and the right section are in the map.
- **Right doc or code**: the doc is right, but the section may not be.
- **Noise**: the mean number of extra docs in a shown map, counted for passing questions. Printed as `noise: <mean> extra docs per shown map`.
- **Exact**: for cases with `fn`, the code line points to where the function is defined in the repo folder now. Printed as `exact: <k>/<n>`.

The `block chars` line shows the size of the map text the hook would show.

## Replay: learn, then score later questions

`node eval/replay.ts --project <name> --cases <file>` runs the cases in order.

- Each case is searched and judged first. Only then does a missed case teach the learners. A case never sees its own lesson.
- The learners refresh every 25 lessons by default. `--refresh <n>` changes that.
- It works in a copy of the data folder. If a real file changes, it prints `REAL DATA CHANGED` and exits with 2.
- It prints `replay strict`, `right doc or code`, `rendered` (the cases where the block from `gabriel_search` has the right doc or code) and `curve`: the strict count per block of 50 cases.

## Train the doc ranking

Run `node src/learn/train-rank.ts --project <name>` for the honest check. It prints the leave-one-area-out score.

- `--write` writes the project's rank file.
- `--out <file>` writes another file instead.
- `--train dev,held` trains on these groups only. The default is `dev,held,fresh`.
- Groups to leave out come from `excludeSets` in `train.json` in the private folder. `--exclude-sets a,b` overrides it.
- `--out` and `--write` are separate: `--out` writes a file of your choice, and `--write` writes the project's rank file.

Training uses no random numbers. The same questions and model give the same weights. It needs the local meaning model.

## Retrain: keep the better weights

Run `node src/learn/retrain.ts <name>`. It does these steps:

1. Rebuilds the map.
2. Scores the current weights.
3. Trains new weights into a temp file.
4. Scores the new weights.
5. Keeps the new weights only when the strict count is not lower.

The old file is saved as `rank.prev.json` next to it. To go back, copy `rank.prev.json` over `rank.json`. With `--force`, the new weights are kept even when the strict count falls. With no `eval-cases.json`, it writes suggestions and stops.

## Why leave-one-area-out is the honest score

Training and testing on the same questions gives a score that is too high. Leave-one-area-out trains on all areas but one, then tests on the area left out. Every question is tested once and never trained on. Trust that score for new questions.

## How to write good questions

- Use your own words. Do not copy a heading.
- Ask the way a user would, with a problem or a goal.
- Write some hard ones that describe a symptom, not the name of the thing.
- Add some unrelated questions with `none`. They catch wrong matches.
- Keep a new batch for the final check. Do not tune on it.

Do not name the class or method in the question. Describe a real situation and ask a question that ends with a question mark. A row for a code question has this shape:

```json
{"id": "Q-001", "q": "Why does the export job skip rows after a restart?", "code": "^ExportJob$", "area": "debug"}
```

## Question index (optional)

The question index adds plain questions for each doc section. It helps a question find a section that uses other words.

1. Write `~/.gabriel/sets/<name>/doc-questions.json`. Keys are doc keys from the map. They start with `d|`. Each key lists its questions.
2. Run `node src/brain.ts build-dq --project <name>`.

A project with the index adds its 15 closest sections to the candidates. Without these files, the map works without the index.
