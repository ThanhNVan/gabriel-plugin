# Guide: Shared documentation conventions

Target: `docs/conventions.md`

## Purpose
This guide defines shared evidence, link, diagram, and writing rules.
Claude uses it while writing and checking every project document.

## When to make it
Always.

## Sections
- Evidence labels: define confirmed and unverified claims and the commit line.
- Stable ids: assign permanent ids such as W01, R01, S01, and E01.
- Fact ownership: keep each fact in one document and link to its owner.
- Verification log: record checked paths, commit, date, and limits.
- Mermaid rules: use one-screen diagrams, about 15 nodes, quoted labels, and real code names.
- Markdown rules: use clear headings, working links, and short tables.
- Writing rules: ASD-STE100. Max 20 words a sentence in steps, 25 in descriptive text; max 6 sentences a paragraph. Steps are commands. Active voice, simple verb forms. One term for each thing; noun strings of max 3 words. Explain a technical term once.
- Code catalog links: link written docs to `technical/catalog/`; never copy catalog rows.

## Table format
Use these convention and evidence tables:
| Convention id | Area | Rule | Source | Proof / check | Confidence |
|---|---|---|---|---|---|
| C-001 | Evidence | Cite a code path and line. | Writing guide | Link resolves | High |

| Claim | Evidence path | Commit | Label | Owner page |
|---|---|---|---|---|
| Order starts Open. | `Order.cs, line 12` | `abc1234` | Confirmed | State machines |

## Find it in the code
- Read `docs/coverage.json` for the source list.
- Find markdown, Mermaid, and documentation checker rules.
- Find stable ids, evidence labels, and verification log format.
- Find catalog link patterns and coverage anchors.
- Find cross-guide references and their target headings.
- Find templates that apply shared writing rules.

## Done when
- Every convention has a source, proof, and repeatable check.
- Every evidence claim has a path, commit, label, and owner page.
- Every link and anchor resolves, and each fact has one owner.
- Diagram and writing rules match the shared checker and templates.
- Every coverage.json item this doc owns has its `doc` field set to an anchor in this doc.

## How to read this page
Start with this short section. Explain how writers can apply evidence, ownership, link, diagram, and writing rules.

## Diagrams
Use a flowchart for document ownership. Label nodes with real document paths.

## Evidence
- Mark each claim `[confirmed]` with the checked commit, or `[unverified]` with its limit.
- Confirm the current commit before writing the top line `Checked against commit: <sha>`.
- Use stable ids that match the fact type, such as W01, R01, S01, and E01.
- Confirm code names and paths in the repository; do not infer them from old docs.

## Example line
`[confirmed]` `src/Orders/Order.cs` sets a new Order to Open at commit `abc1234`.
`[unverified]` The app sends an email after approval; no sender was found.

## Checks
Run `check-docs`, `check-claims`, and `test-mermaid`.
Keep this page at or below 300 lines.
