# Graph Report - gabriel-plugin  (2026-12-02)

## Corpus Check
- 224 files · ~203,661 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 2)

## Summary
- 2653 nodes · 5056 edges · 172 communities (163 shown, 9 thin omitted)
- Extraction: 87% EXTRACTED · 13% INFERRED · 0% AMBIGUOUS · INFERRED: 679 edges (avg confidence: 0.91)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `e560a590`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- Embedding Tuning
- search.js
- split-halves.js
- Host Setup and Install
- train-rank.js
- retrain.js
- package.json
- extract.js
- Codex and Gemini Adapters
- test-update.js
- eval-map.js
- test-workflow.js
- test-add-docs.js
- test-setup.js
- test-graph.js
- check-claims.js
- suggest-cases.js
- CI Test Workflow
- code-desc.js
- shared.js
- dq.js
- paths.js
- Host Setup Tests
- mk-learn.js
- test-tune.js
- wide-test.js
- test-migrate.js
- test-hosts.js
- check-public.js
- Entry and hooks
- mk.js
- test-history.js
- check-docs.js
- brain.js
- eval-model.js
- test-hook-fresh.js
- docs/README.md
- measure-hook.js
- Troubleshooting
- test-tips.js
- test-check-public.js
- test-map.js
- test-tune-pairs.js
- Skills and commands table
- history.js
- 02 Business rules
- test-projects.js
- repo.js
- Pin one doc set per session
- gabriel 0.3.0 release notes
- Exact Chain Eval Progress
- key-ideas.js
- eval-rerank.js
- export-onnx.js
- run-all.js
- test-embed-model.js
- eval-rules.js
- test-plugin-cache.js
- ref_fs
- test-check-docs.js
- test-repo.js
- test-mistakes.js
- test-version.js
- rank.js
- Guide: Business domain map
- map skill (how to read the map block)
- Learning Map Integration
- Graph Stats Script
- Guide: Actors and audiences
- Guide: Value stream
- 02-business-rules.md
- test-coverage.js
- Eval results: Makillez
- ONNX Model Export
- hostSetup
- Enhance your code graph
- manifest.js
- project-coverage.js
- code-text.js
- Default working rules (defaults/preferences.md)
- Tuning the meaning model (optional)
- rerank-pairs.js
- test-layout.js
- searchAll
- Adding doc sets
- Eval and training for a project
- embed.js
- How matching works
- AGENT GUIDE: read this before you run a gabriel step
- debug
- repo-files.js
- Hosts
- rerank.js
- Rerank Tuning Tests
- Real Pairs Tuning Data
- Privacy
- test-train-rank-mistakes.js
- defaultProject
- test-check-claims.js
- test-graph-stats.js
- test-train-py.js
- test-tune-keep.js
- addDocs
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
- Setup preset: `--full-project`
- Steps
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
- test-memory.js
- test-full-project.js
- test-tune-rerank-pairs.js
- ref_node_path
- test-replay.js
- src
- Plan a change
- Execute a change
- Close out a plan
- Debug a bug
- Review a change
- Update project docs
- coding-checklist/SKILL.md
- test-statusview.js
- real-pairs.js
- test-code-rank.js
- test-privacy-learn.js
- make-project-skills.js
- code-pairs.js
- eslint.config.js
- test-mermaid.js
- test-eval-map.js
- devDependencies
- W07 Refresh docs
- test-rerank.js
- W01 One prompt
- W02 First setup and onboarding
- W03 Add docs
- W04 Update and auto-add
- W05 Learning from use
- W08 Other hosts
- Doc layout for a code base
- scripts
- gabriel: business docs
- Architecture
- getReranker
- 01 Domain map
- 03 State machines
- gabriel repo docs

## God Nodes (most connected - your core abstractions)
1. `Meaning and the project map` - 71 edges
2. `getProject()` - 46 edges
3. `Entry and hooks` - 38 edges
4. `dataDir()` - 31 edges
5. `search()` - 30 edges
6. `addDocs()` - 30 edges
7. `dbFile()` - 29 edges
8. `loadProjects()` - 28 edges
9. `main()` - 28 edges
10. `privateDir()` - 27 edges

