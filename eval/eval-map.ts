// Quality check for the default map (mk.ts). The questions are in eval-cases.json in the private data folder (about 160).
//   node eval/eval-map.ts                     run all questions with the meaning model (like the hook) and print a summary
//   node eval/eval-map.ts --set dev|held|fresh   only one set. Tune on `dev` only. `held`: do not tune on it. `fresh`: questions written after the tuning; write a new batch (set `fresh`) for the next round, then call the old one `held`
//   node eval/eval-map.ts --tier middle       only easy | middle | hard
//   node eval/eval-map.ts --area events       only one area (prefix of the id; the areas are the id prefixes in your cases file)
//   node eval/eval-map.ts --no-meaning        words and synonyms only
//   node eval/eval-map.ts --learn             learned links on, as in the hook; default off
//   node eval/eval-map.ts --fails             list every failing question (default: only the first 40)
//   node eval/eval-map.ts --report            also write EVAL-MK.md (every question with its result)
//   node eval/eval-map.ts --route             use the real router (every project in projects.json, and the general docs): an answer from the wrong project is a miss. Without it each question searches its own project (field `project`, default: the default project)
//   node eval/eval-map.ts --min 0.7           exit 1 when the strict pass rate of the chosen questions is under 70% (or an unrelated question leaks)
//   node eval/eval-map.ts --project <name>      one project (default: the default project). Cases: <private>/<name>/eval-cases.json
//   node eval/eval-map.ts --all                 every project that has an eval-cases.json, one block each
//   node eval/eval-map.ts --route --cwd <dir>   route as if the prompt came from that working folder (cwdHints); a case can set its own "cwd"
//   node eval/eval-map.ts --rank <rank.json>    test these doc ranking weights (from train-rank.ts) instead of the project's rank file
//   node eval/eval-map.ts --code-rank <file>    use this code rank file for this eval run
//   node eval/eval-map.ts --why                 for each DOC or FAIL: its miss class (section-rank, not-in-pool, wrong-doc, code-only-miss, code-rank, code-not-in-pool), then the counts
//   node eval/eval-map.ts --chain 4,5,3         try the "two links away" step as seeds,max,stem (e.g. 4,5,3); default: the project's chain setting in projects.ts
//   --cases <file> overrides the cases file (one project only). No cases file: prints a note and exits 0. See docs/user/EVAL.md.
//   --half tune|check           only the cases with that "half" (a case with no half runs in both): tune settings on one half, judge on the other
//   --code-k <n> [--code-gap <g>] [--code-sim <s>]   class names added to the code list by meaning: at most n, within g of the best, scoring at least s (default: mk's own)
//   --no-code-vec   turn code meaning seeds off, even when the project has codeVec on
//   --code-vec [--code-vec-floor <n>] [--code-vec-span <n>] [--code-vec-max <n>] [--code-q-weight <n>]   seed thespread with class-name meaning
//   --no-repo                   no exact lines from the repo folder: the graph's own lines (the "before" score for fn cases)
// A case: q (the question), doc / sec (regular expressions for a doc file and its section), code (regex for a code name),
// any (pass when the doc OR the code matches), none (nothing may be returned). Matching ignores case.
// fn + file (fn: a function name; file: regex on the code file, forward slashes): exact when the printed line of fn in that file is where fn is defined on disk
// in the set's repo folder (projects.json repo). No repo folder: not exact. Prints "exact: k/n" when a case has fn.
// Results: OK = right doc and section (or right code); DOC = right doc, wrong section; FAIL = nothing right; LEAK = an unrelated question got a map.
// Learned links are ignored here, so the numbers do not depend on how you worked.
import fs from 'node:fs';
import path from 'node:path';
import { homeDir } from '../src/core/rules.ts';
import * as paths from '../src/core/paths.ts';
import * as mk from '../src/map/mk.ts';
import { getEmbedder } from '../src/core/embed.ts';
import { defLine } from '../src/map/repo.ts';
import { getProject } from '../src/core/projects.ts';
import { loadCases } from './cases.ts';
import type { EvalCase } from './cases.ts';
import type { MapResult } from '../src/map/search.ts';
import type { SearchOpts } from '../src/map/search-code.ts';
import type { Embedder } from '../src/core/embed.ts';

