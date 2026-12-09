# Modules

Each row is one file. "Called by" lists the source, eval and tool files that load or run it. Tests in `test/` load most files and are not listed. Groups follow the communities in `graphify-out/GRAPH_REPORT.md`.

All files are TypeScript. Node 24 runs them directly. `tsc --noEmit` checks the types. `src/core/thesaurus.json` is a word list read by `rules.ts`.

## Entry and hooks

| File | Job | Main exports | Called by |
|------|-----|--------------|-----------|
| `src/brain.ts` | The entry: the prompt hook, the post-tool hook, the `context` text, and the build and status modes. Handles pin commands (`pinNote`). Gathers rules, map and history, then dedupes and writes output. `refreshMapInBackground()` starts one stale map build at a time (lock `mk.lock`). It also starts the hourly `drift` mode. Modes `drift` and `docs-checked <name>` write `drift.json` and `docs-checked.json` ([R37](../business/02-business-rules.md#r37-drift-warning)). | `build`, `query`, `search`, `searchFull`, `embedNodes`, `capText`, `driftNote`, `missNote`, `readText`, `MODES` | `hooks/hooks.json`; hook commands in `hosts/codex.ts` and `hosts/gemini.ts`; `setup.ts` (runs `build-mk`); `mcp/server.ts`; `eval/eval-rules.ts`; `eval/wide-test.ts` |
| `src/cli/gate.ts` | The `PreToolUse` gate. The prompt hook writes `seen/<session>.ask` with the doc set the prompt routes to. The first file search of that prompt is denied once when a doc set matched. It gets one warning when none did. A gabriel tool call opens it. Errors pass (fail open). | `markAsk`, `gate` | `brain.ts` |
| `src/cli/pin.ts` | Reads `gabriel use ...` and keeps the session's pin list in `seen/<session>.pin` ([R35](../business/02-business-rules.md#r35-session-pin)). | `parsePin`, `getPins`, `setPins`, `touchPin`, `MAX_PINS`, `getMode`, `setMode` | `brain.ts` |
| `src/cli/tips.ts` | Picks one tip per session for the hook note. Off with `"tips": false` in `projects.json`. | `TIPS`, `tipFor` | `brain.ts` |
| `src/cli/statusview.ts` | Builds the status block of one doc set for `mk-status all`. No file reads. | `statusBlock` | `brain.ts` |
| `src/core/debuglog.ts` | Writes one line per caught error to `debug.log` in the data folder, only with `GABRIEL_DEBUG=1`. Never throws. | `debug` | `brain.ts`, `learn/mk-learn.ts`, `map/rank.ts`, `map/search.ts` |
| `src/core/entry.ts` | Paths of every script that gabriel spawns or prints. | `ROOT`, `PATHS`, `RUN_ON_LOAD`, `nodeCommand` | `brain.ts`, `setup.ts`, `hosts/codex.ts`, `hosts/gemini.ts`, `tune/tune.ts`, `learn/retrain.ts`, `eval/measure-hook.ts`, `eval/wide-test.ts` |
| `src/learn/history.ts` | Saves each prompt (secrets hidden) to a monthly JSONL file. Finds earlier similar prompts by meaning. | `redact`, `isAutomated`, `append`, `load`, `embedHistory`, `searchHistory`, `forget`, `machineId` | `brain.ts`, `learn/graphdb.ts`, `learn/mk-learn.ts`, `eval/wide-test.ts` |
| `src/learn/graphdb.ts` | Keeps a keyword graph of saved prompts in `history/graph.db`. Derived: rebuilt when needed. | `sync`, `related`, `top`, `lexical`, `dbFile` | `brain.ts` |

## Hosts

| File | Job | Called by |
|------|-----|-----------|
| `src/hosts/index.ts` | Lists the adapters and returns one by name. Throws on an unknown name. | `brain.ts`, `core/paths.ts`, `setup.ts` |
| `src/hosts/common.ts` | Shared readers: the prompt hook input, the tool input, and the touched path. | every adapter |
| `src/hosts/claude.ts` | Claude Code. Installed as a plugin, so `setup` is null and no hook file is written. | `hosts/index.ts` |
| `src/hosts/codex.ts` | Codex CLI: hook entries in `~/.codex/hooks.json`. Output capped at 9000 characters. | `hosts/index.ts` |
| `src/hosts/gemini.ts` | Gemini CLI: hook entries in its `settings.json`. Timeouts in milliseconds. | `hosts/index.ts` |
| `src/hosts/copilot.ts` | GitHub Copilot: no hook, because Copilot drops hook output. It calls `brain.ts context` from its instructions file. | `hosts/index.ts` |
| `src/hosts/generic.ts` | Any other tool: plain text from `brain.ts context`. No context file, so every rule can be injected. | `hosts/index.ts` |
| `src/types/host.ts` | Types of the host adapter and hook input. | `brain.ts`, `core/paths.ts`, `hosts/*` |

## Rules graph, folders and types

| File | Job | Called by |
|------|-----|-----------|
| `src/core/rules.ts` | Reads rule files and memory notes, makes the rules graph, and scores a prompt by words and synonyms. | `brain.ts`, `cli/pin.ts`, `core/embed.ts`, `learn/` (`graphdb`, `history`, `memory`, `train-rank`), `map/` (`build`, `dq`, `search`, `shared`), `tune/` (`real-pairs`, `tune`), `eval/` |
| `src/core/paths.ts` | Gives the rules folder (by host), the data folder, and the per-project folders. Checks project names and refuses plugin-folder paths. | almost every module |
| `src/core/projects.ts` | Reads `projects.json`. Gives each project its root, aliases, routing prior, chain settings and other options. Holds the default embedding model name. | `brain.ts`, `core/embed.ts`, `core/rules.ts`, `setup.ts`, most `map/`, `learn/` and `tune/` modules |
| `src/core/manifest.ts` | Docs home manifest (`.gabriel-manifest.json`): each created file with its owner and SHA-256. `undo()` never deletes a shared file. | `tools/make-project-skills.ts`, `tools/project-coverage.ts` |
| `src/types/domain.ts`, `db.ts`, `json.ts` | Shared types (`domain.ts`), typed readers for SQLite rows (`db.ts`), and JSON helpers (`json.ts`). A data file enters as `unknown`. | `map/`, `learn/`, `tune/`, `setup.ts`, `brain.ts`, `tools/` |

## Meaning and the project map

| File | Job | Called by |
|------|-----|-----------|
| `src/core/embed.ts` | Loads the local embedding model. Never downloads from the hook. Reads and writes `vectors.json`. | `brain.ts`, `setup.ts`, `learn/memory.ts`, `learn/rerank.ts`, `learn/train-rank.ts`, `map/build.ts`, `map/dq.ts`, `tune/` pair scripts, `eval/eval-map.ts`, `eval/replay.ts` |
| `src/map/mk.ts` | The public facade of the project map. It re-exports the map functions below. `eval/` and the entry points use it. Other modules require the narrow module. | `brain.ts`, `setup.ts`, `eval/` scripts |
| `src/map/build.ts` | Builds `mk.db` for one project from its docs and code graph. Checks the graph first ([R33](../business/02-business-rules.md#r33-a-code-graph-must-exist-and-match-the-docs)). Reports the map state. | `mk.ts` |
| `src/map/search.ts` | The spreading search: `search()` runs the steps in order, including the two-links-away step. `searchAll()` routes a prompt to a project. | `mk.ts`, `learn/train-rank.ts`, `tune/real-pairs.ts`, `eval/` scripts |
| `src/map/search-code.ts` | The code steps of the search: code seeds by meaning, named code, handler pairs, neighbours, exact lines and the reranker pool. | `search.ts`, `mk.ts`, `brain.ts` |
| `src/map/section-cue.ts` | Picks the section kind the question asks for (who, trigger, never, refused). `cueSwap()` puts that section first. | `search.ts` |
| `src/map/code-kind.ts` | The class type a question asks for, and the type of a class name. `typeMatch()` feeds the code ranker. | `build.ts`, `search-code.ts` |
| `src/map/mine-synonyms.ts` | Mines synonym groups from headings, tables and class comments. Search does not use them ([findings](findings.md)). | `build.ts`, `shared.ts` |
| `src/map/rank.ts` | Loads the learned rank files and scores and picks the doc rows. | `learn/mk-learn.ts`, `learn/rerank.ts`, `learn/retrain.ts`, `learn/train-rank.ts`, `mk.ts`, `search.ts`, `search-code.ts` |
| `src/map/code-text.ts` | Makes the text of a code node: label words, doc comments, descriptions. | `learn/rerank.ts`, `build.ts`, `mk.ts`, `tune/` pair scripts, `tune/code-desc.ts` |
| `src/map/format.ts` | Formats a search result as the map text block. | `mk.ts` |
| `src/map/read.ts` | Reads an id as a whole doc section or code block. | `mk.ts` (`gabriel_read` reaches it through `brain.ts` `readText`) |
| `src/map/shared.ts` | Shared constants (scores, limits, relation weights), project helpers and word helpers of the map. | most `map/`, `learn/` and `tune/` modules |
| `src/map/repo.ts` | Checks a doc set's code folder against its graph (`checkRepo()`, at `add-docs --repo`). At prompt time, finds where each code name is defined (`exactLines()`). `graphDrift()` counts commits a graph is behind. Fails open. | `brain.ts`, `setup.ts`, `map/search-code.ts`, `map/read.ts`, `map/code-text.ts`, `learn/rerank.ts`, `tune/code-desc.ts`, `eval/eval-map.ts` |
| `src/map/repo-files.ts` | Lists repo files with `git ls-files`, or a folder walk when git finds none. Holds the source type lists. | `tools/check-claims.ts`, `tools/project-coverage.ts` |
| `src/map/extract.ts` | Reads one doc file and returns Markdown-like text, with headings as `#` lines. Never throws. | `brain.ts`, `build.ts`, `setup.ts` |
| `src/map/dq.ts` | Question index: embeds the written and learned questions of each doc section into `dq.<project>.bin`. Learns questions from repeated mistakes. | `brain.ts`, `learn/memory.ts`, `map/search.ts`, `map/search-code.ts`, `eval/replay.ts`, `tools/check-question-overlap.ts` |
| `src/learn/mk-learn.ts` | Learns from files opened after a map. Keeps the mistakes table. | `learn/memory.ts`, `learn/train-rank.ts`, `map/build.ts`, `map/dq.ts`, `map/mk.ts`, `map/search.ts` |
| `src/learn/memory.ts` | Mistake memory: embeds repeated mistake prompts into `mem.<project>.bin` with their target keys. | `brain.ts`, `learn/mk-learn.ts`, `map/build.ts`, `map/search.ts`, `eval/replay.ts` |
| `src/learn/rerank.ts` | Optional local reranker. Scores (question, code text) pairs with a tuned model and keeps the best pool items. Off unless `rerankModel` is set. Never throws. | `brain.ts`, `learn/train-rank.ts`, `tune/real-pairs.ts`, `eval/eval-map.ts`, `eval/replay.ts` |
| `src/learn/nn-rank.ts` | Small ranking network: training, scoring and JSON form. | `learn/train-rank.ts`, `map/rank.ts`, `tune/code-pairs.ts`, `tune/export-pairs.ts` |
| `src/mcp/server.ts` | Runs the MCP stdio server with `gabriel_search` and `gabriel_read`. | MCP hosts (`.mcp.json`) |
| `src/cli/make-corpus.ts` | Turns downloaded public Markdown docs into a corpus folder for the map. | run by hand |

## Setup and data moves

| File | Job | Called by |
|------|-----|-----------|
| `src/setup.ts` | The one-shot setup and the `--update`, `add-docs`, host and tune modes. `addDocs()` checks `--code` before any write. `buildMap()` runs `brain.ts build-mk`. | `skills/setup`, `skills/add-docs`, `skills/update` |
| `src/cli/migrate-data.ts` | Copies old brain data into the new data folder. Copies and checks. Never deletes the source. | `setup.ts`, run by hand |

## Tuning and ranking

| File | Job | Called by |
|------|-----|-----------|
| `src/learn/retrain.ts` | Retrains one project's doc ranking. `keepNew()` applies the keep rule ([R26](../business/02-business-rules.md#r26-retrain-keeps-new-weights-only-when-the-strict-score-does-not-fall)). Runs `eval/eval-map.ts` and `train-rank.ts` as child processes. | `skills/retrain` |
| `src/learn/train-rank.ts` | Trains linear weights or networks for doc and code ranking from eval questions and optional mistakes. | `retrain.ts` (child process); run by hand |
| `src/tune/tune.ts` | Runs the optional meaning-model tune in five steps. Scores a copy of the data. Keeps the model only when `decide()` says so, or with `--force`. | `skills/tune-embeddings` |
| `src/tune/export-pairs.ts` | Writes training pairs (question and matching section), split by doc file. Also code-name pairs and, with `--doc-q`, doc-question pairs. | `tune/tune.ts`, `tune/real-pairs.ts`, `tune/rerank-pairs.ts` |
| `src/tune/code-pairs.ts` | Makes template questions from class names, paired with `codeText()`. | `tune/export-pairs.ts`, `tune/rerank-pairs.ts` |
| `src/tune/export-onnx.ts` | Runs `export_onnx.py` with the tune venv Python. | `tune/tune.ts` (child process) |
| `src/tune/train.py` | Fine-tunes the sentence model on the pairs. Python. | `tune/tune.ts` (child process) |
| `src/tune/export_onnx.py` | Exports the trained model to ONNX and quantizes it. Python. | `tune/export-onnx.ts` |
| `src/tune/hard_negs.py` | Picks hard negative texts and scores margins for the training. Python. | `src/tune/train.py` |
| `src/tune/requirements.txt` | Python packages for the tune run. | `setup.ts --tune` |
| `src/tune/code-desc.ts` | Writes a short business description per class and method name to `code-desc.json` in the project's private folder. Runs one `codex exec` call. | run by hand: `node src/tune/code-desc.ts --project <name>` ([TUNING](../../user/TUNING.md#class-descriptions-optional)); `map/code-text.ts` reads the file |
| `src/tune/real-pairs.ts` | Makes reranker training pairs from your labelled questions. Writes `pairs.real.jsonl`. | run by hand: `node src/tune/real-pairs.ts --out <dir>` |
| `src/tune/rerank-pairs.ts` | Makes hard-negative reranker training pairs from class and method names. Writes `pairs.rerank.jsonl`. | run by hand: `node src/tune/rerank-pairs.ts --out <dir>` |
| `src/tune/train_rerank.py` | Fine-tunes a cross-encoder reranker on the pairs file. Python. Runs on this PC only. | run by hand; its output goes to `export_onnx.py --kind rerank` |

## Eval scripts

The questions live in each project's private folder, not in git.

| File | Job | Called by |
|------|-----|-----------|
| `eval/eval-map.ts` | Scores the default map (or one project, or the real router) on written questions. `--why` gives each DOC or FAIL a miss class: `section-rank`, `not-in-pool`, `wrong-doc`, `code-only-miss`, `code-rank` or `code-not-in-pool`. | `retrain.ts`, `tune/tune.ts`, `eval/eval-rerank.ts`, `eval/replay.ts` |
| `eval/cases.ts` | Loads the eval case files and their types. | `eval/` scripts, `learn/train-rank.ts` |
| `eval/split-halves.ts` | Splits eval cases into a tune half and a check half, balanced by area. | `test/` only |
| `eval/eval-model.ts` | Tries another embedding model in a throwaway home, for several similarity floors. | run by hand |
| `eval/eval-rerank.ts` | Offline A/B test of a rerank idea. Changes no live file. | run by hand |
| `eval/eval-rules.ts` | Regression check of rules matching on the real rules. When every rule is in context, it checks only the `nomap` cases. Exit 1 on a failure. | run by hand |
| `eval/measure-hook.ts` | Times the real hook in a new process. | run by hand |
| `eval/suggest-cases.ts` | Suggests one written question per doc section, for review. Never writes the real case file. | `setup.ts` (`--update`) |
| `eval/wide-test.ts` | Wide test of the rules and history, in a throwaway home. | run by hand |

## Tools

| File | Job | Called by |
|------|-----|-----------|
| `tools/check-public.ts` | Privacy scan of publishable files: emails, IP addresses, secrets, user paths, owner words. Prints file, line and kind only. | `npm run privacy`, `npm run prepack` (`--release`), `test/run-all.ts` |
| `tools/check-docs.ts` | Checks a docs folder: size, long code blocks, line numbers, placeholders, broken links and anchors, and with `--code`, code paths. Rules: [DOC-LAYOUT](../DOC-LAYOUT.md). | `skills/setup`, `skills/refresh-docs`; run by hand |
| `tools/check-claims.ts` | Checks that each backticked path, `name()`, constant and `--flag` in a docs folder exists in the code. `--ignore` skips named paths. | `skills/setup`, `skills/refresh-docs` |
| `tools/key-ideas.ts` | Compares a doc copy before a rewrite with the docs after. Lists each code name, link or number that is in no doc after. | `skills/refresh-docs` |
| `tools/graph-stats.ts` | Prints a graph's node, link and community counts and `built_at_commit`. With `--repo`, flags a commit that is not `HEAD`. | `skills/refresh-docs` |
| `tools/check-question-overlap.ts` | Finds candidate questions too close to test questions. | run by hand; `test/` |
| `tools/make-project-skills.ts` | Writes the project skills from `templates/` and records them in the manifest. `--undo` removes them again. | run by hand |
| `tools/project-coverage.ts` | Builds and checks catalog rows for every graph node and source file (`build`, `check`). | run by hand; `test/` |

## Plugin manifests and skills

| File | Job |
|------|-----|
| `hooks/hooks.json` | `UserPromptSubmit` runs `brain.ts hook --no-map` (60 s): rules and pins only. `PreToolUse` runs `brain.ts gate` (10 s). |
| `.claude-plugin/plugin.json` | Plugin name and version. The version must match `package.json`. |
| `.claude-plugin/marketplace.json` | Marketplace entry. Has no version field. |
| `.mcp.json` | Starts the gabriel MCP server for Claude Code. |
| `skills/*/SKILL.md` | Slash commands: `setup`, `update`, `add-docs`, `status`, `map`, `refresh-docs`, `retrain`, `tune-embeddings`, `why`. Each runs one script. The `map` skill only explains the block. |

## How the skills connect

Caption: which skill calls or sends the user to which, and the shared steps they run. An arrow means "runs or points to".

```mermaid
flowchart LR
  setup["skills/setup"] --> adddocs["skills/add-docs"]
  setup --> refresh["skills/refresh-docs"]
  setup --> update["skills/update"]
  refresh --> update
  refresh --> retrain["skills/retrain"]
  refresh --> adddocs
  update --> retrain
  why["skills/why"] --> setup
  why --> update
  refresh -.-> tune["skills/tune-embeddings"]
  status["skills/status"]
  map["skills/map"]
  setup --> S1["graphify run and cleanup"]
  refresh --> S1
  setup --> S2["DOC-LAYOUT.md and check-docs.ts"]
  refresh --> S2
  setup --> S3["brain.ts docs-checked"]
  refresh --> S3
```

When you change a shared step, update every skill that runs it:

| Shared step | Skills | Also update |
|---|---|---|
| graphify run (update, not rebuild), graph folder outside the code repo, cleanup of `graph.html` and dated backups | `setup`, `refresh-docs`; `update` gives the advice | `docs/user/AGENT-GUIDE.md` rule 5, W02, W07 |
| Doc checks: `tools/check-docs.ts`, `tools/check-claims.ts`, `tools/key-ideas.ts`, `tools/graph-stats.ts` | `setup`, `refresh-docs` | `docs/dev/DOC-LAYOUT.md`, `docs/user/AGENT-GUIDE.md`, W07 |
| `brain.ts docs-checked` (drift warning) | `setup`, `refresh-docs` | [R37](../business/02-business-rules.md#r37-drift-warning), W02, W07 |
| Retrain choice and keep rule | `refresh-docs`, `update`, `retrain` | [R26](../business/02-business-rules.md#r26-retrain-keeps-new-weights-only-when-the-strict-score-does-not-fall), W06 |
| `add-docs` options (`--code`, `--repo`, `--relink`) | `add-docs`, `setup`, `refresh-docs` | W03 |
| Agent rules, how to run each skill, finish checklist, known errors | `setup`, `add-docs`, `refresh-docs`, `update`, `retrain`, `tune-embeddings` (each points to it) | `docs/user/AGENT-GUIDE.md` (its "Run each skill" table), README "For AI agents" |

The dotted arrow: `refresh-docs` names `tune-embeddings` only to say it is not run.
