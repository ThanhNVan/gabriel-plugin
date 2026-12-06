# Graph Report - gabriel-plugin  (2026-12-06)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 2572 nodes · 5626 edges · 161 communities (151 shown, 10 thin omitted)
- Extraction: 91% EXTRACTED · 9% INFERRED · 0% AMBIGUOUS · INFERRED: 491 edges (avg confidence: 0.94)
- Token cost: 120,733 input · 2,046 output

## Graph Freshness
- Built from commit: `2066f4fd`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Meaning Model Fine-Tuning
- Map Search Engine
- Case Split Halves
- Setup and Skills
- Neural Ranking Network
- Train Tests
- Package Dependencies and Lint
- Dev Workflow and Extraction
- Host Adapters
- Update Tests
- Map Eval Script
- Workflow Tests
- Add-Docs Tests
- Setup Tests
- Rank Model Training
- Repo Files and Claims
- Eval Case Suggestions
- CI Test Workflow
- Code Descriptions and SQLite
- Code Search and Spreading
- Embedding Cache and DQ
- Paths and Corpus Building
- Host Setup Tests
- Learned Links and Mistakes
- Tune Tests
- Eval and Retrain Workflow
- Data Migration
- Host Tests
- Public Leak Check
- Architecture and Graph DB
- Map Build and Chunking
- Brain Tests
- Doc Link Checker
- Prompt Hook Rules
- Embedding Model Evaluation
- Fresh Hook Tests
- Technical Docs Index
- TypeScript Config
- Troubleshooting Guide
- MCP Server Tests
- Public Check Tests
- Domain Types and Map Tests
- Doc Folder Registration
- Quick Start and Skills
- Secret Hiding and Wide Tests
- Business Rules and Maps
- Projects Config Tests
- Exact Code Lines Format
- Session Doc Set Pinning
- CI and Release Notes
- MCP Server
- Business Workflow Docs
- Rerank Evaluation
- ONNX Model Export
- Test Runner Script
- Memory Embedding Index
- Pull Tool Tests
- Plugin Cache Tests
- Code Description Tests
- Learn Doc Questions Tests
- Map API
- Tips and Claim Checks
- Version Consistency Tests
- Projects and Retraining
- Domain Map Guide
- Map Reading Skill
- Tune Case Files Tests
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
- Shared Matching Vocabulary
- Default Working Rules
- Meaning Model Tuning Docs
- Hard Negative Mining
- Hook Measurement and Entry
- Map Matching Rules
- Adding Doc Sets Guide
- Eval and Training Guide
- Background Embedding Refresh
- jsdom Type Declarations
- Agent Setup Guide
- Drift and Miss Warnings
- MCP Server Config
- Supported Hosts
- Code Reranker
- Rerank Tuning Tests
- Real Pairs Tuning Tests
- Privacy and Data Storage
- Rank Mistake Training Tests
- Python Training Tests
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
- Tips and Setup Hints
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
- Training Pair Export
- Replay Learners
- Memory Search Tests
- Full Project Setup Tests
- Rerank Pair Tests
- Learner Replay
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
- Privacy Learn Tests
- Project Skills Generator
- Code Pair Templates
- Mermaid Rendering Tests
- Eval Cases and Tests
- Refresh Docs Workflow
- One Prompt Workflow
- First Setup Workflow
- Add Docs Workflow
- Update and Auto-Add Workflow
- Other Hosts Workflow
- Code Docs Layout
- Business Docs Index
- RAG Pipeline Architecture
- Domain Map
- State Machines
- Repo Docs Index

## God Nodes (most connected - your core abstractions)
1. `Meaning and the project map` - 92 edges
2. `getProject()` - 50 edges
3. `isObj()` - 49 edges
4. `Entry and hooks` - 38 edges
5. `search()` - 34 edges
6. `txt()` - 32 edges
7. `dbFile()` - 32 edges
8. `main()` - 30 edges
9. `addDocs()` - 29 edges
10. `loadProjects()` - 29 edges

## Surprising Connections (you probably didn't know these)
- `R22 add-docs refuses a used name or a huge folder` --references--> `addDocs()`  [INFERRED]
  docs/dev/business/02-business-rules.md → src/setup.ts