type Res = MapResult | null | undefined;
type Status = 'OK' | 'DOC' | 'FAIL' | 'LEAK';
type Rerank = typeof import('../src/learn/rerank.ts');
type Scorer = Awaited<ReturnType<Rerank['getReranker']>>;

const argv = process.argv.slice(2), flag = (n: string) => argv.includes(n), opt = (n: string) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : undefined; };
const codeOpt = { ...(opt('--code-k') ? { codeK: Number(opt('--code-k')) } : {}), ...(opt('--code-gap') ? { codeGap: Number(opt('--code-gap')) } : {}), ...(opt('--code-sim') ? { codeSim: Number(opt('--code-sim')) } : {}),
  ...(flag('--code-vec') ? { codeVec: true } : {}), ...(flag('--no-code-vec') ? { codeVec: false } : {}), ...(opt('--code-vec-floor') ? { codeVecFloor: Number(opt('--code-vec-floor')) } : {}), ...(opt('--code-vec-span') ? { codeVecSpan: Number(opt('--code-vec-span')) } : {}), ...(opt('--code-vec-max') ? { codeVecMax: Number(opt('--code-vec-max')) } : {}), ...(opt('--code-q-weight') ? { codeQWeight: Number(opt('--code-q-weight')) } : {}) };
const chainArg = opt('--chain');
const chainOpt = chainArg ? (([seeds, max, stem]) => ({ seeds, max, stem }))(chainArg.split(',').map((s) => (s.trim() === '' ? undefined : Number(s)))) : undefined;   // --chain 4,5,3 -> opts.chain; undefined = the project's own setting
const rx = (s: string) => new RegExp(s, 'i');
// A section label is a regex, and plain text too: a heading with ( or [ must match itself (2026-12-23: 5 rows failed on their own heading).
const secOk = (sec: string, section: string): boolean => {
  try { if (rx(sec).test(section)) return true; } catch { /* not a valid regex: the text match below decides */ }
  return section.toLowerCase().includes(sec.toLowerCase());
};
const SETS = ['dev', 'held', 'fresh', 'train2', 'blind', 'blind2', 'blind3', 'blind4', 'blind5', 'blind6', 'blind7', 'blind8'];   // one row each in the summary and the --report table
const short = (f: string) => f.replace(/^technical-docs\/(for-dev\/)?/, '').replace(/\.md$/, '');

// A "none" case with "notProject": "<name>" leaks only when that project's block shows (main or second). Other maps, such as the general tech docs, are allowed.
const showsProject = (res: Res, name: string) => !!res && (res.project === name || (res.also || []).some((a) => a.project === name));
function judge(c: EvalCase, res: Res): Status {
  const { doc, sec, code: codeRx } = c;   // locals keep their narrowing inside the callbacks
  if (c.none) return (c.notProject ? showsProject(res, c.notProject) : res) ? 'LEAK' : 'OK';
  const docs = res ? res.docs : [], code = res ? res.code : [];
  const docFile = doc ? docs.some((d) => rx(doc).test(d.n.file)) : null;
  const docSec = doc ? docs.some((d) => rx(doc).test(d.n.file) && (!sec || secOk(sec, d.n.section || ''))) : null;
  const codeOk = codeRx ? code.some((x) => rx(codeRx).test(x.n.label)) : null;
  const strict = c.any ? (docSec || codeOk) : [docSec, codeOk].filter((v) => v !== null).every(Boolean);
  if (strict) return 'OK';
  const lenient = c.any ? (docFile || codeOk) : [docFile, codeOk].filter((v) => v !== null).every(Boolean);
  return lenient ? 'DOC' : 'FAIL';
}

