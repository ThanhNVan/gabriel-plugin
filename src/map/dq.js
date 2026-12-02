// "Question index": for each doc section, a few plain-language questions a developer might ask (doc-questions.json in the project's private folder, written once by a small model).
// Their meaning numbers let a question like "why is the browser blocking my request" find the CORS section even when the section never says that.
// One index per project and kind: dq.<project>.bin (kind 'doc') or dqc.<project>.bin (kind 'code'), each with an .idx.json, in the data folder.
// kind 'code' reads code-questions.json: {<ClassLabel>: [questions]}, the same shape as doc-questions.json.
//   embedAll(home, project, kind)  reads the questions file, writes the index files   (run: node brain.js build-dq --project <name> [--code])
//   load(home, project, kind)      { keys, vecs, dim } or null when the index is not built (the map then works without it)
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { dataDir } = require('../core/rules.js');
const paths = require('../core/paths.js');
const { embedModel, DEFAULT_EMBED_MODEL } = require('../core/projects.js');

const KINDS = { doc: { src: 'doc-questions.json', tag: 'dq' }, code: { src: 'code-questions.json', tag: 'dqc' } };
const files = (home, project, kind = 'doc') => {
  const k = KINDS[kind];
  if (!k) throw new Error('unknown question index kind: ' + kind);
  const dir = dataDir(home);
  return { q: path.join(paths.privateDir(project), k.src), bin: path.join(dir, `${k.tag}.${project}.bin`), idx: path.join(dir, `${k.tag}.${project}.idx.json`) };
};
const cacheKey = (home, project, kind) => project + '|' + dataDir(home) + '|' + kind + '|' + (process.env.GABRIEL_LEARNED_DQ === '0');
const cache = new Map();   // key: project + data folder + kind; null = no index (checked once per process)

async function embedAll(home, project, kind = 'doc', { embed } = {}) {
  const f = files(home, project, kind), learned = path.join(path.dirname(f.q), `learned-${KINDS[kind].src}`);
  const read = (file) => { try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return {}; throw e; } };
  const qs = read(f.q), base = Object.fromEntries(Object.entries(qs).map(([k, list]) => [k, new Set(list)]));
  for (const [k, list] of Object.entries(read(learned))) qs[k] = [...(qs[k] || []), ...list];
  for (const [k, list] of Object.entries(qs)) qs[k] = [...new Set(list)];
  const keys = [], texts = [], learnedRows = [];
  for (const [k, list] of Object.entries(qs)) for (const t of list) { if (!base[k]?.has(t)) learnedRows.push(keys.length); keys.push(k); texts.push(t); }
  if (!texts.length) {
    fs.rmSync(f.bin, { force: true }); fs.rmSync(f.idx, { force: true });
    cache.clear();
    return { questions: 0, sections: 0, dim: 0 };
  }
  embed = embed || await require('../core/embed.js').getEmbedder(false);
  if (!embed) throw new Error('the local meaning model is not installed');
  const out = [];
  for (let i = 0; i < texts.length; i += 64) out.push(...(await embed(texts.slice(i, i + 64))));
  fs.mkdirSync(dataDir(home), { recursive: true });
  const { dim } = writeVecIndex(f.bin, f.idx, keys, out, { model: embedModel(), learned: learnedRows });
  cache.clear();
  return { questions: texts.length, sections: Object.keys(qs).length, dim };
}

const DQ_LEARN_MAX = 5, DQ_LEARN_SIM = 0.95;
function cosine(a, b) {
  let dot = 0, aa = 0, bb = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) { dot += a[i] * b[i]; aa += a[i] * a[i]; bb += b[i] * b[i]; }
  return aa && bb ? dot / Math.sqrt(aa * bb) : 0;
}

