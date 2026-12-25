// Tests for the pull tools: ids in format(), readItem(), and the CLI. Temp folders only. Prints ALL PASSED.
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'pull-test-'));
const home = path.join(tmp, 'home'), root = path.join(tmp, 'docs'), repo = path.join(tmp, 'repo'), DATA = path.join(tmp, 'data');
process.env.BRAIN_HOME = home; process.env.GABRIEL_DATA = DATA; process.env.GABRIEL_NO_DOWNLOAD = '1';
const write = (f: string, t: string) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); };
write(path.join(DATA, 'projects.json'), JSON.stringify({ version: 1, projects: [
  { name: 'alpha', label: 'Alpha', root, graph: 'graphify-out/graph.json', repo, aliases: ['alpha'] },
] }));
write(path.join(root, 'orders.md'), ['# Orders', '', '## Saving', '', 'The `OrderHandler` saves a new order and raises OrderCreated.', '', '### Detail', '', 'Retry three times.', '', '## Billing', '', 'Invoices come later.', ''].join('\n'));
write(path.join(repo, 'Shop', 'OrderHandler.cs'), ['using X;', '', 'public class OrderHandler', '{', '  public void Save() { }', '}', '', 'public class Other { }', ''].join('\n'));
// LateThing: line 1 names it (an import), line 4 is the stored line; no definition syntax a parser knows
write(path.join(repo, 'Shop', 'late.txt'), ['import LateThing', '', '', 'LateThing = make()', ''].join('\n'));
write(path.join(tmp, 'outside.cs'), 'class Escape { }\n');   // outside the repo: must not be read
// filler: word rarity (idf) and the search gate need many chunks and nodes, like test-map.ts
write(path.join(root, 'filler.md'), ['# Filler', '', ...Array.from({ length: 120 }, (_, i) => `Filler note ${i} about subject${i} and gadget${i}.\n`)].join('\n'));
write(path.join(root, 'big.md'), ['# Big section', ...Array.from({ length: 199 }, (_, i) => `Line ${i + 2} of the long section.`)].join('\n'));
write(path.join(root, 'graphify-out', 'graph.json'), JSON.stringify({ nodes: [
  { id: 'h', label: 'OrderHandler', source_file: 'Shop/OrderHandler.cs', source_location: 'L3', community: 1, community_name: 'Shop' },
  { id: 'late', label: 'LateThing', source_file: 'Shop/late.txt', source_location: 'L4', community: 1, community_name: 'Shop' },
  { id: 'esc', label: 'Escape', source_file: '../outside.cs', source_location: 'L1', community: 1, community_name: 'Shop' },
  ...Array.from({ length: 200 }, (_, i) => ({ id: 'x' + String(i), label: 'Thing' + String(i), source_file: `Shared/Thing${i}.cs`, source_location: 'L1', community: 2, community_name: 'Shared' })),
], links: [] }));
const mk = await import('../src/map/mk.ts');
await mk.build(home, { root, project: 'alpha', noEmbed: true });
const res = mk.search(home, 'how does the OrderHandler save an order', { project: 'alpha' });
assert.ok(res && res.docs.length && res.code.length, 'the fixture search finds a doc and a code hit');

