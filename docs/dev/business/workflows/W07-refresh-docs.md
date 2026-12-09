# W07 Refresh docs

## Trigger

The user runs `/gabriel:refresh-docs <doc set name>` after code changes. The other form is `/gabriel:refresh-docs <code folder> [docs folder]`. The skill `skills/refresh-docs/SKILL.md` drives the work. Claude does most steps. The skill never commits or pushes.

The skill finds the folders from `projects.json`: `repo` is the code folder, `root` the docs folder. If one is missing, it falls back to `graphify-out/.graphify_root`, then the git root, then asks the user.

## Steps

1. **Refresh the graph.** Check that `graphify --help` works. Run `graphify update <code folder>` in the background. It re-reads code only and needs no model.

   If the graph folder is not the code folder, keep the code repo clean. Use `--graph` when graphify has it. Otherwise copy the graph in, update it, and copy it back. Delete `graph.html` and dated backups.

   `tools/graph-stats.ts` gives the counts before and after and checks the commit (0 hits). A graph with fewer nodes needs the user's OK before `--force`. The skill never reads `graph.json` whole.
2. **Find the docs the change touches.** It lists changed code files with `git diff --name-only <old commit>..HEAD`. For each file it runs `graphify query` and searches the docs for its names. The user picks the docs from a table of file, doc and reason.
3. **Update the picked docs.** Read `docs/dev/DOC-LAYOUT.md` first. Confirm each claim in the code. Fix names, paths, steps, rules and diagrams. Add what is new, remove what is gone. Keep the doc's structure.
4. **Shrink the updated docs.** Before the edit, copy the docs to a scratch folder and write a key-idea list. Cut the text, and list each cut with its rule. `tools/key-ideas.ts` must print `key-ideas: 0 lost`. The agent also checks the list by hand for ideas a script cannot see. Then `tools/check-docs.ts` and `tools/check-claims.ts` must print 0 hits.
5. **Run the update.** `/gabriel:update` rebuilds the changed maps ([W04](W04-update-and-auto-add.md)).
6. **Ask about retrain.** The user picks: skip; `/gabriel:retrain <name>`, which keeps new weights only if the strict score does not fall; or `node src/learn/retrain.ts <name> --force`, which keeps them anyway. If the update made new suggested cases, the user saves them first ([W06](W06-eval-and-retrain.md)).
7. **Record the check.** Last, run `node src/brain.ts docs-checked <name>`. It writes the repo HEAD to `docs-checked.json`, so the drift warning ([R37](../02-business-rules.md#r37-drift-warning)) knows the docs are current.

## Diagram

Caption: the refresh-docs steps, from the graph update to the docs the user picks, the map update and the retrain choice.

```mermaid
flowchart TD
  A["skills/refresh-docs/SKILL.md"] --> B["graphify update: code folder"]
  B --> C{"fewer nodes?"}
  C -- yes --> C2["Ask user before --force"]
  C -- no --> D["git diff --name-only: changed files"]
  D --> E["graphify query and doc search"]
  E --> F["Table: file, doc, reason"]
  F --> G{"User picks docs"}
  G --> H["Update picked docs per DOC-LAYOUT.md"]
  H --> I["key-ideas.ts: N/N kept"]
  I --> J["/gabriel:update: setup.ts --update"]
  J --> K{"User picks retrain option"}
  K -- "skip" --> L["SKILL: report"]
  K -- "retrain" --> M["retrain.ts: keep if strict not lower"]
  K -- "retrain --force" --> N["retrain.ts --force: keep anyway"]
  M --> L
  N --> L
```

## Rules and states

- Map rebuild after a doc change: [R16](../02-business-rules.md#r16-a-doc-set-map-is-rebuilt-when-its-sources-change).
- Retrain keep rule, and the `--force` exception: [R26](../02-business-rules.md#r26-retrain-keeps-new-weights-only-when-the-strict-score-does-not-fall).
- Doc layout and lean rules: `docs/dev/DOC-LAYOUT.md`.
- The map states the skill moves: [doc-set map](../03-state-machines.md#doc-set-map).

## Result

- The code graph (`graphify-out/graph.json`) is updated in the graph folder.
- Each changed doc shows lines before and after, a cut list, and `key ideas kept: N/N`.
- The doc set's map is rebuilt. Its ranking is retrained only if the user picks a retrain option.
- Nothing is committed. The user commits.
- The skill asks for valid Mermaid with double-quoted labels. No step renders the diagrams, so a render check is still needed.
