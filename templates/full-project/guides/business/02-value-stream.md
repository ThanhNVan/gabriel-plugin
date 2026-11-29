# Guide: Value stream

Target: `docs/business/02-value-stream.md`

## Purpose
Explain a user journey from its start to its outcome. Developers, testers, and product staff use this page.

## When to make it
Always.

## Sections
- Scope: name the user goal and start event.
- Steps: list actions in code order with outcomes.
- Handoffs: show which module or role acts next.
- End state: describe the verified result and exceptions.

## Table format
Use one step table for the full journey:
| Step | Actor | Trigger / action | Handler (file:line) | Rule or state | Outcome / handoff | Confidence |
|---|---|---|---|---|---|---|
| 1 | Customer | Submit an Order. | `CreateOrderHandler` (`Order.cs, line 12`) | R-001; Open | Order review starts. | High |

## Find it in the code
- Read `docs/coverage.json` for the source list.
- Find routes, commands, jobs, and event triggers.
- Find handlers and their downstream service calls.
- Find state changes, rules, and emitted events.
- Find error paths, retries, and alternate branches.
- Trace callers and dependencies in the code graph.

## Done when
- Every journey has its trigger, ordered steps, actors, and final outcome.
- Every step cites its handler with a file and line.
- Every handoff links to the next owner and every branch has an outcome.
- Rules, states, and errors link to their owner pages and sections.
- Every coverage.json item this doc owns has its `doc` field set to an anchor in this doc.

## How to read this page
Start with this short section. Explain how readers can follow one user goal through its steps and handoffs.

## Diagrams
Use a flowchart. Nodes are real commands, handlers, events, modules, and roles.

## Evidence
- [confirmed] with commit: Trace each step through code and graph links.
- [unverified]: mark anything the code cannot prove.
- Use stable ids: W01, W02, and so on.
- Link detailed facts to their owning document.

## Example line
W01: Customer submits an Order; `CreateOrderHandler` stores it as Open.

## Checks
Run `check-docs`, `check-claims`, and `test-mermaid`.
Keep this page at or below 300 lines.

## For non-developers
Add a short plain-language summary of the purpose, main steps, and limits.
