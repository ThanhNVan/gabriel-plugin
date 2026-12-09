# Privacy

This page says what gabriel stores, where, and what it sends.

Key ideas:
- Your docs, rules and prompt history stay on your machine.
- Setup downloads npm packages and one meaning model, once.
- After setup, gabriel makes no network calls.
- Claude Code still sends your prompts to Claude, as it always does.
- Prompt history is redacted by patterns. Patterns can miss a secret.
- Forget prompts, learned links or mistakes with the commands below.

## Short version

- Your docs, rules and prompt history stay on your machine.
- Setup downloads two things once: npm packages and one meaning model.
- Setup can also download helper skills and stack docs, but only if you say yes.
- After setup, gabriel makes no network calls.
- Claude Code still sends your prompts, and the text gabriel adds, to Claude. That is how Claude Code works, not part of gabriel.

## What is downloaded, and when

| When | What | From |
|---|---|---|
| `/plugin install` | The plugin files | The marketplace you added. |
| Setup, step 2 | npm packages, including `@huggingface/transformers`, from the lock file | The npm registry. |
| Setup, step 5 | One meaning model, `Xenova/all-MiniLM-L6-v2` (about 23 MB) | The model host. |
| First-run onboarding, only if you say yes | Helper skills and public docs for your stack, saved in `docs/stack/`. The list is shown first. | The sources you approve. |
| `/gabriel:update --stack`, only if you say yes | The same stack docs again. | The same sources. |

- Setup can run with `--skip-model`. Then no model is downloaded, and gabriel works in words-only mode.
- If the model download fails, setup retries 3 times, after 5, 15 and 45 seconds. It then continues in words-only mode.
- The hook never downloads anything. It uses the model only if it is already on disk.
- Setup step 6 looks at the old folder `~/.claude/brain`. It copies data only with `--yes`, and it never changes the old folder.

## What is stored, and where

Everything is in one data folder, `~/.gabriel`. Older installs keep `~/.claude/gabriel-data`, which gabriel uses while it exists. Set `GABRIEL_DATA` to use another folder.

| Path | What it holds | Private text? |
|---|---|---|
| `docs/<name>/` | Copies of your files, if you put them there. | Yes. These are your docs. |
| `projects.json` | Names and paths of your doc sets. | Paths only. |
| `mk.db` | The map: text chunks from your docs, code names, links, the files you opened after a map, the last prompt of each session, and the mistakes table. | Yes. It holds chunks of your docs and redacted prompts. |
| `vectors.json` | Meaning numbers for rules and prompts. | Numbers only, but they come from your text. |
| `graph.json` (and `graph.codex.json`, `graph.gemini.json`, `graph.generic.json`) | The rules graph: the text of your rules and memory notes, one file per host. | Yes. |
| `history/*.jsonl` | Your prompts, one file per month and machine. | Yes, redacted. |
| `history/graph.db` | Word links built from your prompts. | Yes, in word form. |
| `seen/` | Which items were sent in each session, and the session's pinned doc sets (`<session>.pin`). Removed after 7 days. | Item text and names. |
| `tip-index` | The number of the next tip. | No. |
| `onboarding.json` | Which first-run steps are done or skipped, the folders picked, and the date. | Folder paths only. |
| `docs-add.lock` | Stops a second background update for 10 minutes. | No. |
| `debug.log` | Only with `GABRIEL_DEBUG=1`: one line per caught error. It starts again past 1 MB. | Error text. It can hold file paths. |
| `sets/<name>/` | Files you add yourself: ranking weights, questions, eval cases. Older installs used `private/<name>`. | Yes, if you add private text. |
| `sets/<name>/notes/EVAL-MK.md` | The eval report from `--report`. | Yes. It repeats your questions. |
| `sets/<name>/learned-*-questions.json` | Questions learned from repeated mistakes (`learn-dq`). | Yes. They are redacted prompts. |
| `sets/<name>/rank.json`, `code-rank.json`, `*.prev.json` | Ranking weights. | Numbers only, but they come from your prompts. |
| `dq.<name>.bin`, `dq.<name>.idx.json` (and `dqc.` for code), `mem.<name>.bin`, `mem.<name>.idx.json` | The question index (`build-dq`) and the mistake memory (`build-memory`) of one set. | Numbers and keys only. The numbers come from your questions and prompts. |
| `models/` | The meaning model. | No. |

