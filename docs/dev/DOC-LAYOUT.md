# Doc layout for a code base

The layout `/gabriel:setup` writes and `/gabriel:refresh-docs` keeps. It is for developers. Docs are a lead: the code is the proof.

## Folders

The docs folder is not in the code repo. Setup asks for `<home>`: `<data>/this-machine-repo-docs/<name>/` by default (`<data>` is gabriel's data folder, normally `~/.gabriel`), `<name>-code-docs/` next to the code, or a folder you pick.

It holds `docs/` (this layout) and `graphify-out/`. The code repo stays clean, and a plugin update never touches it. add-docs refuses a folder inside the plugin cache (`.claude/plugins/cache`). In the gabriel repo this set sits in `docs/dev/`, beside `docs/user/`.

```text
<repo>/docs/
├─ README.md               the index: "Which doc?" table, how the docs connect, commit checked
├─ business/
│  ├─ README.md            what the product is for, list of docs and workflows
│  ├─ 01-domain-map.md     the main parts of the business and who owns what
│  ├─ 02-business-rules.md the rules, each with the file that enforces it
│  ├─ 03-state-machines.md each entity with states: the states and what moves it
│  ├─ GLOSSARY.md          terms, one line each
│  └─ workflows/
│     └─ W01-<name>.md     one main flow, from trigger to result
└─ technical/
   ├─ README.md            list of docs, where to start
   ├─ 01-architecture.md   the parts, how they talk, key decisions
   ├─ 02-modules.md        each module: its job, its owner, its main types
   ├─ 03-dev-workflow.md   build, test, run, and how to add a feature
   └─ findings.md          known bugs and places where docs and code disagree
```

Make a file only with real content. A small repo may need only `README.md`, `technical/01-architecture.md` and two workflows. Never leave an empty file or a "TBD" section. A costly-to-reverse choice gets `technical/decisions/ADR-NNN-<name>.md` (status, context, decision, consequences); this repo has none yet. Number files in reading order and keep the numbers when a file is removed.

## Workflow page

Each `workflows/W<nn>-<name>.md` has these parts, in this order:

1. **Trigger:** what starts it.
2. **Steps:** a numbered list; each step names the file or class that does it.
3. **Diagram:** one Mermaid `sequenceDiagram` or `flowchart`.
4. **Rules and states:** links to them; do not copy them.
5. **Result:** what changed and where to check it.

## Keep it lean

Over-detailed docs go stale fast. Every line must help a reader do a task or understand a decision.

- **One fact, one place.** Write it once and link to it. Before you replace a repeat with a link, check the owner has the whole fact.
- **Name the code, do not copy it.** Give the path and the class or function name. No code block over 5 lines. No line numbers.
- **No per-method or per-field docs.** The code and its types say that. Document the job, the flow and the why.
- **No guesses.** Write only what you checked in the code. Put open points in `findings.md`.
- **No future sections.** No "planned", "maybe later" or empty headings.
- **Size limits.** A doc over 300 lines, or a workflow page over 120, is too long: split or cut it.
- **Diagrams.** One screen (about 15 nodes), a one-line caption above, real file or class names, labels in double quotes.

## Check

Run `node tools/check-docs.ts <docs folder> [--code <repo>] [--no-size] [--no-warn]`. Hits fail the run: size, long code blocks, line numbers, placeholders, broken links and anchors, and missing code paths (with `--code`). Warnings do not: sentences over 25 words, paragraphs over 6 sentences, near-repeated paragraphs. `--no-warn` hides them. The last line is `check-docs: <n> hits, <m> warnings`.

## Index (`docs/README.md`)

- A "Which doc?" table: a reader's question, then the doc to open first.
- One Mermaid diagram of how the docs link to each other and to the code.
- `Checked against commit: <sha>`. `/gabriel:refresh-docs` updates it.
