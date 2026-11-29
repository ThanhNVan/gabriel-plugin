# Guide: Architecture

Target: `docs/technical/01-architecture.md`

## Purpose
Explain the system shape, runtime boundaries, and key design choices. Developers use this page.

## When to make it
Always.

## Sections
- System shape: name deployable parts and their real paths.
- Runtime flow: explain request and data paths.
- Design choices: cite recorded decisions and code evidence.
- Limits: state verified constraints and unknowns.

## Table format
Use a component and runtime table:
| ID | Component | Role | Entry point (file:line) | Dependencies | Runtime / store | Confidence |
|---|---|---|---|---|---|---|
| C-001 | Order service | Approves Orders | `Order.cs, line 12` | Customer API | Database | High |

## Find it in the code
- Read `docs/coverage.json` for the source list.
- Find project files, application entry points, and host setup.
- Find service registrations, stores, and external clients.
- Find request routes and calls between deployable parts.
- Find decision records and configuration that set runtime behavior.
- Trace dependencies in the code graph and confirm their source.

## Done when
- Every deployable component has its role, entry point, and dependencies.
- Runtime and data paths identify each component and handoff.
- Every design choice links to a decision record or code evidence.
- Constraints and unknowns have confidence labels and evidence.
- Every coverage.json item this doc owns has its `doc` field set to an anchor in this doc.

## How to read this page
Start with this short section. Explain how readers can follow system parts, runtime paths, and design evidence.

## Diagrams
Use a flowchart. Nodes are real projects, services, stores, and external systems.

## Evidence
- [confirmed] with commit: Check project files, entry points, dependencies, and decision records.
- [unverified]: label claims without code proof.
- Use stable ids: A01 for architecture decisions; link other ids to owner docs.
- Link catalog details to `technical/catalog/`; do not copy its rows.

## Example line
The app routes `CreateOrder` to `OrderHandler`.

## Checks
Run `check-docs`, `check-claims`, and `test-mermaid`.
Keep this page at or below 300 lines.