## Surprising Connections (you probably didn't know these)
- `R18 Background builds: one at a time, checked each minute` --references--> `refreshMapInBackground()`  [INFERRED]
  docs/dev/business/02-business-rules.md → src/brain.js
- `R32 Old data is copied, never deleted` --references--> `migrate()`  [INFERRED]
  docs/dev/business/02-business-rules.md → src/cli/migrate-data.js
- `Case format` --references--> `parsePin()`  [INFERRED]
  docs/user/EVAL.md → src/cli/pin.js
- `R28 One tip per session` --references--> `tipFor()`  [INFERRED]
  docs/dev/business/02-business-rules.md → src/cli/tips.js
- `Add a tip` --references--> `tipFor()`  [INFERRED]
  docs/dev/technical/03-dev-workflow.md → src/cli/tips.js

## Import Cycles
- 3-file cycle: `src/learn/memory.js -> src/map/dq.js -> src/learn/mk-learn.js -> src/learn/memory.js`

## Communities (172 total, 9 thin omitted)

### Community 0 - "Embedding Tuning"
Cohesion: 0.06
Nodes (59): R27 Model tune keeps the tuned model only when it wins, Diagram, Result, Rules and states, Steps, Trigger, W06 Eval and retrain, 7. Fine-tune the meaning model (optional) (+51 more)

### Community 1 - "search.js"
Cohesion: 0.07
Nodes (31): R08 Map block: at most 6 doc hits and 6 code hits, 2200 characters, R41 Code meaning seeds (opt-in), Meaning and the project map, Firing: the spreading search, Open gaps, enabled(), rankDocs(), rowScore() (+23 more)

### Community 2 - "split-halves.js"
Cohesion: 0.15
Nodes (13): areaOf(), assignHalf(), crypto, fs, main(), splitCases(), assert, base (+5 more)

### Community 3 - "Host Setup and Install"
Cohesion: 0.09
Nodes (32): Steps, add-docs skill, setup skill, update skill, ADD_SKIP, CODE_EXT, dirBytes(), fetchModel() (+24 more)

### Community 4 - "train-rank.js"
Cohesion: 0.05
Nodes (65): createNet(), forward(), groupLoss(), l2Grad(), logSumExp(), makeLayer(), mulberry32(), scoreNet() (+57 more)

### Community 5 - "retrain.js"
Cohesion: 0.06
Nodes (30): Eval and tuning, R26 Retrain keeps new weights only when the strict score does not fall, casesFile, force, fs, keepNew(), kindAt, modelAt (+22 more)

### Community 6 - "package.json"
Cohesion: 0.18
Nodes (10): description, engines, node, license, name, optionalDependencies, pdfjs-dist@4.10.38, private (+2 more)

### Community 7 - "extract.js"
Cohesion: 0.07
Nodes (53): Add a doc format, Add a tip, Dev workflow, Install, Lint, Mermaid and privacy checks, Plugin cache note, Rebuild a map by hand, Release (+45 more)

### Community 8 - "Codex and Gemini Adapters"
Cohesion: 0.09
Nodes (19): Hosts, os, path, os, path, readTouched(), path, pathsFrom() (+11 more)

### Community 9 - "test-update.js"
Cohesion: 0.07
Nodes (21): assert, casesFile, casesHash, crypto, data, docs, env, filler (+13 more)

### Community 10 - "eval-map.js"
Cohesion: 0.23
Nodes (15): argv, codeOpt, evalProject(), exactOf(), flag(), fs, main(), noiseOf() (+7 more)

### Community 11 - "test-workflow.js"
Cohesion: 0.08
Nodes (21): assert, BASE_ENV, BRAIN, CLAUDE_HOME, CODEX_HOME, DATA, ENV, fs (+13 more)

### Community 12 - "test-add-docs.js"
Cohesion: 0.08
Nodes (20): assert, BRAIN, crypto, data, entry(), env, filler, fixture (+12 more)

### Community 13 - "test-setup.js"
Cohesion: 0.08
Nodes (22): assert, before, crypto, d2, d3, docs2, env, filler (+14 more)

### Community 14 - "test-graph.js"
Cohesion: 0.13
Nodes (14): assert, cli, { DatabaseSync }, filler, fs, home, links, lx (+6 more)

### Community 15 - "check-claims.js"
Cohesion: 0.20
Nodes (13): buildIndex(), checkFile(), definedNames(), esc(), found(), fs, judge(), path (+5 more)

