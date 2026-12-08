# Graph Report - gabriel-plugin  (2026-12-08)

## Corpus Check
- 249 files · ~231,003 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 2)

## Summary
- 2656 nodes · 5738 edges · 158 communities (145 shown, 13 thin omitted)
- Extraction: 91% EXTRACTED · 9% INFERRED · 0% AMBIGUOUS · INFERRED: 505 edges (avg confidence: 0.94)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `805cd048`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Meaning Model Fine-Tuning
- search.ts
- mk-learn.ts
- Setup and Skills
- Neural Ranking Network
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
- Eval Case Suggestions
- CI Test Workflow
- Code Descriptions and SQLite
- search-code.ts
- dq.ts
- Paths and Corpus Building
- Host Setup Tests
- shared.ts
- Tune Tests
- test-gate.ts
- migrate-data.ts
- Host Tests
- check-public.ts
- graphdb.ts
- build.ts
- test-brain.ts
- Doc Link Checker
- Entry and hooks
- eval-model.ts
- Fresh Hook Tests
- Technical Docs Index
- TypeScript Config
- Troubleshooting Guide
- MCP Server Tests
- Public Check Tests
- Meaning and the project map
- Doc Folder Registration
- Quick Start and Skills
- Secret Hiding and Wide Tests
- Business Rules and Maps
- Projects Config Tests
- Exact Code Lines Format
- Session Doc Set Pinning
- CI and Release Notes
- MCP Server
- errMessage
- test-migrate.ts
- ONNX Model Export
- test-section-cue.ts
- ref_node_fs
- test-tune-pairs.ts
- Plugin Cache Tests
- export-pairs.ts
- test-learn-dq.ts
- format.ts
- Tips and Claim Checks
- measure-hook.ts
- The hook
- Domain Map Guide
- Map Reading Skill
- codeText
- Key Ideas and Lint Tests
- Actors Guide
- Value Stream Guide
- Business Docs Index
- Coverage Report Tests
- Makillez Eval Results
- Python Rerank Model Export
- Setup, Hosts and Migration
- Graph Passes Guide
- Manifest and Undo
- Project Coverage Check
- Technical docs
- Default Working Rules
- Meaning Model Tuning Docs
- rerank-pairs.ts
- test-layout.ts
- memory.ts
- Adding Doc Sets Guide
- searchAll
- run-all.ts
- jsdom Type Declarations
- Agent Setup Guide
- brain.ts
- MCP Server Config
- test-version.ts
- Code Reranker
- W06 Eval and retrain
- real-pairs.ts
- Privacy and Data Storage
- Rank Mistake Training Tests
- scripts
- check-question-overlap.ts
- Python Training Tests
- test-paths.ts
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
- MapApi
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
- Learner
- @huggingface/transformers
- test-specificity.ts
- Full Project Setup Tests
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
- Code Ranking Tests
- Project Skills Generator
- Mermaid Rendering Tests
- Refresh Docs Workflow
- One Prompt Workflow
- Add Docs Workflow
- Other Hosts Workflow
- Code Docs Layout
- Business Docs Index
- RAG Pipeline Architecture
- Domain Map
- State Machines
- Repo Docs Index

## God Nodes (most connected - your core abstractions)
1. `Meaning and the project map` - 93 edges
2. `getProject()` - 52 edges
3. `isObj()` - 49 edges
4. `Entry and hooks` - 40 edges
5. `txt()` - 33 edges
6. `search()` - 33 edges
7. `build()` - 32 edges
8. `dbFile()` - 32 edges
9. `getEmbedder()` - 29 edges
10. `addDocs()` - 28 edges

## Surprising Connections (you probably didn't know these)
- `R18 Background builds: one at a time, checked each minute` --references--> `refreshMapInBackground()`  [INFERRED]
  docs/dev/business/02-business-rules.md → src/brain.ts
