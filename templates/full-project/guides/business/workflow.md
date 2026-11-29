# Guide: Workflow page template

Target: `docs/business/workflows/W<nn>-<name>.md`

## Purpose
Explain one complete business process from trigger to outcome. Developers, testers, and product staff use each page.

## When to make it
Always.

## Sections
- Purpose and scope: define the user goal and boundaries.
- Actors and inputs: identify roles and required data.
- Main flow: number the verified steps.
- Alternatives and failures: show branches and errors.
- Rules and states: link ids to owner docs.
- Events and evidence: record events and code paths.

## Table format
Use these tables on every workflow page:
| Step | Actor | Action | Code path (file:line) | Rule / state | Event / result | Confidence |
|---|---|---|---|---|---|---|
| 1 | Customer | Submit an Order. | `CreateOrderHandler` (`Order.cs, line 12`) | R-001; Open | Order is stored. | High |

| Branch | Condition | Next step | Error or outcome | Code path (file:line) | Confidence |
|---|---|---|---|---|---|
| Invalid input | Customer is missing. | Stop | Validation error | `Order.cs, line 18` | High |

## Find it in the code
- Read `docs/coverage.json` for the source list.
- Find route, command, job, and event triggers.
- Trace handlers, validation, storage, and downstream calls.
- Find state changes, rule guards, and domain errors.
- Find emitted events and registered consumers.
- Follow callers and dependents in the code graph.

## Done when
- Every workflow has a trigger, ordered steps, branches, and final outcome.
- Every workflow lists its actors, inputs, rules, states, events, and errors.
- Every step and branch has file and line evidence with confidence.
- Each linked fact points to its owning catalog or guide section.
- Every coverage.json item this doc owns has its `doc` field set to an anchor in this doc.

## How to read this page
Start with this short section. Explain how readers can follow the main flow, branches, and links to owner pages.

## Diagrams
Use a flowchart or sequence diagram. Nodes are real code names, roles, and events.

## Evidence
- [confirmed] with commit: Trace each step through callers, handlers, and storage.
- [unverified]: mark anything the code cannot prove.
- Use stable ids: Assign a permanent W01-style id to each workflow.
- Link detailed facts to their owning document.

## Example line
W01: Customer submits an Order; `CreateOrderHandler` validates and stores it.

## Checks
Run `check-docs`, `check-claims`, and `test-mermaid`.
Keep this page at or below 120 lines.

## For non-developers
Add a short plain-language summary of the purpose, main steps, and limits.
