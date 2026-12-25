# Dev workflow

How to install, test, and change gabriel. Commands run from the repo root, in any shell (Windows, macOS or Linux). CI tests all three.

## Install

Run `npm ci` once. Then run `node src/setup.ts`. It runs 10 steps.
They check Node 24 or newer, install packages, create the data folder, and add a starter folder if no doc sets exist.
They also fetch the meaning model, check old data, build the rules graph and doc maps, run the tests and print a summary.

- `--skip-model` skips the model download. `--dry-run` previews the data moves and the tune install.
- `--only build` runs steps 7 and 8. `--only test` runs step 9. `--only model` runs step 5.
- Setup is safe to run again. It writes only inside the data folder and `node_modules`.
- Optional tuning packages: `node src/setup.ts --tune`. See [TUNING](../../user/TUNING.md).
- Other modes: `--update` ([ADDING-DOCS](../../user/ADDING-DOCS.md)), `--host` and `--remove-host` ([HOSTS](../../user/HOSTS.md)).

## Run the tests

- `npm test` runs `node test/run-all.ts`: a type check (`tsc --noEmit`) first, then every `test/test-*.ts` file in name order, then the privacy scan. It prints one line per file. A failed file prints its last 20 output lines. Exit code 1 on any failure.
- A file whose last line is a skip line, such as `lint skipped (dev package eslint missing: run npm install)`, shows `SKIP`. The summary then reads `all checks passed (<n> skipped)`. A skip is not a failure.
- One file: `node test/test-hosts.ts`.
- One run at a time. `run-all.ts` takes the lock `gabriel-test.lock` in the system temp folder. A second run stops and names the first run's pid. Delete a stuck lock by hand.
- Tests use temp folders, not your real data.
- `node private/tests/run.js` runs the private tests on the real data. They are not in `npm test`, because CI has no real data.
- CI runs lint and tests on each push to `master` and on each pull request (`.github/workflows/test.yml`), on Windows, Ubuntu and macOS.

## Lint, Mermaid and privacy checks

| Check | Command | What it does |
|-------|---------|--------------|
| Lint | `npm run lint` | ESLint on the whole repo (`eslint.config.ts`). `test/test-lint.ts` runs it too. |
| Mermaid | `node test/test-mermaid.ts` | Parses every Mermaid block in the repo's `.md` files. Skips `node_modules`, `private`, `private-data`, `work`, `.git` and `graphify-out`. |
| Privacy | `npm run privacy` | `tools/check-public.ts`: finds emails, IP addresses, secrets, user paths and owner words. Prints file, line and kind only. |
| Doc check | `node tools/check-docs.ts <docs folder> [--code <repo>]` | Checks a docs folder against [DOC-LAYOUT](../DOC-LAYOUT.md). One line per hit, then `check-docs: <n> hits, <m> warnings`. |
| Full-project coverage | `node tools/project-coverage.ts build <graph.json> --repo <repo> --home <home>`, then `check --repo <repo> --home <home>` | Catalog rows for every node and source file ([R42](../business/02-business-rules.md#r42-full-project-preset)). Exits 1 on a hit. |
| Claims, key ideas, graph | `node tools/check-claims.ts <docs> --code <repo>`, `node tools/key-ideas.ts <before> <after>`, `node tools/graph-stats.ts <graph.json> --repo <repo>` | Token-saving checks for agents. Each exits 1 on a hit. See [02-modules](02-modules.md#tools). |

Lint and Mermaid need the dev packages. `npm ci` installs them. When a package is missing, the test prints a skip line and exits 0. See [findings](findings.md).

The owner word list is `<data folder>/sets/privacy-words.txt`. The repo ignores `private-data/` and `work/`. Without the file, the scan reports 0 hits and still passes.

`npm run prepack` runs the privacy scan with `--release`. Run it before a release. With `--release`, a missing word list is an error, not a pass.

## Add a host adapter

A host is one file in `src/hosts/`. Copy `src/hosts/generic.ts` (no hook file) or `src/hosts/codex.ts` (hook file) as a start.

1. Create `src/hosts/<name>.ts`. It exports `name`, `readInput`, `readTouched`, `writeOutput`, `rulesHome`, `defaultRuleFiles`, `contextFile`, `maxChars` and `setup`. Use `null` for `setup` when the host has no hook file.
2. If `setup` is set, give it `configFile()` and `entries(root)`. Each hook command must contain `--host <name>`. `setup.ts` finds its own hooks by that text (`addGabriel`, `removeGabriel`).
3. Add the adapter to the `HOSTS` object in `src/hosts/index.ts`. The name comes from the key.
4. Add cases to `test/test-hosts.ts` and `test/test-setup-hosts.ts`. Run `npm test`.
5. Update the host table in `docs/user/HOSTS.md`.

Keep the adapter fail open, as `brain.ts` is: bad input gives no output, not an error.

## Add a doc format

Doc readers are in `src/map/extract.ts`.

1. Add the extension to `SUPPORTED`. For a big or data-only type, add it to `OPT_IN` instead. Opt-in types are read only when a project lists them in `extensions`.
2. Add a `case` in the switch in `extractText`, or a reader function for a binary type. Return text with `#` heading lines, so `build.ts` can split it into chunks.
3. For a type that needs a package, use an optional dependency and a check like `pdfHasSupport`. `setup.ts` uses that check for PDF.
4. Add a case to `test/test-extract.ts`. `setup.ts` counts files with the same lists, so no other change is needed there.

## Add a tip

Tips are the `TIPS` array in `src/cli/tips.ts`. Add one short plain string. `tipFor` gives one tip per session, in order, then starts again. The place is kept in `tip-index` in the data folder. Tips show in the user note only, never to the model. Check with `node test/test-tips.ts`.

## Release

1. Set the same `version` in `package.json` and `.claude-plugin/plugin.json`. `marketplace.json` has no version field.
2. Add a heading `## <version> (<date>)` to `CHANGELOG.md`. Move the "Unreleased" items under it.
3. Run `npm test`. `test/test-version.ts` checks steps 1 and 2 and the plugin name.
4. Run `npm run privacy`.
5. The owner commits and pushes. The agent does not.

## Plugin cache note

Claude Code runs a copy of the plugin from `~/.claude/plugins/cache/`, even when you installed it from a local folder. After a change, update the plugin in Claude Code and restart it. Codex CLI and Gemini CLI run the folder directly, so they need no update. See [TROUBLESHOOTING](../../user/TROUBLESHOOTING.md).

## Rebuild a map by hand

- One project: `node src/brain.ts build-mk <name>`. All projects: `build-mk all`. A project whose graph file is missing fails with `graph not found` and keeps its old map. See [TROUBLESHOOTING](../../user/TROUBLESHOOTING.md).
- Check the map is current: `node src/brain.ts mk-status all`. Under each set with a problem, it prints a `fix:` line with the one command that fixes it. It shows `GRAPH MISSING` when a graph file is gone.
- Learned links: `node src/brain.ts learn-show`. `learn-reset [name]` clears them. A name clears one doc set.

The hook also rebuilds stale projects in the background ([R18](../business/02-business-rules.md#r18-background-builds-one-at-a-time-checked-each-minute)).
