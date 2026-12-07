// "Question index": for each doc section, a few plain-language questions a developer might ask (doc-questions.json in the project's private folder, written once by a small model).
// Their meaning numbers let a question like "why is the browser blocking my request" find the CORS section even when the section never says that.
// One index per project and kind: dq.<project>.bin (kind 'doc') or dqc.<project>.bin (kind 'code'), each with an .idx.json, in the data folder.
// kind 'code' reads code-questions.json: {<ClassLabel>: [questions]}, the same shape as doc-questions.json.
//   embedAll(home, project, kind)  reads the questions file, writes the index files   (run: node brain.ts build-dq --project <name> [--code])
//   load(home, project, kind)      { keys, vecs, dim } or null when the index is not built (the map then works without it)
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';
import { dataDir } from '../core/rules.ts';
import * as paths from '../core/paths.ts';
import { embedModel, DEFAULT_EMBED_MODEL } from '../core/projects.ts';
import { getEmbedder } from '../core/embed.ts';
import { dbFile } from './shared.ts';
import { listMistakes } from '../learn/mk-learn.ts';
import { isRow, str, strOrNull } from '../types/db.ts';
import { isObj, errCode } from '../types/json.ts';
import type { Embedder } from '../core/embed.ts';

type Kind = 'doc' | 'code';
// A vector index: keys[i] owns vecs[i*dim .. (i+1)*dim). Extra fields (model, learned, targets) ride along in the .idx.json.
interface VecIndex<K = string> { [extra: string]: unknown; keys: K[]; vecs: Float32Array; dim: number; model?: string; learned?: number[]; stamp?: string }
// ponytail: a questions file is written by gabriel or its owner; each value is trusted as a list of question strings, like the JS code
const asList = (v: unknown): string[] => (Array.isArray(v) ? (v as string[]) : []);
const KIND_LIST: Kind[] = ['doc', 'code'];

const KINDS: Record<Kind, { src: string; tag: string }> = { doc: { src: 'doc-questions.json', tag: 'dq' }, code: { src: 'code-questions.json', tag: 'dqc' } };
const files = (home: string | undefined, project: string, kind: string = 'doc') => {
  const k = kind === 'doc' || kind === 'code' ? KINDS[kind] : undefined;
  if (!k) throw new Error('unknown question index kind: ' + kind);
  const dir = dataDir(home);
  return { q: path.join(paths.privateDir(project), k.src), bin: path.join(dir, `${k.tag}.${project}.bin`), idx: path.join(dir, `${k.tag}.${project}.idx.json`) };
};
const cacheKey = (home: string | undefined, project: string, kind: string) => `${project}|${dataDir(home)}|${kind}|${String(process.env.GABRIEL_LEARNED_DQ === '0')}`;
const cache = new Map<string, VecIndex | null>();   // key: project + data folder + kind; null = no index (checked once per process)

// a questions file as an object ({} when missing); other read errors throw
const readQs = (file: string): Record<string, unknown> => { try { const v = JSON.parse(fs.readFileSync(file, 'utf8')) as unknown; return isObj(v) ? v : {}; } catch (e) { if (errCode(e) === 'ENOENT') return {}; throw e; } };
const learnedName = (q: string, kind: string) => path.join(path.dirname(q), `learned-${(KINDS[kind as Kind] as { src: string } | undefined)?.src ?? ''}`);

async function embedAll(home: string | undefined, project: string, kind: string = 'doc', { embed }: { embed?: Embedder | null | undefined } = {}): Promise<{ questions: number; sections: number; dim: number }> {
  const f = files(home, project, kind), learned = learnedName(f.q, kind);
  const qs: Record<string, string[]> = {};
  for (const [k, list] of Object.entries(readQs(f.q))) qs[k] = asList(list);
  const base = Object.fromEntries(Object.entries(qs).map(([k, list]) => [k, new Set(list)]));
  for (const [k, list] of Object.entries(readQs(learned))) qs[k] = [...(qs[k] || []), ...asList(list)];
  for (const [k, list] of Object.entries(qs)) qs[k] = [...new Set(list)];
  const keys: string[] = [], texts: string[] = [], learnedRows: number[] = [];
  for (const [k, list] of Object.entries(qs)) for (const t of list) { if (!base[k]?.has(t)) learnedRows.push(keys.length); keys.push(k); texts.push(t); }
  if (!texts.length) {
    fs.rmSync(f.bin, { force: true }); fs.rmSync(f.idx, { force: true });
    cache.clear();
    return { questions: 0, sections: 0, dim: 0 };
  }
  embed = embed || await getEmbedder(false);
  if (!embed) throw new Error('the local meaning model is not installed');
  const out: number[][] = [];
  for (let i = 0; i < texts.length; i += 64) out.push(...(await embed(texts.slice(i, i + 64))));
  fs.mkdirSync(dataDir(home), { recursive: true });
  const { dim } = writeVecIndex(f.bin, f.idx, keys, out, { model: embedModel(), learned: learnedRows });
  cache.clear();
  return { questions: texts.length, sections: Object.keys(qs).length, dim };
}

