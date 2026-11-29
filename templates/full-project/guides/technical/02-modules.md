# Guide: Modules

Target: `docs/technical/02-modules.md`

## Purpose
Explain module boundaries, responsibilities, and dependencies. Developers use this page.

## When to make it
Always.

## Sections
- Module list: name each module and its code path.
- Responsibilities: describe behavior shown by code.
- Dependencies: list confirmed calls and shared types.
- Boundaries: state ownership and data limits.

## Table format
Use a complete module and dependency table:
| ID | Module | Code path | Responsibility | Owns | Depends on | Confidence |
|---|---|---|---|---|---|---|
| M-001 | Order | `src/Order/` | Approves Orders | Order | Customer | High |

| From module | To module | Call or shared type | Source (file:line) | Boundary rule | Confidence |
|---|---|---|---|---|---|
| Order | Customer | `CustomerId` | `Order.cs, line 12` | Read-only lookup | High |

## Find it in the code
- Read `docs/coverage.json` for the source list.
- Find project files, namespaces, and module manifests.
- Find project references and package dependencies.
- Find cross-module calls and shared types.
- Find repositories, tables, and ownership boundaries.
- Trace module callers and dependencies in the code graph.

## Done when
- Every module has a path, responsibility, owned data, and dependencies.
- Every cross-module call and shared type has a source row.
- Every boundary states the data or call limit enforced there.
- Each module link points to its catalog and owner page sections.
- Every coverage.json item this doc owns has its `doc` field set to an anchor in this doc.

## How to read this page
Start with this short section. Explain how readers can find a module's code, ownership, and dependencies.

## Diagrams
Use a flowchart. Nodes are real project, namespace, and module names.

## Evidence
- [confirmed] with commit: Check project references, graph links, and module entry points.
- [unverified]: label claims without code proof.
- Use stable ids: M01, M02, and so on.
- Link catalog details to `technical/catalog/`; do not copy its rows.

## Example line
`Orders` owns `Order`; `Billing` calls it through `OrderApproved`.

## Checks
Run `check-docs`, `check-claims`, and `test-mermaid`.
Keep this page at or below 300 lines.
