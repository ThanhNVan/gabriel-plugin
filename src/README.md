# src

This folder holds plugin code; brain.ts and setup.ts stay here because hosts and hooks call them by path.

The code is TypeScript. Node 24 runs the `.ts` files directly (type stripping, no build step). `npm run typecheck` (`tsc --noEmit`) checks the types.

- `brain.ts`: Runs hooks, gathers context, and manages maps.
- `setup.ts`: Installs and updates the plugin, doc sets, and hosts.
- `README.md`: Describes the files in this folder.

| Folder | Job |
| --- | --- |
| core/ | Shared paths, rules, models, and project data. |
| map/ | Document extraction, indexing, and map search. |
| learn/ | Prompt history, memory, and ranking. |
| cli/ | Command helpers and data migration. |
| hosts/ | Host adapters and shared input readers. |
| tune/ | Optional model tuning and training data. |
| mcp/ | The MCP server that gives the agent `gabriel_search` and `gabriel_read`. |
| types/ | Shared type declarations. |

## core/

- `debuglog.ts`: Records caught errors when debug logging is enabled.
- `embed.ts`: Loads the local embedding model and manages vectors.
- `entry.ts`: Gives the paths of the scripts that gabriel runs or prints.
- `manifest.ts`: Tracks created files and their owners.
- `paths.ts`: Provides and checks plugin, host, and data paths.
- `projects.ts`: Reads project configuration and model choices.
- `rules.ts`: Builds and searches the rules graph.
- `thesaurus.json`: Groups synonyms for rule matching.

## map/

- `dq.ts`: Indexes and learns questions for doc sections.
- `build.ts`: Builds the project map (`mk.db`) from the docs and the code graph, and reports its state.
- `code-kind.ts`: Finds the class type of a code name and the type a question asks for, for the `asked type match` feature.
- `section-cue.ts`: Shows the section kind a question asks for (for example "Unhappy paths" for a symptom question) from the top doc.
- `code-text.ts`: Makes the text of a code node: label words, doc comments and descriptions.
- `extract.ts`: Extracts text from document files.
- `format.ts`: Formats a search result as the map text block.
- `mk.ts`: The public facade. Entry points require it; other modules require the narrow module.
- `rank.ts`: Loads the learned weights that rank doc rows and code rows.
- `read.ts`: Reads a doc section or a code block for `gabriel_read`, with size limits.
- `repo-files.ts`: Lists repository files and source types.
- `repo.ts`: Checks code graphs and finds definitions.
- `search-code.ts`: Finds the code side of a search: code seeds, named code, handlers, neighbours, the controllers and doc-named classes of an asked type, and the reranker pool.
- `search.ts`: Finds the docs and the code for a prompt in the project map.
- `shared.ts`: Holds the shared constants, project helpers and word helpers of the map.

## learn/

- `graphdb.ts`: Maintains a keyword graph of saved prompts.
- `history.ts`: Saves prompts and finds similar prompts.
- `memory.ts`: Indexes repeated mistake prompts and their targets.
- `mk-learn.ts`: Records what the map learns from use: shown items, touched files and mistakes.
- `nn-rank.ts`: Trains and scores a small ranking network.
- `rerank.ts`: Scores search results with an optional local model.
- `retrain.ts`: Retrains doc ranking and checks the result.
- `train-rank.ts`: Trains weights or networks for ranking.

## cli/

- `gate.ts`: The `PreToolUse` gate that holds the first file search until the agent uses the map.
- `make-corpus.ts`: Makes a corpus from downloaded Markdown docs.
- `migrate-data.ts`: Copies and checks old brain data.
- `pin.ts`: Manages the session pin list.
- `statusview.ts`: Builds the status block for a doc set.
- `tips.ts`: Picks a tip for each session.

## hosts/

- `claude.ts`: Provides the Claude Code adapter.
- `codex.ts`: Provides the Codex CLI adapter.
- `common.ts`: Reads shared hook input and touched paths.
- `copilot.ts`: Provides the GitHub Copilot adapter.
- `gemini.ts`: Provides the Gemini CLI adapter.
- `generic.ts`: Provides an adapter for other tools.
- `index.ts`: Lists host adapters and selects one by name.

## mcp/

- `server.ts`: Runs the MCP stdio server with `gabriel_search` and `gabriel_read`.

## types/

- `db.ts`: Typed readers for SQLite rows.
- `domain.ts`: Shared domain types.
- `host.ts`: Types of the host adapter and hook input.
- `json.ts`: JSON helpers. A data file enters as `unknown`.

## tune/

- `code-desc.ts`: Writes short descriptions of code names.
- `code-pairs.ts`: Makes training pairs from class names.
- `export-onnx.ts`: Runs the ONNX export script.
- `export-pairs.ts`: Writes training pairs for doc sections and code names.
- `real-pairs.ts`: Makes reranker pairs from labeled questions.
- `rerank-pairs.ts`: Makes hard-negative reranker training pairs.
- `tune.ts`: Runs the optional meaning model tune.
- `export_onnx.py`: Exports the trained model to ONNX and quantizes it. Python.
- `hard_negs.py`: Picks hard negative texts for the training. Python.
- `requirements.txt`: Python packages for the tune run.
- `train.py`: Fine-tunes the sentence model on the pairs. Python.
- `train_rerank.py`: Fine-tunes a cross-encoder reranker on the pairs file. Python.

Detail: [02-modules](../docs/dev/technical/02-modules.md).
