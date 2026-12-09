# Troubleshooting

Start with `/gabriel:status`. It shows each doc set as built, stale or missing. A set with a problem gets a `fix:` line with the one command that fixes it. Run that command yourself.

Key ideas:
- `/gabriel:status` and `/gabriel:why` find most problems.
- No map appears when the prompt is short, the set is small, or the words do not match.
- Pinned sessions show only the pinned sets.
- Each error message names its fix.
- Changes in the plugin folder reach Claude Code only after an update and a restart.
- Warnings about a stale code graph are fixed by `/gabriel:refresh-docs`.

For a direct check, run:

```
node "<plugin folder>/src/brain.ts" mk-status all
```

The plugin folder holds gabriel's code. From a marketplace install, it is under `~/.claude/plugins/cache/`. From a local folder, it is that folder.

## No map is shown for a prompt

A map appears only when a prompt matches your docs well enough. Check these in order.

1. Ask why. Run `/gabriel:why "your question"`. It gives one line per doc set that says why no map showed. Follow its next step.
2. The prompt is short. Prompts with fewer than 4 words, and prompts that start with `/`, skip the search.
3. The map is not built. Run `/gabriel:status`. If it says "no map", run `/gabriel:setup`. Or run `node "<plugin folder>/src/brain.ts" build-mk <name>`.
4. The doc set is small. A few short files may show no map. Add docs, or check the match yourself:

   ```
   node "<plugin folder>/src/brain.ts" mk "your question"
   ```

   This prints the map, or `(no map for this text)`. Add `--project <name>` to pick a set.

5. The words do not match. Use your docs' words, or name the set. Its `aliases` in `projects.json` count.
6. The map is stale. A changed doc or graph makes the map stale. The hook starts a background rebuild, at most once every 10 minutes. The old map serves until then. `mk-status all` prints `fix: /gabriel:update` under a stale set.

## The map shows only some projects

The session is pinned with `gabriel use ...`. Every gabriel note then starts with `📌 pinned: <sets>`, and the map searches only those sets. Naming another set in a prompt does not help.

