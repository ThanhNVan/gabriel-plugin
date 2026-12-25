# Graph Report - gabriel-plugin  (2026-12-25)

## Corpus Check
- 247 files · ~226,889 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 2)

## Summary
- 2666 nodes · 5566 edges · 170 communities (159 shown, 11 thin omitted)
- Extraction: 94% EXTRACTED · 6% INFERRED · 0% AMBIGUOUS · INFERRED: 321 edges (avg confidence: 0.93)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `615d8ba5`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- tune.ts
- search.ts
- mk.ts
- Setup and Skills
- nn-rank.ts
- Train Tests
- Package Dependencies and Lint
- Dev Workflow and Extraction
- Host Adapters
- Update Tests
- eval-map.ts
- Workflow Tests
- test-add-docs.ts
- Setup Tests
- Rank Model Training
- Repo Files and Claims
- suggest-cases.ts
- CI Test Workflow
- code-desc.ts
- search-code.ts
- dq.ts
- paths.ts
- test-learn-dq.ts
- shared.ts
- mk-learn.ts
- test-gate.ts
- migrate-data.ts
- Host Tests
- search-code.ts
- graphdb.ts
- test-setup-hosts.ts
- test-graph.ts
- Doc Link Checker
- Entry and hooks
- eval-model.ts
- test-eval-map.ts
- Technical Docs Index
- TypeScript Config
- Troubleshooting Guide
- MCP Server Tests
- Public Check Tests
- mk.ts
- test-tune.ts
- Quick Start and Skills
- Secret Hiding and Wide Tests
- test-tune-real-pairs.ts
- Projects Config Tests
- repo.ts
- Session Doc Set Pinning
- CI and Release Notes
- MCP Server
- Hosts
- search
- brain.ts
- test-section-cue.ts
- eval-model.ts
- test-tune-pairs.ts
- Plugin Cache Tests
- export-pairs.ts
- test-learn-dq.ts
- format.ts
- ref_node_path
- check-public.ts
- 02 Business rules
- Domain Map Guide
- Map Reading Skill
- codeText
- ref_node_child_process
- Actors Guide
- Value Stream Guide
- Business Docs Index
- Coverage Report Tests
- Makillez Eval Results
- Python Rerank Model Export
- hostSetup
- Enhance your code graph
- Manifest and Undo
- Project Coverage Check
- Technical docs
- Default Working Rules
- Meaning Model Tuning Docs
- rerank-pairs.ts
- entry.ts
- memory.ts
- Adding Doc Sets Guide
- Eval and training for a project
- run-all.ts
- jsdom Type Declarations
- Agent Setup Guide
- Steps
- MCP Server Config
- test-nn-rank.ts
- Code Reranker
- code-pairs.ts
- real-pairs.ts
- Privacy and Data Storage
- Rank Mistake Training Tests
- MapApi
- test-code-desc.ts
- Python Training Tests
- test-replay.ts
- Add Docs Command
- State Machines Guide
- Business Events Guide
- Rules Eval and Dedupe
- Business Rules Guide
- Audit Trails Guide
- Notifications Guide
- Observability Guide
- Business Glossary Guide
- Open Questions Guide
- Workflow Page Template
- Full Project Setup
- test-brain.ts
- Doc Conventions Guide
- Documentation Index Guide
- Architecture Guide
- Modules Guide
- Integration Events Guide
- Authorization Guide
- Gateway Routing Guide
- Frontend Guide
- Deployment Guide
- Dev Workflow Guide
- Code Catalog Guide
- Coding Checklist Guide
- Improvements Guide
- Known Bugs Guide
- Verification Log Guide
- embed.ts
- test-repo.ts
- Workflows
- section-cue.ts
- export-onnx.ts
- test-privacy-learn.ts
- replay.ts
- Source Folder Layout
- Create Plan Skill
- Execute Task Skill
- Close Out Plan Skill
- Debug Bug Skill
- Review PR Skill
- Update Docs Skill
- Coding Checklist Skill
- Status View
- scoreNet
- Code Ranking Tests
- How matching works
- Project Skills Generator
- code-kind.ts
- eval-rerank.ts
- Mermaid Rendering Tests
- test-hook-fresh.ts
- test-full-project.ts
- Refresh Docs Workflow
- One Prompt Workflow
- Add Docs Workflow
- test-tune-rerank.ts
- Code Docs Layout
- W02 First setup and onboarding
- Business Docs Index
- RAG Pipeline Architecture
- Domain Map
- State Machines
- Repo Docs Index
- W05 Learning from use
- code-text.ts
- Docs index

## God Nodes (most connected - your core abstractions)
1. `getProject()` - 51 edges
2. `isObj()` - 49 edges
3. `search()` - 35 edges
4. `txt()` - 34 edges
5. `dbFile()` - 33 edges
6. `Entry and hooks` - 31 edges
7. `Steps` - 28 edges
8. `main()` - 28 edges
9. `dataDir()` - 28 edges
10. `The parts` - 28 edges

