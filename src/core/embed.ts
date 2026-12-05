// Meaning: the small local embedding model and the vectors file (data/vectors.json). Vectors are keyed by text hash.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { dataDir, writeAtomic } from './rules.ts';
import * as paths from './paths.ts';
import { embedModel, DEFAULT_EMBED_MODEL } from './projects.ts';
import { isObj, readJson } from '../types/json.ts';

const BASE_MODEL = DEFAULT_EMBED_MODEL;                              // 23 MB, 384 numbers per text; the model setup downloads
const LOCAL_ID = /^local\/[a-z0-9][a-z0-9_-]{0,63}$/i;               // a tuned model: <modelsDir>/local/<name>/, read from disk only (src/tune)
const vecFile = (home?: string) => path.join(dataDir(home), 'vectors.json');

// A text to embed: a rules node or a map node with its text.
interface EmbedNode { section?: string | null; text: string; inContext?: boolean }
// texts -> one vector (number list) per text
type Embedder = (texts: string[]) => Promise<number[][]>;

const embedText = (n: EmbedNode) => (n.section ? n.section + ': ' : '') + n.text.slice(0, 300);
const ehash = (n: EmbedNode) => crypto.createHash('sha1').update(embedText(n)).digest('hex').slice(0, 16);
const withTimeout = <T>(p: Promise<T>, ms: number): Promise<T> => Promise.race([p, new Promise<never>((_, rej) => setTimeout(() => { rej(new Error('timeout')); }, ms))]); // the CLI exits on its own, so a pending timer is fine

// P7 adapter: Tensor.tolist() has an untyped list result (transformers utils/tensor.d.ts:251). Check it is a list of number lists.
function toVectors(raw: unknown): number[][] {
  if (!Array.isArray(raw)) throw new Error('embedder: expected an array');
  return (raw as unknown[]).map((row, i) => {
    if (!Array.isArray(row) || !(row as unknown[]).every((x) => typeof x === 'number')) throw new Error(`embedder: row ${i} is not numbers`);
    return row as number[];
  });
}

const embedders = new Map<string, Promise<Embedder | null>>();   // model id -> embedder promise (one load per model per process)
function getEmbedder(allowDownload = false, model: string = embedModel()): Promise<Embedder | null> { // null when the package or the model is not installed; never throws
  if (process.env.GABRIEL_NO_DOWNLOAD === '1') allowDownload = false;   // setup --skip-model: words-only, never fetch the model
  const local = model.startsWith('local/');
  if (local) allowDownload = false;                                     // a tuned model is never downloaded
  let p = embedders.get(model);
  if (!p) {
    p = (async (): Promise<Embedder | null> => {
      if (local && !LOCAL_ID.test(model)) return null;
      const dir = paths.modelsDir();
      if (local && !fs.existsSync(path.join(dir, ...model.split('/')))) return null;   // tuned model not exported yet: words-only
      const tf = await import('@huggingface/transformers');
      tf.env.cacheDir = dir; tf.env.localModelPath = dir; tf.env.allowLocalModels = true; tf.env.allowRemoteModels = allowDownload;
      const ext = await tf.pipeline('feature-extraction', model, { dtype: 'q8', local_files_only: !allowDownload });
      return async (texts: string[]) => toVectors((await ext(texts, { pooling: 'mean', normalize: true })).tolist());
    })().catch(() => null);
    embedders.set(model, p);
  }
  return p;
}

function readVectors(home: string | undefined, model: string): Map<string, Float32Array> | null { // Map hash -> Float32Array, or null when absent or made by another model
  try {
    const v = readJson(vecFile(home));
    if (!isObj(v) || v.model !== model || !isObj(v.vec)) return null;
    const out = new Map<string, Float32Array>();
    for (const [h, b64] of Object.entries(v.vec)) {
      if (typeof b64 !== 'string') return null;
      const b = Buffer.from(b64, 'base64'); out.set(h, new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)));
    }
    return out;
  } catch { return null; }
}

async function embedNodes(home: string | undefined, g: { nodes: EmbedNode[] }, embedFn: Embedder, model: string = embedModel()): Promise<{ total: number; added: number }> { // vectors are keyed by text hash, so only new or changed text is embedded
  const old = readVectors(home, model) || new Map<string, Float32Array>(), want = new Map<string, string>(), vecs = new Map<string, Float32Array>();
  for (const n of g.nodes) if (!n.inContext) want.set(ehash(n), embedText(n));
  const missing = [...want].filter(([h]) => !old.has(h));
  for (const h of want.keys()) { const v = old.get(h); if (v) vecs.set(h, v); }
  if (missing.length) {
    const got = await embedFn(missing.map(([, t]) => t));
    missing.forEach(([h], i) => { const row = got[i]; if (!row) throw new Error(`embedder: no vector for text ${i}`); vecs.set(h, Float32Array.from(row)); });
  }
  const vec: Record<string, string> = {};
  for (const [h, v] of vecs) vec[h] = Buffer.from(v.buffer, v.byteOffset, v.byteLength).toString('base64');
  writeAtomic(vecFile(home), JSON.stringify({ model, dim: [...vecs.values()][0]?.length || 0, vec }));
  return { total: vecs.size, added: missing.length };
}

// The id in use now: embedModel() (env, then projects.json, then the default). BASE_MODEL is always the downloaded one.
export type { EmbedNode, Embedder };
export { BASE_MODEL, embedText, ehash, withTimeout, toVectors, getEmbedder, readVectors, embedNodes };
