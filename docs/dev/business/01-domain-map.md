# 01 Domain map

gabriel's main parts are below. Each has one owner file in `src/`. Most feed the prompt hook; the rest set up, teach or score it.

Caption: the main parts of gabriel and the data each part passes to the next.

```mermaid
flowchart TD
  prompt["User prompt"] --> hook["brain.ts hook"]
  hook --> rulesG["Rules graph: rules.ts"]
  hook --> mapG["Doc-set map: mk.ts"]
  hook --> pin["Session pin: pin.ts"] --> mapG
  hook --> hist["Prompt history: history.ts"]
  hook --> tips["Tips: tips.ts"]
  graphify["graphify-out/graph.json"] --> mapG
  mapG --> learn["Learning from use: mk.ts touched"]
  learn --> mapG
  setup["Setup and onboarding: setup.ts"] --> mapG
  setup --> rulesG
  hosts["Hosts: hosts/*.ts"] --> hook
  evalG["Eval and retrain: retrain.ts"] --> mapG
  embed["Meaning model: embed.ts"] --> rulesG
  embed --> mapG
  embed --> hist
```

## The parts

| Part | Job | Owner files |
|---|---|---|
| Rules graph | Turns rule files and memory notes into nodes. Picks the few that match a prompt. | `src/core/rules.ts` (`build`, `fresh`, `wordScores`, `rank`), `src/core/thesaurus.json` (synonyms) |
| Doc-set map | Turns each doc set into doc and code nodes (neurons) with links (synapses). Searches them from a prompt. | `src/map/build.ts` (`build`), `src/map/search.ts` (`search`, `searchAll`), `src/map/format.ts` (`format`), `src/map/extract.ts` (`extractText`) |
| Session pin | Limits one session to a list of doc sets (`gabriel use <set>`). Rules in [R35](02-business-rules.md#r35-session-pin). | `src/cli/pin.ts` (`parsePin`, `getPins`, `setPins`), `src/brain.ts` (`pinNote`) |
| Doc-set config | Lists the doc sets, their folders, aliases and options. | `src/core/projects.ts` (`loadConfig`, `getProject`), `src/core/paths.ts` |
| Code graph links | Reads `graphify-out/graph.json` made by `/graphify`. Links doc sections to code classes. Checks that the map matches the graph commit. | `src/map/build.ts` (`build`, `status`, `stale`, `sources`) |
| Learning from use | Links the prompt's top parts to a file the user opens or edits after a map. Links fade with time. | `src/learn/mk-learn.ts` (`remember`, `touched`, `learnShow`, `learnReset`), `src/brain.ts` (`touchedHook`) |
| Prompt history | Saves each prompt (redacted). Finds earlier prompts that look alike. Keeps a keyword graph of prompts. | `src/learn/history.ts` (`append`, `redact`, `searchHistory`, `formatHistory`, `forget`), `src/learn/graphdb.ts` |
| Hosts | Adapts input and output for each tool: Claude Code, Codex, Gemini CLI, Copilot, generic. | `src/hosts/index.ts` (`get`), `src/hosts/claude.ts`, `codex.ts`, `gemini.ts`, `copilot.ts`, `generic.ts` |
| Setup and onboarding | Installs packages, makes the data folder, fetches the meaning model, builds graphs and maps, adds doc sets, writes host hooks. | `src/setup.ts` (`run`, `update`, `addDocs`, `hostSetup`), `src/cli/migrate-data.ts`, `skills/setup/SKILL.md` |
| Eval and retrain | Scores the map with test questions. Trains new ranking weights and keeps them by [R26](02-business-rules.md#r26-retrain-keeps-new-weights-only-when-the-strict-score-does-not-fall). Optional model tune. | `eval/eval-map.ts`, `eval/suggest-cases.ts`, `src/learn/retrain.ts`, `src/learn/train-rank.ts`, `src/tune/tune.ts` |
| Tips | One short tip per session, in the user's view only. | `src/cli/tips.ts` (`tipFor`) |
| Meaning model | A small local model that turns text into numbers, so similar text can match. Loaded without network at prompt time. | `src/core/embed.ts` (`getEmbedder`, `embedNodes`, `readVectors`) |

## Data on disk

The data folder holds all of gabriel's state. How it is found, and who writes each file: [01-architecture](../technical/01-architecture.md#data-flow). Main files:

- `graph.json` (or `graph.<host>.json`): the rules graph.
- `mk.db`: the doc-set maps, learned links and each session's last map.
- `history/`: saved prompts, one file per month and machine.
- `seen/`: items already sent per session, the tip and setup-hint marks, and the session pin (`<session>.pin`).
- `projects.json`: the doc sets.
- `docs/<name>/`: doc sets kept in the data folder.
- `sets/<name>/`: your eval cases and ranking weights.

Rule files live in each host's rules folder, for example `~/.claude` (`CLAUDE.md`, `preferences.md`, `projects/*/memory/`).

## Where the parts meet

- The prompt hook calls the rules graph, the doc-set map and the history. Limits: [02-business-rules.md](02-business-rules.md).
- The map and the rules graph share the meaning model. Without it, both fall back to words and synonyms.
- Learning only changes the map. It never changes the docs or the code graph.
- Retrain rebuilds one doc set's map. It may also replace that set's ranking weights (`rank.json`). Nothing else changes.
