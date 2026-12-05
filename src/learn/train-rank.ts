// Train the doc or code ranking for one project's map from eval-cases.json.
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { rankDocs, codeRankFile } from '../map/rank.ts';
import { defaultProject, dbFile, CODE_NAMES, dot } from '../map/shared.ts';
import { search } from '../map/search.ts';
import { txt } from '../map/search-code.ts';
import type { PoolItem } from '../map/search-code.ts';
import { listMistakes } from './mk-learn.ts';
import { homeDir } from '../core/rules.ts';
import * as paths from '../core/paths.ts';
import { getProject } from '../core/projects.ts';
import { getEmbedder } from '../core/embed.ts';
import { isObj, asStrings } from '../types/json.ts';
import { loadCases } from '../../eval/cases.js';
import { getReranker, rerankPool, LIVE_POOL } from './rerank.ts';
import * as nnRank from './nn-rank.ts';
const MISTAKE_ROW_W = 0.5, MAX_CODE = 6;

// One eval case (eval-cases.json). ponytail: eval/cases.js is not typed yet (B7); the file is the owner's, trusted like the JS code
interface Case { id?: string; q: string; doc?: string; sec?: string; code?: string; project?: string; known?: boolean; none?: boolean; set?: string }
const readCases = loadCases as (file: string, opts: { half?: string | undefined }) => Case[];
interface RowNode { label?: string | null; file?: string | null; section?: string | null; key?: string }
interface QRow { n: RowNode; f: number[]; y: boolean }   // one candidate: its features and whether it is the right one
interface QGroup { c: Case; kind?: string; area: string | null; base: boolean; rows: QRow[]; mistake?: boolean; weight?: number; pv?: ArrayLike<number> | undefined }
interface Stats { mean: number[]; std: number[] }
type Fitted = { type: 'linear'; w: number[] } | { type: 'nn'; net: nnRank.Ensemble; stats: Stats | null };
type ModelArg = Fitted | number[];   // a plain number list = linear weights
const at = (a: ArrayLike<number>, i: number) => a[i] ?? 0;

const argv = process.argv.slice(2);
// ponytail: a flag with no value after it falls back to the default
const opt = (n: string, d?: string | number): string | undefined => { const i = argv.indexOf(n); return (i >= 0 ? argv[i + 1] : undefined) ?? (d === undefined ? undefined : String(d)); };
const NAMES = ['activation', 'words', 'heading words', 'meaning', 'heading meaning', 'word coverage', 'heading coverage', 'file size', 'first chunk of file', 'depth', 'meaning vs best', 'heading meaning vs best', 'coverage vs best', 'findings or backlog doc', 'non-developer or README', 'best meaning in section', 'query share of chunk', 'file best meaning vs best', 'file word share', 'problem question and findings doc', 'core doc', 'question meaning', 'question meaning vs best'];
const LAMBDA = Number(opt('--l2', 0.01));
const rx = (s: string) => new RegExp(s, 'i');

