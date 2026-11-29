---
name: {{name}}-debug-bug
description: "Use when tracing and fixing a reported bug in {{name}}."
---

# Debug a bug

## Trace the behavior

1. Read `{{docsHome}}/docs/README.md` first. Use “Which door?” to locate the owning docs.
2. Read relevant business rules, state machines, workflow guides, known bugs, and technical guides.
3. Read `{{docsHome}}/graphify-out/GRAPH_REPORT.md`. Query context and impact from the symptom to find callers and dependents. Never read `graph.json` whole.
4. Confirm each graph hop in the real code. Cite `path:line` for behavior and the root cause. Read the closest sibling and reuse its pattern.
5. Keep hypotheses separate from confirmed facts. Record bugs found but not fixed in `{{docsHome}}/docs/technical/known-bugs.md`.

## Fix and check

Before code work, ask: “Who writes the code: Codex (only if the `codex` command is installed), a Claude subagent, or Claude directly?” Wait for the answer. Claude always reviews.

1. Give the writer the root cause, exact paths, graph callers, sibling pattern, and relevant checks.
2. Review the full diff. Confirm the fix covers the reported path and affected callers.
3. Run focused checks, then the relevant build and tests. Report checks that you could not run.
4. State what changed, the code evidence, and what was or was not verified.

## Writing

Write all prose (chat, docs, plans, comments, commit and PR text) in ASD-STE100. Max 20 words a sentence in steps, 25 in descriptive text; max 6 sentences a paragraph. Steps are commands. Active voice, simple verb forms. One term for each thing. Code, paths, commands and errors stay exact.
