# Graph Report - gabriel-plugin  (2026-12-02)

## Corpus Check
- 212 files · ~200,705 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 2)

## Summary
- 2357 nodes · 4105 edges · 155 communities (138 shown, 17 thin omitted)
- Extraction: 93% EXTRACTED · 7% INFERRED · 0% AMBIGUOUS · INFERRED: 276 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `0d090c0b`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Embedding Tuning
- mk.js
- split-halves.js
- Host Setup and Install
- test-nn-rank.js
- retrain.js
- Lint and Dependencies
- extract.js
- Codex and Gemini Adapters
- test-update.js
- repo.js
- test-workflow.js
- test-add-docs.js
- test-setup.js
- history.js
- project-coverage.js
- suggest-cases.js
- CI Test Workflow
- code-desc.js
- test-brain.js
- dq.js
- Project Registry Paths
- Host Setup Tests
- train-rank.js
- test-tune.js
- wide-test.js
- test-migrate.js
- test-hosts.js
- check-public.js
- pin.js
- getProject
- test-history.js
- check-docs.js
- brain.js
- eval-model.js
- test-hook-fresh.js
- Map build
- measure-hook.js
- defaultProject
- test-tips.js
- test-check-public.js
- test-map.js
- test-tune-pairs.js
- retrain skill
- How a prompt is handled
- code-desc.js
- test-projects.js
- why skill
- R35 Session pin
- gabriel 0.3.0 release notes
- Exact Chain Eval Progress
- key-ideas.js
- eval-rerank.js
- export-onnx.js
- run-all.js
- test-embed-model.js
- eval-rules.js
- test-plugin-cache.js
- make-corpus.js
- test-check-docs.js
- test-paths.js
- test-memory.js
- test-version.js
- Learned Link Window
- Guide: Business domain map
- Documentation Set Guide
- Learning Map Integration
- Graph Stats Script
- Guide: Actors and audiences
- Guide: Value stream
- R36 Exact code lines
- test-coverage.js
- R33 A code graph must exist and match the docs
- ONNX Model Export
- paths.js
- Code docs layout
- Prompt history redaction
- Graph Enhancement Plan
- Default working rules (defaults/preferences.md)
- rerank-pairs.js
- Eval and retrain scripts (eval/eval-map.js, src/retrain.js)
- src/history.js (prompt history owner)
- src/mk.js (doc-set map owner)
- src/rules.js (rules graph owner)
- src/setup.js (setup owner)
- Similar earlier prompt
- Two links away (glossary term)
- Who uses gabriel (developer, doc owner, tuner)
- Data folder (GABRIEL_DATA)
- rerank.js
- Rerank Tuning Tests
- Real Pairs Tuning Data
- test-key-ideas.js
- test-train-rank-mistakes.js
- Eval results: Makillez
- test-check-claims.js
- test-graph-stats.js
- test-train-py.js
- test-tune-keep.js
- Map Build CLI
- Guide: State machines
- Guide: Business events
- rules.js
- Guide: Business rules
- Guide: Audit trails
- Guide: Notifications
- Guide: Workflow observability
- Guide: Business glossary
- Guide: Open questions
- Guide: Workflow page template
- manifest.js
- embed.js
- Guide: Shared documentation conventions
- Guide: Documentation index
- Guide: Architecture
- Guide: Modules
- Guide: Integration events
- Guide: Authorization
- Guide: Gateway and routing
- Guide: Frontend
- Guide: Deployment
- Guide: Development workflow
- Guide: Code catalog guide
- Guide: Coding checklist
- Guide: Improvements
- Guide: Known bugs
- Guide: Verification log
- export-pairs.js
- replay.js
- memory.js
- test-full-project.js
- test-tune-rerank-pairs.js
- ref_node_path
- test-replay.js
- defaultProject
- Plan a change
- Execute a change
- Close out a plan
- Debug a bug
- Review a change
- Update project docs
- coding-checklist/SKILL.md
- ref_node_assert
- real-pairs.js
- test-code-rank.js
- test-privacy-learn.js
- nn-rank.js
- code-pairs.js
- test-mistakes.js
- test-mermaid.js
- add-docs skill

