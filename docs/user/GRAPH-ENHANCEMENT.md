# Enhance your code graph

Graphify builds the code graph from the syntax tree (AST) of each file. That is fast, but it misses most links that cross a framework boundary. Gabriel can only follow the links that the graph holds.

This page shows how to add missing links with your own passes. The map can then answer questions such as "what handles this", "who calls this API" and "which table does this touch". Copy the ideas, not any code. Your frameworks decide which passes you need.

Key ideas:
- The AST graph misses links that depend on types, strings or run-time matches.
- A pass is a script that adds those links to `graph.json`.
- Run the passes in order, after the AST step.
- Every pass must be safe to run again.
- Measure each pass before you trust it.
- Tell gabriel the weight of each new relation.
- Rebuild the map after each graph change.

## 1. What the AST graph misses

| Link you want | Why the AST cannot see it | Kind of pass |
|---|---|---|
| Message sender to its handler (for example a mediator `Send`) | The handler is found at run time from the message type. | Compiler pass |
| Event publisher to its subscriber | The link is a topic name in a string or an attribute. | Event pass |
| Interface method to its implementation | The AST sees only the call to the interface. | Compiler pass |
| Repository to its entity | The entity is a generic type argument. | Compiler pass |
| Entity to its database table | The table name is in configuration calls. | Compiler pass |
| Startup to a background service | The type is named in a registration call. | Compiler pass |
| Frontend client to backend endpoint | The link is an HTTP verb and a URL string. | Route bridge |
| Template to component | Templates are HTML, not code. | TypeScript pass |
| Code to the dialog it opens | The component is an argument, not a call. | TypeScript pass |
| A call to an overload | The AST matches on the name, so an overload can link to itself. | Tidy pass |

Check your own repo first. List five to ten real questions that the map answers badly. Trace each one by hand. Each hop that the graph does not hold is a candidate pass.

## 2. The build order

1. AST: the graph from the code.
2. Event pass: links that live in strings and attributes.
3. Compiler pass: links that depend on types.
4. Route bridge: frontend calls to backend endpoints.
5. TypeScript pass: calls, templates and routes.
6. Tidy: remove false links and noise.
7. Stamp: record the commit that the graph was built from.
8. Rebuild the gabriel map.

Each pass reads the graph that the step before wrote.

## 3. Rules for every pass

1. Tag every link you add with its pass name, in a field such as `_origin`. AST links carry `"_origin": "ast"`.
2. At the start of a run, remove every link your pass tagged. Then add the new ones. A second run then gives the same file.
3. Set the confidence. Use `EXTRACTED` when a compiler proved the link. Use `INFERRED` when you matched by name, topic or URL.
4. Never delete nodes. Remove or move links only. A pass may remove only the nodes it made.
5. Reuse a node before you make one. Search for the node that already stands for the thing.
6. Print counts: what you added, what you could not match, and what was ambiguous. A drop between two runs is the first sign of a broken pass.
7. Back up `graph.json` before you write it. Keep the graph folder in git, so you can roll back.
8. Run the passes on a clean checkout of the commit that the graph was built from.

A link that a pass adds has this shape:

```json
{ "source": "<node id>", "target": "<node id>", "relation": "handled_by",
  "confidence": "EXTRACTED", "_origin": "my-compiler-pass",
  "source_file": "src/app/handlers/foo.cs" }
```

## 4. Passes in short

- **Event pass (text scan).** Find the senders and the receivers, and join them on the message name. Keep bus messages and domain events apart. Print the senders and receivers with no match. An event that nobody handles is often a real bug.
- **Compiler pass.** Use a compiler or parser that resolves types. Restore the packages first. Without a restore, most type links are missing and the run can still exit 0.
- **Route bridge and TypeScript pass.** Read every client style in your repo. Join client routes to server routes on verb and path. Apply the gateway rewrite rules first, because the public path is often not the server path.
- **Tidy pass.** Remove a `calls` link from a node to itself when the method has an overload. Move links from empty stub nodes to the one real node with the same name. Tag generated code, such as migrations, as noise: `"migration": true`.

## 5. Check that the passes help

1. Coverage. For each link family you expect, count the expected links and the found links. No family may drop after a change. Pass the source folder, not the repo root, or every row prints 0% with no error.
2. Spot checks. Open five new links of each type in the code. Confirm each one is real.
3. Eval. Rebuild the map, then run the eval before and after:

   ```
   node src/brain.ts build-mk <name>
   node eval/eval-map.ts --project <name>
   ```

   Add questions that need the new links to a case file. Run it with `--cases <file> --fails --why`. See [EVAL](EVAL.md).
4. Try changes in a copy. Point `GABRIEL_DATA` at a test folder, so the real map is not touched. Apply a change to the real files only when the copy shows no drop.

## 6. Tell gabriel about the new relations

Gabriel weights each link by its `relation`. The weights are in the `REL` table in `src/map/shared.ts`. Each link also multiplies its weight by its `confidence_score`.

- A relation that is not in `REL` gets weight 0.3.
- Give a relation weight 1 when it is a real step in the code flow, such as a handler call.
- Give a lower weight when the link only says that two nodes are related.
- Nodes with `"migration": true` get no keyword rows, and their links get 0.2 times the normal weight.
- Rebuild the map after a change to `REL` or to the graph.

Relations not in `REL` yet, for example `routes_to`, `opens_dialog`, `hosts_service`, `mapped_to_table` and `foreign_key_to`, get 0.3.

## 7. Keep it current

After each code change that you want in the map:

1. Run your passes, then the AST step.
2. Compare the counts of each pass with the last run.
3. Run the coverage check.
4. Rebuild the map with `node src/brain.ts build-mk <name>`.
5. Run `node src/brain.ts mk-status all`. The set must say `ok` and show the graph commit.

## 8. Known traps

| Trap | Effect | Fix |
|---|---|---|
| A compiler pass without a package restore | Most type links are missing, and the run still exits 0. | Restore each project first. Compare the counts with the last run. |
| A pass that does not remove its own links first | Each run adds duplicates. | Filter on the pass tag at the start. |
| Testing for a missing tag to find AST links | AST links carry `"_origin": "ast"`, so the test matches nothing. | Test for `"ast"` when the tag is missing. |
| Two kinds of event read as one | False links between unrelated handlers. | Split them on the call that sends them. |
| Deleting empty stub nodes | The graph loses links that the stub held. | Keep the nodes, and move the links. |
| One client style only | Many client calls get no route link. | Handle every client style in the repo. |
| A new pass makes its own node for a thing the graph already has | A search finds half the links. | Reuse the existing node. |
