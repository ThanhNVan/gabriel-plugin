# Tuning the meaning model (optional)

This step teaches the small meaning model your own words. It learns from your eval questions and your doc sections. It is optional. Gabriel works well without it.

Key ideas:
- Tuning runs on your PC. The optional class description step sends source code to Codex.
- It needs Python 3.10 or newer, and at least 50 training pairs.
- The held-out questions come from doc files the model never saw.
- A tuned model is kept only when the scores pass the keep rule. Otherwise it rolls back.
- `--rollback` returns to the default model.

## What it does

1. Makes training pairs. Each eval question is paired with the doc section that answers it. Code names add pairs too. With `--doc-q`, the doc questions of the set add pairs too. A pair equal to an eval question is dropped.
   The skip list also includes questions in `*-do-not-train.json` files. It ignores case and extra whitespace.
2. Trains the model on those pairs. The device is picked automatically: an Intel GPU (`xpu`), then `cuda`, then the CPU.
3. Exports the model to ONNX, then makes it smaller (8-bit).
4. Scores the old model and the new one on a copy of your data.
5. Keeps the new model only if it passes the keep rule. Otherwise it rolls back.

The step prints one line when each stage starts and when it ends, for example `[##----] 40% step 3/5 export ONNX`. It stops at the first failure.

## Class descriptions (optional)

The file `~/.gabriel/sets/<name>/code-desc.json` holds a description for each code label. The map and the training pairs put each description before the code body.

```
node src/tune/code-desc.ts --project <name>
```

This command sends source code to Codex. Use `--dry-run` to see the first prompt. Rebuild the map after you generate descriptions: `node src/brain.ts build-mk <name>`.

## What you need

- Python 3.10 or newer.
- A CPU build of torch, from the CPU index. The default build is much bigger.
- The packages in `src/tune/requirements.txt`.
- At least 50 reviewed eval questions in one or more projects. See [EVAL](EVAL.md).

Set up the packages once:

```
node src/setup.ts --tune
```

This is the only setup step that installs the Python packages. It finds Python, makes a venv in your data folder (`tune-venv`), and installs the packages. Add `--dry-run` to see the steps first. At the end it prints `install size: <n> MB`.

Manual steps, if you want them:

```
python -m venv <venv>
<venv>\Scripts\python -m pip install torch --index-url https://download.pytorch.org/whl/cpu
<venv>\Scripts\python -m pip install -r src\tune\requirements.txt
```

## Run it

```
node src/tune/tune.ts --yes
```

Without `--venv`, the run picks a venv and prints it as `venv: ...`. It checks each `tune-venv*` folder in your data folder, in reverse name order. It takes the first one whose torch sees a GPU. If none does, it uses `tune-venv` (the CPU build). If that is missing, the run stops and tells you to run `node src/setup.ts --tune`.

- `--venv <dir>` chooses a venv yourself.
- `--projects a,b` trains and scores only those sets. The default is every set with eval cases.

For an Intel GPU, make one more venv, named `tune-venv-xpu`, with the index `https://download.pytorch.org/whl/xpu` instead of the CPU index. Check it with `<venv>\Scripts\python -c "import torch; print(torch.xpu.is_available())"`. It must print `True`. The log then shows `device: xpu`.

You can also run `/gabriel:tune-embeddings` in Claude Code.

## Why 50 or more reviewed cases

Fewer cases give a noisy score. A few lucky answers can flip the result. The export refuses to train with fewer than 50 pairs.

## Why split by file

The held-out questions must be about doc files the model never saw in training. Otherwise the score is too kind. The split is fixed by a seed (default 42). About 20% of the doc files go to the held-out set. Each file is on one side only.

## The keep rule

The tuned model is kept only when all of these hold:

- The held-out total goes up. It must be strictly higher.
- No project's held-out score falls by more than 1.
- The full strict score is not lower.
- The quiet score (unrelated questions) is not lower.
- The code total is not lower. It counts the `eval-cases-exact.json`, `eval-cases-chain.json`, `eval-cases-scenario.json` and `eval-cases-written.json` files. With none, it prints `no exact/chain cases: code score skipped`.

A run prints a before and after table, and the reason when it rolls back. `--force` keeps the tuned model even when the rule fails. It prints the numbers that failed.

## Scores run on a copy

A model change re-embeds every map. So the run copies the maps, the vectors and the private files into a work folder. It builds the maps and scores them there. Your real maps stay as they are until the decision. Files are linked, not copied, where the disk allows it.

## Keep and rollback

- Keep: the model is copied to `models/local/gabriel-tuned` in the data folder. `projects.json` gets `"embedModel": "local/gabriel-tuned"`. The next prompt rebuilds each map once, in the background. The question index is rebuilt now.
- Roll back after a bad score: the new model folder is removed. `projects.json` is not changed.
- `--rollback` removes `embedModel` from `projects.json`. The next prompt rebuilds each map once with the default model. Back up the tuned folder before you tune again, because a rollback removes it.

A run refuses to start while `projects.json` still sets `embedModel`. Run `--rollback` first.

## Privacy

- The pairs, the scores and the model stay in your data folder.
- Nothing is sent to a server. There is no telemetry.
- The network is used only by pip (the packages) and by the base model download.

## Limits

- Training learns from your eval questions and your class names. Write the questions in your own words.
- The map and the training pairs both use only the first 300 characters of each chunk, plus its heading. So the training matches the map.
- Training on a CPU can take a long time. The time depends on the number of pairs and your CPU.