## God Nodes (most connected - your core abstractions)
1. `search()` - 36 edges
2. `getProject()` - 36 edges
3. `build()` - 34 edges
4. `dbFile()` - 27 edges
5. `main()` - 27 edges
6. `loadProjects()` - 25 edges
7. `addDocs()` - 24 edges
8. `update()` - 22 edges
9. `dataDir()` - 22 edges
10. `main()` - 21 edges

## Surprising Connections (you probably didn't know these)
- `Rationale: never block a prompt (time limits, fail open)` --rationale_for--> `hook()`  [EXTRACTED]
  repo-docs/technical/01-architecture.md → src/brain.js
- `Run 2026-11-30 (current baseline)` --references--> `listDocs()`  [INFERRED]
  repo-docs/technical/04-eval-results.md → src/mk.js
- `build()` --references--> `mk.db (project map store)`  [EXTRACTED]
  src/mk.js → repo-docs/technical/01-architecture.md
- `2. Graph` --references--> `add()`  [INFERRED]
  skills/setup/full-project.md → src/manifest.js
- `Rationale: rebuild maps in background with locks, old map serves` --rationale_for--> `refreshMapInBackground()`  [EXTRACTED]
  repo-docs/technical/01-architecture.md → src/brain.js

## Import Cycles
- 3-file cycle: `src/dq.js -> src/mk.js -> src/memory.js -> src/dq.js`

## Hyperedges (group relationships)
- **Retrain keep rule** — repo_docs_business_02_business_rules_r26_retrain_keep, docs_eval_retrain_keep_rule, skills_retrain_skill_retrain, repo_docs_business_workflows_w06_eval_and_retrain_flow, repo_docs_technical_02_modules_src_retrain_js, changelog_retrain_guard [INFERRED 0.85]

## Communities (155 total, 17 thin omitted)

### Community 0 - "Embedding Tuning"
Cohesion: 0.06
Nodes (51): tune-embeddings skill, CASE_FILES, CODE_CASE_FILES, ask(), bar(), BRAIN, capture(), caseFilesOf() (+43 more)

### Community 1 - "mk.js"
Cohesion: 0.06
Nodes (54): addNamedCode(), addNeighbours(), AUTO_SKIP, camel(), canon(), CHAIN_DEFAULT, CHAIN_ROLES, CHAIN_VERBS (+46 more)

### Community 2 - "split-halves.js"
Cohesion: 0.31
Nodes (6): areaOf(), assignHalf(), crypto, fs, main(), splitCases()

### Community 3 - "Host Setup and Install"
Cohesion: 0.10
Nodes (29): update skill, ADD_SKIP, addGabriel(), CODE_EXT, dirBytes(), fetchModel(), findPython(), fs (+21 more)

### Community 4 - "test-nn-rank.js"
Cohesion: 0.07
Nodes (32): again, assert, checkGradient(), close(), codeFile, codeWeights, data, docMember (+24 more)

### Community 5 - "retrain.js"
Cohesion: 0.06
Nodes (28): casesFile, force, fs, keepNew(), kindAt, modelAt, os, P (+20 more)

### Community 6 - "Lint and Dependencies"
Cohesion: 0.07
Nodes (33): globals, js, dependencies, @huggingface/transformers@4.3.2, description, devDependencies, dompurify@^3.4.17, eslint@^9.17.0 (+25 more)

### Community 7 - "extract.js"
Cohesion: 0.08
Nodes (45): adocText(), delimited(), docxText(), elems(), ENT, extractText(), fs, htmlText() (+37 more)

### Community 8 - "Codex and Gemini Adapters"
Cohesion: 0.10
Nodes (20): Host adapter, W08 Other hosts, os, path, os, path, readTouched(), path (+12 more)

### Community 9 - "test-update.js"
Cohesion: 0.07
Nodes (21): assert, casesFile, casesHash, crypto, data, docs, env, filler (+13 more)

### Community 10 - "repo.js"
Cohesion: 0.06
Nodes (45): argv, codeOpt, evalProject(), exactOf(), flag(), fs, main(), noiseOf() (+37 more)

