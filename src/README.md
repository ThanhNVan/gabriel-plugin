# src

This folder holds plugin code; brain.js and setup.js stay here because hosts and hooks call them by path.

- `brain.js`: Runs hooks, gathers context, and manages maps.
- `setup.js`: Installs and updates the plugin, doc sets, and hosts.
- `README.md`: Describes the files in this folder.

| Folder | Job |
| --- | --- |
| core/ | Shared paths, rules, models, and project data. |
| map/ | Document extraction, indexing, and map search. |
| learn/ | Prompt history, memory, and ranking. |
| cli/ | Command helpers and data migration. |
| hosts/ | Host adapters and shared input readers. |
| tune/ | Optional model tuning and training data. |

## core/

- `debuglog.js`: Records caught errors when debug logging is enabled.
- `embed.js`: Loads the local embedding model and manages vectors.
- `manifest.js`: Tracks created files and their owners.
- `paths.js`: Provides and checks plugin, host, and data paths.
- `projects.js`: Reads project configuration and model choices.
- `rules.js`: Builds and searches the rules graph.
- `thesaurus.json`: Groups synonyms for rule matching.

## map/

- `dq.js`: Indexes and learns questions for doc sections.
- `extract.js`: Extracts text from document files.
- `mk.js`: Builds and searches project maps.
- `repo-files.js`: Lists repository files and source types.
- `repo.js`: Checks code graphs and finds definitions.

## learn/

- `graphdb.js`: Maintains a keyword graph of saved prompts.
- `history.js`: Saves prompts and finds similar prompts.
- `memory.js`: Indexes repeated mistake prompts and their targets.
- `nn-rank.js`: Trains and scores a small ranking network.
- `rerank.js`: Scores search results with an optional local model.
- `retrain.js`: Retrains doc ranking and checks the result.
- `train-rank.js`: Trains weights or networks for ranking.

## cli/

- `make-corpus.js`: Makes a corpus from downloaded Markdown docs.
- `migrate-data.js`: Copies and checks old brain data.
- `pin.js`: Manages the session pin list.
- `statusview.js`: Builds the status block for a doc set.
- `tips.js`: Picks a tip for each session.

## hosts/

- `claude.js`: Provides the Claude Code adapter.
- `codex.js`: Provides the Codex CLI adapter.
- `common.js`: Reads shared hook input and touched paths.
- `copilot.js`: Provides the GitHub Copilot adapter.
- `gemini.js`: Provides the Gemini CLI adapter.
- `generic.js`: Provides an adapter for other tools.
- `index.js`: Lists host adapters and selects one by name.

## tune/

- `code-desc.js`: Writes short descriptions of code names.
- `code-pairs.js`: Makes training pairs from class names.
- `export-onnx.js`: Runs the ONNX export script.
- `export-pairs.js`: Writes training pairs for doc sections and code names.
- `real-pairs.js`: Makes reranker pairs from labeled questions.
- `rerank-pairs.js`: Makes hard-negative reranker training pairs.
- `tune.js`: Runs the optional meaning model tune.

Detail: [02-modules](../repo-docs/technical/02-modules.md).
