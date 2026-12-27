# How matching works

The rules graph, the map build, the search, ranking, routing and learning, step by step. The parts and the data files are in [01-architecture.md](01-architecture.md). The user flows, with diagrams, are in [WORKFLOWS](../../user/WORKFLOWS.md).

## How a prompt is handled

The `UserPromptSubmit` hook runs `src/brain.ts hook --no-map` (`hooks/hooks.json`). It adds rules, pins, a routing line and similar past prompts. It searches the map only to name the doc set, and adds no map text. The agent gets the map text from `gabriel_search`, or you ask for it with `/gabriel <question>`. Gemini's `BeforeAgent` hook runs the hook without `--no-map`, so Gemini gets the map in the hook (`src/hosts/gemini.ts`).

```mermaid
flowchart TD
  P["User prompt"] --> H["UserPromptSubmit hook: brain.ts hook"]
  H --> S{"Slash command, under 4 words, or automated message?"}
  S -- "yes" --> N["No context. Hint line, if due"]
  S -- "no" --> R["Rules graph: words, synonyms, meaning"]
  S -- "no" --> M["Map search over doc sets"]
  M --> RT["Route: score each project"]
  RT --> GT{"Best score passes the gate?"}
  GT -- "yes" --> PB["Project block: doc sections and code names. With --no-map: one line that names the doc set"]
  GT -- "no" --> FB{"Fallback project passes its own gate?"}
  FB -- "yes" --> FBB["Fallback block: background reading"]
  FB -- "no" --> NB["No map block"]
  S -- "no" --> HI["Up to 2 similar earlier prompts"]
  R --> DD["Dedupe: drop items already sent in this session"]
  PB --> DD
  FBB --> DD
  NB --> DD
  HI --> DD
  DD --> OUT["additionalContext to Claude. Short systemMessage to you"]
```

Prompts that start with `/`, have fewer than 4 words, or look like harness messages skip the search (`skipReason()`). Other hosts run the same steps through their adapter in `src/hosts/` ([HOSTS](../../user/HOSTS.md)).

Time limits: the hook times out after 60 seconds. The map search is skipped after 11 seconds. The meaning step gives up after 9 seconds (`EMBED_TIMEOUT`). The hook never blocks a prompt. Any error prints nothing.

## Rules graph

- **Sources.** The files in `ruleFiles` (`projects.json`). With no setting, the host's default file: `CLAUDE.md` in `~/.claude`, `AGENTS.md` in `~/.codex` or `GEMINI.md` in `~/.gemini`. Also memory notes under `projects/*/memory/` in that folder, except `MEMORY.md`. With no `preferences.md` there, the plugin's `defaults/preferences.md` is used.
- **Nodes.** Each bullet or paragraph is one node. The nearest heading is its section.
- **Header lines.** `valid-until: YYYY-MM-DD` drops a note after that day. `supersedes: <note name>` drops an older note.
- **Never stored.** A line with `key`, `token`, `secret` or `password` and a value of 24+ characters.
- **Already in context.** Nodes from the host's always-loaded file (`CLAUDE.md`, `AGENTS.md` or `GEMINI.md`) and the files it imports. gabriel never injects them again.
- **Word matching.** Words count with an inverse-frequency weight. Synonyms from `src/core/thesaurus.json` count half. A node passes with 2+ matching words that total 2.5 or more. It also passes with one strong term: 8+ characters, a dash or dot, and weight 3 or more. Code: `wordScores()` in `src/core/rules.ts`.
- **Meaning.** A small local model scores each node. A node with no word match needs a meaning score of 0.3.
- **Always lines.** Bullets under a `## Always` heading go out on every prompt, first. They do not count in the 6. An Always line already in context is not sent. `defaults/preferences.md` has one: the ASD-STE100 writing rule.
- **Output.** Up to 6 rules (`MAX_NODES`). The block stays under 2400 characters. Each rule line is cut at 320 characters.
- **Storage.** `graph.json` for Claude Code, `graph.<host>.json` for other hosts. Rebuilt when a source file changes.

## Map build

The map is built from each doc set (a "project") in `projects.json`.

