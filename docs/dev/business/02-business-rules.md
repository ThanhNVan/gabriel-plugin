# 02 Business rules

Each rule says what must hold, then where it is enforced. Workflows and states link here. They do not repeat these rules.

## The hook

### R01 Hook never blocks a prompt
Any error in the prompt hook prints nothing.
- Time limits: the hook timeout is 60 s (`hooks/hooks.json`). The map search stops after 11 s (`MK_BUDGET_MS`). The meaning step gives up after 9 s (`EMBED_TIMEOUT`).
- A map read waits at most 1.5 s for a writer (`READ_WAIT_MS`). All reads of one prompt share one deadline, 1.5 s before the budget ends.
- Where: `src/brain.ts` `hook()`, `touchedHook()`, `mapFor()`.

### R02 Short and slash prompts get no context
- A harness or subagent message (for example `<agent-message`) gets nothing: no note, no hint, no history.
- A prompt that starts with `/`, or has fewer than 4 words, gets no rules, map or history. It may still get the setup hint or a tip. `/gabriel <question>` is the exception ([R40](#r40-manual-mode)).
- A pin command is checked first ([R35](#r35-session-pin)).
- Where: `src/brain.ts` `hook()`, `skipReason()`; `src/learn/history.ts` `isAutomated()`.

### R03 Rules block: at most 6 rules and 2400 characters
- At most 6 matched rules per prompt (`MAX_NODES`). Rules under 35% of the best score are dropped (`MIN_RATIO`).
- Lines under `## Always` come first on every prompt. They are not in the 6, but they use the character budget.
- Each rule is cut at 320 characters (`NODE_CHARS`). The block stops at 2400 characters (`MAX_CHARS`).
- Codex caps the whole block at 9000 characters (`src/hosts/codex.ts` `maxChars`).
- Where: `src/core/rules.ts` `rank()`; `src/brain.ts` `format()`, `capText()`.

### R04 Rules already in context are not repeated
Notes in the host's always-loaded file (for example `CLAUDE.md`), and files it imports with `@file`, are never returned.
- Where: `src/core/rules.ts` `importedByContext()`, `build()`, `rank()`.

### R05 Rule lines with a secret are never stored
A rule block with the word key, token, secret or password, and a 24-plus character string, is skipped.
- Where: `src/core/rules.ts` `SECRET`, `build()`.

### R06 Prompt history hides secrets and has a size cap
- `redact()` hides bearer tokens, `sk-` keys, and values after key, token, secret, password or license names.
- A prompt over 8000 characters is cut. A prompt equal to the last saved one is not saved again.
- Where: `src/learn/history.ts` `redact()`, `append()`.

### R07 An item is not sent twice in one session
- Each item line (a rule, a map line or a similar earlier prompt) is sent once per session. A repeat is dropped, and the user sees a count.
- The seen list resets on a compaction and every 30 prompts.
- An item counts as sent only after the output is written. Seen files older than 7 days are removed.
- Where: `src/brain.ts` `dedupe()`, `save()`.

## The map

### R08 Map block: at most 6 doc hits and 6 code hits, 2200 characters
- At most 6 doc hits and 6 code hits (`MAX_DOCS`, `MAX_CODE`). With a reranker (`rerankModel`), up to 8 code hits (`GABRIEL_CODE_MAX`). At most 2 hits per file. No code hit under 30% of the best score.
- Each doc snippet is cut at 210 characters (`DOC_CHARS`). The block stops at 2200 characters (`MAX_CHARS`). A map that is asked for (`gabriel_search`, `/gabriel <question>`) stops at 4000 (`ASK_CHARS`). There, each doc and code line ends with its id, `[<set>#<id>]`. Ids do not count.
- With a reranker, an asked map ends with a `more code (names only)` line: up to 12 more class names with their ids (`MORE_CODE` in `src/learn/rerank.ts`). This line does not count either.
- The first 2 code lines are kept (`CODE_KEEP`). A doc line that does not fit is dropped.
- Named pairs: a shown `XCommand`, `XQuery` or `XRequest` gives its slot to its `XHandler` from the same folder, if not shown yet.
- With trained weights (`rank.json`) and the prompt's meaning vector, docs get two passes. Pass 1 takes at most 2 sections per file. Pass 2 fills an empty slot with a 3rd section of a file. Only docs within 3 points of the top score count. Otherwise: at most 2 sections per file, and none under 30% of the best score.
- Where: `src/map/search.ts` `search()`; `src/map/rank.ts` `rankDocs()`; `src/map/search-code.ts` `pairHandlers()`; `src/map/format.ts` `format()`.

### R09 One doc set leads; a close second gets a short block
- The best doc set leads. A second doc set within 0.4 points (`ALSO_CLOSE`) gets a short block: 1100 characters (`ALSO_CHARS`), 2 docs and 2 code lines.
- Where: `src/map/search.ts` `searchAll()`; `src/map/format.ts` `format()`.

### R10 General docs answer only when no doc set does
- The fallback doc set (public background docs) is asked only when the best doc-set score is under 1.6 (`FALLBACK_IF_WEAKER_THAN`).
- It leads only when its score is at least 0.8 above the best doc-set score (`FALLBACK_FIRST`). A pin, a name in the prompt or the working folder is a choice, and it blocks the lead. At least 0.3 above (`FALLBACK_MARGIN`), it adds a short block. Otherwise it is left out.
- The block says it is background reading, not a rule of this repo.
- Where: `src/map/search.ts` `searchAll()`; `src/map/shared.ts` `FALLBACK_*`; `src/map/format.ts` `format()`.

### R11 Session gate (opt-in)
- On a doc set with `"sessionGate": true`, a weak match is dropped. It is kept if the prompt names the set or the working folder contains its name.
- The set is dropped only when this session has had no map of it yet (`hadMap()` is false). A set that is the only pin is not gated ([R35](#r35-session-pin)).
- Default: off.
- Where: `src/map/search.ts` `searchAll()`, `hadMap()`, `SESSION_STRONG`; `src/core/projects.ts` `DEFAULTS`.

### R12 A named doc set gets the prompt first
- An alias in the prompt adds 1.2 points (`ROUTE_NAMED`). If one alias sits inside a longer alias that also matches, only the longer one counts.
- A `cwdHints` match in the working folder adds 0.3.
- `add-docs --code <repo>` sets `cwdHints` to the repo's lower-case name, or its git repo's name.
- Where: `src/map/search.ts` `searchAll()`, `namedProjects()`; `src/setup.ts` `codeHintName()`.

### R13 A map is a lead, not proof
The map block says to confirm in the code, and that the map may be old. A `↔` line is a one-hop link with no direction.
- Where: `src/map/format.ts` `format()`; `skills/map/SKILL.md`.

## Rules graph

### R14 Old and expired memory notes
- A memory note older than 30 days (`STALE_DAYS`) shows `old note: verify`.
- A note with `valid-until: <date>` is dropped once that date has passed. An invalid date keeps the note and adds a warning.
- A note with `supersedes: <name>` drops the older note with that name.
- Where: `src/core/rules.ts` `build()`; `src/brain.ts` (the `old note: verify` text).

### R15 Default preferences only without a preferences.md
The plugin's `defaults/preferences.md` is used only when the rules home has no `preferences.md`.
- Where: `src/core/rules.ts` `sources()`.

## Keeping maps current

### R16 A doc set map is rebuilt when its sources change
A map is stale when the graph file, a doc file (time and size), the map format (`DB_VERSION`) or the meaning model changes.
- Where: `src/map/build.ts` `stale()`, `sources()`; `src/map/shared.ts` `DB_VERSION`.

### R17 The old map serves until the new one is ready
A build writes a temp file. Its rows replace the old rows in one transaction (`BEGIN IMMEDIATE`). A failed build leaves the old map.
- Where: `src/map/build.ts` `build()`, `integrate()`.

### R18 Background builds: one at a time, checked each minute
- The hook checks for stale maps at most once a minute. It starts a build for the first stale doc set. A set whose graph file is missing is skipped.
- One background build runs at a time. Its lock `mk.lock` names the set and counts as held for 10 minutes (`MK_LOCK_MS`). A build clears it when the lock is empty or names its own set.
- Where: `src/brain.ts` `refreshMapInBackground()`, `build-mk` mode.

### R19 New doc folders join only when they hold files
- A folder under `<data>/docs/` becomes a doc set only when it holds a file. Hidden files do not count.
- With `projects.json`, `/gabriel:update` adds such folders. The hook starts that update in the background at most once per 10 minutes.
- Where: `src/brain.ts` `registerNewDocFolders()`; `src/setup.ts` `update()`; `src/core/projects.ts` `hasFiles()`.

### R20 Without projects.json, every folder with files is a doc set
- Where: `src/core/projects.ts` `loadConfig()`.

### R21 Folder names are short and plain
- A name uses lower-case letters, digits, `-` and `_`. It starts with a letter or digit. It has at most 40 characters.
- Where: `src/core/paths.ts` `checkName()`, `NAME`.

### R22 add-docs refuses a used name or a huge folder
- A name already in `projects.json` is refused. `--copy` never overwrites a folder.
- A folder over 20000 files or 500 MB needs `--yes`.
- `--code <repo>` without `graphify-out/graph.json` stops before any write ([R33](#r33-a-code-graph-must-exist-and-match-the-docs)).
- Where: `src/setup.ts` `addDocs()`, `MAX_DOC_FILES`, `MAX_DOC_BYTES`.

## Learning from use

### R23 A learned link needs two confirmations and fades
- A learned link joins search after 2 confirmations (`LEARN_MIN_N`). Its weight halves every 45 days (`HALF_LIFE_DAYS`).
- A link under 0.02 (`LEARN_PRUNE`) is removed at the next map build. A link adds at most 45% of the strongest unlearned score (`LEARN_CAP`).
- Where: `src/map/search.ts` `search()`; `src/learn/mk-learn.ts` `effective()`; `src/map/build.ts` `integrate()`.

### R24 Learned links never start a search
Learned links only spread a search that words or meaning already started. They never pass the gate alone.
- Where: `src/map/search.ts` `search()`.

### R25 A file counts once per map, within 45 minutes
- A file opened or edited counts only if the same session showed a map at most 45 minutes earlier (`LEARN_WINDOW_MS`). The file must be in that map.
- Each file counts once per map.
- Where: `src/learn/mk-learn.ts` `touched()`.

## Eval and tuning

### R26 Retrain keeps new weights only when the strict score does not fall
- The new strict count must be at least the old one. `--force` keeps the new weights anyway. A replaced rank file is saved next to it as `rank.prev.json` (`code-rank.prev.json` for the code kind).
- A missing count decides: no new count keeps the current weights; no old count keeps the new ones.
- With no `eval-cases.json`, retrain only writes suggested cases.
- Where: `src/learn/retrain.ts` `keepNew()`.

### R27 Model tune keeps the tuned model only when it wins
- Kept only if the held-out total rises. No project's held-out count may fall by more than 1. The full strict, quiet and code totals must not fall.
- A project with no code case files has no code score. `--force` keeps the tuned model anyway.
- Where: `src/tune/tune.ts` `decide()`, `rollBackModel()`, `caseFilesOf()`.

## Tips and hints

### R28 One tip per session
- A session gets at most one tip, in order.
- Tips are off when `projects.json` has `"tips": false` or does not exist.
- Where: `src/cli/tips.ts` `tipFor()`.

### R29 Setup hint until setup is done
- The setup hint shows once per session until the data folder has `mk.db`, `projects.json` or `docs/`.
- Where: `src/brain.ts` `setupHint()`.

## Setup and hosts

### R30 Nothing leaves the machine after setup
- A prompt loads the meaning model from local files only (`local_files_only`). It is downloaded only in setup step 5 (`fetchModel()`) and by `brain.ts build`.
- Setup makes network calls only for `npm ci`, the meaning model download (step 5), and, for the optional tune run, pip. Stack docs are fetched only when the user picks them.
- Where: `src/core/embed.ts` `getEmbedder()`; `src/setup.ts` `run()`; `src/brain.ts` `build` mode.

### R31 Host hook files change only with --apply, after a backup
- Without `--apply`, `setup.ts --host` prints the config and changes nothing.
- With `--apply`, the new file is checked as JSON, the old file is backed up, then the new file is written. Other hooks stay.
- `--remove-host` removes only gabriel's entries.
- Where: `src/setup.ts` `hostSetup()`, `addGabriel()`, `removeGabriel()`.

### R32 Old data is copied, never deleted
Setup step 6 copies data from `~/.claude/brain`, and only with `--yes`.
- Where: `src/setup.ts` `run()`, `OLD_BRAIN`; `src/cli/migrate-data.ts` `migrate()`.

## Code graph

### R33 A code graph must exist and match the docs
- A doc set whose `graph` file is missing fails with `graph not found`. The old map stays.
- `add-docs --code <repo>` needs `<repo>/graphify-out/graph.json`. It never falls back to the docs folder.
- A build where under 1% of doc sections link to code prints a wrong-repo warning and finishes. A section links by a cited file path or a backticked name ([How matching works](../technical/05-matching.md#map-build)).
- `add-docs <name> --code <repo> --relink` sets only that set's graph entry (the `graph` key) and rebuilds its map. `mk-status all` shows `GRAPH MISSING` when the file is gone.
- Where: `src/map/build.ts` `build()`; `src/setup.ts` `addDocs()`, `relinkDocs()`; `src/map/shared.ts` `graphPathOf()`.

## Chain and session pin

### R34 Two links away: code names
- After the `↔` lines, the search adds code names reached by two strong links (weight 0.6 or more) from the top code hits. The name must contain the hit's name stem.
- The stem is the first `stem` PascalCase parts, without a leading verb (`CHAIN_VERBS`) or trailing role words (`CHAIN_ROLES`). Stem parts must appear in order.
- An event handler named `On<stem>...` is also found by name, with no graph path.
- At most `max` such lines per search. A node with more than `SEED_HUB` links is never added. `format()` marks each line `2 links away`.
- Per doc set, `chain` in `projects.json` sets `seeds` (0 to 10), `max` (0 to 10) and `stem` (1 to 6). Defaults: 4, 3, 3 (`CHAIN_DEFAULT`). A bad value falls back to the default. An out-of-range value is clamped.
- Where: `src/map/search-code.ts` (two-hop block); `src/map/shared.ts` `CHAIN_*`, `chainNum()`; `src/core/projects.ts` `loadConfig()`; `src/map/format.ts` `format()`.

### R35 Session pin
- A pin is a list of doc sets for one session. Its check runs before the [R02](#r02-short-and-slash-prompts-get-no-context) gate. The reply is a note only.
- `gabriel use a b` sets the list. `gabriel use +c` adds to it, only when every word has a `+`. Mixed words set the list and drop the `+`.
- `gabriel use auto` clears the pins and sets auto mode ([R40](#r40-manual-mode)). `gabriel use manual` sets manual mode.
- A prompt is a pin command when it has one word after `use`. It is also one when it has 2 to 6 words, each a set name, an alias or a near-miss. Otherwise it is searched.
- Names: the whole word, in any case. `esg-tool` is not `esg`. Duplicates drop. The fallback docs cannot be pinned. At most 5 sets (`MAX_PINS`).
- A near-miss is at most 2 letters off (a swap counts as 1) and under half the word long (`nearName()`). It pins nothing. The reply asks the user to type the fixed command.
- An unknown word gets an error reply that lists the set names. The pin stays.
- File `<data>/seen/<session>.pin` holds one name per line. Each pinned prompt refreshes it. It ends 7 days after its last use ([R07](#r07-an-item-is-not-sent-twice-in-one-session)). A removed set drops out. With no set left, the search runs unpinned.
- While pinned, only the pinned sets are searched. The top set gets the full block. Other matching pinned sets get a short block. With 2 or more pins, the session gate hides gated sets from the top. With 1 pin, it does not apply.
- Notes in a pinned session start with `📌 pinned: <names>`. Error replies show this line. Success replies do not.
- Unpinned, with 2 or more doc sets, each map note ends with a 💡 line that suggests `gabriel use <set>`. A setup hint, warning or tip takes that line first.
- No session id: nothing changes, and the reply says so. A failed pin check lets the prompt go on.
- Where: `src/cli/pin.ts` `parsePin()`, `getPins()`, `setPins()`, `touchPin()`, `nearName()`, `MAX_PINS`; `src/brain.ts` `pinNote()`, `livePins()`, `noteHint()`; `src/map/search.ts` `searchAll()`.

### R36 Exact code lines
- Each code name in the map, and each `↔` neighbour, shows where it is defined in the set's repo folder. The file is read on each prompt. The mark is `(<file>:<line> ✓)`.
- If the file is gone but the name is in another file of the repo, the mark is `(<file>:<line> ✓ moved)`.
- If the name is not found, the mark is `(<file>, not found in repo)`. A neighbour with no file, an outside library name, shows `(external)`.
- A set with no repo folder keeps the graph's line, with no mark.
- Limits: at most 30 files, 2 MB each, 5 s per prompt (`MAX_FILES`, `MAX_BYTES`, `BUDGET_MS`). A file past a limit keeps the graph's line.
- `add-docs --repo` checks the folder first. It must be a git repo, with the graph's commit in its history. At least 80% of 200 sampled graph files must be in it (`checkRepo()`).
- Where: `src/map/repo.ts` `checkRepo()`, `exactLines()`, `defLine()`; `src/setup.ts` `checkRepoArg()`; `src/map/format.ts` `where()`.

## Warnings

### R37 Drift warning
- A warning, not a tip. It shows on every other prompt of a session while the drift lasts (`DRIFT_EVERY`). `"tips": false` does not turn it off.
- It says at most three things, one per case:
  - The code graph is behind: 10 or more changed code files (`DRIFT_FILES`). Run `/gabriel:refresh-docs <name>`.
  - The docs were last checked more than 7 days before the latest code commit (`DOCS_STALE_DAYS`). Run `/gabriel:refresh-docs <name>`.
  - A set with a repo was never checked, and its graph drift is 10 or more files.
- A background run writes the counts to `drift.json` at most once an hour.
- `docs-checked <name>` records the repo HEAD in `docs-checked.json`. `/gabriel:refresh-docs` runs it last.
- Where: `src/brain.ts` `driftNote()`, `refreshMapInBackground()`, `docs-checked` mode; `src/map/repo.ts` `graphDrift()`.

### R38 Miss warning
- A warning, not a tip. Only touched code files count. They are files in the set's repo folder, with an extension the graph uses for code, that are not in the map.
- At most 20 misses are kept per session. At 3 or more, the hook note says once per session that the code graph may be old.
- `docs-checked <name>` clears the miss lists. `"tips": false` does not turn it off.
- Where: `src/brain.ts` `touchedHook()`, `isRepoCodeFile()`, `noteMiss()`, `missNote()`.

## Plugin cache and manual mode

### R39 No doc set inside the plugin cache
- A plugin update replaces the installed copy in `.claude/plugins/cache`. So `add-docs` and `--relink` refuse a docs or `--code` folder inside that cache.
- A git clone of the plugin is allowed.
- With `--copy`, a docs folder in the cache is allowed, because the copy goes to `<data>/docs/<name>`. A graph left in the cache is not linked.
- The refusal names the safe folder `<data>/this-machine-repo-docs/<name>`, which setup offers as the default ([DOC-LAYOUT](../DOC-LAYOUT.md)).
- Where: `src/core/paths.ts` `insidePluginCache()`; `src/setup.ts` `pluginPathRefusal()`, `addDocs()`, `relinkDocs()`.

### R40 Manual mode
- In manual mode, the map runs only on a prompt that starts with `/gabriel ` (a space or the end after it). The text after it is searched. Other prompts get no map and no note.
- `/gabriel` alone gets the hints only. `/gabriel:<skill>` is not a map request. Pin commands still work.
- The default comes from `projects.json` `"mode"`: `"manual"`, or `"auto"` for any other value.
- `gabriel use manual` and `gabriel use auto` set the choice for one session. It is kept in `seen/<session>.mode` and removed after 7 days.
- Where: `src/brain.ts` `askedQuestion()`, `isManual()`, `hook()`; `src/cli/pin.ts` `getMode()`, `setMode()`; `src/core/projects.ts` `loadConfig()`.

### R41 Code meaning seeds (opt-in)
- On a doc set with `"codeVec": true` in `projects.json`, the spread gets extra seeds: the class names closest in meaning to the prompt. Off by default.
- A class name counts at a meaning score of `CODE_VEC_FLOOR` (0.4) or more, at most `CODE_VEC_MAX` (6) names.
- When the set has a code question index, a class also scores by its best question, times `CODE_Q_WEIGHT` (0.9).
- Where: `src/map/search-code.ts` `seedCodeByMeaning()`, `vecSims()`; `src/map/shared.ts`; `src/core/projects.ts` `DEFAULTS`.

### R42 Full-project preset
- `/gabriel:setup --full-project` builds, for one code repo: the graph, a full docs set from `templates/full-project/guides/`, and 7 project skills. The steps are in `skills/setup/full-project.md`.
- It asks every input in one round, and shows the output list before it writes. Later it asks only about installs, optional graph passes and unsupported languages.
- It never overwrites a file it does not own. The manifest `.gabriel-manifest.json` (`src/core/manifest.ts`) records each file it creates.
- Every graph node and tracked source file gets a catalog row (`tools/project-coverage.ts build`). `tools/project-coverage.ts check` must print `coverage-check: 0 hits`. Source types come from `src/map/repo-files.ts`.
- Skills: `tools/make-project-skills.ts` writes `~/.claude/skills/<name>-<kind>/`. With `--force`, an existing file is kept as `SKILL.md.bak` (then `.bak2`, `.bak3`). `--undo` runs the manifest undo.
- Each doc gets `tools/check-docs.ts`, `tools/check-claims.ts` and `test/test-mermaid.ts`. The mermaid test prints a skip line, with exit 0, when its dev packages are missing.
- Where: `skills/setup/full-project.md`, `src/core/manifest.ts`, `src/map/repo-files.ts`, `tools/project-coverage.ts`, `tools/make-project-skills.ts`.

## Asked class type

A question asks for a class type when it has a cue word, for example "endpoint" or "api" for a controller (`askedKinds()` in `src/map/code-kind.ts`). The two rules below add chain lines: a chain line follows its source hit in the map.

### R43 Controller of a shown handler
- A question that asks for a controller gets the controller whose method sends work to one of the top 6 code hits. The path is the `handler` table: a controller method sends to the hit class or to one of its methods.
- At most 1 controller per hit and `SENDER_MAX` (2) per search. A name already in the list is not added. A node with more than `SEED_HUB` links is never added.
- A map with no `handler` table keeps its list.
- Where: `src/map/search-code.ts` `addSenders()`; `src/map/search.ts` `search()`.

### R44 Class that a shown doc section names
- It runs only when the question asks exactly one class type. It stops when a code line is already a class of that type that a shown doc section names. A shown class of that type that no shown doc names does not stop it.
- It adds classes of that type that the shown doc sections link to, at most `DOC_NAMED_MAX` (2). With a prompt vector, the closest in meaning come first. Without one, doc order is kept.
- A section that links more than `DOC_NAMED_LINKS` (300) code nodes is a catalog, and is skipped. So is every section of a file that links more than `DOC_NAMED_FILE_LINKS` (2000).
- Where: `src/map/search-code.ts` `addDocNamed()`; `src/map/search.ts` `search()`.