### Community 16 - "suggest-cases.js"
Cohesion: 0.10
Nodes (27): Background run: `brain.js` (prompt hook), Steps, User run: `setup.js` `update()`, Eval scripts, How the skills connect, Modules, Plugin manifests and skills, Tools (+19 more)

### Community 17 - "CI Test Workflow"
Cohesion: 0.10
Nodes (20): jobs, test, os, name, on, pull_request, push, permissions (+12 more)

### Community 18 - "code-desc.js"
Cohesion: 0.09
Nodes (22): copyData(), resetCodeDesc(), callLlm(), { DatabaseSync }, firstObject(), fs, path, run() (+14 more)

### Community 19 - "shared.js"
Cohesion: 0.08
Nodes (19): addNeighbours(), fs, path, canon(), CHAIN_DEFAULT, CHAIN_ROLES, CHAIN_VERBS, chainNum() (+11 more)

### Community 20 - "dq.js"
Cohesion: 0.11
Nodes (32): embedModel(), buildMemory(), cache, indexFiles(), load(), path, cache, cacheKey() (+24 more)

### Community 21 - "paths.js"
Cohesion: 0.15
Nodes (29): R19 New doc folders join only when they hold files, Rules graph and folders, Add a host adapter, registerNewDocFolders(), activeHost(), contextFile(), dataDir(), defaultRuleFiles() (+21 more)

### Community 22 - "Host Setup Tests"
Cohesion: 0.09
Nodes (15): assert, codexFile, crypto, env, fs, geminiFile, home, originalHash (+7 more)

### Community 23 - "mk-learn.js"
Cohesion: 0.15
Nodes (18): R23 A learned link needs two confirmations and fades, projectNames(), effective(), fileTargets(), forgetMistakes(), fs, learnReset(), listMistakes() (+10 more)

### Community 24 - "test-tune.js"
Cohesion: 0.10
Nodes (15): assert, base, BASE_SRC, BRAIN, CFG, DOCS, fs, GDATA (+7 more)

### Community 25 - "wide-test.js"
Cohesion: 0.11
Nodes (15): brain, BRAINDIR, FILL, FILL_S, FILL_T, fs, history, MAY_HIT (+7 more)

### Community 26 - "test-migrate.js"
Cohesion: 0.11
Nodes (22): 10. Owner migration from the old brain folder, crypto, expand(), fs, hashFile(), migrate(), migrateSets(), MOVES (+14 more)

### Community 27 - "test-hosts.js"
Cohesion: 0.13
Nodes (14): assert, baseEnv(), BRAIN, codexHome, data, fakeHome, fs, os (+6 more)

### Community 28 - "check-public.js"
Cohesion: 0.20
Nodes (15): DEFAULT_ROOT, escapeRe(), fs, gitLines(), isSkipped(), kindsForLine(), listFiles(), loadWords() (+7 more)

### Community 29 - "Entry and hooks"
Cohesion: 0.12
Nodes (33): The parts, R35 Session pin, Data flow, Entry and hooks, pinNote(), distance(), fs, getMode() (+25 more)

### Community 30 - "mk.js"
Cohesion: 0.11
Nodes (33): 4. Building a map, getProject(), learnShow(), AUTO_SKIP, build(), chunkDoc(), clean(), codeFiles() (+25 more)

### Community 32 - "test-history.js"
Cohesion: 0.06
Nodes (35): assert, brain, dims(), fake(), fs, g, h1, h2 (+27 more)

### Community 33 - "check-docs.js"
Cohesion: 0.17
Nodes (15): checkFile(), codeBlockHits(), codeMask(), fenceBlocks(), fs, headingSlugs(), lineNumberHits(), linkHits() (+7 more)

### Community 34 - "brain.js"
Cohesion: 0.10
Nodes (33): R02 Short and slash prompts get no context, R03 Rules block: at most 6 rules and 2400 characters, R28 One tip per session, R29 Setup hint until setup is done, R40 Manual mode, R42 Full-project preset, Tips and hints, Warnings (+25 more)

### Community 35 - "eval-model.js"
Cohesion: 0.22
Nodes (9): fs, gi, grid, home, judge(), MODELS, os, path (+1 more)

