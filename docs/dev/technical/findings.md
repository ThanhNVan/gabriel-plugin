# Findings

Known gaps, and places where the docs and the code disagree. Last checked against the code on 2026-12-09. Gaps fixed before then are not listed.

## Open gaps

1. **The chain setting rests on 100 questions (50 tune, 50 check).** The `chain` defaults ([R34](../business/02-business-rules.md#r34-two-links-away-code-names)) were set on 18 questions. They are not re-tested on the 100. The check half went from 21/50 to 27/50 after the stem and name change. The name lookup for `On<stem>` handlers fixed CH-15 (2026-11-16). CH-14 still fails. Its code hits have the stem `PurchaseOrderLine`, but the handler is `OnUpdateMDProbabilityRequested`, so no stem matches.
2. **The map often does not show the asked function in Makillez.**
   - Exact eval (2026-11-16, 100 cases): the strict check half rose from 15/50 to 23/50 after `pairHandlers()`.
   - The gabriel-dev score moves with the doc text too: 9/15 before the 2026-11-15 doc edits, 7/15 now.
   - Tried and dropped: a one-word rule in `addNamedCode()`, stem siblings by one strong link, and methods taking a weak type's slot in `pickResults()`.
   - Reranker tries lowered the check half:
     - 98/198 to 82/198 (first try).
     - 98/198 to 56/198 (second try).
     - 98/198 to 41/198 (third try, trained on 1,483 real questions).
   - The code pool holds the asked code for 317/396 cases, against 198/396 in the 6 shown slots.
   - Code meaning as spread seeds (`codeVec`, [R41](../business/02-business-rules.md#r41-code-meaning-seeds-opt-in)) was kept off by the rule. The owner then turned it on for Makillez and AIPO.
   - LLM-written code questions moved the check half from 19/35 to 20/35 exact.
   - The class text (`richText()` in `src/map/code-text.ts`) with code descriptions cut code-not-in-pool on the held-out 300 from 35 to 26 (target 25).
   - A pool of 80 lost 13 strict on a tune set, so the pool stays at 50.
   - Not built: a meaning index over code names. Offline, the asked code was in the top 8 for 84/100 exact and 86/100 chain cases (today 52 and 39).
   - Details: `work/plans/2026-11-16-code-meaning-spike-plan.md`, `work/plans/2026-11-16-code-rerank-plan.md`, `work/plans/2026-11-28-web-improvements-plan.md`.
3. **A very slow disk can leave lines unchecked.** `exactLines()` stops at 5 s (`BUDGET_MS` in `src/map/repo.ts`). Items not reached keep the graph's line, with no mark. Fix: none needed unless it shows again.
4. **gabriel-dev questions route to gabriel when nothing is pinned.** Both sets use the same code graph.
   In the private baseline (2026-11-15), only about 1 in 4 gabriel-dev questions picked gabriel-dev.
   Its own map held the right doc for about 95%.
   Fix: not decided. Try a `cwdHints` or prior change, then compare with `node private/tests/baseline.js --compare`.
5. **Two doc sets share the alias `gabriel`.** In `private/projects.json`, the sets `gabriel-dev` and `gabriel` both list the alias `gabriel`. A prompt that says "gabriel" can route to either set. Fix: not decided.
6. **A `nomap` case in `eval/eval-rules.ts` is out of date.** The case "what is eval-rules.ts about?" expects no map. It was written before the `gabriel-dev` doc set existed. The map now shows `gabriel-dev` for it, so the eval exits 1. When every rule is in context, the eval skips the rule cases and scores only the 3 map cases (2/3 on 2026-11-18). Fix: not decided. Drop the case, or change its prompt to one that no doc set covers.
7. **Two `build-mk` processes at once are not guarded.** Map reads now wait up to 1.5 s (`openRead()` in `src/map/shared.ts`) and `mk.db` uses WAL (`openMain()` in `src/map/build.ts`). With these, 213 of 213 test searches showed a map during a real rebuild. Two `build-mk` processes running at once is still not fixed. `test/test-read-lock.ts` covers the read side.
8. **The full-project preset has no end-to-end test.** `test/test-full-project.ts` and `test/test-coverage.ts` test each tool alone. No test runs a mixed-language repo through all 8 steps of `skills/setup/full-project.md`, or a resume. Also open (2026-11-29 review): `check-claims.ts` skips a class name without `()` with no warning, and lets keywords like `if()` pass. Undo deletes a `generated` file even when the user edited it. Fix: one real run on a small repo first ([R42](../business/02-business-rules.md#r42-full-project-preset)).
9. **A failed question index rebuild can keep learned vectors.** The `mistakes --forget` mode in `src/brain.ts` catches a failure from `undoLearnedDq()`. It then prints "learned questions removed" anyway. The old index can still contain learned rows until `build-dq` succeeds. See [PRIVACY](../../user/PRIVACY.md#deleting-everything).
10. **Claude Code does not learn from files it opens, but the docs said it does.** `hooks/hooks.json` has no `PostToolUse` hook, and `test/test-setup-hosts.ts` asserts that none is set. Learning from opened files therefore runs only through `gabriel_read`. Two code comments still say a `PostToolUse` hook drives it: `touchedHook` in `src/brain.ts` and `readTouched` in `src/hosts/codex.ts`. Fix: decide whether Claude Code gets the hook, then align the comments.
11. **`node:sqlite` is imported eagerly in map code.** `src/map/shared.ts` imports `DatabaseSync` at the top.
   Its `sqlite()` comment says the module loads lazily, so a missing module never breaks the hook.
   Only `src/learn/graphdb.ts` loads it inside a function. Risk is low on Node 24, which always ships `node:sqlite`. Fix: none decided.
12. **`addSenders()` sees only the list before the reranker.** It looks for senders of the top 6 code hits. Often the handler a question needs comes from the code pool, and shows only after `rerankCode()`. Then no controller is added. Fix idea: run the sender step on the reranked list.
13. **A chain line can push out a ranked code name.** `codePool()` adds every listed code item to the pool as a `shown` item, chain lines too. The reranker can then pick a chain line over a ranked name. On the 2026-12-23 eval this caused no worse row. Fix: none decided.
14. **The eval counts a failed search as a wrong doc.** Under low memory, a search can return no docs in a few milliseconds. `judge()` in `eval/eval-map.ts` then scores the row as a miss (wrong doc), not as an error. Fix idea: count an empty result in under 200 ms as an error, and rerun it.
15. **`private/tests/run.js` does not run.** It uses `require`, but `package.json` has `"type": "module"`, so Node stops with `require is not defined in ES module scope`. Fix idea: rename the private test files to `.cjs`, or port them to `.ts`.
16. **The mistakes table cannot teach the code rank.**
   - `train-rank.ts --with-mistakes` reads mistakes only at `--min-n 2` by default. Every Makillez row had `n = 1` (2026-12-24).
   - With `--min-n 1`, only 1 of 114 code groups had its target in the pool. A mistake is a prompt where the map missed, so the asked class is rarely among the 50. The groups also take the `unknown` rows, which have no targets.
   - A retrain with them gave held-out 240/300 against 234 without them (7 better, 6 worse). A 41-question real set gave 33 against 34. This is churn, not a gain.
   - Fix idea: learn pool recall from mistakes, not the order of the pool.
17. **Past misses do not help new questions.** No path turns them into recall (checked 2026-12-24).
   - `memorySeeds()` in `src/map/search.ts` needs a memory index from `build-memory`. That index was never built, and `build-memory` skips prompts seen fewer than 2 times.
   - Learned links (`loadLearned()`) pass at `LEARN_MIN_N = 2` (`src/map/shared.ts`). With 2 or with 1, the held-out score and every row stayed the same as with links off.
   - In `spread()`, learned light is capped at `LEARN_CAP` of the strongest activation from words and meaning. It is too weak to bring a missed class into the pool.
   - Fix idea: a new path, not a setting. For example, add the targets of a near past miss to `codePool()`.
18. **A class name on several code nodes can be described from the wrong file.** `codeLabels()` and `codeByLabel()` take the least linked node.
   - In one large doc set, 578 of 2,316 shared class names use another file, though the class has its own file (2026-12-25).
   - Tried: take the file named after the class, the most linked one first. Held-out fell from 233 to 225 of 300 (5 better, 13 worse), so it was reverted.
   - Possible cause, not tested: the reranker and the code rank learned from the old class texts.
   - Fix idea: change the choice and retrain both models in one step.
19. **The code pool often misses the asked class.** The pool has 50 items. In 26 of 181 held-out code questions, the asked class was not in it (2026-12-27).
   - Of the 26, 18 rank below 50 by meaning, and 7 of those rank between 500 and 2,000.
   - The questions describe a symptom in user words. The class name uses other words.
   - Tried before, no gain: more pool slots, mined synonyms, a glossary row, class descriptions.
   - Fix idea: train the embedder on more real pairs of a user question and a class.
20. **A reranker that fails gives no warning.** When memory is low, the model stops with `bad allocation`. `rerankCode()` in `src/learn/rerank.ts` then returns the unranked list. The user and the eval get no warning. Seen on 2026-12-27 with several evals at once. Fix: none decided.