function rowExtra(c: EvalCase, res: Res) {
  return {
    q: c.q,
    shown: (res ? res.docs : []).map((d, i) => ({ file: d.n.file, section: d.n.section || '', rank: i + 1 })),
    cands: (res && res.cands ? res.cands : []).slice(0, 10).map((x) => ({ file: x.file, section: x.sec || '' })),
    codeShown: (res ? res.code : []).map((x) => x.n.label),
  };
}

function poolDumpRow(c: EvalCase, res: Res) {
  const pool = res?.pool || [], code = c.code ? rx(c.code) : null, file = c.file ? rx(c.file) : null;
  const poolSources: Record<string, number> = {};
  const hits = pool.flatMap((item, rank) => {
    poolSources[item.source] = (poolSources[item.source] || 0) + 1;
    return code?.test(item.label) ? [{ rank, label: item.label, file: item.file, source: item.source, fileOk: !!file && file.test(item.file.replace(/\\/g, '/')), g: item.g ?? [], rs: (item as { rs?: number }).rs ?? null }] : [];
  });
  const shown = (res?.code || []).slice(0, 8).map((x) => x.n.label), last = shown.at(-1);
  const lastShownG = last === undefined ? null : pool.find((item) => item.label === last)?.g ?? null;   // features of the last shown pool item, to compare with a hidden wanted class
  return { id: c.id, code: c.code, file: c.file, poolSize: pool.length, poolSources, labelInPool: hits.length, rightFileInPool: file ? hits.some((hit) => hit.fileOk) : null, hits, shown, lastShownG };
}

function noiseOf(c: EvalCase, res: Res) {
  if (c.none || !c.doc) return null;
  const doc = rx(c.doc);
  return (res ? res.docs : []).filter((d) => !doc.test(d.n.file)).length;
}

// --why: the miss class of a DOC or FAIL. A code case with no doc: code-rank (the code name is in res.pool but not shown) or code-not-in-pool.
// Else, in order: the section is shown but the code name is missing; the section is a candidate but not shown;
// a candidate or shown doc is the right file but no candidate has the section; anything else is the wrong doc.
function whyOf(c: EvalCase, res: Res) {
  const { doc, sec, code: codeRx } = c;
  if (!doc) return codeRx ? ((res && res.pool || []).some((x) => rx(codeRx).test(x.label)) && !(res ? res.code : []).some((x) => rx(codeRx).test(x.n.label)) ? 'code-rank' : 'code-not-in-pool') : 'wrong-doc';
  const isDoc = (x: { file: string }) => rx(doc).test(x.file), isSec = (x: { file: string; sec: string }) => isDoc(x) && (!sec || secOk(sec, x.sec));
  const shown = (res ? res.docs : []).map((d) => ({ file: d.n.file, sec: d.n.section || '' }));
  const cands = res && res.cands ? res.cands : [];
  const codeOk = codeRx ? (res ? res.code : []).some((x) => rx(codeRx).test(x.n.label)) : true;
  if (shown.some(isSec) && !codeOk) return 'code-only-miss';
  if (cands.some(isSec)) return 'section-rank';
  if (shown.concat(cands).some(isDoc)) return 'not-in-pool';
  return 'wrong-doc';
}

function rowWhy(status: Status, c: EvalCase, res: Res): string | null {
  return status === 'OK' ? null : whyOf(c, res);
}

// fn cases: exact when a code line for fn (in the file regex) prints the line where fn is defined on disk now in the set's repo folder. Returns { ok, why } or null.
type Exact = { ok: boolean; why: string };
function exactOf(c: EvalCase, res: Res, project: string): Exact | null {
  if (!c.fn) return null;
  const P = getProject(project);
  if (!P?.repo) return { ok: false, why: 'no repo folder for this set (add-docs --repo)' };
  if (!res) return { ok: false, why: 'no map' };
  const nm = new RegExp(`^\\.?${c.fn.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\(\\))?$`);
  const fileRe = c.file ? rx(c.file) : null, norm = (f: string | null | undefined) => (f || '').replace(/\\/g, '/');
  const hits = res.code.filter((x) => nm.test(x.n.label) && (!fileRe || fileRe.test(norm(x.n.file))));
  if (!hits.length) return { ok: false, why: `no code line for ${c.fn}${c.file ? ' in ' + c.file : ''}` };
  const why: string[] = [];
  for (const x of hits) {
    const abs = path.join(P.repo, P.repoBase || '', norm(x.n.file));
    if (!fs.existsSync(abs)) { why.push(`${norm(x.n.file)} not in repo`); continue; }
    const want = defLine(fs.readFileSync(abs, 'utf8'), c.fn), got = Number((x.n.loc || '').replace(/^L/, ''));
    if (want && got === want) return { ok: true, why: '' };
    why.push(`printed L${got || '?'}, repo has L${want}`);
  }
  return { ok: false, why: why.join('; ') };
}

