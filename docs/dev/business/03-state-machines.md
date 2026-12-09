# 03 State machines

Two things have real states in the code: a doc set's map, and a learned link. The rules that move them are in [02-business-rules.md](02-business-rules.md).

## Doc-set map

A doc set is a project in `projects.json`. Its map lives in `mk.db`, with one set of rows per doc set.

| State | Meaning | How to see it |
|---|---|---|
| Missing | No rows for this doc set yet. | `brain.ts mk-status` says "no map". |
| Building | A build is running. A background build holds `mk.lock`, which names its doc set. | Lock file younger than 10 minutes. |
| Ready | Rows match the current docs, graph, format and model. | `mk-status` says "ok". |
| Stale | Rows exist, but a source changed. The old rows still serve. | `mk-status` says "STALE". |

Caption: the states of a doc set's map, from Missing to Ready, and what turns it Stale.

```mermaid
stateDiagram-v2
  [*] --> Missing
  Missing --> Building : build-mk runs (setup, add-docs, update, retrain)
  Building --> Ready : integrate commits the new rows (R17)
  Building --> Missing : build fails and no old rows exist
  Building --> Stale : build fails and old rows stay (R17)
  Ready --> Stale : a doc, the graph, the format or the model changed (R16)
  Stale --> Building : background check starts a build (R18) or update runs
```

Notes:

- A lock older than 10 minutes counts as no lock. A new build may then start ([R18](02-business-rules.md#r18-background-builds-one-at-a-time-checked-each-minute)).
- The background check is not a state. It runs at most once a minute and only starts a build from Stale.
- A set whose graph file is missing is skipped by the background check. Other sets are built on request ([R19](02-business-rules.md#r19-new-doc-folders-join-only-when-they-hold-files), [R22](02-business-rules.md#r22-add-docs-refuses-a-used-name-or-a-huge-folder)).

## Learned link

A learned link joins a doc or code neuron to a code neuron. It is made when a file is opened or edited after a map was shown ([W05](workflows/W05-learning-from-use.md)). Its weight grows with each confirmation and fades with time. It is removed when it is too weak or a neuron is gone.

| State | Meaning | Used in search? |
|---|---|---|
| New | Confirmed once (`n` = 1). | No, needs 2 ([R23](02-business-rules.md#r23-a-learned-link-needs-two-confirmations-and-fades)). |
| Confirmed | Confirmed at least twice. Its weight halves every 45 days. | Yes, only to spread ([R24](02-business-rules.md#r24-learned-links-never-start-a-search)). |
| Faded | Weight under 0.02. | No. Removed at the next map build. |
| Removed | Gone from `learn`. | Not stored. |

Caption: the states of a learned link, from New to Confirmed, then Faded and Removed.

```mermaid
stateDiagram-v2
  [*] --> New : file touched after a map (R25)
  New --> Confirmed : touched again on the same neuron pair, n >= 2
  Confirmed --> Confirmed : touched again, weight moves toward 1
  New --> Faded : weight under 0.02 with time
  Confirmed --> Faded : weight under 0.02 with time
  Faded --> Removed : next map build (integrate)
  Confirmed --> Removed : a neuron is gone at the next map build
  Removed --> [*]
```

Notes:

- A New or Confirmed link is kept only while its neurons exist (`integrate()`).
- `brain.ts learn-show` lists the strongest links with their faded weight. `brain.ts learn-reset [name]` removes all of them, or only one doc set's links.
