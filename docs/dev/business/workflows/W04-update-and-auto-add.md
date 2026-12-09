# W04 Update and auto-add

## Trigger

Two triggers:

- **The user** runs `/gabriel:update [--dry-run] [--stack]`. The skill `skills/update/SKILL.md` runs `node src/setup.ts --update`.
- **A prompt** (background). The prompt hook sees a new doc folder or a stale map. It starts the same work by itself, at most once a minute.

## Steps

### User run: `setup.ts` `update()`

1. **Set aliases.** A set with no alias gets its name as alias. The run prints `set alias for <name>`. Fallback sets are skipped.
2. **Register new folders.** With a `projects.json`, a folder under `docs/` that holds files and is not yet a doc set is added ([R19](../02-business-rules.md#r19-new-doc-folders-join-only-when-they-hold-files)). Without one, auto mode already reads every folder.
3. **Rebuild stale maps.** A doc set with no map, or with `mk.stale()` true, gets `src/brain.ts build-mk <name>`. A folder that is gone is skipped with a warning.
4. **Suggest cases.** `eval/suggest-cases.ts` `newSuggestions()` adds cases for new sections to `eval-cases.suggested.json`. It never writes `eval-cases.json`.
5. **Next steps and summary.** It prints `run /gabriel:retrain <name>` for each set with cases. The summary counts added, rebuilt, up to date, new suggested cases and failed.

`--dry-run` prints each step and changes nothing. `--stack` first refetches the stack docs. The user picks the sources, and a low-cost subagent downloads them. Then the update runs without it.

### Background run: `brain.ts` (prompt hook)

1. `refreshMapInBackground()` checks at most once a minute, with a stamp file. It does nothing when `mk.lock` is younger than 10 minutes.
2. `registerNewDocFolders()` looks for a new doc folder. If it finds one, it starts `setup.ts --update` in the background and stops here. The update builds the new map.
3. Otherwise `src/map/build.ts` `stale()` picks the first stale doc set. `brain.ts build-mk` runs in the background under `mk.lock` ([R18](../02-business-rules.md#r18-background-builds-one-at-a-time-checked-each-minute)).
4. The old map keeps serving until the new one is ready ([R17](../02-business-rules.md#r17-the-old-map-serves-until-the-new-one-is-ready)).

## Diagram

Caption: the user run of update and the background run from the prompt hook, both rebuilding stale maps.

```mermaid
sequenceDiagram
  participant U as User
  participant SK as skills/update
  participant SE as setup.ts update
  participant H as brain.ts hook
  participant MK as map/build.ts stale and build
  participant DB as mk.db
  U->>SK: /gabriel:update
  SK->>SE: node setup.ts --update
  SE->>SE: 2 register new folders (projects.json)
  SE->>MK: 3 hasMap and stale per doc set
  MK->>DB: rebuild stale doc sets
  SE->>SE: 4 suggest cases (eval/suggest-cases.ts)
  SE-->>U: 5 summary line
  Note over H: any prompt, at most once a minute
  H->>H: registerNewDocFolders (lock 10 min)
  H->>SE: background setup.ts --update
  H->>MK: background build-mk when stale (lock 10 min)
  MK->>DB: old rows serve until the new ones are ready
```

## Rules and states

- New folders join only when they hold files: [R19](../02-business-rules.md#r19-new-doc-folders-join-only-when-they-hold-files).
- Rebuild when a source changed: [R16](../02-business-rules.md#r16-a-doc-set-map-is-rebuilt-when-its-sources-change).
- One background build at a time, checked each minute: [R18](../02-business-rules.md#r18-background-builds-one-at-a-time-checked-each-minute).
- Old map serves during a build: [R17](../02-business-rules.md#r17-the-old-map-serves-until-the-new-one-is-ready).
- Map states: [doc-set map](../03-state-machines.md#doc-set-map).

## Result

- `projects.json` has the new doc sets (user run, step 2).
- `mk.db` has fresh rows for each rebuilt doc set.
- `eval-cases.suggested.json` may get new cases. The user reviews them. `eval-cases.json` is not changed.
- The summary line shows the counts. A failed doc set has a retry command.
- The code graph is not touched. After code changes, run `/gabriel:refresh-docs <name>` ([W07](W07-refresh-docs.md)).
- Check: `node src/brain.ts mk-status all` prints one block per doc set (`ok` or `STALE`).