function train(qs: QGroup[], l2 = LAMBDA, iters = 1200, { rowW = false } = {}) {
  const d = qs[0]?.rows[0]?.f.length || NAMES.length, w = new Array<number>(d).fill(0), m = new Array<number>(d).fill(0), v = new Array<number>(d).fill(0);
  const use = qs.filter((q) => q.rows.some((r) => r.y));
  for (let t = 1; t <= iters; t++) {
    const g = new Array<number>(d).fill(0);
    for (const q of use) {
      const z = q.rows.map((r) => dot(w, r.f)), mxz = Math.max(...z);
      const e = z.map((x) => Math.exp(x - mxz)), Z = e.reduce((s, x) => s + x, 0);
      const ep = q.rows.map((r, i) => (r.y ? at(e, i) : 0)), Zp = ep.reduce((s, x) => s + x, 0), weight = rowW ? (q.weight ?? 1) : 1;
      q.rows.forEach((r, i) => { for (let k = 0; k < d; k++) g[k] = at(g, k) + weight * (at(e, i) / Z - at(ep, i) / Zp) * at(r.f, k); });
    }
    for (let k = 0; k < d; k++) {
      const gk = at(g, k) / Math.max(use.reduce((s, q) => s + (rowW ? (q.weight ?? 1) : 1), 0), 1) + l2 * at(w, k);
      m[k] = 0.9 * at(m, k) + 0.1 * gk; v[k] = 0.999 * at(v, k) + 0.001 * gk * gk;
      w[k] = at(w, k) - 0.05 * (at(m, k) / (1 - 0.9 ** t)) / (Math.sqrt(at(v, k) / (1 - 0.999 ** t)) + 1e-8);
    }
  }
  return w;
}
const hitAt = (q: QGroup, model: ModelArg, k: number) => q.rows.slice().sort((a, b) => scoreRow(model, b.f) - scoreRow(model, a.f)).slice(0, k).some((r) => r.y);
function standardize(groups: QGroup[]): Stats {
  const rows = groups.flatMap((q) => q.rows), d = rows[0]?.f.length || 0, mean = new Array<number>(d).fill(0), std = new Array<number>(d).fill(0);
  for (const r of rows) r.f.forEach((x, i) => { mean[i] = at(mean, i) + x / Math.max(rows.length, 1); });
  for (const r of rows) r.f.forEach((x, i) => { std[i] = at(std, i) + (x - at(mean, i)) ** 2 / Math.max(rows.length, 1); });
  for (let i = 0; i < d; i++) { std[i] = Math.sqrt(at(std, i)); if (!std[i]) std[i] = 1; }
  return { mean, std };
}
const applyStd = (groups: QGroup[], stats: Stats) => groups.map((q) => ({ ...q, rows: q.rows.map((r) => ({ ...r, f: r.f.map((x, i) => (x - at(stats.mean, i)) / at(stats.std, i)) })) }));
const areaOf = (c: { id?: string | undefined }) => (c.id || '').replace(/-\d+$/, '');
function codeGroups(cases: Case[], pools: PoolItem[][]): QGroup[] { return cases.map((c, i) => ({ c, kind: 'code', area: areaOf(c), base: false, rows: (pools[i] || []).map((p) => ({ n: { label: p.label, file: p.file }, f: p.g ?? [], y: new RegExp(c.code ?? '', 'i').test(p.label) })) })); }
function assignMistakeAreas<M extends object>(mistakes: M[], cases: Case[], sim: (m: M, c: Case) => number, { minSim = 0.80 } = {}) {
  return mistakes.map((m) => { let best: Case | null = null, value = -Infinity; for (const c of cases) { const v = sim(m, c); if (v > value) { best = c; value = v; } } return { ...m, area: best && value >= minSim ? areaOf(best) : null }; });
}
function foldRows(groups: QGroup[], heldArea: string | null, { dropSim = 0.90, sim = (): number => 0, heldCases = [] }: { dropSim?: number; sim?: (n: RowNode, c: Case) => number; heldCases?: Case[] } = {}) {
  return groups.filter((g) => g.area !== heldArea).filter((g) => !g.mistake || !g.rows.some((r) => heldCases.some((c) => sim(r.n, c) >= dropSim)));
}
function scoreRow(model: ModelArg, f: number[]) { return !Array.isArray(model) && model.type === 'nn' ? nnRank.scoreNet(model.net, f) : dot(Array.isArray(model) ? model : model.w, f); }
const pick = (rows: QRow[], model: ModelArg, max?: number) => {
  const scored = rows.map((r, i) => ({ ...r, f: [scoreRow(model, r.f)], _i: i }));
  const selected = rankDocs(scored, [1], max);
  return selected.flatMap((r) => rows[r._i] ?? []);
};
const hit = (q: QGroup, model: ModelArg) => (q.kind === 'code' ? hitAt(q, model, MAX_CODE) : pick(q.rows, model).some((r) => r.y));   // the rows the map really shows: 6 code lines, or the doc rows rankDocs picks
const pickRows = (rows: QRow[], model: ModelArg) => rows.slice().sort((a, b) => scoreRow(model, b.f) - scoreRow(model, a.f));
function trainModel(groups: QGroup[], model: string, stats: Stats | null = null): Fitted {
  if (model === 'linear') return { type: 'linear', w: train(groups) };
  const sizes = String(opt('--sizes', '32,16')).split(',').filter(Boolean).map(Number);
  if (!sizes.length || sizes.some((n) => !Number.isInteger(n) || n < 1)) throw new Error('--sizes must be comma-separated positive integers');
  const input = groups[0]?.rows[0]?.f.length || 0, epochs = Number(opt('--epochs', 200)), seeds = Number(opt('--seeds', 1));
  if (!Number.isInteger(seeds) || seeds < 1) throw new Error('--seeds must be a positive integer');
  const nets: nnRank.Net[] = [];
  for (let seed = 1; seed <= seeds; seed++) {
    let lastPrint = Date.now();
    const fitted = nnRank.trainNet(groups, { sizes: [input, ...sizes, 1], epochs, lr: Number(opt('--lr', 0.003)), dropout: Number(opt('--dropout', 0.1)), l2: LAMBDA, batch: Number(opt('--batch', 16)), patience: Number(opt('--patience', 20)), seed, onEpoch: (r) => {
      const now = Date.now();
      if (r.epoch % 10 === 0 || now - lastPrint >= 60000) { console.log(`epoch ${r.epoch}/${r.epochs}, loss ${r.loss.toFixed(4)}, val ${r.val.toFixed(4)}`); lastPrint = now; }
    } });
    nets.push(fitted.net);
  }
  return { type: 'nn', net: { members: nets }, stats };
}
const fit = (groups: QGroup[], model: string, stats: Stats | null): Fitted => (model === 'linear' ? { type: 'linear', w: train(groups, LAMBDA, 1200, { rowW: true }) } : trainModel(groups, model, stats));

