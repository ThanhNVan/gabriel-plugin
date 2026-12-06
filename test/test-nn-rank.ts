
import assert from 'node:assert';
import type { Group, Net } from '../src/learn/nn-rank.ts';
import type { PoolItem } from '../src/map/search-code.ts';
import type { RRes } from '../src/learn/rerank.ts';
import {
  createNet, forward, groupLoss, trainNet, scoreNet, toJSON, fromJSON, l2Grad,
} from '../src/learn/nn-rank.ts';

function close(actual: number, expected: number, message: string) {
  const error = Math.abs(actual - expected);
  const scale = Math.max(Math.abs(actual), Math.abs(expected));
  assert(error <= 1e-7 || error / scale <= 1e-4, `${message}: ${String(actual)} vs ${String(expected)}`);
}

function params(net: Net) {
  return net.layers.flatMap(layer => [layer.W, layer.b]);
}

function checkGradient(train: boolean, masks?: { m1: Float64Array[]; m2: Float64Array[] }) {
  const opts = { train, ...(masks ? { masks } : {}) };
  const net = createNet({ sizes: [4, 5, 3, 1], seed: 67, dropout: 0.2 });
  const rows = [
    { f: [0.7, -0.2, 0.4, 1.1], y: true },
    { f: [-0.3, 0.8, 1.2, -0.5], y: false },
    { f: [1.3, 0.6, -0.7, 0.2], y: true },
    { f: [-1.1, -0.4, 0.9, 0.5], y: false },
    { f: [0.2, 1.4, 0.3, -0.8], y: false },
  ];
  for (const row of rows) {
    const { cache } = forward(net, row.f, opts);
    assert(cache.z1 && cache.z2, 'hidden layers ran');
    assert([...cache.z1, ...cache.z2].every(z => Math.abs(z) > 1e-3), 'pre-activation too close to zero');
  }
  const loss = () => { const r = groupLoss(net, { rows }, opts); assert(r, 'group has a loss'); return r; };
  const result = loss();
  for (const [layerIndex, arr] of params(net).entries()) {
    for (let index = 0; index < arr.length; index++) {
      const value = arr[index] ?? NaN;
      arr[index] = value + 1e-5;
      const plus = loss().loss;
      arr[index] = value - 1e-5;
      const minus = loss().loss;
      arr[index] = value;
      const numeric = (plus - minus) / 2e-5;
      const analytic = result.flatGrads[layerIndex]?.[index] ?? NaN;
      close(analytic, numeric, `gradient ${layerIndex}:${index}`);
    }
  }
}

checkGradient(false);
checkGradient(true, {
  m1: Array.from({ length: 5 }, () => new Float64Array([1, 1, 1, 1, 1])),
  m2: Array.from({ length: 5 }, () => new Float64Array([1, 1, 1])),
});

const net = createNet({ sizes: [2, 3, 1], seed: 2, dropout: 0 });
const l2 = l2Grad(net, 0.07);
for (const [layer, lay] of net.layers.entries()) {
  const g = l2[layer];
  assert(g, 'L2 grad per layer');
  for (let i = 0; i < lay.W.length; i++) close(g.W[i] ?? NaN, 0.07 * (lay.W[i] ?? NaN), 'L2 weight');
  for (const value of g.b) assert.strictEqual(value, 0, 'L2 bias');
}

const group = { rows: [{ f: [0.2, 0.4], y: true }, { f: [-0.5, 0.8], y: false }] };
const full = groupLoss(net, group, { wgt: 1 });
const half = groupLoss(net, group, { wgt: 0.5 });
assert(full && half, 'group has a loss');
// each grad is { W, b }: before the TS migration this loop read grads[layer].length (undefined), so it checked nothing
for (const [layer, fg] of full.grads.entries()) {
  const hg = half.grads[layer];
  assert(hg, 'half grad per layer');
  for (const k of ['W', 'b'] as const) for (let i = 0; i < fg[k].length; i++) close(hg[k][i] ?? NaN, (fg[k][i] ?? NaN) * 0.5, 'group weight');
}
assert.strictEqual(groupLoss(net, { rows: [{ f: [0, 0], y: false }] }), null);

const xorGroups: Group[] = [];
for (const a of [0, 1]) for (const b of [0, 1]) {
  const target = a ^ b;
  // candidate c is right when c = a XOR b: the score difference between the two rows needs a sign that depends on (a, b), which no linear model gives
  xorGroups.push({ rows: [
    { f: [a, b, target], y: true },
    { f: [a, b, 1 - target], y: false },
  ] });
}
const options = { sizes: [3, 16, 8, 1], epochs: 1800, lr: 0.01, l2: 0.001, batch: 4, patience: 1800, seed: 1, dropout: 0 };
const trained = trainNet(xorGroups, options);
for (const item of xorGroups) {
  const [yes, no] = item.rows;
  assert(yes && no, 'two rows');
  assert(scoreNet(trained.net, yes.f) > scoreNet(trained.net, no.f), 'XOR ranking');
}
const again = trainNet(xorGroups, options);
assert.strictEqual(JSON.stringify(toJSON(trained.net)), JSON.stringify(toJSON(again.net)), 'seed reproducibility');

