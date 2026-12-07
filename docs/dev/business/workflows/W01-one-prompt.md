# W01 One prompt

## Trigger

The user sends a prompt in a host with the gabriel hook. In Claude Code: `UserPromptSubmit` in `hooks/hooks.json` runs `node src/brain.ts hook --no-map`. With `--no-map`, step 7 adds no map: the agent pulls it with `gabriel_search`. When the working folder belongs to a doc set (`cwdProject()`) and no pin is set, the hook adds one line that names the set for `gabriel_search`. The hook also routes the prompt and saves the result for the `PreToolUse` gate (`src/cli/gate.ts`). `/gabriel <question>` still adds it.

## Steps

1. The host sends the prompt JSON on stdin. `src/hosts/claude.ts` `readInput` (via `readCommon`) reads the prompt, session id, folder and transcript path.
2. `src/brain.ts` `hook()` first checks for a pin command (`gabriel use ...`). It answers with a note and stops ([R35](../02-business-rules.md#r35-session-pin)). Then a slash command, a prompt under 4 words or a harness message gets no context, only the setup hint or a tip ([R02](../02-business-rules.md#r02-short-and-slash-prompts-get-no-context)).
3. `gather()` calls `searchFull()`. When the model loads, it embeds the prompt (`src/core/embed.ts` `getEmbedder`, 9 s limit), also when the rule vectors are missing (just after a model change). The map and the history search use this vector. It scores the rules graph by words and synonyms (`src/core/rules.ts` `wordScores`) and, when the rule vectors match the model, by meaning. When every rule node is `inContext`, it skips the scoring, because `rank()` drops those nodes. `src/learn/graphdb.ts` `lexical()` fills free history slots with exact rare words.
4. `src/learn/history.ts` `append()` saves the prompt, redacted. See [R06](../02-business-rules.md#r06-prompt-history-hides-secrets-and-has-a-size-cap).
5. `gather()` starts two background checks: `refreshInBackground()` (embed new rules) and `refreshMapInBackground()` (rebuild a stale map). See [W04](W04-update-and-auto-add.md).
6. Rules block: `src/core/rules.ts` `rank()` keeps at most 6 rules. `src/brain.ts` `format()` cuts the block at 2400 characters. See [R03](../02-business-rules.md#r03-rules-block-at-most-6-rules-and-2400-characters).
7. Map block: `src/brain.ts` `mapFor()` calls `src/map/search.ts` `searchAll()` (with the session pin, if any). `search()` then sets each code line's line from the set's repo folder (`src/map/repo.ts` `exactLines()`, [R36](../02-business-rules.md#r36-exact-code-lines)). When `rerankModel` is set, `src/learn/rerank.ts` `rerankMap()` rescores the code pool in the time left; on any problem it keeps the list. `mk.remember()` stores the search seeds for learning. Then `format()`. It skips the search after 11 s. See [R08](../02-business-rules.md#r08-map-block-at-most-6-doc-hits-and-6-code-hits-2200-characters), [R09](../02-business-rules.md#r09-one-doc-set-leads-a-close-second-gets-a-short-block) and [R34](../02-business-rules.md#r34-two-links-away-code-names).
8. Similar earlier prompts: `src/learn/history.ts` `searchHistory()` (at most 2, score 0.60 or more), then `formatHistory()`.
9. `capText()` cuts the text to the host limit (none for Claude, 9000 for Codex).
10. `dedupe()` drops items already sent in this session. See [R07](../02-business-rules.md#r07-an-item-is-not-sent-twice-in-one-session).
11. One hint line may be added, in this order (the drift warning on every 2nd prompt, the others once per session): the setup hint (`src/brain.ts` `setupHint()`), the warnings (`driftNote()`, `missNote()`; they ignore `tips: false`), then a tip (`src/cli/tips.ts` `tipFor()`). See [R28](../02-business-rules.md#r28-one-tip-per-session) and [R29](../02-business-rules.md#r29-setup-hint-until-setup-is-done).
12. `writeOutput()` sends the text to the model (`additionalContext`) and a short view to the user (`systemMessage`, from `humanize()`). The pin line, when set, starts every user note ([R35](../02-business-rules.md#r35-session-pin)). Then `dedupe()`'s `save()` runs.

The agent can also pull docs and code on demand with `gabriel_search` and `gabriel_read`.
See [Pull tools](../../../user/HOSTS.md#pull-tools-mcp).

## Diagram

Caption: the steps one prompt takes, from the hook to the text the model and the user get.

```mermaid
flowchart TD
  A["UserPromptSubmit: brain.ts hook"] --> B["readInput: hosts/claude.ts"]
  B --> P{"pin command?"}
  P -- yes --> Q["brain.ts pinNote: note only"]
  P -- no --> C{"slash, under 4 words, or harness message?"}
  C -- yes --> H["brain.ts setupHint or tips.ts tipFor"]
  C -- no --> D["gather: brain.ts"]
  D --> E["searchFull"]
  E --> F["embed.ts getEmbedder: prompt vector (local only)"]
  E --> S{"every rule inContext?"}
  S -- no --> I["rules.ts wordScores and rank: 6 rules max"]
  S -- yes --> I2["no rules block"]
  D --> G["history.ts append (redacted)"]
  D --> J["mk.ts searchAll: map search, pin, 11 s limit"]
  J --> R["rerank.ts rerankMap: only with rerankModel"]
  R --> K["mk.ts format: map block, 2200 chars"]
  D --> L["history.ts searchHistory: 2 max"]
  I --> M["brain.ts capText, dedupe"]
  K --> M
  L --> M
  M --> N["hosts/claude.ts writeOutput"]
  N --> O["Model gets additionalContext, user gets systemMessage"]
```

## Rules and states

- Limits and gates: [02-business-rules.md](../02-business-rules.md) R01, R02, R03, R07 to R13, R34, R35.
- Map states and learned links: [03-state-machines.md](../03-state-machines.md#doc-set-map), [R23](../02-business-rules.md#r23-a-learned-link-needs-two-confirmations-and-fades), [R24](../02-business-rules.md#r24-learned-links-never-start-a-search).

## Result

- The model gets the rules, map block and earlier prompts for this turn. The user sees a short list in `systemMessage`.
- The prompt is saved in `<data>/history/`. Sent items go to `<data>/seen/<session>.json`; a pin command writes `<data>/seen/<session>.pin` instead.
- Nothing is written to the rules folder or the docs.
- Check: `node src/brain.ts context "<prompt>"` prints the same text as plain text.