- `1. Install and first setup` --references--> `addDocs()`  [INFERRED]
  docs/user/WORKFLOWS.md → src/setup.ts
- `Steps` --references--> `hostSetup()`  [INFERRED]
  docs/dev/business/workflows/W08-other-hosts.md → src/setup.ts
- `Rules and states` --references--> `graphName()`  [INFERRED]
  docs/dev/business/workflows/W08-other-hosts.md → src/core/rules.ts
- `One prompt, step by step` --references--> `gather()`  [INFERRED]
  docs/dev/technical/01-architecture.md → src/brain.ts

## Import Cycles
- 2-file cycle: `src/learn/memory.ts -> src/learn/mk-learn.ts -> src/learn/memory.ts`
- 3-file cycle: `src/learn/memory.ts -> src/map/dq.ts -> src/learn/mk-learn.ts -> src/learn/memory.ts`
- 3-file cycle: `src/learn/mk-learn.ts -> src/map/search-code.ts -> src/map/dq.ts -> src/learn/mk-learn.ts`

## Communities (161 total, 10 thin omitted)

### Community 0 - "Meaning Model Fine-Tuning"
Cohesion: 0.12
Nodes (33): 7. Fine-tune the meaning model (optional), tune-embeddings skill, modelsDir(), ask(), bar(), capture(), copyIfThere(), Count (+25 more)

### Community 1 - "Map Search Engine"
Cohesion: 0.06
Nodes (16): enabled(), addExactLines(), Seed, Trace, cwdProject(), expand(), gateAndNormalize(), GENERIC_SPEC (+8 more)

### Community 2 - "Case Split Halves"
Cohesion: 0.43
Nodes (4): areaOf(), HalfCase, main(), splitCases()

### Community 3 - "Setup and Skills"
Cohesion: 0.08
Nodes (31): add-docs skill, setup skill, update skill, OPT_IN, SUPPORTED, ADD_SKIP, CODE_EXT, codeHintName() (+23 more)

### Community 4 - "Neural Ranking Network"
Cohesion: 0.05
Nodes (59): add(), at(), Cache, createNet(), EnsembleJSON, EpochRecord, forward(), fromJSON() (+51 more)

### Community 5 - "Train Tests"
Cohesion: 0.18
Nodes (9): base, cli(), CORPUS, DATA, EMPTY, env, HOME, node() (+1 more)

### Community 6 - "Package Dependencies and Lint"
Cohesion: 0.06
Nodes (41): dependencies, @huggingface/transformers@4.3.2, description, devDependencies, dompurify@^3.4.17, eslint@^9.17.0, @eslint/js@^9.17.0, globals@^15.14.0 (+33 more)

### Community 7 - "Dev Workflow and Extraction"
Cohesion: 0.07
Nodes (49): Add a doc format, Add a tip, Dev workflow, Install, Lint, Mermaid and privacy checks, Plugin cache note, Rebuild a map by hand, Release (+41 more)

### Community 8 - "Host Adapters"
Cohesion: 0.16
Nodes (16): Hosts, ModeCtx, ROOT, claude, codex, parse(), pathsFrom(), readCommon() (+8 more)

### Community 9 - "Update Tests"
Cohesion: 0.09
Nodes (19): casesFile, casesHash, data, docs, env, filler, fixtureA, home (+11 more)

### Community 10 - "Map Eval Script"
Cohesion: 0.15
Nodes (21): argv, CaseOpts, chainArg, codeOpt, evalProject(), Exact, exactOf(), flag() (+13 more)

### Community 11 - "Workflow Tests"
Cohesion: 0.09
Nodes (18): BASE_ENV, BRAIN, CLAUDE_HOME, CODEX_HOME, DATA, Entry, ENV, HOME (+10 more)

### Community 12 - "Add-Docs Tests"
Cohesion: 0.12
Nodes (14): BRAIN, data, entry(), env, filler, fixture, graphJson, home (+6 more)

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
Cohesion: 0.23
Nodes (13): Eval scripts, How the skills connect, Modules, Plugin manifests and skills, Tools, Cover, covered(), esc() (+5 more)

