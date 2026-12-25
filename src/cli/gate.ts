// PreToolUse gate: "Project facts: ask gabriel first", enforced.
// hook --no-map writes <data>/seen/<session>.ask for each ordinary prompt (markAsk). `brain.ts gate` reads it on each tool call:
//   - a gabriel tool: state "done", nothing printed;
//   - the first file search of the prompt (Grep, Glob, Read, Agent/Task, or a shell search): the prompt hook already routed
//     the prompt with the meaning model (gather() in brain.ts, field "related"). A doc set: deny once, the reason names the set.
//     None: allow, with one warning to the model. Words alone cannot tell "job interview tips" from a project question.
// Every later tool call of the same prompt passes. Any error passes (fail open): the gate must never stop work by its own fault.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as paths from '../core/paths.ts';

type Ask = { prompt: string; cwd: string; related: string; state: 'open' | 'done' | 'blocked' | 'warned'; t: number };
type GateInput = { session_id?: string; cwd?: string; tool_name?: string; tool_input?: Record<string, unknown> };

const askFile = (sid: string) => path.join(paths.dataDir(), 'seen', sid + '.ask');
const okSid = (sid: string | undefined): sid is string => !!sid && /^[\w-]+$/.test(sid);
const SEARCH_TOOLS = new Set(['Grep', 'Glob', 'Read', 'Agent', 'Task']);
const SHELL_TOOLS = new Set(['Bash', 'PowerShell']);
// a shell command that reads or searches files; a build, test or git status is not one
const SHELL_SEARCH = /(^|[\s;|&(])(grep|rg|findstr|cat|type|head|tail|Select-String|sls|Get-Content|gc|Get-ChildItem|gci|ls|dir|find|git\s+(show|log|grep|blame|diff))(\s|$)/i;

// The prompt hook: an ordinary prompt opens the gate with its doc set ('' = not related); prompt '' removes the gate.
function markAsk(sid: string, prompt: string, cwd: string, related = '') {
  if (!okSid(sid)) return;
  try {
    if (!prompt) { fs.rmSync(askFile(sid), { force: true }); return; }
    fs.mkdirSync(path.dirname(askFile(sid)), { recursive: true });
    fs.writeFileSync(askFile(sid), JSON.stringify({ prompt, cwd, related, state: 'open', t: Date.now() } satisfies Ask));
  } catch { /* the gate is optional */ }
}

// Paths that are never project code: host rule/config folders, the plugin and its data.
function outsideProject(p: unknown, cwd: string) {
  if (typeof p !== 'string' || !p) return false;
  const target = paths.pathKey(path.resolve(cwd, p));
  const home = os.homedir();
  return [paths.rulesHome(), path.join(home, '.claude'), path.join(home, '.codex'), path.join(home, '.gemini'), paths.pluginRoot(), paths.dataDir()].some((d) => {
    const rel = path.relative(paths.pathKey(d), target);
    return rel !== '..' && !rel.startsWith('..' + path.sep) && !path.isAbsolute(rel);
  });
}

function isSearch(tool: string, input: Record<string, unknown>, cwd: string) {
  if (SHELL_TOOLS.has(tool)) return typeof input.command === 'string' && SHELL_SEARCH.test(input.command);
  if (!SEARCH_TOOLS.has(tool)) return false;
  return !outsideProject(input.file_path ?? input.path, cwd);
}

// The hook output for one tool call, or null (print nothing).
function gate(raw: string): Record<string, unknown> | null {
  let inp: GateInput;
  try { inp = JSON.parse(raw) as GateInput; } catch { return null; }
  const sid = inp.session_id, tool = inp.tool_name ?? '';
  if (!okSid(sid)) return null;
  let ask: Ask;
  try { ask = JSON.parse(fs.readFileSync(askFile(sid), 'utf8')) as Ask; } catch { return null; }
  if (ask.state !== 'open') return null;
  const save = (state: Ask['state']) => { try { fs.writeFileSync(askFile(sid), JSON.stringify({ ...ask, state })); } catch { /* fail open */ } };
  if (/^mcp__(plugin_gabriel_\w+|gabriel)__/.test(tool)) { save('done'); return null; }   // Claude plugin name, or Codex's mcp__gabriel__<tool>
  if (!isSearch(tool, inp.tool_input ?? {}, inp.cwd || ask.cwd || process.cwd())) return null;
  const set = ask.related;
  if (set) {
    save('blocked');
    return { hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'deny',
      permissionDecisionReason: `gabriel: this question is about ${set}. Call gabriel_search (project "${set}") first, read 1 to 3 items with gabriel_read, then search files only for what gabriel lacks.` } };
  }
  save('warned');
  return { hookSpecificOutput: { hookEventName: 'PreToolUse',
    additionalContext: 'gabriel was not called for this prompt. If it concerns project code, docs or business rules, call gabriel_search first.' } };
}

export { markAsk, gate };
