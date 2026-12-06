import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mk-lock-test-'));
const home = path.join(tmp, 'home'), root = path.join(tmp, 'docs');
process.env.MK_DOCS = root;
process.env.BRAIN_HOME = home;
process.env.GABRIEL_DATA = path.join(tmp, 'data');
fs.mkdirSync(process.env.GABRIEL_DATA, { recursive: true });
fs.writeFileSync(path.join(process.env.GABRIEL_DATA, 'projects.json'), JSON.stringify({ version: 1, projects: [
  { name: 'alpha', label: 'Alpha', root },
] }));
fs.mkdirSync(path.join(root, 'technical-docs', 'for-dev'), { recursive: true });
fs.writeFileSync(path.join(root, 'technical-docs', 'for-dev', '01-orders.md'),
  '# Orders\n\n## Order handler\n\nThe order handler saves an order for billing.\n');
fs.writeFileSync(path.join(root, 'technical-docs', 'for-dev', '02-filler.md'),
  '# Filler\n\n' + Array.from({ length: 120 }, (_, i) => `Filler note ${i} about subject${i} and gadget${i}.\n`).join('\n'));
const mk = await import('../src/map/mk.ts');

function lock(ms: number) {
  const script = "const { DatabaseSync } = require('node:sqlite'); const db = new DatabaseSync(process.argv[1]); db.exec('BEGIN EXCLUSIVE'); console.log('LOCKED'); setTimeout(() => { db.exec('COMMIT'); db.close(); }, Number(process.argv[2]));";
  const child = spawn(process.execPath, ['-e', script, mk.dbFile(home), String(ms)], { stdio: ['ignore', 'pipe', 'pipe'] });
  let stderr = '';
  child.stderr.on('data', (data: Buffer) => { stderr += String(data); });
  const exited = new Promise<void>((resolve, reject) => {
    child.on('error', reject);
    child.on('exit', (code) => { if (code === 0) resolve(); else reject(new Error(`lock child exited ${String(code)}: ${stderr}`)); });
  });
  const locked = new Promise<void>((resolve, reject) => {
    child.stdout.once('data', (data: Buffer) => { if (String(data).includes('LOCKED')) resolve(); else reject(new Error('lock child did not report LOCKED')); });
    child.on('error', reject);
    child.on('exit', (code) => { reject(new Error(`lock child exited before LOCKED: ${String(code)} ${stderr}`)); });
  });
  return { locked, exited };
}

// A writer that holds a write transaction for ms, the way integrate() does after a rebuild.
function write(ms: number) {
  const script = "const { DatabaseSync } = require('node:sqlite'); const db = new DatabaseSync(process.argv[1]); db.exec('BEGIN IMMEDIATE'); db.exec('CREATE TABLE IF NOT EXISTS pad(x TEXT)'); db.exec(\"WITH RECURSIVE n(i) AS (SELECT 1 UNION ALL SELECT i + 1 FROM n WHERE i < 200000) INSERT INTO pad SELECT 'x' || i FROM n\"); console.log('LOCKED'); setTimeout(() => { db.exec('COMMIT'); db.close(); }, Number(process.argv[2]));";
  const child = spawn(process.execPath, ['-e', script, mk.dbFile(home), String(ms)], { stdio: ['ignore', 'pipe', 'pipe'] });
  let stderr = '';
  child.stderr.on('data', (data: Buffer) => { stderr += String(data); });
  const exited = new Promise<void>((resolve, reject) => {
    child.on('error', reject);
    child.on('exit', (code) => { if (code === 0) resolve(); else reject(new Error(`write child exited ${String(code)}: ${stderr}`)); });
  });
  const locked = new Promise<void>((resolve, reject) => {
    child.stdout.once('data', (data: Buffer) => { if (String(data).includes('LOCKED')) resolve(); else reject(new Error('write child did not report LOCKED')); });
    child.on('error', reject);
    child.on('exit', (code) => { reject(new Error(`write child exited before LOCKED: ${String(code)} ${stderr}`)); });
  });
  return { locked, exited };
}

(async () => {
  try {
    await mk.build(home, { root, noEmbed: true });
    const { DatabaseSync } = await import('node:sqlite');
    const probe = new DatabaseSync(mk.dbFile(home), { readOnly: true });
    assert.strictEqual((probe.prepare('PRAGMA journal_mode').get() as { journal_mode: string }).journal_mode, 'wal', 'the built map must be WAL');
    // loadLearned() joins learn to nodes by key: without this index each prompt scans every node (21 s on a 215k-node map)
    assert.ok(probe.prepare("SELECT 1 FROM sqlite_master WHERE type = 'index' AND name = 'nodes_key'").get(), 'the built map must index nodes(key, project)');
    probe.close();
    const question = 'how does the order handler save an order';
    assert.ok(mk.search(home, question), 'the question must match before locking');
    const short = lock(400);
    await short.locked;
    assert.ok(mk.search(home, question), 'search must wait for the lock');
    await short.exited;
    const long = lock(3000);
    await long.locked;
    const started = Date.now();
    assert.ok(mk.search(home, question, { deadline: started + 300 }), 'search must read the map under a lock (WAL)');   // was: fail open, when the rollback journal blocked readers
    assert.ok(Date.now() - started < 1500, 'search must respect the deadline');
    await long.exited;
    // WAL: a search while a writer commits returns the map, fast
    const writer = write(1500);
    await writer.locked;
    const began = Date.now();
    assert.ok(mk.search(home, question), 'search must read while a writer holds the lock (WAL)');
    assert.ok(Date.now() - began < 1000, 'search must not wait for the writer in WAL');
    await writer.exited;
    // after the last writer closes, a fresh read-only search still finds the map
    assert.ok(mk.search(home, question), 'search must work after the writer closed');
    assert.ok(mk.hasMap(home), 'hasMap must work after the writer closed');
    console.log('ALL PASSED');
  } finally { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* a lock child may still hold the file: never hide the real failure */ } }
})().catch((err: unknown) => { console.error(err); process.exitCode = 1; });
