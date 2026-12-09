# Eval results: Makillez

The map scores for the Makillez doc set, and the baselines they are compared with. The eval is `eval/eval-map.ts` ([EVAL](../../user/EVAL.md)). Saved run files for 2026-12-07 onward are in `private/sets/makillez/baselines/`. Question files are in `private-data/sets/makillez/`. These numbers are results of past runs, not code.

## Run 2026-12-09 (current baseline, code descriptions)

The code pool recall plan (`work/plans/2026-12-08-code-pool-recall-plan.md`). Each Makillez class gets a short business description (`code-desc.json`, private). The map was rebuilt with them. Pool sizes stayed at 50, 20 and 50. A tune test with a pool of 80 lost 13 strict.

| Set | Strict | Right doc or code | Was (2026-12-08) |
|---|---|---|---|
| Held-out 300 | 220/300 (73%) | 243/300 (81%) | 207 strict, 229 right doc or code |
| 477, Makillez cases | 392/435 (90%) | 415/435 (95%) | 390 and 411 |
| 477, all cases | 423/477 (89%) | 447/477 (94%) | 421 and 443 |
| 477, other projects | esg 16/16, aipo 5/7, tech 10/19 | — | Same |

- Right doc or code means `OK` plus `DOC`.
- Code-not-in-pool on the held-out 300: 26 (was 35; same-session control 33). The target is 25 or fewer, so it is missed by 1. The keep decision is in the DEV-LOG.
- One leak remains in the 477 set.
- Files: `private/sets/makillez/baselines/2026-12-09-holdout300-d1.json` and `2026-12-09-sets477-d1.json`. Task results: `work/plans/DEV-LOG.md`, section "Tasks 1 to 8".

## Run 2026-12-08 (previous baseline)

The final run of the miss-causes plan (`work/plans/2026-12-07-miss-causes-fix-plan.md`). Earlier 477 numbers are not comparable: the case set and the rules changed.

| Set | Strict | Right doc or code | Notes |
|---|---|---|---|
| Held-out 300 | 207/300 (69%) | 229/300 (76%) | Was 201 strict and 224 right doc or code on 2026-12-07 |
| 477, Makillez cases | 390/435 (90%) | 411/435 (94%) | The 2026-12-07 numbers use the older 432-case set |
| 477, all cases | 421/477 (88%) | 443/477 (93%) | One leak, a negative case in the private set |
| 477, other projects | esg 16/16, aipo 5/7, tech 10/19 | — | Was esg 13/16, aipo 4/7, tech 10/19 |

- Files: `private/sets/makillez/baselines/2026-12-08-holdout300-final.json` and `2026-12-08-sets477-final.json`. Changes by task: `work/plans/DEV-LOG.md`, section "Miss causes".

## Run 2026-11-30

The map reads the business docs too. Before, `layout: 'auto'` read only `technical-docs/`. The Makillez doc set uses `layout: 'all-md'` and skips `for-non-dev`: 75 files, 6609 doc sections.

The cases have disjoint `tune` and `check` halves (`eval/split-halves.ts`). All settings were picked on the tune half. The check half and `blind8` each ran once.

