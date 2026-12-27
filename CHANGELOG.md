# Changelog

## Unreleased

- Routing: the general docs no longer lead when the user chose the project by a pin, a name in the prompt or the working folder (`searchAll()` in `src/map/search.ts`). Before, the project got only the short second block, and right answers were cut. Answers that reach the agent: held-out 232 -> 238/300, 0 worse. On the tuning sets the lead changes for 25 questions: 17 -> 20 right, 0 worse. Test: `test/test-fallback-lead.ts`.
- Map block: every code line now has its id, so `gabriel_read` can open it. Before, a class that the reranker added had none, and only 34% of the code lines had one. The ids do not count toward the character limit (`format()` in `src/map/format.ts`). Test: `test/test-rerank.ts`.
- Map block: an asked map ends with `more code (names only)`: up to 12 more class names with ids (`MORE_CODE` in `src/learn/rerank.ts`). It names the asked class for 9 more held-out questions (247/300 in total). The block grows from 4,208 to 4,861 characters on average. Test: `test/test-rerank.ts`.
- Tuning: the training pairs now leave out the questions of every `*-do-not-train.json` file, not only the default case files (`caseQuestionSkip()` in `src/tune/export-pairs.ts`). The check ignores case and extra whitespace (`questionKey()` in `src/tune/code-pairs.ts`). Test: `test/test-tune-pairs.ts`.
- Map block: a map that is asked for (`gabriel_search`, `/gabriel <question>`) now holds 4000 characters, not 2200 (`ASK_CHARS` in `src/map/shared.ts`). Docs filled the old block, and many code names were cut. Answers that reach the agent: held-out 191 -> 229/300, tuning sets 399 -> 418/474, 0 worse. Test: `test/test-retrieval.ts`.
- Eval: `judgeRendered()` in `eval/eval-map.ts` scores the block that `gabriel_search` returns. It no longer stops at the first `↔` line, which counted later code names as cut. Older rendered numbers are too low. Test: `test/test-retrieval.ts`.
- Code search: a question that asks for a controller now shows the controller that sends work to a shown handler (`addSenders()` in `src/map/search-code.ts`). It follows the `handler` table, not a name guess. Held-out strict 227 -> 230/300. Test: `test/test-code-steps.ts`.
- Doc search: a 3rd section of a doc can fill a doc slot that is still empty (`rankDocs()` in `src/map/rank.ts`). Held-out strict 230 -> 231/300, tuning sets 420 -> 427/477. Test: `test/test-retrieval.ts`.
- Code search: when the question asks one class type, the map adds up to 2 classes of that type that a shown doc section names (`addDocNamed()` in `src/map/search-code.ts`). A shown class of that type that no shown doc names does not stop it, and a catalog file (over 2000 code links) is skipped. Held-out strict 231 -> 239/300. Test: `test/test-code-steps.ts`.
- Eval: a section label in a case matches as a regular expression or as plain text (`secOk()` in `eval/eval-map.ts`). A heading with `(` or `[` now matches itself. Held-out strict 223 -> 227/300 with no search change. Test: `test/test-eval-map.ts`.

- Doc search: a question cue (who, trigger, never, refused ...) now shows the matching section of the top doc, for example "Unhappy paths" (`cueSwap()` in `src/map/section-cue.ts`). Held-out strict 202 -> 204/300, tuning sets 385 -> 387/432. Test: `test/test-section-cue.ts`.
- Build: removed synonym mining and the `layers` table (`mine-synonyms.ts`, `layerPartners()`, `minedGroups()`). Search never used them; the held-out score is the same without them. `mk-status` no longer shows their counts.
- Eval: `--why` adds a miss cause to each row (`rowWhy()` in `eval/eval-map.ts`), and the pool dump now holds each item's features. Test: `test/test-eval-map.ts`.
- Eval: a case of another project routes from that project's folder, not from `--cwd` (`caseCwd()` in `eval/eval-map.ts`). ESG 13 -> 16/16, AIPO 4 -> 5/7; older per-project numbers are not comparable. Test: `test/test-eval-map.ts`.

