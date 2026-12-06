// Try another embedding model for the default map, in a throwaway home, without touching the live map.
//   node eval-model.ts <name> [--grid 0.15,0.25,...]     name is a key of MODELS below (or "minilm" for the current one)
// It builds a map in %TEMP%\mk-model-<name> with that model, runs the written-down questions (eval-mk-cases.json)
// for several similarity floors, and prints strict pass rates per set. Pick the floor on `dev` only.
// Gate = floor + 0.1 and span = 0.35, the same shape as the live calibration (mk.ts SIM_FLOOR/SIM_GATE/SIM_SPAN).
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as mk from '../src/map/mk.ts';
import { dataDir } from '../src/core/rules.ts';
import * as paths from '../src/core/paths.ts';
import type { EvalCase } from './cases.ts';
import type { MapResult } from '../src/map/search.ts';

// pooling and prefixes for one model; out = a model that pools itself (the name of its output); load = from_pretrained options
type Model = { id: string; pooling?: string; q?: string; p?: string; out?: string; load?: Record<string, unknown> };
// transformers types the pipeline and the model output loosely; this is the part used here
type Ext = (texts: string[], o?: Record<string, unknown>) => Promise<{ tolist: () => number[][] }>;

const Q_BGE = 'Represent this sentence for searching relevant passages: ';
const MODELS: Partial<Record<string, Model>> = {
  minilm: { id: 'Xenova/all-MiniLM-L6-v2', pooling: 'mean' },
  'bge-small': { id: 'Xenova/bge-small-en-v1.5', pooling: 'cls', q: Q_BGE },
  'bge-base': { id: 'Xenova/bge-base-en-v1.5', pooling: 'cls', q: Q_BGE },
  'gte-base': { id: 'Xenova/gte-base', pooling: 'mean' },
  'e5-base': { id: 'Xenova/e5-base-v2', pooling: 'mean', q: 'query: ', p: 'passage: ' },
  mpnet: { id: 'Xenova/all-mpnet-base-v2', pooling: 'mean' },
  arctic: { id: 'Snowflake/snowflake-arctic-embed-m', pooling: 'cls', q: Q_BGE },
  'arctic-v15': { id: 'Snowflake/snowflake-arctic-embed-m-v1.5', pooling: 'cls', q: Q_BGE },
  'jina-code': { id: 'jinaai/jina-embeddings-v2-base-code', pooling: 'mean' },
  // community ONNX copies: the nomic-ai and codesage repos have no ONNX file
  coderank: { id: 'Zenabius/CodeRankEmbed-onnx', pooling: 'cls', q: 'Represent this query for searching relevant code: ' },
  // no q8 file; the ONNX output is already pooled ('sentence_embedding'), so it skips the feature-extraction pipeline
  'codesage-small': { id: 'Teradata/codesage-small-v2', out: 'sentence_embedding', load: { dtype: 'fp32', model_file_name: 'model-fp32' } },
  tuned: { id: 'local/gabriel-tuned', pooling: 'mean' },   // the live tuned model, read from paths.modelsDir()
};
const name = process.argv[2] ?? '', M = MODELS[name];
if (!M) { console.log('models: ' + Object.keys(MODELS).join(', ')); process.exit(1); }
const gi = process.argv.indexOf('--grid');
const grid = ((gi > 0 ? process.argv[gi + 1] : undefined) ?? '0.15,0.25,0.35,0.45,0.55,0.65').split(',').map(Number);
const home = path.join(os.tmpdir(), 'mk-model-' + name);
const rx = (s: string) => new RegExp(s, 'i');

function judge(c: EvalCase, res: MapResult | null) {   // same rules as eval-map.ts judge, without notProject
  if (c.none) return res ? 'LEAK' : 'OK';
  const docs = res ? res.docs : [], code = res ? res.code : [];
  const { doc, sec, code: codeRx } = c;   // locals keep their narrowing inside the callbacks
  const docFile = doc ? docs.some((d) => rx(doc).test(d.n.file)) : null;
  const docSec = doc ? docs.some((d) => rx(doc).test(d.n.file) && (!sec || rx(sec).test(d.n.section || ''))) : null;
  const codeOk = codeRx ? code.some((x) => rx(codeRx).test(x.n.label)) : null;
  const strict = c.any ? (docSec || codeOk) : [docSec, codeOk].filter((v) => v !== null).every(Boolean);
  if (strict) return 'OK';
  const lenient = c.any ? (docFile || codeOk) : [docFile, codeOk].filter((v) => v !== null).every(Boolean);
  return lenient ? 'DOC' : 'FAIL';
}

