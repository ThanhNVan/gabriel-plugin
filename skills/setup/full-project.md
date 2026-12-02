# Setup preset: `--full-project`

One run makes, for one code repo: a graph, a full docs set, 7 project skills and the default rules. It follows the first-run steps in `SKILL.md` and changes them only where this file says so.

`<plugin>` below is `${CLAUDE_PLUGIN_ROOT}`. `<data>` is the folder `paths.js` `dataDir()` prints. Write every folder as a full path.

```mermaid
flowchart TD
  A["/gabriel:setup --full-project"] --> P["1. Preflight: tools, inputs, targets"]
  P --> Q{"User confirms the output list?"}
  Q -- no --> X["Stop. Nothing written."]
  Q -- yes --> G["2. Graph (SKILL.md step 2, inputs from 1)"]
  G --> B{"2b. Graph passes asked for?"}
  B -- yes --> BP["Build passes, check scorecard"]
  BP --> C
  B -- no --> C{"3. Every source file in the graph?"}
  C -- "no, language unsupported" --> U["Ask: go on with file-only, or stop"]
  U --> D
  C -- yes --> D["4. Docs, one at a time, checked"]
  D --> R["5. Register: add-docs, docs-checked"]
  R --> E["6. Eval: eval-map --min 0.7"]
  E --> S["7. Skills: make-project-skills.js"]
  S --> F["8. Report, undo line, restart note"]
```

## 1. Preflight (ask once, write nothing)

1. Run the new-user check in `SKILL.md`. On `new`, give the "Heads up" warning. Do not run `setup.js` yet: step 2 runs it after the confirm.
2. Check the tools: `graphify --help`, `git --version`, `node --version`. For a missing tool, offer the install commands of `SKILL.md` step 1. If the user declines graphify, stop with one line. Nothing is written yet.
3. Ask every input in ONE AskUserQuestion round:
   - the code folder;
   - the project name (the add-docs name rule);
   - the docs home (the three choices of `SKILL.md` step 2);
   - `git init` in the docs home (yes or no);
   - graph passes that add the links graphify misses (yes or no, see step 2b).

   Steps 2 to 7 use these answers and ask nothing again.
4. Check every target. Refuse and stop, with one line per item, when any of these exists and the docs home manifest (`<home>/.gabriel-manifest.json`) does not own it:
   - files in `<home>/docs/`;
   - `~/.claude/skills/<name>-*` (also when only some exist);
   - `<code folder>/graphify-out/`;
   - the name in `projects.json`.
   An item the manifest owns passes: that is a resume. An `owned` file must have an unchanged SHA-256. A `generated` file (`coverage.json`, catalog parts) passes without a hash check.