- Mistakes: an agent job prompt (it starts with `RUN-ID:`) is no longer saved as a mistake, and a map rebuild deletes old ones (`isAgentPrompt()` in `src/learn/mk-learn.ts`). On real data, 137 of 178 distinct mistake prompts were agent jobs, not user questions. Test: `test/test-mistakes.ts`.

- Code rank: new feature `asked type match` (`src/map/code-kind.ts`). A question that asks for an endpoint, a component, a repository, a handler or a frontend service now ranks names of that type higher. The code rank file has 13 features; a 12-feature file no longer loads.
- Code rerank: the map shows up to 8 code names, not 6 (`GABRIEL_CODE_MAX`). Held-out strict 90 -> 92/150, map 3.6% longer.
- Code rerank: the live map now scores all 50 code pool items (`LIVE_POOL` 20 -> 50 in `src/learn/rerank.ts`). At 20, most class names found by meaning sat past the cut. Held-out strict 77/150 -> 83/150, right doc or code 91 -> 97; tuning sets unchanged; about +0.8 s median per prompt. Test: `test/test-code-rank.ts`.
- Tune: `--doc-q` (on `tune.ts` and `export-pairs.ts`) adds doc-question pairs to training, from `doc-questions.json` and `section-questions-*.json`. Stale keys, eval questions and held-out doc files are skipped. See [TUNING](docs/user/TUNING.md). Test: `test/test-tune-pairs.ts`.

