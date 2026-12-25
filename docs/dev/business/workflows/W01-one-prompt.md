# W01 One prompt

## Trigger

The user sends a prompt in a host with the gabriel hook. In Claude Code, `UserPromptSubmit` in `hooks/hooks.json` runs `node src/brain.ts hook --no-map`. With `--no-map` the hook adds no map. The agent pulls one with `gabriel_search`. `/gabriel <question>` adds the map.

With `--no-map` and no pin, the hook adds one line that names the set the prompt routes to, else the folder's set (`cwdProject()`). The hook also saves that routing result for the `PreToolUse` gate (`src/cli/gate.ts`), so both name the same set.

## Steps

1. The host sends the prompt as JSON on stdin. `src/hosts/claude.ts` `readInput` reads it through `readCommon`: prompt, session, folder and transcript path.
2. `src/brain.ts` `hook()` answers a `gabriel use ...` pin command with `pinNote()` and stops ([R35](../02-business-rules.md#r35-session-pin)).
3. Short, slash and harness prompts get no context. They may get a setup hint or a tip ([R02](../02-business-rules.md#r02-short-and-slash-prompts-get-no-context)).
4. `gather()` calls `searchFull()`. It embeds the prompt locally with `src/core/embed.ts` `getEmbedder()`, which has a 9 s limit.
5. `src/core/rules.ts` `wordScores()` scores rules by words and synonyms. It scores by meaning too, when the vectors match. `rank()` picks the best rules. Rules with `inContext` set are skipped.
6. `src/learn/history.ts` `append()` saves the prompt with secrets hidden ([R06](../02-business-rules.md#r06-prompt-history-hides-secrets-and-has-a-size-cap)).
7. `gather()` starts background work. `refreshInBackground()` embeds new rules. `refreshMapInBackground()` rebuilds a stale map ([W04](W04-update-and-auto-add.md)).
8. The rules block keeps at most 6 rules. `MAX_CHARS` in `src/brain.ts` cuts it at 2400 characters ([R03](../02-business-rules.md#r03-rules-block-at-most-6-rules-and-2400-characters)).
9. `src/brain.ts` `mapFor()` calls `searchAll()` in `src/map/search.ts`, with the session pin. `src/map/repo.ts` `exactLines()` sets each code line ([R36](../02-business-rules.md#r36-exact-code-lines)).
10. With `rerankModel` set, `src/learn/rerank.ts` `rerankMap()` reorders the code pool. On a problem the list stays.
11. The search stops after 11 s. Limits are in `src/map/shared.ts` (`MAX_CHARS`, `ASK_CHARS`). See [R08](../02-business-rules.md#r08-map-block-at-most-6-doc-hits-and-6-code-hits-2200-characters), [R09](../02-business-rules.md#r09-one-doc-set-leads-a-close-second-gets-a-short-block) and [R34](../02-business-rules.md#r34-two-links-away-code-names).
12. `format()` in `src/map/format.ts` builds the map block. `mk.remember()` (`src/learn/mk-learn.ts` `remember()`) stores the seeds for learning ([W05](W05-learning-from-use.md)).
13. `src/learn/history.ts` `searchHistory()` adds up to 2 earlier prompts that score 0.60 or more. `src/learn/graphdb.ts` `lexical()` fills free slots with exact rare words. `formatHistory()` formats them.
14. `src/brain.ts` `capText()` cuts the text to the host limit. Codex sets 9000 in `src/hosts/codex.ts`.
15. `dedupe()` drops items already sent in this session ([R07](../02-business-rules.md#r07-an-item-is-not-sent-twice-in-one-session)).
16. One hint line may follow. The order is: `setupHint()`, then the warnings (`driftNote()`, `missNote()`), then a tip (`src/cli/tips.ts` `tipFor()`). The warnings ignore `tips: false`. The drift warning shows on every second prompt. The others show once per session ([R28](../02-business-rules.md#r28-one-tip-per-session), [R29](../02-business-rules.md#r29-setup-hint-until-setup-is-done)).
17. `writeOutput()` in the host adapter sends the text as `additionalContext` to the model. The user gets a short `systemMessage` from `humanize()`. Then `save()` marks the items as sent.

The agent can also pull docs and code with `gabriel_search` and `gabriel_read` ([Pull tools](../../../user/HOSTS.md#pull-tools-mcp)).

## Diagram

Caption: the steps one prompt takes, from the hook to the text the model and the user get.

```mermaid
flowchart TD
  A["UserPromptSubmit: brain.ts hook"] --> B["readInput: hosts/claude.ts"]
  B --> P{"pin command?"}
  P -- yes --> Q["brain.ts pinNote: note only"]
  P -- no --> C{"slash, short or harness prompt?"}
  C -- yes --> H["brain.ts setupHint or tips.ts tipFor"]
  C -- no --> D["gather: brain.ts"]
  D --> E["searchFull: embed.ts getEmbedder"]
  E --> I["rules.ts rank: rules block"]
  D --> G["history.ts append (redacted)"]
  D --> J["map/search.ts searchAll, pin, 11 s limit"]
  J --> R["rerank.ts rerankMap: only with rerankModel"]
  R --> K["map/format.ts format: map block"]
  D --> L["history.ts searchHistory: 2 max"]
  I --> M["brain.ts capText and dedupe"]
  K --> M
  L --> M
  M --> N["hosts/claude.ts writeOutput"]
  N --> O["Model gets additionalContext, user gets systemMessage"]
```

## Rules and states

- Rules: [02-business-rules.md](../02-business-rules.md), R01 to R03, R07 to R13, R34 to R36.
- Map states and learned links: [doc-set map](../03-state-machines.md#doc-set-map), [learned link](../03-state-machines.md#learned-link), [R23](../02-business-rules.md#r23-a-learned-link-needs-two-confirmations-and-fades), [R24](../02-business-rules.md#r24-learned-links-never-start-a-search).

## Result

- The model gets the rules, map block and earlier prompts for this turn. The user sees a short list in `systemMessage`.
- The prompt is saved in `<data>/history/`. Sent items go to `<data>/seen/<session>.json`. A pin command writes `<data>/seen/<session>.pin`.
- Nothing is written to the rules folder or the docs.
- Check: `node src/brain.ts context "<prompt>"` prints the same text as plain text.
