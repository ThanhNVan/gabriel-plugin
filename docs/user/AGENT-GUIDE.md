# Agent guide: running a gabriel step

This guide is for the AI agent that runs a gabriel step. That agent can be a `/gabriel:` skill in Claude Code, or the same scripts run by hand in another tool. Read it once per task, before step 1.

Key ideas:
- Seven rules guard the user's repos and data.
- Find the plugin folder and check the status first.
- Each skill has a list of cases to run and a check to pass.
- Setup has nine agent steps and a check after each one.
- Scripts check graphs and docs. Read only the lines they flag.
- Shrink docs without losing a key idea.
- Say "done" only after the finish checklist passes.

## The 7 rules

1. Never commit or push. The user does that.
2. Never read `graph.json` whole. It can be very large. Use `tools/graph-stats.ts` instead.
3. Leave nothing in the code repo. The graph and the docs live in their own folder, `<home>`.
4. Ask before you act on a choice: folders, which docs to change, retraining.
5. Update the graph, do not rebuild it. Run a full `/graphify` only for a set with no graph yet, or when the user asks.
6. Run long commands in the background, then wait for them to finish.
7. The code is the proof. The graph, the map and old docs are leads. Confirm each claim in the code.

## Before step 1

- Find `<plugin folder>`, the folder that holds `src/brain.ts`. In Claude Code it is `${CLAUDE_PLUGIN_ROOT}`. In another tool, use the folder in the tool's hook command.
- Run `node "<plugin folder>/src/brain.ts" mk-status all`. Note each set's state, its graph commit, and its `graph` and `repo` lines.
- Read the whole skill file once. Make a to-do list from its steps. Show the progress after each step.

## Run each skill

In Claude Code, the user types these skills. The model cannot start any of them on its own, except `map`, which the model reads when its context has a map block. Each skill file is `<plugin folder>/skills/<name>/SKILL.md`. Read it whole before you run it.

| Skill | Run when | Careful | Done when |
|---|---|---|---|
| `/gabriel:setup` | After install or a plugin update. `--onboard` repeats the first-run steps. `--full-project` runs a full preset. | Ask before each optional step. Leave nothing in the code repo. | Setup prints its summary. `mk-status all` shows each set `ok`. |
| `/gabriel:add-docs <name> <folder>` | A new folder of docs. | Without `--code`, ask once for the code repo. `--code` needs `graphify-out/graph.json`. | It prints `added <name>`, or the error to fix. |
| `/gabriel:update` | Doc files were added, changed or removed. | Use `--dry-run` when unsure. It never writes `eval-cases.json` and never touches the code graph. | The summary line, with no `failed`. |
| `/gabriel:refresh-docs <name>` | The code changed. | Show both folders and get a yes before step 1. Change only the docs the user picks. | Its report table, with `key ideas kept: N/N`. |
| `/gabriel:status` | Before any other step, or to check one set. | Read only. Show each `fix:` line, but run it only when the user asks. | One block per set. |
| `/gabriel:why "<prompt>"` | No map was shown and the user asks why. | Read only. Show the lines, then the next step each one gives. | One line per set. |
| `/gabriel:retrain [name]` | The user saved new `eval-cases.json`, or asks. | With no `eval-cases.json`, it only writes suggestions. Stop and tell the user. | Before and after scores, and kept or not. |
| `/gabriel:tune-embeddings` | Only when the user asks. It is slow. | Never run it as part of another skill. | The before and after table, kept or rolled back. |
| `map` (not a command) | A map block is in the prompt. | It is a lead: name the doc or file, then confirm it in the code. | Not applicable. |

## Setup, step by step

The skill file has the full text. Follow these steps in order. After each step, tell the user the step and its check result, for example `step 3/9 done: ...`. Stop at a failed check. Show the line and ask.

| # | Do | Check | If it fails |
|---|---|---|---|
| 1 | Check whether the user is new or known, with the one-line check in the skill. | It prints `new` or `known`. | `known` without `--onboard`: run step 2 only, then report. |
| 2 | Run `node "<plugin folder>/src/setup.ts"` with the user's flags. Never add `--onboard` here. | Its summary lines. `mk-status all` shows each set `ok`. | See [TROUBLESHOOTING](TROUBLESHOOTING.md). |
| 3 | Read `<data>/onboarding.json`, if it exists. | You know which of the four optional steps are done. | No file: all four are open. |
| 4 | Ask once which open steps to run: helper tools, a code graph, docs from the graph, stack docs. | The user's picks. | None picked: report and stop. |
| 5 | Install only the picked tools that are missing. | `graphify --help` works. | A plugin may need a Claude Code restart. |
| 6 | Make a code graph. Ask the code folder and a name: lower-case letters, digits, `_` and `-`, up to 40 characters. Ask for `<home>`: `<data>/this-machine-repo-docs/<name>` (recommended), `<parent>/<name>-code-docs`, or a typed path. Refuse a path inside the code folder, under `<data>/docs/`, or in the plugin cache. Run `/graphify`, then move `graphify-out/` to `<home>/`. | `graph-stats.ts <home>/graphify-out/graph.json --repo <code folder>` prints `graph-stats: 0 hits`. | `commit mismatch`: show it and ask. |
| 7 | Write docs from the graph, if the user picked that. Confirm each claim in the code. | `check-docs` and `check-claims` print 0 hits. | Fix each flagged line, then run them again. |
| 8 | Register the set: `/gabriel:add-docs <name> <docs> --code <home> --repo <code folder>`. Then run `docs-checked <name>`. | `mk-status all` shows `<name>` as `ok` with a `repo` line. | `repo refused: ...`: show it and stop. |
| 9 | Fetch stack docs for the picked languages, after the user approves the list. Then run `/gabriel:add-docs stack <data>/docs/stack`. | Files are in `<data>/docs/stack/`. | A page that fails is listed, not retried in a loop. |

