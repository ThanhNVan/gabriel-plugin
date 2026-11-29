# Guide: Workflow observability

Target: `docs/business/08-observability.md`

## Purpose
Show how operators can trace a workflow and detect failures. Developers and support staff use this page.

## When to make it
When the code has this feature.

## Sections
- Signals: list logs, metrics, and traces found in code.
- Workflow map: connect steps to signals.
- Failure response: state recorded errors and retry behavior.
- Limits: identify missing signals and unverified operations.

## Table format
Use one row per workflow step and signal:
| Workflow | Step | Signal type / name | Source (file:line) | Context fields | Failure or alert | Confidence |
|---|---|---|---|---|---|---|
| W-001 | Approve Order | Log: `OrderApproved` | `OrderHandler` (`Order.cs, line 12`) | Order id, actor | Approval error log | High |

## Find it in the code
- Read `docs/coverage.json` for the source list.
- Find logger calls, metric instruments, and trace spans.
- Find correlation ids and structured context fields.
- Find health checks, dashboards, and alert definitions.
- Find exception handlers, retry policies, and failure logs.
- Trace workflow steps and signal calls in the code graph.

## Done when
- Every workflow step lists available logs, metrics, and traces.
- Each signal names its source, context fields, and failure use.
- Alerts and retries link to their code or configuration source.
- Missing signals and unverified operations have clear evidence gaps.
- Every coverage.json item this doc owns has its `doc` field set to an anchor in this doc.

## How to read this page
Start with this short section. Explain how readers can connect workflow steps to signals and failure response.

## Diagrams
Use a flowchart. Nodes are real workflow methods and signal names.

## Evidence
- [confirmed] with commit: Check log calls, metric names, trace setup, and handlers.
- [unverified]: mark anything the code cannot prove.
- Use stable ids: W01 for workflows and O01 for signals.
- Link detailed facts to their owning document.

## Example line
`ApproveOrderHandler.cs` logs `OrderApproved` at commit `abc1234`.

## Checks
Run `check-docs`, `check-claims`, and `test-mermaid`.
Keep this page at or below 300 lines.

## For non-developers
Add a short plain-language summary of the purpose, main steps, and limits.