## Surprising Connections (you probably didn't know these)
- `R18 Background builds: one at a time, checked each minute` --references--> `refreshMapInBackground()`  [INFERRED]
  docs/dev/business/02-business-rules.md → src/brain.ts
- `R43 Controller of a shown handler` --references--> `addSenders()`  [INFERRED]
  docs/dev/business/02-business-rules.md → src/map/search-code.ts
- `R44 Class that a shown doc section names` --references--> `addDocNamed()`  [INFERRED]
  docs/dev/business/02-business-rules.md → src/map/search-code.ts
- `R16 A doc set map is rebuilt when its sources change` --references--> `stale()`  [INFERRED]
  docs/dev/business/02-business-rules.md → src/map/build.ts
- `R17 The old map serves until the new one is ready` --references--> `integrate()`  [INFERRED]
  docs/dev/business/02-business-rules.md → src/map/build.ts

## Import Cycles
- 2-file cycle: `src/learn/memory.ts -> src/learn/mk-learn.ts -> src/learn/memory.ts`
- 3-file cycle: `src/learn/memory.ts -> src/map/dq.ts -> src/learn/mk-learn.ts -> src/learn/memory.ts`
- 3-file cycle: `src/learn/mk-learn.ts -> src/map/search-code.ts -> src/map/dq.ts -> src/learn/mk-learn.ts`

## Communities (170 total, 11 thin omitted)

### Community 0 - "tune.ts"
Cohesion: 0.06
Nodes (60): Eval and tuning, R26 Retrain keeps new weights only when the strict score does not fall, R27 Model tune keeps the tuned model only when it wins, Diagram, Result, Rules and states, Steps, Trigger (+52 more)

### Community 1 - "search.ts"
Cohesion: 0.06
Nodes (21): R08 Map block: at most 6 doc hits and 6 code hits, 2200 characters, R09 One doc set leads; a close second gets a short block, R10 General docs answer only when no doc set does, R11 Session gate (opt-in), R12 A named doc set gets the prompt first, R13 A map is a lead, not proof, The map, Trigger (+13 more)

### Community 2 - "mk.ts"
Cohesion: 0.15
Nodes (27): getProject(), projectNames(), forgetMistakes(), learnShow(), codeFiles(), graphOnDisk(), hasMap(), metaOf() (+19 more)

### Community 3 - "Setup and Skills"
Cohesion: 0.08
Nodes (40): R30 Nothing leaves the machine after setup, add-docs skill, setup skill, update skill, OPT_IN, SUPPORTED, ADD_SKIP, CODE_EXT (+32 more)

### Community 4 - "nn-rank.ts"
Cohesion: 0.11
Nodes (29): add(), at(), Cache, createNet(), EnsembleJSON, EpochRecord, forward(), fromJSON() (+21 more)

### Community 5 - "Train Tests"
Cohesion: 0.18
Nodes (9): base, cli(), CORPUS, DATA, EMPTY, env, HOME, node() (+1 more)

### Community 6 - "Package Dependencies and Lint"
Cohesion: 0.06
Nodes (42): dependencies, @huggingface/transformers@4.3.2, description, devDependencies, dompurify@^3.4.17, eslint@^9.17.0, @eslint/js@^9.17.0, globals@^15.14.0 (+34 more)

### Community 7 - "Dev Workflow and Extraction"
Cohesion: 0.07
Nodes (50): Add a doc format, Add a tip, Dev workflow, Install, Lint, Mermaid and privacy checks, Plugin cache note, Rebuild a map by hand, Release (+42 more)

### Community 8 - "Host Adapters"
Cohesion: 0.16
Nodes (15): ModeCtx, ROOT, claude, codex, parse(), pathsFrom(), readCommon(), toolInput() (+7 more)

### Community 9 - "Update Tests"
Cohesion: 0.09
Nodes (19): casesFile, casesHash, data, docs, env, filler, fixtureA, home (+11 more)

### Community 10 - "eval-map.ts"
Cohesion: 0.11
Nodes (28): argv, caseCwd(), CaseOpts, chainArg, codeOpt, evalProject(), Exact, exactOf() (+20 more)

### Community 11 - "Workflow Tests"
Cohesion: 0.09
Nodes (18): BASE_ENV, BRAIN, CLAUDE_HOME, CODEX_HOME, DATA, Entry, ENV, HOME (+10 more)

### Community 12 - "test-add-docs.ts"
Cohesion: 0.09
Nodes (20): Neuron, ProjectsFile, SearchHit, SearchNeighbour, SearchPoolItem, SearchResult, BRAIN, data (+12 more)

### Community 13 - "Setup Tests"
Cohesion: 0.11
Nodes (16): before, d2, d3, docs2, env, filler, home, r2 (+8 more)

