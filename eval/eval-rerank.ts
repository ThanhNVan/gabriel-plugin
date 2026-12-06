// Offline A/B experiment. No hook settings or active model files are changed.
// node eval-rerank.js [--set dev] [--cases file.json] [--json result.json] [--download]
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import * as mk from '../src/map/mk.ts';
import { homeDir } from '../src/core/rules.ts';
import * as paths from '../src/core/paths.ts';
import { getEmbedder } from '../src/core/embed.ts';
import { judge, judgeRendered } from '../eval/eval-map.ts';
import type { EvalCase } from './cases.ts';
import type { MapResult } from '../src/map/search.ts';

type Cand = NonNullable<MapResult['feat']>[number] & { z: number };
const argv = process.argv.slice(2);
const opt = (name: string) => argv.includes(name) ? argv[argv.indexOf(name) + 1] : undefined;

async function main() {
  const embed = await getEmbedder(false);
  if (!embed) throw new Error('local embedding model missing');
  const tf = await import('@huggingface/transformers');
  tf.env.allowRemoteModels = argv.includes('--download');
  const modelId = 'Xenova/ms-marco-MiniLM-L-6-v2';
  const settings = { cache_dir: path.join(paths.modelsDir(), 'rerank'), local_files_only: !argv.includes('--download') };
  tf.env.localModelPath = settings.cache_dir;
  console.log(`loading ${modelId} (${argv.includes('--download') ? 'download allowed in experiment cache' : 'local only'})`);
  const loadStart = Date.now();
  const tokenizer = await tf.AutoTokenizer.from_pretrained(modelId, settings);
  const model = await tf.AutoModelForSequenceClassification.from_pretrained(modelId, { ...settings, dtype: 'q8', session_options: { intraOpNumThreads: 2 } });
  const loadMs = Date.now() - loadStart;
  const score = async (q: string, passages: string[]) => {
    const out: number[] = [];
    for (let i = 0; i < passages.length; i += 8) {
      const part = passages.slice(i, i + 8);
      const features = tokenizer(part.map(() => q), { text_pair: part, padding: true, truncation: true });
      const result = (await model(features)) as { logits: { data: ArrayLike<number> } };   // transformers types the model output as any
      out.push(...Array.from(result.logits.data));
    }
    return out;
  };
  const probe = await score('How many people live in Berlin?', ['Berlin has a population of 3,520,031 registered inhabitants.', 'New York City is famous for its museums.']);
  assert.ok((probe[0] ?? 0) > (probe[1] ?? 0), 'the model must rank the relevant passage higher');
  console.log(`model ready in ${loadMs} ms; relevance self-check passed`);
  const project = mk.defaultProject() || '';
  const weights = (JSON.parse(fs.readFileSync(path.join(paths.privateDir(project), 'rank.json'), 'utf8')) as { w: number[] }).w;
  const cases = (JSON.parse(fs.readFileSync(opt('--cases') || path.join(paths.privateDir(project), 'eval-cases.json'), 'utf8')) as EvalCase[]).filter((c) => !c.known && (!c.project || c.project === mk.defaultProject()) && (!opt('--set') || c.set === opt('--set')));
  type Row = { c: EvalCase; base: string; reranked: string; baseRendered: string; rerankedRendered: string; poolHit: boolean | null; totalMs: number; rerankMs: number; docs: string[] };
  const rows: Row[] = [];
  for (const c of cases) {
    const { doc = '', sec } = c;   // locals keep their narrowing inside the callbacks
    const start = Date.now(), pv = (await embed([c.q]))[0] ?? null;
    const base = mk.search(homeDir(), c.q, { pv, feat: true, learn: false });
    let reranked = base, rerankMs = 0, candidates: Cand[] = [];
    if (base?.feat?.length) {
      const seen = new Set<string>();
      candidates = base.feat.map((r) => ({ ...r, z: r.f.reduce((s, v, i) => s + v * (weights[i] || 0), 0) })).sort((a, b) => b.z - a.z).filter((r) => {
        const k = r.n.file + '::' + String(r.n.section);
        if (seen.has(k)) return false; seen.add(k); return true;
      }).slice(0, 40);
      const t = Date.now(), scores = await score(c.q, candidates.map((r) => String(r.n.section) + ': ' + String(r.n.text)));
      const docs = mk.rankDocs(candidates.map((r, i) => ({ n: r.n, f: [1 / (1 + Math.exp(-(scores[i] ?? 0)))] })), [1]).map((r) => ({ n: r.n, a: r.z }));
      reranked = { ...base, docs };
      rerankMs = Date.now() - t;
    }
    rows.push({ c, base: judge(c, base), reranked: judge(c, reranked), baseRendered: judgeRendered(c, base), rerankedRendered: judgeRendered(c, reranked), poolHit: c.doc ? candidates.some((r) => new RegExp(doc, 'i').test(r.n.file) && (!sec || new RegExp(sec, 'i').test(String(r.n.section)))) : null, totalMs: Date.now() - start, rerankMs, docs: reranked?.docs.map((d) => d.n.file + ' > ' + String(d.n.section)) || [] });
    if (rows.length % 5 === 0) console.log(`progress ${rows.length}/${cases.length}`);
  }
  const positives = rows.filter((r) => !r.c.none), negatives = rows.filter((r) => r.c.none);
  console.log(JSON.stringify({ questions: rows.length, base: positives.filter((r) => r.base === 'OK').length, reranked: positives.filter((r) => r.reranked === 'OK').length, baseRendered: positives.filter((r) => r.baseRendered === 'OK').length, rerankedRendered: positives.filter((r) => r.rerankedRendered === 'OK').length, total: positives.length, quiet: negatives.filter((r) => r.reranked === 'OK').length, negatives: negatives.length, maxMs: Math.max(...rows.map((r) => r.totalMs)), averageMs: Math.round(rows.reduce((s, r) => s + r.totalMs, 0) / rows.length), loadMs }));
  const jsonFile = opt('--json');
  if (jsonFile) fs.writeFileSync(jsonFile, JSON.stringify(rows, null, 2) + '\n');
  await model.dispose();
}
main().catch((e: unknown) => { console.error(e); process.exitCode = 1; });