### Community 17 - "CI Test Workflow"
Cohesion: 0.10
Nodes (20): jobs, test, os, name, on, pull_request, push, permissions (+12 more)

### Community 18 - "Code Descriptions and SQLite"
Cohesion: 0.12
Nodes (21): Config, codeDesc, codeLabels(), commentOf(), docComment(), fileLines(), LineCache, resetCodeDesc() (+13 more)

### Community 19 - "Code Search and Spreading"
Cohesion: 0.10
Nodes (28): R08 Map block: at most 6 doc hits and 6 code hits, 2200 characters, R41 Code meaning seeds (opt-in), Firing: the spreading search, Open gaps, load(), addNamedCode(), addNeighbours(), ChainOpt (+20 more)

### Community 20 - "Embedding Cache and DQ"
Cohesion: 0.21
Nodes (15): asList(), cache, cacheKey(), cosine(), embedAll(), files(), Kind, KIND_LIST (+7 more)

### Community 21 - "Paths and Corpus Building"
Cohesion: 0.15
Nodes (28): Rules graph and folders, main(), activeHost(), checkName(), contextFile(), dataDir(), defaultRuleFiles(), docsDir() (+20 more)

### Community 22 - "Host Setup Tests"
Cohesion: 0.11
Nodes (10): codexFile, env, geminiFile, home, HookCfg, originalHash, otherCodex, ROOT (+2 more)

### Community 23 - "Learned Links and Mistakes"
Cohesion: 0.13
Nodes (26): R23 A learned link needs two confirmations and fades, effective(), fileTargets(), Home, learnReset(), listMistakes(), mapFile(), Mistake (+18 more)

### Community 24 - "Tune Tests"
Cohesion: 0.12
Nodes (11): base, BASE_SRC, BRAIN, CFG, DOCS, GDATA, HOME, MODEL_DIR (+3 more)

### Community 25 - "Eval and Retrain Workflow"
Cohesion: 0.10
Nodes (21): Eval and tuning, R26 Retrain keeps new weights only when the strict score does not fall, R27 Model tune keeps the tuned model only when it wins, Diagram, Result, Rules and states, Steps, Trigger (+13 more)

### Community 26 - "Data Migration"
Cohesion: 0.18
Nodes (14): expand(), hashFile(), Log, migrate(), migrateSets(), MOVES, Pair, walk() (+6 more)

### Community 27 - "Host Tests"
Cohesion: 0.20
Nodes (9): baseEnv(), BRAIN, codexHome, data, fakeHome, ROOT, rulesDir, run() (+1 more)

### Community 28 - "Public Leak Check"
Cohesion: 0.19
Nodes (16): DEFAULT_ROOT, escapeRe(), findWordsFile(), gitLines(), isSkipped(), kindsForLine(), listFiles(), loadWords() (+8 more)

### Community 29 - "Architecture and Graph DB"
Cohesion: 0.17
Nodes (14): Architecture, Data flow, How the parts talk, One prompt, step by step, The parts, Where to look next, dbFile(), Home (+6 more)

### Community 30 - "Map Build and Chunking"
Cohesion: 0.12
Nodes (21): 4. Building a map, AUTO_SKIP, build(), Chunk, chunkDoc(), clean(), Doc, GLink (+13 more)

### Community 32 - "Brain Tests"
Cohesion: 0.06
Nodes (33): dims(), fake(), g, GraphFile, h1, h2, h3, h4 (+25 more)

### Community 33 - "Doc Link Checker"
Cohesion: 0.15
Nodes (17): Block, checkFile(), codeBlockHits(), codeMask(), fenceBlocks(), headingSlugs(), Hit, lineNumberHits() (+9 more)

### Community 34 - "Prompt Hook Rules"
Cohesion: 0.10
Nodes (38): Chain and session pin, R01 Hook never blocks a prompt, R02 Short and slash prompts get no context, R03 Rules block: at most 6 rules and 2400 characters, R05 Rule lines with a secret are never stored, R07 An item is not sent twice in one session, R34 Two links away: code names, R35 Session pin (+30 more)

### Community 35 - "Embedding Model Evaluation"
Cohesion: 0.22
Nodes (8): Ext, gi, grid, home, judge(), Model, MODELS, rx()