### Community 14 - "Rank Model Training"
Cohesion: 0.12
Nodes (31): applyStd(), areaOf(), argv, assignMistakeAreas(), at(), Case, codeGroups(), fit() (+23 more)

### Community 15 - "Repo Files and Claims"
Cohesion: 0.16
Nodes (17): CODE_EXTS, FALLBACK_SKIP, listRepoFiles(), UNCHECKED_EXTS, walkSource(), buildIndex(), checkFile(), definedNames() (+9 more)

### Community 16 - "suggest-cases.ts"
Cohesion: 0.17
Nodes (15): Diagram, Result, Rules and states, Steps, Trigger, User run: `setup.ts` `update()`, W04 Update and auto-add, Cover (+7 more)

### Community 17 - "CI Test Workflow"
Cohesion: 0.10
Nodes (20): jobs, test, os, name, on, pull_request, push, permissions (+12 more)

### Community 18 - "code-desc.ts"
Cohesion: 0.31
Nodes (6): resetCodeDesc(), firstObject(), LlmCall, Opts, run(), source()

### Community 19 - "search-code.ts"
Cohesion: 0.06
Nodes (25): Rank, Hit, SearchOpts, SearchState, Trace, MapResult, MapNode, cNodes (+17 more)

### Community 20 - "dq.ts"
Cohesion: 0.21
Nodes (15): asList(), cache, cacheKey(), cosine(), embedAll(), files(), Kind, KIND_LIST (+7 more)

### Community 21 - "paths.ts"
Cohesion: 0.14
Nodes (26): tipFor(), TIPS, activeHost(), dataDir(), defaultRuleFiles(), docsDir(), hostAdapter(), oldSetsRoot() (+18 more)

### Community 22 - "test-learn-dq.ts"
Cohesion: 0.31
Nodes (7): fakeEmbed(), files(), home, listOf(), main(), root, tmp

### Community 23 - "shared.ts"
Cohesion: 0.15
Nodes (16): canon(), CHAIN_DEFAULT, CHAIN_ROLES, CHAIN_VERBS, CODE_FILLER, CODE_SYN, coreRe, families() (+8 more)

### Community 24 - "mk-learn.ts"
Cohesion: 0.08
Nodes (40): R23 A learned link needs two confirmations and fades, effective(), fileTargets(), Home, isAgentPrompt(), learnReset(), listMistakes(), mapFile() (+32 more)

### Community 25 - "test-gate.ts"
Cohesion: 0.20
Nodes (10): BRAIN, DATA, gate(), home, node(), Out, prompt(), repo (+2 more)

### Community 26 - "migrate-data.ts"
Cohesion: 0.16
Nodes (16): expand(), hashFile(), Log, migrate(), migrateSets(), MOVES, Pair, walk() (+8 more)

### Community 27 - "Host Tests"
Cohesion: 0.20
Nodes (9): baseEnv(), BRAIN, codexHome, data, fakeHome, ROOT, rulesDir, run() (+1 more)

### Community 28 - "search-code.ts"
Cohesion: 0.09
Nodes (17): R41 Code meaning seeds (opt-in), codeLabels(), addNeighbours(), ChainOpt, NbRow, nbRow(), pvOf(), Seed (+9 more)

### Community 29 - "graphdb.ts"
Cohesion: 0.43
Nodes (6): dbFile(), Home, lexical(), open(), require, Tokens

### Community 30 - "test-setup-hosts.ts"
Cohesion: 0.11
Nodes (10): codexFile, env, geminiFile, home, HookCfg, originalHash, otherCodex, ROOT (+2 more)

### Community 32 - "test-graph.ts"
Cohesion: 0.09
Nodes (24): hook(), cli, filler, home, links, lx, lx2, r1 (+16 more)

### Community 33 - "Doc Link Checker"
Cohesion: 0.15
Nodes (17): Block, checkFile(), codeBlockHits(), codeMask(), fenceBlocks(), headingSlugs(), Hit, lineNumberHits() (+9 more)

### Community 34 - "Entry and hooks"
Cohesion: 0.19
Nodes (21): The parts, R06 Prompt history hides secrets and has a size cap, R35 Session pin, Entry and hooks, pinNote(), distance(), getMode(), getPins() (+13 more)

### Community 35 - "eval-model.ts"
Cohesion: 0.29
Nodes (10): Ask, askFile(), gate(), GateInput, isSearch(), markAsk(), okSid(), outsideProject() (+2 more)

### Community 36 - "test-eval-map.ts"
Cohesion: 0.10
Nodes (18): caseCwd, codeCase, codeResult, dump, emptyDump, extra, gDump, judge (+10 more)

### Community 37 - "Technical Docs Index"
Cohesion: 0.30
Nodes (3): CHANGELOG version history, Findings, gabriel README

