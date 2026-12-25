# Adding doc sets

A doc set is one folder of doc files. Gabriel builds a map from it, so a question finds the parts of your docs that fit it.

Key ideas:
- One folder is one doc set.
- Many file types work. Some types are opt-in.
- Scanned PDFs have no text, so gabriel skips them.
- Your data folder is `~/.gabriel/`.
- Two ways to add files: copy them in, or point gabriel at a folder.
- Setup and add-docs build the map. Changed docs rebuild in the background.
- A code repo adds a code graph, which links docs to code.
- A small set may show no map.
- You can improve the map with test questions and retraining.
- `projects.json` holds the settings of each set.

## File types

Gabriel reads Markdown, plain text, reStructuredText, AsciiDoc, Org, HTML, Word (`.docx`), PowerPoint (`.pptx`), OpenDocument (`.odt`, `.odp`), Excel (`.xlsx`), CSV, TSV and PDF.

- PDFs need the optional `pdfjs-dist` package. Run `npm ci --omit=dev` in the plugin folder to install it.
- A scanned PDF has pictures only. Run OCR on it first.
- JSON (`.json`), JSON Lines (`.jsonl`, `.ndjson`) and YAML (`.yaml`, `.yml`) are opt-in. A set reads them only when it lists them.
- To limit a set to some types, set `"extensions": ["md","pdf"]` in `projects.json`. For opt-in types, list the name without the dot, like `"json"`, `"jsonl"`, `"ndjson"`, `"yaml"` or `"yml"`.

## Data folder

Your data folder is `~/.gabriel/`. On Windows that is `%USERPROFILE%\.gabriel\`. Older installs use `~/.claude/gabriel-data/` while that folder exists. The examples below use `~/.gabriel/`.

The plugin folder holds gabriel's code. From a marketplace install, it is `~/.claude/plugins/cache/<marketplace>/gabriel/<version>/`. Edits in a local folder reach Claude Code only after a plugin update and a restart.

## 1. Add the files

Option A: copy the files into a folder under the data folder.

```
~/.gabriel/docs/<name>/
```

Use one folder per topic. A folder with files is added on its own (section 9). Run `/gabriel:update` to add it now.

Option B: point gabriel at a folder you already have.

```
/gabriel:add-docs <name> <folder>
```

The last line is `added <name>: <n> docs`. Add `--copy` to copy the files into the data folder. Without it, gabriel reads the folder where it is.

## 2. Build the map

`add-docs` builds the map for its set. Run setup to build the maps of all sets, after you add a folder by hand or edit `projects.json`:

```
/gabriel:setup
```

Setup prints one line for each set: `<name>: map built in <s> s: ...`. A change to the docs is checked in the background at most once a minute. A rebuild starts at most once every 10 minutes.

## 3. Ask a question

Ask Claude a question that your docs answer. Gabriel adds a block to the prompt. The block starts with the set name and the word `map`.

## 4. Check a doc set

Run this in the plugin folder:

```
node src/brain.ts mk "how do I fix a flat tire on my bike"
```

The last line is `[<ms> ms, <n> seeds, best <x>]`. The lines above name the file and the section that fit. If no part fits, the output is `(no map for this text)`.

## 5. Code repos: add the code graph

A code graph links docs to code. Make it in Claude, in the repo:

```
/graphify <repo>
```

This writes `graphify-out/graph.json` in the repo. Move the `graphify-out/` folder to `<home>/graphify-out/`. Setup does this for you, so the code repo stays clean. `<home>` is a folder outside the code repo. See [DOC-LAYOUT](../dev/DOC-LAYOUT.md).

Write the docs first if the repo has none. Docs help gabriel most when they name real files and classes in backticks. Check each doc against the code. A wrong doc misleads gabriel.

Then add the set. Put the docs in `<home>/docs/`:

```
/gabriel:add-docs <name> <home>/docs --code <home> --repo <repo>
```

- `--code` needs `graphify-out/graph.json` in the folder you give. If the file is missing, the command stops and writes nothing.
- The line `code graph found: linking docs to code` confirms the graph.
- `--repo` sets the code folder for exact code lines. The line `repo set for <name>: <folder> (<k>/<n> graph files found)` confirms it. The folder must be a git repo that has the graph's commit. The reasons for a refusal are in [TROUBLESHOOTING](TROUBLESHOOTING.md). `--repo` also works when you add a set: `/gabriel:add-docs <name> <folder> --repo <folder>`.
- `--code` also sets `cwdHints`: the name of the code repo. A prompt run from a folder with that name leans toward this set.

The build summary ends with `, <k> doc sections linked to code`. If the build warns that the docs name almost none of the code (`warning: the docs name almost none of this graph's code`), check the repo. Fix it with `--relink`:

