# Architecture

How gabriel works inside, in short. Read the [README](../../README.md) first. For the step-by-step flows, with diagrams, see [WORKFLOWS.md](WORKFLOWS.md).

gabriel has two parts:

- **Rules graph.** Short rules and memory notes from your host's rules folder (`~/.claude` for Claude Code).
- **Map.** Doc sections and code names from your doc folders.

A graph is a set of nodes joined by links. gabriel calls each node a "neuron" in its code and in its map search.

## How a prompt is handled

Each time you send a prompt, Claude Code runs the `UserPromptSubmit` hook (`hooks/hooks.json`). The hook runs `src/brain.js hook`. It finds the rules, doc sections and code names that match the prompt, and adds them to the context. Codex CLI, Gemini CLI and other tools run the same steps through their own adapter. See [HOSTS](HOSTS.md).

The hook never blocks a prompt. Any error prints nothing.

## Where the detail is

- [How matching works](../dev/technical/05-matching.md): the rules graph, the map build, the search, ranking, routing, learning, dedupe, the hint line, and the files in the data folder.
- [Architecture for developers](../dev/technical/01-architecture.md): the code parts, the data flow and the key decisions.

## Related

- [PRIVACY](PRIVACY.md): what is stored and what is sent.
- [TROUBLESHOOTING](TROUBLESHOOTING.md): common problems.
