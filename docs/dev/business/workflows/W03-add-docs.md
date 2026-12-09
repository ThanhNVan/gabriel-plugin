# W03 Add docs

## Trigger

The user runs `/gabriel:add-docs <name> <folder> [--copy] [--code <repo>] [--repo <folder>] [--yes]`. Or the user runs `/gabriel:add-docs <name> --code <repo> --relink` (or `--repo <folder> --relink`) to change only the code repo of an existing set. The skill `skills/add-docs/SKILL.md` runs `node src/setup.ts add-docs`. Only the user starts it. The skill asks for the code repo when `--code` is missing.

## Steps

In `src/setup.ts` `addDocs()`:

1. **Read the options.** `--copy` copies the files into the data folder. `--code <repo>` names the repo whose `graphify-out/graph.json` is used. `--yes` lifts the size limit.
2. **Check the name.** `src/core/paths.ts` `checkName()` ([R21](../02-business-rules.md#r21-folder-names-are-short-and-plain)).
3. **Check the folder.** It must exist and hold doc files. `listDocFiles()` counts them. Files with an unread extension are counted and named.
4. **Check the name is free.** A name already in `projects.json` is refused ([R22](../02-business-rules.md#r22-add-docs-refuses-a-used-name-or-a-huge-folder)).
5. **Check the size.** Over 20000 files or 500 MB needs `--yes`.
6. **Find the code graph.** With `--code`, only `<repo>/graphify-out/graph.json` counts. No fallback. `graphRel()` needs the graph on the docs' drive. A docs folder in the plugin cache gets no graph link without `--code`. With no graph but code files, the command points to `/graphify` ([R33](../02-business-rules.md#r33-a-code-graph-must-exist-and-match-the-docs)).
7. **Copy (with `--copy` only).** `src/setup.ts` copies the files to `<data>/docs/<name>/`. A failed copy removes the new folder.
8. **Write `projects.json`.** With no file yet, the folders under `docs/` that hold files come first (`src/core/projects.ts` `hasFiles()`). The new entry is added, with its folder, graph and alias. `cwdHints` gets the lower-case repo name, or the git repo's name above it (`codeHintName()`).
9. **Build the map.** `src/brain.ts build-mk <name>` runs after the write, in a child process. It prints a `warning:` line when almost no doc section links to the code.

### Relink (`--relink`)

1. The set must exist in `projects.json`, else `unknown doc set`. `--code` or `--repo` is required.
2. `<repo>/graphify-out/graph.json` must exist (the same rule as step 6).
3. Only that set's `graph` entry changes, then its map is rebuilt. With `--repo` alone, no graph write and no map rebuild.

## Diagram

Caption: the calls for adding a doc set, from the skill to the map build that writes mk.db.

```mermaid
sequenceDiagram
  participant U as User
  participant S as skills/add-docs
  participant SE as setup.ts addDocs
  participant P as paths.ts and projects.ts
  participant J as projects.json
  participant B as brain.ts build-mk
  participant M as map/build.ts build
  participant DB as mk.db
  U->>S: /gabriel:add-docs name folder
  S->>SE: node setup.ts add-docs
  SE->>P: checkName, hasFiles
  SE->>SE: list files, check size and name
  SE->>SE: find graphify-out/graph.json
  SE->>J: write new entry (atomic)
  SE->>B: run build-mk name
  B->>M: build(home, project)
  M->>DB: write rows (temp file, then merge)
  SE-->>U: "added name: N docs"
```

## Rules and states

- Name, size, duplicate and copy rules: [R21](../02-business-rules.md#r21-folder-names-are-short-and-plain) and [R22](../02-business-rules.md#r22-add-docs-refuses-a-used-name-or-a-huge-folder).
- Doc sets with no `projects.json`: [R20](../02-business-rules.md#r20-without-projectsjson-every-folder-with-files-is-a-doc-set).
- A new doc set starts as Missing, then Ready: [doc-set map](../03-state-machines.md#doc-set-map).

## Result

- `<data>/projects.json` has one new entry: name, root, graph path if found, layout `auto`, and an alias with the name. With `--copy` the root is `docs/<name>`.
- `<data>/mk.db` has the new rows. A failed build keeps the entry and prints the retry command.
- A prompt that uses the name routes to this doc set ([R12](../02-business-rules.md#r12-a-named-doc-set-gets-the-prompt-first)).
- With `--relink`, only the `graph` entry of that set changes. `cwdHints` stays.
- Check: `node src/brain.ts mk-status all`.