async function learnDq(home, project, { minN = 2, dryRun = false, embed } = {}) {
  embed = embed || await require('../core/embed.js').getEmbedder(false);
  if (!embed) throw new Error('the local meaning model is not installed');
  const { dbFile } = require('./shared.js'), { listMistakes } = require('../learn/mk-learn.js'), { DatabaseSync } = require('node:sqlite');
  const db = new DatabaseSync(dbFile(home), { readOnly: true });
  let nodes;
  try { nodes = db.prepare('SELECT key, kind, label, file FROM nodes WHERE project = ?').all(project); }
  finally { db.close(); }
  const byKey = new Map(nodes.map((n) => [n.key, n]));
  const mistakes = listMistakes(home, { project, minN, limit: 10000 });
  const added = [], skipped = [], pending = new Map(), current = new Map();
  const read = (kind, learned = false) => {
    const f = files(home, project, kind), file = learned ? path.join(path.dirname(f.q), `learned-${KINDS[kind].src}`) : f.q;
    try { return JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { if (e.code === 'ENOENT') return {}; throw e; }
  };
  for (const kind of ['doc', 'code']) {
    const merged = { ...read(kind) };
    for (const [key, list] of Object.entries(read(kind, true))) merged[key] = [...(merged[key] || []), ...list];
    for (const [key, list] of Object.entries(merged)) current.set(`${kind}|${key}`, [...new Set(list)]);
    pending.set(kind, { ...read(kind, true) });
  }
  for (const mistake of mistakes) {
    const prompt = String(mistake.prompt || '').trim();
    if (!prompt) continue;
    for (const target of mistake.targets || []) {
      const node = byKey.get(target);
      if (!node) continue;
      const unprefixed = target.startsWith(`${project}:`) ? target.slice(project.length + 1) : target;
      const kind = unprefixed.startsWith('d|') ? 'doc' : unprefixed.startsWith('c|') ? 'code' : null;
      if (!kind) continue;
      const key = kind === 'doc' ? target : node.label;
      if (kind === 'code') {
        const sameLabel = nodes.filter((n) => n.kind === 'code' && n.label === key);
        if (new Set(sameLabel.map((n) => n.file)).size > 1) { skipped.push({ key, why: 'label-many-files' }); continue; }
      }
      const k = `${kind}|${key}`, learnedList = pending.get(kind)[key] || [];
      if (learnedList.length >= DQ_LEARN_MAX) { skipped.push({ key, why: 'max-learned' }); continue; }
      const prior = current.get(k) || [];
      if (prior.includes(prompt)) continue;
      const vectors = await embed([prompt, ...prior]);
      if (vectors.slice(1).some((v) => cosine(vectors[0], v) >= DQ_LEARN_SIM)) { skipped.push({ key, why: 'similar-question' }); continue; }
      (pending.get(kind)[key] ||= []).push(prompt);
      current.set(k, [...prior, prompt]);
      added.push({ kind, key, prompt });
    }
  }
  if (!dryRun) {
    for (const kind of ['doc', 'code']) {
      const f = files(home, project, kind), learnedFile = path.join(path.dirname(f.q), `learned-${KINDS[kind].src}`), obj = pending.get(kind);
      if (Object.keys(obj).length) {
        fs.mkdirSync(path.dirname(learnedFile), { recursive: true });
        const tmp = `${learnedFile}.${process.pid}.tmp`;
        fs.writeFileSync(tmp, JSON.stringify(obj, null, 2)); paths.moveIntoPlace(tmp, learnedFile);
      }
    }
    await embedAll(home, project, 'doc', { embed });
    const code = files(home, project, 'code'), learnedCode = path.join(path.dirname(code.q), 'learned-code-questions.json');
    if (fs.existsSync(code.q) || fs.existsSync(learnedCode)) await embedAll(home, project, 'code', { embed });
  }
  return { added, skipped };
}

async function undoLearnedDq(home, project, { embed } = {}) {
  for (const kind of ['doc', 'code']) {
    const f = files(home, project, kind);
    fs.rmSync(path.join(path.dirname(f.q), `learned-${KINDS[kind].src}`), { force: true });
  }
  await embedAll(home, project, 'doc', { embed });
  await embedAll(home, project, 'code', { embed });
}

function writeVecIndex(binFile, idxFile, keys, vectors, extra = {}) {
  const dim = vectors[0]?.length || 0, all = new Float32Array(vectors.length * dim);
  vectors.forEach((v, i) => all.set(v, i * dim));
  const stamp = crypto.randomBytes(8), binTmp = `${binFile}.${process.pid}.tmp`, idxTmp = `${idxFile}.${process.pid}.tmp`;
  fs.writeFileSync(binTmp, Buffer.concat([Buffer.from(all.buffer, all.byteOffset, all.byteLength), stamp]));
  fs.writeFileSync(idxTmp, JSON.stringify({ keys, dim, ...extra, stamp: stamp.toString('hex') }));
  paths.moveIntoPlace(binTmp, binFile);
  paths.moveIntoPlace(idxTmp, idxFile);
  return { keys, vecs: all, dim, ...extra, stamp: stamp.toString('hex') };
}

function readVecIndex(binFile, idxFile) {
  try {
    const idx = JSON.parse(fs.readFileSync(idxFile, 'utf8')), b = fs.readFileSync(binFile);
    if (idx.stamp !== undefined && (typeof idx.stamp !== 'string' || !/^[0-9a-f]{16}$/.test(idx.stamp) || b.length < 8 || b.subarray(-8).toString('hex') !== idx.stamp)) return null;
    const size = b.byteLength - (idx.stamp !== undefined ? 8 : 0);
    const vecs = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + size));
    // An index from another meaning model is ignored until its source is embedded again.
    const sameModel = (idx.model || DEFAULT_EMBED_MODEL) === embedModel();
    return sameModel && vecs.length === idx.keys.length * idx.dim ? { ...idx, keys: idx.keys, vecs, dim: idx.dim } : null;
  } catch { return null; }
}

function load(home, project, kind = 'doc') {
  const key = cacheKey(home, project, kind);
  if (cache.has(key)) return cache.get(key);
  const f = files(home, project, kind); let loaded = readVecIndex(f.bin, f.idx);
  if (loaded && process.env.GABRIEL_LEARNED_DQ === '0' && Array.isArray(loaded.learned)) {
    const excluded = new Set(loaded.learned), keys = [], vecs = [];
    loaded.keys.forEach((k, i) => { if (!excluded.has(i)) { keys.push(k); vecs.push(...loaded.vecs.subarray(i * loaded.dim, (i + 1) * loaded.dim)); } });
    loaded = { ...loaded, keys, vecs: new Float32Array(vecs) };
  }
  cache.set(key, loaded);
  return loaded;
}

module.exports = { DQ_LEARN_MAX, DQ_LEARN_SIM, learnDq, undoLearnedDq, embedAll, load, writeVecIndex, readVecIndex };