// T1: ids
{
  const plain = mk.format(res), withIds = mk.format(res, { ids: true });
  assert.ok(!/\[alpha#\d+\]/.test(plain), 'format(res) has no ids (hook output unchanged)');
  const items = withIds.split('\n').filter((l) => l.startsWith('- doc ') || l.startsWith('- code '));
  assert.ok(items.length >= 2 && items.every((l) => / {2}\[alpha#\d+\]$/.test(l)), 'each doc and code line ends with [alpha#<id>]: ' + withIds);
  console.log('  ok: ids');
}

// T2: readItem
{
  const ids = [...mk.format(res, { ids: true }).matchAll(/- (doc|code) .*\[(alpha#\d+)\]$/gm)].map((m) => ({ kind: m[1], id: m[2] ?? '' }));
  const docId = ids.find((x) => x.kind === 'doc')?.id ?? '', codeId = ids.find((x) => x.kind === 'code')?.id ?? '';
  const doc = mk.readItem(home, docId);
  assert.ok(doc.text.startsWith('orders.md:3\n'), 'a doc read starts with file:line: ' + doc.text);
  assert.ok(doc.text.includes('### Detail') && doc.text.includes('Retry three times.'), 'a doc read keeps the sub-sections');
  assert.ok(!doc.text.includes('## Billing'), 'a doc read stops at the next heading of the same level');
  const code = mk.readItem(home, codeId);
  assert.ok(code.text.startsWith('Shop/OrderHandler.cs:3\n'), 'a code read starts with file:line: ' + code.text);
  assert.ok(code.text.includes('public void Save()') && !code.text.includes('class Other'), 'a code read stops at the blank line after the block');
  assert.match(mk.readItem(home, 'alpha#999999').text, /unknown id alpha#999999, run gabriel_search again/);
  assert.match(mk.readItem(home, 'bad id').text, /bad id "bad id"/);
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(mk.dbFile(home), { readOnly: true });
  const idOf = (label: string) => String((db.prepare('SELECT id FROM nodes WHERE label = ? AND project = ?').get(label, 'alpha') as { id: number } | undefined)?.id);
  const late = idOf('LateThing'), esc = idOf('Escape');
  db.close();
  assert.ok(mk.readItem(home, `alpha#${late}`).text.startsWith('Shop/late.txt:4\n'), 'the stored line wins when it holds the name');
  const out = mk.readItem(home, `alpha#${esc}`);
  assert.ok(!out.text.includes('class Escape') && out.file === null, 'a path outside the repo is not read: ' + out.text);
  const db2 = new DatabaseSync(mk.dbFile(home), { readOnly: true });
  const bigId = String((db2.prepare("SELECT id FROM nodes WHERE file = 'big.md' AND kind = 'doc' AND project = 'alpha' ORDER BY id LIMIT 1").get() as { id: number } | undefined)?.id);
  db2.close();
  const big = mk.readItem(home, `alpha#${bigId}`);
  const bigLines = big.text.split('\n');
  assert.strictEqual(bigLines.length, 162, 'header + 160 doc lines + 1 truncation note: ' + String(bigLines.length));
  assert.match(bigLines[bigLines.length - 1] ?? '', /\.\.\. \(40 more lines; read big\.md from line 161 for the rest\)/);
  console.log('  ok: readItem');
}
// T3: the CLI
{
  const BRAIN = path.join(import.meta.dirname, '..', 'src', 'brain.ts');
  const run = (...args: string[]) => spawnSync(process.execPath, [BRAIN, ...args], { env: process.env, encoding: 'utf8', timeout: 120000 });
  const ctx = run('context', 'OrderHandler save', '--project', 'alpha');
  assert.strictEqual(ctx.status, 0, ctx.stderr);
  assert.match(ctx.stdout, /- code OrderHandler .*\[alpha#\d+\]/, 'context: a 2-word query is searched, with ids: ' + ctx.stdout);
  const id = ctx.stdout.match(/- code OrderHandler .*\[(alpha#\d+)\]/)?.[1] ?? '';
  const rd = run('read', id);
  assert.strictEqual(rd.status, 0, rd.stderr);
  assert.ok(rd.stdout.startsWith('Shop/OrderHandler.cs:3\n'), 'read prints the code block: ' + rd.stdout);
  const s1 = run('context', 'OrderHandler save', '--project', 'alpha', '--session', 'pull-t');
  const s2 = run('context', 'OrderHandler save', '--project', 'alpha', '--session', 'pull-t');
  assert.match(s1.stdout, /\[alpha#/, 'the first search with a session shows the items');
  assert.ok(!/- code OrderHandler/.test(s2.stdout), 'the second search in the same session does not repeat them: ' + s2.stdout);
  // learning: `read` with no --session must not learn ('*' would take another session's map); with --session it does
  const { DatabaseSync } = await import('node:sqlite');
  const learnState = () => {
    const db = new DatabaseSync(mk.dbFile(home), { readOnly: true });
    try { return JSON.stringify([db.prepare("SELECT done FROM last WHERE session = 'pull-t'").get(), db.prepare('SELECT count(*) AS n FROM learn').get(), db.prepare('SELECT count(*) AS n FROM mistakes').get()]); } finally { db.close(); }
  };
  const before = learnState();
  assert.strictEqual(run('read', id).status, 0);
  assert.strictEqual(learnState(), before, 'read with no session learns nothing');
  assert.strictEqual(run('read', id, '--session', 'pull-t').status, 0);
  assert.notStrictEqual(learnState(), before, 'read with a session learns (the check above can see a change)');
  console.log('  ok: cli');
}
// hook --no-map: no map block (the agent pulls it through MCP); "/gabriel <q>" still maps; a pinned session names its sets
{
  const BRAIN = path.join(import.meta.dirname, '..', 'src', 'brain.ts');
  const hookIn = (cwd: string, prompt: string, sid: string, ...flags: string[]) => spawnSync(process.execPath, [BRAIN, 'hook', ...flags], { input: JSON.stringify({ prompt, session_id: sid, cwd }), env: process.env, encoding: 'utf8', timeout: 120000 }).stdout;
  const hook = (prompt: string, sid: string, ...flags: string[]) => hookIn(tmp, prompt, sid, ...flags);
  const q = 'how does the OrderHandler save a new order';
  assert.match(hook(q, 'nm-1'), /OrderHandler/, 'without the flag the hook shows the map');
  assert.ok(!/- code OrderHandler/.test(hook(q, 'nm-2', '--no-map')), 'with --no-map: no map items');
  assert.match(hook('/gabriel ' + q, 'nm-3', '--no-map'), /OrderHandler/, '"/gabriel <q>" still maps');
  hook('gabriel use alpha', 'nm-4', '--no-map');
  assert.match(hook(q, 'nm-4', '--no-map'), /pinned to alpha\. Pass project \\?"alpha\\?" to gabriel_search/, 'a pinned session names its set');
  // a folder of a doc set, no pin: one line tells the agent to call gabriel_search first; another folder gets no line
  assert.match(hookIn(path.join(tmp, 'alpha-app'), q, 'nm-5', '--no-map'), /this folder belongs to alpha\. Call gabriel_search \(project \\?"alpha\\?"\) before you search files/, 'a doc set folder gets the hint');
  assert.ok(!/this folder belongs to/.test(hook(q, 'nm-6', '--no-map')), 'a folder of no doc set gets no hint');
  console.log('  ok: hook --no-map');
}
// T4: the MCP server learns in its own session "mcp-<pid>", never a shared one
{
  const server = path.join(import.meta.dirname, '..', 'src', 'mcp', 'server.ts');
  const call = (n: number, name: string, args: Record<string, string>) => JSON.stringify({ jsonrpc: '2.0', id: n, method: 'tools/call', params: { name, arguments: args } });
  const r = spawnSync(process.execPath, [server], { input: call(1, 'gabriel_search', { query: 'OrderHandler save', project: 'alpha' }) + '\n', env: process.env, encoding: 'utf8', timeout: 120000 });
  assert.strictEqual(r.status, 0, r.stderr);
  const { DatabaseSync } = await import('node:sqlite');
  const db = new DatabaseSync(mk.dbFile(home), { readOnly: true });
  const sessions = db.prepare("SELECT session FROM last WHERE session LIKE 'mcp%'").all().map((x) => String(x.session));
  db.close();
  assert.ok(sessions.length === 1 && /^mcp-\d+$/.test(sessions[0] ?? ''), 'one session per server process: ' + sessions.join(','));
  console.log('  ok: mcp session');
}
fs.rmSync(tmp, { recursive: true, force: true });
console.log('ALL PASSED');