| Measure (`--rerank`, the hook's path) | Check half | `blind8` (new, unseen) |
|---|---|---|
| Strict | 186/218 (85%) | 26/30 (87%) |
| Right doc or code | 200/218 (92%) | 27/30 (90%) |
| Workflow (WF) | 34/41 | — |
| CODE | 13/22 | — |
| Noise (extra docs per shown map) | 2.24 | 2.96 |
| Unrelated questions quiet | 5/16 | — |

- Commands: `node eval/eval-map.ts --project makillez --half check --why --rerank`, and `--set blind8` for the new set.
- Open: unrelated questions often get a map (11 of 16 leak). A higher gate and the reranker score both trade one real answer for one leak.

### Noise follow-up, 2026-11-30

The `noise1` set says what a leak is. 22 general coding questions must not get a Makillez map (`notProject`). 8 off-topic questions must get no map. Runs use `--route --session-gate`.

| Check half | Rule off | Rule on (generic words) |
|---|---|---|
| Strict, prompt in a Makillez folder | 211/248 | 210/248 |
| Unrelated quiet, prompt in a Makillez folder | 6/16 | 8/16 |
| Noise quiet, prompt in another folder | 13/15 | 13/15 |

- Outside a Makillez folder, the existing session gate stops most leaks.
- Inside a Makillez folder, most leaks stay. Their words (`docker`, `codex`, `aipo`) are real Makillez words.
- Step-by-step record: `work/plans/DEV-LOG.md`.

## Run 2026-11-23

Makillez scores 77% strict (342/447) and 80% right doc or code (359/447). Strict means the right doc and section. Command: `node eval/eval-map.ts --project makillez`. Commit `7fe9276`; the graph and maps were built at `1e50f8d`. Settings: meaning model on, learned links ignored. Questions: 447 Makillez, 3 unrelated.

| Measure | Score |
|---|---|
| Unrelated kept quiet | 2/3 |
| Tier middle, strict | 265/343 (77%) |
| Tier hard, strict | 77/104 (74%) |
| Search time | 497 ms average, 1034 ms slowest |
| Block size | 2565 chars average, 3085 largest |

- By question set (strict): dev 41/45, held 45/51, fresh 27/29, train2 38/45, blind 30/36.
  blind2 23/30, blind3 32/34, blind4 29/34, blind5 9/11, blind6 12/12.
- Sets `dev` to `blind` were used for tuning. Sets `blind2` to `blind6` were read after their first runs.
- By area (strict):
  - ARCH 25/29, CTX 15/16, EVT 23/24, AUTH 26/26, GW 12/12, FE 17/17, DEP 18/20, CI 11/12.
  - AIPO 14/15, SRCH 13/14, FP 14/15, RUN 15/17, IHM 17/19, PAT 17/19,
    NON 2/2, DOC 1/1, SEED 1/1.
  - The weak areas are WF (21/83) and CODE (23/45).
  WF 21/83 and CODE 23/45 are the weak areas. BUG 57/60.

## Baselines and how to compare

Compare a new run with the same command and the same half. Tune on the tune half. The check half is for a final check only.

| Measure | Command | Baseline |
|---|---|---|
| Strict, check half | `--half check --route --session-gate --cwd <Makillez folder>` (on top of `node eval/eval-map.ts --project makillez`) | 210/248 (85%), run 2026-11-30 |
| Right doc or code, check half | same | 225/248 (91%), run 2026-11-30 |
| Unrelated quiet, check half | same | 8/16, run 2026-11-30 |
| Noise quiet, prompt from another folder | `--set noise1 --half check --route --session-gate --cwd <other folder>` | 13/15, run 2026-11-30 |
| Strict, `blind8` (first run, `--rerank`) | `--set blind8 --why --rerank` | 26/30 (87%), run 2026-11-30 |
| Held-out 300 and 477 sets | as in the 2026-12-09 run | 220/300 and 423/477, run 2026-12-09 |

## Held-out 150, 2026-12-02 (code network on)

This is the baseline for the learners: the rank networks, mistake memory and learned questions. The 150 questions in `eval-questions-do-not-train.json` are never used for training. Beat this score before you turn on a new part.

| Group | Before (live, no network) | Baseline (code network on) |
|---|---|---|
| Doc, standard | 37/50 | 37/50 |
| Doc, vague | 11/19 | 11/19 |
| Code, standard | 13/50 | 17/50 |
| Code, vague | 8/31 | 10/31 |
| **Strict, all** | **69/150** | **75/150 (50%)** |
| Right doc or code (`OK` + `DOC`) | — | 89/150 |
| Noise (extra docs per shown map) | — | 3.51 |

- Command: `--cases <private-data>/sets/makillez/eval-questions-do-not-train.json --route --session-gate --cwd <Makillez folder> --rerank --code-rank <baseline folder>/code-rank.json --json <out>.json`.
- Baseline folder: `private/sets/makillez/baselines/2026-12-02-heldout150/`. It holds the rank file (`code-rank.json`, the live file) and the rows of each run. Compare a new run with `rows-code-nn.json`, case by case.
- The doc network was not turned on. It scored 46/69 on doc questions, against 48/69.
- Code is still the weak area: 27 of 81 code questions.

## All Makillez question files, 2026-11-30

Each file, both halves, prompt in a Makillez folder. The code-only files add `--rerank`, as the hook reranks the code list.

| File | Type | Strict |
|---|---|---|
| `eval-cases.json` | docs and code | 406/477 (85%); unrelated quiet 19/33 |
| `eval-cases.suggested.json` | docs (made from the docs, not reviewed) | 147/148 (99%) |
| `eval-cases-exact.json` | code | 48/68 (71%) |
| `eval-cases-chain.json` | code | 54/73 (74%) |
| `eval-cases-scenario.json` | code | 58/101 (57%) |
| `eval-cases-written.json` | code | 68/200 (34%) |

- These four code files have no earlier score. This is their first baseline.
- Code is the weak area: 228 of 442 code questions (52%).

## Older numbers

- 2026-11-19, tuned model kept: 343/447 strict (77%). Before the tune: 338/447 strict, 355/447 right doc or code. 2026-11-18: 330/447 strict, 352/447 right doc or code. Right doc or code was not recorded for the tuned run.
- 2026-11-03 scored 92% strict (411/446). It is not used. The setup has changed since then (the tech fallback set, the Makillez wiki and the tuned model), and the questions were not rechecked.

## Model tests, 2026-11-23

Zero-shot tests of other embedding models, on 489 questions. Each floor was picked on the `dev` set. A tie takes the lowest floor. The tuned model (`local/gabriel-tuned`) was scored the same way, as a baseline. Command: `node eval/eval-model.ts <name>`.

| At the `dev` floor | MiniLM (0.15) | Tuned (0.15) | CodeRankEmbed (0.45) | codesage (0.15) |
|---|---|---|---|---|
| dev | 41/45 | 40/45 | 36/45 | 38/45 |
| held | 46/51 | 46/51 | 43/51 | 43/51 |
| fresh | 26/29 | 26/29 | 22/29 | 26/29 |
| held + fresh | 72/80 | 72/80 | 65/80 | 69/80 |
| Right doc or code | 74% | 74% | 68% | 71% |
| Unrelated kept quiet | 2/3 | 2/3 | 0/3 | 2/3 |
| Map build | 209 s | 250 s | 1669 s | 803 s |

- `jinaai/jina-embeddings-v2-base-code` (q8) ties MiniLM on held + fresh (72/80), keeps 0/3 unrelated quiet, and takes 14.4 s to load. The hook limit (`EMBED_TIMEOUT`) is 9 s.
- `coderank` is `Zenabius/CodeRankEmbed-onnx`, a community copy of `nomic-ai/CodeRankEmbed`. `codesage-small` is `Teradata/codesage-small-v2`, a community fp32 copy.
- Result: no model is kept. CodeRankEmbed and codesage lose on held and fresh and build the map 3 to 8 times slower. The tuned model ties MiniLM. No fine-tune was tried.

## Notes

- Workflow questions (WF) are the main loss: 21/83 strict, 62 of the 105 strict misses (2026-11-23).
- Finding the asked function (CODE) stays weak: 23/45 (2026-11-23). See gap 2 in [findings](findings.md).
- The blind sets were read after their first runs, so they are not unseen. An honest unseen number needs a new set.
