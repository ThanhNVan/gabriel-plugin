---
name: {{name}}-execute-task
description: "Use when implementing an approved plan or requested code change for {{name}}."
---

# Execute a change

## Ground first

1. Read `{{docsHome}}/docs/README.md` first. Follow “Which door?” to the owning guides.
2. Read the relevant business rules, state machine, workflow, and technical guides. Read `{{docsHome}}/docs/technical/coding-checklist.md`.
3. Read `{{docsHome}}/graphify-out/GRAPH_REPORT.md`. Query callers and dependents for every file or symbol in scope. Never read `graph.json` whole.
4. Check the real code and closest sibling. Confirm claims with `path:line`; search for reusable code and follow its pattern.
5. Record confirmed bugs you will not fix in `{{docsHome}}/docs/technical/known-bugs.md`.

## Choose the writer

Before any code step, ask: “Who writes the code: Codex (only if the `codex` command is installed), a Claude subagent, or Claude directly?” Wait for the answer. The answer covers this run. Claude always reviews each step.

## Work and verify

1. Send one plan step at a time to the chosen writer. Include paths, sibling pattern, graph findings, checklist rules, and the check command.
2. Review status and the full diff after each step. Check scope, callers, claims, secrets, and checklist rules.
3. Run the relevant build, tests, and project checks after each step. Fix failures before continuing.
4. Recheck the full diff against the plan. Report what changed, what you fixed, and what you checked or skipped.

## Writing

Write all prose (chat, docs, plans, comments, commit and PR text) in ASD-STE100. Max 20 words a sentence in steps, 25 in descriptive text; max 6 sentences a paragraph. Steps are commands. Active voice, simple verb forms. One term for each thing. Code, paths, commands and errors stay exact.