### Community 36 - "test-hook-fresh.js"
Cohesion: 0.14
Nodes (11): assert, brain, cwd, dataDir, env, fs, home, os (+3 more)

### Community 37 - "docs/README.md"
Cohesion: 0.23
Nodes (5): Findings, Technical docs, Where to start, Docs index, gabriel README

### Community 38 - "measure-hook.js"
Cohesion: 0.18
Nodes (10): assert, fs, GENERIC, owner, ownFile, path, rows, RUN (+2 more)

### Community 39 - "Troubleshooting"
Cohesion: 0.08
Nodes (24): A `⚠️` note says the code graph is behind, A PDF shows no text, Changes in the plugin folder are not used, `/gabriel:add-docs` stops with an error, `/gabriel:retrain` asks you to review cases, `GRAPH MISSING` in status, `graph not found` when a map is built, No code graph in the repo (+16 more)

### Community 40 - "test-tips.js"
Cohesion: 0.22
Nodes (8): fs, path, TIPS, assert, DATA, fs, os, path

### Community 41 - "test-check-public.js"
Cohesion: 0.22
Nodes (12): assert, fs, J(), made, main(), makeTree(), mkTmp(), os (+4 more)

### Community 42 - "test-map.js"
Cohesion: 0.15
Nodes (10): assert, fs, home, links, nodes, os, path, root (+2 more)

### Community 43 - "test-tune-pairs.js"
Cohesion: 0.15
Nodes (10): assert, base, DATA, DOCS, fs, HOME, os, path (+2 more)

### Community 44 - "Skills and commands table"
Cohesion: 0.22
Nodes (9): Graph your code, then write its docs, Quick start (5 minutes), Skills and commands table, Four refresh steps, refresh-docs skill, retrain skill, status skill, Next step per why line (+1 more)

### Community 45 - "history.js"
Cohesion: 0.17
Nodes (18): R06 Prompt history hides secrets and has a size cap, append(), crypto, embedHistory(), entryId(), forget(), fs, hasUnembedded() (+10 more)

### Community 46 - "02 Business rules"
Cohesion: 0.11
Nodes (19): 02 Business rules, Chain and session pin, Keeping maps current, Learning from use, R14 Old and expired memory notes, R15 Default preferences only without a preferences.md, R16 A doc set map is rebuilt when its sources change, R17 The old map serves until the new one is ready (+11 more)

### Community 47 - "test-projects.js"
Cohesion: 0.17
Nodes (9): assert, dir, fs, later, m, os, path, ps (+1 more)

### Community 48 - "repo.js"
Cohesion: 0.18
Nodes (16): Exact lines, R36 Exact code lines, where(), checkRepo(), defLineIn(), defRegexes(), escapeRe(), exactLines() (+8 more)

### Community 50 - "gabriel 0.3.0 release notes"
Cohesion: 0.22
Nodes (9): CI workflow test.yml, Lint and test on Windows and Ubuntu, gabriel 0.3.0 release notes, Exact code and doc lines (0.3.0), learn-reset per doc set, Retrain keep rule (0.3.0 entry), No-name retrain always keeps (earlier 0.3.0 entry), Two links away code names (0.3.0) (+1 more)

### Community 52 - "key-ideas.js"
Cohesion: 0.20
Nodes (7): esc(), fs, pairs(), path, present(), SKIP_DIRS, walk()

### Community 53 - "eval-rerank.js"
Cohesion: 0.24
Nodes (9): judge(), judgeRendered(), showsProject(), argv, fs, main(), opt(), path (+1 more)

### Community 54 - "export-onnx.js"
Cohesion: 0.20
Nodes (8): exportOnnx(), fs, os, path, SCRIPT, { spawnSync }, TOKEN_FILES, venvPython()

### Community 55 - "run-all.js"
Cohesion: 0.26
Nodes (10): Run the tests, fs, lastLine(), main(), path, ROOT, { spawnSync }, statusOf() (+2 more)

### Community 56 - "test-embed-model.js"
Cohesion: 0.20
Nodes (8): assert, base, embed, { embedModel, DEFAULT_EMBED_MODEL }, fs, os, path, ROOT

### Community 57 - "eval-rules.js"
Cohesion: 0.25
Nodes (6): CASES, fs, home, path, PRIVATE_CASES, search()