- `One prompt, step by step` --references--> `gather()`  [INFERRED]
  docs/dev/technical/01-architecture.md → src/brain.ts
- `Learning from mistakes` --references--> `isAgentPrompt()`  [INFERRED]
  docs/dev/technical/05-matching.md → src/learn/mk-learn.ts
- `R17 The old map serves until the new one is ready` --references--> `integrate()`  [INFERRED]
  docs/dev/business/02-business-rules.md → src/map/build.ts
- `Learned link` --references--> `integrate()`  [INFERRED]
  docs/dev/business/03-state-machines.md → src/map/build.ts

## Import Cycles
- 2-file cycle: `src/learn/memory.ts -> src/learn/mk-learn.ts -> src/learn/memory.ts`
- 3-file cycle: `src/learn/memory.ts -> src/map/dq.ts -> src/learn/mk-learn.ts -> src/learn/memory.ts`
- 3-file cycle: `src/learn/mk-learn.ts -> src/map/search-code.ts -> src/map/dq.ts -> src/learn/mk-learn.ts`

## Communities (158 total, 13 thin omitted)

### Community 0 - "Meaning Model Fine-Tuning"
Cohesion: 0.09
Nodes (44): R27 Model tune keeps the tuned model only when it wins, 7. Fine-tune the meaning model (optional), tune-embeddings skill, ask(), bar(), capture(), caseFilesOf(), copyIfThere() (+36 more)

### Community 1 - "search.ts"
Cohesion: 0.07
Nodes (40): R08 Map block: at most 6 doc hits and 6 code hits, 2200 characters, R41 Code meaning seeds (opt-in), R42 Full-project preset, Warnings, Firing: the spreading search, Open gaps, 6. Measure and retrain, sync() (+32 more)

### Community 2 - "mk-learn.ts"
Cohesion: 0.11
Nodes (24): R23 A learned link needs two confirmations and fades, effective(), fileTargets(), Home, isAgentPrompt(), learnReset(), listMistakes(), mapFile() (+16 more)

### Community 3 - "Setup and Skills"
Cohesion: 0.09
Nodes (27): add-docs skill, setup skill, update skill, OPT_IN, SUPPORTED, ADD_SKIP, CODE_EXT, dirBytes() (+19 more)

### Community 4 - "Neural Ranking Network"
Cohesion: 0.05
Nodes (59): add(), at(), Cache, createNet(), EnsembleJSON, EpochRecord, forward(), fromJSON() (+51 more)

### Community 5 - "Train Tests"
Cohesion: 0.14
Nodes (10): Strict, base, cli(), CORPUS, DATA, EMPTY, env, HOME (+2 more)

### Community 6 - "Package Dependencies and Lint"
Cohesion: 0.08
Nodes (32): description, devDependencies, dompurify@^3.4.17, eslint@^9.17.0, @eslint/js@^9.17.0, globals@^15.14.0, jiti@^2.7.0, jsdom@^25.0.1 (+24 more)

### Community 7 - "Dev Workflow and Extraction"
Cohesion: 0.07
Nodes (49): Add a doc format, Add a tip, Dev workflow, Install, Lint, Mermaid and privacy checks, Plugin cache note, Rebuild a map by hand, Release (+41 more)

### Community 8 - "Host Adapters"
Cohesion: 0.14
Nodes (17): Hosts, ModeCtx, PATHS, ROOT, claude, codex, parse(), pathsFrom() (+9 more)

### Community 9 - "Update Tests"
Cohesion: 0.09
Nodes (19): casesFile, casesHash, data, docs, env, filler, fixtureA, home (+11 more)

### Community 10 - "eval-map.ts"
Cohesion: 0.05
Nodes (53): Case format, Eval and training for a project, How to write good questions, Question index (optional), Real training questions (`rerank-train-cases.json`), Replay: learn, then score later questions, Retrain: keep the better weights, Score the map (+45 more)

