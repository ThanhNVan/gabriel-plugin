---
name: {{name}}-create-plan
description: "Use when planning a change for {{name}} that needs a reviewed, code-grounded implementation plan."
---

# Plan a change

## Ground the plan

1. Read `{{docsHome}}/docs/README.md` first. Use its “Which door?” section to find the owner docs.
2. Read the relevant business rules, state machine, workflow, and technical guides. Read `{{docsHome}}/docs/technical/coding-checklist.md` for code work.
3. Read `{{docsHome}}/graphify-out/GRAPH_REPORT.md`. Query graph context and impact for each likely touched symbol. Never read `graph.json` whole.
4. Read the real code and the closest sibling. Confirm every claim with `path:line`. Search for reusable code before proposing new code.
5. Separate current behavior from planned changes. Mark assumptions and unknowns.

## Write the plan

- Save to `{{docsHome}}/plans/<date>-<slug>.md`.
- Keep the plan under 150 lines.
- Include goal, scope, a progress table, numbered tasks, checks, and acceptance tests.
- Add Mermaid diagrams for relevant workflows and code or data flow. Tie nodes to task numbers.
- For each touched file, query graph callers and dependents. Include affected callers or explain why each does not need a change.
- Record any confirmed bug you will not fix in `{{docsHome}}/docs/technical/known-bugs.md` with code proof.
- Critique the draft for missing callers, unsupported claims, pattern drift, and unchecked steps before saving.

## If you offer to run the plan

Ask first: “Who writes the code: Codex (only if the `codex` command is installed), a Claude subagent, or Claude directly?” Wait for the answer. Claude always reviews each step.

## Writing

Write all prose (chat, docs, plans, comments, commit and PR text) in ASD-STE100. Max 20 words a sentence in steps, 25 in descriptive text; max 6 sentences a paragraph. Steps are commands. Active voice, simple verb forms. One term for each thing. Code, paths, commands and errors stay exact.
