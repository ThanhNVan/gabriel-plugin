---
name: {{name}}-review-pr
description: "Use when reviewing a pull request or code diff for {{name}}."
---

# Review a change

## Ground the review

1. Read `{{docsHome}}/docs/README.md` first. Use “Which door?” to find the owning docs.
2. Read relevant business rules, state machines, workflows, known bugs, and technical guides.
3. Read `{{docsHome}}/graphify-out/GRAPH_REPORT.md`. Query callers and dependents for each changed file and symbol. Never read `graph.json` whole.
4. Read the diff and changed code. Confirm each finding with `path:line` and compare the implementation with its closest sibling.
5. Read `{{docsHome}}/docs/technical/coding-checklist.md`. Check each applicable row against the diff.

## Report

- List only findings that code supports. State impact and evidence for each finding.
- Record real bugs outside the change in `{{docsHome}}/docs/technical/known-bugs.md`.
- Report checks run, checks skipped, and any gaps in graph coverage.
- Do not change code during review. State a clear verdict after listing findings.

## Writing

Write all prose (chat, docs, plans, comments, commit and PR text) in ASD-STE100. Max 20 words a sentence in steps, 25 in descriptive text; max 6 sentences a paragraph. Steps are commands. Active voice, simple verb forms. One term for each thing. Code, paths, commands and errors stay exact.