### Community 38 - "TypeScript Config"
Cohesion: 0.11
Nodes (18): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, exactOptionalPropertyTypes, lib, module, moduleResolution, noEmit (+10 more)

### Community 39 - "Troubleshooting Guide"
Cohesion: 0.08
Nodes (24): A `⚠️ gabriel:` note says the code graph is behind, A PDF shows no text, Changes in the plugin folder are not used, `/gabriel:add-docs` stops with an error, `/gabriel:retrain` asks you to review cases, `GRAPH MISSING` in status, `graph not found` when a map is built, No code graph in the repo (+16 more)

### Community 40 - "MCP Server Tests"
Cohesion: 0.12
Nodes (14): bad, call, DATA, env, init, invalid, msgs, out (+6 more)

### Community 41 - "Public Check Tests"
Cohesion: 0.43
Nodes (7): J(), made, main(), makeTree(), mkTmp(), run(), SCRIPT

### Community 42 - "mk.ts"
Cohesion: 0.18
Nodes (11): Ensemble, Layer, NetJSON, loadCodeRank(), DocRow, LinearRank, loadRank(), loadRankFile() (+3 more)

### Community 43 - "test-tune.ts"
Cohesion: 0.12
Nodes (11): base, BASE_SRC, BRAIN, CFG, DOCS, GDATA, HOME, MODEL_DIR (+3 more)

### Community 44 - "Quick Start and Skills"
Cohesion: 0.22
Nodes (9): Graph your code, then write its docs, Quick start (5 minutes), Skills and commands table, Four refresh steps, refresh-docs skill, retrain skill, status skill, Next step per why line (+1 more)

### Community 45 - "Secret Hiding and Wide Tests"
Cohesion: 0.09
Nodes (26): FILL, FILL_S, FILL_T, MAY_HIT, REAL, RULES, T, UNREL (+18 more)

### Community 46 - "test-tune-real-pairs.ts"
Cohesion: 0.18
Nodes (9): all, pool, r1, r2, r3, r4, r5, r6 (+1 more)

### Community 47 - "Projects Config Tests"
Cohesion: 0.25
Nodes (6): dir, modulePath, P(), Projects, ps, runFresh()

### Community 48 - "repo.ts"
Cohesion: 0.20
Nodes (17): R36 Exact code lines, checkRepo(), defLine(), defLineIn(), defRegexes(), escapeRe(), exactLines(), ExactNode (+9 more)

### Community 50 - "CI and Release Notes"
Cohesion: 0.25
Nodes (8): CI workflow test.yml, Lint and test on Windows and Ubuntu, gabriel 0.3.0 release notes, Exact code and doc lines (0.3.0), learn-reset per doc set, Retrain keep rule (0.3.0 entry), No-name retrain always keeps (earlier 0.3.0 entry), Two links away code names (0.3.0)

### Community 51 - "MCP Server"
Cohesion: 0.21
Nodes (9): readText(), call(), chain, handle(), Msg, PROTOCOLS, rl, send() (+1 more)

### Community 52 - "Hosts"
Cohesion: 0.10
Nodes (17): Any other tool, Claude Code, Codex CLI, Gemini CLI, GitHub Copilot, Hosts, Pull tools (MCP), Shared data (+9 more)

### Community 53 - "search"
Cohesion: 0.20
Nodes (28): Spreading search, Open gaps, related(), sync(), load(), addDocNamed(), addNamedCode(), addSenders() (+20 more)

### Community 54 - "brain.ts"
Cohesion: 0.08
Nodes (40): R01 Hook never blocks a prompt, R02 Short and slash prompts get no context, R03 Rules block: at most 6 rules and 2400 characters, R05 Rule lines with a secret are never stored, R07 An item is not sent twice in one session, R37 Drift warning, R40 Manual mode, The hook (+32 more)

### Community 55 - "test-section-cue.ts"
Cohesion: 0.13
Nodes (12): actors, happy, kept, lone, low, one, other, other2 (+4 more)

### Community 56 - "eval-model.ts"
Cohesion: 0.16
Nodes (11): CaseFilter, loadCases(), Ext, gi, grid, home, judge(), Model (+3 more)

### Community 57 - "test-tune-pairs.ts"
Cohesion: 0.20
Nodes (7): base, DATA, DOCS, HOME, Pair, ROOT, Split

### Community 58 - "Plugin Cache Tests"
Cohesion: 0.09
Nodes (18): block(), BRAIN, cacheHome, data, entry(), env, fixture, fmt() (+10 more)

### Community 59 - "export-pairs.ts"
Cohesion: 0.20
Nodes (13): CASE_FILES, caseQuestionSkip(), casesFile(), CODE_CASE_FILES, CodeRow, exportPairs(), PairOpts, projectsWithCases() (+5 more)