### Community 11 - "test-workflow.js"
Cohesion: 0.08
Nodes (21): assert, BASE_ENV, BRAIN, CLAUDE_HOME, CODEX_HOME, DATA, ENV, fs (+13 more)

### Community 12 - "test-add-docs.js"
Cohesion: 0.08
Nodes (20): assert, BRAIN, crypto, data, entry(), env, filler, fixture (+12 more)

### Community 13 - "test-setup.js"
Cohesion: 0.08
Nodes (22): assert, before, crypto, d2, d3, docs2, env, filler (+14 more)

### Community 14 - "history.js"
Cohesion: 0.06
Nodes (38): dbFile(), fs, lexical(), open(), path, sync(), append(), crypto (+30 more)

### Community 15 - "project-coverage.js"
Cohesion: 0.09
Nodes (34): moveIntoPlace(), CODE_EXTS, FALLBACK_SKIP, fs, listRepoFiles(), path, { spawnSync }, UNCHECKED_EXTS (+26 more)

### Community 16 - "suggest-cases.js"
Cohesion: 0.17
Nodes (16): covered(), esc(), fs, headingKeys(), newSuggestions(), norm(), path, sectionCases() (+8 more)

### Community 17 - "CI Test Workflow"
Cohesion: 0.10
Nodes (20): jobs, test, os, name, on, pull_request, push, permissions (+12 more)

### Community 18 - "code-desc.js"
Cohesion: 0.15
Nodes (12): assert, data, { DatabaseSync }, db, dir, fs, insert, os (+4 more)

### Community 19 - "test-brain.js"
Cohesion: 0.12
Nodes (15): assert, brain, dims(), fake(), fs, g, h1, h2 (+7 more)

### Community 20 - "dq.js"
Cohesion: 0.12
Nodes (26): cache, cacheKey(), cosine(), crypto, embedAll(), files(), fs, KINDS (+18 more)

### Community 21 - "Project Registry Paths"
Cohesion: 0.20
Nodes (20): checkName(), dataDir(), docsDir(), modelsDir(), privateDir(), projectsFile(), DEFAULTS, fs (+12 more)

### Community 22 - "Host Setup Tests"
Cohesion: 0.09
Nodes (15): assert, codexFile, crypto, env, fs, geminiFile, home, originalHash (+7 more)

### Community 23 - "train-rank.js"
Cohesion: 0.15
Nodes (24): toJSON(), applyStd(), areaOf(), argv, assignMistakeAreas(), codeGroups(), dot(), foldRows() (+16 more)

### Community 24 - "test-tune.js"
Cohesion: 0.10
Nodes (15): assert, base, BASE_SRC, BRAIN, CFG, DOCS, fs, GDATA (+7 more)

### Community 25 - "wide-test.js"
Cohesion: 0.11
Nodes (15): brain, BRAINDIR, FILL, FILL_S, FILL_T, fs, history, MAY_HIT (+7 more)

### Community 26 - "test-migrate.js"
Cohesion: 0.12
Nodes (19): crypto, expand(), fs, hashFile(), migrate(), MOVES, path, walk() (+11 more)

### Community 27 - "test-hosts.js"
Cohesion: 0.13
Nodes (14): assert, baseEnv(), BRAIN, codexHome, data, fakeHome, fs, os (+6 more)

### Community 28 - "check-public.js"
Cohesion: 0.19
Nodes (16): DEFAULT_ROOT, escapeRe(), findWordsFile(), fs, gitLines(), isSkipped(), kindsForLine(), listFiles() (+8 more)

### Community 29 - "pin.js"
Cohesion: 0.15
Nodes (18): distance(), fs, getMode(), getPins(), modeFile(), nearName(), parsePin(), path (+10 more)

### Community 30 - "getProject"
Cohesion: 0.19
Nodes (17): extSet(), isDocName(), addExactLines(), build(), docsRoot(), graphOnDisk(), graphPathOf(), listDocs() (+9 more)

### Community 32 - "test-history.js"
Cohesion: 0.11
Nodes (20): hook(), assert, fs, histDir(), history, historyPath, home(), path (+12 more)