### Community 11 - "Workflow Tests"
Cohesion: 0.09
Nodes (18): BASE_ENV, BRAIN, CLAUDE_HOME, CODEX_HOME, DATA, Entry, ENV, HOME (+10 more)

### Community 12 - "test-add-docs.ts"
Cohesion: 0.06
Nodes (31): Hit, Trace, MapResult, MapNode, Neuron, ProjectsFile, SearchHit, SearchNeighbour (+23 more)

### Community 13 - "Setup Tests"
Cohesion: 0.11
Nodes (16): before, d2, d3, docs2, env, filler, home, r2 (+8 more)

### Community 14 - "Rank Model Training"
Cohesion: 0.12
Nodes (30): applyStd(), areaOf(), argv, assignMistakeAreas(), at(), Case, codeGroups(), fit() (+22 more)

### Community 15 - "Repo Files and Claims"
Cohesion: 0.16
Nodes (17): CODE_EXTS, FALLBACK_SKIP, listRepoFiles(), UNCHECKED_EXTS, walkSource(), buildIndex(), checkFile(), definedNames() (+9 more)

### Community 16 - "Eval Case Suggestions"
Cohesion: 0.13
Nodes (20): Diagram, Result, Rules and states, Steps, Trigger, User run: `setup.ts` `update()`, W04 Update and auto-add, Eval scripts (+12 more)

### Community 17 - "CI Test Workflow"
Cohesion: 0.10
Nodes (20): jobs, test, os, name, on, pull_request, push, permissions (+12 more)

### Community 18 - "Code Descriptions and SQLite"
Cohesion: 0.12
Nodes (20): Config, codeDesc, codeLabels(), LineCache, resetCodeDesc(), ROLE_FOLDER, GENERIC, nameCore() (+12 more)

### Community 19 - "search-code.ts"
Cohesion: 0.10
Nodes (12): Rank, addNeighbours(), ChainOpt, NbRow, nbRow(), nOrNull(), SearchOpts, Seed (+4 more)

### Community 20 - "dq.ts"
Cohesion: 0.22
Nodes (16): getEmbedder(), toVectors(), asList(), cache, cacheKey(), embedAll(), files(), Kind (+8 more)

### Community 21 - "Paths and Corpus Building"
Cohesion: 0.11
Nodes (36): Keeping maps current, R16 A doc set map is rebuilt when its sources change, R17 The old map serves until the new one is ready, R18 Background builds: one at a time, checked each minute, R19 New doc folders join only when they hold files, R20 Without projects.json, every folder with files is a doc set, R21 Folder names are short and plain, R22 add-docs refuses a used name or a huge folder (+28 more)

### Community 22 - "Host Setup Tests"
Cohesion: 0.08
Nodes (17): fakeEmbed(), files(), home, listOf(), main(), root, tmp, codexFile (+9 more)

### Community 23 - "shared.ts"
Cohesion: 0.09
Nodes (24): Ensemble, NetJSON, DocRow, LinearRank, NnHeader, NnRank, rankCache, canon() (+16 more)

### Community 24 - "Tune Tests"
Cohesion: 0.12
Nodes (11): base, BASE_SRC, BRAIN, CFG, DOCS, GDATA, HOME, MODEL_DIR (+3 more)

### Community 25 - "test-gate.ts"
Cohesion: 0.20
Nodes (10): BRAIN, DATA, gate(), home, node(), Out, prompt(), repo (+2 more)

### Community 26 - "migrate-data.ts"
Cohesion: 0.16
Nodes (15): Diagram, Result, Rules and states, Steps, Trigger, W02 First setup and onboarding, expand(), hashFile() (+7 more)

### Community 27 - "Host Tests"
Cohesion: 0.20
Nodes (9): baseEnv(), BRAIN, codexHome, data, fakeHome, ROOT, rulesDir, run() (+1 more)