### Community 60 - "test-learn-dq.ts"
Cohesion: 0.31
Nodes (7): areaOf(), assignHalf(), HalfCase, main(), splitCases(), base, script

### Community 61 - "format.ts"
Cohesion: 0.17
Nodes (9): remember(), FNb, FNode, format(), FRes, Lim, line(), where() (+1 more)

### Community 62 - "ref_node_path"
Cohesion: 0.06
Nodes (27): w(), CHECK, ROOT, CHECK, ROOT, DATA, file, base (+19 more)

### Community 63 - "check-public.ts"
Cohesion: 0.19
Nodes (16): DEFAULT_ROOT, escapeRe(), findWordsFile(), gitLines(), isSkipped(), kindsForLine(), listFiles(), loadWords() (+8 more)

### Community 64 - "02 Business rules"
Cohesion: 0.08
Nodes (24): 02 Business rules, Chain and session pin, Code graph, Keeping maps current, Learning from use, Plugin cache and manual mode, R14 Old and expired memory notes, R15 Default preferences only without a preferences.md (+16 more)

### Community 65 - "Domain Map Guide"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: Business domain map (+5 more)

### Community 67 - "codeText"
Cohesion: 0.15
Nodes (14): codeText(), camel(), nameCore(), c, cpairs, hard, mine, mp (+6 more)

### Community 68 - "ref_node_child_process"
Cohesion: 0.10
Nodes (13): bin, r, ROOT, old, p, Paths, tmpHome, DATA (+5 more)

### Community 69 - "Actors Guide"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: Actors and audiences (+5 more)

### Community 70 - "Value Stream Guide"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: Value stream (+5 more)

### Community 72 - "Coverage Report Tests"
Cohesion: 0.22
Nodes (4): Coverage, CoverageItem, ROOT, TOOL

### Community 73 - "Makillez Eval Results"
Cohesion: 0.17
Nodes (12): All Makillez question files, 2026-11-30, Baselines and how to compare, Eval results: Makillez, Held-out 150, 2026-12-02 (code network on), Model tests, 2026-11-23, Noise follow-up, 2026-11-30, Notes, Older numbers (+4 more)

### Community 74 - "Python Rerank Model Export"
Cohesion: 0.06
Nodes (32): export_rerank(), __init__(), find_transformer_dir(), main(), __init__(), ce_keep(), keep(), ce_margins() (+24 more)

### Community 75 - "hostSetup"
Cohesion: 0.13
Nodes (15): R31 Host hook files change only with --apply, after a backup, R32 Old data is copied, never deleted, Setup and hosts, Diagram, Result, Rules and states, Steps, Trigger (+7 more)

### Community 76 - "Enhance your code graph"
Cohesion: 0.22
Nodes (9): 1. What the AST graph misses, 2. The build order, 3. Rules for every pass, 4. Passes in short, 5. Check that the passes help, 6. Tell gabriel about the new relations, 7. Keep it current, 8. Known traps (+1 more)

### Community 77 - "Manifest and Undo"
Cohesion: 0.39
Nodes (11): add(), cleanParents(), fileFor(), load(), ManifestItem, NewItem, open(), owns() (+3 more)

### Community 78 - "Project Coverage Check"
Cohesion: 0.16
Nodes (17): build(), catalogParts(), cell(), check(), Command, Coverage, DEFAULT_EXCLUDE, Ext (+9 more)

### Community 81 - "Meaning Model Tuning Docs"
Cohesion: 0.18
Nodes (11): Class descriptions (optional), Limits, Privacy, Run it, Scores run on a copy, The keep rule, Tuning the meaning model (optional), What it does (+3 more)

### Community 82 - "rerank-pairs.ts"
Cohesion: 0.20
Nodes (16): areaOf(), camel(), dirParts(), f32(), folderOf(), folderWords(), mineHard(), nameCore() (+8 more)

### Community 83 - "entry.ts"
Cohesion: 0.09
Nodes (15): GENERIC, HookOut, owner, ownFile, Prompt, rows, RUN, nodeCommand() (+7 more)

### Community 84 - "memory.ts"
Cohesion: 0.26
Nodes (10): Keep and rollback, embedModel(), buildMemory(), cache, indexFiles(), load(), MemoryIndex, readVecIndex() (+2 more)

### Community 85 - "Adding Doc Sets Guide"
Cohesion: 0.15
Nodes (13): 10. projects.json fields, 1. Add the files, 2. Build the map, 3. Ask a question, 4. Check a doc set, 5. Code repos: add the code graph, 6. A small set may show no map, 7. Make the map better (+5 more)

### Community 86 - "Eval and training for a project"
Cohesion: 0.20
Nodes (10): Case format, Eval and training for a project, How to write good questions, Question index (optional), Replay: learn, then score later questions, Retrain: keep the better weights, Score the map, Suggest, review, save (+2 more)

