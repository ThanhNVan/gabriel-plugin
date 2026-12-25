# Workflows

What gabriel does, step by step. Read [ARCHITECTURE](ARCHITECTURE.md) first for the parts.

Key ideas:
- Setup runs ten steps. Then add-docs adds a doc set and builds its map.
- Each prompt gets rules, a map and similar earlier prompts. Weak matches show nothing.
- Gabriel learns from the files you open after a map.
- A map build reads one doc set, and keeps the old map until the new one is ready.
- Updating docs is one command. Code changes need a refresh.
- Retraining keeps new ranking weights only when the strict count holds.
- Fine-tuning keeps the model only when the keep rule passes.
- Other hosts get gabriel through a hook file or a command.
- Your data stays local. Setup is the only step that downloads.
- Migration copies old data, never deletes it, and can resume.

"Fail open" means an error prints nothing, and the prompt goes on.

## 1. Install and first setup

Add the marketplace and install the plugin in Claude Code. Then run `/gabriel:setup`. Setup runs these steps:

1. Check Node.js 24 or newer. Stop if it is older.
2. Install the npm packages, when the installed version differs from `package.json`.
3. Create the data folder, with `docs`, `docs/stack`, `sets` and `models`.
4. Add a starter folder when there are no doc sets.
5. Fetch the meaning model once. If that fails, continue in words-only mode.
6. Look for data from the old `~/.claude/brain` folder. Copy only with `--yes`.
7. Build the rules graph.
8. Build the map of each doc set.
9. Run the tests. A failure is printed, and setup continues.
10. Print the summary.

On a first install, the setup skill then offers four optional steps. Each one is asked first: helper skills, a code graph, docs from the graph, and stack docs.

Then `/gabriel:add-docs <name> <folder>`:

1. Stop with `0 docs found` when the folder has no readable files. Nothing is written.
2. Stop when `--code` has no graph. Nothing is written.
3. Write the new set to `projects.json`, and build its first map.

## 2. One prompt

Each prompt runs the hook. The rules are the same on every host. The map depends on the host.

1. Slash commands and prompts under 4 words get no rules and no map. A setup note or a tip may show.
2. A `gabriel use` command only pins doc sets for the session. It prints one line.
3. Any other prompt gets rule notes, at most 6, and similar earlier prompts, minus items already sent this session.
4. The prompt is saved to history.
5. Every doc set is scored. The best match must reach the quiet gate, 0.65. Below it, no map is shown.
6. A set with `sessionGate: true` needs an earlier map this session before a weak match, from outside its folder, can show.
7. A second project block shows when its score is within 0.4 of the best. The general-docs fallback is asked only when the best project is under 1.6.
8. Items already sent in this session are dropped.
9. The host receives the text. Claude Code and Codex CLI get the rules and not the map; they pull the map with `gabriel_search`. Gemini CLI and the `context` command get the map too.

While a session is pinned, every note starts with `📌 pinned:`. Any error prints nothing, and the prompt goes on.

## 3. Learning from use

When a map is shown, gabriel saves the strongest seeds of the prompt. When the agent then reads an item with `gabriel_read`, or Gemini reads or edits a file, gabriel links those seeds to the item's main types.

- Learning only counts within 45 minutes of a map, for the same session.
- A file that the map does not know is noted in `seen/<session>.miss`. Nothing is learned from it.
- Each file counts once per map. Up to 3 named types and up to 8 seeds are linked.
- A link is used in searches only after it is seen 2 or more times, with weight 0.02 or more.
- Learned weight is capped at 45% of the strongest unlearned match.
- Links fade with a half-life of 45 days. Links to removed nodes are dropped on the next build.

## 4. Building a map

A build reads one doc set and its code graph, if the set has one. It writes a temp file first. The old map serves until the new one is ready.

1. If the set's graph file is missing, stop with `graph not found`. The old map stays.
2. Read each file with a text extractor. Skip files with no text, such as scanned PDFs.
3. Cut each file into chunks of about 450 characters, at headings.
4. Add the code names and links from the graph, if there is one.
5. Link doc chunks to code files and class names they cite.
6. Warn when under 1% of doc sections link to code. The build goes on.
7. Write the keyword tables and the links to the temp file.
8. If the meaning model is on disk, add meaning vectors. Otherwise the map uses words only.
9. Replace this set's rows in one transaction. Keep learned links whose nodes exist and whose weight is 0.02 or more.

## 5. Add docs later

Add or change doc files. Then run `/gabriel:update`:

1. Register each new folder under `docs` as a doc set.
2. Rebuild each set whose map is missing or stale.
3. For saved eval cases, write suggestions for new sections only. It never changes `eval-cases.json`.
4. Print the next steps: retrain, and tune if a local model is set.
5. Print the summary. The exit code is 1 when a rebuild failed.

The hook also starts this update in the background when it sees a new folder with files.

After code changes, run `/gabriel:refresh-docs <name>`. It updates the graph and the docs, runs the update, asks about retraining, and records the check with `docs-checked`.

## 6. Measure and retrain

Your saved questions measure the map. `/gabriel:retrain <name>` trains new ranking weights from them.

1. With no `eval-cases.json`, write suggestions and stop. You review them and save the file.
2. Rebuild the map.
3. Score the current weights.
4. Train new weights into a temp file. This needs the local meaning model.
5. Score the new weights.
6. Keep the new weights only when the strict count is not lower. `--force` keeps them anyway.

The old ranking file is saved as `rank.prev.json`.

## 7. Fine-tune the meaning model (optional)

`/gabriel:tune-embeddings` trains a copy of the meaning model on your questions and scores it against the current model. See [TUNING](TUNING.md).

1. Check Python 3.10 or newer, then create the tuning venv in the data folder.
2. Install the packages. Torch comes from the CPU index.
3. Make training pairs. Split the held-out part by file.
4. Train the model, then export it to ONNX and quantize it.
5. Rebuild the maps in a work copy, and score the base and the tuned model.
6. Keep the tuned model only if the keep rule passes, or with `--force`. Otherwise delete the copy.

`--rollback` removes the saved setting.

## 8. Other agent hosts

Codex CLI and Gemini CLI get gabriel through their own hook file. Setup shows the change with `--host`, and writes it with `--apply`. It makes a backup first. If the file is not valid JSON, nothing changes.

Copilot gets two lines for its instructions file. Other tools call `brain.ts context` and put the text in the prompt. See [HOSTS](HOSTS.md).

## 9. Data and privacy

Code lives in the plugin folder. Your docs, maps and prompt history live in the data folder.

- Setup downloads the npm packages and one model, once.
- The prompt hook never downloads anything and makes no network calls.
- Prompt history is redacted before it is saved. See [PRIVACY](PRIVACY.md).
- Your rules folder is read only.

## 10. Migration from the old brain folder

Migration copies data from the old `~/.claude/brain` folder. It never changes the source. It hashes each file, and a second run finishes what is left.

1. Setup finds old data, and the new `mk.db` is missing. It plans the copy and lists the files.
2. It checks for conflicts. A file that differs from its target stops the copy.
3. With `--yes`, it copies each file without overwriting. It checks each copy's hash against the source.
4. A bad copy is deleted, and the run stops with a hash error.
5. Each copy is logged in `migration.log`. The JSON files are written once and never overwritten.