### Community 36 - "Fresh Hook Tests"
Cohesion: 0.22
Nodes (6): brain, cwd, dataDir, env, home, tmp

### Community 37 - "Technical Docs Index"
Cohesion: 0.23
Nodes (6): CHANGELOG version history, Findings, Technical docs, Where to start, Docs index, gabriel README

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

### Community 42 - "Domain Types and Map Tests"
Cohesion: 0.12
Nodes (16): Hit, MapResult, MapNode, Neuron, ProjectsFile, SearchHit, SearchNeighbour, SearchPoolItem (+8 more)

### Community 43 - "Doc Folder Registration"
Cohesion: 0.19
Nodes (14): R19 New doc folders join only when they hold files, R30 Nothing leaves the machine after setup, Relink (`--relink`), Steps, hasFiles(), fetchModel(), listDocFiles(), readJson() (+6 more)

### Community 44 - "Quick Start and Skills"
Cohesion: 0.22
Nodes (9): Graph your code, then write its docs, Quick start (5 minutes), Skills and commands table, Four refresh steps, refresh-docs skill, retrain skill, status skill, Next step per why line (+1 more)

### Community 45 - "Secret Hiding and Wide Tests"
Cohesion: 0.09
Nodes (30): R06 Prompt history hides secrets and has a size cap, FILL, FILL_S, FILL_T, MAY_HIT, REAL, RULES, T (+22 more)

### Community 46 - "Business Rules and Maps"
Cohesion: 0.12
Nodes (17): 02 Business rules, Code graph, Keeping maps current, Learning from use, R14 Old and expired memory notes, R15 Default preferences only without a preferences.md, R16 A doc set map is rebuilt when its sources change, R17 The old map serves until the new one is ready (+9 more)

### Community 47 - "Projects Config Tests"
Cohesion: 0.25
Nodes (6): dir, modulePath, P(), Projects, ps, runFresh()

### Community 48 - "Exact Code Lines Format"
Cohesion: 0.08
Nodes (30): Exact lines, R36 Exact code lines, R37 Drift warning, FNb, FNode, format(), FRes, Lim (+22 more)

### Community 50 - "CI and Release Notes"
Cohesion: 0.25
Nodes (8): CI workflow test.yml, Lint and test on Windows and Ubuntu, gabriel 0.3.0 release notes, Exact code and doc lines (0.3.0), learn-reset per doc set, Retrain keep rule (0.3.0 entry), No-name retrain always keeps (earlier 0.3.0 entry), Two links away code names (0.3.0)

### Community 51 - "MCP Server"
Cohesion: 0.19
Nodes (11): format(), readText(), searchText(), call(), chain, handle(), Msg, PROTOCOLS (+3 more)

### Community 52 - "Business Workflow Docs"
Cohesion: 0.08
Nodes (24): Diagram, Result, Rules and states, Trigger, W05 Learning from use, Dedupe, Files and data, How a prompt is handled (+16 more)

### Community 53 - "Rerank Evaluation"
Cohesion: 0.33
Nodes (7): judge(), judgeRendered(), showsProject(), argv, Cand, main(), opt()

### Community 54 - "ONNX Model Export"
Cohesion: 0.40
Nodes (4): exportOnnx(), SCRIPT, TOKEN_FILES, venvPython()

### Community 55 - "Test Runner Script"
Cohesion: 0.31
Nodes (9): Run the tests, Inventory, joinOut(), lastLine(), main(), ROOT, Status, statusOf() (+1 more)

### Community 56 - "Memory Embedding Index"
Cohesion: 0.31
Nodes (10): getEmbedder(), toVectors(), embedModel(), buildMemory(), cache, indexFiles(), load(), MemoryIndex (+2 more)

### Community 57 - "Pull Tool Tests"
Cohesion: 0.22
Nodes (6): DATA, home, repo, res, root, tmp

### Community 58 - "Plugin Cache Tests"
Cohesion: 0.09
Nodes (18): block(), BRAIN, cacheHome, data, entry(), env, fixture, fmt() (+10 more)