### Community 33 - "check-docs.js"
Cohesion: 0.17
Nodes (15): checkFile(), codeBlockHits(), codeMask(), fenceBlocks(), fs, headingSlugs(), lineNumberHits(), linkHits() (+7 more)

### Community 34 - "brain.js"
Cohesion: 0.10
Nodes (33): askedQuestion(), buildNote(), capText(), contextArgs(), contextText(), dedupe(), driftNote(), emit() (+25 more)

### Community 35 - "eval-model.js"
Cohesion: 0.16
Nodes (12): fs, gi, grid, home, judge(), MODELS, os, path (+4 more)

### Community 36 - "test-hook-fresh.js"
Cohesion: 0.14
Nodes (11): assert, brain, cwd, dataDir, env, fs, home, os (+3 more)

### Community 37 - "Map build"
Cohesion: 0.17
Nodes (10): Map build, Question index, Eval case format, Strict and quiet scores, gabriel README, Graph your code, then write its docs, Quick start (5 minutes), R18 Background builds: one at a time (+2 more)

### Community 38 - "measure-hook.js"
Cohesion: 0.18
Nodes (10): assert, fs, GENERIC, owner, ownFile, path, rows, RUN (+2 more)

### Community 39 - "defaultProject"
Cohesion: 0.23
Nodes (12): effective(), fileTargets(), integrate(), learnReset(), legacyProject(), listMistakes(), loadLearned(), mapFile() (+4 more)

### Community 40 - "test-tips.js"
Cohesion: 0.22
Nodes (9): fs, path, tipFor(), TIPS, assert, DATA, fs, os (+1 more)

### Community 41 - "test-check-public.js"
Cohesion: 0.22
Nodes (12): assert, fs, J(), made, main(), makeTree(), mkTmp(), os (+4 more)

### Community 42 - "test-map.js"
Cohesion: 0.12
Nodes (18): mapFor(), cwdProject(), inCwd(), namedProjects(), pairHandlers(), remember(), searchAll(), assert (+10 more)

### Community 43 - "test-tune-pairs.js"
Cohesion: 0.15
Nodes (10): assert, base, DATA, DOCS, fs, HOME, os, path (+2 more)

### Community 44 - "retrain skill"
Cohesion: 0.42
Nodes (8): Retrain keeps weights only when strict score holds, Skills and commands table, R26 Retrain keeps new weights only when strict score does not fall, Eval and retrain flow, src/retrain.js module, Four refresh steps, refresh-docs skill, retrain skill

### Community 45 - "How a prompt is handled"
Cohesion: 0.23
Nodes (11): Fallback gate value (1.7 in ARCHITECTURE), How a prompt is handled, Routing and fallback, The hook runs twice, One prompt flow, Install and first setup flow, R01 Hook never blocks a prompt, Onboarding steps (optional) (+3 more)

### Community 46 - "code-desc.js"
Cohesion: 0.24
Nodes (7): { DatabaseSync }, firstObject(), fs, path, run(), source(), { spawnSync }

### Community 47 - "test-projects.js"
Cohesion: 0.17
Nodes (9): assert, dir, fs, later, m, os, path, ps (+1 more)

### Community 48 - "why skill"
Cohesion: 0.53
Nodes (6): Quiet gate (0.65), Session gate (opt-in), Spreading search, No map is shown for a prompt, Next step per why line, why skill

### Community 49 - "R35 Session pin"
Cohesion: 0.25
Nodes (9): projects.json (doc set config), Dedupe per session, The map shows only one project, Pin one doc set per session, src/pin.js (session pin owner), R07 An item is not sent twice in one session, R35 Session pin, Session pin (glossary term) (+1 more)

### Community 50 - "gabriel 0.3.0 release notes"
Cohesion: 0.18
Nodes (11): CI workflow test.yml, Lint and test on Windows and Ubuntu, gabriel 0.3.0 release notes, learn-reset per doc set, Retrain keep rule (0.3.0 entry), No-name retrain always keeps (earlier 0.3.0 entry), Two links away code names (0.3.0), CHANGELOG version history (+3 more)

### Community 52 - "key-ideas.js"
Cohesion: 0.20
Nodes (7): esc(), fs, pairs(), path, present(), SKIP_DIRS, walk()

