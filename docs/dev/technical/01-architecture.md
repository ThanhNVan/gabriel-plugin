# Architecture

gabriel is a Node.js plugin (Node 24 or newer) with no server. For each prompt, it adds a few matching items to the model's context from two parts:

- **Rules graph.** Short rules and memory notes from the host's rules folder.
- **Project map.** Doc sections and code names from your doc sets (called projects).

## The parts

| Part | Where | Job |
|------|-------|-----|
| Entry | `src/brain.ts` | One file with all modes: `hook`, `touched`, `context`, `build`, `build-mk`, `refresh`, and more. Picks the host from `--host`, then `GABRIEL_HOST`, then `claude`. |
| Host adapters | `src/hosts/` | Read the host's input and write its output. The engine does not know which host runs it. |
| Folders | `src/core/paths.ts` | The rules folder (per host) and the data folder (shared). |
| Rules graph | `src/core/rules.ts` | Reads rule files and memory notes, writes `graph.json`, scores prompts by words and synonyms. |
| Meaning model | `src/core/embed.ts` | Loads the local embedding model. Reads and writes `vectors.json`. |
| Prompt history | `src/learn/history.ts`, `src/learn/graphdb.ts` | Saves each prompt with secrets hidden. Finds earlier similar prompts. |
| Project map | `src/map/` (`mk.ts` is the facade), `src/learn/mk-learn.ts` | Builds `mk.db` from doc chunks and code nodes. Runs the spreading search. |
| Session pin | `src/cli/pin.ts` | Keeps the session's pin list for `gabriel use ...` ([R35](../business/02-business-rules.md#r35-session-pin)). |
| Doc readers | `src/map/extract.ts` | Turns doc files (Markdown, Word, PDF and more) into text. |
| Question index | `src/map/dq.ts` | Optional. Embeds written questions for each doc section. |
| Projects | `src/core/projects.ts` | Reads `projects.json` and gives each project its folders and settings. |
| Setup | `src/setup.ts`, `src/cli/migrate-data.ts` | Installs, fetches the model, builds maps, writes host hook files. |
| Tips | `src/cli/tips.ts` | One short tip per session, in the hook note only. |
| Tuning | `src/tune/`, `src/learn/retrain.ts`, `src/learn/train-rank.ts` | Optional. Tunes the meaning model and the doc ranking. |
| Eval | `eval/` | Scripts that score the matching on written questions. |
| Skills | `skills/*/SKILL.md` | Slash commands (for example `/gabriel:setup`). Each runs one script. |
| Plugin manifest | `hooks/hooks.json`, `.claude-plugin/` | Tells Claude Code which hooks to run. |

Module details: [02-modules.md](02-modules.md). Matching, step by step: [05-matching.md](05-matching.md).

## How the parts talk

```mermaid
flowchart TD
  H["Host: Claude Code hooks, Codex, Gemini"] --> B["src/brain.ts: entry and modes"]
  B --> A["src/hosts/: read input, write output"]
  B --> R["src/core/rules.ts: rules graph, graph.json"]
  B --> E["src/core/embed.ts: meaning model, vectors.json"]
  B --> HI["src/learn/history.ts and graphdb.ts: prompt history"]
  B --> M["src/map/mk.ts: project map, mk.db"]
  M --> X["src/map/extract.ts: doc readers"]
  M --> Q["src/map/dq.ts: question index"]
  M --> PJ["src/core/projects.ts: projects.json"]
  M --> G["graphify graph.json per project"]
  S["src/setup.ts and migrate-data.ts: install and build"] --> M
  S --> E
  U["src/tune/, retrain.ts, train-rank.ts: tuning"] --> E
  U --> M
  V["eval/: quality checks"] --> M
  SK["skills/*/SKILL.md: slash commands"] --> S
```

The hook is `node src/brain.ts hook`. The plugin runs it on each prompt with `--no-map` (`hooks/hooks.json`), so the hook adds no map text. It still runs `searchAll()` to name the doc set, for the routing line and the gate.

Claude Code and Codex get the map through the MCP server (`src/mcp/server.ts`). Gemini's hook runs without `--no-map`, so it gets the map in the hook. `gabriel_read` also learns from each item it reads. Gemini runs `touched` after a file is read or edited.

## Data files

The data folder is `GABRIEL_DATA`, then `BRAIN_DATA`, then `~/.claude/gabriel-data` when that folder exists, else `~/.gabriel` (`src/core/paths.ts`). Each file is written by one part and read by another.

