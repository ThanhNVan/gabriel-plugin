# Guide: Documentation index

Target: `docs/README.md`

## Purpose
This page answers where readers should start and which document owns each fact.
It serves developers, product staff, testers, and support staff.

## When to make it
Always.

## Sections
- Which door?: map a reader question to the first useful document.
- Owner map: map each fact type to exactly one owning document.
- Audiences: state who each document serves and its level of detail.
- How docs connect: show links between the index, guides, code, and catalog.
- Writing rules: state that every doc uses ASD-STE100. List the limits: max 20 words a sentence in steps, 25 in descriptive text; max 6 sentences and one topic a paragraph; steps are commands; active voice, simple verb forms; one term for each thing; noun strings of max 3 words; explain a technical term once; code, paths and errors stay exact.

## Table format
Use these index tables:
| Reader question | Start page | Owner section | Audience | Confidence |
|---|---|---|---|---|
| Where is Order status set? | `business/03-state-machines.md` | States | Developers | High |

| Fact type | Owner page | Evidence location | Related pages |
|---|---|---|---|
| State transitions | `business/03-state-machines.md` | `Order.cs, line 12` | Workflow page |

## Find it in the code
- Read `docs/coverage.json` for the source list.
- List every guide and check its target path.
- Find owner links, anchors, and inbound references.
- Find code paths named by each guide's purpose.
- Find audience statements and reader entry points.
- Trace key guide links in the code and graph reports.

## Done when
- Every reader question has a valid start page and section anchor.
- Every fact type has exactly one owner page.
- Every listed guide exists and names its audience.
- The Writing rules section lists the ASD-STE100 limits, and this page follows them.
- Links connect the index, guides, code, and catalog without copied facts.
- Every coverage.json item this doc owns has its `doc` field set to an anchor in this doc.

## How to read this page
Start with this short section. Explain how readers can choose a start page and locate each fact's owner.

## Diagrams
Use a flowchart. Nodes are real document paths, code areas, and reader groups.

## Evidence
- `[confirmed]` with commit: check each listed document path and audience in the repo.
- `[unverified]`: mark a proposed page or audience that code review did not confirm.
- Use stable ids only when linking to a fact with an id in its owner document.
- Confirm every owner link and avoid restating the owned fact.

## Example line
| Where is Order status set? | `business/03-state-machines.md` |
|---|---|

## Checks
Run `check-docs`, `check-claims`, and `test-mermaid`.
Keep this page at or below 300 lines.
