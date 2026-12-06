import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';
import * as mk from '../src/map/mk.ts';
import { homeDir } from '../src/core/rules.ts';
import { dataDir } from '../src/core/paths.ts';
import { buildMemory } from '../src/learn/memory.ts';
import { learnDq } from '../src/map/dq.ts';
import type { Embedder } from '../src/core/embed.ts';
import type { SearchOpts } from '../src/map/search-code.ts';
import type { EvalCase } from './cases.ts';
import type { MapResult } from '../src/map/search.ts';

// ctx: the project under test and the shared search tools; every learner and searchCase gets it
type Ctx = { DEFAULT?: string; embed?: Embedder | null; rr?: unknown; scorer?: unknown };
// a search result as the links learner sees it: what remember() reads, and printed (set by format())
type LRes = { project?: string; seedKeys?: [string, number][]; printed?: string[] } | null | undefined;
interface Learner<C, R> { init?(ctx: Ctx): unknown; teach(ctx: Ctx, c: C, res: R | null): unknown; refresh?(ctx: Ctx): unknown }
type NodeRow = { key: string; kind: string; label?: string | null; file?: string | null; section?: string | null };
type Targets = Pick<EvalCase, 'none' | 'doc' | 'sec' | 'code'>;
// the map functions the links learner calls; tests pass a fake (method syntax: the fake may take narrower arguments)
interface MapApi {
  format(res: LRes): string;
  remember(home: string, session: string, res: LRes, now: number, extra: { prompt: string; printed: string[]; project: string | undefined }): unknown;
  touched(home: string, session: string, file: string, opts: { now: number }): unknown;
  dbFile?(home: string): string;
}
type LearnerOpts = { home?: string; minN?: number; embed?: Embedder };

const LEARNERS: Partial<Record<string, (o: LearnerOpts) => Learner<EvalCase, LRes>>> = {};

function makeLinksLearner({ mk: map = mk as MapApi, home = homeDir(), nodes = null, now = () => Date.now() }: { mk?: MapApi; home?: string; nodes?: NodeRow[] | null; now?: () => number } = {}): Learner<EvalCase, LRes> {
  let loadedNodes = nodes;
  return {
    init(ctx) {
      if (loadedNodes !== null) return;
      const db = new DatabaseSync((map.dbFile ?? mk.dbFile)(home), { readOnly: true });
      try { loadedNodes = db.prepare('SELECT key, kind, label, file, section FROM nodes WHERE project = ?').all(ctx.DEFAULT ?? null) as NodeRow[]; }
      finally { db.close(); }
    },
    teach(ctx, c, res) {
      const targets = resolveTargets(loadedNodes, c);
      const files = [...new Set(targets.code.map((key) => (loadedNodes || []).find((n) => n.key === key)?.file).filter((f): f is string => !!f))].slice(0, 5);   // a broad code regex can match many files: teach the first 5
      if (!files.length) return;
      const sid = 'replay-' + c.id;
      if (res) map.format(res);   // format() sets res.printed: what the map really showed
      const printed = res ? res.printed || [] : [];
      map.remember(home, sid, res, now(), { prompt: c.q, printed, project: ctx.DEFAULT });
      for (const file of files) map.touched(home, sid, file, { now: now() });
    },
  };
}
LEARNERS.links = () => makeLinksLearner();
// memory: the same lesson (touched() records the mistake), then refresh rebuilds the memory index from the mistakes table
function makeMemoryLearner({ home = homeDir(), minN = 1, embed }: LearnerOpts = {}): Learner<EvalCase, LRes> {
  const links = makeLinksLearner({ home });
  const rebuild = (ctx: Ctx) => { const e = embed || ctx.embed || undefined; return buildMemory(home, ctx.DEFAULT ?? '', { minN, ...(e ? { embed: e } : {}) }); };
  return { init: async (ctx) => { links.init?.(ctx); await rebuild(ctx); }, teach: (ctx, c, res) => links.teach(ctx, c, res), refresh: rebuild };
}
LEARNERS.memory = (o) => makeMemoryLearner(o);
function makeDqLearner({ home = homeDir(), minN = 2, embed }: LearnerOpts = {}): Learner<EvalCase, LRes> {
  const links = makeLinksLearner({ home });
  const rebuild = (ctx: Ctx) => learnDq(home, ctx.DEFAULT ?? '', { minN, embed: embed || ctx.embed || undefined });
  return { init: async (ctx) => { links.init?.(ctx); await rebuild(ctx); }, teach: (ctx, c, res) => links.teach(ctx, c, res), refresh: rebuild };
}
LEARNERS.dq = (o) => makeDqLearner(o);