### Community 53 - "eval-rerank.js"
Cohesion: 0.25
Nodes (5): argv, fs, opt(), path, getEmbedder()

### Community 54 - "export-onnx.js"
Cohesion: 0.22
Nodes (8): exportOnnx(), fs, os, path, SCRIPT, { spawnSync }, TOKEN_FILES, venvPython()

### Community 55 - "run-all.js"
Cohesion: 0.27
Nodes (9): fs, lastLine(), main(), path, ROOT, { spawnSync }, statusOf(), summaryLine() (+1 more)

### Community 56 - "test-embed-model.js"
Cohesion: 0.20
Nodes (8): assert, base, embed, { embedModel, DEFAULT_EMBED_MODEL }, fs, os, path, ROOT

### Community 57 - "eval-rules.js"
Cohesion: 0.25
Nodes (6): CASES, fs, home, path, PRIVATE_CASES, search()

### Community 58 - "test-plugin-cache.js"
Cohesion: 0.07
Nodes (23): assert, block(), BRAIN, cacheHome, crypto, data, entry(), env (+15 more)

### Community 59 - "make-corpus.js"
Cohesion: 0.25
Nodes (7): clean(), fs, LICENSE, out, path, SKIP_DIR, walk()

### Community 60 - "test-check-docs.js"
Cohesion: 0.20
Nodes (7): assert, CHECK, fs, os, path, ROOT, { spawnSync }

### Community 61 - "test-paths.js"
Cohesion: 0.22
Nodes (7): assert, fs, old, os, p, path, tmpHome

### Community 62 - "test-memory.js"
Cohesion: 0.11
Nodes (15): assert, { DatabaseSync }, fs, home, os, path, root, tmp (+7 more)

### Community 63 - "test-version.js"
Cohesion: 0.22
Nodes (7): assert, fs, market, path, pkg, plugin, ROOT

### Community 64 - "Learned Link Window"
Cohesion: 0.67
Nodes (4): Learning from use, R25 A file counts once per map, within 45 minutes, Learned link states, Learning window (45 minutes)

### Community 65 - "Guide: Business domain map"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: Business domain map (+5 more)

### Community 66 - "Documentation Set Guide"
Cohesion: 0.18
Nodes (16): 02-business-rules.md (cited, not in chunk), W03 Add docs, W07 Refresh docs, Repo docs index, Architecture (01), Doc set (project), Code graph (graphify graph.json), mk.db (project map store) (+8 more)

### Community 67 - "Learning Map Integration"
Cohesion: 0.16
Nodes (16): codeFiles(), dbFile(), hadMap(), hasMap(), learnShow(), openRead(), assert, fs (+8 more)

### Community 68 - "Graph Stats Script"
Cohesion: 0.09
Nodes (16): bin, fs, path, r, ROOT, { spawnSync }, assert, base (+8 more)

### Community 69 - "Guide: Actors and audiences"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: Actors and audiences (+5 more)

### Community 70 - "Guide: Value stream"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: Value stream (+5 more)

### Community 71 - "R36 Exact code lines"
Cohesion: 0.50
Nodes (5): Exact code and doc lines (0.3.0), repo refused, Building a map flow, R36 Exact code lines, src/mk.js module

### Community 72 - "test-coverage.js"
Cohesion: 0.20
Nodes (7): assert, fs, os, path, ROOT, { spawnSync }, TOOL

### Community 73 - "R33 A code graph must exist and match the docs"
Cohesion: 0.40
Nodes (4): graph not found, R33 A code graph must exist and match the docs, Code graph (glossary term), status skill

### Community 74 - "ONNX Model Export"
Cohesion: 0.06
Nodes (32): export_rerank(), __init__(), find_transformer_dir(), main(), __init__(), ce_keep(), keep(), ce_margins() (+24 more)

### Community 75 - "paths.js"
Cohesion: 0.15
Nodes (17): isRepoCodeFile(), OPT_IN, SUPPORTED, get(), HOSTS, activeHost(), contextFile(), defaultRuleFiles() (+9 more)

