# Guide: Open questions

Target: `docs/business/open-questions.md`

## Purpose
Track findings and questions that code cannot settle. Developers and product staff use this page.

## When to make it
Always.

## Sections
- Findings: record verified gaps with evidence and impact.
- Questions: state the unknown, owner, and next check.
- Resolved items: link to the new owner doc and retain ids if needed.

## Table format
Use separate findings and question tables:
| F-NNN | Finding | Evidence (file:line) | Impact | Owner page | Confidence |
|---|---|---|---|---|---|
| F-001 | Order retry behavior is unclear. | `Order.cs, line 12` | A failed save may need review. | Workflow page | Medium |

| Q-NNN | Question | Evidence checked | Owner | Next check | Status |
|---|---|---|---|---|---|
| Q-001 | Does Order save retry after a timeout? | `Order.cs, line 12` | Order team | Inspect retry policy. | Open |

## Find it in the code
- Read `docs/coverage.json` for the source list.
- Find marked follow-up notes and explicit unsupported behavior.
- Find catch blocks that omit or replace errors.
- Find incomplete handlers, fallback paths, and disabled features.
- Find tests that describe missing or expected behavior.
- Trace the affected path and callers in the code graph.

## Done when
- Every finding has evidence, impact, confidence, and an owner page.
- Every question names evidence checked, an owner, and a next check.
- Resolved rows link to the new owner page and retain needed ids.
- Every open item states what evidence could resolve it.
- Every coverage.json item this doc owns has its `doc` field set to an anchor in this doc.

## How to read this page
Start with this short section. Explain how readers can separate verified findings from unanswered questions.

## Diagrams
Use no diagram unless a question concerns a verified flow. Then use a flowchart with real code names.

## Evidence
- [confirmed] with commit: Verify each finding against code and graph.
- [unverified]: mark anything the code cannot prove.
- Use stable ids: Use F01 for findings and Q01 for questions.
- Link detailed facts to their owning document.

## Example line
Q01: Does `OrderHandler` retry after a network error? The code path is unclear.

## Checks
Run `check-docs`, `check-claims`, and `test-mermaid`.
Keep this page at or below 300 lines.

## For non-developers
Add a short plain-language summary of the purpose, main steps, and limits.
