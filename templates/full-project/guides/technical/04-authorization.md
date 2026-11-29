# Guide: Authorization

Target: `docs/technical/04-authorization.md`

## Purpose
Explain how the app checks identity, roles, and access. Developers and reviewers use this page.

## When to make it
When the code has this feature.

## Sections
- Identity: describe configured identity sources.
- Access checks: map policies and attributes to code.
- Scope checks: explain data filters and their callers.
- Gaps: list unverified access paths.

## Table format
Use one table for access decisions and one for scoped data:
| Rule ID | Identity / role | Policy or check | Endpoint / handler | Enforced at (file:line) | Denial result | Confidence |
|---|---|---|---|---|---|---|
| R-001 | Customer | `Order.Read` | `OrderController` | `Order.cs, line 12` | Forbidden | High |

| Scope | Data filter | Caller | Source (file:line) | Limit | Confidence |
|---|---|---|---|---|---|
| Customer orders | `CustomerId` match | `OrderQuery` | `OrderQuery.cs, line 18` | Own records only | High |

## Find it in the code
- Read `docs/coverage.json` for the source list.
- Find identity providers, authentication setup, and claim mapping.
- Find role, policy, permission, and authorization handler definitions.
- Find protected routes, methods, and endpoint filters.
- Find query filters and caller supplied scope checks.
- Find denial errors and tests for allowed and rejected access.

## Done when
- Every protected route has an identity, policy, enforcement point, and denial result.
- Every data scope names its filter, caller, and limit.
- Every role and policy maps to its definition and use sites.
- Unverified access paths list evidence checked and confidence.
- Every coverage.json item this doc owns has its `doc` field set to an anchor in this doc.

## How to read this page
Start with this short section. Explain how readers can trace identity to policy, route, and data scope.

## Diagrams
Use a sequence diagram. Nodes are real middleware, policies, handlers, and roles.

## Evidence
- [confirmed] with commit: Check authentication setup, policy code, endpoint attributes, and data filters.
- [unverified]: label claims without code proof.
- Use stable ids: R01 for access rules; link business rules to their owner.
- Link catalog details to `technical/catalog/`; do not copy its rows.

## Example line
`OrderController` requires the `Customer` policy.

## Checks
Run `check-docs`, `check-claims`, and `test-mermaid`.
Keep this page at or below 300 lines.