function judgeRendered(c: EvalCase, res: Res, root: Res = res): Status {
  if (!res) return judge(c, res);
  const project = res.project || mk.defaultProject() || '', P = getProject(project);
  const heading = (P?.label || project) + (P?.fallback ? ' (' : ' map (');
  const lines: string[] = [];
  let own = false;
  for (const line of mk.format(root, { ids: true, asked: true }).split('\n')) {   // the block the agent gets from gabriel_search (the hook shows no map)
    if (line && !line.startsWith('- ') && !/^\s/.test(line)) own = line.startsWith(heading);   // an indented line (a ↔ neighbour) stays in its block
    else if (own) lines.push(line);
  }
  const docs = res.docs.filter((d) => lines.some((s) => s.startsWith(`- doc ${d.n.file.replace(/^technical-docs\//, '')}${d.n.loc ? ':' + d.n.loc.replace(/^L/, '') : ''} > ${d.n.section || '(top)'}: `)));
  const code = res.code.filter((d) => lines.some((s) => s.startsWith(`- code ${d.n.label} (${d.n.file}`)));
  return judge(c, { ...res, docs, code });
}

// One project's eval: prints its summary block. DEFAULT = the project under test (the name is kept from the one-project version).
// Returns true only when --min is set and missed.
// The folder a case routes from: its own cwd, then its project's folder, then --cwd. Without this, every case in a mixed set routes as the --cwd project.
const projectDir = (name: string): string => { const P = getProject(name); return P ? P.repo || P.root || '' : ''; };
function caseCwd(c: Pick<EvalCase, 'cwd' | 'project'>, cwd: string, dirOf: (project: string) => string = projectDir): string {
  return c.cwd || (c.project ? dirOf(c.project) : '') || cwd;
}
type CaseOpts = { DEFAULT: string; embed: Embedder | null; rankOpt?: Partial<SearchOpts>; rr?: Rerank | null; scorer?: Scorer; route?: boolean; sessionGate?: boolean; cwd?: string; why?: boolean; noRepo?: boolean; learn?: boolean; pool?: boolean };
async function searchCase(c: EvalCase, { DEFAULT, embed, rankOpt = {}, rr = null, scorer = null, route = false, sessionGate = false, cwd = '', why = false, noRepo = false, learn = false, pool = false }: CaseOpts) {
  const pv = embed ? (await embed([c.q]))[0] ?? null : null;
  const t0 = Date.now();
  let res0 = route ? mk.searchAll(homeDir(), c.q, { pv, learn, ...(sessionGate ? {} : { strong: 0 }), cwd: caseCwd(c, cwd), why, noRepo, ...(chainOpt ? { chain: chainOpt } : {}), ...codeOpt, ...rankOpt, ...(rr || pool ? { pool: true } : {}) }) : mk.search(homeDir(), c.q, { pv, learn, project: c.project || DEFAULT, why, noRepo, ...(chainOpt ? { chain: chainOpt } : {}), ...codeOpt, ...rankOpt, ...(rr || pool ? { pool: true } : {}) });
  if (rr) res0 = await rr.rerankMap(res0, c.q, scorer, 30000);
  const own = c.project || DEFAULT, res = route && res0 && !c.none ? (res0.project === own ? res0 : (res0.also || []).find((a) => a.project === own) || null) : res0;
  return { res0, res, pv, ms: Date.now() - t0 };
}

