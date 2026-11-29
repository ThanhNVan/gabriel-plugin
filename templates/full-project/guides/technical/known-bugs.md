# Guide: Known bugs

Target: `docs/technical/known-bugs.md`

## Purpose
Track confirmed defects and code-to-document gaps. Developers and maintainers use this page.

## When to make it
Always.

## Sections
- Bug list: record id, symptom, impact, and evidence.
- Reproduction: give verified steps when safe.
- Status: state open, fixed, or needs review.
- Related facts: link to owners and changes.

## Table format
Use one row per confirmed defect:
| B-NNN | Symptom | Impact | Evidence (file:line) | Reproduction | Status | Confidence |
|---|---|---|---|---|---|---|
| B-001 | Order accepts a blank key. | Save fails later. | `Order.cs, line 12` | Submit a blank key. | Open | High |

## Find it in the code
- Read `docs/coverage.json` for the source list.
- Find error paths, guards, and incomplete validation.
- Find regression tests, skipped tests, and reported failures.
- Find marked follow-up notes with a reproducible symptom.
- Find recent changes that may have fixed a listed issue.
- Trace affected methods and callers in the code graph.

## Done when
- Every bug has evidence, impact, reproduction, status, and confidence.
- Every fixed item links to the change and current behavior.
- Every open item names a code owner and affected workflow.
- Unverified claims remain labeled and list evidence checked.
- Every coverage.json item this doc owns has its `doc` field set to an anchor in this doc.

## How to read this page
Start with this short section. Explain how readers can check a defect's evidence, impact, and current status.

## Diagrams
Use a flowchart only when a bug has a verified branching path. Nodes are real code names.

## Evidence
- [confirmed] with commit: Reproduce or inspect each claim and cite the checked commit.
- [unverified]: label claims without code proof.
- Use stable ids: Use B01 for bugs and F01 for findings.
- Link catalog details to `technical/catalog/`; do not copy its rows.

## Example line
B01: `OrderHandler` accepts an empty key at commit `abc1234`.

## Checks
Run `check-docs`, `check-claims`, and `test-mermaid`.
Keep this page at or below 300 lines.
