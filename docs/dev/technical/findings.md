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
10. **The build mines synonym groups and layers that search does not use.**
   - `build()` in `src/map/build.ts` fills `meta('synonyms')` and the `layers` table on each build. Search dropped both (2026-12-08).
   - The mined groups added noise and one leak.
   - `layerPartners()` in `src/map/search-code.ts` has no caller.
   - A mining error shows as `synonyms 0` in `mk-status`. No test covers the `xmldoc` and `route` mining paths with a real build.
   - Next step: remove the mining, or gate it before search uses it again.
11. **Claude Code does not learn from files it opens, but the docs said it does.** `hooks/hooks.json` has no `PostToolUse` hook, and `test/test-setup-hosts.ts` asserts that none is set. Learning from opened files therefore runs only through `gabriel_read`. Two code comments still say a `PostToolUse` hook drives it: `touchedHook` in `src/brain.ts` and `readTouched` in `src/hosts/codex.ts`. Fix: decide whether Claude Code gets the hook, then align the comments.
12. **`node:sqlite` is imported eagerly in map code.** `src/map/shared.ts` imports `DatabaseSync` at the top.
   Its `sqlite()` comment says the module loads lazily, so a missing module never breaks the hook.
   Only `src/learn/graphdb.ts` loads it inside a function. Risk is low on Node 24, which always ships `node:sqlite`. Fix: none decided.

