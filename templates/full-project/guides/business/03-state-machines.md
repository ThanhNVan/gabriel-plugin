# Guide: State machines

Target: `docs/business/03-state-machines.md`

## Purpose
Answer which states each record can enter and how it moves. Developers and testers use this page.

## When to make it
Always.

## Sections
- Model types: explain state classes, enums, and value objects.
- State catalog: list each state and its code name.
- Transitions: show source, action, target, caller, and event.
- Invalid moves: record rejected transitions and code behavior.

## Table format
Use a state table and a complete transition table:
| State | Code name | Meaning | Entry condition | Confidence |
|---|---|---|---|---|
| Open | `OrderStatus.Open` | Order awaits review. | Order is created. | High |

| From | Verb (method) | To | Called by | Event raised | Source | Confidence |
|---|---|---|---|---|---|---|
| Open | Approve (`ApproveOrder`) | Approved | `OrderHandler` | `OrderApproved` | `Order.cs, line 12` | High |

## Find it in the code
- Read `docs/coverage.json` for the source list.
- Find enum, status, state, and lifecycle types.
- Find methods that assign state values or call transition methods.
- Find transition guards and domain errors for invalid moves.
- Find event classes raised during transitions and their handlers.
- Trace callers and dependents in the code graph.

## Done when
- Every status enum and state class has a state table and a complete transition table.
- Each transition names its method, caller, event, source location, and confidence.
- Every invalid move lists its guard and resulting error.
- Every event link names its owning event page and section.
- Every coverage.json item this doc owns has its `doc` field set to an anchor in this doc.

## How to read this page
Start with this short section. Explain how readers can find state definitions, transitions, and rejected moves.

## Diagrams
Use stateDiagram-v2. Nodes are real state names, aggregate methods, and event names.

## Evidence
- [confirmed] with commit: Check definitions, callers, and transition guards.
- [unverified]: mark anything the code cannot prove.
- Use stable ids: S01, S02, and so on.
- Link detailed facts to their owning document.

## Example line
S01: Open → Approved when `ApproveOrder` succeeds.

## Checks
Run `check-docs`, `check-claims`, and `test-mermaid`.
Keep this page at or below 300 lines.

## For non-developers
Add a short plain-language summary of the purpose, main steps, and limits.