void (async () => {
  const tf = await import('@huggingface/transformers');
  const dir = path.join(os.tmpdir(), 'mk-model-cache');
  tf.env.cacheDir = dir; tf.env.allowRemoteModels = true;
  tf.env.localModelPath = paths.modelsDir(); tf.env.allowLocalModels = true;   // for local/... ids, as in getEmbedder()
  const t0 = Date.now();
  let ext: Ext;
  const out = M.out;
  if (out) {   // model with its own pooling: tokenize, run, read the named output, normalize
    const tok = await tf.AutoTokenizer.from_pretrained(M.id), model = await tf.AutoModel.from_pretrained(M.id, M.load);
    ext = async (texts) => {
      const o = ((await model(tok(texts, { padding: true, truncation: true, max_length: 1024 }))) as Partial<Record<string, { normalize: (p: number, dim: number) => { tolist: () => number[][] } }>>)[out];
      if (!o) throw new Error(`model output ${out} missing`);
      return o.normalize(2, -1);
    };
  } else ext = await tf.pipeline('feature-extraction', M.id, M.load || { dtype: 'q8' });
  console.log(`${name}: model ${M.id} loaded in ${Date.now() - t0} ms`);
  const run = async (texts: string[], pre: string | undefined) => (await ext(texts.map((t) => (pre || '') + t), { pooling: M.pooling, normalize: true })).tolist();
  const passage = (texts: string[]) => run(texts, M.p), query = (texts: string[]) => run(texts, M.q);

  fs.mkdirSync(dataDir(home), { recursive: true });
  const b0 = Date.now();
  const r = await mk.build(home, { embed: passage, log: (m) => { console.log(m); }, progress: (n, total, phase) => { if (n === total || n % 320 === 0) console.log(`meaning numbers, ${phase} ${n}/${total} (${Math.round((100 * n) / total)}%)`); } });
  console.log(`built map in ${Date.now() - b0} ms: ${r.docs} docs, ${r.vectors} vectors`);

  const cases = (JSON.parse(fs.readFileSync(path.join(paths.privateDir(String(mk.defaultProject())), 'eval-cases.json'), 'utf8')) as EvalCase[]).filter((c) => !c.known);
  const pvs: (number[] | undefined)[] = [];
  const q0 = Date.now();
  for (const c of cases) pvs.push((await query([c.q]))[0]);
  console.log(`embedded ${cases.length} questions, ${Math.round((Date.now() - q0) / cases.length)} ms each`);

  const rate = (rs: string[]) => (rs.length ? `${rs.filter((x) => x === 'OK').length}/${rs.length} ${Math.round((100 * rs.filter((x) => x === 'OK').length) / rs.length)}%` : '-');
  const lenient = (rs: string[]) => `${Math.round((100 * rs.filter((x) => x === 'OK' || x === 'DOC').length) / Math.max(rs.length, 1))}%`;
  const rows: { f: number | null; all: string; dev: string; held: string; fresh: string; docOrCode: string; quiet: string }[] = [];
  for (const [k, f] of [null, ...grid].entries()) {   // null = words only, no meaning
    console.log(`scoring ${f === null ? 'words only' : 'floor ' + String(f)} (${k + 1}/${grid.length + 1})`);
    const res = cases.map((c, i) => judge(c, mk.search(home, c.q, f === null ? { learn: false } : { pv: pvs[i] ?? null, learn: false, simFloor: f, simSpan: 0.35, simGate: f + 0.1 })));
    const pick = (fn: (c: EvalCase) => boolean | undefined) => res.filter((_, i) => { const c = cases[i]; return c ? fn(c) : false; });
    const pos = pick((c) => !c.none), neg = pick((c) => c.none);
    rows.push({ f, all: rate(pos), dev: rate(pick((c) => !c.none && c.set === 'dev')), held: rate(pick((c) => !c.none && c.set === 'held')), fresh: rate(pick((c) => !c.none && c.set === 'fresh')), docOrCode: lenient(pos), quiet: rate(neg) });
  }
  console.log(`\n${name} (${M.id})  floor | all default-project | dev | held | fresh | right doc or code | unrelated quiet`);
  for (const x of rows) console.log(`  ${x.f === null ? 'words only' : 'floor ' + x.f.toFixed(2)} | ${x.all} | ${x.dev} | ${x.held} | ${x.fresh} | ${x.docOrCode} | ${x.quiet}`);
  process.exit(0);
})();