### Community 87 - "run-all.ts"
Cohesion: 0.33
Nodes (8): Inventory, joinOut(), lastLine(), main(), ROOT, Status, statusOf(), summaryLine()

### Community 89 - "Agent Setup Guide"
Cohesion: 0.20
Nodes (10): Agent guide: running a gabriel step, Before step 1, Finish checklist, Full-project preset, Known errors and fixes, Run each skill, Save tokens: let scripts check, Setup, step by step (+2 more)

### Community 90 - "Steps"
Cohesion: 0.18
Nodes (20): Steps, Background run: `brain.ts` (prompt hook), Architecture, Data files, How the parts talk, One prompt, step by step, The parts, Where to look next (+12 more)

### Community 92 - "test-nn-rank.ts"
Cohesion: 0.07
Nodes (26): again, codeFile, codeWeights, data, docMember, docNames, docWeights, ensemble (+18 more)

### Community 93 - "Code Reranker"
Cohesion: 0.16
Nodes (16): Ranking, codeRankCache, envNumber(), rerankCode(), rerankers, rerankMap(), rerankPool(), rerankSets() (+8 more)

### Community 94 - "code-pairs.ts"
Cohesion: 0.27
Nodes (10): mulberry32(), anchorsOf(), areaOf(), codePairs(), PAST, ROLES, TEMPLATES, VERBS (+2 more)

### Community 95 - "real-pairs.ts"
Cohesion: 0.31
Nodes (9): TuneCase, casesFile(), Item, matchersOf(), normPath(), realPairs(), run(), targetFinder() (+1 more)

### Community 96 - "Privacy and Data Storage"
Cohesion: 0.25
Nodes (8): Deleting everything, For contributors: the privacy scan, Privacy, Prompt history: what is saved, Short version, What is downloaded, and when, What is stored, and where, What never leaves the machine

### Community 97 - "Rank Mistake Training Tests"
Cohesion: 0.12
Nodes (14): areaGroups, cases, file, fullWeight, groups, halfWeight, held, heldFold (+6 more)

### Community 100 - "test-code-desc.ts"
Cohesion: 0.25
Nodes (7): data, db, dir, insert, repo, root, target

### Community 101 - "Python Training Tests"
Cohesion: 0.12
Nodes (14): c, h, lb, mm, r, ROOT, s, TRAIN (+6 more)

### Community 102 - "test-replay.ts"
Cohesion: 0.12
Nodes (6): copyData(), Learner, replay(), resolveTargets(), Call, Case

### Community 103 - "Add Docs Command"
Cohesion: 0.20
Nodes (22): R33 A code graph must exist and match the docs, R39 No doc set inside the plugin cache, Relink (`--relink`), Steps, Setup and data moves, checkName(), insidePluginCache(), pathKey() (+14 more)

### Community 104 - "State Machines Guide"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: State machines (+5 more)

### Community 105 - "Business Events Guide"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: Business events (+5 more)

### Community 106 - "Rules Eval and Dedupe"
Cohesion: 0.10
Nodes (32): R04 Rules already in context are not repeated, Key decisions, CASES, home, PRIVATE_CASES, RuleCase, contextFile(), pluginRoot() (+24 more)

### Community 107 - "Business Rules Guide"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: Business rules (+5 more)

### Community 108 - "Audit Trails Guide"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: Audit trails (+5 more)

### Community 109 - "Notifications Guide"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: Notifications (+5 more)

### Community 110 - "Observability Guide"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: Workflow observability (+5 more)

### Community 111 - "Business Glossary Guide"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: Business glossary (+5 more)

### Community 112 - "Open Questions Guide"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: Open questions (+5 more)

### Community 113 - "Workflow Page Template"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: Workflow page template (+5 more)

### Community 114 - "Full Project Setup"
Cohesion: 0.17
Nodes (11): 1. Preflight (ask once, write nothing), 2. Graph, 2b. Graph passes: add the missing links (only when step 1 said yes), 3. Coverage: everything in the graph, 4. Docs, one at a time, 5. Register, 6. Eval, 7. Skills (+3 more)

### Community 115 - "test-brain.ts"
Cohesion: 0.12
Nodes (17): R38 Miss warning, Steps, isRepoCodeFile(), noteMiss(), touchedHook(), dims(), fake(), g (+9 more)

### Community 116 - "Doc Conventions Guide"
Cohesion: 0.15
Nodes (12): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, Guide: Shared documentation conventions, How to read this page (+4 more)

### Community 117 - "Documentation Index Guide"
Cohesion: 0.15
Nodes (12): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, Guide: Documentation index, How to read this page (+4 more)

### Community 118 - "Architecture Guide"
Cohesion: 0.15
Nodes (12): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, Guide: Architecture, How to read this page (+4 more)

### Community 119 - "Modules Guide"
Cohesion: 0.15
Nodes (12): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, Guide: Modules, How to read this page (+4 more)