### Community 77 - "Prompt history redaction"
Cohesion: 0.67
Nodes (3): Deleting everything, Prompt history redaction, What never leaves the machine

### Community 79 - "Graph Enhancement Plan"
Cohesion: 0.08
Nodes (24): AGENT GUIDE: read this before you run a gabriel step, Before step 1, Finish checklist, `/gabriel:setup --full-project`, `/gabriel:setup`, step by step, Known errors and fixes, Run each skill, Save tokens: let scripts check (+16 more)

### Community 82 - "rerank-pairs.js"
Cohesion: 0.20
Nodes (17): areaOf(), camel(), dirParts(), f32(), folderOf(), folderWords(), fs, mineHard() (+9 more)

### Community 93 - "rerank.js"
Cohesion: 0.13
Nodes (17): loadRankFile(), resetCodeDesc(), fromJSON(), codeRankCache, fs, getReranker(), loadCodeRank(), path (+9 more)

### Community 94 - "Rerank Tuning Tests"
Cohesion: 0.15
Nodes (10): assert, env, fs, os, path, py, ROOT, { spawnSync } (+2 more)

### Community 95 - "Real Pairs Tuning Data"
Cohesion: 0.17
Nodes (10): all, assert, pool, r1, r2, r3, r4, r5 (+2 more)

### Community 96 - "test-key-ideas.js"
Cohesion: 0.20
Nodes (7): assert, fs, KEY, os, path, ROOT, { spawnSync }

### Community 97 - "test-train-rank-mistakes.js"
Cohesion: 0.10
Nodes (19): fs, loadCases(), areaGroups, assert, cases, file, fs, fullWeight (+11 more)

### Community 98 - "Eval results: Makillez"
Cohesion: 0.13
Nodes (14): All Makillez question files, 2026-11-30, Baseline, By area (strict), By question set, Compare, Eval results: Makillez, Held-out 150, 2026-12-02 (code network on), Model test: CodeRankEmbed and codesage-small-v2, 2026-11-23 (+6 more)

### Community 99 - "test-check-claims.js"
Cohesion: 0.20
Nodes (7): assert, CHECK, fs, os, path, ROOT, { spawnSync }

### Community 100 - "test-graph-stats.js"
Cohesion: 0.20
Nodes (7): assert, fs, os, path, ROOT, { spawnSync }, STATS

### Community 101 - "test-train-py.js"
Cohesion: 0.15
Nodes (12): assert, c, fs, h, lb, mm, path, r (+4 more)

### Community 102 - "test-tune-keep.js"
Cohesion: 0.22
Nodes (8): assert, BASE, DATA, fs, os, path, ROOT, T

### Community 103 - "Map Build CLI"
Cohesion: 0.23
Nodes (13): addDocs(), buildMap(), checkRepoArg(), codeHintName(), countLine(), expandHome(), graphRel(), hasCodeFiles() (+5 more)

### Community 104 - "Guide: State machines"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: State machines (+5 more)

### Community 105 - "Guide: Business events"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: Business events (+5 more)

### Community 106 - "rules.js"
Cohesion: 0.21
Nodes (20): searchFull(), addPrivateThesaurus(), blocks(), build(), expand(), fresh(), fs, graphFile() (+12 more)

### Community 107 - "Guide: Business rules"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: Business rules (+5 more)

### Community 108 - "Guide: Audit trails"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: Audit trails (+5 more)

### Community 109 - "Guide: Notifications"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: Notifications (+5 more)

### Community 110 - "Guide: Workflow observability"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: Workflow observability (+5 more)

### Community 111 - "Guide: Business glossary"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: Business glossary (+5 more)

### Community 112 - "Guide: Open questions"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: Open questions (+5 more)

### Community 113 - "Guide: Workflow page template"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: Workflow page template (+5 more)

### Community 114 - "manifest.js"
Cohesion: 0.09
Nodes (30): 1. Preflight (ask once, write nothing), 2. Graph, 2b. Graph passes: add the missing links (only when step 1 said yes), 3. Coverage: everything in the graph, 4. Docs, one at a time, 5. Register, 6. Eval, 7. Skills (+22 more)

