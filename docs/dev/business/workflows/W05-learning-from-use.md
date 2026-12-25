# W05 Learning from use

## Trigger

Two events, in order:

1. A prompt gets a map block ([W01](W01-one-prompt.md), step 7).
2. The agent reads a file after that. In Claude Code and Codex, `gabriel_read` calls `touched()` for the item it reads (`src/brain.ts` `readText`). In Gemini, the `AfterTool` hook runs `node src/brain.ts touched` for `write_file`, `replace` and `read_file`. Claude's `readTouched` in `src/hosts/claude.ts` reads Read, Edit, Write, MultiEdit and NotebookEdit paths, but `hooks/hooks.json` registers no such hook.

## Steps

1. **Remember the seeds.** `src/learn/mk-learn.ts` `remember()` saves the prompt's top 10 seeds for this session in the `last` table. Learning uses the first 8. A fallback doc set saves nothing.
2. **Read the file.** `src/brain.ts` `touchedHook()` takes the path from the tool input (`src/hosts/claude.ts` `readTouched`). With no session id or no path, it stops.
3. **Check the window.** `touched()` needs a `last` row for this session, no older than 45 minutes (`LEARN_WINDOW_MS`).
4. **Check the file.** `touched()` (in `src/learn/mk-learn.ts`, re-exported by `src/map/mk.ts`) needs the file in that doc set's map (`mapFile()`). A file counts once per map. `isRepoCodeFile()` and `noteMiss()` in `src/brain.ts` send an unknown repo code file to the session's miss list ([R38](../02-business-rules.md#r38-miss-warning)).
5. **Pick the targets.** Up to 3 main code classes of that file (`LEARN_TARGETS`), with a degree of 600 or less (`HUB`).
6. **Learn.** For each seed and target, the link weight grows: `w + 0.2 × activation × (1 − w)`, capped at 1. The confirmation count goes up by one ([R23](../02-business-rules.md#r23-a-learned-link-needs-two-confirmations-and-fades)).
7. **Use the link next time.** `src/map/search.ts` `search()` reads links with at least 2 confirmations. It spreads from them and never starts from them ([R24](../02-business-rules.md#r24-learned-links-never-start-a-search)).
8. **Clean up at rebuild.** `src/map/build.ts` `integrate()` removes links whose neurons are gone, and links faded under 0.02.

Other commands: `brain.ts learn-show` lists the strongest links. `brain.ts learn-reset [name]` forgets all links, or one doc set's. `brain.ts touched-files <file>` learns from files a Codex step changed.

## Diagram

Caption: how a map block and a later file read teach the learned links that the next prompt uses.

```mermaid
sequenceDiagram
  participant W as "brain.ts hook"
  participant MK as "mk-learn.ts"
  participant DB as "mk.db last and learn tables"
  participant T as "brain.ts touchedHook"
  participant S as "search.ts search"
  W->>MK: remember(session, seeds)
  MK->>DB: INSERT last (done = empty)
  T->>MK: touched(session, file)
  MK->>DB: read last row (45 min window)
  MK->>MK: mapFile and pick up to 3 targets
  MK->>DB: upsert learn (ka, kb, w, n, t)
  MK->>DB: append file to done list
  S->>DB: read learn with n at least 2
  S->>S: spread with faded weight (45 day half-life)
```

## Rules and states

- Window, once per file, and up to 3 targets: [R25](../02-business-rules.md#r25-a-file-counts-once-per-map-within-45-minutes).
- Confirmation count, fade and pruning: [R23](../02-business-rules.md#r23-a-learned-link-needs-two-confirmations-and-fades).
- Learned links never start a search: [R24](../02-business-rules.md#r24-learned-links-never-start-a-search).
- Link states: [learned link](../03-state-machines.md#learned-link).

## Result

- New or stronger rows in the `learn` table of `mk.db`, tagged with the doc set.
- The session's `last` row gets the file in its done list.
- The next prompt on the same topic may rank the opened file's main classes higher. Docs and code graph do not change.
- Check: `node src/brain.ts learn-show 15` lists the strongest links with their weight.
- Undo: `node src/brain.ts learn-reset [name]` deletes the learned links and `last` rows.