async function main() {
  const PROJECT = opt('--project') ?? defaultProject() ?? '', P = getProject(PROJECT);
  if (!P) throw new Error('unknown project: ' + PROJECT);
  const casesOpt = opt('--cases');
  const casesFile = casesOpt ? path.resolve(paths.privateDir(PROJECT), casesOpt) : path.join(paths.privateDir(PROJECT), 'eval-cases.json'),   // --cases <file>: another case file (a name is read from the private folder)
     trainFile = path.join(paths.privateDir(PROJECT), 'train.json');
  const trainJson: unknown = fs.existsSync(trainFile) ? JSON.parse(fs.readFileSync(trainFile, 'utf8')) : null;
  const fromFile = isObj(trainJson) ? asStrings(trainJson.excludeSets) : [];
  const EXCLUDE = new Set(argv.includes('--exclude-sets') ? String(opt('--exclude-sets')).split(',').filter(Boolean) : fromFile);
  const kind = opt('--kind', 'doc'), model = opt('--model', 'linear') ?? 'linear', half = opt('--half'), embed = await getEmbedder(false), home = homeDir();
  if (kind !== 'doc' && kind !== 'code') throw new Error('--kind must be doc or code');
  if (!['linear', 'nn'].includes(model)) throw new Error('--model must be linear or nn');
  if (!embed) { console.error(`train-rank needs the local meaning model (not installed): no weights learned for ${PROJECT}`); process.exit(1); }
  const cases = readCases(casesFile, { half }).filter((c) => (!c.project || c.project === PROJECT) && !c.known && !c.none && (kind === 'code' ? c.code && c.code !== 'none' && !c.known : c.doc) && !EXCLUDE.has(c.set ?? ''));
  const qs: QGroup[] = [];
  if (kind === 'doc') {
    for (const c of cases) {
      if ((qs.length + 1) % 25 === 0) console.log(`collecting candidates ${qs.length + 1}/${cases.length}`);
      const pv = (await embed([c.q]))[0] ?? null, res = search(home, c.q, { pv, learn: false, feat: true, rankW: null, project: PROJECT });
      if (!res?.feat) continue;
      const right = (n: RowNode) => rx(c.doc ?? '').test(n.file ?? '') && (!c.sec || rx(c.sec).test(n.section || ''));
      const rows = res.feat.map((x) => ({ n: x.n, f: x.f, y: right(x.n) }));
      qs.push({ c, rows, area: areaOf(c), base: res.docs.some((d) => right(d.n)) });
    }
  } else {
    const scorer = await getReranker(), pools: PoolItem[][] = [];
    for (let i = 0; i < cases.length; i++) {
      const c = cases[i]; if (!c) continue;
      if ((i + 1) % 25 === 0) console.log(`collecting code candidates ${i + 1}/${cases.length} (${Math.round(100 * (i + 1) / cases.length)}%)`);
      const pv = (await embed([c.q]))[0] ?? null, res = search(home, c.q, { pv, learn: false, pool: true, project: PROJECT });
      let pool = res?.pool?.slice(0, Number(opt('--pool', LIVE_POOL))) || [];
      if (scorer && pool.length) pool = (await rerankPool({ ...res, pool }, c.q, scorer)).pool;
      pools.push(pool);
    }
    qs.push(...codeGroups(cases, pools).map((q) => ({ ...q, base: q.rows.slice().sort((a, b) => (b.f[10] ?? b.f[0] ?? 0) - (a.f[10] ?? a.f[0] ?? 0)).slice(0, MAX_CODE).some((r) => r.y) })));
  }
  if (argv.includes('--with-mistakes')) {
    const mistakes = listMistakes(home, { project: PROJECT, minN: Number(opt('--min-n', 2)), limit: 10000 });
    let labels = new Map<string, string>();
    if (kind === 'code') { const db = new DatabaseSync(dbFile(home), { readOnly: true }); try { labels = new Map(db.prepare("SELECT key,label FROM nodes WHERE project=? AND kind='code'").all(PROJECT).map((r) => [txt(r, 'key'), txt(r, 'label')])); } finally { db.close(); } }
    const prompts = await Promise.all(mistakes.map(async (m) => ({ m, pv: (await embed([m.prompt]))[0] })));
    const caseVecs = await Promise.all(cases.map(async (c) => ({ c, pv: (await embed([c.q]))[0] })));
    const augmented = prompts.map(({ m, pv }) => ({ m, pv, area: null as string | null }));
    for (const x of augmented) { let best: Case | null = null, v = -1; for (const y of caseVecs) { const s = simVecSafe(x.pv, y.pv); if (s > v) { best = y.c; v = s; } } if (v >= 0.80 && best) x.area = areaOf(best); }
    for (const { m, pv, area } of augmented) {
      const res = search(home, m.prompt, { pv: pv ?? null, learn: false, project: PROJECT, ...(kind === 'doc' ? { feat: true, rankW: null } : { pool: true }) });
      const rows: QRow[] = kind === 'doc' ? (res?.feat || []).map((x) => ({ n: x.n, f: x.f, y: m.targets.includes(x.n.key) })) : (res?.pool || []).slice(0, Number(opt('--pool', LIVE_POOL))).map((x) => ({ n: { label: x.label, file: x.file }, f: x.g ?? [], y: m.targets.some((key) => labels.get(key) === x.label) }));
      if (rows.length) qs.push({ c: { id: `mistake-${m.id}`, q: m.prompt, set: 'mistakes' }, rows, area, mistake: true, weight: MISTAKE_ROW_W, base: false, pv });
    }
  }
  const withPos = qs.filter((q) => q.rows.some((r) => r.y)), pct = (n: number, t: number) => `${n}/${t} ${Math.round(100 * n / Math.max(t, 1))}%`;
  console.log(`${qs.length} ${kind} questions; the right ${kind === 'doc' ? 'section' : 'node'} is in the candidate pool for ${withPos.length} (${Math.round(100 * withPos.length / Math.max(qs.length, 1))}%)`);
  if (!qs.length) { console.error(`no ${kind} questions in ${casesFile} (after the excluded sets): nothing to train`); process.exit(1); }
  const isWrite = argv.includes('--write') || argv.includes('--out') || argv.includes('--train'), forceLoao = argv.includes('--loao');
  if (!isWrite || forceLoao) {
    const areas = [...new Set(qs.filter((q) => !q.mistake).map((q) => q.area))]; let base = 0, got = 0; const per: string[] = [], misses: string[] = [], atK: Record<number, number> = {};
    for (const a of areas) { const te = qs.filter((q) => !q.mistake && q.area === a), tr = foldRows(qs, a, { heldCases: te.map((q) => q.c), sim: (row, c) => { const m = qs.find((q) => q.mistake && q.rows.some((r) => r.n === row)); const h = te.find((q) => q.c === c); return m && h ? simVecSafe(m.pv, h.pv) : 0; } }), stats = kind === 'code' || model === 'nn' ? standardize(tr) : null, trn = stats ? applyStd(tr, stats) : tr, ten = stats ? applyStd(te, stats) : te, fitted = fit(trn, model, stats), b = te.filter((q) => q.base).length, l = ten.filter((q) => hit(q, fitted)).length; base += b; got += l; per.push(`${a ?? 'null'} ${b}->${l}/${te.length}`); for (const k of [1, 2, 3, 4, 5, 6, 8]) atK[k] = (atK[k] || 0) + ten.filter((q) => (q.kind === 'code' ? hitAt(q, fitted, k) : pick(q.rows, fitted, k).some((r) => r.y))).length; for (const q of te) if (!hit(q, fitted)) misses.push(`${q.c.id ?? ''} "${q.c.q}"\n      want ${q.c.doc || q.c.code || ''} ${q.c.sec || ''}\n      got  ${pickRows(q.rows, fitted).slice(0, 6).map((r) => r.n.file || r.n.label || '').join(' | ')}`); }
    console.log(`leave-one-area-out (train on the other areas, test on this one), plain -> learned:\n  ${per.join('  ')}`);
    console.log(`TOTAL ${kind} questions: ${kind === 'code' ? 'cross-encoder' : 'plain'} ${pct(base, qs.length)} -> learned ${pct(got, qs.length)}`);
    if (kind === 'doc') console.log('right section among the first k doc lines (learned, leave-one-area-out): ' + Object.entries(atK).map(([k, n]) => `k=${k} ${pct(n, qs.filter((q) => !q.mistake).length)}`).join('  '));
    if (argv.includes('--show')) console.log('\nstill missed:\n  ' + misses.join('\n  '));
  }
  if (isWrite) {
    const sets = (opt('--train', 'dev,held,fresh') ?? '').split(','), tr = qs.filter((q) => q.mistake || sets.includes(q.c.set ?? '')), te = qs.filter((q) => !q.mistake && !sets.includes(q.c.set ?? ''));
    if (!tr.length) { console.error(`no questions in the training sets ${sets.join(',')}`); process.exit(1); }
    const stats = kind === 'code' || model === 'nn' ? standardize(tr) : null, trn = stats ? applyStd(tr, stats) : tr, fitted = fit(trn, model, stats), trainHit = trn.filter((q) => hit(q, fitted)).length;
    if (fitted.type === 'linear') { const w = fitted.w; console.log('weights: ' + (kind === 'doc' ? NAMES : CODE_NAMES).map((n, i) => `${n} ${at(w, i).toFixed(2)}`).join(', ')); }
    console.log(`train sets ${sets.join('+')}: plain ranking ${pct(tr.filter((q) => q.base).length, tr.length)} -> learned ${pct(trainHit, tr.length)}`);
    if (te.length) console.log(`test (not trained on): plain ranking ${pct(te.filter((q) => q.base).length, te.length)} -> learned ${pct((stats ? applyStd(te, stats) : te).filter((q) => hit(q, fitted)).length, te.length)}`);
    if (argv.includes('--write') || argv.includes('--out')) {
      const rankFile = argv.includes('--out') ? path.resolve(opt('--out') ?? '') : kind === 'code' ? codeRankFile(PROJECT) : P.rank;
      if (!rankFile) throw new Error(`no "rank" file is set for ${PROJECT} in projects.json`);
      fs.mkdirSync(path.dirname(rankFile), { recursive: true });
      let output: Record<string, unknown>;
      if (fitted.type === 'nn') { const j = nnRank.toJSON(fitted.net); output = { nn: { kind, names: kind === 'doc' ? NAMES : CODE_NAMES, members: 'members' in j ? j.members : [], mean: stats?.mean, std: stats?.std } }; }
      else output = { ...(kind === 'code' ? { kind, names: CODE_NAMES, mean: stats?.mean, std: stats?.std } : { names: NAMES }), w: fitted.w, trained: sets, questions: tr.length, made: new Date().toISOString().slice(0, 10) };
      output.mistakes = tr.filter((g) => g.mistake).length;
      fs.writeFileSync(rankFile, JSON.stringify(output, null, 1)); console.log(`wrote ${rankFile}`);
    }
  }
}

function simVecSafe(a: ArrayLike<number> = [], b: ArrayLike<number> = []) { let d = 0, aa = 0, bb = 0; for (let i = 0; i < Math.min(a.length, b.length); i++) { d += at(a, i) * at(b, i); aa += at(a, i) ** 2; bb += at(b, i) ** 2; } return d / Math.sqrt(aa * bb || 1); }

if (import.meta.main) main().catch((e: unknown) => { console.error(e); process.exit(1); });
export { hit, train, standardize, applyStd, codeGroups, hitAt, areaOf, assignMistakeAreas, foldRows, scoreRow };
