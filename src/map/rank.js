// The learned weights that rank the doc rows and the code rows of the project map.
const fs = require('fs');
const path = require('path');
const paths = require('../core/paths.js');
const { debug } = require('../core/debuglog.js');
const nnRank = require('../learn/nn-rank.js');
const { getProject } = require('../core/projects');
const { CODE_NAMES, NAMES, NN_GAP, MAX_DOCS } = require('./shared.js');
const rankCache = new Map();   // file path -> weights for the doc ranking (the project's rank.json); null = none, the plain activation order is used
function codeRankFile(project) {
  const configured = (getProject(project) || {}).codeRank;
  return configured ? (path.isAbsolute(configured) ? configured : path.resolve(paths.dataDir(), configured)) : path.join(paths.privateDir(project), 'code-rank.json');
}
function loadRankFile(file, kind = 'doc') {
  try {
    const rank = JSON.parse(fs.readFileSync(file, 'utf8'));
    if (rank.nn) {
      if (kind === 'doc' && process.env.GABRIEL_RANK_NN === '0') return null;
      if (rank.nn.kind !== kind || JSON.stringify(rank.nn.names) !== JSON.stringify(kind === 'code' ? CODE_NAMES : NAMES)) throw new Error('rank feature names do not match');
      const nn = rank.nn, count = nn.names.length;
      if (!Array.isArray(nn.members) || !nn.members.length) throw new Error('rank members are empty');
      if (!Array.isArray(nn.mean) || nn.mean.length !== count || !Array.isArray(nn.std) || nn.std.length !== count) throw new Error('rank normalization size does not match');
      const members = nn.members.map((member) => {
        const net = nnRank.fromJSON(member), sizes = net.sizes;
        if (!Array.isArray(sizes) || sizes.length < 2 || sizes.some((size) => !Number.isInteger(size) || size < 1) || sizes[0] !== count || sizes[sizes.length - 1] !== 1 || net.layers.length !== sizes.length - 1) throw new Error('rank layer sizes do not match');
        for (let i = 0; i < net.layers.length; i++) {
          const { W, b } = net.layers[i];
          const source = member.layers[i];
          if (!Array.isArray(source.W) || !Array.isArray(source.b) || W.length !== sizes[i] * sizes[i + 1] || b.length !== sizes[i + 1] || !source.W.every(Number.isFinite) || !source.b.every(Number.isFinite)) throw new Error('rank layer values do not match');
        }
        return net;
      });
      return { nn, net: { members } };
    }
    if (JSON.stringify(rank.names) !== JSON.stringify(kind === 'code' ? CODE_NAMES : NAMES)) throw new Error('rank feature names do not match');
    if (!Array.isArray(rank.w)) return null;
    return rank;
  } catch (error) {
    debug('loadRankFile', error);
    return null;
  }
}
function rowScore(rank, f) {
  if (!rank) return 0;
  if (Array.isArray(rank)) return f.reduce((sum, value, i) => sum + value * (rank[i] || 0), 0);
  const { mean, std } = rank.nn || rank;
  const values = mean && std ? f.map((value, i) => Number.isFinite(value) ? (value - mean[i]) / (std[i] || 1) : 0) : f;
  if (rank.nn) {
    const score = nnRank.scoreNet(rank.net, values); return Number.isFinite(score) ? score : 0;
  }
  const score = values.reduce((sum, value, i) => sum + value * ((rank.w && rank.w[i]) || 0), 0);
  return Number.isFinite(score) ? score : 0;
}
function loadRank(project) {
  const file = (getProject(project) || {}).rank;
  if (!file) return null;
  if (!rankCache.has(file)) rankCache.set(file, loadRankFile(file, 'doc'));
  const rank = rankCache.get(file);
  return process.env.GABRIEL_RANK_NN === '0' && rank && rank.nn ? null : rank;
}

function rankDocs(rows, weights, max = MAX_DOCS) {
  const scored = rows.map((r) => ({ ...r, z: rowScore(weights, r.f) })).sort((a, b) => b.z - a.z);
  const picked = [], per = new Map(), sections = new Set();
  for (const r of scored) {
    const key = r.n.file + '::' + r.n.section;
    if (picked.length >= max || sections.has(key) || (per.get(r.n.file) || 0) >= 2 || r.z < scored[0].z - (weights && weights.nn ? NN_GAP : 3)) continue;
    sections.add(key); per.set(r.n.file, (per.get(r.n.file) || 0) + 1); picked.push(r);
  }
  return picked;
}

module.exports = { rankCache, codeRankFile, loadRankFile, rowScore, loadRank, rankDocs };