// the case fields replay() reads itself; the rest goes to searchCase, judge and the learners
type ReplayCase = { id: string; none?: boolean; known?: boolean; project?: string };
type ReplayOpts<C, R> = {
  learners?: Learner<C, R>[];
  searchCase: (c: C, ctx: Ctx) => Promise<{ res?: R | null; res0?: R | null } | null | undefined>;
  judge: (c: C, res: R | null) => string | undefined;
  judgeRendered: (c: C, res: R | null, res0: R | null) => string;
  refreshEvery?: number;
  ctx?: Ctx;
};

// Prequential replay: each case is searched and judged first, then (only when it missed) the learners get its lesson.
// So case k never sees its own lesson. Learners refresh after every `refreshEvery` lessons.
async function replay<C extends ReplayCase, R>(cases: C[], { learners = [], searchCase, judge, judgeRendered, refreshEvery = 25, ctx = {} }: ReplayOpts<C, R>) {
  for (const l of learners) await l.init?.(ctx);
  const rows: { id: string; status: string | undefined; rendered: string }[] = [], curve: number[] = [];
  let strict = 0, rightDoc = 0, rendered = 0, quiet = 0, quietTotal = 0, lessons = 0, block = 0, total = 0;
  for (const [i, c] of cases.entries()) {
    if (c.known) continue;   // listed near misses: eval-map.ts does not count them either
    const mine = !c.project || !ctx.DEFAULT || c.project === ctx.DEFAULT;   // the headline numbers are the project under test only
    const { res = null, res0 = null } = (await searchCase(c, ctx)) || {};
    const status = judge(c, res), shown = judgeRendered(c, res, res0);
    rows.push({ id: c.id, status, rendered: shown });
    if (c.none) { quietTotal++; if (status === 'OK') quiet++; } else if (mine) {
      total++;
      if (status === 'OK') { strict++; block++; }
      if (status === 'OK' || status === 'DOC') rightDoc++;
      if (shown === 'OK') rendered++;
    }
    if ((i + 1) % 50 === 0 || i === cases.length - 1) { curve.push(block); block = 0; }   // strict count per block of 50 cases
    if (!c.none && (status === 'DOC' || status === 'FAIL')) {
      for (const l of learners) await l.teach(ctx, c, res);
      if (refreshEvery > 0 && ++lessons % refreshEvery === 0) for (const l of learners) await l.refresh?.(ctx);
    }
    if ((i + 1) % 25 === 0) console.log(`progress ${i + 1}/${cases.length} (${Math.round((100 * (i + 1)) / cases.length)}%)`);
  }
  return { rows, strict, rightDoc, rendered, quiet, quietTotal, total, curve };
}
function resolveTargets(nodes: NodeRow[] | null, c: Targets) {
  if (c.none) return { doc: [], code: [] };
  const matches = (value: string | null | undefined, pattern: string | undefined) => {
    if (!pattern) return false;
    try { return new RegExp(pattern, 'i').test(value || ''); } catch { return false; }
  };
  return {
    doc: (nodes || []).filter((n) => n.kind === 'doc' && matches(n.file, c.doc) && (!c.sec || matches(n.section, c.sec))).map((n) => n.key),
    code: (nodes || []).filter((n) => n.kind === 'code' && matches(n.label, c.code)).map((n) => n.key),
  };
}

