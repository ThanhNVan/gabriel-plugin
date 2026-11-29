# Guide: Integration events

Target: `docs/technical/03-integration-events.md`

## Purpose
Explain how events move between code modules and external systems. Developers use this page.

## When to make it
When the code has this feature.

## Sections
- Transport: name event tools and setup found in code.
- Event map: list publishers, topics, and handlers.
- Delivery: describe retries and failure handling.
- Contracts: link schemas and catalog entries.

## Table format
Use complete publisher, transport, and consumer rows:
| E-NNN | Event / schema | Publisher (file:line) | Transport / topic | Consumer (file:line) | Retry / failure | Confidence |
|---|---|---|---|---|---|---|
| E-001 | `OrderApproved` | `OrderPublisher` (`Order.cs, line 12`) | `orders.approved` | `InvoiceHandler` (`Invoice.cs, line 20`) | Three attempts | High |

## Find it in the code
- Read `docs/coverage.json` for the source list.
- Find event schemas, message contracts, and version fields.
- Find publisher calls, topic names, and routing keys.
- Find subscriptions, handler registrations, and consumers.
- Find retry policies, dead-letter routes, and delivery settings.
- Trace publishers and consumers in the code graph.

## Done when
- Every integration event has its schema, publisher, transport, and consumers.
- Every publisher and consumer has file and line evidence.
- Every delivery path records retries, failures, and confidence.
- Business event ids link to the event owner page and section.
- Every coverage.json item this doc owns has its `doc` field set to an anchor in this doc.

## How to read this page
Start with this short section. Explain how readers can trace an event across module and transport boundaries.

## Diagrams
Use a sequence diagram. Nodes are real classes, topics, and event names.

## Evidence
- [confirmed] with commit: Check publishers, subscriptions, topic names, and retry setup.
- [unverified]: label claims without code proof.
- Use stable ids: Use E01-style ids, aligned with the business event catalog.
- Link catalog details to `technical/catalog/`; do not copy its rows.

## Example line
`OrderPublisher` sends `OrderApproved` to `BillingHandler`.

## Checks
Run `check-docs`, `check-claims`, and `test-mermaid`.
Keep this page at or below 300 lines.
