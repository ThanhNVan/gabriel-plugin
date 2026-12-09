# Architecture

How gabriel works, in short. Read the [README](../../README.md) first. The step-by-step flows are in [WORKFLOWS](WORKFLOWS.md).

Key ideas:
- Gabriel has two parts: a rules graph and a map.
- Each prompt runs a hook, which adds the matching rules.
- The agent gets doc sections and code names through two MCP tools.
- Gabriel does the retrieval steps of RAG. The model writes the answer.
- The hook never blocks a prompt. Errors print nothing.
- Other hosts reach gabriel through their own adapter.

## The two parts

- **Rules graph.** Short rules and memory notes from your host's rules folder. For Claude Code, that is `~/.claude`.
- **Map.** Doc sections and code names from your doc folders, linked to each other.

A graph is a set of nodes joined by links. Gabriel calls each node a "neuron".

## How a prompt is handled

Each time you send a prompt, Claude Code runs the `UserPromptSubmit` hook from `hooks/hooks.json`. The hook adds the rules that match the prompt. It does not add the map. For Claude Code, the hook does not add the map. The agent asks for doc sections and code names through the MCP tools `gabriel_search` and `gabriel_read`. Type `/gabriel <question>` to show the map in the chat.

Prompts with fewer than 4 words, and prompts that start with `/`, skip the search.

Codex CLI, Gemini CLI and other tools run the same steps through their own adapter. See [HOSTS](HOSTS.md).

The hook never blocks a prompt. If an error happens, it prints nothing.

## Gabriel as a RAG pipeline

Retrieval-augmented generation (RAG) has six steps. Gabriel does the first five. The model does step 6. Three things differ from a plain RAG pipeline:

- The index joins doc chunks and the code graph in one map.
- Each question is encoded two ways: as words and as a meaning vector.
- A learning step uses the files that the model opens after a map.

The steps are:

1. Index. Doc chunks, code names and links go into a local database, with word tables and meaning vectors.
2. Question. The prompt is encoded as words, synonyms and a meaning vector.
3. Retrieve. Gabriel finds the best doc set, scores the matches, and checks a gate. Below the gate, no map is shown.
4. Spread. Matches spread activation over the code graph, to find related code names.
5. Augment. Gabriel formats the map, removes duplicates, and adds rules. It sends the text to the host.
6. Generate. The model answers. Gabriel does not write the answer.

Learning runs after step 6. When the model opens a file that a map showed, gabriel links the prompt's seeds to that file's main types.

## Where the detail is

- [How matching works](../dev/technical/05-matching.md): the rules graph, the map build, the search, ranking, routing and learning.
- [Architecture for developers](../dev/technical/01-architecture.md): the code parts and key decisions.

## Related

- [PRIVACY](PRIVACY.md): what is stored and what is sent.
- [TROUBLESHOOTING](TROUBLESHOOTING.md): common problems.
