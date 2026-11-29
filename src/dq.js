// "Question index": for each doc section, a few plain-language questions a developer might ask (doc-questions.json in the project's private folder, written once by a small model).
// Their meaning numbers let a question like "why is the browser blocking my request" find the CORS section even when the section never says that.
// One index per project and kind: dq.<project>.bin (kind 'doc') or dqc.<project>.bin (kind 'code'), each with an .idx.json, in the data folder.
// kind 'code' reads code-questions.json: {<ClassLabel>: [questions]}, the same shape as doc-questions.json.
//   embedAll(home, project, kind)  reads the questions file, writes the index files   (run: node brain.js build-dq --project <name> [--code])
//   load(home, project, kind)      { keys, vecs, dim } or null when the index is not built (the map then works without it)
const fs = require('fs');
const path = require('path');
const { dataDir } = require('./rules.js');
const paths = require('./paths.js');
const { embedModel, DEFAULT_EMBED_MODEL } = require('./projects.js');

const KINDS = { doc: { src: 'doc-questions.json', tag: 'dq' }, code: { src: 'code-questions.json', tag: 'dqc' } };
const files = (home, project, kind = 'doc') => {
  const k = KINDS[kind];
  if (!k) throw new Error('unknown question index kind: ' + kind);
  const dir = dataDir(home);
  return { q: path.join(paths.privateDir(project), k.src), bin: path.join(dir, `${k.tag}.${project}.bin`), idx: path.join(dir, `${k.tag}.${project}.idx.json`) };
};
const cacheKey = (home, project, kind) => project + '|' + dataDir(home) + '|' + kind;
const cache = new Map();   // key: project + data folder + kind; null = no index (checked once per process)

async function embedAll(home, project, kind = 'doc') {
  const f = files(home, project, kind), qs = JSON.parse(fs.readFileSync(f.q, 'utf8')), keys = [], texts = [];
  for (const [k, list] of Object.entries(qs)) for (const t of list) { keys.push(k); texts.push(t); }
  const embed = await require('./embed.js').getEmbedder(false);
  if (!embed) throw new Error('the local meaning model is not installed');
  const out = [];
  for (let i = 0; i < texts.length; i += 64) out.push(...(await embed(texts.slice(i, i + 64))));
  const dim = out[0].length, all = new Float32Array(out.length * dim);
  out.forEach((v, i) => all.set(v, i * dim));
  fs.mkdirSync(dataDir(home), { recursive: true });
  fs.writeFileSync(f.bin, Buffer.from(all.buffer, all.byteOffset, all.byteLength));
  fs.writeFileSync(f.idx, JSON.stringify({ keys, dim, model: embedModel() }));
  cache.delete(cacheKey(home, project, kind));
  return { questions: texts.length, sections: Object.keys(qs).length, dim };
}

function load(home, project, kind = 'doc') {
  const key = cacheKey(home, project, kind);
  if (cache.has(key)) return cache.get(key);
  let loaded = null;
  try {
    const f = files(home, project, kind), idx = JSON.parse(fs.readFileSync(f.idx, 'utf8')), b = fs.readFileSync(f.bin);
    const vecs = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength));
    // an index made by another meaning model is ignored (no index, like a missing one) until build-dq runs again
    const sameModel = (idx.model || DEFAULT_EMBED_MODEL) === embedModel();   // an index without a "model" field was made by the default model
    loaded = sameModel && vecs.length === idx.keys.length * idx.dim ? { keys: idx.keys, vecs, dim: idx.dim } : null;
  } catch { loaded = null; }
  cache.set(key, loaded);
  return loaded;
}

module.exports = { embedAll, load };