```mermaid
flowchart LR
  D["Doc folder: Markdown files"] --> CH["Chunks: up to 450 characters, with heading path"]
  G["graphify-out/graph.json (optional)"] --> CN["Code nodes and links"]
  CH --> DB["mk.db: doc neurons, code neurons, links, word index"]
  CN --> DB
  CH --> V["Meaning numbers per chunk, stored in mk.db"]
  V --> DB
```

- **Which files.** `layout: "auto"` reads `technical-docs/` when it exists. Otherwise it reads every doc file of the default types (`src/map/extract.ts`), except tool folders (`graphify-out`, `node_modules`, `.git`, `atlas`, `_tools`). `layout: "technical-docs"` reads only that folder. `layout: "all-md"` reads every doc file except `skipDirs`.
- **Chunks.** Text is split at headings and at spaces. Each chunk is at most about 450 characters and keeps its heading path.
- **Code nodes.** When a project sets `graph`, the file is read from the project root, or from the absolute path it gives. If the file is missing, the build stops before it writes, and the old map stays. Links get a weight by relation: `calls` and `implements` 1.0, `method` 0.7, `defines` 0.6, `contains` 0.5, `references` 0.3, `imports` 0.2 (`REL` in `src/map/shared.ts`).
- **Doc-to-code links.** A doc section links to a code node when it cites the node's file path, or names it in backticks. A capitalized name (`TireRepair`) or a name of 4+ characters that is camelCase or ends in `()` (`addDocs()`) also links. A name that matches more than 3 nodes does not link.
- **Code check.** If under 1% of doc sections link to code, the build prints a `warning:` line. The build still finishes. See [TROUBLESHOOTING](../../user/TROUBLESHOOTING.md).
- **One file.** All projects share `mk.db`. Each row has a project tag. A build replaces only the rows of its project. Rows of a removed project stay until `mk.db` is deleted.
- **Learned links.** A rebuild keeps learned links that still point to a node. It drops the rest.
- **Build command.** `node src/brain.ts build-mk [name|all]`. Setup runs it for each project.
- **Background rebuild.** At most once a minute, the hook starts the first stale doc set. Sets with a missing graph file are skipped. The old map serves until the new one is ready. `mk.lock` names the set being built.
- **Relink.** `add-docs <name> --code <repo> --relink` sets only the `graph` entry of one set, then rebuilds its map. See [ADDING-DOCS](../../user/ADDING-DOCS.md).
- **New doc folders.** A new folder under `docs/` that holds at least one file starts `setup.ts --update` in the background. That adds it as a doc set and builds its map. An empty folder is ignored.
- **Drift check.** Once an hour, the hook starts `brain.ts drift`. It writes `drift.json`: per doc set, the commits its code graph is behind HEAD, the changed graph files, and the days its docs lag. The mode is in `brain.ts`, and `graphDrift()` is in `src/map/repo.ts`. The hint line reads the result (see [Hint line](#hint-line)).

## Spreading search

For each prompt, the map search runs four steps:

1. **Seeds.** Doc chunks and code nodes get a score from matching words, with synonyms. Doc chunks also get a score from meaning. Up to 30 doc seeds and 30 code seeds are kept. Code nodes with more than 800 links are never seeds.
2. **Spread.** The score moves along links for 3 rounds. Each step keeps the damping factor 0.55 and at most 300 neurons.
3. **Gate.** The best score must reach 0.65. Otherwise the map shows nothing. A question with a meaning score of 0.52 or more against a section title passes the gate alone.
4. **Output.** Up to 6 doc chunks and 6 code names. A reranker shows more code names. The limits are in [R08](../business/02-business-rules.md#r08-map-block-at-most-6-doc-hits-and-6-code-hits-2200-characters).
   - Doc lines show file, section and text, cut at 210 characters. Code lines show name, file and line.
   - For the top 3 code names, up to 4 neighbours each appear as `↔` lines. A `↔` line is one hop along a graph link. It has no direction.
   - Then up to 3 more code names two links away from the top 4 code hits, marked `2 links away`. Both links must weigh 0.6 or more. The name must contain the hit's stem: its first 3 name parts, with the leading verb and trailing role words dropped. Event handlers named `On<stem>...` are also found by name. Rules: [R34](../business/02-business-rules.md#r34-two-links-away-code-names). Per-set values: [ADDING-DOCS](../../user/ADDING-DOCS.md), section 10.
   - Named pairs: `pairHandlers()` in `src/map/search-code.ts` swaps a shown `XCommand`, `XQuery` or `XRequest` for its `XHandler` from the same folder. The handler takes the command's slot, so the block does not grow. Numbers: [R08](../business/02-business-rules.md#r08-map-block-at-most-6-doc-hits-and-6-code-hits-2200-characters).
   - Asked class type: `addSenders()` adds the controller that sends work to a top code hit ([R43](../business/02-business-rules.md#r43-controller-of-a-shown-handler)). `addDocNamed()` adds a class of the asked type that a shown doc section names ([R44](../business/02-business-rules.md#r44-class-that-a-shown-doc-section-names)). Both run after the `↔` step, on the list before the reranker. Their chain lines also go into the code pool as `shown` items, so the reranker can pick one over a ranked name.

A session gate applies only to a project with `"sessionGate": true` in `projects.json` (off by default). A weak match is a match that is not named in the prompt and is outside the project folder. For that project, it shows only when this session already had a map for it. A project that is the only pin is never gated. See [ADDING-DOCS](../../user/ADDING-DOCS.md), section 10.

## Ranking

- **Default.** Docs are ranked by their activation score.
- **Trained weights (optional).** If a project has `sets/<name>/rank.json`, docs are ranked with its weights (key `w`). Signals include word and meaning scores, heading match, section heading depth and the file's chunk count.
- **Picking.** With trained weights: at most 6 docs, at most 2 per file, and one per section. Only docs within 3 points of the top score count. A slot that is still empty takes a 3rd section of a file (`rankDocs()` in `src/map/rank.ts`).
  Without them: at most 6 docs, at most 2 per file, and none under 30 percent of the top score.
  Code names: at most 6, at most 2 types per file, with the same 30 percent rule.
  Then `cueSwap()` in `src/map/section-cue.ts` checks the question cue (who, trigger, never, refused).
  If no shown section of the top doc matches the cue, the best matching section of that doc replaces its lowest section.
- **Training.** `node src/learn/train-rank.ts --project <name>` trains the weights from your own questions. `--model nn` trains a small network instead (`rank.json` then has an `nn` key). `--kind code` trains the code ranker. See [EVAL](../../user/EVAL.md).
- **Code ranker (optional).** If a project has `sets/<name>/code-rank.json` (or `codeRank` in `projects.json`), it orders the reranked pool.
  `GABRIEL_CODE_RANK=0` turns it off.
  The feature `asked type match` (`typeMatch()` in `src/map/code-kind.ts`) is 1 when the question asks for the name's class type.
  It is -1 when the question asks for another type, and 0 when it asks for none.
  The reranked list shows up to 8 code names (`GABRIEL_CODE_MAX`). `MAX_CODE` in `src/learn/train-rank.ts` must match it.
- **Load check.** A rank file whose feature names, layer sizes or `mean`/`std` lengths do not match is ignored. The plain order is used. `GABRIEL_RANK_NN=0` ignores a doc network file.
- **Reranker (optional).** `rerankPool()` in `src/learn/rerank.ts` rescores the first 50 code candidates of the pool. It runs when `rerankModel` or `GABRIEL_RERANK_MODEL` is set. See [TUNING](../../user/TUNING.md).

## Routing and fallback

Each project in `projects.json` gets a route score for a prompt. The score is its best map score, plus its `prior` (a number you set).
It adds 1.2 when an `aliases` word appears as a whole word in the prompt.
It adds 0.3 when the working folder contains the project name or a `cwdHints` entry.

The top project answers. A second project within 0.4 of the top adds a short block. A session pinned to doc sets scores only those sets, and each one that matches gets a block. See [R35](../business/02-business-rules.md#r35-session-pin).

A project with `fallback: true` holds the general docs. It answers only when no other project does, or when it is clearly stronger and the user did not choose the project ([R10](../business/02-business-rules.md#r10-general-docs-answer-only-when-no-doc-set-does)). Its block says it is background reading, not a rule of your repo. Its docs are asked only when the best project score is under 1.6. Its own stricter gate (1.7) applies.

## Learning

Learning links a prompt to the code that the agent reads next. It works like this:

1. A map is shown for a session. gabriel saves the prompt's top 10 seeds for 45 minutes.
2. A code file in the map is read or edited in that window. `gabriel_read` counts as a read. Gemini's `AfterTool` hook runs `touched`. Claude Code and Codex have no `PostToolUse` hook in the plugin, so a file they open is learned only through `gabriel_read`. After a Codex step, `brain.ts touched-files <file>...` learns from the files it changed.
3. Up to 8 seeds link to up to 3 main types of the file. Each file counts once per map.
4. A link shows in search after 2 confirmations. It fades by half every 45 days. Under 0.02, it is removed.
5. A touched file that the map does not know goes to `seen/<session>.miss` (at most 20). This needs a map shown in the last 45 minutes. Three or more trigger the touched-file warning.

A learned link never starts a search and never passes the gate. It only adds a small push to nodes that already fit. Use `node src/brain.ts learn-show` to see the strongest links. Use `node src/brain.ts learn-reset [name]` to clear them. With a name, only that doc set's links go.

### Learning from mistakes

- **Mistake.** A prompt whose map did not show the file the agent opened next. The learning step saves it in the `mistakes` table, with up to 3 targets in that file. Targets are code types, or the doc sections that share the most prompt words. An agent job prompt (it starts with `RUN-ID:`) is never saved, and a map rebuild deletes old ones (`isAgentPrompt()` in `src/learn/mk-learn.ts`). See `node src/brain.ts mistakes`.
- **Memory.** `node src/brain.ts build-memory --project <name>` embeds the prompts seen 2 or more times into `mem.<name>.bin`. A new prompt close to one of them (0.82) pushes its targets. A very close one (0.92) can pass the gate. `GABRIEL_MEMORY=0` turns it off.
- **Learned questions.** `node src/brain.ts learn-dq --project <name>` adds those prompts to `learned-*-questions.json` and rebuilds the question index. `GABRIEL_LEARNED_DQ=0` drops the learned rows at search time. `--undo` removes them.
- **Rebuild.** A map rebuild drops targets that are gone. It deletes rows older than 135 days (3 × 45) that were seen fewer than 3 times. If a row changes, the memory files are deleted until the next `build-memory`.
- **Forget.** `mistakes --forget` removes the data. See [PRIVACY](../../user/PRIVACY.md).

## Dedupe

An item sent once in a session is not sent again in that session.

- Items are keyed by text line, in `seen/<session>.json`. Files older than 7 days are removed.
- The state resets when the transcript shows a compaction, or every 30 prompts.
- Saving happens after the output is written, so an error never marks unsent items as sent.
- Skipped items are counted in a note: `(2 items already in context, not repeated)`.

## Question index (optional)

Write questions per section in `sets/<name>/doc-questions.json`. Then `node src/brain.ts build-dq --project <name>` writes the index (`dq.<name>.bin`, `dq.<name>.idx.json`). The index adds the 15 sections closest in question meaning to the candidates. A trained `rank.json` can use the match as one signal.

## Prompt history

Each prompt that reaches the search (4 words or more, not a slash command, not automated) is saved. Secrets are cut out first by pattern. Similar earlier prompts (score 0.6 or more) can appear as "Earlier prompts of yours that look related". At most 2 appear. See [PRIVACY](../../user/PRIVACY.md).

## Hint line

The hook prints one hint line per prompt when one is due. `noteHint()` in `src/brain.ts` takes the first that applies:

1. Setup hint, until setup is done.
2. Drift warning (`driftNote()`). It shows on every other prompt while one of these holds. Up to three sentences, one per case:
   - a set's graph has 10+ changed code files;
   - its docs were last checked more than 7 days before the latest code commit;
   - its docs were never checked, and its graph has 10+ changed files.
3. Touched-file warning (`missNote()`). Once per session, when 3+ touched files are not in the code graph. See [Learning](#learning).
4. A tip (`src/cli/tips.ts`). One per session, in order. The user sees the tip; Claude does not.

Warnings start with `⚠️ gabriel:` and show even with `"tips": false`. Turn tips off with `"tips": false` in `projects.json`. Exact texts: [TROUBLESHOOTING](../../user/TROUBLESHOOTING.md).
