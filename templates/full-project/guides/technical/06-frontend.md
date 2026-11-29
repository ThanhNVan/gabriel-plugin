# Guide: Frontend

Target: `docs/technical/06-frontend.md`

## Purpose
Explain the frontend structure, screens, and API links. Developers and designers use this page.

## When to make it
When the code has this feature.

## Sections
- Apps: list frontend entry points and framework.
- Components: map major screens to real components.
- Data flow: show API clients and state updates.
- Accessibility and tests: record checks present in code.

## Table format
Use an app table and a screen-to-data table:
| App | Entry point | Framework | Build file | Confidence |
|---|---|---|---|---|
| Order portal | `src/main.tsx` | React | `package.json` | High |

| Screen / component | Route | API client / call | State change | Test / accessibility evidence | Confidence |
|---|---|---|---|---|---|
| `OrderPage` | `/orders` | `OrdersClient.getOrder` | Order details load | `OrderPage.test.tsx, line 12` | High |

## Find it in the code
- Read `docs/coverage.json` for the source list.
- Find package manifests, app entry points, and build files.
- Find route tables, page components, and shared components.
- Find API clients, request calls, and state updates.
- Find accessibility labels, keyboard support, and tests.
- Trace component, client, and route links in the code graph.

## Done when
- Every frontend app has an entry point, framework, and build source.
- Every major screen maps its route, API calls, and state updates.
- Accessibility behavior and test evidence cover each major screen.
- API and shared component links point to their owner sections.
- Every coverage.json item this doc owns has its `doc` field set to an anchor in this doc.

## How to read this page
Start with this short section. Explain how readers can follow an app entry point to a screen, API call, and test.

## Diagrams
Use a flowchart. Nodes are real apps, components, and API clients.

## Evidence
- [confirmed] with commit: Check package manifests, routes, components, and API calls.
- [unverified]: label claims without code proof.
- Use stable ids: UI01 for frontend rules.
- Link catalog details to `technical/catalog/`; do not copy its rows.

## Example line
`OrderPage` calls `OrdersClient.getOrder`.

## Checks
Run `check-docs`, `check-claims`, and `test-mermaid`.
Keep this page at or below 300 lines.