### Community 58 - "test-plugin-cache.js"
Cohesion: 0.07
Nodes (23): assert, block(), BRAIN, cacheHome, crypto, data, entry(), env (+15 more)

### Community 59 - "ref_fs"
Cohesion: 0.25
Nodes (7): clean(), fs, LICENSE, out, path, SKIP_DIR, walk()

### Community 60 - "test-check-docs.js"
Cohesion: 0.20
Nodes (7): assert, CHECK, fs, os, path, ROOT, { spawnSync }

### Community 61 - "test-repo.js"
Cohesion: 0.14
Nodes (12): R37 Drift warning, Map build, readDocsChecked(), commitsSince(), graphDrift(), lastCommitTime(), assert, { execFileSync } (+4 more)

### Community 62 - "test-mistakes.js"
Cohesion: 0.11
Nodes (16): assert, { DatabaseSync }, fs, home, main(), os, path, root (+8 more)

### Community 63 - "test-version.js"
Cohesion: 0.13
Nodes (9): assert, df, assert, fs, market, path, pkg, plugin (+1 more)

### Community 64 - "rank.js"
Cohesion: 0.13
Nodes (12): 6. Measure and retrain, fs, path, fromJSON(), loadCodeRank(), fs, loadRank(), loadRankFile() (+4 more)

### Community 65 - "Guide: Business domain map"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: Business domain map (+5 more)

### Community 67 - "Learning Map Integration"
Cohesion: 0.18
Nodes (8): assert, fs, home, os, path, root, { spawn }, tmp

### Community 68 - "Graph Stats Script"
Cohesion: 0.08
Nodes (16): assert, fs, KEY, os, path, ROOT, { spawnSync }, bin (+8 more)

### Community 69 - "Guide: Actors and audiences"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: Actors and audiences (+5 more)

### Community 70 - "Guide: Value stream"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: Value stream (+5 more)

### Community 72 - "test-coverage.js"
Cohesion: 0.20
Nodes (7): assert, fs, os, path, ROOT, { spawnSync }, TOOL

### Community 73 - "Eval results: Makillez"
Cohesion: 0.14
Nodes (14): All Makillez question files, 2026-11-30, Baseline, By area (strict), By question set, Compare, Eval results: Makillez, Held-out 150, 2026-12-02 (code network on), Model test: CodeRankEmbed and codesage-small-v2, 2026-11-23 (+6 more)

### Community 74 - "ONNX Model Export"
Cohesion: 0.06
Nodes (32): export_rerank(), __init__(), find_transformer_dir(), main(), __init__(), ce_keep(), keep(), ce_margins() (+24 more)

### Community 75 - "hostSetup"
Cohesion: 0.26
Nodes (11): R31 Host hook files change only with --apply, after a backup, Steps, 8. Other agent hosts, get(), HOSTS, addGabriel(), hostSetup(), isGabriel() (+3 more)

