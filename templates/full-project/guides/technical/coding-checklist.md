# Guide: Coding checklist

Target: `docs/technical/coding-checklist.md`

## Purpose
List code rules that developers must follow and show how to check each rule.
Developers use this page during implementation and review.

## When to make it
Always.

## Sections
- Rules: give each rule a stable id such as C01.
- Evidence: cite the code pattern that proves the rule applies.
- How to check: give a repeatable check for each rule.
- Frontend rules: include rules for frontend code when the app has a frontend.
- Related docs: link architecture and development recipes to their owners.

## Table format
Use one table for each area, with these columns:
| # | Rule | Source | Proof |
|---|---|---|---|
| 1 | Validate an Order before saving it. | Handler area | `OrderHandler` checks the key. |

Add one row for each applicable area: backend, frontend, tests, and docs.

## Find it in the code
- Read `docs/coverage.json` for the source list.
- Find repeated patterns and rules already used in the code.
- Find validators, handlers, policies, and shared helpers.
- Find frontend rules and their component or style examples.
- Find test, build, lint, and document checker configuration.
- Trace rule sources and callers in the code graph.

## Done when
- Every rule has a unique id, source, proof, and repeatable check.
- Every area in scope has its own complete table.
- Every validator and shared rule helper appears in at least one row.
- Frontend rules link to verified code examples when a frontend exists.
- Every coverage.json item this doc owns has its `doc` field set to an anchor in this doc.

## How to read this page
Start with this short section. Explain how readers can use each area table to find a rule's proof and check.

## Diagrams
Use no diagram unless a rule has a verified code flow. Then use a flowchart with real file and class names.

## Evidence
- `[confirmed]` with commit: find each rule's matching file pattern in code.
- `[unverified]`: mark rules that lack a code example or owner decision.
- Use stable ids C01, C02, and so on. Never reuse an id.
- Include columns for id, rule, source pattern, evidence, and how to check.
- Link the `<name>-coding-checklist` skill to this document; keep its rule list here.

## Example line
| C01 | Validate an Order before saving it. | `src/Orders/*Handler.cs` | `OrderHandler.cs` | Run `check-claims`. |

## Checks
Run `check-docs`, `check-claims`, and `test-mermaid`.
Keep this page at or below 300 lines.