```
/gabriel:add-docs <name> --code <repo> --relink
```

`--relink` changes only the code graph of an existing set, then rebuilds its map. Business docs with no code names can show the same warning. That is expected.

## 6. A small set may show no map

The gate that decides when to show a map needs enough text. A few short files may show no map. Add more docs, run setup again, and check with section 4.

## 7. Make the map better

Suggest test questions from your docs:

```
node eval/suggest-cases.ts --project <name>
```

The script writes `eval-cases.suggested.json`. Then:

1. Rewrite each question in your own words. Do not copy a heading.
2. Save the file as `~/.gabriel/sets/<name>/eval-cases.json`.
3. Retrain the ranking: `/gabriel:retrain <name>`.

Claude reports the scores before and after. See [EVAL](EVAL.md) for the case format.

## 8. Remove a doc set

1. Open `~/.gabriel/projects.json`. Delete the entry with that `name`. Save the file.
2. If you copied the set, delete `~/.gabriel/docs/<name>/`. A linked set uses your own folder, so keep that folder.
3. Run `/gabriel:setup`.

Setup does not clear the old map rows of a removed set. To purge them, delete `mk.db` in the data folder, then run setup. This also clears the learned links.

## 9. Add more docs later

You can change doc sets at any time:

- A new folder with files under `~/.gabriel/docs/` (at any depth) is added on a later prompt, in the background. An empty folder is ignored.
- `~/.gabriel/docs/stack/` is made by setup for docs about your languages and frameworks. Put files there, and it works as the `stack` set.
- Changed files in a set are rebuilt in the background.

To see the result now, run:

```
/gabriel:update
```

The output has `added doc set <name>` for each new folder, `<name>: map built` for each changed set, and `summary: ...`. A second run right after prints `0 added, 0 rebuilt`. `/gabriel:update --dry-run` shows what it would do first. Update never changes `eval-cases.json`. It writes new suggestions to `eval-cases.suggested.json`. Review them the same way as in section 7.

## 10. projects.json fields

- `"aliases": ["name"]`: a prompt that names the set routes to it. `gabriel use <alias>` also pins it. See [README](../../README.md). `add-docs` and `--update` set it. `--update` adds `[name]` to an older set that has none, and prints `set alias for <name>`.
- `"cwdHints": ["repo-name"]`: a prompt run from a folder with this name adds a small score to the set.
- `"repo"` and `"repoBase"`: the code folder for exact lines. `repoBase` is `""`, or `"src"` when the graph paths start under `src/`.
- `"sessionGate": true`: a weak match that names no set, from outside the set's folder, shows nothing until the session has had a map of this set. Default: `false`.
- `"chain": { "seeds": 4, "max": 3, "stem": 3 }`: tunes the "two links away" step. Values merge with these defaults.
  - `seeds` and `max` take 0 to 10, and `stem` takes 1 to 6. A value out of range is limited to it.
  - `seeds` or `max` of 0 turns the step off.
  - How the step works: [How matching works](../dev/technical/05-matching.md#spreading-search). To test values, see [EVAL](EVAL.md).
- `"codeVec": true`: class names close in meaning to the question also start the search. Default: `false`. See [R41](../dev/business/02-business-rules.md#r41-code-meaning-seeds-opt-in).
- Top level `"mode": "manual"`: the map runs only on `/gabriel <question>`. Default: `"auto"`. See [R40](../dev/business/02-business-rules.md#r40-manual-mode).
