const path = require('path');
const { dataDir } = require('../core/rules.js');
const { writeVecIndex, readVecIndex } = require('../map/dq.js');
const { embedModel } = require('../core/projects.js');

const MEMORY_MIN_N = 2, MEMORY_SIM = 0.82, MEMORY_PASS = 0.92, MEMORY_W = 0.6, MEMORY_K = 3;
const cache = new Map();
const indexFiles = (home, project) => {
  const dir = dataDir(home);
  return { bin: path.join(dir, `mem.${project}.bin`), idx: path.join(dir, `mem.${project}.idx.json`), key: `${dir}|${project}` };
};

async function buildMemory(home, project, { embed, minN = MEMORY_MIN_N } = {}) {   // minN: the replay eval teaches each prompt once, so it uses 1
  const rows = require('./mk-learn.js').listMistakes(home, { project, minN, limit: 100000 })
    .filter((r) => Array.isArray(r.targets) && r.targets.length > 0 && String(r.prompt || '').trim());
  const prompts = rows.map((r) => r.prompt);
  const makeEmbeddings = embed || await require('../core/embed.js').getEmbedder(false);
  if (!makeEmbeddings) throw new Error('the local meaning model is not installed');
  const vectors = [];
  for (let i = 0; i < prompts.length; i += 64) vectors.push(...await makeEmbeddings(prompts.slice(i, i + 64)));
  const f = indexFiles(home, project);
  require('fs').mkdirSync(dataDir(home), { recursive: true });
  writeVecIndex(f.bin, f.idx, rows.map((_, i) => i), vectors, { targets: rows.map((r) => r.targets), model: embedModel() });
  cache.delete(f.key);
  return { prompts: prompts.length, file: f.bin };
}

function load(home, project) {
  const f = indexFiles(home, project);
  if (cache.has(f.key)) return cache.get(f.key);
  const loaded = readVecIndex(f.bin, f.idx);
  cache.set(f.key, loaded);
  return loaded;
}

function enabled(opts = {}) { return opts.memory !== false && process.env.GABRIEL_MEMORY !== '0'; }

module.exports = { MEMORY_MIN_N, MEMORY_SIM, MEMORY_PASS, MEMORY_W, MEMORY_K, buildMemory, load, enabled, indexFiles, cache };
