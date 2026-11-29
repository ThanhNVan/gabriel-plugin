# Guide: Audit trails

Target: `docs/business/06-audit-trails.md`

## Purpose
Explain which actions create audit records and what those records retain. Developers, support staff, and auditors use this page.

## When to make it
When the code has this feature.

## Sections
- Audit model: describe stored audit types.
- Action map: map actions to audit records and fields.
- Retention and access: document behavior confirmed in code.
- Gaps: list unknown retention or access rules.

## Table format
Use one row per audited action and record type:
| ID | Action | Writer (file:line) | Audit record and fields | Reader (file:line) | Retention / access | Confidence |
|---|---|---|---|---|---|---|
| A-001 | Approve an Order. | `OrderHandler` (`Order.cs, line 12`) | `OrderAudit`: Order id, actor | `AuditQuery` (`Audit.cs, line 20`) | 90 days; admins | High |

## Find it in the code
- Read `docs/coverage.json` for the source list.
- Find audit entities, records, and database tables.
- Find write calls near commands and state changes.
- Find audit queries, exports, and access policies.
- Find retention settings, cleanup jobs, and migrations.
- Trace writers and readers in the code graph.

## Done when
- Every audited action names its writer, stored fields, and reader.
- Every retention or access claim cites code or has low confidence.
- Every audit record type has a producer and known consumers.
- Gaps identify unlocated writers, readers, or policies.
- Every coverage.json item this doc owns has its `doc` field set to an anchor in this doc.

## How to read this page
Start with this short section. Explain how readers can trace an action into stored audit data and its readers.

## Diagrams
Use a sequence diagram. Nodes are real commands, audit classes, and storage methods.

## Evidence
- [confirmed] with commit: Check write paths, fields, readers, and retention code.
- [unverified]: mark anything the code cannot prove.
- Use stable ids: R01 for audit rules and E01 for events.
- Link detailed facts to their owning document.

## Example line
`OrderHandler.cs` writes `OrderAudit` after approval at commit `abc1234`.

## Checks
Run `check-docs`, `check-claims`, and `test-mermaid`.
Keep this page at or below 300 lines.

## For non-developers
Add a short plain-language summary of the purpose, main steps, and limits.
