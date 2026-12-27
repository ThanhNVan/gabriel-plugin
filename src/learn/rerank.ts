// Meaning: an optional local reranker. It scores (question, code text) pairs and keeps the best pool items. Off unless a model is set. Never throws.
import fs from 'node:fs';
import path from 'node:path';
import * as paths from '../core/paths.ts';
import { rerankModel, getProject } from '../core/projects.ts';
import { codeRankFile, loadRankFile, rowScore } from '../map/rank.ts';
import { codeText, richText } from '../map/code-text.ts';
import { withTimeout } from '../core/embed.ts';
import { exactLines } from '../map/repo.ts';
import type { Rank } from '../map/rank.ts';
import type { PoolItem } from '../map/search-code.ts';

type Scorer = (q: string, texts: string[]) => Promise<number[]>;   // one score per text, higher = better
// A search result as the reranker reads it. ponytail: a new pick has a short node (label, file, kind), like the JS code; format.ts reads it structurally
interface RHit { a: number; n: { id?: number | null; label: string; file?: string | null; kind?: string; loc?: string | null; exact?: boolean; moved?: boolean }; chain?: boolean; rs?: number }
interface RRes { project?: string; pool?: PoolItem[] | undefined; code?: RHit[]; more?: { label: string; id: number }[] | undefined; also?: RRes[] }
const MORE_CODE = 12;   // class names listed after the shown code lines (ranks 9 to 20). 2026-12-27: 11 of 67 known misses sat there

const envNumber = (name: string, fallback: number) => process.env[name] === undefined || Number.isNaN(Number(process.env[name])) ? fallback : Number(process.env[name]);
const TRIM_FLOOR = envNumber('GABRIEL_TRIM_FLOOR', -Infinity);
const TRIM_GAP = envNumber('GABRIEL_TRIM_GAP', Infinity);
const LOCAL_ID = /^local\/[a-z0-9][a-z0-9_-]{0,63}$/i;   // a tuned model: <modelsDir>/local/<name>/, read from disk only (same rule as embed.ts)
const rerankers = new Map<string, Promise<Scorer | null>>();                             // dir|model -> scorer promise (one load per model per process)
const codeRankCache = new Map<string, Rank | null>();                         // project|file|mtime -> validated code rank file

function loadCodeRank(project: string | undefined): Rank | null {
  if (!project || process.env.GABRIEL_CODE_RANK === '0') return null;
  const override = process.env.GABRIEL_CODE_RANK_FILE;
  const file = override ? path.resolve(override) : codeRankFile(project);
  let mtime = 0;
  try { mtime = fs.statSync(file).mtimeMs; } catch { return null; }
  const key = `${project}|${file}|${mtime}`;
  if (!codeRankCache.has(key)) codeRankCache.set(key, loadRankFile(file, 'code'));
  return codeRankCache.get(key) ?? null;
}

function getReranker(model: string | null | undefined = rerankModel(), dir: string = paths.modelsDir()): Promise<Scorer | null> { // scorer = async (q, texts) => number[]; null when not usable
  if (!model) return Promise.resolve(null);
  const key = dir + '|' + model;
  if (!rerankers.has(key)) rerankers.set(key, (async (): Promise<Scorer | null> => {
    if (!LOCAL_ID.test(model)) return null;
    if (!fs.existsSync(path.join(dir, ...model.split('/')))) return null;   // tuned model not exported yet
    const tf = await import('@huggingface/transformers');
    tf.env.cacheDir = dir; tf.env.localModelPath = dir; tf.env.allowLocalModels = true; tf.env.allowRemoteModels = false;
    const tokenizer = await tf.AutoTokenizer.from_pretrained(model);
    // The onnx memory arena keeps every batch's buffers: about 1 GB after a few reranks in a long-lived MCP server. Off = slower, but the memory goes back.
    const net = await tf.AutoModelForSequenceClassification.from_pretrained(model, { dtype: 'q8', local_files_only: true, session_options: { enableCpuMemArena: false, enableMemPattern: false } });
    return async (q: string, texts: string[]) => {
      const inputs = tokenizer(new Array(texts.length).fill(q), { text_pair: texts, padding: true, truncation: true, max_length: 256 });
      const { logits } = (await net(inputs)) as { logits: { data: ArrayLike<number> } };   // P7 adapter: transformers types the model output as any
      return Array.from(logits.data);   // one logit per text
    };
  })().catch(() => null));
  return rerankers.get(key) ?? Promise.resolve(null);
}

function trimByScore<T extends { rs?: unknown }>(items: T[], { floor, gap }: { floor: number; gap: number }): T[] {
  const kept: T[] = [];
  let previous: number | undefined, stopped = false;
  for (const item of items) {
    if (typeof item.rs !== 'number' || Number.isNaN(item.rs)) { kept.push(item); continue; }
    if (stopped || item.rs < floor || (previous !== undefined && previous - item.rs > gap)) { stopped = true; continue; }
    kept.push(item);
    previous = item.rs;
  }
  return kept;
}

