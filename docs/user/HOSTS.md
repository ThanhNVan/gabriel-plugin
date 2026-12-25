# Hosts

Gabriel works with several AI coding agents. The engine is the same for all of them. A small adapter for each host reads the host's input and writes the host's output.

Key ideas:
- Claude Code is the main host. It needs only the plugin.
- Codex CLI and Gemini CLI get hooks, written by setup with `--apply`.
- Copilot and other tools need a manual step.
- Every host shares one data folder.
- Remove a host's hooks with `--remove-host`.

## Which host does what

| Host | How you connect it | Rules it reads | Setup writes |
|---|---|---|---|
| Claude Code | Plugin: `/plugin install gabriel@gabriel` | `~/.claude`: `CLAUDE.md` and memory notes | Nothing. The plugin ships its own hooks. |
| Codex CLI | `setup.ts --host codex --apply` | `CODEX_HOME` or `~/.codex`: `AGENTS.md` | `hooks.json` in that folder |
| Gemini CLI | `setup.ts --host gemini --apply` | `~/.gemini`: `GEMINI.md` | `settings.json` in that folder |
| GitHub Copilot | `setup.ts --host copilot` prints two lines for its instructions | `COPILOT_HOME` or `~/.copilot`: `copilot-instructions.md` | Nothing |
| Any other tool | Call `brain.ts context "<prompt>"` | `GABRIEL_RULES_HOME`, `BRAIN_HOME`, or `~/.claude` | Nothing |

Pick a host with `--host <name>`, or set the environment variable `GABRIEL_HOST`. With neither, gabriel uses `claude`.

Run `node "<plugin folder>/src/setup.ts" --host <name>` to see the config for a host. Nothing is written. Add `--apply` to write it.

The data folder is shared by all hosts. See [PRIVACY](PRIVACY.md).

## Claude Code

Install it as a plugin, as the [README](../../README.md) shows. The plugin's hooks are in `hooks/hooks.json`.

- The `UserPromptSubmit` hook adds the matching rules. It also adds one line that tells Claude to call `gabriel_search` first, naming the doc set the prompt matches, or the folder's set. Both this line and the gate name the same set.
- The `PreToolUse` hook is the gate. When a prompt is about a doc set, the first file search (`Grep`, `Glob`, `Read`, `Agent`, or a shell search such as `git show`) is denied once. The reason tells Claude to call `gabriel_search` first.
- When the prompt is not about a doc set, the tool runs and Claude gets one warning.
- Reads in `~/.claude`, `~/.codex`, `~/.gemini`, the plugin and its data folder are never stopped.

Claude gets docs and code through the MCP tools `gabriel_search` and `gabriel_read`. Gabriel learns from the items Claude reads with `gabriel_read`. Type `/gabriel <question>` to see the map in the chat.

To remove it, uninstall the plugin in Claude Code.

## Codex CLI

Codex keeps its hooks in `~/.codex/hooks.json`. If `CODEX_HOME` is set, the file is in that folder.

Install:

```
node "<plugin folder>/src/setup.ts" --host codex
node "<plugin folder>/src/setup.ts" --host codex --apply
```

`--apply` adds two hook groups and keeps your other hooks and settings:

- `UserPromptSubmit` runs `brain.ts hook --no-map --host codex`. Timeout 60 seconds. The map comes through MCP, not the hook.
- `PreToolUse` runs `brain.ts gate --host codex` for `Bash` and `mcp__gabriel__.*`. Timeout 10 seconds. It works like the Claude Code gate. A shell search on a project question waits for `gabriel_search`.
- Codex has no `PostToolUse` hook. It learns through `gabriel_read`. An update removes an old `touched` hook.

Setup also prints the MCP lines for `~/.codex/config.toml`. Add them to that file.

Before it writes, setup saves `hooks.json.gabriel-backup-<time>`. A second `--apply` adds nothing. If the file is not valid JSON, setup changes nothing.

Remove:

```
node "<plugin folder>/src/setup.ts" --remove-host codex --apply
```

This removes only gabriel's hooks, and it makes a backup first.

Limits:

- Codex caps hook output. Gabriel cuts its block at 9,000 characters.
- `AGENTS.md` is loaded every session. Gabriel never repeats those rules.

## Gemini CLI

Gemini keeps its settings in `~/.gemini/settings.json`. Other settings in that file are kept.

Install:

```
node "<plugin folder>/src/setup.ts" --host gemini --apply
```

`--apply` adds two hooks under `"hooks"`:

- `BeforeAgent` runs `brain.ts hook --host gemini`. Timeout 60000 ms.
- `AfterTool` runs `brain.ts touched --host gemini`. Timeout 5000 ms. Its matcher is `write_file|replace|read_file`.

Setup makes a backup first, as for Codex. It never adds a second copy.

Remove:

```
node "<plugin folder>/src/setup.ts" --remove-host gemini --apply
```

Limits:

- The hook sends the rules to Gemini. You do not see which rules were added.
- A file path comes from `file_path`, `absolute_path` or `path` in the tool input. A relative path is made absolute from the working folder.
- The tool names in the matcher are a best guess. Check them in your Gemini CLI version.

## GitHub Copilot

Copilot does not show the output of the prompt hook. So gabriel cannot add the map to each prompt.

Instead, Copilot runs gabriel itself. Its instructions file tells it to run:

```
node "<plugin folder>/src/setup.ts" --host copilot
```

This prints the lines to add. Add them to `~/.copilot/copilot-instructions.md`, or to the same file in a repo. Start a new Copilot session after the edit.

Limits:

- Copilot decides when to run gabriel, so it may skip it.
- Learning from opened files works only after a map was shown in the same session. Copilot does not pass a session to gabriel, so this learning is limited.
- To remove it, delete the lines from the instructions file.

## Any other tool

Call `context` and put the text in your prompt:

```
node "<plugin folder>/src/brain.ts" context "<your prompt>" --host generic
node "<plugin folder>/src/brain.ts" context "<your prompt>" --host generic --session <session id>
```

- It prints plain text: the same block the hooks send. It prints nothing for short prompts and slash commands.
- The rules come from `GABRIEL_RULES_HOME`. If that is not set, it uses `BRAIN_HOME`, then `~/.claude`.
- No rule file counts as loaded already, so all your rules can come back.
- With `--session`, the same item is not printed again in that session. Use the same session id for each prompt in one chat.

Limits: your tool must add the text itself. Without `--session`, every prompt shows the rules again.

## Pull tools (MCP)

Claude Code starts the MCP server from the plugin's `.mcp.json`. For Codex or Gemini, run `setup.ts --host codex` or `setup.ts --host gemini`, then add the printed MCP lines to the named config file.

Any tool can use the command-line fallback:

```
node src/brain.ts context "<query>" --project <set>
node src/brain.ts read <set>#<id>
```

## Shared data

All hosts share one data folder. See [PRIVACY](PRIVACY.md).

- Each host has its own rules graph file: `graph.json` for Claude Code, `graph.codex.json` for Codex CLI, `graph.gemini.json` for Gemini CLI, and `graph.generic.json` for `context`.
- The doc maps are shared. So are the prompt history and the list of similar earlier prompts. A prompt sent in one host can show up in another host's similar prompts.

## Tests

`npm test` runs the host tests. They use temporary folders, not your real host folders.