| File (in the data folder) | Written by | Read by |
|---------------------------|------------|---------|
| `graph.json` (Claude). `graph.<host>.json` for other hosts | `rules.ts` `build` | `rules.ts` `fresh`, `brain.ts` |
| `vectors.json` | `embed.ts` `embedNodes` | `brain.ts` `searchFull` |
| `mk.db` (all projects, one file) | `build.ts` `build` (temp file, then one transaction) | `search.ts` `search` |
| `dq.<project>.bin` (code questions: `dqc.<project>.bin`) | `dq.ts` `embedAll` | `dq.ts` `load` |
| `mem.<project>.bin` | `memory.ts` `buildMemory` | `memory.ts` `load` |
| `history/<YYYY-MM>.<machine>.jsonl` | `history.ts` `append` | `history.ts`, `graphdb.ts` |
| `history/graph.db` | `graphdb.ts` `sync` | `graphdb.ts` `lexical`, `related` |
| `seen/<session>.json` | `brain.ts` `dedupe` | `brain.ts` `dedupe` |
| `seen/<session>.pin` | `pin.ts` `setPins` | `pin.ts` `getPins`, `brain.ts` `hook` |
| `seen/<session>.ask` | `gate.ts` `markAsk` | `gate.ts` |
| `seen/<session>.miss` | `brain.ts` `noteMiss` | `brain.ts` `missNote` |
| `projects.json` | the user, `setup.ts` | `projects.ts` |
| `sets/<name>/` (the project's private folder: `rank.json`, `code-rank.json`, `doc-questions.json`, `eval-cases.json`, `code-desc.json`) | the user, `retrain.ts`, `code-desc.ts` | `rank.ts`, `dq.ts`, `code-text.ts` |
| `drift.json`, `docs-checked.json` | `brain.ts` `drift`, `docs-checked` | `brain.ts` `driftNote`, `mk-status` |
| `tip-index` | `tips.ts` | `tips.ts` |
| `models/` (meaning model files; `local/<name>/` for a tuned model) | `setup.ts` (fetch) | `embed.ts` |
| `refresh.lock`, `mk.lock`, `docs-add.lock`, `mk-check`, `history-check` | `brain.ts` (background starters and stamps) | `brain.ts` |

Your own word lists sit in `<data folder>/sets/`: `thesaurus.local.json` and `privacy-words.txt`. Eval reports go in `sets/<name>/notes/`.

The plugin folder holds code only, and a plugin update replaces it. Your data stays in the data folder. Set `GABRIEL_DATA` to use another folder. The plugin reads the host's rules files and never writes there.

Doc sets are read from `docs/<name>/` in the data folder, or from the folder that `projects.json` sets. With no `projects.json`, each folder under `docs/` is a project. `projects.example.json` in the plugin folder shows the file's shape. A map is built from those files and from the project's code graph, when `projects.json` sets one (`graph`).

## Key decisions

- **Local only** ([R30](../business/02-business-rules.md#r30-nothing-leaves-the-machine-after-setup)). The hook loads the model with `local_files_only` (`getEmbedder(false)` in `src/core/embed.ts`). Only the build steps may download it. Why: a prompt must not wait on the network.
- **Few dependencies.** `node:sqlite` ships with Node, so no native package is needed. The only runtime dependency is `@huggingface/transformers`. `pdfjs-dist` is optional. Why: no build step on the user's machine.
- **Never block a prompt** ([R01](../business/02-business-rules.md#r01-hook-never-blocks-a-prompt)). Every hook step catches its errors and prints nothing. Without the model, the rules still match on words and synonyms. Time limits: [05-matching](05-matching.md#how-a-prompt-is-handled).
- **Rebuild in the background, with locks.** The hook starts a detached `brain.ts refresh` or `build-mk` and returns. Lock times: `refresh.lock` 2 minutes, `mk.lock` and `docs-add.lock` 10 minutes each. The old map serves meanwhile ([R17](../business/02-business-rules.md#r17-the-old-map-serves-until-the-new-one-is-ready)).
- **Atomic writes.** `writeAtomic` in `rules.ts` writes a temp file, then renames it. `build.ts` writes the map in one transaction, so a reader never sees half a map.
- **Vectors keyed by text hash.** Only new or changed text is embedded again (`embedNodes`).
- **One engine, many hosts.** Each adapter in `src/hosts/` handles one host's format. Each host has its own graph file (`graphName` in `rules.ts`), so hosts never overwrite each other.
- **A tuned model wins only on scores** ([R27](../business/02-business-rules.md#r27-model-tune-keeps-the-tuned-model-only-when-it-wins)). `decide()` in `src/tune/tune.ts` judges. The real data changes only when it says keep.
- **Session dedupe** ([R07](../business/02-business-rules.md#r07-an-item-is-not-sent-twice-in-one-session)). The state is saved only after the output is written. Why: a crash must not mark unsent items as sent.

## One prompt, step by step

Caption: the calls for one `UserPromptSubmit` hook. The `touched` hook runs on its own, after a file is read or edited.

```mermaid
sequenceDiagram
  participant Host as "Host (Claude Code)"
  participant B as "brain.ts hook"
  participant Ad as "hosts/claude.ts"
  participant R as "rules.ts"
  participant E as "embed.ts"
  participant HI as "history.ts"
  participant M as "mk.ts"
  participant BG as "brain.ts child (detached)"
  Host->>B: prompt JSON on stdin
  B->>Ad: readInput(raw)
  Note over B: pin command: note only, no search
  Note over B: slash command, under 4 words or automated: no search
  B->>R: fresh(home) and wordScores
  B->>E: getEmbedder(false) and readVectors
  E-->>B: prompt vector (9 s limit)
  B->>HI: searchHistory and lexical
  B->>HI: append(prompt, cwd)
  B->>BG: refresh or build-mk, only when due
  B->>M: searchAll (11 s budget)
  M-->>B: docs, code names, neighbours
  Note over B: with --no-map, keep only the doc set name
  B->>B: dedupe and capText
  B->>Ad: writeOutput(text, note)
  B-->>Host: JSON on stdout
```

Order in code: `gather()` in `brain.ts` runs the rules search, the history log, the background starts, then the map. `hook()` then dedupes, writes the output, and saves the session state.

## Where to look next

- Matching, ranking and learning: [05-matching.md](05-matching.md). Host input and output: [HOSTS](../../user/HOSTS.md).
- Build, test and release: [03-dev-workflow.md](03-dev-workflow.md). Open points: [findings.md](findings.md).
