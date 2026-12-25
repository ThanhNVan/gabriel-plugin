// Tests for the PreToolUse gate (src/cli/gate.ts, `brain.ts gate`): a related prompt blocks the first file search once,
// an unrelated prompt only warns, a gabriel call first means no block, other tools and ~/.claude reads pass. Temp folders only.
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gate-test-'));
process.on('exit', () => { fs.rmSync(tmp, { recursive: true, force: true }); });
const home = path.join(tmp, 'home'), root = path.join(tmp, 'docs'), repo = path.join(tmp, 'repo'), DATA = path.join(tmp, 'data');
process.env.BRAIN_HOME = home; process.env.GABRIEL_DATA = DATA; process.env.GABRIEL_NO_DOWNLOAD = '1';
const write = (f: string, t: string) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); };
write(path.join(DATA, 'projects.json'), JSON.stringify({ version: 1, projects: [{ name: 'alpha', label: 'Alpha', root, graph: 'graphify-out/graph.json', repo, aliases: ['alpha'] }] }));
write(path.join(root, 'orders.md'), ['# Orders', '', '## Saving', '', 'The `OrderHandler` saves a new order and raises OrderCreated.', ''].join('\n'));
write(path.join(root, 'filler.md'), ['# Filler', '', ...Array.from({ length: 120 }, (_, i) => `Filler note ${i} about subject${i} and gadget${i}.\n`)].join('\n'));
write(path.join(repo, 'Shop', 'OrderHandler.cs'), 'public class OrderHandler { }\n');
write(path.join(root, 'graphify-out', 'graph.json'), JSON.stringify({ nodes: [
  { id: 'h', label: 'OrderHandler', source_file: 'Shop/OrderHandler.cs', source_location: 'L1', community: 1, community_name: 'Shop' },
  ...Array.from({ length: 200 }, (_, i) => ({ id: 'x' + String(i), label: 'Thing' + String(i), source_file: `Shared/Thing${i}.cs`, source_location: 'L1', community: 2, community_name: 'Shared' })),
], links: [] }));
const mk = await import('../src/map/mk.ts');
await mk.build(home, { root, project: 'alpha', noEmbed: true });

const BRAIN = path.join(import.meta.dirname, '..', 'src', 'brain.ts');
const node = (args: string[], input: unknown) => spawnSync(process.execPath, [BRAIN, ...args], { input: JSON.stringify(input), env: process.env, encoding: 'utf8', timeout: 120000 });
const prompt = (text: string, sid: string) => node(['hook', '--no-map'], { prompt: text, session_id: sid, cwd: tmp });
type Out = { hookSpecificOutput?: { permissionDecision?: string; permissionDecisionReason?: string; additionalContext?: string } };
const gate = (sid: string, tool_name: string, tool_input: Record<string, unknown> = { pattern: 'x' }, cwd = tmp): Out => {
  const r = node(['gate'], { session_id: sid, cwd, hook_event_name: 'PreToolUse', tool_name, tool_input });
  assert.strictEqual(r.status, 0, r.stderr);
  return r.stdout.trim() ? JSON.parse(r.stdout) as Out : {};
};
const related = 'how does the OrderHandler save a new order';

// 1: a related prompt: the first file search is denied, with a reason naming the set; the next one passes
{
  prompt(related, 'g1');
  const first = gate('g1', 'Grep');
  assert.strictEqual(first.hookSpecificOutput?.permissionDecision, 'deny', JSON.stringify(first));
  assert.match(first.hookSpecificOutput.permissionDecisionReason ?? '', /gabriel_search \(project "alpha"\)/);
  assert.deepStrictEqual(gate('g1', 'Grep'), {}, 'blocked once per prompt only');
  prompt(related, 'g1');
  assert.strictEqual(gate('g1', 'Read', { file_path: path.join(repo, 'Shop', 'OrderHandler.cs') }).hookSpecificOutput?.permissionDecision, 'deny', 'a new prompt is gated again');
  console.log('  ok: related prompt blocks once');
}
// 2: an unrelated prompt: no block, one warning to the model
{
  prompt('give me tips for a job interview next week', 'g2');
  const w = gate('g2', 'Grep');
  assert.strictEqual(w.hookSpecificOutput?.permissionDecision, undefined, JSON.stringify(w));
  assert.match(w.hookSpecificOutput?.additionalContext ?? '', /gabriel was not called/);
  assert.deepStrictEqual(gate('g2', 'Grep'), {}, 'warned once per prompt only');
  console.log('  ok: unrelated prompt warns');
}
// 3: gabriel first: no block
{
  prompt(related, 'g3');
  assert.deepStrictEqual(gate('g3', 'mcp__plugin_gabriel_gabriel__gabriel_search', { query: 'OrderHandler' }), {});
  assert.deepStrictEqual(gate('g3', 'Grep'), {}, 'gabriel was called: no block');
  prompt(related, 'g3c');   // Codex names the MCP tool mcp__gabriel__<tool>
  assert.deepStrictEqual(gate('g3c', 'mcp__gabriel__gabriel_search', { query: 'OrderHandler' }), {});
  assert.deepStrictEqual(gate('g3c', 'Bash', { command: 'rg OrderHandler' }), {}, 'codex: gabriel was called: no block');
  console.log('  ok: gabriel first');
}
// 4: a non-search shell command, a ~/.claude read and a session with no prompt file pass untouched
{
  prompt(related, 'g4');
  assert.deepStrictEqual(gate('g4', 'Bash', { command: 'npm test' }), {}, 'a build command is not a search');
  assert.deepStrictEqual(gate('g4', 'Read', { file_path: path.join(os.homedir(), '.claude', 'CLAUDE.md') }), {}, '~/.claude is not project code');
  assert.strictEqual(gate('g4', 'Bash', { command: 'git show HEAD --stat' }).hookSpecificOutput?.permissionDecision, 'deny', 'git show is a search');
  assert.deepStrictEqual(gate('nothing-asked', 'Grep'), {}, 'no prompt file: pass');
  prompt('/gabriel:status', 'g5');
  assert.deepStrictEqual(gate('g5', 'Grep'), {}, 'a slash command is not gated');
  console.log('  ok: passes');
}
// 5: plugin reads use the tool's cwd, and a sibling folder with the same prefix is still gated.
{
  prompt(related, 'g6');
  assert.deepStrictEqual(gate('g6', 'Read', { file_path: '../src/brain.ts' }, path.dirname(BRAIN)), {}, 'a relative read in the plugin passes');
  assert.deepStrictEqual(gate('g6', 'Read', { file_path: path.join(os.homedir(), '.gemini', 'settings.json') }), {}, '~/.gemini is not project code');
  assert.deepStrictEqual(gate('g6', 'Read', { file_path: path.join(os.homedir(), '.codex', 'hooks.json') }), {}, '~/.codex is not project code');
  const sibling = gate('g6', 'Read', { file_path: path.join(DATA + '-other', 'orders.md') });
  assert.strictEqual(sibling.hookSpecificOutput?.permissionDecision, 'deny', 'a sibling of the data folder is gated');
  console.log('  ok: read exemptions follow folder boundaries');
}
console.log('ALL PASSED');