### Community 59 - "Code Description Tests"
Cohesion: 0.25
Nodes (7): data, db, dir, insert, repo, root, target

### Community 60 - "Learn Doc Questions Tests"
Cohesion: 0.36
Nodes (7): fakeEmbed(), files(), home, listOf(), main(), root, tmp

### Community 62 - "Tips and Claim Checks"
Cohesion: 0.05
Nodes (34): assignHalf(), TIPS, w(), CHECK, ROOT, CHECK, ROOT, DATA (+26 more)

### Community 63 - "Version Consistency Tests"
Cohesion: 0.29
Nodes (5): Manifest, market, pkg, plugin, ROOT

### Community 64 - "Projects and Retraining"
Cohesion: 0.12
Nodes (38): Meaning and the project map, 5. Add docs later, 6. Measure and retrain, getProject(), projectNames(), forgetMistakes(), learnShow(), Ensemble (+30 more)

### Community 65 - "Domain Map Guide"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: Business domain map (+5 more)

### Community 67 - "Tune Case Files Tests"
Cohesion: 0.40
Nodes (3): CASE_FILES, CODE_CASE_FILES, data

### Community 68 - "Key Ideas and Lint Tests"
Cohesion: 0.09
Nodes (13): KEY, ROOT, bin, r, ROOT, old, p, Paths (+5 more)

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
Cohesion: 0.15
Nodes (14): R31 Host hook files change only with --apply, after a backup, R32 Old data is copied, never deleted, Setup and hosts, Add a host adapter, 10. Owner migration from the old brain folder, 1. Install and first setup, 8. Other agent hosts, 9. Data and privacy (+6 more)

