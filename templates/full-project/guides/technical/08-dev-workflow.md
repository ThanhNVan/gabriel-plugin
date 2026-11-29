# Guide: Development workflow

Target: `docs/technical/08-dev-workflow.md`

## Purpose
Explain how developers build, run, test, and change the app. Developers use this page.

## When to make it
Always.

## Sections
- Local setup: list verified commands and prerequisites.
- Recipes: show common changes with real code paths.
- Data setup: link existing safe setup tools.
- Checks: name build, test, and generation commands.

## Table format
Use a setup and command table:
| Step | Purpose | Command / file | Prerequisites | Expected result | Confidence |
|---|---|---|---|---|---|
| 1 | Install dependencies | `npm install` | Node.js | Packages install | High |

| Recipe | Input | Command or code path | Check | Output | Confidence |
|---|---|---|---|---|---|
| Run app | Local settings | `npm run dev` | Open local page | Order portal starts | High |

## Find it in the code
- Read `docs/coverage.json` for the source list.
- Find README setup steps, scripts, and task definitions.
- Find package manifests and tool version files.
- Find build, test, lint, and generation commands.
- Find migrations and existing local data setup tools.
- Find CI steps to confirm the local command sequence.

## Done when
- Every local setup command has prerequisites and an expected result.
- Every common recipe names its inputs, checks, and outputs.
- Build, test, and generation commands link to their source files.
- Data setup links only to existing safe tools and verified steps.
- Every coverage.json item this doc owns has its `doc` field set to an anchor in this doc.

## How to read this page
Start with this short section. Explain how readers can prepare a local environment and follow a task recipe.

## Diagrams
Use a flowchart for a multi-step recipe. Nodes are real commands and files.

## Evidence
- [confirmed] with commit: Run or inspect each command and confirm its current path.
- [unverified]: label claims without code proof.
- Use stable ids: Use W01-style ids for documented workflows, if needed.
- Link catalog details to `technical/catalog/`; do not copy its rows.

## Example line
Run `npm test` before changing `OrderHandler`.

## Checks
Run `check-docs`, `check-claims`, and `test-mermaid`.
Keep this page at or below 300 lines.
