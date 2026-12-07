# Modules

Each row is one file. "Called by" lists the files that load or run it. Groups follow the communities in `graphify-out/GRAPH_REPORT.md` (names in brackets).

All files are TypeScript. Node 24 runs them directly; `tsc --noEmit` checks the types.

Not listed: `test/` ([03-dev-workflow.md](03-dev-workflow.md)) and `src/core/thesaurus.json` (a word list read by `rules.ts`).

## Entry and hooks

Graph communities: [Brain Context Engine], [Prompt History Hook], [Tips Module].

| File | Job | Main exports | Called by |
|------|-----|--------------|-----------|
| `src/brain.ts` | The entry: the prompt hook, the post-tool hook, the `context` text, and the build and status modes. Handles pin commands (`pinNote`). Gathers rules, map and history, then dedupes and writes output. `refreshMapInBackground()` starts one stale map build at a time (lock `mk.lock`) and the hourly `drift` mode. Modes `drift` and `docs-checked <name>` write `drift.json` and `docs-checked.json` ([R37](../business/02-business-rules.md#r37-drift-warning)). `mk-status all` prints each set's graph path and `GRAPH MISSING`. | `build`, `query`, `search`, `searchFull`, `embedNodes`, `tokens`, `capText`, `skipReason`, `driftNote`, `missNote`, `noteMiss`, `isRepoCodeFile`, `askedQuestion`, `mapFor`, `MODES`, `buildNote` | `hooks/hooks.json`; the hook commands written by `hosts/codex.ts` and `hosts/gemini.ts`; `setup.ts` build steps; `skills/status`; `eval/eval-rules.ts` |
| `src/cli/gate.ts` | The `PreToolUse` gate. The prompt hook writes `seen/<session>.ask` with the doc set the prompt routes to (`gather()`). The first file search of that prompt is denied once when a project set matched, or gets one warning when none did. A gabriel tool call opens it. Errors pass (fail open). | `markAsk`, `gate` | `brain.ts` (`gate` mode, `gather()`) |
| `src/cli/pin.ts` | Reads `gabriel use ...` and keeps the session's pin list in `seen/<session>.pin`. Rules: [R35](../business/02-business-rules.md#r35-session-pin). | `parsePin`, `getPins`, `setPins`, `touchPin`, `nearName`, `MAX_PINS`, `getMode`, `setMode` | `brain.ts` |
| `src/cli/tips.ts` | Picks one tip per session for the hook note. Off with `"tips": false` in `projects.json`. | `TIPS`, `tipFor` | `brain.ts` |
| `src/core/debuglog.ts` | Writes one line per caught error to `debug.log` in the data folder. Only with `GABRIEL_DEBUG=1`. Never throws. | `debug` | `brain.ts`, `mk.ts` |
| `src/cli/statusview.ts` | Builds the status block of one doc set for `mk-status all`, with its `drift` line when given. No file reads. | `statusBlock` | `brain.ts` |
| `src/learn/history.ts` | Saves each prompt (secrets hidden) to a monthly JSONL file. Finds earlier similar prompts by meaning. | `redact`, `isAutomated`, `append`, `load`, `embedHistory`, `searchHistory`, `formatHistory`, `forget`, `machineId`, `hasUnembedded` | `brain.ts`, `graphdb.ts`, `eval/wide-test.ts` |
| `src/learn/graphdb.ts` | Keeps a keyword graph of saved prompts in `history/graph.db`. Derived: rebuilt when needed. | `sync`, `related`, `top`, `lexical`, `dbFile` | `brain.ts` |

## Hosts

Graph communities: [Claude Host Integration], [Hosts Index and Tests].

| File | Job | Main exports | Called by |
|------|-----|--------------|-----------|
| `src/hosts/index.ts` | Lists the adapters and returns one by name. Throws on an unknown name. | `get` | `brain.ts`, `paths.ts`, `setup.ts` |
| `src/hosts/common.ts` | Shared readers: the prompt hook input, the tool input, and the touched path. | `readCommon`, `toolInput`, `pathsFrom` | every adapter |
| `src/hosts/claude.ts` | Claude Code: the plugin hooks. No hook file written (`setup` is null). | adapter object | `hosts/index.ts` |
| `src/hosts/codex.ts` | Codex CLI: hook entries in its `hooks.json`. Output capped at 9000 characters. | adapter object | `hosts/index.ts` |
| `src/hosts/gemini.ts` | Gemini CLI: hook entries in its `settings.json`. Timeouts in milliseconds. | adapter object | `hosts/index.ts` |
| `src/hosts/copilot.ts` | GitHub Copilot: no hook (its hook output is dropped). Uses `brain.ts context` from its instructions file. | adapter object | `hosts/index.ts` |
| `src/hosts/generic.ts` | Any other tool: plain text from `brain.ts context`. Reads `CLAUDE.md` rules by default. It has no context file. | adapter object | `hosts/index.ts` |

## Rules graph and folders

Graph communities: [Synonym and Thesaurus], [Project Folder Setup].

| File | Job | Main exports | Called by |
|------|-----|--------------|-----------|
| `src/core/rules.ts` | Reads the rule files and memory notes, makes the rules graph, and scores a prompt by words and synonyms. | `homeDir`, `graphFile`, `dataDir`, `writeAtomic`, `tokens`, `build`, `fresh`, `loadThesaurus`, `wordScores`, `rank`, `query` | `brain.ts`, `embed.ts`, `dq.ts`, `history.ts`, `graphdb.ts`, `mk.ts`, `tune/tune.ts`, `train-rank.ts` |
| `src/core/paths.ts` | Gives the rules folder (by host), the data folder, and the per-project folders. Checks project names and refuses plugin-folder paths. | `pluginRoot`, `pathKey`, `moveIntoPlace`, `insidePluginCache`, `dataDir`, `rulesHome`, `modelsDir`, `projectsFile`, `docsDir`, `setsRoot`, `privateDir`, `checkName`, `activeHost`, `setHost`, `defaultRuleFiles`, `contextFile` | almost every module |
| `src/core/projects.ts` | Reads `projects.json`. Gives each project its root, aliases, routing prior, chain settings and other options. Holds the default embedding model name. | `loadConfig`, `loadProjects`, `getProject`, `projectNames`, `hasFiles`, `embedModel`, `DEFAULT_EMBED_MODEL`, `rerankModel` | `brain.ts`, `mk.ts`, `rules.ts`, `embed.ts`, `dq.ts`, `setup.ts`, `retrain.ts`, `train-rank.ts`, `tune/`, `eval/suggest-cases.ts` |
| `src/core/thesaurus.json` | Groups of near-equal words for the synonym step. Private extra words come from the data folder. | (data file) | `rules.ts` `loadThesaurus` |

## Meaning and the project map

Graph communities: [Search and Refresh], [Embedding Cache], [Doc Chunking and Build], [Document Text Extraction].

| File | Job | Main exports | Called by |
|------|-----|--------------|-----------|
| `src/core/embed.ts` | Loads the local embedding model (never downloads from the hook). Reads and writes `vectors.json`. | `MODEL` (getter), `BASE_MODEL`, `embedText`, `ehash`, `withTimeout`, `getEmbedder`, `readVectors`, `embedNodes` | `brain.ts`, `dq.ts`, `mk.ts`, `setup.ts`, `train-rank.ts`, `tune/export-pairs.ts`, `eval/eval-rerank.ts` |
| `src/map/mk.ts` | The public facade of the project map. It re-exports the map functions of the modules below. The entry points and `eval/` use it; other modules require the narrow module. | `CODE_NAMES`, `NAMES`, `NN_GAP`, `rowScore`, `loadRankFile`, `codeRankFile`, `cwdProject`, `specificity`, `defaultProject`, `projectNames`, `dbFile`, `docsRoot`, `graphPathOf`, `build`, `stale`, `hasMap`, `search`, `searchAll`, `namedProjects`, `format`, `chunkDoc`, `listDocs`, `rankDocs`, `remember`, `touched`, `recordMistake`, `listMistakes`, `learnShow`, `learnReset`, `forgetMistakes`, `status`, `codeFiles`, `pairHandlers`, `codeText`, `richText`, `commentOf`, `codeLabels`, `resetCodeDesc`, `memorySeeds` | `eval/eval-map.ts`, `eval/eval-model.ts`, `eval/eval-rules.ts`, `eval/measure-hook.ts`, `eval/replay.ts`, `eval/suggest-cases.ts`, `brain.ts`, `setup.ts` |
| `src/map/build.ts` | Builds `mk.db` for one project from its docs and code graph (`build()` checks the graph: [R33](../business/02-business-rules.md#r33-a-code-graph-must-exist-and-match-the-docs)). Reports the map state. | `listDocs`, `chunkDoc`, `build`, `codeFiles`, `status`, `stale`, `hasMap` | `mk.ts` |
| `src/map/search.ts` | Runs the spreading search: `search()` runs twelve steps in order (`seedByWords`, `seedByMeaning`, `gateAndNormalize`, `seedCodeByMeaning` (opt-in, [R41](../business/02-business-rules.md#r41-code-meaning-seeds-opt-in)), `loadLearned`, `spread`, `pickResults`, `addNamedCode`, `pairHandlers`, `rankDocRows`, `addNeighbours`, `addExactLines`), including the two-links-away step. Routes a prompt (`searchAll()`). `namedProjects()` picks the aliases named in a prompt. | `memorySeeds`, `specificity`, `search`, `namedProjects`, `cwdProject`, `searchAll` | `train-rank.ts`, `mk.ts`, `tune/real-pairs.ts` |
| `src/map/search-code.ts` | The code steps of the search: code seeds by meaning, named code, handler pairs, neighbours, exact lines and the reranker pool. | `seedCodeByMeaning`, `addNamedCode`, `pairHandlers`, `addNeighbours`, `addExactLines`, `codePool` | `mk.ts`, `search.ts` |
| `src/map/rank.ts` | Loads the learned rank files (`rank.json`, code rank file) and scores and picks the doc rows. | `rankCache`, `codeRankFile`, `loadRankFile`, `rowScore`, `loadRank`, `rankDocs` | `mk-learn.ts`, `rerank.ts`, `retrain.ts`, `train-rank.ts`, `mk.ts`, `search.ts` |
| `src/map/code-text.ts` | Makes the text of a code node: label words, doc comments and descriptions. | `codeText`, `resetCodeDesc`, `codeLabels`, `commentOf`, `richText`, `roleWords` | `rerank.ts`, `build.ts`, `mk.ts`, `tune/code-desc.ts`, `tune/code-pairs.ts`, `tune/export-pairs.ts`, `tune/real-pairs.ts`, `tune/rerank-pairs.ts` |
| `src/map/format.ts` | Formats a search result as the map text block. | `where`, `format` | `mk.ts` |
| `src/map/read.ts` | Reads an id as a whole doc section or code block. | `readItem` | `brain.ts`, `server.ts` |
| `src/mcp/server.ts` | Runs the MCP stdio server with `gabriel_search` and `gabriel_read`. | script | MCP hosts |
| `src/map/shared.ts` | Shared constants, project helpers and word helpers of the map. | `DB_VERSION`, `openRead`, `DECAY`, `ROUNDS`, `FRONTIER`, `HUB`, `SEED_DOCS`, `SEED_CODE`, `SEED_HUB`, `CODE_VEC_FLOOR`, `CODE_VEC_SPAN`, `CODE_VEC_MAX`, `CODE_Q_WEIGHT`, `CODE_NAMES`, `NAMES`, `NN_GAP`, `MIN_SCORE`, `WORD_SCALE`, `THESAURUS_WEIGHT`, `SIM_FLOOR`, `SIM_SPAN`, `SIM_GATE`, `HEAD_GATE`, `ROUTE_NAMED`, `ALSO_CLOSE`, `FALLBACK_IF_WEAKER_THAN`, `ALSO_CHARS`, `FALLBACK_FIRST`, `FALLBACK_GATE`, `FALLBACK_MARGIN`, `FALLBACK_PROBE_ALONE`, `FALLBACK_PROBE_WITH_PROJECT`, `CODE_SIM`, `CODE_K`, `MAX_DOCS`, `MAX_CODE`, `MAX_CHARS`, `DOC_CHARS`, `GATE`, `CODE_KEEP`, `POOL`, `POOL_NEAR`, `LEARN_RATE`, `LEARN_MAX`, `LEARN_GAIN`, `LEARN_PRUNE`, `LEARN_MIN_N`, `LEARN_CAP`, `HALF_LIFE_DAYS`, `LEARN_WINDOW_MS`, `LEARN_SEEDS`, `LEARN_TARGETS`, `GENERIC`, `CLASS_NAME`, `NB_CODE`, `NB_PER`, `NB_CHARS`, `CHAIN_VERBS`, `CHAIN_ROLES`, `CHAIN_DEFAULT`, `chainNum`, `HANDLER_REL`, `REL`, `defaultProject`, `docsRoot`, `graphPathOf`, `legacyProject`, `isFallback`, `dbFile`, `f32`, `sqlite`, `camel`, `nameCore`, `words`, `CODE_FILLER`, `families`, `coreDoc`, `META_Q`, `mkSynonyms`, `projectNames` | `mk-learn.ts`, `retrain.ts`, `train-rank.ts`, `build.ts`, `code-text.ts`, `dq.ts`, `format.ts`, `mk.ts`, `rank.ts`, `search-code.ts`, `search.ts`, `tune/code-desc.ts`, `tune/export-pairs.ts`, `tune/real-pairs.ts`, `tune/rerank-pairs.ts`, `tune/tune.ts` |
| `src/learn/mk-learn.ts` | Learns from files opened after a map, and keeps the mistakes table. | `effective`, `MISTAKES_SQL`, `isAgentPrompt`, `remember`, `recordMistake`, `mapFile`, `fileTargets`, `touched`, `learnShow`, `listMistakes`, `forgetMistakes`, `learnReset` | `memory.ts`, `train-rank.ts`, `build.ts`, `dq.ts`, `mk.ts`, `search.ts` |
| `src/map/repo.ts` | Checks a doc set's code folder against its graph (`checkRepo()`, at `add-docs --repo`). At prompt time, finds the line where each code name is defined in that folder (`exactLines()`, with `defLine()`). `graphDrift()` counts the commits a graph is behind HEAD and how many of its files changed. Fails open. | `checkRepo`, `defLine`, `exactLines`, `graphDrift`, `lastCommitTime`, `headCommit`, `commitsSince` | `setup.ts`, `mk.ts`, `eval/eval-map.ts` |
| `src/learn/rerank.ts` | Optional local reranker. Scores (question, code text) pairs with a tuned model (`local/<name>` in the models folder) and keeps the best pool items. Off unless `rerankModel` is set (`projects.json`, or env `GABRIEL_RERANK_MODEL`). Never throws. | `rerankModel`, `getReranker`, `rerankCode`, `rerankPool`, `rerankMap`, `richText` | `brain.ts` (`mapFor`: `rerankMap`, `getReranker`); `train-rank.ts` (`rerankPool`: the same pool and text as the live map); `tune/real-pairs.ts` (`richText`) |
| `src/map/extract.ts` | Reads one doc file and returns Markdown-like text (headings as `#` lines). Never throws. | `SUPPORTED`, `OPT_IN`, `extSet`, `isDocName`, `skipName`, `extractText`, `pdfHasSupport` | `mk.ts`, `setup.ts` |
| `src/map/dq.ts` | Question index: embeds the written and learned questions of each doc section into `dq.<project>.bin`. Learns questions from repeated mistakes. Writes vector indexes atomically, with a stamp that pairs the `.bin` and the `.idx.json`. | `embedAll`, `load`, `learnDq`, `undoLearnedDq`, `writeVecIndex`, `readVecIndex` | `brain.ts` (`build-dq`, `learn-dq`, `mistakes --forget`), `mk.ts`, `memory.ts` |
| `src/learn/memory.ts` | Mistake memory: embeds repeated mistake prompts into `mem.<project>.bin` with their target keys. | `buildMemory`, `load`, `enabled`, `indexFiles` | `brain.ts` (`build-memory`), `mk.ts` (`memorySeeds`, rebuild, `forgetMistakes`) |
| `src/learn/nn-rank.ts` | Small ranking network: training, scoring and JSON form. | `trainNet`, `scoreNet`, `toJSON`, `fromJSON` | `train-rank.ts`, `mk.ts` (`loadRankFile`, `rowScore`) |
| `src/cli/make-corpus.ts` | Turns downloaded public Markdown docs into a corpus folder for the map. Run by hand. | none (script) | run by hand |

## Setup and data moves

Graph communities: [Setup and Doc Install], [Data Migration].

| File | Job | Main exports | Called by |
|------|-----|--------------|-----------|
| `src/setup.ts` | The one-shot setup and the `--update`, `add-docs` and host modes. Installs packages, fetches the model, builds maps, writes host hook files (`--host`, `--apply`). `addDocs()` checks `--code` before any write, and `buildMap()` runs the map build. `relinkDocs()` handles `--relink`. | `main`, `expandHome` | `skills/setup`, `skills/add-docs`, `skills/update` |
| `src/cli/migrate-data.ts` | Copies old brain data into the new data folder. Copies and checks; never deletes the source. | `MOVES`, `migrate`, `migrateSets` | `setup.ts`, run by hand |
| `src/core/manifest.ts` | The docs home manifest (`.gabriel-manifest.json`): each created file with its owner (`owned`, `shared`, `generated`) and SHA-256. `undo()` deletes owned unchanged files and generated files, and never a shared one. | `open`, `add`, `owns`, `sha256`, `undo` | `tools/make-project-skills.ts`, `tools/project-coverage.ts` |
| `src/map/repo-files.ts` | Lists repo files with `git ls-files --cached --others --exclude-standard`, or a folder walk when that finds none. Holds the source type lists. | `CODE_EXTS`, `UNCHECKED_EXTS`, `listRepoFiles` | `tools/check-claims.ts`, `tools/project-coverage.ts` |

## Tuning and ranking

Graph communities: [Retrain Script], [Ranking Training], [ONNX Export], [ONNX Export Python], [Model Training Python].

| File | Job | Main exports | Called by |
|------|-----|--------------|-----------|
| `src/learn/retrain.ts` | Retrains one project's doc ranking. `keepNew()` applies the keep rule ([R26](../business/02-business-rules.md#r26-retrain-keeps-new-weights-only-when-the-strict-score-does-not-fall)). Runs `eval/eval-map.ts` and `train-rank.ts` as child processes. | `keepNew`, `reason` | `skills/retrain` |
| `src/learn/train-rank.ts` | Trains linear weights or networks for doc and code ranking from eval questions and optional mistakes. | `foldRows`, `train` and other training helpers | `retrain.ts`; run by hand |
| `src/tune/tune.ts` | Runs the optional meaning-model tune in five steps. Scores a copy of the data. Keeps the model only when `decide` says so, or with `--force`. | `decide`, `parseArgs`, `keepModel`, `caseFilesOf`, `pickVenv` | `skills/tune-embeddings` |
| `src/tune/export-pairs.ts` | Writes training pairs (question and matching section), split by doc file, plus code-name pairs and, with `--doc-q`, doc-question pairs for training only. | `exportPairs`, `mulberry32`, `seededShuffle`, `CODE_CASE_FILES`, `CASE_FILES`, `parseArgs`, `caseQuestionSkip` | `tune/tune.ts` |
| `src/tune/code-pairs.ts` | Makes template questions from class names, paired with `codeText()` from `mk.ts`. | `codePairs` | `tune/export-pairs.ts` |
| `src/tune/export-onnx.ts` | Runs `export_onnx.py` with the tune venv Python. | `exportOnnx` | `tune/tune.ts` (as a child process) |
| `src/tune/train.py` | Fine-tunes the sentence model on the pairs. Python. | script | `tune/tune.ts` |
| `src/tune/export_onnx.py` | Exports the trained model to ONNX and quantizes it. Python. | script | `tune/export-onnx.ts` |
| `src/tune/requirements.txt` | Python packages for the tune run. | (data file) | `setup.ts --tune` |
| `src/tune/code-desc.ts` | Writes a short business description per class and method name to `code-desc.json` in the project's private folder. Runs one `codex exec` call. | `run`, `callLlm` | run by hand: `node src/tune/code-desc.ts --project <name>` ([TUNING](../../user/TUNING.md#class-descriptions-code-descjson)); `mk.ts` reads the file |
| `src/tune/real-pairs.ts` | Makes reranker training pairs from your real labelled questions (`rerank-train-cases.json` in each project's private folder). Writes `pairs.real.jsonl`. | `realPairs` | run by hand: `node src/tune/real-pairs.ts --out <dir>`; tests otherwise |
| `src/tune/rerank-pairs.ts` | Makes hard-negative reranker training pairs from class and method names. Writes `pairs.rerank.jsonl`. | `rerankPairs`, `scenarioAnchors` | run by hand: `node src/tune/rerank-pairs.ts --out <dir>`; tests otherwise |
| `src/tune/train_rerank.py` | Fine-tunes a cross-encoder reranker on the pairs file. Python. Runs on this PC only. Its output goes to `export_onnx.py --kind rerank`. | script | run by hand: `python train_rerank.py --pairs <jsonl> --out <dir>` |

## Eval scripts

Graph communities: [Eval Map Runner], [Model Eval Script], [Rules Eval], [Hook Measure Script], [Case Suggestion], [Wide Fill Tests].

The questions live in each project's private folder, not in git.

| File | Job | Main exports | Called by |
|------|-----|--------------|-----------|
| `eval/eval-map.ts` | Scores the default map (or one project, or the real router) on written questions. Prints a summary. `--why` gives each DOC or FAIL a miss class (`section-rank`, `not-in-pool`, `wrong-doc`, `code-only-miss`) and the counts. | `judge`, `judgeRendered` | `retrain.ts`, `tune/tune.ts`, `eval/eval-rerank.ts` |
| `eval/eval-model.ts` | Tries another embedding model in a throwaway home, for several similarity floors. | none (script) | run by hand |
| `eval/eval-rerank.ts` | Offline A/B test of a rerank idea. Changes no live file. | script | run by hand |
| `eval/eval-rules.ts` | Regression check of rules matching on the real rules. When every rule is `inContext`, it skips the rule cases and checks only the `nomap` cases. Exit 1 on a failure. | script | run by hand |
| `eval/measure-hook.ts` | Times the real hook in a new process. | script | run by hand |
| `eval/suggest-cases.ts` | Suggests one written question per doc section, for review. Never writes the real case file. | `sectionCases`, `covered`, `newSuggestions`, `esc` | `setup.ts` (`--update`) |
| `eval/wide-test.ts` | Wide test of the rules and history, in a throwaway home. | script | run by hand |

## Tools

Graph communities: [Public Check Script].

| File | Job | Main exports | Called by |
|------|-----|--------------|-----------|
| `tools/check-public.ts` | Privacy scan of publishable files: emails, IP addresses, secrets, user paths, owner words. Prints file, line and kind only. | script | `npm run privacy`, `npm run prepack` (`--release`), `test/run-all.ts` |
| `tools/check-docs.ts` | Checks a docs folder: size, long code blocks, line numbers, placeholders, broken links and, with `--code`, code paths. Prints file and line per hit. Rules: [DOC-LAYOUT](../DOC-LAYOUT.md). | script | `skills/setup`, `skills/refresh-docs`; run by hand |
| `tools/check-claims.ts` | Checks that each backticked path, `name()`, constant and `--flag` in a docs folder exists in the code. A short path matches a repo file that ends with it; home and data-folder paths are skipped; `--ignore` skips named paths. | script | `skills/setup`, `skills/refresh-docs` |
| `tools/key-ideas.ts` | Compares a doc copy before a rewrite with the docs after. Lists each code name, link or number that is in no doc after. A removed doc is checked too. | script | `skills/refresh-docs` |
| `tools/graph-stats.ts` | Prints a graph's node, link and community counts and `built_at_commit`. Flags dangling links, nodes from excluded folders and, with `--repo`, a commit that is not `HEAD`. | script | `skills/refresh-docs` |

## Plugin manifests and skills

| File | Job |
|------|-----|
| `hooks/hooks.json` | The `UserPromptSubmit` hook for Claude Code (`brain.ts hook --no-map`, 60 s): rules and pins only. The map and learning come through the MCP server (`.mcp.json`). The `PreToolUse` hook (`brain.ts gate`, 10 s) checks file searches and gabriel calls (`src/cli/gate.ts`). |
| `.claude-plugin/plugin.json` | Plugin name and version. The version must match `package.json`. |
| `.mcp.json` | Starts the gabriel MCP server for Claude Code. |
| `.claude-plugin/marketplace.json` | Marketplace entry. Has no version field. |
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
| Agent rules, how to run each skill, finish checklist, known errors | `setup`, `add-docs`, `refresh-docs`, `update`, `retrain`, `tune-embeddings` (each points to it) | `docs/user/AGENT-GUIDE.md` (its "Run each skill" table: one row per skill), README "For AI agents" |

The dotted arrow: `refresh-docs` names `tune-embeddings` only to say it is not run.
