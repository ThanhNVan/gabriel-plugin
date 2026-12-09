# W02 First setup and onboarding

## Trigger

The user runs `/gabriel:setup` after installing the plugin. The skill `skills/setup/SKILL.md` runs `node src/setup.ts`. The skill also runs onboarding when no doc set exists, or when the user passes `--onboard`. With `--full-project`, the skill follows `skills/setup/full-project.md` instead ([R42](../02-business-rules.md#r42-full-project-preset)).

## Steps

Setup, in `src/setup.ts` `run()`:

1. **Node version.** Node 24 or newer is needed. Otherwise setup stops.
2. **Packages.** `npm ci --omit=dev` runs in the plugin folder. A failed install stops setup. It is skipped when the pinned `@huggingface/transformers` is installed.
3. **Data folders.** `src/core/paths.ts` `dataDir()` gets `docs/`, `docs/stack/`, `sets/` and `models/`.
4. **Starter file.** With no doc set, `docs/README.md` gets the next steps. It is a file, so it does not become a doc set.
5. **Meaning model.** `fetchModel()` downloads `Xenova/all-MiniLM-L6-v2` into `models/`. Skipped with `--skip-model` ([R30](../02-business-rules.md#r30-nothing-leaves-the-machine-after-setup)).
6. **Old data.** `src/cli/migrate-data.ts` `migrate()` plans a copy from `~/.claude/brain`. It copies only with `--yes` ([R32](../02-business-rules.md#r32-old-data-is-copied-never-deleted)).
7. **Rules graph.** `src/brain.ts build` writes it through `src/core/rules.ts` `build()`.
8. **Doc maps.** `src/brain.ts build-mk <name>` builds each doc set through `src/map/build.ts` `build()`.
9. **Tests.** `npm test` runs. A failure is printed and setup goes on.
10. **Summary.** Data folder, doc sets and doc counts, and a note about the graphify skill.

Onboarding, in `skills/setup/SKILL.md`. It asks once which steps to run, then runs only those:

1. **Helper tools.** Optional installs: graphify, superpowers, ponytail.
2. **Graph a project.** Optional. Asks for the code folder, a name and a `<home>` folder. The default `<home>` is `<data>/this-machine-repo-docs/<name>/`. Refuses a `<home>` inside the code folder, under `<data>/docs/` or in the plugin cache. Runs `/graphify <code folder>`, moves `graphify-out/` into `<home>`, then checks it with `tools/graph-stats.ts`.
3. **Docs from the graph.** Optional. Writes docs in `<home>/docs/`, in the layout of [DOC-LAYOUT](../../DOC-LAYOUT.md). Then runs `/gabriel:add-docs` ([W03](W03-add-docs.md)) and `docs-checked <name>`.
4. **Stack docs.** Optional. Lists public sources for the user's languages and frameworks. Downloads start only after the user approves the list. Saved under `docs/stack/`.

Progress goes to `<data>/onboarding.json` after each step, so a stopped run can resume.

## Diagram

Caption: the setup script steps, then the onboarding steps that wait for the user to pick each one.

```mermaid
flowchart TD
  A["skills/setup/SKILL.md"] --> B{"projects.json has doc sets?"}
  B -- "yes, no --onboard" --> Z["setup.ts run: summary only"]
  B -- "no, or --onboard" --> O1["SKILL step 1: helper tools"]
  A --> S1["setup.ts run: node version"]
  S1 --> S2["npm ci --omit=dev"]
  S2 --> S3["paths.ts dataDir: data folders"]
  S3 --> S4["Starter docs/README.md"]
  S4 --> S5["fetchModel: meaning model"]
  S5 --> S6["migrate-data.ts: copy only with --yes"]
  S6 --> S7["brain.ts build: rules.ts build"]
  S7 --> S8["brain.ts build-mk: map/build.ts build"]
  S8 --> S9["npm test"]
  S9 --> S10["Summary"]
  O1 --> O2["SKILL step 2: graph a project"]
  O2 --> O3["SKILL step 3: docs, then add-docs"]
  O3 --> O4["SKILL step 4: stack docs, after approval"]
```

## Rules and states

- Model download and network: [R30](../02-business-rules.md#r30-nothing-leaves-the-machine-after-setup).
- Copy of old data: [R32](../02-business-rules.md#r32-old-data-is-copied-never-deleted).
- Setup hint until setup is done: [R29](../02-business-rules.md#r29-setup-hint-until-setup-is-done).
- Map states after build: [doc-set map](../03-state-machines.md#doc-set-map).

## Result

- Packages in the plugin folder. The data folder holds `docs/`, `sets/`, `models/`, and `graph.json` and `mk.db` once a doc set exists.
- The model is in `<data>/models/`, unless skipped.
- Setup prints each step. An old Node or a failed npm install stops setup. Other failures are printed.
- Check: `node src/brain.ts mk-status all` shows one block per doc set.
- Onboarding writes only what the user picked.