Fix: type `gabriel use auto`. The pin line goes away. See the README section "Pin doc sets per session" and [R35](../dev/business/02-business-rules.md#r35-session-pin).

## A PDF shows no text

Setup prints `found N docs` with the count per type. Check these in order.

1. The PDF is a scan. A scanned PDF holds pictures, not text. Run OCR on it, then add the file again.
2. `pdfjs-dist` is missing. Add-docs prints `PDF files found but pdfjs-dist is not installed: run npm ci --omit=dev in the plugin folder`. Run that command, then add the set again. Setup alone does not install it, because it skips npm when the installed version matches.
3. The set does not list PDFs. A set with `"extensions": ["md"]` skips PDFs. Add `"pdf"` to the list.

## The hook seems slow or times out

- Each prompt starts a new hook process, so the meaning model loads every time. If it stays slow, run setup with `--skip-model`. That gives words-only mode, which is faster.
- A slow step drops out, and the prompt still goes through.

## The model download fails

Setup retries the download 3 times, after 5, 15 and 45 seconds. If all retries fail, setup continues in words-only mode and prints:

```
node "<plugin folder>/src/setup.ts" --only model
```

Run that line later, when the network works. Gabriel works without the model. It loses only meaning matches.

## Node is too old

Gabriel needs Node.js 24 or newer. Setup stops with `node ... is too old`.

1. Install Node.js 24 or newer.
2. Open a new terminal and check with `node --version`.
3. Run `/gabriel:setup` again.

## npm install fails

Setup fails at step 2 with `npm install failed`. Some packages need an install script, and npm can block it. Read npm's output for the blocked package. Allow its install script as npm documents, then run `/gabriel:setup` again.

## Windows paths with spaces

Quote every path with a space, including the `--data` value. From PowerShell, `setup.ps1` passes its arguments to `src/setup.ts`:

```
pwsh -File "C:\My Tools\gabriel\setup.ps1" --dry-run
```

## The hook runs twice

Symptom: each prompt shows the same block twice.

- Claude Code. A hook entry you added by hand also runs `brain.ts hook`. Remove that entry from your Claude Code settings. Keep the plugin's hook from `hooks/hooks.json`.
- Codex CLI or Gemini CLI. The gabriel hook is in the host's file twice. Setup never adds a second entry, so the copy came from a manual edit. Keep one `hook --no-map --host codex` entry, or one `hook --host gemini` entry. Or remove gabriel's hooks with `--remove-host`, then run `--apply` again. See [HOSTS](HOSTS.md).

## Plugin update removed packages

A plugin update replaces the plugin folder, and the npm packages inside it can go missing. Run `/gabriel:setup` again. Your data folder is not changed by an update.

## `/gabriel:add-docs` stops with an error

Each error leaves `projects.json` unchanged:

- `0 docs found in <folder>`: the folder has no file of a type gabriel reads. See the type list in [ADDING-DOCS](ADDING-DOCS.md).
- `folder not found: <folder>`: check the path.
- `code folder not found: <folder>`: check the `--code` path.
- `no graphify-out/graph.json in <repo>: run /graphify <repo> first, or leave out --code`: see the next section.
- `refused: <path> is inside the plugin cache, which a plugin update replaces. Use <folder>.`: move the docs or `--code` folder to the folder the line names, then add it again. `--relink` gives the same error.
- `project <name> already exists`: pick another name, or remove the old entry from `projects.json`.
- `bad project name: <name>`: use lower-case letters, digits, `-` and `_`, starting with a letter or digit, up to 40 characters.

`--relink` stops with these errors, and changes nothing:

- `unknown doc set: <name>`: the name is not in `projects.json`.
- `--relink needs --code <repo> or --repo <folder>`: add one of them.

## No code graph in the repo

Message: `no graphify-out/graph.json in <repo>: run /graphify <repo> first, or leave out --code`.

Cause: `--code` names a repo with no graph file. Gabriel does not look in the docs folder.

Fix: run `/graphify <repo>` in Claude, then try again. Or leave out `--code`.

## `graph not found` when a map is built

Message: `graph not found: <path>; run /graphify on the code repo, or fix "graph" for <name> in projects.json`.

Cause: the set's `graph` entry points to a file that is gone. The build stops before it writes, so the old map keeps working.

Fix, one of:

- Run `/graphify <repo>` to make the graph again, then run `/gabriel:add-docs <name> --code <repo> --relink`.
- Fix the `graph` entry for the set in `projects.json`.
- Delete the `graph` entry if the set should have no code links.

Check with `node "<plugin folder>/src/brain.ts" mk-status all`.

## The docs name almost no code

Message: `warning: the docs name almost none of this graph's code (<k> of <n> sections link to it); is the code graph the right repo?`

Cause: the code graph is from another repo, or the docs do not name the code. The build still runs, but the links are weak.

Fix: check the repo. If it is wrong, run `/gabriel:add-docs <name> --code <right repo> --relink`. The new build summary ends with a `<k> doc sections linked to code` count. Business docs with no class or file names can show this warning and still be right.

## `GRAPH MISSING` in status

`/gabriel:status` shows a `GRAPH MISSING` header for a set, with a `graph <path> GRAPH MISSING` line under it. The graph file is gone.

Fix: the same as `graph not found` above. The fix line under the set is `fix: /gabriel:add-docs <name> --code <repo> --relink`.

## `repo refused` when adding a repo folder

Message: `repo refused: <reason>`. Nothing is saved. The reasons:

- `not a folder`: the path is wrong, or it is a file.
- `not a git repo`: the folder has no git history. Use the git clone of the code.
- `graph commit <sha> not in this repo`: the graph was built from a commit this folder does not have. Use the repo the graph came from, or run `/graphify <repo>` again there.
- `only <k> of <n> graph files are here`: fewer than 80% of the sampled graph files are in this folder. The folder is probably the wrong code.
- `graph has no source files`: the graph lists no file paths. Run `/graphify <repo>` again.
- `this doc set has no code graph`: make a code graph first. See [ADDING-DOCS](ADDING-DOCS.md), section 5.

## `REPO MISSING` in status

`mk-status all` shows a `REPO MISSING` header when the repo folder is gone. The map still works, but it shows the graph's lines, with no check mark.

Fix: put the folder back, or set a new one with `/gabriel:add-docs <name> --repo <folder> --relink`.

`repo   none (add-docs <name> --repo <folder> --relink)` means a set has a graph but no repo folder. Its code lines have no check mark, and the line may be old.

`(<file>:<line> ✓ moved)` means the name was found in a different place in the file. Use that line.

## `/gabriel:retrain` asks you to review cases

With no `eval-cases.json`, retrain writes suggested cases and stops. Review them, rewrite the questions in your own words, and save the file as `eval-cases.json`. Then run retrain again. See [EVAL](EVAL.md).

## Changes in the plugin folder are not used

Claude Code runs a copy of the plugin from `~/.claude/plugins/cache/`, even when you installed it from a local folder. Update the plugin in Claude Code, then restart Claude Code. Codex CLI and Gemini CLI hooks run the folder you set up, so they need no update.

## Setup step 9 says "tests failed"

Setup step 9 runs `npm test` in the plugin folder. A failure does not stop setup. Run `npm test` there to see which test failed. Or skip the step with `--skip-test`.

## Some items are missing from the block

Items already sent in this session are not sent again. A note shows how many were skipped. The state resets after the host compacts the context. Start a new session to see them again.

## A `⚠️ gabriel:` note says the code graph is behind

Fix each warning with `/gabriel:refresh-docs <name>`. Its last step records the check. The warnings are:

- `⚠️ gabriel: The <name> graph is N commits behind (M code files changed). Run /gabriel:refresh-docs <name>.` The graph is from an older commit, and 10 or more changed code files are in it.
- `⚠️ gabriel: The <name> docs were last checked D days before the latest code commit (K commits since). Run /gabriel:refresh-docs <name>.` The docs are more than 7 days older than the code.
- `⚠️ gabriel: The <name> docs were never checked with /gabriel:refresh-docs.` Shown only with a graph drift of 10 or more changed files.
- `⚠️ gabriel: N files you touched are not in the code graph. It may be old. Run /gabriel:refresh-docs.` Shown once per session, at 3 or more files.

The first three show on every other prompt until you refresh. All show even with `"tips": false`. `mk-status all` shows the counts on a `drift` line.

## Still stuck

- Run `node "<plugin folder>/src/brain.ts" check`. It lists problems in note headers. Run `learn-show` to list the learned links.
- Set `GABRIEL_DEBUG=1`, ask again, then read `<data>/debug.log` (`~/.gabriel/debug.log` by default). It lists each caught error. Unset `GABRIEL_DEBUG` after.
- Open an issue in the project repository with the output of `/gabriel:status` and your Node version. Remove any private text first.