### Community 76 - "Graph Passes Guide"
Cohesion: 0.14
Nodes (14): 1. What the AST graph misses, 2. The build order, 3. Rules for every pass, 4.1 Event pass (text scan, no compiler), 4.2 Compiler pass (Roslyn for C#), 4.3 Route bridge and TS pass (frontend to backend), 4.4 Tidy pass, 4. The passes in detail (+6 more)

### Community 77 - "Manifest and Undo"
Cohesion: 0.39
Nodes (11): add(), cleanParents(), fileFor(), load(), ManifestItem, NewItem, open(), owns() (+3 more)

### Community 78 - "Project Coverage Check"
Cohesion: 0.16
Nodes (17): build(), catalogParts(), cell(), check(), Command, Coverage, DEFAULT_EXCLUDE, Ext (+9 more)

### Community 79 - "Shared Matching Vocabulary"
Cohesion: 0.14
Nodes (16): camel(), canon(), CHAIN_DEFAULT, CHAIN_ROLES, CHAIN_VERBS, CODE_FILLER, CODE_SYN, coreDoc() (+8 more)

### Community 81 - "Meaning Model Tuning Docs"
Cohesion: 0.17
Nodes (12): Class descriptions (code-desc.json), Keep and rollback, Limits, Privacy, Run it, Scores run on a copy, The keep rule, Tuning the meaning model (optional) (+4 more)

### Community 82 - "Hard Negative Mining"
Cohesion: 0.18
Nodes (18): mulberry32(), seededShuffle(), areaOf(), camel(), dirParts(), f32(), folderOf(), folderWords() (+10 more)

### Community 83 - "Hook Measurement and Entry"
Cohesion: 0.09
Nodes (14): GENERIC, HookOut, owner, ownFile, Prompt, rows, RUN, PATHS (+6 more)

### Community 84 - "Map Matching Rules"
Cohesion: 0.33
Nodes (9): R09 One doc set leads; a close second gets a short block, R10 General docs answer only when no doc set does, R11 Session gate (opt-in), R12 A named doc set gets the prompt first, R13 A map is a lead, not proof, The map, searchCase(), namedProjects() (+1 more)

### Community 85 - "Adding Doc Sets Guide"
Cohesion: 0.18
Nodes (11): 10. projects.json fields, 1. Add the files, 2. Build the map, 3. Ask a question, 4. Check a doc set, 5. Code repos: add the code graph, 6. A very small set may show no map, 7. Make the map better (+3 more)

### Community 86 - "Eval and Training Guide"
Cohesion: 0.18
Nodes (11): Case format, Eval and training for a project, How to write good questions, Question index (optional), Real training questions (`rerank-train-cases.json`), Replay: learn, then score later questions, Retrain: keep the better weights, Score the map (+3 more)

### Community 87 - "Background Embedding Refresh"
Cohesion: 0.27
Nodes (13): Background run: `brain.ts` (prompt hook), refreshInBackground(), refreshMapInBackground(), registerNewDocFolders(), ehash(), embedders, EmbedNode, embedNodes() (+5 more)

### Community 89 - "Agent Setup Guide"
Cohesion: 0.20
Nodes (10): AGENT GUIDE: read this before you run a gabriel step, Before step 1, Finish checklist, `/gabriel:setup --full-project`, `/gabriel:setup`, step by step, Known errors and fixes, Run each skill, Save tokens: let scripts check (+2 more)

### Community 90 - "Drift and Miss Warnings"
Cohesion: 0.11
Nodes (29): R38 Miss warning, Steps, Hint line, 3. Learning from use, contextArgs(), driftNote(), DriftSet, everyNth() (+21 more)

### Community 92 - "Supported Hosts"
Cohesion: 0.22
Nodes (9): Any other tool, Claude Code, Codex CLI, Gemini CLI, GitHub Copilot, Hosts, Pull tools (MCP), Shared data (+1 more)

### Community 93 - "Code Reranker"
Cohesion: 0.15
Nodes (16): codeRankCache, getReranker(), loadCodeRank(), rerankCode(), rerankers, rerankMap(), rerankPool(), rerankSets() (+8 more)

### Community 94 - "Rerank Tuning Tests"
Cohesion: 0.29
Nodes (4): env, ROOT, tmp, TUNE_DIR

### Community 95 - "Real Pairs Tuning Tests"
Cohesion: 0.18
Nodes (9): all, pool, r1, r2, r3, r4, r5, r6 (+1 more)

### Community 96 - "Privacy and Data Storage"
Cohesion: 0.25
Nodes (8): Deleting everything, For contributors: the privacy scan, Privacy, Prompt history: what is saved, Short version, What is downloaded, and when, What is stored, and where, What never leaves the machine

### Community 97 - "Rank Mistake Training Tests"
Cohesion: 0.11
Nodes (15): loadCases(), areaGroups, cases, file, fullWeight, groups, halfWeight, held (+7 more)

### Community 101 - "Python Training Tests"
Cohesion: 0.22
Nodes (8): c, h, lb, mm, r, ROOT, s, TRAIN

### Community 103 - "Add Docs Command"
Cohesion: 0.30
Nodes (16): R33 A code graph must exist and match the docs, R39 No doc set inside the plugin cache, Setup and data moves, insidePluginCache(), addDocs(), buildMap(), checkRepoArg(), expandHome() (+8 more)

### Community 104 - "State Machines Guide"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: State machines (+5 more)

### Community 105 - "Business Events Guide"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: Business events (+5 more)

### Community 106 - "Rules Eval and Dedupe"
Cohesion: 0.10
Nodes (26): R04 Rules already in context are not repeated, Key decisions, CASES, home, PRIVATE_CASES, RuleCase, addPrivateThesaurus(), blocks() (+18 more)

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

### Community 115 - "Tips and Setup Hints"
Cohesion: 0.23
Nodes (17): The parts, R28 One tip per session, R29 Setup hint until setup is done, Tips and hints, Steps, Rules graph, 2. One prompt, gather() (+9 more)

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

### Community 131 - "Training Pair Export"
Cohesion: 0.16
Nodes (23): privateDir(), loadProjects(), descriptions(), richText(), caseQuestionSkip(), casesFile(), CodeRow, exportPairs() (+15 more)

### Community 132 - "Replay Learners"
Cohesion: 0.18
Nodes (11): Ctx, LearnerOpts, LEARNERS, LRes, makeDqLearner(), makeLinksLearner(), makeMemoryLearner(), NodeRow (+3 more)

### Community 133 - "Memory Search Tests"
Cohesion: 0.25
Nodes (6): Rank, SearchOpts, SearchState, home, root, tmp

### Community 134 - "Full Project Setup Tests"
Cohesion: 0.25
Nodes (4): Manifest, base, root, walk()

### Community 135 - "Rerank Pair Tests"
Cohesion: 0.18
Nodes (12): codeText(), c, cpairs, hard, mine, mp, mrows, out (+4 more)

### Community 137 - "Learner Replay"
Cohesion: 0.12
Nodes (6): copyData(), Learner, replay(), resolveTargets(), Call, Case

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

### Community 149 - "Privacy Learn Tests"
Cohesion: 0.40
Nodes (5): check(), home, main(), root, tmp

### Community 150 - "Project Skills Generator"
Cohesion: 0.36
Nodes (7): fill(), main(), Opts, parse(), printUndo(), VALUE_KEYS, ValueKey

### Community 151 - "Code Pair Templates"
Cohesion: 0.13
Nodes (15): anchorsOf(), areaOf(), codePairs(), PAST, ROLES, TEMPLATES, VERBS, words() (+7 more)

### Community 153 - "Mermaid Rendering Tests"
Cohesion: 0.20
Nodes (6): dom, g, mdFiles(), require, ROOT, SKIP

### Community 154 - "Eval Cases and Tests"
Cohesion: 0.16
Nodes (11): CaseFilter, EvalCase, extra, judge, Loose, noiseOf, notMk, ranked (+3 more)

### Community 156 - "Refresh Docs Workflow"
Cohesion: 0.33
Nodes (6): Diagram, Result, Rules and states, Steps, Trigger, W07 Refresh docs

### Community 158 - "One Prompt Workflow"
Cohesion: 0.40
Nodes (5): Diagram, Result, Rules and states, Trigger, W01 One prompt

### Community 159 - "First Setup Workflow"
Cohesion: 0.33
Nodes (6): Diagram, Result, Rules and states, Steps, Trigger, W02 First setup and onboarding

### Community 160 - "Add Docs Workflow"
Cohesion: 0.40
Nodes (5): Diagram, Result, Rules and states, Trigger, W03 Add docs

### Community 161 - "Update and Auto-Add Workflow"
Cohesion: 0.29
Nodes (7): Diagram, Result, Rules and states, Steps, Trigger, User run: `setup.ts` `update()`, W04 Update and auto-add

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
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1400 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **10 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Modules` connect `Eval Case Suggestions` to `Projects and Retraining`, `Prompt Hook Rules`, `Technical Docs Index`, `Add Docs Command`, `Host Adapters`, `Paths and Corpus Building`, `Eval and Retrain Workflow`?**
  _High betweenness centrality (0.031) - this node is a cross-community bridge._
- **Are the 91 inferred relationships involving `Meaning and the project map` (e.g. with `mapFor()` and `ehash()`) actually correct?**
  _`Meaning and the project map` has 91 INFERRED edges - model-reasoned connections that need verification._
- **What connects `node`, `tune-embeddings skill`, `update skill` to the rest of the system?**
  _15 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Meaning Model Fine-Tuning` be split into smaller, more focused modules?**
  _Cohesion score 0.11586452762923351 - nodes in this community are weakly interconnected._
- **Why does `Meaning and the project map` connect `Projects and Retraining` to `Map Search Engine`, `Training Pair Export`, `Neural Ranking Network`, `Rerank Pair Tests`, `Dev Workflow and Extraction`, `Eval Case Suggestions`, `Code Descriptions and SQLite`, `Code Search and Spreading`, `Embedding Cache and DQ`, `Paths and Corpus Building`, `Learned Links and Mistakes`, `Map Build and Chunking`, `Prompt Hook Rules`, `Exact Code Lines Format`, `Memory Embedding Index`, `Shared Matching Vocabulary`, `Map Matching Rules`, `Background Embedding Refresh`, `Code Reranker`?**
  _High betweenness centrality (0.029) - this node is a cross-community bridge._
- **Should `Map Search Engine` be split into smaller, more focused modules?**
  _Cohesion score 0.05708245243128964 - nodes in this community are weakly interconnected._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `Retrain keep rule (0.3.0 entry)` and `No-name retrain always keeps (earlier 0.3.0 entry)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._