type Row = ReturnType<typeof rowExtra> & { c: EvalCase; status: Status; exact: Exact | null; renderedStatus: Status; why: string | null; alsoN: number; blockN: number; ms: number; totalMs: number; best: number; docs: string[]; code: string[]; commit: string | null | undefined; noise: number | null; topScore?: number | null };
async function evalProject(DEFAULT: string, casesFile: string, embed: Embedder | null, rankOpt: Partial<SearchOpts>, rr: Rerank | null, scorer: Scorer) {
  const half = opt('--half');   // tune or check: one half of a split case file; a case with no half runs in both
  const cases = loadCases(casesFile, { set: opt('--set'), tier: opt('--tier'), area: opt('--area'), half });
  if (half) console.log(`half: ${half} (${cases.length} cases)`);
  for (const [k, v] of Object.entries(codeOpt)) console.log(`${k.replace(/[A-Z]/g, (c) => '-' + c.toLowerCase())}: ${String(v)}`);
  const rows: Row[] = [], poolRows: ReturnType<typeof poolDumpRow>[] = [], poolFile = opt('--pool-dump');
  for (const c of cases) {
    const start = Date.now();
    const { res0, res, ms: searchMs } = await searchCase(c, { DEFAULT, embed, rankOpt, rr, scorer, route: flag('--route'), sessionGate: flag('--session-gate'), cwd: opt('--cwd') || '', why: flag('--why'), noRepo: flag('--no-repo'), learn: flag('--learn'), pool: !!poolFile });
    if (poolFile) poolRows.push(poolDumpRow(c, res));
    const scores = rr && res ? res.code.map((x) => (x as { rs?: number }).rs).filter((s): s is number => Number.isFinite(s)) : [];   // rerankMap adds rs
    const status = judge(c, res);
    rows.push({ c, status, exact: exactOf(c, res, c.project || DEFAULT), renderedStatus: judgeRendered(c, res, res0), why: flag('--why') ? rowWhy(status, c, res) : null, alsoN: res0 && res0.also ? res0.also.length : 0, blockN: res0 ? mk.format(res0).length : 0, ms: searchMs, totalMs: Date.now() - start, best: res ? res.best : 0, docs: res ? res.docs.map((d) => short(d.n.file) + ' > ' + ((d.n.section || '').split(' > ').at(-1) ?? '')) : [], code: res ? res.code.map((x) => x.n.label) : [], commit: res ? res.commit : null, ...rowExtra(c, res), noise: noiseOf(c, res), ...(rr ? { topScore: scores.length ? Math.max(...scores) : null } : {}) });
    if (rows.length % 25 === 0) console.log(`progress ${rows.length}/${cases.length}`);
  }
  if (poolFile) fs.writeFileSync(poolFile, JSON.stringify(poolRows, null, 1) + '\n');
  const jsonFile = opt('--json');
  if (jsonFile) fs.writeFileSync(jsonFile, JSON.stringify(rows, null, 2) + '\n');
  const rate = (rs: Row[], f: (r: Row) => boolean) => (rs.length ? `${rs.filter(f).length}/${rs.length} (${Math.round((100 * rs.filter(f).length) / rs.length)}%)` : '-');
  const knownRows = rows.filter((r) => r.c.known);   // measured near misses that are listed but not counted
  rows.splice(0, rows.length, ...rows.filter((r) => !r.c.known));
  const isMk = (r: Row) => !r.c.project || r.c.project === DEFAULT;   // the headline numbers are the default project only; the other projects get their own lines
  const pos = rows.filter((r) => !r.c.none && isMk(r)), neg = rows.filter((r) => r.c.none), others = rows.filter((r) => !r.c.none && !isMk(r));
  const strict = (r: Row) => r.status === 'OK', lenient = (r: Row) => r.status === 'OK' || r.status === 'DOC';
  const lines: string[] = [];
  const out = (s = '') => { lines.push(s); console.log(s); };
  const L = getProject(DEFAULT)?.label || DEFAULT;   // the project's own label, e.g. "Notes"
  out(`${L} map eval: ${rows.length} questions (${pos.length} ${L}, ${neg.length} unrelated), ${embed ? 'with' : 'without'} meaning, learned links ignored`);
  out(`  ${(L + ' questions').padEnd(20)} strict ${rate(pos, strict)}   right doc or code ${rate(pos, lenient)}`);
  const noiseRows = pos.filter((r) => r.status === 'OK' && r.noise !== null);   // this project's positive rows only, like the strict line
  out(`  noise: ${noiseRows.length ? (noiseRows.reduce((sum, r) => sum + (r.noise ?? 0), 0) / noiseRows.length).toFixed(2) + ' extra docs per shown map' : '-'} (${noiseRows.length} positive OK rows)`);
  const exRows = rows.filter((r) => r.exact);   // fn cases: the printed line is the definition on disk
  if (exRows.length) out(`  exact: ${rate(exRows, (r) => r.exact?.ok === true)}   (a fn case: the printed line is where the function is defined on disk now)`);
  out(`  unrelated questions  quiet ${rate(neg, strict)}   (a LEAK is a map shown for an unrelated question)`);
  for (const s of SETS) { const p = pos.filter((r) => r.c.set === s); if (p.length) out(`  set ${s.padEnd(6)}           strict ${rate(p, strict)}   right doc or code ${rate(p, lenient)}`); }
  for (const pj of [...new Set(others.map((r) => r.c.project))]) { const p = others.filter((r) => r.c.project === pj); if (p.length) out(`  project ${(pj ?? '').padEnd(5)}         strict ${rate(p, strict)}   right doc or code ${rate(p, lenient)}`); }
  for (const t of ['easy', 'middle', 'hard']) { const p = pos.filter((r) => r.c.tier === t); if (p.length) out(`  tier ${t.padEnd(6)}          strict ${rate(p, strict)}   right doc or code ${rate(p, lenient)}`); }
  const areas = [...new Set(rows.map((r) => r.c.id.replace(/-\d+$/, '')))];
  out('  by area (strict): ' + areas.filter((a) => a !== 'NEG' && pos.some((r) => r.c.id.startsWith(a + '-'))).map((a) => { const p = pos.filter((r) => r.c.id.startsWith(a + '-')); return `${a} ${p.filter(strict).length}/${p.length}`; }).join('   '));
  if (flag('--route')) { const shown = rows.filter((r) => !r.c.none); out(`  second project block shown for ${rate(shown, (r) => r.alsoN > 0)} of the questions (the cost of a close call: a few more lines)`); }
  const ms = rows.map((r) => r.ms); out(`  search time: average ${Math.round(ms.reduce((a, b) => a + b, 0) / Math.max(ms.length, 1))} ms, slowest ${Math.max(0, ...ms)} ms (the hook timeout is 60,000 ms; the map search stops after 11,000 ms)`);
  const blocks = rows.filter((r) => r.blockN > 0), bl = blocks.map((r) => r.blockN);   // the block the hook shows (mk.format of the result, second-project blocks included)
  out(`  block chars: average ${Math.round(bl.reduce((a, b) => a + b, 0) / Math.max(bl.length, 1))}, largest ${Math.max(0, ...bl)}; second-set block for ${flag('--route') ? `${blocks.filter((r) => r.alsoN > 0).length}/${blocks.length} questions` : 'n/a'}`);
  if (knownRows.length) out('  known, not counted: ' + knownRows.map((r) => `${r.c.id} (${r.status}): ${r.c.why || ''}`).join('; '));
  const bad = rows.filter((r) => !strict(r)), shown = flag('--fails') ? bad : bad.slice(0, 40);
  if (bad.length) out(`\nnot strict-OK (${bad.length})${shown.length < bad.length ? `, first ${shown.length} (use --fails for all)` : ''}:`);
  for (const r of shown) out(`  ${r.status.padEnd(4)} ${r.c.id.padEnd(8)} [${r.c.set},${r.c.tier}] "${r.c.q}"\n         want: ${[r.c.doc && 'doc~' + r.c.doc, r.c.sec && 'sec~' + r.c.sec, r.c.code && 'code~' + r.c.code, r.c.none && 'nothing'].filter(Boolean).join('  ')}${r.c.any ? '  (doc OR code)' : ''}\n         got:  ${r.docs.slice(0, 3).join(' | ') || '-'}  //  ${r.code.slice(0, 3).join(', ') || '-'}`);
  if (flag('--fails')) for (const r of rows.filter((x) => x.exact && !x.exact.ok)) out(`exact-miss ${r.c.id} [${r.c.set ?? ''}]: ${r.exact?.why ?? ''}`);
  if (flag('--why')) {
    const misses = pos.filter((r) => r.status === 'DOC' || r.status === 'FAIL'), n = (k: string) => misses.filter((r) => r.why === k).length;
    for (const r of misses) out(`why ${r.c.id} ${r.why ?? ''}`);
    out(`why classes: section-rank ${n('section-rank')}, not-in-pool ${n('not-in-pool')}, wrong-doc ${n('wrong-doc')}, code-only-miss ${n('code-only-miss')}, code-rank ${n('code-rank')}, code-not-in-pool ${n('code-not-in-pool')}`);
  }

  if (flag('--report')) {
    const md: string[] = [];
    const commit = rows.find((r) => r.commit)?.commit;
    md.push('# Map — test questions and results', '',
      `> Generated by \`node eval/eval-map.ts --report\` on ${new Date().toISOString().slice(0, 10)}. Map built from graph commit \`${commit ? commit.slice(0, 8) : '?'}\`. The questions are in the cases file (eval-cases.json, private data folder); this page is rebuilt from them.`, '',
      `${rows.length} questions: ${pos.length} about the default project and ${neg.length} unrelated. Learned links are ignored, so the numbers do not depend on how the map was used.`, '',
      '## Summary', '', '| What | Strict | Right doc or code |', '|---|---|---|',
      `| All default-project questions | ${rate(pos, strict)} | ${rate(pos, lenient)} |`,
      ...SETS.filter((s) => pos.some((r) => r.c.set === s)).map((s) => `| Set \`${s}\`${{ dev: ' (used for tuning)', held: ' (failures were read, never tuned for)', fresh: ' (written after tuning, run once)', train2: ' (more data for the doc ranking weights)', blind: ' (run once, then used: its failures led to fixes and it joined the training)', blind2: ' (first run, before any fix: 48/59 strict = 81%, 54/59 right doc or code = 92%. The heading gate was added after that, so this row no longer counts as blind)', blind3: ' (written after round 3, first run: 53/61 strict = 87%, 55/61 right doc or code = 90%. The honest score for new questions. I read its failures, so it no longer counts as blind)', blind4: ' (written after round 4 from the doc headings, run once; the first-run score is in README.md. Once its failures are read it no longer counts as blind)', blind5: ' (written before the round-5 fixes from the doc headings, run once after them; the first-run score is in README.md)', blind6: ' (written before the question index was built, run once after it; the first-run score is in README.md)', blind7: ' (WF and other cases split into tune and check halves on 2026-11-30)', blind8: ' (written 2026-11-30 from the docs by a fresh agent that did not see the cases, run once)', noise1: ' (unrelated questions, added 2026-11-30)' }[s]} | ${rate(pos.filter((r) => r.c.set === s), strict)} | ${rate(pos.filter((r) => r.c.set === s), lenient)} |`),
      ...['easy', 'middle', 'hard'].map((t) => `| Tier \`${t}\` | ${rate(pos.filter((r) => r.c.tier === t), strict)} | ${rate(pos.filter((r) => r.c.tier === t), lenient)} |`),
      `| Unrelated questions kept quiet | ${rate(neg, strict)} | |`, '',
      '- **Strict:** the right doc and the right section (or the right code name) is in the map.',
      '- **Right doc or code:** the right doc is there, but maybe not the exact section.',
      '- **Tiers:** easy = the question uses the doc\'s own words; middle = a natural rephrasing; hard = a symptom or an indirect question.',
      '- **Sets:** only `dev` was used to tune the map. The failures of `held` were read but not tuned for. `fresh` was written after the tuning and run once, so it is the honest score for new questions.', '');
    const areaNamesFile = path.join(paths.privateDir(DEFAULT), 'eval-area-names.json');
    const names = (fs.existsSync(areaNamesFile) ? JSON.parse(fs.readFileSync(areaNamesFile, 'utf8')) : {}) as Partial<Record<string, string>>;   // area labels for the report, from the private data folder
    for (const a of areas) {
      md.push(`## ${names[a] || a}`, '', '| ID | Set | Tier | Question | Expected | Result | Top hit |', '|---|---|---|---|---|---|---|');
      for (const r of rows.filter((x) => x.c.id.startsWith(a + '-'))) {
        const want = [r.c.doc && `doc \`${r.c.doc}\``, r.c.sec && `section \`${r.c.sec}\``, r.c.code && `code \`${r.c.code}\``, r.c.none && 'no map'].filter(Boolean).join(', ') + (r.c.any ? ' (doc or code)' : '');
        const top = (r.docs[0] || r.code[0] || '-').replace(/\|/g, '\\|');
        md.push(`| ${r.c.id} | ${r.c.set} | ${r.c.tier} | ${r.c.q.replace(/\|/g, '\\|')} | ${want.replace(/\|/g, '\\|')} | ${r.status} | ${top} |`);
      }
      md.push('');
    }
    const reportFile = path.join(paths.privateDir(DEFAULT), 'notes', 'EVAL-MK.md');
    fs.mkdirSync(path.dirname(reportFile), { recursive: true });
    fs.writeFileSync(reportFile, md.join('\n') + '\n');
    out('\nwrote EVAL-MK.md');
  }
  const min = opt('--min');
  const failed = (min && pos.filter(strict).length / Math.max(pos.length, 1) < Number(min)) || neg.some((r) => r.status === 'LEAK');
  return !!(min && failed);
}

