# Guide: Business rules

Target: `docs/business/05-business-rules.md`

## Purpose
Answer which constraints govern behavior and where code enforces them. Developers and product staff use this page.

## When to make it
Always.

## Sections
- Rule catalog: give each rule an id, statement, evidence, and owner.
- Enforcement: name the real validator, method, or policy.
- Exceptions: record limits or permitted cases.
- Links: point to workflows and states that use each rule.

## Table format
Use this complete rule table:
| R-NNN | Rule | Workflow(s) | Enforced at (file:line) | Guard / validator | Error text | Confidence |
|---|---|---|---|---|---|---|
| R-001 | An Order needs a Customer before approval. | Order review | `Order.cs, line 12` | `OrderValidator` | Customer is required. | High |

## Find it in the code
- Read `docs/coverage.json` for the source list.
- Search rule ids, business terms, and validation messages.
- Find classes ending in `Validator`, `Policy`, or `Guard`.
- Find methods that reject input or throw domain errors.
- Find workflow handlers and their callers in the graph.
- Find state enums and transition methods linked to each rule.

## Done when
- Every rule has an id, workflow link, enforcement location, guard, error, and confidence.
- Every validator, policy, and guard has at least one rule row or a stated reason.
- Every exception links to the rule and code that permits it.
- Every workflow link points to its owning page and section.
- Every coverage.json item this doc owns has its `doc` field set to an anchor in this doc.

## How to read this page
Start with this short section. Explain how readers can find rules, enforcement evidence, and linked workflows.

## Diagrams
Use a flowchart when a rule has branching outcomes. Nodes are real methods and states.

## Evidence
- [confirmed] with commit: Trace each rule to its enforcement code.
- [unverified]: mark anything the code cannot prove.
- Use stable ids: R01, R02, and so on.
- Link detailed facts to their owning document.

## Example line
R01: An Order needs a Customer before approval. Enforced at `Order.Approve`.

## Checks
Run `check-docs`, `check-claims`, and `test-mermaid`.
Keep this page at or below 300 lines.

## For non-developers
Add a short plain-language summary of the purpose, main steps, and limits.