### Community 120 - "Integration Events Guide"
Cohesion: 0.15
Nodes (12): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, Guide: Integration events, How to read this page (+4 more)

### Community 121 - "Authorization Guide"
Cohesion: 0.15
Nodes (12): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, Guide: Authorization, How to read this page (+4 more)

### Community 122 - "Gateway Routing Guide"
Cohesion: 0.15
Nodes (12): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, Guide: Gateway and routing, How to read this page (+4 more)

### Community 123 - "Frontend Guide"
Cohesion: 0.15
Nodes (12): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, Guide: Frontend, How to read this page (+4 more)

### Community 124 - "Deployment Guide"
Cohesion: 0.15
Nodes (12): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, Guide: Deployment, How to read this page (+4 more)

### Community 125 - "Dev Workflow Guide"
Cohesion: 0.15
Nodes (12): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, Guide: Development workflow, How to read this page (+4 more)

### Community 126 - "Code Catalog Guide"
Cohesion: 0.15
Nodes (12): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, Guide: Code catalog guide, How to read this page (+4 more)

### Community 127 - "Coding Checklist Guide"
Cohesion: 0.15
Nodes (12): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, Guide: Coding checklist, How to read this page (+4 more)

### Community 128 - "Improvements Guide"
Cohesion: 0.15
Nodes (12): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, Guide: Improvements, How to read this page (+4 more)

### Community 129 - "Known Bugs Guide"
Cohesion: 0.15
Nodes (12): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, Guide: Known bugs, How to read this page (+4 more)

### Community 130 - "Verification Log Guide"
Cohesion: 0.15
Nodes (12): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, Guide: Verification log, How to read this page (+4 more)

### Community 131 - "embed.ts"
Cohesion: 0.32
Nodes (11): refreshInBackground(), ehash(), embedders, EmbedNode, embedNodes(), embedText(), readVectors(), vecFile() (+3 more)

### Community 132 - "test-repo.ts"
Cohesion: 0.20
Nodes (6): Meaning and the project map, commitsSince(), graphDrift(), lastCommitTime(), Item, tmp

### Community 133 - "Workflows"
Cohesion: 0.18
Nodes (11): 10. Migration from the old brain folder, 1. Install and first setup, 2. One prompt, 3. Learning from use, 4. Building a map, 5. Add docs later, 6. Measure and retrain, 7. Fine-tune the meaning model (optional) (+3 more)

### Community 134 - "section-cue.ts"
Cohesion: 0.48
Nodes (6): cueOf(), CUES, cueSwap(), Item, lastHeading(), sectionCue()

### Community 135 - "export-onnx.ts"
Cohesion: 0.40
Nodes (4): exportOnnx(), SCRIPT, TOKEN_FILES, venvPython()

### Community 136 - "test-privacy-learn.ts"
Cohesion: 0.40
Nodes (5): check(), home, main(), root, tmp

### Community 137 - "replay.ts"
Cohesion: 0.18
Nodes (11): Ctx, LearnerOpts, LEARNERS, LRes, makeDqLearner(), makeLinksLearner(), makeMemoryLearner(), NodeRow (+3 more)

### Community 138 - "Source Folder Layout"
Cohesion: 0.29
Nodes (7): cli/, core/, hosts/, learn/, map/, src, tune/

### Community 139 - "Create Plan Skill"
Cohesion: 0.33
Nodes (5): Ground the plan, If you offer to run the plan, Plan a change, Write the plan, Writing

### Community 140 - "Execute Task Skill"
Cohesion: 0.33
Nodes (5): Choose the writer, Execute a change, Ground first, Work and verify, Writing

### Community 141 - "Close Out Plan Skill"
Cohesion: 0.40
Nodes (4): Check each step, Close out a plan, Ground the audit, Writing

### Community 142 - "Debug Bug Skill"
Cohesion: 0.40
Nodes (4): Debug a bug, Fix and check, Trace the behavior, Writing

### Community 143 - "Review PR Skill"
Cohesion: 0.40
Nodes (4): Ground the review, Report, Review a change, Writing

### Community 144 - "Update Docs Skill"
Cohesion: 0.40
Nodes (4): Ground the change, Refresh and check, Update project docs, Writing

### Community 146 - "Status View"
Cohesion: 0.38
Nodes (5): statusBlock(), StatusView, MapStatus, built, gone

### Community 147 - "scoreNet"
Cohesion: 0.67
Nodes (3): isEnsemble(), scoreNet(), toJSON()

### Community 148 - "Code Ranking Tests"
Cohesion: 0.25
Nodes (5): data, home, Ranked, root, tmp

### Community 149 - "How matching works"
Cohesion: 0.22
Nodes (9): Dedupe, How matching works, Learning, Learning from mistakes, Map build, Prompt history, Question index (optional), Routing and fallback (+1 more)