### Community 115 - "embed.js"
Cohesion: 0.17
Nodes (14): vectors.json, refreshInBackground(), crypto, ehash(), embedders, embedNodes(), embedText(), fs (+6 more)

### Community 116 - "Guide: Shared documentation conventions"
Cohesion: 0.15
Nodes (12): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, Guide: Shared documentation conventions, How to read this page (+4 more)

### Community 117 - "Guide: Documentation index"
Cohesion: 0.15
Nodes (12): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, Guide: Documentation index, How to read this page (+4 more)

### Community 118 - "Guide: Architecture"
Cohesion: 0.15
Nodes (12): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, Guide: Architecture, How to read this page (+4 more)

### Community 119 - "Guide: Modules"
Cohesion: 0.15
Nodes (12): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, Guide: Modules, How to read this page (+4 more)

### Community 120 - "Guide: Integration events"
Cohesion: 0.15
Nodes (12): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, Guide: Integration events, How to read this page (+4 more)

### Community 121 - "Guide: Authorization"
Cohesion: 0.15
Nodes (12): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, Guide: Authorization, How to read this page (+4 more)

### Community 122 - "Guide: Gateway and routing"
Cohesion: 0.15
Nodes (12): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, Guide: Gateway and routing, How to read this page (+4 more)

### Community 123 - "Guide: Frontend"
Cohesion: 0.15
Nodes (12): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, Guide: Frontend, How to read this page (+4 more)

### Community 124 - "Guide: Deployment"
Cohesion: 0.15
Nodes (12): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, Guide: Deployment, How to read this page (+4 more)

### Community 125 - "Guide: Development workflow"
Cohesion: 0.15
Nodes (12): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, Guide: Development workflow, How to read this page (+4 more)

### Community 126 - "Guide: Code catalog guide"
Cohesion: 0.15
Nodes (12): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, Guide: Code catalog guide, How to read this page (+4 more)

### Community 127 - "Guide: Coding checklist"
Cohesion: 0.15
Nodes (12): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, Guide: Coding checklist, How to read this page (+4 more)

### Community 128 - "Guide: Improvements"
Cohesion: 0.15
Nodes (12): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, Guide: Improvements, How to read this page (+4 more)

### Community 129 - "Guide: Known bugs"
Cohesion: 0.15
Nodes (12): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, Guide: Known bugs, How to read this page (+4 more)

### Community 130 - "Guide: Verification log"
Cohesion: 0.15
Nodes (12): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, Guide: Verification log, How to read this page (+4 more)

### Community 131 - "export-pairs.js"
Cohesion: 0.21
Nodes (15): commentOf(), descriptions(), docComment(), fileLines(), richText(), caseQuestionSkip(), casesFile(), exportPairs() (+7 more)

### Community 132 - "replay.js"
Cohesion: 0.18
Nodes (11): copyData(), crypto, fs, LEARNERS, makeDqLearner(), makeLinksLearner(), makeMemoryLearner(), os (+3 more)

### Community 133 - "memory.js"
Cohesion: 0.27
Nodes (12): writeVecIndex(), buildMemory(), cache, enabled(), indexFiles(), load(), path, codeRankFile() (+4 more)

### Community 134 - "test-full-project.js"
Cohesion: 0.18
Nodes (8): assert, base, fs, os, path, root, { spawnSync }, walk()

### Community 135 - "test-tune-rerank-pairs.js"
Cohesion: 0.19
Nodes (11): codeText(), assert, c, cpairs, hard, mine, mp, mrows (+3 more)

### Community 136 - "ref_node_path"
Cohesion: 0.11
Nodes (15): assert, DATA, file, fs, os, path, assert, fs (+7 more)

### Community 137 - "test-replay.js"
Cohesion: 0.17
Nodes (5): assert, crypto, fs, os, path

### Community 138 - "defaultProject"
Cohesion: 0.25
Nodes (11): judge(), judgeRendered(), searchCase(), main(), replay(), chunkDoc(), clean(), defaultProject() (+3 more)

### Community 139 - "Plan a change"
Cohesion: 0.33
Nodes (5): Ground the plan, If you offer to run the plan, Plan a change, Write the plan, Writing