function copyData(srcDir: string, dstDir: string, project: string) {
  const copied: string[] = [];
  const copyFile = (src: string, dst: string) => {
    if (!fs.existsSync(src) || !fs.statSync(src).isFile()) return;
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    if (path.basename(src) === 'mk.db') {
      try {
        const quoted = dst.replace(/\\/g, '/').replace(/'/g, "''");
        const db = new DatabaseSync(src, { readOnly: true });
        try { db.exec(`VACUUM INTO '${quoted}'`); } finally { db.close(); }
      } catch { fs.copyFileSync(src, dst); }
    } else fs.copyFileSync(src, dst);
    copied.push(src);
  };
  for (const name of ['projects.json', 'mk.db']) copyFile(path.join(srcDir, name), path.join(dstDir, name));
  for (const name of fs.readdirSync(srcDir)) if (new RegExp(`^(dq|dqc)\\.${project.replace(/[.*+?^${}()|[\\]\\]/g, '\\$&')}\\.`).test(name)) copyFile(path.join(srcDir, name), path.join(dstDir, name));
  const sets = path.join(srcDir, 'sets', project), old = path.join(srcDir, 'private', project);
  const priv = fs.existsSync(sets) ? sets : old;
  if (fs.existsSync(priv)) { fs.cpSync(priv, path.join(dstDir, 'sets', project), { recursive: true }); copied.push(priv); }
  const models = path.join(srcDir, 'models');
  if (fs.existsSync(models)) { fs.symlinkSync(models, path.join(dstDir, 'models'), 'junction'); copied.push(models); }
  return copied;
}

export { replay, resolveTargets, copyData, LEARNERS, makeLinksLearner, makeMemoryLearner, makeDqLearner };
export type { Ctx, Learner, LRes, MapApi, NodeRow, ReplayOpts };

if (import.meta.main) {
  void (async () => {
    const args = process.argv.slice(2), has = (x: string) => args.includes(x), opt = (x: string) => { const i = args.indexOf(x); return i < 0 ? undefined : args[i + 1]; };
    if (!has('--child')) {
      const project = opt('--project') || String(mk.defaultProject());   // String(): the old JS passed undefined through the same way
      const src = dataDir();
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gabriel-replay-'));
      const files = copyData(src, tmp, project);
      const hash = (file: string) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
      const before = new Map(files.filter((f) => fs.statSync(f).isFile()).map((f) => [f, hash(f)]));
      for (const [file, digest] of before) console.log(`${digest} ${file}`);
      const childArgs = args.concat('--child');
      const child = spawnSync(process.execPath, [import.meta.filename, ...childArgs], { env: { ...process.env, GABRIEL_DATA: tmp }, stdio: 'inherit' });
      let changed = false;
      for (const [file, digest] of before) if (hash(file) !== digest) { console.error(`REAL DATA CHANGED: ${file}`); changed = true; }
      if (!has('--keep')) fs.rmSync(tmp, { recursive: true, force: true });
      process.exitCode = changed ? 2 : (child.status ?? 1);
      return;
    }
    const project = opt('--project') || String(mk.defaultProject());
    const evalMap = await import('./eval-map.ts');
    const casesFile = opt('--cases') ?? '';   // no --cases: '' fails to read, as undefined did
    const cases = (await import('./cases.ts')).loadCases(casesFile, { set: opt('--set'), half: opt('--half') });
    const embed = has('--no-meaning') ? null : await (await import('../src/core/embed.ts')).getEmbedder(false);
    let rr: typeof import('../src/learn/rerank.ts') | null = null, scorer: Awaited<ReturnType<typeof import('../src/learn/rerank.ts')['getReranker']>> = null;
    if (has('--rerank')) { rr = await import('../src/learn/rerank.ts'); scorer = await rr.getReranker(); }
    const learnerNames = (opt('--learners') || '').split(',').filter(Boolean), learners: Learner<EvalCase, LRes>[] = [];
    if (learnerNames.includes('links') && !has('--learn')) console.error('note: links needs --learn to have an effect');
    for (const name of learnerNames) {
      const make = LEARNERS[name];
      if (!make) { console.error(`unknown learner: ${name}`); process.exitCode = 1; return; }
      learners.push(make({ minN: Number(opt('--memory-min-n') || 1) }));
    }
    const refreshEvery = Number(opt('--refresh') || 25);
    const rankOpt: Partial<SearchOpts> = {};   // memory grid: passed into search() options
    const memorySim = opt('--memory-sim'), memoryW = opt('--memory-w');
    if (memorySim) rankOpt.memorySim = Number(memorySim);
    if (memoryW) rankOpt.memoryW = Number(memoryW);
    const result = await replay<EvalCase, MapResult | undefined>(cases, { learners, refreshEvery, ctx: { DEFAULT: project, embed, rr, scorer },
      searchCase: (c) => evalMap.searchCase(c, { DEFAULT: project, embed, rr, scorer, route: has('--route'), sessionGate: has('--session-gate'), cwd: opt('--cwd') || '', learn: has('--learn'), rankOpt }),
      judge: evalMap.judge, judgeRendered: evalMap.judgeRendered });
    const jsonFile = opt('--json');
    if (jsonFile) fs.writeFileSync(jsonFile, JSON.stringify(result.rows, null, 2) + '\n');
    console.log(`replay strict ${result.strict}/${result.total} right doc or code ${result.rightDoc}/${result.total} rendered ${result.rendered}/${result.total} quiet ${result.quiet}/${result.quietTotal} curve ${result.curve.join(',')}`);
  })().catch((e: unknown) => { console.error(e instanceof Error ? e.stack || e : e); process.exitCode = 1; });
}