// richText lives in mk.ts (re-exported below for the callers that import it from here)
async function rerankCode<R extends RRes | null | undefined>(res: R, q: string, score: unknown, { max = 6, rich = false, project: optProject }: { max?: number; rich?: boolean; project?: string } = {}): Promise<R> {   // returns a new object; the input is never changed
  if (!res || !Array.isArray(res.pool) || !res.pool.length || typeof score !== 'function') return res;
  try {
    const cache = new Map<string, string[] | false>(), project = res.project || optProject || '';   // the search result carries project (mk.ts search)
    const texts = res.pool.map((p) => (rich ? richText(p.label, p.file, project, cache) : codeText(p.label, p.file)));
    const out: unknown = await (score as Scorer)(q, texts);
    if (!Array.isArray(out) || out.length !== texts.length || !out.every(Number.isFinite)) return res;
    const s = out as number[], at = (i: number) => s[i] ?? 0, pool0 = res.pool;   // a bad scorer output keeps today's list
    const ranks = pool0.map((_, i) => i).sort((a, b) => (at(b) - at(a)) || (a - b));
    const rankIndex = new Map(ranks.map((i, rank) => [i, rank]));
    const pool = pool0.map((item, i) => {
      const g = Array.isArray(item.g) ? item.g.slice() : [];
      g[10] = at(i);
      g[11] = (rankIndex.get(i) ?? 0) / pool0.length;
      return { ...item, rs: at(i), g };
    });
    const rank = loadCodeRank(project);
    const gOf = (i: number) => pool[i]?.g ?? [];
    const order = pool.map((_, i) => i).sort((a, b) => rank ? (rowScore(rank, gOf(b)) - rowScore(rank, gOf(a))) || (a - b) : (at(b) - at(a)) || (a - b));   // ties keep pool order
    const old = new Map((res.code || []).filter((c) => !c.chain).map((c) => [c.n.label, c]));
    const picked = order.slice(0, max).flatMap((i): RHit[] => {
      const p = pool0[i]; if (!p) return [];
      const prev = old.get(p.label);
      return [prev ? { ...prev, a: at(i), rs: at(i) } : { a: at(i), rs: at(i), n: { id: p.id, label: p.label, file: p.file, kind: 'code' } }];   // the id lets gabriel_read open it
    });
    // a chain item follows the hit it came after (its source) when that hit is picked; the rest go last. A picked label never shows twice.
    const pickedLabels = new Set(picked.map((c) => c.n.label)), after = new Map<string, RHit[]>(), rest: RHit[] = [];
    let src: string | null = null;
    for (const c of res.code || []) {
      if (!c.chain) { src = c.n.label; continue; }
      if (pickedLabels.has(c.n.label)) continue;
      if (src && pickedLabels.has(src)) { const list = after.get(src); if (list) list.push(c); else after.set(src, [c]); } else rest.push(c);
    }
    const code = [...picked.flatMap((c) => [c, ...(after.get(c.n.label) || [])]), ...rest];
    let trimmed = code;
    try { trimmed = trimByScore(code, { floor: TRIM_FLOOR, gap: TRIM_GAP }); } catch { /* keep the untrimmed list */ }
    const shown = new Set(trimmed.map((c) => c.n.label));
    const more = order.slice(max).flatMap((i) => { const p = pool0[i]; return p && !shown.has(p.label) ? [{ label: p.label, id: p.id }] : []; }).slice(0, MORE_CODE);
    return { ...res, code: trimmed, pool, more };
  } catch {
    return res;
  }
}

// The main set and each also set, reranked. Same object when nothing changed.
const LIVE_POOL = 50;   // live map: score the first 50 pool items (all of POOL). Held-out 150, 2026-12-07: 20 = 77 strict / 91 doc-or-code at 2.6 s median, 30 = 79 / 93, 50 = 83 / 97 at 3.3 s. At 20, most "meaning" items sat past the cut
async function rerankPool<R extends RRes>(r: R, q: string, score: unknown): Promise<R> { const c = Array.isArray(r.pool) && r.pool.length > LIVE_POOL ? { ...r, pool: r.pool.slice(0, LIVE_POOL) } : r, o = await rerankCode(c, q, score, { rich: true, max: envNumber('GABRIEL_CODE_MAX', 8) }); return o === c ? r : o; }
async function rerankSets<R extends RRes>(res: R, q: string, score: unknown): Promise<R> {
  const top = await rerankPool(res, q, score);
  const also = await Promise.all((res.also || []).map((r) => rerankPool(r, q, score)));
  const pairs: [RRes, RRes][] = [[res, top], ...(res.also || []).map((r, i): [RRes, RRes] => [r, also[i] ?? r])];
  if (pairs.every(([old, neu]) => old === neu)) return res;
  for (const [old, neu] of pairs) {   // exact line numbers for the new items only
    const P = neu.project === undefined ? undefined : getProject(neu.project);
    if (old === neu || !P?.repo || !fs.existsSync(P.repo)) continue;
    const had = new Set((old.code || []).map((c) => c.n.label));
    try { exactLines(P.repo, (neu.code || []).filter((c) => !had.has(c.n.label)), P.repoBase ?? ''); } catch { /* keep the line-less items */ }
  }
  return { ...top, also };
}

// Rerank the whole result inside msLeft ms. Returns res itself on any problem.
async function rerankMap<R extends RRes | null | undefined>(res: R, q: string, score: unknown, msLeft: number): Promise<R> {
  if (!res || typeof score !== 'function' || !(msLeft > 0)) return res;
  try {
    return await withTimeout(rerankSets(res, q, score), msLeft);
  } catch {
    return res;
  }
}

export type { Scorer, RHit, RRes };
export { rerankModel, getReranker, rerankCode, rerankPool, rerankMap, richText, trimByScore, TRIM_FLOOR, TRIM_GAP, LIVE_POOL };
