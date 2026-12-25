#!/usr/bin/env node
// MCP server (stdio, JSON-RPC 2.0, one message per line): gabriel_search and gabriel_read for the agent.
// Only JSON-RPC lines go to stdout. Every tool error is a text reply with isError. No session id comes from the host: learning uses the session "mcp-<pid>".
import fs from 'node:fs';
import path from 'node:path';
import readline from 'node:readline';
import { searchText, readText } from '../brain.ts';
import { pluginRoot } from '../core/paths.ts';

const VERSION = (JSON.parse(fs.readFileSync(path.join(pluginRoot(), 'package.json'), 'utf8')) as { version?: string }).version ?? '0.0.0';
const PROTOCOLS = ['2025-06-18', '2025-03-26', '2024-11-05'];   // newest first; an unknown client version gets the newest

const SESSION = `mcp-${String(process.pid)}`;   // one learning session per server process: two clients must not learn from each other's searches
const RULE = 'Ask the user first when the request is vague. Then call gabriel_search with your own exact query, read 1 to 3 items with gabriel_read, and search by yourself only for what gabriel does not have.';
// Sent in the initialize reply: Claude Code shows server instructions in every session's system prompt (tool descriptions alone were skipped).
const INSTRUCTIONS = `gabriel holds the user's project docs and code graph. For any question about a project's code, docs, rules or behavior, call gabriel_search before Grep, Glob, Read or a subagent. ${RULE}`;
const TOOLS = [
  { name: 'gabriel_search', description: 'Search project docs and code before searching files. Returns doc sections and code names with IDs for gabriel_read.',
    inputSchema: { type: 'object', properties: { query: { type: 'string', description: 'What you need: names, behavior, error text.' }, project: { type: 'string', description: 'Optional: a doc set name, or several joined by commas.' } }, required: ['query'] } },
  { name: 'gabriel_read', description: 'Read one item from gabriel_search: the doc section or code block. A long item is cut and names the line to read on from and the ids of later sections. Starts with file:line. Only items with an id can be read; rules and learned lines are complete.',
    inputSchema: { type: 'object', properties: { id: { type: 'string', description: 'An id from gabriel_search, like alpha#42.' } }, required: ['id'] } },
];
type Msg = { jsonrpc?: string; id?: number | string; method?: string; params?: { protocolVersion?: string; name?: string; arguments?: Record<string, unknown> } };
const send = (o: unknown) => { process.stdout.write(JSON.stringify(o) + '\n'); };
const str = (v: unknown) => (typeof v === 'string' ? v : '');

async function call(name: string, args: Record<string, unknown>) {
  if (name === 'gabriel_search') return searchText(str(args.query), { project: str(args.project), session: SESSION, dedupe: false });
  if (name === 'gabriel_read') return readText(str(args.id), SESSION);
  return `gabriel: no tool "${name}".`;
}

async function handle(m: Msg) {
  if (m.id === undefined) return;   // a notification: no reply
  const reply = (result: unknown) => { send({ jsonrpc: '2.0', id: m.id, result }); };
  switch (m.method) {
    case 'initialize': {
      const asked = m.params?.protocolVersion ?? '';
      reply({ protocolVersion: PROTOCOLS.includes(asked) ? asked : PROTOCOLS[0], capabilities: { tools: {} }, serverInfo: { name: 'gabriel', version: VERSION }, instructions: INSTRUCTIONS }); return;
    }
    case 'ping': reply({}); return;
    case 'tools/list': reply({ tools: TOOLS }); return;
    case 'tools/call': {
      let text: string;
      try { text = await call(str(m.params?.name), m.params?.arguments ?? {}); } catch (e) { text = `gabriel: ${e instanceof Error ? e.message : String(e)}`; }
      reply({ content: [{ type: 'text', text }], ...(text.startsWith('gabriel: ') ? { isError: true } : {}) }); return;   // every tool error text starts with "gabriel: "
    }
    default: send({ jsonrpc: '2.0', id: m.id, error: { code: -32601, message: `unknown method ${String(m.method)}` } });
  }
}

// one message at a time, in order: a slow search must not reorder the replies
let chain = Promise.resolve();
const rl = readline.createInterface({ input: process.stdin });
// the host closed the pipe: finish the queued replies, then exit (onnx threads would keep the process alive)
rl.on('close', () => { void chain.finally(() => process.exit(0)); });
rl.on('line', (line) => {
  if (!line.trim()) return;
  let parsed: unknown;
  try { parsed = JSON.parse(line); } catch { send({ jsonrpc: '2.0', id: null, error: { code: -32700, message: 'parse error' } }); return; }
  // a batch, null or a non-2.0 message is not a request this server takes
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed) || (parsed as Msg).jsonrpc !== '2.0') {
    const id = (parsed as Msg | null)?.id;
    send({ jsonrpc: '2.0', id: typeof id === 'number' || typeof id === 'string' ? id : null, error: { code: -32600, message: 'invalid request' } }); return;
  }
  const m = parsed as Msg;
  chain = chain.then(() => handle(m)).catch(() => { /* fail soft: the server keeps running */ });
});
