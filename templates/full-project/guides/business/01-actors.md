# Guide: Actors and audiences

Target: `docs/business/01-actors.md`

## Purpose
Explain who uses the app and what each role needs.
Developers and product staff use this page.

## When to make it
Always.

## Sections
- Actors: list roles found in code or confirmed records.
- Goals: state each role's supported goal.
- Access: link to the authorization owner document.
- Audience needs: note information needs without guessing.

## Table format
Use an actor and access table:
| ID | Actor | Goal | Entry point | Access evidence (file:line) | Confidence |
|---|---|---|---|---|---|
| A-001 | Customer | Submit an Order. | Order form | `OrderPolicy.cs, line 12` | High |

## Find it in the code
- Read `docs/coverage.json` for the source list.
- Find role, claim, and permission definitions.
- Find authentication and authorization policies.
- Find route or command access attributes and checks.
- Find UI labels and API contracts that name user roles.
- Trace policy use and protected handlers in the code graph.

## Done when
- Every confirmed actor has a goal and code-backed entry point.
- Every access claim links to a policy or check with file and line evidence.
- Inferred roles carry low confidence and a clear evidence gap.
- Access details link to their owning technical page and section.
- Every coverage.json item this doc owns has its `doc` field set to an anchor in this doc.

## How to read this page
Start with this short section. Explain how readers can find an actor's goal, entry point, and access rules.

## Diagrams
Use a flowchart. Nodes are real roles, app modules, and external systems.

## Evidence
- `[confirmed]` with commit: check role names, claims, and access code.
- `[unverified]`: mark roles inferred from names only.
- Use stable ids such as A01 for actors.
- Link access details to the owning technical document.

## Example line
`[confirmed]` `src/Auth/CustomerRole.cs` defines the Customer role at commit `abc1234`.

## Checks
Run `check-docs`, `check-claims`, and `test-mermaid`.
Keep this page at or below 300 lines.

## For non-developers
Add a short plain-language summary of the roles and their goals.
