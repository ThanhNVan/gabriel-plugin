# Guide: Gateway and routing

Target: `docs/technical/05-gateway.md`

## Purpose
Explain how requests reach app modules. Developers and operators use this page.

## When to make it
When the code has this feature.

## Sections
- Routes: list route patterns and destinations.
- Gateway setup: describe real configuration files.
- Headers and identity: trace forwarded values.
- Limits: record verified routing gaps.

## Table format
Use one row for every route and destination:
| G-NNN | Method / pattern | Match rule | Destination | Config (file:line) | Forwarded values | Confidence |
|---|---|---|---|---|---|---|
| G-001 | `GET /api/orders` | Exact path | `OrderApi` | `gateway.json, line 12` | Customer id | High |

## Find it in the code
- Read `docs/coverage.json` for the source list.
- Find route tables, gateway config, and proxy setup.
- Find controller, endpoint, and router declarations.
- Find destination service names and address configuration.
- Find forwarded headers, identity settings, and rewrite rules.
- Find route tests and trace callers in the code graph.

## Done when
- Every route lists its method, pattern, match rule, and destination.
- Every route cites its declaration or config with file and line.
- Forwarded values and identity behavior have source evidence.
- Route gaps list paths searched and confidence.
- Every coverage.json item this doc owns has its `doc` field set to an anchor in this doc.

## How to read this page
Start with this short section. Explain how readers can trace a request pattern to its service destination.

## Diagrams
Use a flowchart. Nodes are real route patterns, gateway config, and services.

## Evidence
- [confirmed] with commit: Check gateway files, route declarations, and service names.
- [unverified]: label claims without code proof.
- Use stable ids: G01 for gateway rules.
- Link catalog details to `technical/catalog/`; do not copy its rows.

## Example line
`/api/orders` routes to `OrdersApi`.

## Checks
Run `check-docs`, `check-claims`, and `test-mermaid`.
Keep this page at or below 300 lines.