5. Exclude before graphify: `.env*`, `*secret*`, `*.key`, `*.pem`, `node_modules`, build output. Never print a secret.
6. Show the output list: the docs home, the doc list (from the guides), the 7 skills, the rules file used (`<plugin>/defaults/preferences.md`, or the user's own `preferences.md`). Show a time estimate from the source file count, labeled as an estimate. Ask once to go on. "No" stops with nothing written.

After this step, ask only about installs, downloads, which graph passes to build (step 2b), and a whole language that graphify cannot read (step 3).

## 2. Graph

1. Create the docs home manifest first: `require('<plugin>/src/core/manifest.js').open(<home>, { project, repo })`. From now on, add each file you create right after it is written (`manifest.add`).
2. On a new user, run `node "<plugin>/src/setup.js"` now and report it.
3. Run `SKILL.md` step 2 with the answers from step 1. Graphify writes `<code folder>/graphify-out/` first; move it to `<home>/graphify-out/` and run its checks.
4. Add `<home>/graphify-out/graph.json` and `GRAPH_REPORT.md` to the manifest as `generated`.

## 2b. Graph passes: add the missing links (only when step 1 said yes)

The AST graph misses links that need a compiler or a convention: events to handlers, interface calls, HTTP routes from the frontend to the backend, ORM entities to tables. Read `<plugin>/docs/user/GRAPH-ENHANCEMENT.md` first. It owns the method: what the graph misses (section 1), the build order (2), the rules for each pass (3), the checks (5) and the traps (9).

1. Find the frameworks from the code: project files, package lists, imports. List the link families the graph lacks for them. The section 1 table uses C# and Angular. Find the same families in other stacks, for example:
   - PHP (Laravel): event to listener, route file to controller, Eloquent model to table.
   - Java (Spring): interface to `@Service` or `@Repository` class, `@EventListener`, JPA `@Entity` to table, `@RequestMapping` to client call.
   - React or Vue: router entry to page, `fetch` or `axios` URL to backend route, store action to reducer or handler.
   - Python (Django, FastAPI): URL pattern to view, signal to receiver, model to table.

   Count the gap for each family from `graph.json` with a script. Also take 5 to 10 real questions about the code and trace each one: each hop the graph does not hold is a candidate pass.
2. Show the list with one line each: link family, gap count, the pass that fills it, and its cost (text scan or compiler). Ask once which passes to build. This is the only question in this step.
3. Write each pass as a Node.js or Python script in `<home>/tools/graph-passes/`, never in the code repo. Follow the section 3 rules: back up `graph.json` and check the copy by SHA-256, reuse a node before you make one, mark each link `EXTRACTED` or `INFERRED`. Python scripts need an `if __name__ == "__main__":` guard.
4. Add one `<home>/tools/graph-passes/update` script that runs `graphify update`, then the passes in the section 2 order. It stops at the first failed pass.
5. Check each pass with a coverage scorecard (section 5): expected against found, for each link family. Remove a pass that adds 0 links or breaks `node "<plugin>/tools/graph-stats.js" "<home>/graphify-out/graph.json" --repo "<code folder>"`.
6. Add each script to the manifest as `owned`. Write `technical/graph-passes.md`: one row for each pass with its link families, counts and command.
7. Report suggestions you did not build: link families with a gap, and improvements found while you read the code. Put them in `technical/graph-passes.md` under "Next".

Keep the backup of `graph.json` from before the first pass as `<home>/graphify-out/graph.before-passes.json`. Step 6 (eval) compares the score with and without the passes. A pass set that lowers the score stays only when the user says so. A new relation name gets weight 0.3 in the map until `REL` in `<plugin>/src/map/shared.js` names it (section 6).

## 3. Coverage: everything in the graph

```
node "<plugin>/tools/project-coverage.js" build "<home>/graphify-out/graph.json" --repo "<code folder>" --home "<home>" --manifest
```

- Read the `coverage <ext>:` lines. A file missing from the graph in a language graphify supports: run graphify again with that language on (check `graphify --help`; do not assume).
- An `unsupported: <ext>` line: ask the user to go on (those files stay `file-only` in `<home>/docs/coverage.json` and in the catalog) or to stop.
- The catalog in `<home>/docs/technical/catalog/` is built by this command. Never write it by hand.

## 4. Docs, one at a time

Read `<plugin>/templates/full-project/guides/conventions.md` first. Then, for each guide in `<plugin>/templates/full-project/guides/` (README last):

1. Skip an optional guide when its "When to make it" rule does not hold for this code.
2. Write the doc to the guide's target path from the guide, `<home>/docs/coverage.json` and the code. Follow the guide's "Table format", "Find it in the code" and "Done when". Drop unused sections. Use `SKILL.md` step 3 rules for diagrams and plain words.
3. Set the `doc` field of each `coverage.json` item this doc covers to `<path>.md#<anchor>`.
4. Check the doc:
   - `node "<plugin>/tools/check-docs.js" "<home>/docs" --code "<code folder>"`
   - `node "<plugin>/tools/check-claims.js" "<home>/docs" --code "<code folder>"` (lines `unchecked: <ext>` are info, not hits)
   - `node "<plugin>/test/test-mermaid.js" "<home>/docs"`: it must print `ALL PASSED`. A `mermaid check skipped` line is not a pass: ask to run `npm install` in `<plugin>`, then run it again.

   A broken link to a doc that a later guide writes is not a hit yet. The final check at the end of this step catches it.
5. Fix the hits. After 2 repair rounds, a broken link, a bad diagram or a check-docs hit stops the run here, before step 5. Only a fact the code cannot prove may stay, marked `[unverified]` in `technical/verification-log.md`.
6. Add the doc to the manifest. Save progress (see below). Print `docs <n>/<total> (<pct>%)`.

At the end, run `node "<plugin>/tools/project-coverage.js" build ...` again (it keeps the `doc` fields) and then `... check --repo "<code folder>" --home "<home>"`. It must print `coverage-check: 0 hits`. Then run the three doc checks again on the whole set: 0 hits, no exceptions.

## 5. Register

Run the register commands of `SKILL.md` step 3 (`/gabriel:add-docs <name> <home>/docs --code <home> --repo <code folder>`, then `mk-status all`, then `docs-checked <name>`). Add `{ kind: 'registration', path: <name>, owner: 'owned' }` to the manifest. Run `node "<plugin>/tools/check-public.js" --root "<home>"` and fix every hit.

## 6. Eval

1. Run `node "<plugin>/eval/suggest-cases.js" --project <name>`.
2. Rewrite each question in plain words, as a user would ask it. Add cross-doc questions and at least 3 unrelated ones (`"none": true`). Keep at least 30 cases.
3. Save the file as `eval-cases.json` next to the suggested file.
4. Run `node "<plugin>/eval/eval-map.js" --project <name> --min 0.7`. Exit 0 is the bar. It checks retrieval only.
5. Only when step 2b built passes: copy `graph.json` aside, copy `graph.before-passes.json` over it, run `node "<plugin>/src/brain.js" build-mk <name>` and the same eval. Then put the pass graph back and run `build-mk <name>` again. Report both scores. If the score without passes is higher, tell the user and ask which graph to keep.

## 7. Skills

```
node "<plugin>/tools/make-project-skills.js" <name> --home "<home>" --repo "<code folder>"
```

It writes `~/.claude/skills/<name>-<kind>/SKILL.md` for 7 kinds: create-plan, execute-task, debug-bug, review-pr, update-docs, close-out-plan and coding-checklist. It adds each file to the manifest. A collision exits 1 and writes nothing: show its lines. The rules need no step: gabriel's hook already sends the matching lines of `preferences.md` (or `<plugin>/defaults/preferences.md`) on each prompt.

## 8. Report

Print: the coverage summary line, the doc count, the eval score, the 7 skill names, and these lines:

- Undo: `node "<plugin>/tools/make-project-skills.js" --undo "<home>"`. It deletes only the files this run made and you did not edit. It keeps the registration: remove the project from `projects.json` by hand if you want it gone.
- Restart Claude Code to load the new skills.
- After code changes, run `/<name>-update-docs`.

## Progress and resume

Save progress in `<data>/onboarding.json` under `fullProject`, keyed by `<code folder>|<home>`:

```json
{ "fullProject": { "<repo>|<home>": { "phase": "docs", "docs": { "business/05-business-rules.md": { "status": "done", "guide": "<guide sha256>", "inputs": "<sha256 of its source files>", "checks": "passed" } }, "exclude": "<sha256 of the exclude list>", "at": "<ISO date>" } } }
```

- Save after each phase and after each doc. Keep all other keys.
- A rerun with the same inputs starts at the first phase or doc not `done`. A `done` doc whose file is missing (for example after undo) is not done: redo it.
- After undo, delete the `<repo>|<home>` key under `fullProject`.
- Before a skip, check for repo changes: a new HEAD, or uncommitted edits in `git status`. On a change, run graphify update and step 3 again.
- Then redo only the docs whose guide hash, input hash or exclude hash changed.
