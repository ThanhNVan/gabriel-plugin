// Test for the MCP server (src/mcp/server.ts) over stdin: initialize, ping, tools/list, tools/call, bad messages and exit on close. Prints ALL PASSED.
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mcp-test-'));
const DATA = path.join(tmp, 'data');
const env = { ...process.env, BRAIN_HOME: path.join(tmp, 'home'), GABRIEL_DATA: DATA, GABRIEL_NO_DOWNLOAD: '1' };
fs.mkdirSync(DATA, { recursive: true });
fs.writeFileSync(path.join(DATA, 'projects.json'), JSON.stringify({ version: 1, projects: [] }));
const msgs = [
  { jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '1999-01-01', capabilities: {}, clientInfo: { name: 't', version: '1' } } },
  { jsonrpc: '2.0', method: 'notifications/initialized' },
  { jsonrpc: '2.0', id: 2, method: 'tools/list' },
  { jsonrpc: '2.0', id: 3, method: 'tools/call', params: { name: 'gabriel_read', arguments: { id: 'bad id' } } },
  { jsonrpc: '2.0', id: 4, method: 'nope' },
  { jsonrpc: '2.0', id: 5, method: 'ping' },
  { jsonrpc: '2.0', id: 6, method: 'tools/call', params: { name: 'gabriel_search', arguments: { query: 'how does the order handler save an order' } } },
].map((m) => JSON.stringify(m));
const bad = ['null', '[]', JSON.stringify({ id: 9, method: 'ping' })];   // not a JSON-RPC 2.0 request object: -32600
const server = path.join(import.meta.dirname, '..', 'src', 'mcp', 'server.ts');
const r = spawnSync(process.execPath, [server], { input: [...msgs, ...bad].join('\n') + '\n', env, encoding: 'utf8', timeout: 60000 });
assert.strictEqual(r.status, 0, 'the server exits 0 when stdin closes: ' + String(r.error ?? r.stderr));
type Reply = { id: number | null; result?: Record<string, unknown>; error?: { code: number } };
const out = r.stdout.trim().split('\n').map((l) => JSON.parse(l) as Reply);   // every stdout line is JSON
assert.strictEqual(out.length, 9, 'one reply per request, none for the notification: ' + r.stdout);
const byId = (id: number) => out.find((o) => o.id === id);
const init = byId(1)?.result as { protocolVersion: string; serverInfo: { name: string; version: string } };
assert.strictEqual(init.serverInfo.name, 'gabriel');
assert.match((init as { instructions?: string }).instructions ?? '', /gabriel_search[\s\S]*before[\s\S]*Grep/, 'initialize sends instructions: gabriel first, then own search');
assert.match((init as { instructions?: string }).instructions ?? '', /read 1 to 3 items with gabriel_read/);
const pkg = JSON.parse(fs.readFileSync(path.join(import.meta.dirname, '..', 'package.json'), 'utf8')) as { version: string };
assert.strictEqual(init.serverInfo.version, pkg.version, 'the version comes from package.json');
assert.strictEqual(init.protocolVersion, '2025-06-18', 'an unknown protocol version gets the latest one we support');
const tools = byId(2)?.result?.tools as { name: string; description: string }[];
assert.deepStrictEqual(tools.map((t) => t.name), ['gabriel_search', 'gabriel_read']);
assert.match(tools[0]?.description ?? '', /before searching files/);
assert.ok((tools[0]?.description.length ?? Infinity) <= 150, 'keep the search tool description short');
const call = byId(3)?.result as { content: { text: string }[]; isError?: boolean };
assert.match(call.content[0]?.text ?? '', /bad id "bad id"/, 'a tool error is a text reply, not a crash');
assert.strictEqual(call.isError, true, 'a tool error has isError');
assert.strictEqual(byId(4)?.error?.code, -32601);
assert.deepStrictEqual(byId(5)?.result, {});
assert.ok(Array.isArray((byId(6)?.result as { content?: unknown[] } | undefined)?.content), 'gabriel_search replies with content');
const invalid = out.filter((o) => o.error?.code === -32600);
assert.strictEqual(invalid.length, 3, 'null, a batch and a message without jsonrpc 2.0 get -32600');
assert.ok(invalid.some((o) => o.id === 9), 'the -32600 reply keeps a valid id');
fs.rmSync(tmp, { recursive: true, force: true });
console.log('ALL PASSED');