### Community 28 - "check-public.ts"
Cohesion: 0.19
Nodes (16): DEFAULT_ROOT, escapeRe(), findWordsFile(), gitLines(), isSkipped(), kindsForLine(), listFiles(), loadWords() (+8 more)

### Community 29 - "graphdb.ts"
Cohesion: 0.17
Nodes (14): Architecture, Data flow, How the parts talk, Key decisions, One prompt, step by step, The parts, Where to look next, dbFile() (+6 more)

### Community 30 - "build.ts"
Cohesion: 0.08
Nodes (35): 4. Building a map, AUTO_SKIP, build(), Chunk, chunkDoc(), clean(), Doc, GLink (+27 more)

### Community 32 - "test-brain.ts"
Cohesion: 0.06
Nodes (39): R38 Miss warning, Steps, 3. Learning from use, isRepoCodeFile(), noteMiss(), touchedHook(), dims(), fake() (+31 more)

### Community 33 - "Doc Link Checker"
Cohesion: 0.15
Nodes (17): Block, checkFile(), codeBlockHits(), codeMask(), fenceBlocks(), headingSlugs(), Hit, lineNumberHits() (+9 more)

### Community 34 - "Entry and hooks"
Cohesion: 0.15
Nodes (25): Chain and session pin, R34 Two links away: code names, R35 Session pin, R40 Manual mode, Entry and hooks, Hint line, askedQuestion(), driftNote() (+17 more)

### Community 35 - "eval-model.ts"
Cohesion: 0.29
Nodes (10): Ask, askFile(), gate(), GateInput, isSearch(), markAsk(), okSid(), outsideProject() (+2 more)

### Community 36 - "Fresh Hook Tests"
Cohesion: 0.22
Nodes (6): brain, cwd, dataDir, env, home, tmp

### Community 37 - "Technical Docs Index"
Cohesion: 0.27
Nodes (4): CHANGELOG version history, Findings, Docs index, gabriel README

### Community 38 - "TypeScript Config"
Cohesion: 0.11
Nodes (18): compilerOptions, allowImportingTsExtensions, erasableSyntaxOnly, exactOptionalPropertyTypes, lib, module, moduleResolution, noEmit (+10 more)

### Community 39 - "Troubleshooting Guide"
Cohesion: 0.08
Nodes (24): A `⚠️` note says the code graph is behind, A PDF shows no text, Changes in the plugin folder are not used, `/gabriel:add-docs` stops with an error, `/gabriel:retrain` asks you to review cases, `GRAPH MISSING` in status, `graph not found` when a map is built, No code graph in the repo (+16 more)

### Community 40 - "MCP Server Tests"
Cohesion: 0.13
Nodes (13): bad, call, DATA, env, init, invalid, msgs, out (+5 more)

### Community 41 - "Public Check Tests"
Cohesion: 0.43
Nodes (7): J(), made, main(), makeTree(), mkTmp(), run(), SCRIPT

### Community 42 - "Meaning and the project map"
Cohesion: 0.18
Nodes (30): Meaning and the project map, 5. Add docs later, getProject(), projectNames(), forgetMistakes(), learnShow(), loadCodeRank(), codeFiles() (+22 more)

### Community 43 - "Doc Folder Registration"
Cohesion: 0.28
Nodes (9): migrateSets(), main(), parseArgs(), readJson(), run(), runNode(), step(), update() (+1 more)

### Community 44 - "Quick Start and Skills"
Cohesion: 0.22
Nodes (9): Graph your code, then write its docs, Quick start (5 minutes), Skills and commands table, Four refresh steps, refresh-docs skill, retrain skill, status skill, Next step per why line (+1 more)

### Community 45 - "Secret Hiding and Wide Tests"
Cohesion: 0.09
Nodes (35): The parts, R06 Prompt history hides secrets and has a size cap, FILL, FILL_S, FILL_T, MAY_HIT, REAL, RULES (+27 more)