### Community 140 - "Execute a change"
Cohesion: 0.33
Nodes (5): Choose the writer, Execute a change, Ground first, Work and verify, Writing

### Community 141 - "Close out a plan"
Cohesion: 0.40
Nodes (4): Check each step, Close out a plan, Ground the audit, Writing

### Community 142 - "Debug a bug"
Cohesion: 0.40
Nodes (4): Debug a bug, Fix and check, Trace the behavior, Writing

### Community 143 - "Review a change"
Cohesion: 0.40
Nodes (4): Ground the review, Report, Review a change, Writing

### Community 144 - "Update project docs"
Cohesion: 0.40
Nodes (4): Ground the change, Refresh and check, Update project docs, Writing

### Community 146 - "ref_node_assert"
Cohesion: 0.20
Nodes (6): statusBlock(), assert, df, assert, built, gone

### Community 147 - "real-pairs.js"
Cohesion: 0.31
Nodes (8): casesFile(), fs, matchersOf(), normPath(), path, realPairs(), run(), targetFinder()

### Community 148 - "test-code-rank.js"
Cohesion: 0.22
Nodes (9): rerankPool(), assert, fs, home, main(), os, path, root (+1 more)

### Community 149 - "test-privacy-learn.js"
Cohesion: 0.20
Nodes (10): assert, check(), { DatabaseSync }, fs, home, os, path, root (+2 more)

### Community 150 - "nn-rank.js"
Cohesion: 0.40
Nodes (9): createNet(), forward(), groupLoss(), l2Grad(), logSumExp(), makeLayer(), mulberry32(), scoreNet() (+1 more)

### Community 151 - "code-pairs.js"
Cohesion: 0.29
Nodes (9): anchorsOf(), areaOf(), codePairs(), PAST, ROLES, seeded(), TEMPLATES, VERBS (+1 more)

### Community 152 - "test-mistakes.js"
Cohesion: 0.22
Nodes (8): assert, { DatabaseSync }, fs, home, os, path, root, tmp

### Community 153 - "test-mermaid.js"
Cohesion: 0.29
Nodes (6): dom, fs, mdFiles(), path, ROOT, SKIP

### Community 154 - "add-docs skill"
Cohesion: 0.50
Nodes (4): Meaning model (embedding model), add-docs skill, setup skill, src/tune/requirements.txt (tune Python packages)

## Ambiguous Edges - Review These
- `Fallback gate value (1.7 in ARCHITECTURE)` → `One prompt flow`  [AMBIGUOUS]
  docs/WORKFLOWS.md · relation: references
- `Retrain keep rule (0.3.0 entry)` → `No-name retrain always keeps (earlier 0.3.0 entry)`  [AMBIGUOUS]
  CHANGELOG.md · relation: conceptually_related_to

## Knowledge Gaps
- **32 isolated node(s):** `tune-embeddings skill`, `update skill`, `vectors.json`, `The hook runs twice`, `Onboarding steps (optional)` (+27 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1436 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **17 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `02-business-rules.md (cited, not in chunk)` connect `Documentation Set Guide` to `Codex and Gemini Adapters`, `Graph Enhancement Plan`?**
  _High betweenness centrality (0.077) - this node is a cross-community bridge._
- **What connects `tune-embeddings skill`, `update skill`, `vectors.json` to the rest of the system?**
  _32 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Embedding Tuning` be split into smaller, more focused modules?**
  _Cohesion score 0.06140350877192982 - nodes in this community are weakly interconnected._
- **Why does `gabriel README` connect `Map build` to `Graph Enhancement Plan`?**
  _High betweenness centrality (0.061) - this node is a cross-community bridge._
- **Should `mk.js` be split into smaller, more focused modules?**
  _Cohesion score 0.06428571428571428 - nodes in this community are weakly interconnected._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `Fallback gate value (1.7 in ARCHITECTURE)` and `One prompt flow`?**
  _Edge tagged AMBIGUOUS (relation: references) - confidence is low._
- **What is the exact relationship between `Retrain keep rule (0.3.0 entry)` and `No-name retrain always keeps (earlier 0.3.0 entry)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._