Save each step's result in `onboarding.json` right after it, so a stopped run can resume. At the end, tell the user to run `/gabriel:refresh-docs <name>` after code changes.

## Full-project preset

`/gabriel:setup --full-project` does one code repo in one run: graph, docs set and project skills. The preset file is `skills/setup/full-project.md`. Rule: [R42](../dev/business/02-business-rules.md#r42-full-project-preset).

1. Preflight: check tools, ask all inputs once, and show the output list. Write nothing.
2. Run graphify and move `graphify-out/` to `<home>`.
3. Check coverage with `tools/project-coverage.ts`. Ask about any unsupported language.
4. Write each doc from its guide. Run `check-docs`, `check-claims`, and `test/test-mermaid.ts`.
5. Register the set with add-docs, then run `docs-checked <name>`. Run `check-public.ts --root <home>`.
6. Run `eval/eval-map.ts --project <name> --min 0.7`. It must exit 0.
7. Run `tools/make-project-skills.ts <name> --home <home> --repo <code>`.
8. Report, with the undo line: `tools/make-project-skills.ts --undo <home>`.

## Known errors and fixes

| You see | Cause | Fix |
|---|---|---|
| `graph not found: <path>` | The set's `graph` entry points to a missing file. | Run `/graphify <code folder>`, then add the set again with `--relink`. |
| `refused: <path> is inside the plugin cache` | The docs or graph folder is in the plugin cache. | Move it to the folder the line names, then add it again. |
| `repo refused: <reason>` | The `--repo` folder does not fit the graph. | Read the reason in [TROUBLESHOOTING](TROUBLESHOOTING.md). Use the repo the graph came from. |
| `warning: the docs name almost none of this graph's code` | Wrong repo, or the docs name no code. | Check the repo. Docs should name real files and classes in backticks. |
| `graph.html` trips the privacy scan | graphify wrote it. Gabriel does not use it. | Delete `graph.html` and any dated `graphify-out/<YYYY-MM-DD>/` folder. |
| `commit mismatch` in graph-stats | The graph is from an older commit. graph-stats compares it with the code repo's `HEAD`. | Update the graph, then run `graph-stats.ts --repo <code folder>` again. |
| `check-docs: <n> hits` with n above 0 | A doc breaks a layout rule. | Fix each hit and run it again until it prints `check-docs: 0 hits`. |
| Retrain stops and writes suggestions | No `eval-cases.json` yet. | Tell the user to review `eval-cases.suggested.json` and save it as `eval-cases.json`. Do not write that file yourself. |

More messages and fixes: [TROUBLESHOOTING](TROUBLESHOOTING.md).

## Save tokens: let scripts check

Run these instead of reading whole files. Read only the lines they flag. Each prints one line per hit and exits 1 when there is one. `warn` lines are advice, not hits.

| Check | Command | Clean result |
|---|---|---|
| Graph counts, commit, dangling links | `node "<plugin folder>/tools/graph-stats.ts" <graph.json> --repo <code folder>` | `graph-stats: 0 hits` |
| Doc layout | `node "<plugin folder>/tools/check-docs.ts" <docs folder> --code <code folder>` | `check-docs: 0 hits` |
| Backticked paths, names and `--flag` values exist | `node "<plugin folder>/tools/check-claims.ts" <docs folder> --code <code folder>` | `check-claims: 0 hits` |
| Every graph node and source file has a catalog row | `node "<plugin folder>/tools/project-coverage.ts" check --repo <code folder> --home <docs home>` | `coverage-check: 0 hits` |
| Mermaid diagrams parse (only for docs that have diagrams) | `node "<plugin folder>/test/test-mermaid.ts" <docs folder>` | `ALL PASSED` (a skip line is not a pass) |
| No key idea lost in a rewrite | `node "<plugin folder>/tools/key-ideas.ts" <copy before> <docs folder>` | `key-ideas: 0 lost` |

## When you edit docs

- One fact, one place: replace a repeat with a link to the section that owns it.
- Name the code. Do not copy it. Do not write line numbers. Use short, plain sentences.
- Shrink in two steps: write the key-idea list first, then check each idea after the rewrite. Report `key ideas kept: N/N`.

## Finish checklist

Do the steps that apply, in order. Do not say "done" before they pass. Read-only skills (`status`, `why`, `map`) need only step 5.

1. If you edited docs: `check-docs` and `check-claims` print 0 hits, and `key-ideas` prints `0 lost` for a rewrite.
2. `mk-status all`: the set says `ok`, at the new graph commit when the graph changed.
3. Only for `setup` and `refresh-docs`, after the docs match the code: `node "<plugin folder>/src/brain.ts" docs-checked <name>`. It prints `docs checked for <name> at <sha>`. Never run it for docs you did not review.
4. If graphify ran: no `graphify-out/` is left in the code folder, unless the set's graph lives there.
5. Report what changed, every check and its result, and what was not checked.