const DQ_LEARN_MAX = 5, DQ_LEARN_SIM = 0.95;
function cosine(a: readonly number[], b: readonly number[]): number {
  let dot = 0, aa = 0, bb = 0;
  for (let i = 0; i < Math.min(a.length, b.length); i++) { const x = a[i] as number, y = b[i] as number; dot += x * y; aa += x * x; bb += y * y; }   // i < both lengths
  return aa && bb ? dot / Math.sqrt(aa * bb) : 0;
}

interface Skip { key: string; why: string }
async function learnDq(home: string | undefined, project: string, { minN = 2, dryRun = false, embed }: { minN?: number; dryRun?: boolean; embed?: Embedder | null | undefined } = {}): Promise<{ added: { kind: Kind; key: string; prompt: string }[]; skipped: Skip[] }> {
  embed = embed || await getEmbedder(false);
  if (!embed) throw new Error('the local meaning model is not installed');
  const db = new DatabaseSync(dbFile(home), { readOnly: true });
  let nodes: { key: string; kind: string; label: string | null; file: string | null }[];
  try { nodes = db.prepare('SELECT key, kind, label, file FROM nodes WHERE project = ?').all(project).filter(isRow).map((r) => ({ key: str(r, 'key'), kind: str(r, 'kind'), label: strOrNull(r, 'label'), file: strOrNull(r, 'file') })); }
  finally { db.close(); }
  const byKey = new Map(nodes.map((n) => [n.key, n]));
  const mistakes = listMistakes(home, { project, minN, limit: 10000 });
  const added: { kind: Kind; key: string; prompt: string }[] = [], skipped: Skip[] = [], pending = new Map<Kind, Record<string, string[]>>(), current = new Map<string, string[]>();
  const read = (kind: Kind, learned = false): Record<string, string[]> => {
    const f = files(home, project, kind), file = learned ? learnedName(f.q, kind) : f.q;
    const out: Record<string, string[]> = {};
    for (const [k, v] of Object.entries(readQs(file))) out[k] = asList(v);
    return out;
  };
  for (const kind of KIND_LIST) {
    const merged = { ...read(kind) };
    for (const [key, list] of Object.entries(read(kind, true))) merged[key] = [...(merged[key] || []), ...list];
    for (const [key, list] of Object.entries(merged)) current.set(`${kind}|${key}`, [...new Set(list)]);
    pending.set(kind, { ...read(kind, true) });
  }
  for (const mistake of mistakes) {
    const prompt = mistake.prompt.trim();
    if (!prompt) continue;
    for (const target of mistake.targets) {
      const node = byKey.get(target);
      if (!node) continue;
      const unprefixed = target.startsWith(`${project}:`) ? target.slice(project.length + 1) : target;
      const kind = unprefixed.startsWith('d|') ? 'doc' : unprefixed.startsWith('c|') ? 'code' : null;
      if (!kind) continue;
      const key = String(kind === 'doc' ? target : node.label);   // a null label is the key 'null', as in the JS code
      if (kind === 'code') {
        const sameLabel = nodes.filter((n) => n.kind === 'code' && String(n.label) === key);
        if (new Set(sameLabel.map((n) => n.file)).size > 1) { skipped.push({ key, why: 'label-many-files' }); continue; }
      }
      const pend = pending.get(kind) ?? {};
      const k = `${kind}|${key}`, learnedList = pend[key] || [];
      if (learnedList.length >= DQ_LEARN_MAX) { skipped.push({ key, why: 'max-learned' }); continue; }
      const prior = current.get(k) || [];
      if (prior.includes(prompt)) continue;
      const vectors = await embed([prompt, ...prior]);
      const first = vectors[0] ?? [];
      if (vectors.slice(1).some((v) => cosine(first, v) >= DQ_LEARN_SIM)) { skipped.push({ key, why: 'similar-question' }); continue; }
      pend[key] = [...learnedList, prompt];   // learnedList is pend[key] or []
      current.set(k, [...prior, prompt]);
      added.push({ kind, key, prompt });
    }
  }
  if (!dryRun) {
    for (const kind of KIND_LIST) {
      const f = files(home, project, kind), learnedFile = learnedName(f.q, kind), obj = pending.get(kind) ?? {};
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

async function undoLearnedDq(home: string | undefined, project: string, { embed }: { embed?: Embedder | null | undefined } = {}): Promise<void> {
  for (const kind of KIND_LIST) {
    const f = files(home, project, kind);
    fs.rmSync(learnedName(f.q, kind), { force: true });
  }
  await embedAll(home, project, 'doc', { embed });
  await embedAll(home, project, 'code', { embed });
}

function writeVecIndex<K>(binFile: string, idxFile: string, keys: K[], vectors: ArrayLike<number>[], extra: Record<string, unknown> = {}): VecIndex<K> {
  const dim = vectors[0]?.length || 0, all = new Float32Array(vectors.length * dim);
  vectors.forEach((v, i) => { all.set(v, i * dim); });
  const stamp = crypto.randomBytes(8), binTmp = `${binFile}.${process.pid}.tmp`, idxTmp = `${idxFile}.${process.pid}.tmp`;
  fs.writeFileSync(binTmp, Buffer.concat([Buffer.from(all.buffer, all.byteOffset, all.byteLength), stamp]));
  fs.writeFileSync(idxTmp, JSON.stringify({ keys, dim, ...extra, stamp: stamp.toString('hex') }));
  paths.moveIntoPlace(binTmp, binFile);
  paths.moveIntoPlace(idxTmp, idxFile);
  return { keys, vecs: all, dim, ...extra, stamp: stamp.toString('hex') };
}

function readVecIndex<K = string>(binFile: string, idxFile: string): VecIndex<K> | null {
  try {
    const raw = JSON.parse(fs.readFileSync(idxFile, 'utf8')) as unknown, b = fs.readFileSync(binFile);
    if (!isObj(raw) || !Array.isArray(raw.keys) || typeof raw.dim !== 'number') return null;
    const idx = raw as { [extra: string]: unknown; keys: K[]; dim: number; model?: unknown; stamp?: unknown };   // ponytail: keys and dim checked; keys are the writer's own
    if (idx.stamp !== undefined && (typeof idx.stamp !== 'string' || !/^[0-9a-f]{16}$/.test(idx.stamp) || b.length < 8 || b.subarray(-8).toString('hex') !== idx.stamp)) return null;
    const size = b.byteLength - (idx.stamp !== undefined ? 8 : 0);
    const vecs = new Float32Array(b.buffer.slice(b.byteOffset, b.byteOffset + size));
    // An index from another meaning model is ignored until its source is embedded again.
    const sameModel = (idx.model || DEFAULT_EMBED_MODEL) === embedModel();
    const learned = Array.isArray(idx.learned) ? (idx.learned as number[]) : undefined;
    return sameModel && vecs.length === idx.keys.length * idx.dim ? { ...idx, keys: idx.keys, vecs, dim: idx.dim, ...(learned ? { learned } : {}) } as VecIndex<K> : null;
  } catch { return null; }
}

function load(home: string | undefined, project: string, kind: string = 'doc'): VecIndex | null {
  const key = cacheKey(home, project, kind);
  if (cache.has(key)) return cache.get(key) ?? null;
  const f = files(home, project, kind); let loaded = readVecIndex(f.bin, f.idx);
  if (loaded && process.env.GABRIEL_LEARNED_DQ === '0' && Array.isArray(loaded.learned)) {
    const L = loaded, excluded = new Set(L.learned), keys: string[] = [], vecs: number[] = [];
    L.keys.forEach((k, i) => { if (!excluded.has(i)) { keys.push(k); vecs.push(...L.vecs.subarray(i * L.dim, (i + 1) * L.dim)); } });
    loaded = { ...loaded, keys, vecs: new Float32Array(vecs) };
  }
  cache.set(key, loaded);
  return loaded;
}

export type { VecIndex };
export { DQ_LEARN_MAX, DQ_LEARN_SIM, learnDq, undoLearnedDq, embedAll, load, writeVecIndex, readVecIndex, cosine };
