---
name: {{name}}-coding-checklist
description: "Use when checking a {{name}} code diff against its project coding rules."
---

# Check the coding rules

1. Read `{{docsHome}}/docs/README.md` first. Use “Which door?” to find relevant guides.
2. Read every rule in `{{docsHome}}/docs/technical/coding-checklist.md`, including its C01 rows.
3. Read repository status and the full diff. Read each changed file and its closest sibling.
4. Read `{{docsHome}}/graphify-out/GRAPH_REPORT.md`. Query callers and dependents for every changed file. Never read `graph.json` whole.
5. Check every checklist row against the diff. Cite `path:line` proof for each result.
6. Print `PASS`, `FAIL`, or `N/A` for each row. Use `N/A` only when the row does not apply, and explain why.
7. Give one verdict: `PASS` if all applicable rows pass; otherwise `FAIL`. Report rows you could not check.

## Writing

Write all prose (chat, docs, plans, comments, commit and PR text) in ASD-STE100. Max 20 words a sentence in steps, 25 in descriptive text; max 6 sentences a paragraph. Steps are commands. Active voice, simple verb forms. One term for each thing. Code, paths, commands and errors stay exact.