async function main() {
  const rr = flag('--rerank') ? await import('../src/learn/rerank.ts') : null;
  const scorer = rr ? await rr.getReranker() : null;
  if (rr) console.log(scorer ? 'rerank: on' : 'rerank: model not available, results are without rerank');
  const rankFile = opt('--rank'), rankOpt: Partial<SearchOpts> = rankFile ? { rankW: mk.loadRankFile(rankFile, 'doc') } : {};   // no --rank: each project uses its own rank file
  if (rankFile && !rankOpt.rankW) throw new Error(`no usable doc rank in ${rankFile}`);
  const codeRank = opt('--code-rank');
  if (codeRank) process.env.GABRIEL_CODE_RANK_FILE = path.resolve(codeRank);
  const casesOf = (name: string) => (!flag('--all') && opt('--cases')) || path.join(paths.privateDir(name), 'eval-cases.json');
  const names = flag('--all') ? mk.projectNames().filter((n) => fs.existsSync(casesOf(n))) : [opt('--project') || mk.defaultProject() || ''];
  if (flag('--all') && !names.length) console.log('no eval cases in any project: see docs/user/EVAL.md');
  const embed = flag('--no-meaning') ? null : await getEmbedder(false);
  let failed = false;
  for (const name of names) {
    if (!fs.existsSync(casesOf(name))) { console.log(`no eval cases for ${name}: see docs/user/EVAL.md`); continue; }
    if (!mk.hasMap(homeDir(), name)) { console.error(`no readable map for ${name}: run /gabriel:setup, or check that the map file can be opened`); failed = true; continue; }
    if (flag('--all')) console.log(`== project ${name}`);
    failed = (await evalProject(name, casesOf(name), embed, rankOpt, rr, scorer)) || failed;
  }
  process.exit(failed ? 1 : 0);
}

export { judge, judgeRendered, rowExtra, poolDumpRow, noiseOf, whyOf, rowWhy, searchCase, caseCwd, secOk, SETS };
if (import.meta.main) main().catch((e: unknown) => { console.error(e); process.exitCode = 1; });
