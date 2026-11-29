# Guide: Improvements

Target: `docs/technical/improvements.md`

## Purpose
Track code improvement ideas with evidence and clear scope. Developers and maintainers use this page.

## When to make it
Always.

## Sections
- Themes: group related improvement ideas.
- Items: state evidence, impact, and next action.
- Links: point to bugs, rules, and code owners.

## Table format
Use one row per improvement idea:
| I-NNN | Theme | Evidence (file:line) | Current limit | Proposed change | Impact | Owner / confidence |
|---|---|---|---|---|---|---|
| I-001 | Validation | `Order.cs, line 12` | Two handlers repeat checks. | Share `OrderValidator`. | Fewer drift risks. | Order team / High |

## Find it in the code
- Read `docs/coverage.json` for the source list.
- Find repeated logic, slow paths, and complex methods.
- Find code health checks and measured performance limits.
- Find open bugs and existing related improvement items.
- Find shared helpers and callers that could use them.
- Trace affected components and dependencies in the code graph.

## Done when
- Every idea names current evidence, a limit, and a scoped change.
- Impact and confidence follow from cited code or measurements.
- Each item links to related bugs, rules, and owner pages.
- Duplicate ideas point to one owning row.
- Every coverage.json item this doc owns has its `doc` field set to an anchor in this doc.

## How to read this page
Start with this short section. Explain how readers can check the evidence, scope, and owner for each idea.

## Diagrams
Use no diagram unless it clarifies a real dependency. Nodes are real modules.

## Evidence
- [confirmed] with commit: Check each proposal against current code and existing findings.
- [unverified]: label claims without code proof.
- Use stable ids: Use I01 for improvement ideas.
- Link catalog details to `technical/catalog/`; do not copy its rows.

## Example line
I01: Reuse `OrderValidator` in `UpdateOrderHandler`.

## Checks
Run `check-docs`, `check-claims`, and `test-mermaid`.
Keep this page at or below 300 lines.
