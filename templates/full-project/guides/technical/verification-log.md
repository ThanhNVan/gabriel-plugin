# Guide: Verification log

Target: `docs/technical/verification-log.md`

## Purpose
Record what each document check covered and when. Developers and reviewers use this page.

## When to make it
Always.

## Sections
- Entries: record date, commit, docs checked, and source paths.
- Limits: state checks not run and evidence gaps.
- History: retain earlier entries without changing their claims.

## Table format
Use one row per verification run and check:
| Date | Commit | Docs checked | Sources checked | Commands / checks | Result | Limits / confidence |
|---|---|---|---|---|---|---|
| 2026-11-29 | `abc1234` | Order guide | `Order.cs, line 12` | `node test.js` | Pass | No runtime check |

## Find it in the code
- Read `docs/coverage.json` for the source list.
- Find check scripts, test commands, and checker configuration.
- Find document paths and code sources named by each log entry.
- Find commit ids in repository history and change records.
- Find skipped checks and limits in command output.
- Compare logged sources with paths linked in the code graph.

## Done when
- Every run records its date, commit, documents, sources, checks, and result.
- Every source path and commit can be verified.
- Unrun checks and evidence limits appear in each entry.
- Older entries remain intact when new runs are added.
- Every coverage.json item this doc owns has its `doc` field set to an anchor in this doc.

## How to read this page
Start with this short section. Explain how readers can assess a check's scope, result, and limits.

## Diagrams
Use no diagram.

## Evidence
- [confirmed] with commit: Confirm each commit and checked path from repository history or current source.
- [unverified]: label claims without code proof.
- Use stable ids: Use stable ids from the checked owner docs.
- Link catalog details to `technical/catalog/`; do not copy its rows.

## Example line
Checked `OrderHandler.cs` at commit `abc1234`; no runtime test ran.

## Checks
Run `check-docs`, `check-claims`, and `test-mermaid`.
Keep this page at or below 300 lines.
