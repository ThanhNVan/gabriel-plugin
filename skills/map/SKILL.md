---
name: map
description: "Use when a \"… map\" or fallback docs block from gabriel is in the prompt context: how to read it and how far to trust it."
---

Read the map like this:

- Name the doc or file it points to, then confirm it in the real code or doc before you use it.
- A `↔` line is a one-hop graph link with no direction. It does not say who calls whom.
- A `2 links away` line is a code name two strong links from a top code name, with the same name stem. It is a lead too: confirm it in the code.
- `(<file>:<line> ✓)` means the line was read from the code repo just now, so it is exact. `(<file>:<line> ✓ moved)` means the name was not in the file the map had; it was found in another file of the repo, so the code moved. Use that file and line.
- `(<file>, not found in repo)` means the name is not in that file now. The file may be gone and the name not found elsewhere in the repo, or the name may have moved inside the repo. Search the repo for the name before you use it.
- A code line with no `✓` may have an old line (the set has no repo folder, or the check ran out of time). Open the file and search for the name before you trust the line number.
- `[<set>#<id>]` at the end of a line is the id for `gabriel_read`. A `more code (names only)` line lists weaker matches with their ids. Look there when the lines above do not show the class you need.
- A fallback block holds public background docs. It is reading, not a rule of this repo. Say so when you use it.
- The map is a lead, not proof. Its header date or commit can be old.
- A session can be pinned to one or more doc sets. Then each note starts with `📌 pinned: <sets>` and the map searches only those sets. If the question clearly belongs to another set, tell the user to type `gabriel use auto`.

## Ask gabriel yourself

1. Ask the user about a vague prompt before you search.
2. Call `gabriel_search` with your own exact query.
3. Call `gabriel_read` on 1 to 3 items you need.
4. Search by yourself only for what gabriel does not have.

For a CLI fallback, run `node src/brain.ts context "<query>" --project <set>`.
Then run `node src/brain.ts read <set>#<id>`.