const plain = toJSON(trained.net);
const restored = fromJSON(plain);
for (let i = 0; i < 20; i++) {
  const f = [i / 7 - 1, i / 9 - 1, i / 5 - 2];
  close(scoreNet(restored, f), scoreNet(trained.net, f), 'JSON round trip');
}
const other = createNet({ sizes: [3, 16, 8, 1], seed: 8, dropout: 0 });
const ensemble = { members: [trained.net, other] };
const probe = [0.2, -0.3, 0.7];
close(scoreNet(ensemble, probe), (scoreNet(trained.net, probe) + scoreNet(other, probe)) / 2, 'ensemble average');

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'nn-rank-'));
process.env.GABRIEL_DATA = data;
const mk = await import('../src/map/mk.ts');
const rerank = await import('../src/learn/rerank.ts');
const docNames = ['activation', 'words', 'heading words', 'meaning', 'heading meaning', 'word coverage', 'heading coverage', 'file size', 'first chunk of file', 'depth', 'meaning vs best', 'heading meaning vs best', 'coverage vs best', 'findings or backlog doc', 'non-developer or README', 'best meaning in section', 'query share of chunk', 'file best meaning vs best', 'file word share', 'problem question and findings doc', 'core doc', 'question meaning', 'question meaning vs best'];
const codeNames = mk.CODE_NAMES;
const linearFile = path.join(data, 'linear.json');
const nnFile = path.join(data, 'nn.json');
const codeFile = path.join(data, 'code.json');
const projectFile = path.join(data, 'projects.json');
const docWeights = new Array<number>(docNames.length).fill(0); docWeights[0] = 1;
const docMember = { sizes: [docNames.length, 1], dropout: 0, layers: [{ W: docWeights, b: [0] }] };
fs.writeFileSync(linearFile, JSON.stringify({ names: docNames, w: docWeights }));
fs.writeFileSync(nnFile, JSON.stringify({ nn: { kind: 'doc', names: docNames, members: [docMember], mean: new Array(docNames.length).fill(0), std: new Array(docNames.length).fill(1) } }));
const rows = [2, 1].map((v, i) => ({ n: { file: `${i}.md`, section: '' }, f: [v, ...new Array<number>(docNames.length - 1).fill(0)] }));
for (const file of [linearFile, nnFile]) {
  const rank = mk.loadRankFile(file, 'doc');
  assert(rank, 'rank file loads');
  if (file === nnFile) { assert(rank.nn, 'nn rank'); assert.strictEqual(rank.net.members.length, 1, 'parsed member'); }
  assert.deepStrictEqual(mk.rankDocs(rows.slice().reverse(), rank).map((r) => r.n.file), ['0.md', '1.md'], 'doc rank file order');
}
const validNN = { kind: 'doc', names: docNames, members: [docMember], mean: new Array(docNames.length).fill(0), std: new Array(docNames.length).fill(1) };
for (const [label, invalid] of [
  ['input size', { ...validNN, members: [{ ...docMember, sizes: [docNames.length - 1, 1] }] }],
  ['mean length', { ...validNN, mean: [0] }],
  ['weight length', { ...validNN, members: [{ ...docMember, layers: [{ W: [1], b: [0] }] }] }],
] as [string, unknown][]) {
  fs.writeFileSync(nnFile, JSON.stringify({ nn: invalid }));
  assert.strictEqual(mk.loadRankFile(nnFile, 'doc'), null, `invalid ${label}`);
}
fs.writeFileSync(nnFile, JSON.stringify({ nn: { kind: 'doc', names: ['wrong'], members: [docMember], mean: [0], std: [1] } }));
let stderr = '';
const originalWrite = process.stderr.write.bind(process.stderr);
try {
  process.stderr.write = ((chunk: string | Uint8Array) => { stderr += String(chunk); return true; });
  assert.strictEqual(mk.loadRankFile(nnFile, 'doc'), null, 'names mismatch ignored');
} finally { process.stderr.write = originalWrite; }
assert.strictEqual(stderr, '', 'names mismatch is silent');
fs.writeFileSync(nnFile, JSON.stringify({ nn: { kind: 'doc', names: docNames, members: [docMember], mean: new Array(docNames.length).fill(0), std: new Array(docNames.length).fill(1) } }));
process.env.GABRIEL_RANK_NN = '0';
assert.strictEqual(mk.loadRankFile(nnFile, 'doc'), null, 'GABRIEL_RANK_NN=0 ignores nn');
delete process.env.GABRIEL_RANK_NN;

const codeWeights = new Array<number>(codeNames.length).fill(0); codeWeights[0] = 1;
fs.writeFileSync(codeFile, JSON.stringify({ kind: 'code', names: codeNames, w: codeWeights, mean: new Array(codeNames.length).fill(0), std: new Array(codeNames.length).fill(1) }));
fs.writeFileSync(projectFile, JSON.stringify({ version: 1, projects: [{ name: 'rank-demo', root: 'docs', codeRank: codeFile }] }));
(async () => {
  const codePool: PoolItem[] = [{ label: 'Low', file: 'low.js', a: 0, source: 'test', id: 1, g: [1] }, { label: 'High', file: 'high.js', a: 0, source: 'test', id: 2, g: [9] }];
  const fakeScore = () => Promise.resolve([0.9, 0.1]);
  const input = (): RRes => ({ project: 'rank-demo', code: [], pool: codePool });
  const codeRanked = await rerank.rerankCode(input(), 'q', fakeScore, { max: 2 });
  assert.deepStrictEqual(codeRanked.code?.map((x) => x.n.label), ['High', 'Low'], 'code rank file orders pool');
  process.env.GABRIEL_CODE_RANK = '0';
  const codeDefault = await rerank.rerankCode(input(), 'q', fakeScore, { max: 2 });
  assert.deepStrictEqual(codeDefault.code?.map((x) => x.n.label), ['Low', 'High'], 'GABRIEL_CODE_RANK=0 restores cross-encoder order');
  delete process.env.GABRIEL_CODE_RANK;
  console.log('ALL PASSED');
})().catch((error: unknown) => { console.error(error); process.exitCode = 1; });
