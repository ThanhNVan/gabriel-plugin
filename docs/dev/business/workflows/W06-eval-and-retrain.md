# W06 Eval and retrain

## Trigger

- **The user** runs `/gabriel:retrain [name]`. With no name, the default doc set is used. The skill `skills/retrain/SKILL.md` runs `node src/learn/retrain.ts`.
- **The end of** [W07](W07-refresh-docs.md), which asks whether to retrain after the docs change.
- **Optional, slow:** `/gabriel:tune-embeddings` tunes the meaning model (see the end of this page).

## Steps

In `src/learn/retrain.ts`:

1. **Check for eval cases.** The file is `<data>/sets/<name>/eval-cases.json`. If it is missing, `eval/suggest-cases.ts` writes `eval-cases.suggested.json` and retrain stops. The user reviews it, saves it as `eval-cases.json`, and runs retrain again.
2. **Rebuild the map.** `src/brain.ts build-mk <name>`. If the build fails, retrain stops ([W04](W04-update-and-auto-add.md)).
3. **Score the current weights.** `eval/eval-map.ts --project <name>` prints the strict count, for example `strict 12/15`. Strict means the expected doc section and code class are found. The quiet count shows unrelated questions with no map block.
4. **Train.** `src/learn/train-rank.ts --project <name> --out <temp file>` writes new weights to a temp file. Without the meaning model, training is skipped and the current weights stay.
5. **Score the new weights.** `eval/eval-map.ts --project <name> --rank <temp file>`.
6. **Keep new or current weights.** The new file replaces the set's `rank.json` only when its strict count is not lower. `--force` skips the check. The old file is saved as `rank.prev.json`. The temp file is removed in every case ([R26](../02-business-rules.md#r26-retrain-keeps-new-weights-only-when-the-strict-score-does-not-fall)).

Optional tune, in `src/tune/tune.ts`. It scores the current and tuned meaning models on a copy of the data folder. It keeps the tuned model only when `decide()` passes ([R27](../02-business-rules.md#r27-model-tune-keeps-the-tuned-model-only-when-it-wins)). `--rollback` removes the tuned model setting from `projects.json`.

## Diagram

Caption: the retrain steps: check the cases, rebuild the map, score, train, and keep new weights only if the score holds.

```mermaid
flowchart TD
  A["/gabriel:retrain name: retrain.ts"] --> B{"eval-cases.json exists?"}
  B -- no --> C["suggest-cases.ts writes eval-cases.suggested.json"]
  C --> C2["User reviews, saves eval-cases.json, runs again"]
  B -- yes --> D["brain.ts build-mk: map/build.ts build"]
  D --> E["eval-map.ts: strict count, current weights"]
  E --> F{"meaning model installed?"}
  F -- no --> G["Keep current weights, no training"]
  F -- yes --> H["train-rank.ts: new weights to temp file"]
  H --> I["eval-map.ts --rank temp: strict count, new weights"]
  I --> J{"new strict at least old strict? (--force: always yes)"}
  J -- yes --> K["Copy temp to sets/name/rank.json"]
  J -- no --> L["Keep current rank.json"]
  K --> M["Remove temp file"]
  L --> M
  T["Optional: tune-embeddings (tune.ts)"] --> U["decide(): keep tuned model only if it wins"]
```

## Rules and states

- Keep rule for the ranking weights: [R26](../02-business-rules.md#r26-retrain-keeps-new-weights-only-when-the-strict-score-does-not-fall).
- Keep rule for the tuned model: [R27](../02-business-rules.md#r27-model-tune-keeps-the-tuned-model-only-when-it-wins).
- The map is rebuilt before scoring, so scores match the current docs ([R16](../02-business-rules.md#r16-a-doc-set-map-is-rebuilt-when-its-sources-change)).
- Term definitions (strict, quiet, held-out): [GLOSSARY.md](../GLOSSARY.md).

## Result

- `rank.json` for the doc set is replaced, or kept. The console prints both scores and which happened.
- The map is rebuilt in any case, so `mk.db` is current.
- Retrain never changes `eval-cases.json`. Only the user edits it.
- After a tune: a before and after table. The tuned model is kept or rolled back. The real data folder changes only when the scores say keep.
- Check: `node eval/eval-map.ts --project <name>` prints the current strict and quiet counts.
