# Architecture

How gabriel works inside, in short. Read the [README](../../README.md) first. For the step-by-step flows, with diagrams, see [WORKFLOWS.md](WORKFLOWS.md).

gabriel has two parts:

- **Rules graph.** Short rules and memory notes from your host's rules folder (`~/.claude` for Claude Code).
- **Map.** Doc sections and code names from your doc folders.

A graph is a set of nodes joined by links. gabriel calls each node a "neuron" in its code and in its map search.

## How a prompt is handled

Each time you send a prompt, Claude Code runs the `UserPromptSubmit` hook (`hooks/hooks.json`). The hook runs `src/brain.ts hook --no-map`. It adds the rules that match the prompt. The agent gets doc sections and code names through the MCP tools `gabriel_search` and `gabriel_read`. `/gabriel <question>` adds the map to the context.

Codex CLI, Gemini CLI and other tools run the same steps through their own adapter. See [HOSTS](HOSTS.md).

The hook never blocks a prompt. Any error prints nothing.

## gabriel as a RAG pipeline

gabriel does the first five steps of retrieval-augmented generation (RAG). The model does step 6. Three differences from a plain RAG pipeline:

- The index joins doc chunks and the code graph in one map.
- The question is encoded two ways: as words and as a meaning vector.
- A learn step uses the files that the model opens after a map.

```mermaid
flowchart LR
  subgraph IDX["1. Index (offline: build-mk, src/map/build.ts)"]
    G["graphify-out/graph.json"] --> CN["code neurons + synapses"]
    D["docs/*.md"] --> DC["doc chunks + links"]
    CN --> KW["kw / df keyword tables"]
    DC --> KW
    DC --> V["vec, vech, vecc (local embedder)"]
    KW --> DB[("map SQLite")]
    V --> DB
  end

  Q["2. Question: UserPromptSubmit, brain.ts hook()"] --> SK{"slash, under 4 words, or harness message?"}
  SK -- yes --> X["no map / tip only"]
  SK -- no --> E

  subgraph ENC["3. Encode (two ways)"]
    E["prompt"] --> W["words + synonyms + heading words (search.ts expand)"]
    E --> PV["prompt vector pv (embed.ts getEmbedder)"]
  end

  subgraph RET["4. Retrieve (search.ts)"]
    R0["searchAll: route to best doc set"] --> S1["seedByWords + seedByMeaning + memorySeeds"]
    S1 --> GT{"gate: strong enough?"}
    GT -- no --> NM["no map"]
    GT -- yes --> SP["spread: activation over code graph"]
    SP --> RK["pickResults, rankDocRows"]
    RK --> RR["rerankMap (optional model)"]
  end

  W --> R0
  PV --> R0
  DB --> R0

  subgraph AUG["5. Augment"]
    F["format: map block, 2200 chars"] --> M["capText + dedupe, + rules (6 max) + history (2 max)"]
    M --> O["writeOutput: additionalContext"]
  end
  RR --> F

  O --> GEN["6. Generate: the model answers (not gabriel)"]
  GEN -. "items read or files edited" .-> L["Learn: gabriel_read, or Gemini AfterTool touchedHook"]
  L -. "memory seeds" .-> S1
```

## Where the detail is

- [How matching works](../dev/technical/05-matching.md): the rules graph, the map build, the search, ranking, routing, learning, dedupe, the hint line, and the files in the data folder.
- [Architecture for developers](../dev/technical/01-architecture.md): the code parts, the data flow and the key decisions.

## Related

- [PRIVACY](PRIVACY.md): what is stored and what is sent.
- [TROUBLESHOOTING](TROUBLESHOOTING.md): common problems.
