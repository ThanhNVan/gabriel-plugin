'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mk-code-rank-'));
const home = path.join(tmp, 'home'), root = path.join(tmp, 'repo');
process.env.GABRIEL_DATA = path.join(tmp, 'data');
fs.mkdirSync(process.env.GABRIEL_DATA, { recursive: true });
fs.mkdirSync(path.join(root, 'src'), { recursive: true });
fs.mkdirSync(path.join(root, 'technical-docs', 'for-dev'), { recursive: true });
const write = (file, text) => fs.writeFileSync(file, text);
fs.mkdirSync(path.join(root, 'graphify-out'), { recursive: true });
write(path.join(process.env.GABRIEL_DATA, 'projects.json'), JSON.stringify({ version: 1, legacyProject: 'alpha', projects: [{ name: 'alpha', root, graph: 'graphify-out/graph.json', aliases: ['alpha'] }] }));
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
const mk = require('../src/map/mk.js');
const { rerankCode, rerankPool, richText } = require('../src/learn/rerank.js');

async function main() {
  await mk.build(home, { root, noEmbed: true });
  assert(Array.isArray(mk.CODE_NAMES));
  assert.equal(mk.CODE_NAMES.length, 12);
  assert(mk.CODE_NAMES.every((name) => typeof name === 'string'));
  const q = 'how does the order handler save an order';
  const pool = Array.from({ length: 25 }, (_, i) => ({ label: `Item${i}`, file: `src/Item${i}.js`, g: Array(12).fill(0) }));
  let scored;
  await rerankPool({ pool, project: 'alpha' }, q, async (_q, texts) => { scored = texts; return texts.map(() => 1); });
  assert.equal(scored.length, 20);
  assert.deepEqual(scored, pool.slice(0, 20).map((item) => richText(item.label, item.file, 'alpha')));
  const trainingSource = fs.readFileSync(path.join(__dirname, '../src/learn/train-rank.js'), 'utf8');
  assert(trainingSource.includes('rerankPool('));
  assert(!trainingSource.includes('rerankCode('));
  const trace = {};
  const res = mk.search(home, q, { project: 'alpha', pool: true, learn: false, gate: 0, trace });
  assert(res && res.pool && res.pool.length, JSON.stringify(trace));
  for (const item of res.pool) {
    assert.equal(item.g.length, mk.CODE_NAMES.length);
    assert(item.g.every(Number.isFinite));
  }
  const ranked = new Map(res.ranked || []);
  for (const item of res.pool) if (ranked.has(item.id)) assert.equal(item.g[0], ranked.get(item.id));
  for (const item of res.pool) if (res.code.some((code) => code.n.label === item.label)) assert.equal(item.g[1], 1);
  const inputSnapshot = JSON.stringify(res);
  const scores = res.pool.map((_, i) => i + 1);
  const result = await rerankCode(res, q, async () => scores);
  assert.notEqual(result, res);
  assert.equal(JSON.stringify(res), inputSnapshot, 'rerankCode leaves its input unchanged');
  assert.deepEqual(result.code.map((item) => item.n.label), res.pool.slice().reverse().slice(0, 6).map((item) => item.label));
  assert.equal(result.pool.length, res.pool.length);
  for (let i = 0; i < result.pool.length; i++) {
    const item = result.pool[i];
    assert.equal(item.rs, scores[i]);
    assert.equal(item.g[10], scores[i]);
    const rank = scores.map((_, j) => j).sort((a, b) => scores[b] - scores[a]).indexOf(i);
    assert.equal(item.g[11], rank / result.pool.length);
  }
  console.log('ALL PASSED');
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
