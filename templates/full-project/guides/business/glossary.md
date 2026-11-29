# Guide: Business glossary

Target: `docs/business/glossary.md`

## Purpose
Define business terms used across docs and code. Developers and product staff use this page.

## When to make it
Always.

## Sections
- Terms: give each term a short meaning and code link.
- Aliases: list names only when code or users use them.
- Related terms: link to the owning rule or workflow.

## Table format
Use one row per distinct term:
| Term ID | Term | Definition | Code name (file:line) | Related term / owner page | Confidence |
|---|---|---|---|---|---|
| G-001 | Order | A record that tracks a request. | `Order` (`Order.cs, line 12`) | Customer; value stream | High |

## Find it in the code
- Read `docs/coverage.json` for the source list.
- Find domain types, enums, and public API names.
- Find comments, labels, and messages with domain terms.
- Find aliases in parsing, serialization, and mapping code.
- Find rule and workflow ids linked to each term.
- Search the graph and docs for each term's callers and owners.

## Done when
- Every repeated business term has one definition and code name.
- Every alias has source evidence and links to its main term.
- Related rules and workflows link to their owning pages.
- Unconfirmed meanings carry low confidence and a stated gap.
- Every coverage.json item this doc owns has its `doc` field set to an anchor in this doc.

## How to read this page
Start with this short section. Explain how readers can find a term, its code name, and its owner page.

## Diagrams
Use no diagram unless terms have a verified relation. Then use a flowchart with real type names.

## Evidence
- [confirmed] with commit: Check term use in code and confirmed product records.
- [unverified]: mark anything the code cannot prove.
- Use stable ids: Use existing stable ids when a term has a tracked rule or event.
- Link detailed facts to their owning document.

## Example line
Order — a record created by `CreateOrderHandler`.

## Checks
Run `check-docs`, `check-claims`, and `test-mermaid`.
Keep this page at or below 300 lines.

## For non-developers
Add a short plain-language summary of the purpose, main steps, and limits.