### Community 46 - "Business Rules and Maps"
Cohesion: 0.13
Nodes (15): 02 Business rules, Code graph, Eval and tuning, Exact lines, Learning from use, R14 Old and expired memory notes, R15 Default preferences only without a preferences.md, R24 Learned links never start a search (+7 more)

### Community 47 - "Projects Config Tests"
Cohesion: 0.25
Nodes (6): dir, modulePath, P(), Projects, ps, runFresh()

### Community 48 - "Exact Code Lines Format"
Cohesion: 0.05
Nodes (48): R37 Drift warning, Diagram, Result, Rules and states, Trigger, W05 Learning from use, Dedupe, Files and data (+40 more)

### Community 50 - "CI and Release Notes"
Cohesion: 0.25
Nodes (8): CI workflow test.yml, Lint and test on Windows and Ubuntu, gabriel 0.3.0 release notes, Exact code and doc lines (0.3.0), learn-reset per doc set, Retrain keep rule (0.3.0 entry), No-name retrain always keeps (earlier 0.3.0 entry), Two links away code names (0.3.0)

### Community 51 - "MCP Server"
Cohesion: 0.21
Nodes (9): readText(), call(), chain, handle(), Msg, PROTOCOLS, rl, send() (+1 more)

### Community 52 - "errMessage"
Cohesion: 0.24
Nodes (7): errMessage(), esc(), pairs(), present(), readOr(), SKIP_DIRS, walk()

### Community 53 - "test-migrate.ts"
Cohesion: 0.29
Nodes (6): MOVES, listing(), RANK_TO, rankMove, sha(), tmp

### Community 54 - "ONNX Model Export"
Cohesion: 0.40
Nodes (4): exportOnnx(), SCRIPT, TOKEN_FILES, venvPython()

### Community 55 - "test-section-cue.ts"
Cohesion: 0.12
Nodes (18): cueOf(), CUES, cueSwap(), Item, lastHeading(), sectionCue(), actors, happy (+10 more)

### Community 56 - "ref_node_fs"
Cohesion: 0.13
Nodes (14): CaseFilter, Ext, gi, grid, home, judge(), Model, MODELS (+6 more)

### Community 57 - "test-tune-pairs.ts"
Cohesion: 0.12
Nodes (14): anchorsOf(), areaOf(), PAST, ROLES, TEMPLATES, VERBS, words(), base (+6 more)

### Community 58 - "Plugin Cache Tests"
Cohesion: 0.09
Nodes (18): block(), BRAIN, cacheHome, data, entry(), env, fixture, fmt() (+10 more)

### Community 59 - "export-pairs.ts"
Cohesion: 0.20
Nodes (12): loadProjects(), CASE_FILES, casesFile(), CODE_CASE_FILES, CodeRow, exportPairs(), PairOpts, projectsWithCases() (+4 more)

### Community 60 - "test-learn-dq.ts"
Cohesion: 0.31
Nodes (7): areaOf(), assignHalf(), HalfCase, main(), splitCases(), base, script

### Community 61 - "format.ts"
Cohesion: 0.19
Nodes (8): R36 Exact code lines, FNb, FNode, format(), FRes, Lim, line(), where()

### Community 62 - "Tips and Claim Checks"
Cohesion: 0.04
Nodes (46): SearchState, w(), CHECK, ROOT, data, db, dir, insert (+38 more)

### Community 63 - "measure-hook.ts"
Cohesion: 0.25
Nodes (7): GENERIC, HookOut, owner, ownFile, Prompt, rows, RUN

### Community 64 - "The hook"
Cohesion: 0.33
Nodes (6): R01 Hook never blocks a prompt, R02 Short and slash prompts get no context, R05 Rule lines with a secret are never stored, R07 An item is not sent twice in one session, The hook, isAutomated()

### Community 65 - "Domain Map Guide"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: Business domain map (+5 more)

