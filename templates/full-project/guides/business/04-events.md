# Guide: Business events

Target: `docs/business/04-events.md`

## Purpose
Explain what business events mean and when they occur. Developers and testers use this page.

## When to make it
When the code has this feature.

## Sections
- Event model: explain event types used by the app.
- Event catalog: list id, meaning, trigger, and result.
- Event lifecycle: show creation and handling order.
- Gaps: record missing or unclear event behavior.

## Table format
Use a complete event catalog:
| E-NNN | Event | Producer (file:line) | Trigger | Consumers (file:line) | Result | Confidence |
|---|---|---|---|---|---|---|
| E-001 | `OrderApproved` | `OrderService` (`Order.cs, line 12`) | Order approval succeeds. | `InvoiceHandler` (`Invoice.cs, line 18`) | Invoice is created. | High |

## Find it in the code
- Read `docs/coverage.json` for the source list.
- Find event, message, and notification class definitions.
- Find publish, raise, dispatch, and enqueue calls.
- Find event handler registrations and handler methods.
- Trace publishers and consumers in the code graph.
- Find outbox tables, message routes, or queue bindings.

## Done when
- Every event class has a row with its producer, trigger, consumers, result, and confidence.
- Each producer and consumer has a file and line reference.
- Every event handler appears, including handlers with no confirmed producer.
- Event gaps identify the missing link and evidence searched.
- Every coverage.json item this doc owns has its `doc` field set to an anchor in this doc.

## How to read this page
Start with this short section. Explain how readers can trace an event from its producer to each consumer.

## Diagrams
Use a sequence diagram. Nodes are real classes, methods, and event names.

## Evidence
- [confirmed] with commit: Check event definitions, publishers, and handlers.
- [unverified]: mark anything the code cannot prove.
- Use stable ids: E01, E02, and so on.
- Link detailed facts to their owning document.

## Example line
E01: `OrderApproved` follows a successful `ApproveOrder` call.

## Checks
Run `check-docs`, `check-claims`, and `test-mermaid`.
Keep this page at or below 300 lines.

## For non-developers
Add a short plain-language summary of the purpose, main steps, and limits.
