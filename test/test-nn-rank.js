'use strict';

const assert = require('assert');
const {
  createNet, forward, groupLoss, trainNet, scoreNet, toJSON, fromJSON, l2Grad,
} = require('../src/learn/nn-rank.js');

function close(actual, expected, message) {
  const error = Math.abs(actual - expected);
  const scale = Math.max(Math.abs(actual), Math.abs(expected));
  assert(error <= 1e-7 || error / scale <= 1e-4, `${message}: ${actual} vs ${expected}`);
}

function params(net) {
  return net.layers.flatMap(layer => [layer.W, layer.b]);
}

function checkGradient(train, masks) {
  const net = createNet({ sizes: [4, 5, 3, 1], seed: 67, dropout: 0.2 });
  const rows = [
    { f: [0.7, -0.2, 0.4, 1.1], y: true },
    { f: [-0.3, 0.8, 1.2, -0.5], y: false },
    { f: [1.3, 0.6, -0.7, 0.2], y: true },
    { f: [-1.1, -0.4, 0.9, 0.5], y: false },
    { f: [0.2, 1.4, 0.3, -0.8], y: false },
  ];
  for (const row of rows) {
    const { cache } = forward(net, row.f, { train, masks });
    assert([...cache.z1, ...cache.z2].every(z => Math.abs(z) > 1e-3), 'pre-activation too close to zero');
  }
  const result = groupLoss(net, { rows }, { train, masks });
  const flat = params(net);
  for (let layerIndex = 0; layerIndex < flat.length; layerIndex++) {
    for (let index = 0; index < flat[layerIndex].length; index++) {
      const value = flat[layerIndex][index];
      flat[layerIndex][index] = value + 1e-5;
      const plus = groupLoss(net, { rows }, { train, masks }).loss;
      flat[layerIndex][index] = value - 1e-5;
      const minus = groupLoss(net, { rows }, { train, masks }).loss;
      flat[layerIndex][index] = value;
      const numeric = (plus - minus) / 2e-5;
      const analytic = result.flatGrads[layerIndex][index];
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
for (let layer = 0; layer < net.layers.length; layer++) {
  for (let i = 0; i < net.layers[layer].W.length; i++) close(l2[layer].W[i], 0.07 * net.layers[layer].W[i], 'L2 weight');
  for (const value of l2[layer].b) assert.strictEqual(value, 0, 'L2 bias');
}

const group = { rows: [{ f: [0.2, 0.4], y: true }, { f: [-0.5, 0.8], y: false }] };
const full = groupLoss(net, group, { wgt: 1 });
const half = groupLoss(net, group, { wgt: 0.5 });
for (let layer = 0; layer < full.grads.length; layer++) {
  for (let i = 0; i < full.grads[layer].length; i++) close(half.grads[layer][i], full.grads[layer][i] * 0.5, 'group weight');
}
assert.strictEqual(groupLoss(net, { rows: [{ f: [0, 0], y: false }] }), null);

const xorGroups = [];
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
for (const item of xorGroups) assert(scoreNet(trained.net, item.rows[0].f) > scoreNet(trained.net, item.rows[1].f), 'XOR ranking');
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

const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const data = fs.mkdtempSync(path.join(os.tmpdir(), 'nn-rank-'));
process.env.GABRIEL_DATA = data;
const mk = require('../src/map/mk.js');
const rerank = require('../src/learn/rerank.js');
const docNames = ['activation', 'words', 'heading words', 'meaning', 'heading meaning', 'word coverage', 'heading coverage', 'file size', 'first chunk of file', 'depth', 'meaning vs best', 'heading meaning vs best', 'coverage vs best', 'findings or backlog doc', 'non-developer or README', 'best meaning in section', 'query share of chunk', 'file best meaning vs best', 'file word share', 'problem question and findings doc', 'core doc', 'question meaning', 'question meaning vs best'];
const codeNames = mk.CODE_NAMES;
const linearFile = path.join(data, 'linear.json');
const nnFile = path.join(data, 'nn.json');
const codeFile = path.join(data, 'code.json');
const projectFile = path.join(data, 'projects.json');
const docWeights = new Array(docNames.length).fill(0); docWeights[0] = 1;
const docMember = { sizes: [docNames.length, 1], dropout: 0, layers: [{ W: docWeights, b: [0] }] };
fs.writeFileSync(linearFile, JSON.stringify({ names: docNames, w: docWeights }));
fs.writeFileSync(nnFile, JSON.stringify({ nn: { kind: 'doc', names: docNames, members: [docMember], mean: new Array(docNames.length).fill(0), std: new Array(docNames.length).fill(1) } }));
const rows = [2, 1].map((v, i) => ({ n: { file: `${i}.md`, section: '' }, f: [v, ...new Array(docNames.length - 1).fill(0)] }));
for (const file of [linearFile, nnFile]) {
  const rank = mk.loadRankFile(file, 'doc');
  if (file === nnFile) assert.strictEqual(rank.net.members.length, 1, 'parsed member');
  assert.deepStrictEqual(mk.rankDocs(rows.slice().reverse(), rank).map((r) => r.n.file), ['0.md', '1.md'], 'doc rank file order');
}
const validNN = { kind: 'doc', names: docNames, members: [docMember], mean: new Array(docNames.length).fill(0), std: new Array(docNames.length).fill(1) };
for (const [label, invalid] of [
  ['input size', { ...validNN, members: [{ ...docMember, sizes: [docNames.length - 1, 1] }] }],
  ['mean length', { ...validNN, mean: [0] }],
  ['weight length', { ...validNN, members: [{ ...docMember, layers: [{ W: [1], b: [0] }] }] }],
]) {
  fs.writeFileSync(nnFile, JSON.stringify({ nn: invalid }));
  assert.strictEqual(mk.loadRankFile(nnFile, 'doc'), null, `invalid ${label}`);
}
fs.writeFileSync(nnFile, JSON.stringify({ nn: { kind: 'doc', names: ['wrong'], members: [docMember], mean: [0], std: [1] } }));
let stderr = '';
const originalWrite = process.stderr.write;
try {
  process.stderr.write = (chunk) => { stderr += chunk; return true; };
  assert.strictEqual(mk.loadRankFile(nnFile, 'doc'), null, 'names mismatch ignored');
} finally { process.stderr.write = originalWrite; }
assert.strictEqual(stderr, '', 'names mismatch is silent');
fs.writeFileSync(nnFile, JSON.stringify({ nn: { kind: 'doc', names: docNames, members: [docMember], mean: new Array(docNames.length).fill(0), std: new Array(docNames.length).fill(1) } }));
process.env.GABRIEL_RANK_NN = '0';
assert.strictEqual(mk.loadRankFile(nnFile, 'doc'), null, 'GABRIEL_RANK_NN=0 ignores nn');
delete process.env.GABRIEL_RANK_NN;

const codeWeights = new Array(codeNames.length).fill(0); codeWeights[0] = 1;
fs.writeFileSync(codeFile, JSON.stringify({ kind: 'code', names: codeNames, w: codeWeights, mean: new Array(codeNames.length).fill(0), std: new Array(codeNames.length).fill(1) }));
fs.writeFileSync(projectFile, JSON.stringify({ version: 1, projects: [{ name: 'rank-demo', root: 'docs', codeRank: codeFile }] }));
(async () => {
  const codePool = [{ label: 'Low', file: 'low.js', g: [1] }, { label: 'High', file: 'high.js', g: [9] }];
  const fakeScore = async () => [0.9, 0.1];
  const codeRanked = await rerank.rerankCode({ project: 'rank-demo', code: [], pool: codePool }, 'q', fakeScore, { max: 2 });
  assert.deepStrictEqual(codeRanked.code.map((x) => x.n.label), ['High', 'Low'], 'code rank file orders pool');
  process.env.GABRIEL_CODE_RANK = '0';
  const codeDefault = await rerank.rerankCode({ project: 'rank-demo', code: [], pool: codePool }, 'q', fakeScore, { max: 2 });
  assert.deepStrictEqual(codeDefault.code.map((x) => x.n.label), ['Low', 'High'], 'GABRIEL_CODE_RANK=0 restores cross-encoder order');
  delete process.env.GABRIEL_CODE_RANK;
  console.log('ALL PASSED');
})().catch((error) => { console.error(error); process.exitCode = 1; });