### Community 67 - "codeText"
Cohesion: 0.18
Nodes (12): codeText(), c, cpairs, hard, mine, mp, mrows, out (+4 more)

### Community 68 - "Key Ideas and Lint Tests"
Cohesion: 0.06
Nodes (19): CHECK, ROOT, bin, r, ROOT, DATA, home, repo (+11 more)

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
Cohesion: 0.14
Nodes (14): All Makillez question files, 2026-11-30, Baseline, By area (strict), By question set, Compare, Eval results: Makillez, Held-out 150, 2026-12-02 (code network on), Model test: CodeRankEmbed and codesage-small-v2, 2026-11-23 (+6 more)

### Community 74 - "Python Rerank Model Export"
Cohesion: 0.06
Nodes (32): export_rerank(), __init__(), find_transformer_dir(), main(), __init__(), ce_keep(), keep(), ce_margins() (+24 more)

### Community 75 - "Setup, Hosts and Migration"
Cohesion: 0.14
Nodes (17): R30 Nothing leaves the machine after setup, R31 Host hook files change only with --apply, after a backup, R32 Old data is copied, never deleted, Setup and hosts, Add a host adapter, 10. Owner migration from the old brain folder, 1. Install and first setup, 8. Other agent hosts (+9 more)

### Community 76 - "Graph Passes Guide"
Cohesion: 0.14
Nodes (14): 1. What the AST graph misses, 2. The build order, 3. Rules for every pass, 4.1 Event pass (text scan, no compiler), 4.2 Compiler pass (Roslyn for C#), 4.3 Route bridge and TS pass (frontend to backend), 4.4 Tidy pass, 4. The passes in detail (+6 more)

### Community 77 - "Manifest and Undo"
Cohesion: 0.39
Nodes (11): add(), cleanParents(), fileFor(), load(), ManifestItem, NewItem, open(), owns() (+3 more)

### Community 78 - "Project Coverage Check"
Cohesion: 0.16
Nodes (17): build(), catalogParts(), cell(), check(), Command, Coverage, DEFAULT_EXCLUDE, Ext (+9 more)

### Community 81 - "Meaning Model Tuning Docs"
Cohesion: 0.18
Nodes (11): Class descriptions (code-desc.json), Limits, Privacy, Run it, Scores run on a copy, The keep rule, Tuning the meaning model (optional), What it does (+3 more)

### Community 82 - "rerank-pairs.ts"
Cohesion: 0.17
Nodes (23): Tuning and ranking, mulberry32(), reason(), codePairs(), caseQuestionSkip(), seededShuffle(), areaOf(), camel() (+15 more)

### Community 83 - "test-layout.ts"
Cohesion: 0.22
Nodes (5): RUN_ON_LOAD, files(), root, src, temps

### Community 84 - "memory.ts"
Cohesion: 0.26
Nodes (11): Keep and rollback, embedModel(), buildMemory(), cache, enabled(), indexFiles(), load(), MemoryIndex (+3 more)

### Community 85 - "Adding Doc Sets Guide"
Cohesion: 0.18
Nodes (11): 10. projects.json fields, 1. Add the files, 2. Build the map, 3. Ask a question, 4. Check a doc set, 5. Code repos: add the code graph, 6. A very small set may show no map, 7. Make the map better (+3 more)

### Community 86 - "searchAll"
Cohesion: 0.27
Nodes (11): R09 One doc set leads; a close second gets a short block, R10 General docs answer only when no doc set does, R11 Session gate (opt-in), R12 A named doc set gets the prompt first, R13 A map is a lead, not proof, The map, cwdProject(), hadMap() (+3 more)

### Community 87 - "run-all.ts"
Cohesion: 0.31
Nodes (9): Run the tests, Inventory, joinOut(), lastLine(), main(), ROOT, Status, statusOf() (+1 more)

### Community 89 - "Agent Setup Guide"
Cohesion: 0.20
Nodes (10): AGENT GUIDE: read this before you run a gabriel step, Before step 1, Finish checklist, `/gabriel:setup --full-project`, `/gabriel:setup`, step by step, Known errors and fixes, Run each skill, Save tokens: let scripts check (+2 more)

### Community 90 - "brain.ts"
Cohesion: 0.08
Nodes (49): R03 Rules block: at most 6 rules and 2400 characters, Steps, Background run: `brain.ts` (prompt hook), 2. One prompt, buildNote(), capText(), contextArgs(), contextText() (+41 more)

### Community 92 - "test-version.ts"
Cohesion: 0.29
Nodes (6): Manifest, market, pkg, plugin, read(), ROOT

### Community 93 - "Code Reranker"
Cohesion: 0.16
Nodes (16): Ranking, codeRankCache, envNumber(), rerankCode(), rerankers, rerankMap(), rerankPool(), rerankSets() (+8 more)

### Community 94 - "W06 Eval and retrain"
Cohesion: 0.33
Nodes (6): Diagram, Result, Rules and states, Steps, Trigger, W06 Eval and retrain

### Community 95 - "real-pairs.ts"
Cohesion: 0.13
Nodes (18): readCases(), casesFile(), Item, matchersOf(), normPath(), realPairs(), run(), targetFinder() (+10 more)

### Community 96 - "Privacy and Data Storage"
Cohesion: 0.25
Nodes (8): Deleting everything, For contributors: the privacy scan, Privacy, Prompt history: what is saved, Short version, What is downloaded, and when, What is stored, and where, What never leaves the machine

### Community 97 - "Rank Mistake Training Tests"
Cohesion: 0.12
Nodes (14): areaGroups, cases, file, fullWeight, groups, halfWeight, held, heldFold (+6 more)

### Community 99 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, lint, prepack, privacy, test, typecheck

### Community 100 - "check-question-overlap.ts"
Cohesion: 0.47
Nodes (3): cosine(), vec, overlap()

### Community 101 - "Python Training Tests"
Cohesion: 0.22
Nodes (8): c, h, lb, mm, r, ROOT, s, TRAIN

### Community 102 - "test-paths.ts"
Cohesion: 0.33
Nodes (4): old, p, Paths, tmpHome

### Community 103 - "Add Docs Command"
Cohesion: 0.23
Nodes (18): R33 A code graph must exist and match the docs, R39 No doc set inside the plugin cache, Relink (`--relink`), Steps, Setup and data moves, insidePluginCache(), addDocs(), buildMap() (+10 more)

### Community 104 - "State Machines Guide"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: State machines (+5 more)

### Community 105 - "Business Events Guide"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: Business events (+5 more)

### Community 106 - "Rules Eval and Dedupe"
Cohesion: 0.12
Nodes (31): R04 Rules already in context are not repeated, Rules graph, CASES, home, PRIVATE_CASES, RuleCase, searchFull(), addPrivateThesaurus() (+23 more)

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

### Community 132 - "@huggingface/transformers"
Cohesion: 0.50
Nodes (4): dependencies, @huggingface/transformers@4.3.2, @huggingface/transformers, getReranker()

### Community 134 - "Full Project Setup Tests"
Cohesion: 0.25
Nodes (4): Manifest, base, root, walk()

### Community 137 - "replay.ts"
Cohesion: 0.10
Nodes (16): copyData(), Ctx, LearnerOpts, LEARNERS, LRes, makeDqLearner(), makeLinksLearner(), makeMemoryLearner() (+8 more)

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

### Community 148 - "Code Ranking Tests"
Cohesion: 0.25
Nodes (5): data, home, Ranked, root, tmp

### Community 150 - "Project Skills Generator"
Cohesion: 0.36
Nodes (7): fill(), main(), Opts, parse(), printUndo(), VALUE_KEYS, ValueKey

### Community 153 - "Mermaid Rendering Tests"
Cohesion: 0.20
Nodes (6): dom, g, mdFiles(), require, ROOT, SKIP

### Community 156 - "Refresh Docs Workflow"
Cohesion: 0.33
Nodes (6): Diagram, Result, Rules and states, Steps, Trigger, W07 Refresh docs

### Community 158 - "One Prompt Workflow"
Cohesion: 0.40
Nodes (5): Diagram, Result, Rules and states, Trigger, W01 One prompt

### Community 160 - "Add Docs Workflow"
Cohesion: 0.40
Nodes (5): Diagram, Result, Rules and states, Trigger, W03 Add docs

### Community 163 - "Other Hosts Workflow"
Cohesion: 0.33
Nodes (6): Diagram, Result, Rules and states, Steps, Trigger, W08 Other hosts

### Community 164 - "Code Docs Layout"
Cohesion: 0.40
Nodes (5): Doc layout for a code base, Folders, Index (`docs/README.md`), Keep it lean, Workflow page

### Community 166 - "Business Docs Index"
Cohesion: 0.50
Nodes (4): gabriel: business docs, Which doc?, Who uses it, Workflows

### Community 167 - "RAG Pipeline Architecture"
Cohesion: 0.40
Nodes (5): Architecture, gabriel as a RAG pipeline, How a prompt is handled, Related, Where the detail is

### Community 169 - "Domain Map"
Cohesion: 0.67
Nodes (3): 01 Domain map, Data on disk, Where the parts meet

### Community 170 - "State Machines"
Cohesion: 0.67
Nodes (3): 03 State machines, Doc-set map, Learned link

### Community 171 - "Repo Docs Index"
Cohesion: 0.67
Nodes (3): gabriel repo docs, How the docs connect, Which doc?

## Ambiguous Edges - Review These
- `Retrain keep rule (0.3.0 entry)` → `No-name retrain always keeps (earlier 0.3.0 entry)`  [AMBIGUOUS]
  CHANGELOG.md · relation: conceptually_related_to

## Knowledge Gaps
- **15 isolated node(s):** `node`, `tune-embeddings skill`, `update skill`, `src/tune/requirements.txt (tune Python packages)`, `Graph your code, then write its docs` (+10 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1437 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **13 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Modules` connect `Eval Case Suggestions` to `Entry and hooks`, `Technical Docs Index`, `Add Docs Command`, `Host Adapters`, `Meaning and the project map`, `rerank-pairs.ts`, `Paths and Corpus Building`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Are the 92 inferred relationships involving `Meaning and the project map` (e.g. with `mapFor()` and `ehash()`) actually correct?**
  _`Meaning and the project map` has 92 INFERRED edges - model-reasoned connections that need verification._
- **What connects `node`, `tune-embeddings skill`, `update skill` to the rest of the system?**
  _15 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Meaning Model Fine-Tuning` be split into smaller, more focused modules?**
  _Cohesion score 0.08888888888888889 - nodes in this community are weakly interconnected._
- **Why does `Meaning and the project map` connect `Meaning and the project map` to `search.ts`, `mk-learn.ts`, `Neural Ranking Network`, `@huggingface/transformers`, `Dev Workflow and Extraction`, `Eval Case Suggestions`, `Code Descriptions and SQLite`, `search-code.ts`, `dq.ts`, `Paths and Corpus Building`, `shared.ts`, `build.ts`, `Exact Code Lines Format`, `format.ts`, `codeText`, `memory.ts`, `searchAll`, `brain.ts`, `Code Reranker`?**
  _High betweenness centrality (0.024) - this node is a cross-community bridge._
- **Should `search.ts` be split into smaller, more focused modules?**
  _Cohesion score 0.06586538461538462 - nodes in this community are weakly interconnected._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `Retrain keep rule (0.3.0 entry)` and `No-name retrain always keeps (earlier 0.3.0 entry)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._