The plugin folder holds code only. It holds no data, and a plugin update replaces it.

Your rules come from the rules folder of each host. Claude Code reads `~/.claude`. Codex CLI reads `CODEX_HOME` or `~/.codex`. Gemini CLI reads `~/.gemini`. Gabriel reads these folders and never writes to them, except for the host config files below.

Setup for Codex CLI and Gemini CLI writes one file each: `~/.codex/hooks.json` and `~/.gemini/settings.json`. It writes only with `--apply`, and it saves a backup first. `--remove-host` removes only gabriel's entries. See [HOSTS](HOSTS.md).

## What never leaves the machine

After setup, gabriel does not send your prompts, docs, rules, history or map anywhere. The hook reads the data folder and prints text to the host. The meaning model runs locally.

## Prompt history: what is saved

- Each prompt that reaches the search is saved to `history/`. A prompt must have 4 or more words and must not start with `/`. Automated messages from the host are not saved.
- Before saving, the text is cut by patterns:
  - JWT-like tokens (`eyJ...`) and `Bearer` tokens are replaced with `[hidden]`.
  - Strings that start with `sk-` and have 16 or more characters after it are replaced.
  - Text after a name that contains `key`, `token`, `secret`, `password`, `passwd`, `pwd`, `license` or `licence`, then `:` or `=`, is replaced.
  - Long mixed letter-and-digit strings (24 or more characters) are replaced, unless they look like paths or URLs.
- Prompts longer than 8000 characters are cut.
- The working folder and the time are saved with each prompt.

Limit: redaction works by patterns only. An unusual secret can slip through. Check the files in `history/` if you paste secrets into prompts. Remove one prompt with:

```
node "<plugin folder>/src/brain.ts" forget "<text of the prompt>"
```

## Deleting everything

1. Uninstall the plugin in Claude Code.
2. Delete the data folder, `~/.gabriel`. On older installs, delete `~/.claude/gabriel-data`. Or delete the folder set in `GABRIEL_DATA`.
3. For Codex CLI or Gemini CLI, first run `setup.ts --remove-host codex --apply` or `--remove-host gemini --apply`. This removes the hooks from the host's file.

That removes the map, the history, the model, the seen state and your private files.

To forget only the learned links, run `node "<plugin folder>/src/brain.ts" learn-reset [name]`. A name clears one doc set. No name clears all. To forget only prompt history, delete the `history/` folder.

To forget what gabriel learned from mistakes, run `node "<plugin folder>/src/brain.ts" mistakes --forget [--project <name>]`. It deletes the mistake rows, the mistake memory files, the learned question files, and the ranking files that were trained with mistakes.

## For contributors: the privacy scan

Before you publish a change, run `npm run privacy`. It checks every publishable file for:

- email addresses,
- IP addresses,
- secret-like lines (an API key or password assignment, or a private key header),
- user folder paths (a Windows `Users` path, or `/Users/<name>` or `/home/<name>`),
- owner words, read from `<data folder>/sets/privacy-words.txt`.

If the word list is missing, the owner word check is skipped, and the scan says so. `npm run prepack` runs the scan with `--release`, which fails when the word list is missing.

The scan prints the file, the line and the kind of match. It never prints the matched value. It skips `private/`, `private-data/`, `work/` and `node_modules`, which `.gitignore` keeps out of git. So the scan does not prove that the local learning stores are free of secrets. `test/test-privacy-learn.ts` checks redaction for those stores.
