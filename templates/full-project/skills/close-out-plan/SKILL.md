---
name: {{name}}-close-out-plan
description: "Use when auditing a completed or active plan against the code in {{name}}."
---

# Close out a plan

## Ground the audit

1. Read `{{docsHome}}/docs/README.md` first. Follow “Which door?” to relevant docs.
2. Read the plan, repository status, and full diff. Trust current code over plan checkboxes.
3. Read relevant business rules, state machines, workflows, known bugs, and technical guides.
4. Read `{{docsHome}}/graphify-out/GRAPH_REPORT.md`. Query callers and dependents for changed files. Never read `graph.json` whole.

## Check each step

- For every checked step, confirm the matching change exists and works as stated.
- For every unchecked step, confirm whether the code completes it. Update the plan only with code proof.
- Rerun build and test steps. Treat manual checks as needing a person.
- Flag files outside the plan scope. Do not silently fold scope drift into the plan.
- Record confirmed bugs left unfixed in `{{docsHome}}/docs/technical/known-bugs.md`.

Report verified work, false checkboxes, unchecked completed work, human checks, and scope drift. Include `path:line` evidence and state what you did not check.

## Writing

Write all prose (chat, docs, plans, comments, commit and PR text) in ASD-STE100. Max 20 words a sentence in steps, 25 in descriptive text; max 6 sentences a paragraph. Steps are commands. Active voice, simple verb forms. One term for each thing. Code, paths, commands and errors stay exact.
