---
name: {{name}}-update-docs
description: "Use after a code change to update the graph and affected docs for {{name}}."
---

# Update project docs

## Ground the change

1. Read `{{docsHome}}/docs/README.md` first. Use “Which door?” to choose owners for changed facts.
2. Read the relevant business rules, state machines, workflows, known bugs, and technical guides.
3. Read `{{docsHome}}/graphify-out/GRAPH_REPORT.md`. Query changed files, callers, and dependents. Never read `graph.json` whole.
4. Read changed code and each affected doc in full. Confirm every claim and `path:line` in the code.

## Refresh and check

1. Run `graphify update` from `{{docsHome}}`. Use the setup guide's copy route for graph output. Never copy graph output into `{{repo}}`. When `{{docsHome}}/tools/graph-passes/update` exists, run it instead: it runs `graphify update` and then each graph pass. Check that each pass still adds its links (`{{docsHome}}/docs/technical/graph-passes.md`).
2. Rebuild the catalog with `node "${CLAUDE_PLUGIN_ROOT}/tools/project-coverage.js" build "{{docsHome}}/graphify-out/graph.json" --repo "{{repo}}" --home "{{docsHome}}"`. Then run `node "${CLAUDE_PLUGIN_ROOT}/tools/project-coverage.js" check --repo "{{repo}}" --home "{{docsHome}}"`. It must print `coverage-check: 0 hits`.
3. Update only the docs that own changed facts. Add confirmed unfixed bugs to `{{docsHome}}/docs/technical/known-bugs.md`.
4. Run `check-docs` and `check-claims`. Fix each failure and verify every cited path and line.
5. Run `node "${CLAUDE_PLUGIN_ROOT}/src/brain.js" docs-checked {{name}}`.
6. Review status and the full diff. Report graph, catalog, doc checks, and any check you could not run.

## Writing

Write all prose (chat, docs, plans, comments, commit and PR text) in ASD-STE100. Max 20 words a sentence in steps, 25 in descriptive text; max 6 sentences a paragraph. Steps are commands. Active voice, simple verb forms. One term for each thing. Code, paths, commands and errors stay exact.