- Claude Code and Codex get the map through MCP, not the prompt hook. The hook runs `hook --no-map`: rules and pins only. `/gabriel <question>` still shows the map. A pinned session tells the agent which sets to pass to `gabriel_search`. The `PostToolUse` `touched` hook is gone for both: `gabriel_read` learns. Run `node src/setup.ts --host codex --apply` again: it removes the old Codex `touched` hook.
- Pull tools: `gabriel_search` and `gabriel_read` use the MCP server `src/mcp/server.ts`. The CLI supports `context --project` and `read <id>`.
- TypeScript: all code in `src/`, `test/`, `eval/`, `tools/` and `eslint.config.ts` is strict TypeScript with no `any`. Node runs the `.ts` files directly (no build step); `npm run typecheck` checks the types and `npm run lint` uses typed rules. The Node floor is now 24 (was 22.5). Run commands name the `.ts` file, for example `node src/brain.ts mk-status all`. The old `.js` entry files are gone: run `node src/setup.ts --host codex --apply` (or `gemini`) again so the host hook names `brain.ts`.
- Repo layout: `src/` is grouped by job (`core/`, `map/`, `learn/`, `cli/`, `hosts/`, `tune/`); `src/brain.ts` and `src/setup.ts` keep their paths. `src/map/mk.ts` is split into `build.ts`, `search.ts`, `search-code.ts`, `rank.ts`, `code-text.ts`, `format.ts`, `shared.ts` and `src/learn/mk-learn.ts`, and stays as the public facade. Per-set files live in `sets/<name>/` in the data folder; an old `private/<name>/` folder still works until it is migrated. All docs are in `docs/`: `docs/user/` (doc set `gabriel`), `docs/dev/` (doc set `gabriel-dev`) and the index `docs/README.md`. The code graph is in `graphify-out/` at the repo root.
- Learner: the mistakes table supports mistake memory with `build-memory`, learned questions with `learn-dq`, and rank networks with `train-rank` and a code rank file. `mistakes --forget` clears learned mistake data; see [PRIVACY](docs/user/PRIVACY.md#deleting-everything). Held-out strict rose from 69/150 to 75/150 with the code network on. The doc network stayed off: 46/69 versus 48/69. Tests: `test/test-mistakes.ts`, `test/test-memory.ts`, `test/test-learn-dq.ts`, `test/test-train-rank-mistakes.ts`, `test/test-nn-rank.ts`, `test/test-code-rank.ts`, `test/test-privacy-learn.ts`.
- Retrieval precision (Makillez, 2026-11-30). The map never read `business-domain-docs/`: with `layout: 'auto'`, `listDocs()` reads only `technical-docs/` when that folder exists. Setting `layout: 'all-md'` and skipping `for-non-dev` in `projects.json` adds 38 business docs. Check half, run once: 85% strict (186/218), 92% right doc or code, workflow questions 34/41. Before: 77% strict on the old full set, workflow 21/83. Leaks are still high: 5/16 unrelated questions stay quiet. Record: `work/plans/DEV-LOG.md`.
- Map: a weak match (best < 0.9) made of common dev words (specificity < 3 against the general docs) shows no project map (`genericGate()` in `src/map/search.ts`). Check half: 2 of 10 leaks fixed, 1 of 248 answers lost. Test: `test/test-specificity.ts`.
- Eval: a `none` case can set `notProject`. New flag `--session-gate`.
- Eval: `--rerank` follows the hook's rerank path. `--json` rows add `q`, `shown`, `cands`, `codeShown`, `noise` and `topScore`. A `noise:` summary line. `eval/split-halves.ts` sets disjoint tune and check halves. The set list adds `blind7` and `blind8`. Tests: `test/test-eval-map.ts`, `test/test-split-halves.ts`.
- Reranker: each reranked code item keeps its score as `rs`. `trimByScore()` in `src/learn/rerank.ts` is off by default (`TRIM_FLOOR`, `TRIM_GAP`): the reranker scores of leaks overlap the scores of real answers. Test: `test/test-rerank-trim.ts`.

- Full-project preset: `/gabriel:setup --full-project` makes, for one code repo, the graph, a full docs set (27 guides in `templates/full-project/guides/`), and 7 project skills (`tools/make-project-skills.ts`). Every graph node and source file gets a catalog row (`tools/project-coverage.ts`). A manifest (`src/core/manifest.ts`) records each created file, so a rerun resumes and `--undo` removes only unedited files. Rule: [R42](docs/dev/business/02-business-rules.md#r42-full-project-preset).
- Full-project review fixes: `--force` never overwrites an old skill backup (`.bak2`, `.bak3`); undo also removes the catalog `README.md`; split catalog parts are named `<part>~2.md` (no clash with a `src-2` folder); a coverage item with no catalog row is a hit; more source types count (`.ex`, `.fs`, `.vb`, `.phtml` and others); the generated update-docs skill uses the real `project-coverage.ts` arguments; `--full-project --dry-run` writes nothing; a skipped Mermaid check is not a pass.
- ASD-STE100 writing rules: full set in `defaults/preferences.md`, the limits in the full-project guides (`conventions.md`), and a Writing section in each of the 7 generated skills. The prompt hook sends lines under a `## Always` heading on every prompt (`rank()` in `src/core/rules.ts`); the defaults put the ASD-STE100 rule there. Test: `test/test-rules-always.ts`.
- Full-project step 2b: optional graph passes that add the missing links (events, interface calls, HTTP routes, tables), built from `docs/user/GRAPH-ENHANCEMENT.md` into `<home>/tools/graph-passes/`, with a scorecard check and a "Next" list of suggestions. The generated update-docs skill reruns them.
- `check-claims.ts` accepts `export default function` and Python `async def` as definitions.
- Claim check for any repo: `tools/check-claims.ts` reads all tracked and new source files (`src/map/repo-files.ts`), not only `.js`/`.py` in four folders. A `name()` claim passes only when the name is defined (JS/TS, Python, C#, Java, Kotlin, PHP, Go, Ruby, SQL). Other source types print `unchecked: <ext>`.
- `defaults/preferences.md` adds the reuse, no-repeat, home-path and ASD-STE100 rules. `test/test-mermaid.ts <folder>` checks the diagrams in another folder. `eval-map.ts --no-code-vec` turns code meaning seeds off for one run.
- Map reads wait for a map writer: each read of `mk.db` waits up to 1.5 s (`openRead()` in `src/map/shared.ts`), and all reads of one prompt share one deadline set by `mapFor()`. `mk.db` now uses WAL (`openMain()`), so a search reads the old map while a rebuild commits. Live test during a Makillez rebuild: 213/213 searches showed a map. Before, a search during a rebuild failed at once with `database is locked` and showed no map. Test: `test/test-read-lock.ts`. Rule: [R01](docs/dev/business/02-business-rules.md#r01-hook-never-blocks-a-prompt).
- Opt-in code meaning seeds: `"codeVec": true` per doc set adds the class names closest in meaning as spread seeds, after the gate. Off by default: the check half gained scenario cases (Makillez 20/50 to 23/50) but no exact cases. Rule: [R41](docs/dev/business/02-business-rules.md#r41-code-meaning-seeds-opt-in). Eval flags `--code-vec*`.
- Code question index: `build-dq --code` embeds `code-questions.json` (LLM-written questions per class) into `dqc.<project>.bin`. With `codeVec` on, a class also scores by its best question (weight 0.9). Makillez check half: exact 19/35 to 20/35, scenario 23/50 to 25/50. Eval flag `--code-q-weight`.

- Map build: the progress line names its phase (`docs`, `headings`, `code names`) and shows %. Before, the code-names phase printed nothing, and a slow meaning model looked hung. Code: `src/map/build.ts` `build()`.
- User command template: `templates/user-command/gabriel.md` gives a `/gabriel <question>` command outside the plugin (Claude Code or Codex CLI). See the README section "Add your own skill or command".
- Manual mode: set `"mode": "manual"` in `projects.json`, or type `gabriel use manual` for one session. The map then runs only on `/gabriel <question>`. `gabriel use auto` turns it back on for the session. Rule: [R40](docs/dev/business/02-business-rules.md#r40-manual-mode). Code: `src/brain.ts` `askedQuestion()`, `isManual()`; `src/cli/pin.ts` `getMode()`, `setMode()`.
- Map: after a meaning model change, the prompt is embedded even before the rule vectors are remade (`searchFull()` in `src/brain.ts`). Before, every map search ran on words only until then.
- A doc set's `graph` entry can be an absolute path (`graphPathOf()` in `src/map/shared.ts` and `build()` in `src/map/build.ts`).
- Tune: with no `--venv`, `tune.ts` picks the first `<data>/tune-venv*` whose torch sees a GPU. `--projects a,b` trains and scores only those sets. See [TUNING](docs/user/TUNING.md).

- Map: a shown `XCommand`, `XQuery` or `XRequest` name is swapped for its `XCommandHandler` from the same folder. Strict exact on 100 private Makillez cases: check half 15/50 to 23/50. Code: `src/map/search-code.ts` `pairHandlers()`. Rule: [R08](docs/dev/business/02-business-rules.md#r08-map-block-at-most-6-doc-hits-and-6-code-hits-2200-characters).
- Map: "2 links away" matches the name stem without trailing role words, in order, with text between. Event handlers `On<stem>...` are found by name. Chain check half 21/50 to 27/50 (100 private cases). Rule: [R34](docs/dev/business/02-business-rules.md#r34-two-links-away-code-names).
- Eval: `node eval/eval-map.ts --half tune|check` runs one half of a split case file. A case with no half runs in both. See [EVAL](docs/user/EVAL.md).
- Tune: training adds code-name pairs (`src/tune/code-pairs.ts`; `export-pairs.ts --no-code` leaves them out). `train.py --device auto` uses an Intel GPU or CUDA when there is one. The keep rule also needs the code total not to fall, and `tune.ts --force` keeps the model anyway. See [TUNING](docs/user/TUNING.md).
- A session can pin up to 5 doc sets, and each pinned set that matches gets a map block (the top one in full). A typo of a set name pins nothing and asks you to confirm the fixed command. A question that starts with "gabriel use" and has other words is searched as usual. Rules: [R35](docs/dev/business/02-business-rules.md#r35-session-pin). Pin code: `src/cli/pin.ts` `parsePin()`, `getPins()`, `setPins()`, `nearName()`, `touchPin()`.
- A pin now lasts 7 days after its last use, not 7 days after it was set. Error and typo replies show the current 📌 line. A corrupt pin file reads as at most 5 unique names (it could flood the note before).
- `npm test` shows `SKIP` for a check whose dev package is missing, and counts it in the last line.
- `add-docs --code <repo> --repo <folder> --relink` checks the folder against the new graph.
- Removed the unused question-index rescue (`Q_GATE`). Eval scores are unchanged.
- The map can show 2 code types from one file (was 1). gabriel-dev exact eval: 9/15 (was 5/15). Other eval sets unchanged.
- With 2 or more pins, the session gate now hides every gated set from the top, not only the first.
- `brain.ts context` handles `gabriel use ...` like the hook: it gives the pin reply instead of a search.
- `dompurify` is now a declared dev package (the Mermaid test needs it).
- The prompt hook ignores subagent hand-backs (`<agent-message ...>`) and other harness messages: no map, no note, nothing saved to history.
- Privacy scan: an npm version pin such as `pkg@3.4.2` is no longer reported as an email. graphify 0.9.109 puts `package.json` dependencies in the graph.

- Saving a file no longer fails on Windows when antivirus or the indexer locks it for a moment: the rename is retried for about 1 s (paths.ts moveIntoPlace(), used by setup, rules and history).

- macOS joins the CI matrix (with Windows and Linux). Path checks ignore case on macOS too (`paths.ts` `pathKey()`). The "no embeddings" message points to `/gabriel:setup`, not the Windows-only `setup.ps1`.

- Setup asks where the graph and docs go. The default is `<data>/this-machine-repo-docs/<name>` (normally `~/.gabriel`), so all of gabriel's files are in one place and a plugin update never touches them. `add-docs` and `--relink` refuse a folder inside the plugin cache (`.claude/plugins/cache`).

- Token-saving checks for agents: `tools/check-claims.ts` (backticked names in docs exist in the code), `tools/key-ideas.ts` (no code name, link or number lost in a rewrite) and `tools/graph-stats.ts` (graph counts, commit, dangling links). The `refresh-docs` and `setup` skills run them, so the agent reads only flagged lines.
- `docs/user/AGENT-GUIDE.md`: rules, known errors and a finish checklist for the AI agent that runs a gabriel step. The step skills point to it.
- `refresh-docs` and `setup` keep the code repo clean when graphify has no `--graph` flag (copy route), and delete `graph.html` and dated backups. `setup` runs `docs-checked` after it registers a new set. `update` advises `graphify update` over a full rebuild.

- `graphDrift()` in `src/map/repo.ts` counts how far a doc set's code graph is behind its repo HEAD. A new `drift` mode in `src/brain.ts` writes `drift.json`, started at most once an hour in the background. `mk-status all` shows a `drift` line.
- Hook warnings (not tips; they ignore `"tips": false`): a drift note at 10 or more changed code files, a docs note when the docs were last checked more than 7 days before the latest code commit, and a miss note at 3 or more touched files the code graph does not know. The drift and docs note shows on every 2nd prompt while the drift lasts; the miss note once per session.
- New mode `docs-checked <name>` records the repo HEAD the docs match, in `docs-checked.json`. The refresh-docs skill runs it last. The `drift` job reads it; a set never checked gets a note only with a graph drift of 10+ files.
- The miss note counts only code files inside the set's repo folder (not docs, data files, temp files or other folders): `isRepoCodeFile()` in `src/brain.ts`. `docs-checked` clears the miss lists, so a refresh starts the count again.
- `touched()` in `src/learn/mk-learn.ts` says `no named code in the file` (not `file not in the map`) when a mapped file has only short or generic names.

## 0.3.0 (2026-11-15)

- README: a new "Quick start (5 minutes)" section, four steps from install to a first map. The setup warning now points to it.
- `search()` in `src/mk.ts` runs ten helper steps in order. No behavior change.
- `mk-status all` shows each doc set as a short block: a header with its state (`ok`, `STALE`, `no map`, `GRAPH MISSING` or `REPO MISSING`), then its map, graph, repo and fix lines. A blank line separates the sets. The block code is in `src/statusview.ts`.
- Each map note has at most one 💡 line. The setup hint or tip wins over the pin hint. `buildNote()` in `src/brain.ts` builds the note.
- `/gabriel:why "<prompt>"` (`brain.ts why`) says why no map was shown for a prompt, one line per doc set. It writes nothing. `skipReason()` gives the reason a short or automated prompt is skipped.
- Map build: edge keys use the node count, not a fixed base; no behavior change.
- `learn-reset [name]` clears the learned links of one doc set only. An unknown name prints `unknown doc set: <name>`, deletes nothing and exits with 1. `mk-status` counts learned links per doc set.
- Debug log: set `GABRIEL_DEBUG=1` to write each caught error to `<data>/debug.log`. Off by default. Prompt text is never written. The file starts again past 1 MB.
- `/gabriel:refresh-docs <doc set name>` uses the set's code folder and docs folder (from `projects.json`), asks for them if missing, and asks before retrain: skip, keep only if better, or replace anyway. `retrain --force` (`node src/retrain.ts <name> --force`) keeps the new weights even when the strict score falls.
- Setup keeps the code repo clean: onboarding makes `<name>-code-docs/` next to the code, moves the graph into `graphify-out/` there, writes the docs in `docs/` and registers the set with `--code` and `--repo` by itself.
- A code name whose file moved inside the repo is found again and shows `(<file>:<line> ✓ moved)`; a set with a graph but no repo folder gets a `mk-status all` hint (`no repo (add-docs ...)`) and a tip.
- Exact code lines and doc lines. A doc line shows its section's heading line: `doc <file>:<line>` (Markdown, MDX and text files; other formats keep the old text). `add-docs <name> --repo <folder>` checks the code folder against the graph and saves it. Then each code name and `↔` neighbour shows its line in that folder on each prompt: `(<file>:<line> ✓)`, or `(<file>, not found in repo)`. Measured 2026-11-14: 6 of 6 doc lines match their headings. Graph line drift: 3.5% at the graph's own commit, 10.6% at 20 commits, 26.5% at 100 commits. Exact eval on `fn` cases: gabriel-dev 2/15 to 3/15, Makillez 3/20 to 3/20. Makillez gate 523/569 and quiet 30/31 unchanged; average block 2230 characters; average search 338 ms. Layer p95 was 62 ms in the timing run (one cold run hit the 450 ms cap). Kept on: no gain on a fresh graph, but it fixes lines as the graph ages, at no gate cost.

- Code graph path: a missing `graph` file now fails the build with `graph not found: <path>` and keeps the old map. `mk-status all` shows each graph path and `GRAPH MISSING`. `add-docs` asks for the code repo when `--code` is missing. The background check now rebuilds any stale doc set, not only the default one (skipping a set whose graph is missing).
- Skills show a short hint for each argument.
- The CLI modes live in one table (`MODES` in `src/brain.ts`), and the usage line is built from it. Each mode runs as before. `touched-files`, `build-dq` and `mk-status all` now show in the usage line.
- Plainer words for the tips, the setup hint and the `gabriel use` replies. The 📌 pinned line now has a blank line before it. Not pinned, with 2 or more doc sets, each map note ends with a 💡 line that suggests `gabriel use <set>`.

- Pin one doc set per session: the prompt `gabriel use <set>` (a name or alias) makes this session's map search only that set; `gabriel use auto` undoes it; an unknown name lists the sets. While pinned, every gabriel note starts with `📌 pinned: <set>`. Three new tips explain it (`src/pin.ts`, `searchAll` `opts.pin`).

- The map adds up to 3 code names two strong graph links from the top 4 code hits, marked `2 links away`, when they share the hit's name stem (a leading verb dropped). Per set, the `chain` setting in `projects.json` sets the counts (default seeds 4, max 3, stem 3). It finds the rest of a flow through a shared type (an event base class, say). On 12 Makillez questions: chain off 9/12, seeds 3 max 3 stem 3 10/12, seeds 4 max 3 stem 3 (the default) 11/12. Makillez main gate unchanged (strict 523/569, quiet 30/31); the block grows about 54 characters on average.

- Retrain rule changed: no name now means the default doc set under the same guard. The new weights are kept only when the strict count is not lower. `--force` keeps the new weights anyway. Whenever an existing rank file is replaced, the old one is saved as `rank.prev.json`.
- CI: `.github/workflows/test.yml` runs lint and tests on Windows and Ubuntu for each push to `master` and each pull request.

- New doc sets (`add-docs`, `/gabriel:update`) get `aliases: [<name>]`, so naming the set in a prompt routes to it. The map header now says "docs + code graph" instead of "technical-docs + code graph". When one alias sits inside a longer one ("gabriel" in "gabriel-dev"), only the longer one counts as named (`namedProjects()` in `src/mk.ts`).

- Code docs from setup and refresh-docs follow one layout (`docs/DOC-LAYOUT.md`): `business/` (domain map, rules, states, glossary, `workflows/W<nn>-*.md`) and `technical/` (architecture, modules, dev workflow, findings), with an index. Lean rules: one fact in one place, name the code instead of copying it, no per-method docs, no line numbers, size limits. Refresh-docs lists what it cuts as over-detail.

## 0.2.0 (2026-11-13)

- Hosts: Codex CLI and Gemini CLI hooks (`node src/setup.ts --host <name> [--apply]`, `--remove-host`), GitHub Copilot through its instructions file (`--host copilot` prints the lines), and `brain.ts context` for any other tool. Data folder `~/.gabriel` by default; `--data <dir>` for hosts that do not see your env.
- First run of `/gabriel:setup`: a warning that the full setup is big, then optional steps, each asked first: install graphify, superpowers and ponytail; graph a project; write technical, business, architecture and workflow docs with Mermaid diagrams; download docs for your stack from well-known, high-trust sources. `--onboard` runs these steps again later.
- `/gabriel:update --stack` fetches the stack docs again.
- `/gabriel:refresh-docs <code folder> [docs folder]`: `graphify update`, then update the docs the code change touches, then shrink them with a key-idea check (N/N kept), then rebuild the map and retrain the ranking.
- New folders under `<data>/docs/` are added in the background; setup makes `docs/stack/`.
- Tips: one short tip per session in the hook note. Off with `"tips": false` in `projects.json`.
- Default preferences (`defaults/preferences.md`), used only when your rules folder has no `preferences.md`.
- Optional fine-tune of the meaning model (`/gabriel:tune-embeddings`, `node src/setup.ts --tune`), kept only when it scores better.
- More doc formats: Word, PowerPoint, OpenDocument, Excel, CSV, TSV, PDF (optional `pdfjs-dist`); JSON, JSON Lines and YAML opt-in.
- Tests: one test run at a time (a lock file), the tune keep branch, the tune fixture run.
- `/gabriel:update` (`node src/setup.ts --update`): adds new doc folders, rebuilds only the stale doc sets, and suggests eval cases for new sections (merged into `eval-cases.suggested.json`; `eval-cases.json` is never touched). `--dry-run` changes nothing. Safe to run again.

## 0.1.0 (2026-11-13)

First public version.

- `UserPromptSubmit` hook: adds the matching rules, doc sections and code names to each prompt.
- Rules graph from `CLAUDE.md` and memory notes, with words, synonyms and a local meaning model.
- Map over one or more doc sets, with routing by name, alias and working folder, and an optional fallback doc set.
- Code names from a graphify graph (`graphify-out/graph.json`) as optional map links.
- Learning from the files you open after a map, with links that fade over time.
- Dedupe: an item is not sent twice in one session.
- Setup script with 10 steps, safe to run again.
- Skills: `setup`, `status`, `map`, `add-docs`, `retrain`.
- `add-docs`, `suggest-cases`, `eval-map`, `train-rank` and `retrain` per doc set.
- Known gaps: only Markdown (`.md`) is read. A very small doc set may show no map.
