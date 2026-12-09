# Docs index

Find the file for what you look for. User docs are in `user/` (doc set `gabriel`). Developer docs are in `dev/` (doc set `gabriel-dev`).

Checked against commit: 3db53103000f0ede6f099fc1e0ce609163d379ac

## Which doc?

| I look for | File |
|---|---|
| How the parts fit together, in short | [user/ARCHITECTURE.md](user/ARCHITECTURE.md) |
| Step-by-step flows, with diagrams: setup, each prompt, learning, building maps, retrain, tune, other hosts, data, migration | [user/WORKFLOWS.md](user/WORKFLOWS.md) |
| Hosts (Claude Code, Codex CLI, Gemini CLI, GitHub Copilot, others): install, remove, limits | [user/HOSTS.md](user/HOSTS.md) |
| What is stored, where, and how to delete it | [user/PRIVACY.md](user/PRIVACY.md) |
| Common problems and fixes | [user/TROUBLESHOOTING.md](user/TROUBLESHOOTING.md) |
| For your AI agent: skills, rules, checks, known errors | [user/AGENT-GUIDE.md](user/AGENT-GUIDE.md) |
| How to add doc sets | [user/ADDING-DOCS.md](user/ADDING-DOCS.md) |
| How gabriel is measured and retrained | [user/EVAL.md](user/EVAL.md) |
| The optional fine-tune of the meaning model | [user/TUNING.md](user/TUNING.md) |
| Links graphify misses (handlers, events, HTTP and page routes, dialogs, background services, tables, foreign keys) and how to measure the gain | [user/GRAPH-ENHANCEMENT.md](user/GRAPH-ENHANCEMENT.md) |
| The start page of the developer docs | [dev/README.md](dev/README.md) |
| Folder layout and lean rules for the code docs that setup writes and refresh-docs keeps | [dev/DOC-LAYOUT.md](dev/DOC-LAYOUT.md) |
| The terms | [dev/business/GLOSSARY.md](dev/business/GLOSSARY.md) |
| The business rules (R01 and on) | [dev/business/02-business-rules.md](dev/business/02-business-rules.md) |
| The workflows W01 to W08 | [dev/business/workflows/](dev/business/workflows/) |
| The code parts, the data flow and the key decisions | [dev/technical/01-architecture.md](dev/technical/01-architecture.md) |
| How matching works: rules graph, map build, search, ranking, routing, learning | [dev/technical/05-matching.md](dev/technical/05-matching.md) |
| One line per module | [dev/technical/02-modules.md](dev/technical/02-modules.md) |
| Build, test and release | [dev/technical/03-dev-workflow.md](dev/technical/03-dev-workflow.md) |
| The eval results | [dev/technical/04-eval-results.md](dev/technical/04-eval-results.md) |
| Open points and known gaps | [dev/technical/findings.md](dev/technical/findings.md) |
| Which source file does what | [src/README.md](../src/README.md) |
| The code graph (graphify) | [graphify-out/GRAPH_REPORT.md](../graphify-out/GRAPH_REPORT.md) |
| The data folder and its files (`GABRIEL_DATA`) | [How matching works: Files and data](dev/technical/01-architecture.md#data-files) |

## How the docs connect

How the docs link to each other, to the code and to the graph.

```mermaid
flowchart LR
  IDX["docs/README.md"] --> USR["user/: guides for users"]
  IDX --> DEV["dev/README.md"]
  IDX --> SRCR["src/README.md"]
  IDX --> GRAPH["graphify-out/GRAPH_REPORT.md"]
  USR -->|"names skills/ SKILL.md files"| SKILLS["skills/"]
  DEV --> BIZ["dev/business/: rules, workflows"]
  DEV --> TECH["dev/technical/: architecture, matching"]
  BIZ -->|"names files and functions"| CODE["src/, eval/, skills/"]
  TECH -->|"names files and functions"| CODE
  GRAPH -->|"built from"| CODE
```