### Community 76 - "Enhance your code graph"
Cohesion: 0.14
Nodes (14): 1. What the AST graph misses, 2. The build order, 3. Rules for every pass, 4.1 Event pass (text scan, no compiler), 4.2 Compiler pass (Roslyn for C#), 4.3 Route bridge and TS pass (frontend to backend), 4.4 Tidy pass, 4. The passes in detail (+6 more)

### Community 77 - "manifest.js"
Cohesion: 0.29
Nodes (13): add(), cleanParents(), crypto, fileFor(), fs, open(), os, owns() (+5 more)

### Community 78 - "project-coverage.js"
Cohesion: 0.21
Nodes (12): moveIntoPlace(), catalogParts(), cell(), check(), DEFAULT_EXCLUDE, fs, headingSlugs(), matches() (+4 more)

### Community 79 - "code-text.js"
Cohesion: 0.26
Nodes (12): codeDesc, codeText(), commentOf(), descriptions(), docComment(), fileLines(), fs, path (+4 more)

### Community 81 - "Tuning the meaning model (optional)"
Cohesion: 0.17
Nodes (12): Class descriptions (code-desc.json), Keep and rollback, Limits, Privacy, Run it, Scores run on a copy, The keep rule, Tuning the meaning model (optional) (+4 more)

### Community 82 - "rerank-pairs.js"
Cohesion: 0.18
Nodes (20): Tuning and ranking, mulberry32(), seededShuffle(), areaOf(), camel(), dirParts(), f32(), folderOf() (+12 more)

### Community 83 - "test-layout.js"
Cohesion: 0.17
Nodes (9): assert, files(), fs, os, path, root, { spawnSync }, src (+1 more)

### Community 84 - "searchAll"
Cohesion: 0.27
Nodes (11): R09 One doc set leads; a close second gets a short block, R10 General docs answer only when no doc set does, R11 Session gate (opt-in), R12 A named doc set gets the prompt first, R13 A map is a lead, not proof, The map, cwdProject(), hadMap() (+3 more)

### Community 85 - "Adding doc sets"
Cohesion: 0.18
Nodes (11): 10. projects.json fields, 1. Add the files, 2. Build the map, 3. Ask a question, 4. Check a doc set, 5. Code repos: add the code graph, 6. A very small set may show no map, 7. Make the map better (+3 more)

### Community 86 - "Eval and training for a project"
Cohesion: 0.18
Nodes (11): Case format, Eval and training for a project, How to write good questions, Question index (optional), Real training questions (`rerank-train-cases.json`), Replay: learn, then score later questions, Retrain: keep the better weights, Score the map (+3 more)

### Community 87 - "embed.js"
Cohesion: 0.31
Nodes (10): crypto, ehash(), embedders, embedNodes(), embedText(), fs, path, readVectors() (+2 more)

### Community 88 - "How matching works"
Cohesion: 0.20
Nodes (10): Dedupe, Files and data, How a prompt is handled, How matching works, Learning, Learning from mistakes, Prompt history, Question index (optional) (+2 more)

### Community 89 - "AGENT GUIDE: read this before you run a gabriel step"
Cohesion: 0.20
Nodes (10): AGENT GUIDE: read this before you run a gabriel step, Before step 1, Finish checklist, `/gabriel:setup --full-project`, `/gabriel:setup`, step by step, Known errors and fixes, Run each skill, Save tokens: let scripts check (+2 more)

### Community 90 - "debug"
Cohesion: 0.39
Nodes (9): R38 Miss warning, Steps, 3. Learning from use, isRepoCodeFile(), noteMiss(), touchedHook(), debug(), OPT_IN (+1 more)

### Community 91 - "repo-files.js"
Cohesion: 0.25
Nodes (8): CODE_EXTS, FALLBACK_SKIP, fs, listRepoFiles(), path, { spawnSync }, UNCHECKED_EXTS, walkSource()

### Community 92 - "Hosts"
Cohesion: 0.25
Nodes (8): Any other tool, Claude Code, Codex CLI, Gemini CLI, GitHub Copilot, Hosts, Shared data, Tests

### Community 93 - "rerank.js"
Cohesion: 0.18
Nodes (13): Ranking, codeRankCache, fs, path, rerankCode(), rerankers, rerankPool(), rerankSets() (+5 more)

### Community 94 - "Rerank Tuning Tests"
Cohesion: 0.15
Nodes (10): assert, env, fs, os, path, py, ROOT, { spawnSync } (+2 more)

### Community 95 - "Real Pairs Tuning Data"
Cohesion: 0.17
Nodes (10): all, assert, pool, r1, r2, r3, r4, r5 (+2 more)

### Community 96 - "Privacy"
Cohesion: 0.25
Nodes (8): Deleting everything, For contributors: the privacy scan, Privacy, Prompt history: what is saved, Short version, What is downloaded, and when, What is stored, and where, What never leaves the machine

### Community 97 - "test-train-rank-mistakes.js"
Cohesion: 0.10
Nodes (19): fs, loadCases(), areaGroups, assert, cases, file, fs, fullWeight (+11 more)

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

### Community 103 - "addDocs"
Cohesion: 0.17
Nodes (21): Code graph, R33 A code graph must exist and match the docs, R39 No doc set inside the plugin cache, Relink (`--relink`), Steps, Setup and data moves, checkName(), docsDir() (+13 more)

### Community 104 - "Guide: State machines"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: State machines (+5 more)

### Community 105 - "Guide: Business events"
Cohesion: 0.14
Nodes (13): Checks, Diagrams, Done when, Evidence, Example line, Find it in the code, For non-developers, Guide: Business events (+5 more)

### Community 106 - "rules.js"
Cohesion: 0.19
Nodes (22): R04 Rules already in context are not repeated, Rules graph, searchFull(), addPrivateThesaurus(), blocks(), build(), expand(), fresh() (+14 more)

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

### Community 114 - "Setup preset: `--full-project`"
Cohesion: 0.17
Nodes (11): 1. Preflight (ask once, write nothing), 2. Graph, 2b. Graph passes: add the missing links (only when step 1 said yes), 3. Coverage: everything in the graph, 4. Docs, one at a time, 5. Register, 6. Eval, 7. Skills (+3 more)

### Community 115 - "Steps"
Cohesion: 0.11
Nodes (26): R01 Hook never blocks a prompt, R05 Rule lines with a secret are never stored, R07 An item is not sent twice in one session, The hook, Steps, Architecture, How the parts talk, Key decisions (+18 more)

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
Cohesion: 0.35
Nodes (9): privateDir(), caseQuestionSkip(), casesFile(), exportPairs(), fs, path, projectsWithCases(), realCasesFile() (+1 more)

### Community 132 - "replay.js"
Cohesion: 0.17
Nodes (12): searchCase(), crypto, fs, LEARNERS, makeDqLearner(), makeLinksLearner(), makeMemoryLearner(), os (+4 more)

### Community 133 - "test-memory.js"
Cohesion: 0.22
Nodes (9): assert, { DatabaseSync }, fs, home, main(), os, path, root (+1 more)

### Community 134 - "test-full-project.js"
Cohesion: 0.18
Nodes (8): assert, base, fs, os, path, root, { spawnSync }, walk()

### Community 135 - "test-tune-rerank-pairs.js"
Cohesion: 0.17
Nodes (10): assert, c, cpairs, hard, mine, mp, mrows, out (+2 more)

### Community 136 - "ref_node_path"
Cohesion: 0.08
Nodes (22): assert, DATA, file, fs, os, path, assert, fs (+14 more)

### Community 137 - "test-replay.js"
Cohesion: 0.17
Nodes (5): assert, crypto, fs, os, path

### Community 138 - "src"
Cohesion: 0.25
Nodes (7): cli/, core/, hosts/, learn/, map/, src, tune/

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

### Community 146 - "test-statusview.js"
Cohesion: 0.40
Nodes (4): statusBlock(), assert, built, gone

### Community 147 - "real-pairs.js"
Cohesion: 0.36
Nodes (8): casesFile(), fs, matchersOf(), normPath(), path, realPairs(), run(), targetFinder()

### Community 148 - "test-code-rank.js"
Cohesion: 0.22
Nodes (8): assert, fs, home, main(), os, path, root, tmp

### Community 149 - "test-privacy-learn.js"
Cohesion: 0.21
Nodes (11): assert, check(), { DatabaseSync }, fs, home, main(), os, path (+3 more)

### Community 150 - "make-project-skills.js"
Cohesion: 0.36
Nodes (7): fill(), fs, main(), os, parse(), path, printUndo()

### Community 151 - "code-pairs.js"
Cohesion: 0.29
Nodes (9): anchorsOf(), areaOf(), codePairs(), PAST, ROLES, seeded(), TEMPLATES, VERBS (+1 more)

### Community 152 - "eslint.config.js"
Cohesion: 0.29
Nodes (6): globals, js, @eslint/js@^9.17.0, globals@^15.14.0, @eslint/js, globals

### Community 153 - "test-mermaid.js"
Cohesion: 0.22
Nodes (8): mermaid@^11.4.1, mermaid, dom, fs, mdFiles(), path, ROOT, SKIP

### Community 154 - "test-eval-map.js"
Cohesion: 0.29
Nodes (6): rowExtra(), assert, extra, notMk, ranked, res

### Community 155 - "devDependencies"
Cohesion: 0.29
Nodes (7): devDependencies, dompurify@^3.4.17, eslint@^9.17.0, jsdom@^25.0.1, dompurify, eslint, jsdom

### Community 156 - "W07 Refresh docs"
Cohesion: 0.33
Nodes (6): Diagram, Result, Rules and states, Steps, Trigger, W07 Refresh docs

### Community 158 - "W01 One prompt"
Cohesion: 0.40
Nodes (5): Diagram, Result, Rules and states, Trigger, W01 One prompt

### Community 159 - "W02 First setup and onboarding"
Cohesion: 0.40
Nodes (5): Diagram, Result, Rules and states, Trigger, W02 First setup and onboarding

### Community 160 - "W03 Add docs"
Cohesion: 0.40
Nodes (5): Diagram, Result, Rules and states, Trigger, W03 Add docs

### Community 161 - "W04 Update and auto-add"
Cohesion: 0.40
Nodes (5): Diagram, Result, Rules and states, Trigger, W04 Update and auto-add

### Community 162 - "W05 Learning from use"
Cohesion: 0.40
Nodes (5): Diagram, Result, Rules and states, Trigger, W05 Learning from use

### Community 163 - "W08 Other hosts"
Cohesion: 0.40
Nodes (5): Diagram, Result, Rules and states, Trigger, W08 Other hosts

### Community 164 - "Doc layout for a code base"
Cohesion: 0.40
Nodes (5): Doc layout for a code base, Folders, Index (`docs/README.md`), Keep it lean, Workflow page

### Community 165 - "scripts"
Cohesion: 0.40
Nodes (5): scripts, lint, prepack, privacy, test

### Community 166 - "gabriel: business docs"
Cohesion: 0.50
Nodes (4): gabriel: business docs, Which doc?, Who uses it, Workflows

### Community 167 - "Architecture"
Cohesion: 0.50
Nodes (4): Architecture, How a prompt is handled, Related, Where the detail is

### Community 168 - "getReranker"
Cohesion: 0.50
Nodes (4): dependencies, @huggingface/transformers@4.3.2, @huggingface/transformers, getReranker()

### Community 169 - "01 Domain map"
Cohesion: 0.67
Nodes (3): 01 Domain map, Data on disk, Where the parts meet

### Community 170 - "03 State machines"
Cohesion: 0.67
Nodes (3): 03 State machines, Doc-set map, Learned link

### Community 171 - "gabriel repo docs"
Cohesion: 0.67
Nodes (3): gabriel repo docs, How the docs connect, Which doc?

## Ambiguous Edges - Review These
- `Retrain keep rule (0.3.0 entry)` → `No-name retrain always keeps (earlier 0.3.0 entry)`  [AMBIGUOUS]
  CHANGELOG.md · relation: conceptually_related_to

## Knowledge Gaps
- **15 isolated node(s):** `tune-embeddings skill`, `src/tune/requirements.txt (tune Python packages)`, `update skill`, `Graph your code, then write its docs`, `Next step per why line` (+10 more)
  These have ≤1 connection - possible missing edges or undocumented components. (Counts symbols only; 1610 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **9 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Troubleshooting` connect `Troubleshooting` to `docs/README.md`?**
  _High betweenness centrality (0.032) - this node is a cross-community bridge._
- **Are the 70 inferred relationships involving `Meaning and the project map` (e.g. with `mapFor()` and `ehash()`) actually correct?**
  _`Meaning and the project map` has 70 INFERRED edges - model-reasoned connections that need verification._
- **What connects `tune-embeddings skill`, `src/tune/requirements.txt (tune Python packages)`, `update skill` to the rest of the system?**
  _15 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `Embedding Tuning` be split into smaller, more focused modules?**
  _Cohesion score 0.05505952380952381 - nodes in this community are weakly interconnected._
- **Why does `Modules` connect `suggest-cases.js` to `search.js`, `docs/README.md`, `addDocs`, `Codex and Gemini Adapters`, `rerank-pairs.js`, `paths.js`, `Entry and hooks`?**
  _High betweenness centrality (0.028) - this node is a cross-community bridge._
- **Should `search.js` be split into smaller, more focused modules?**
  _Cohesion score 0.06883116883116883 - nodes in this community are weakly interconnected._

### Low-confidence Hints
_AMBIGUOUS edges — the extractor was unsure. Verify before acting on these._

- **What is the exact relationship between `Retrain keep rule (0.3.0 entry)` and `No-name retrain always keeps (earlier 0.3.0 entry)`?**
  _Edge tagged AMBIGUOUS (relation: conceptually_related_to) - confidence is low._