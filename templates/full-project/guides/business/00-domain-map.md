# Guide: Business domain map

Target: `docs/business/00-domain-map.md`

## Purpose
Explain why the app exists and how business areas relate.
Developers and product staff use this map.

## When to make it
Always.

## Sections
- Business purpose: state the user need supported by code.
- Context map: show business areas and confirmed links.
- Core records: name key records and link to their owners.
- Scope and limits: list supported behavior and verified gaps.

## Table format
Use a record and boundary table:
| ID | Business area | Record or capability | Code owner (file:line) | Links | Confidence |
|---|---|---|---|---|---|
| D-001 | Order review | Order approval | `Order.cs, line 12` | Customer, Invoice | High |

## Find it in the code
- Read `docs/coverage.json` for the source list.
- Find module manifests, project files, and namespace roots.
- Find aggregate, entity, and repository definitions.
- Find module references and calls across boundaries.
- Find external clients, API contracts, and configuration keys.
- Trace dependencies in the code graph and confirm them in source.

## Done when
- Every business area maps to a code owner and linked records.
- Every core record links to its owner page and section.
- Every boundary has code evidence and a confidence label.
- Scope and limits separate confirmed behavior from open questions.
- Every coverage.json item this doc owns has its `doc` field set to an anchor in this doc.

## How to read this page
Start with this short section. Explain how readers can move from a business area to its code and owner page.

## Diagrams
Use a flowchart. Nodes are real modules, records, and external systems.

## Evidence
- `[confirmed]` with commit: check module boundaries, records, and calls in code.
- `[unverified]`: label inferred purpose or unconfirmed external behavior.
- Use stable ids such as R01 for records and E01 for events.
- Link detailed facts to their owning document.

## Example line
`[confirmed]` `src/Orders/Order.cs` creates an Order in Open state at commit `abc1234`.

## Checks
Run `check-docs`, `check-claims`, and `test-mermaid`.
Keep this page at or below 300 lines.

## For non-developers
Add a short plain-language summary of the app's purpose and main areas.