### Community 150 - "Project Skills Generator"
Cohesion: 0.36
Nodes (7): fill(), main(), Opts, parse(), printUndo(), VALUE_KEYS, ValueKey

### Community 151 - "code-kind.ts"
Cohesion: 0.27
Nodes (11): Asked class type, R43 Controller of a shown handler, R44 Class that a shown doc section names, areaOf(), askedKinds(), CodeKind, coreKey(), kindOf() (+3 more)

### Community 152 - "eval-rerank.ts"
Cohesion: 0.26
Nodes (10): judge(), judgeRendered(), showsProject(), argv, Cand, main(), opt(), getEmbedder() (+2 more)

### Community 153 - "Mermaid Rendering Tests"
Cohesion: 0.14
Nodes (7): main(), dom, g, mdFiles(), require, ROOT, SKIP

### Community 154 - "test-hook-fresh.ts"
Cohesion: 0.22
Nodes (6): brain, cwd, dataDir, env, home, tmp

### Community 155 - "test-full-project.ts"
Cohesion: 0.25
Nodes (4): Manifest, base, root, walk()

### Community 156 - "Refresh Docs Workflow"
Cohesion: 0.33
Nodes (6): Diagram, Result, Rules and states, Steps, Trigger, W07 Refresh docs

### Community 158 - "One Prompt Workflow"
Cohesion: 0.50
Nodes (4): Diagram, Result, Rules and states, W01 One prompt

### Community 160 - "Add Docs Workflow"
Cohesion: 0.40
Nodes (5): Diagram, Result, Rules and states, Trigger, W03 Add docs

### Community 161 - "test-tune-rerank.ts"
Cohesion: 0.29
Nodes (4): env, ROOT, tmp, TUNE_DIR

### Community 164 - "Code Docs Layout"
Cohesion: 0.33
Nodes (6): Check, Doc layout for a code base, Folders, Index (`docs/README.md`), Keep it lean, Workflow page

### Community 165 - "W02 First setup and onboarding"
Cohesion: 0.33
Nodes (6): Diagram, Result, Rules and states, Steps, Trigger, W02 First setup and onboarding

### Community 166 - "Business Docs Index"
Cohesion: 0.50
Nodes (4): gabriel: business docs, Which doc?, Who uses it, Workflows

### Community 167 - "RAG Pipeline Architecture"
Cohesion: 0.33
Nodes (6): Architecture, Gabriel as a RAG pipeline, How a prompt is handled, Related, The two parts, Where the detail is

### Community 169 - "Domain Map"
Cohesion: 0.67
Nodes (3): 01 Domain map, Data on disk, Where the parts meet

### Community 170 - "State Machines"
Cohesion: 0.67
Nodes (3): 03 State machines, Doc-set map, Learned link

### Community 171 - "Repo Docs Index"
Cohesion: 0.67
Nodes (3): gabriel repo docs, How the docs connect, Which doc?

### Community 172 - "W05 Learning from use"
Cohesion: 0.40
Nodes (5): Diagram, Result, Rules and states, Trigger, W05 Learning from use

### Community 173 - "code-text.ts"
Cohesion: 0.27
Nodes (9): codeDesc, commentOf(), descriptions(), docComment(), fileLines(), LineCache, richText(), ROLE_FOLDER (+1 more)

### Community 174 - "Docs index"
Cohesion: 0.67
Nodes (3): Docs index, How the docs connect, Which doc?

## Ambiguous Edges - Review These
- `Retrain keep rule (0.3.0 entry)` → `No-name retrain always keeps (earlier 0.3.0 entry)`  [AMBIGUOUS]
  CHANGELOG.md · relation: conceptually_related_to

## Knowledge Gaps
- **15 isolated node(s):** `node`, `tune-embeddings skill`, `update skill`, `src/tune/requirements.txt (tune Python packages)`, `Graph your code, then write its docs` (+10 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1463 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **11 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `@huggingface/transformers` connect `Package Dependencies and Lint` to `eval-rerank.ts`, `Secret Hiding and Wide Tests`?**
  _High betweenness centrality (0.027) - this node is a cross-community bridge._
- **What connects `node`, `tune-embeddings skill`, `update skill` to the rest of the system?**
  _15 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `tune.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05552617662612375 - nodes in this community are weakly interconnected._
- **Why does `How matching works` connect `How matching works` to `search`, `Code Reranker`, `Technical Docs Index`, `brain.ts`?**
  _High betweenness centrality (0.016) - this node is a cross-community bridge._
- **Should `search.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.05990338164251208 - nodes in this community are weakly interconnected._
- **Why does `Steps` connect `Add Docs Command` to `Add Docs Workflow`, `paths.ts`?**
  _High betweenness centrality (0.016) - this node is a cross-community bridge._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `Retrain keep rule (0.3.0 entry)` and `No-name retrain always keeps (earlier 0.3.0 entry)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._