import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { PoolItem } from '../src/map/search-code.ts';

type Ranked = PoolItem & { rs?: number };

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mk-code-rank-'));
const home = path.join(tmp, 'home'), root = path.join(tmp, 'repo');
const data = path.join(tmp, 'data');
process.env.GABRIEL_DATA = data;
fs.mkdirSync(data, { recursive: true });
fs.mkdirSync(path.join(root, 'src'), { recursive: true });
fs.mkdirSync(path.join(root, 'technical-docs', 'for-dev'), { recursive: true });
const write = (file: string, text: string) => { fs.writeFileSync(file, text); };
fs.mkdirSync(path.join(root, 'graphify-out'), { recursive: true });
write(path.join(data, 'projects.json'), JSON.stringify({ version: 1, legacyProject: 'alpha', projects: [{ name: 'alpha', root, graph: 'graphify-out/graph.json', aliases: ['alpha'] }] }));
write(path.join(root, 'technical-docs', 'for-dev', '01-intro.md'), '# 01 — Intro\n\n## Orders\n\nThe `OrderHandler` in `Services/Shop/OrderHandler.cs` saves a new order and raises `OrderCreated` for the billing service.\n');
write(path.join(root, 'src', 'OrderHandler.js'), 'function OrderHandler() {}\n');
write(path.join(root, 'src', 'OrderRepository.js'), 'function OrderRepository() {}\n');
write(path.join(root, 'src', 'BillingWriter.js'), 'function BillingWriter() {}\n');
write(path.join(root, 'graphify-out', 'graph.json'), JSON.stringify({
  nodes: [
    { id: 'h', label: 'OrderHandler', source_file: 'Services/Shop/OrderHandler.cs', source_location: 'L7', community: 1, community_name: 'Shop' },
    { id: 'r', label: 'OrderRepository', source_file: 'Services/Shop/OrderRepository.cs', source_location: 'L5', community: 1, community_name: 'Shop' },
    { id: 'b', label: 'InvoiceWriter', source_file: 'Services/Billing/InvoiceWriter.cs', source_location: 'L9', community: 2, community_name: 'Billing' },
  ], links: [{ source: 'h', target: 'r', relation: 'calls', confidence_score: 1 }], built_at_commit: 'abc12345def',
}));
const mk = await import('../src/map/mk.ts');
const { rerankCode, rerankPool, richText, LIVE_POOL } = await import('../src/learn/rerank.ts');

async function main(): Promise<void> {
  await mk.build(home, { root, noEmbed: true });
  assert(Array.isArray(mk.CODE_NAMES));
  assert.equal(mk.CODE_NAMES.length, 13);
  assert(mk.CODE_NAMES.every((name) => typeof name === 'string'));
  const q = 'how does the order handler save an order';
  const pool: PoolItem[] = Array.from({ length: LIVE_POOL + 5 }, (_, i) => ({ label: `Item${String(i)}`, file: `src/Item${String(i)}.js`, a: 0, source: 'ranked', id: i, g: Array<number>(13).fill(0) }));
  let scored: string[] = [];
  await rerankPool({ pool, project: 'alpha' }, q, (_q: string, texts: string[]) => { scored = texts; return Promise.resolve(texts.map(() => 1)); });
  assert.equal(scored.length, LIVE_POOL);
  assert.deepEqual(scored, pool.slice(0, LIVE_POOL).map((item) => richText(item.label, item.file, 'alpha')));
  const trainingSource = fs.readFileSync(path.join(import.meta.dirname, '../src/learn/train-rank.ts'), 'utf8');
  assert(trainingSource.includes('rerankPool('));
  assert(!trainingSource.includes('rerankCode('));
  const trace = {};
  const res = mk.search(home, q, { project: 'alpha', pool: true, learn: false, gate: 0, trace });
  assert(res?.pool?.length, JSON.stringify(trace));
  const resPool = res.pool;
  for (const item of resPool) {
    assert.equal(item.g?.length, mk.CODE_NAMES.length);
    assert(item.g.every(Number.isFinite));
  }
  // search() returns no `ranked` field (src/map/search.ts:19), so this loop checks nothing today
  const ranked = new Map((res as { ranked?: [number, number][] }).ranked ?? []);
  for (const item of resPool) if (ranked.has(item.id)) assert.equal(item.g?.[0], ranked.get(item.id));
  for (const item of resPool) if (res.code.some((code) => code.n.label === item.label)) assert.equal(item.g?.[1], 1);
  const inputSnapshot = JSON.stringify(res);
  const scores = resPool.map((_, i) => i + 1);
  const result = await rerankCode(res, q, () => Promise.resolve(scores));
  assert.notEqual(result, res);
  assert.equal(JSON.stringify(res), inputSnapshot, 'rerankCode leaves its input unchanged');
  assert.deepEqual(result.code.map((item) => item.n.label), resPool.slice().reverse().slice(0, 6).map((item) => item.label));
  const outPool = (result.pool ?? []) as Ranked[];
  assert.equal(outPool.length, resPool.length);
  const at = (i: number) => scores[i] ?? 0;
  for (const [i, item] of outPool.entries()) {
    assert.equal(item.rs, scores[i]);
    assert.equal(item.g?.[10], scores[i]);
    const rank = scores.map((_, j) => j).sort((a, b) => at(b) - at(a)).indexOf(i);
    assert.equal(item.g?.[11], rank / outPool.length);
  }
  console.log('ALL PASSED');
}
main().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
