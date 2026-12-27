// Finds the docs and the code for a prompt in the project map.
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { loadThesaurus } from '../core/rules.ts';
import { debug } from '../core/debuglog.ts';
import { loadProjects, getProject } from '../core/projects.ts';
import { DB_VERSION, openRead, DECAY, ROUNDS, FRONTIER, HUB, SEED_DOCS, SEED_CODE, SEED_HUB, MIN_SCORE, WORD_SCALE, THESAURUS_WEIGHT, SIM_FLOOR, SIM_SPAN, SIM_GATE, HEAD_GATE, ROUTE_NAMED, ALSO_CLOSE, FALLBACK_IF_WEAKER_THAN, FALLBACK_FIRST, FALLBACK_GATE, FALLBACK_MARGIN, FALLBACK_PROBE_ALONE, FALLBACK_PROBE_WITH_PROJECT, MAX_DOCS, MAX_CODE, GATE, LEARN_GAIN, LEARN_PRUNE, LEARN_MIN_N, LEARN_CAP, GENERIC, defaultProject, legacyProject, isFallback, dbFile, f32, dot, words, families, coreDoc, META_Q, mkSynonyms } from './shared.ts';
import { rowScore, loadRank, rankDocs, gapOf } from './rank.ts';
import { effective } from '../learn/mk-learn.ts';
import * as Mem from '../learn/memory.ts';
import { load } from './dq.ts';
import { seedCodeByMeaning, addNamedCode, pairHandlers, addNeighbours, addSenders, addDocNamed, addExactLines, codePool, toNode, txt, n0 } from './search-code.ts';
import type { Hit, PoolItem, Seed, Trace, SearchOpts, SearchState } from './search-code.ts';
import { blob, num, type Row } from '../types/db.ts';
import { isObj } from '../types/json.ts';
import type { MapNode, Project } from '../types/domain.ts';
import { cueSwap } from './section-cue.ts';

// What search() returns (null when the gate says no). searchAll() adds also: the short extra blocks.
interface MapResult {
  project: string; docs: Hit[]; code: Hit[]; commit: string | undefined; built: number; seeds: number; best: number;
  seedKeys: [string, number][]; learned: number; feat: { n: MapNode; f: number[] }[] | undefined;
  cands: { file: string; sec: string }[] | undefined; pool: PoolItem[] | undefined; memoryPass: boolean;
  also?: MapResult[]; printed?: string[];
}

// ---- firing ----
function expand(q: Set<string>, groups: string[][]): Map<string, number> {
  const m = new Map([...q].map((t) => [t, 1]));
  for (const g of groups) if (g.some((t) => q.has(t))) for (const t of g) if (!m.has(t)) m.set(t, THESAURUS_WEIGHT);
  return m;
}

// search() step 1: seeds by words (the moved code keeps its comments).
function seedByWords(S: SearchState): void {
  const { db, project, N, qw } = S;
  // 1. seeds by words: every query word fires the neurons that hold it
  const score = new Map<number, number>(), hit = new Map<number, number>(), strong = new Set<number>(), kindOf = new Map<number, [string, number, number]>(), hscore = new Map<number, number>(), simOf = new Map<number, number>(), hsimOf = new Map<number, number>();
  const nOf = (k: string) => (k === 'doc' ? N.doc : k === 'code' ? N.code : NaN);   // another kind has no count: NaN, as N[kind] gave
  const dfq = db.prepare('SELECT kind, n FROM df WHERE word = ? AND project = ?'), post = db.prepare('SELECT k.node AS node, n.kind AS kind, n.nkw AS nkw, n.deg AS deg, n.label AS label FROM kw k JOIN nodes n ON n.id = k.node WHERE k.word = ? AND k.project = ?');
  for (const [w, wt] of qw) {
    const dfs: Record<string, number> = Object.fromEntries(dfq.all(w, project).map((r) => [txt(r, 'kind'), n0(r, 'n')]));
    if (!Object.keys(dfs).length) continue;
    for (const r of post.all(w, project)) {
      const node = num(r, 'node'), kind = txt(r, 'kind'), label = txt(r, 'label');
      const idf = Math.log(1 + nOf(kind) / (dfs[kind] || 1));
      kindOf.set(node, [kind, n0(r, 'nkw'), n0(r, 'deg')]);
      score.set(node, (score.get(node) || 0) + idf * wt);
      if (w[0] === '#') { hscore.set(node, (hscore.get(node) || 0) + idf * wt); continue; }   // a heading hit only adds score: it is the same word again, so it is not a second word and never "strong"
      hit.set(node, (hit.get(node) || 0) + 1);
      if (wt === 1 && w.length >= 8 && idf >= 3.5) strong.add(node);
      else if (wt === 1 && kind === 'code' && label.toLowerCase() === w && /^[A-Z]/.test(label) && w.length >= 5 && idf >= 3.2) strong.add(node); // the question names a class exactly (Ticket): one word is enough
    }
  }
  const seeds = new Map<number, Seed>();
  for (const [id, s] of score) {
    const ko = kindOf.get(id);
    if (!ko) continue;   // every scored node has a kind
    const [kind, nkw, deg] = ko;
    if (kind === 'code' && deg > SEED_HUB) continue;
    if (!(((hit.get(id) ?? 0) >= 2 && s >= MIN_SCORE) || strong.has(id))) continue;
    seeds.set(id, { kind, s: s / WORD_SCALE / Math.sqrt(Math.max(nkw, 8) / 8) });
  }
  Object.assign(S, { score, kindOf, hscore, simOf, hsimOf, dfq, seeds });
}

// search() step 2: seeds by meaning, heading meaning and the question index.
function seedByMeaning(S: SearchState): void {
  const { db, project, opts, home, seeds, simOf, hsimOf } = S;
  // 2. seeds by meaning: doc chunks that are close in meaning to the prompt
  if (opts.pv) {
    const pv = opts.pv;
    const floor = opts.simFloor ?? SIM_FLOOR, span = opts.simSpan ?? SIM_SPAN, simGate = opts.simGate ?? SIM_GATE;   // opts only for experiments with other models (see eval-model.ts)
    for (const r of db.prepare('SELECT node, v FROM vec WHERE project = ?').all(project)) {
      const v = f32(blob(r, 'v')), node = num(r, 'node');
      if (v.length !== pv.length) break;
      const sim = dot(v, pv);
      simOf.set(node, sim);
      if (sim < simGate && !seeds.has(node)) continue;
      const s = Math.min(Math.max((sim - floor) / span, 0), 1);
      if (s > 0) { const o = seeds.get(node) || { kind: 'doc', s: 0 }; o.s += s; seeds.set(node, o); }
    }
  }
  // 2b. a question that closely matches a section title is enough on its own (unrelated questions never come close: the highest measured was 0.47)
  if (opts.pv && !isFallback(project)) {   // not for the general docs: reading every heading number of 85,000 chunks costs a second; their candidates get their heading number further down
    try {
      const pv = opts.pv;
      const rescue = Math.max(0, ...[...seeds.values()].map((o) => o.s)) < (opts.gate ?? GATE);   // only when the gate would say no: otherwise these seeds would only disturb a good ranking
      for (const r of db.prepare('SELECT node, v FROM vech WHERE project = ?').all(project)) {
        const v = f32(blob(r, 'v')), node = num(r, 'node'); if (v.length !== pv.length) break;
        const s = dot(v, pv);
        hsimOf.set(node, s);
        if (rescue && s >= (opts.headGate ?? HEAD_GATE)) { const o = seeds.get(node) || { kind: 'doc', s: 0 }; o.s += Math.min(1, (s - SIM_FLOOR) / SIM_SPAN); seeds.set(node, o); }
      }
    } catch { /* a map without heading numbers */ }
  }
  // 2c. the question index (dq.ts): the best-matching of the few questions written for each section (a map without the index works as before)
  const qsimOf = new Map<number, number>();
  S.qsimOf = qsimOf;
  if (opts.pv && !opts.noDq) {   // only a project with a built index (dq.<project>.bin) gets it
    try {
      const pv = opts.pv, Q = load(home, project);
      if (Q && Q.dim === pv.length) {
        const idOfKey = new Map(db.prepare("SELECT id, key FROM nodes WHERE kind = 'doc' AND project = ?").all(project).map((r) => [txt(r, 'key'), num(r, 'id')]));
        for (let i = 0; i < Q.keys.length; i++) {
          const id = idOfKey.get(Q.keys[i] as string); if (!id) continue;
          const s = dot(Q.vecs, pv, i * Q.dim, Q.dim);
          if (s > (qsimOf.get(id) ?? -1)) qsimOf.set(id, s);
        }
      }
    } catch { /* no question index */ }
  }
}

// Similar missed prompts add ranking weight and can pass the gate only at high similarity.
function memorySeeds(S: SearchState): void {
  const { db, project, opts, home, seeds } = S;
  if (!Mem.enabled(opts) || !opts.pv || isFallback(project)) return;
  try {
    const pv = opts.pv, index = Mem.load(home, project);
    if (!index || index.dim !== pv.length) return;
    const matches: { i: number; cos: number }[] = [];
    for (let i = 0; i < index.keys.length; i++) {
      const cos = dot(index.vecs, pv, i * index.dim, index.dim);
      if (cos >= (opts.memorySim ?? Mem.MEMORY_SIM)) matches.push({ i, cos });
    }
    matches.sort((a, b) => b.cos - a.cos);
    if (!matches.length) return;
    const getNode = db.prepare('SELECT id, key, kind FROM nodes WHERE project = ? AND key = ?');
    const ids = new Map<string, Row | undefined>();
    for (const match of matches.slice(0, Mem.MEMORY_K)) {
      for (const key of index.targets[match.i] || []) {
        if (!ids.has(key)) ids.set(key, getNode.get(project, key));
      }
    }
    const memSeed = new Map<number, number>();
    S.memSeed = memSeed;
    for (const match of matches.slice(0, Mem.MEMORY_K)) {
      for (const key of index.targets[match.i] || []) {
        const node = ids.get(key); if (!node) continue;
        const id = num(node, 'id');
        if (match.cos >= Mem.MEMORY_PASS) S.memPass = true;   // only a target still in the map can pass the gate
        const weight = (opts.memoryW ?? Mem.MEMORY_W) * match.cos;
        const old = seeds.get(id) || { kind: txt(node, 'kind'), s: 0 };
        old.s += weight; seeds.set(id, old);
        memSeed.set(id, (memSeed.get(id) || 0) + weight);
      }
    }
  } catch { /* a missing or stale memory index does not stop search */ }
}

// search() step 3: the gate, act and seedKeys. Returns giveUp() (null) to stop the search.
function gateAndNormalize(S: SearchState): null | undefined {
  const { db, opts, trace, seeds, giveUp } = S;
  if (!seeds.size) return giveUp('no-seeds');
  // the best seed must be clearly matched, or the prompt is not about this system
  let best = Math.max(0, ...[...seeds].map(([id, o]) => o.s - (S.memSeed?.get(id) || 0)));
  if (trace) { trace.best = best; trace.gate = opts.gate ?? GATE; }
  if (best < (opts.gate ?? GATE) && !S.memPass) return giveUp('below-gate');     // memory pass needs a close prompt match
  if (best < (opts.gate ?? GATE)) best = opts.gate ?? GATE;
  const act = new Map<number, number>();
  for (const kind of ['doc', 'code']) {
    const t = [...seeds].filter(([, o]) => o.kind === kind).sort((a, b) => b[1].s - a[1].s).slice(0, kind === 'doc' ? SEED_DOCS : SEED_CODE);
    const max = t[0]?.[1].s ?? 1;
    for (const [id, o] of t) act.set(id, o.s / max);
  }
  const nSeeds = act.size;
  // what to remember for learning: this prompt's strongest seeds, by stable key
  const now = opts.now ?? Date.now(), keyOf = db.prepare('SELECT key FROM nodes WHERE id = ?');
  const seedKeys = [...act].sort((a, b) => b[1] - a[1]).slice(0, 10).map(([id, a]): [string, number] => [txt(keyOf.get(id) as Row, 'key'), Math.round(a * 100) / 100]);   // ponytail: every act id is a node; a missing row throws like row.key did
  S.best = best; S.act = act; S.nSeeds = nSeeds; S.now = now; S.seedKeys = seedKeys;
  return undefined;
}

// Specificity of a question for a project: the sum, over its words, of the positive log-odds that a doc section of the project
// holds the word, against a section of the general docs. Project words (vessel, ticket) score high; common dev words (master, docker) score low.
function specificity(words: string[], dfOf: (w: string) => [number, number], nProject: number, nGeneral: number): number {
  let s = 0;
  for (const w of words) {
    const [a, b] = dfOf(w);
    if (!a) continue;
    const lo = Math.log(((a + 0.5) / nProject) / ((b + 0.5) / nGeneral));
    if (lo > 0) s += lo;
  }
  return s;
}

// search() step 3b: a weak match made of common dev words is not about this project (2026-11-30 tune half: specificity < 3 and best < 0.9
// fixed 3 of 9 Makillez leaks inside a Makillez folder and lost 1 of 197 good answers). Off for the general docs, and when they have no map.
const GENERIC_SPEC = Number(process.env.GABRIEL_GENERIC_SPEC ?? 3), GENERIC_BEST = 0.9;   // GABRIEL_GENERIC_SPEC=0 turns the rule off (eval compare runs)
function genericGate(S: SearchState): null | undefined {
  const { db, project, opts, qw, N, best, giveUp } = S;
  if (S.memPass) return undefined; // a close missed prompt already identifies this project
  if (isFallback(project) || best >= (opts.genericBest ?? GENERIC_BEST)) return undefined;
  const fb = loadProjects().find((p) => p.fallback);
  if (!fb) return undefined;
  const nGeneral = Number(db.prepare("SELECT v FROM meta WHERE project = ? AND k = 'nDoc'").get(fb.name)?.v);
  if (!nGeneral || !N.doc) return undefined;
  const df = db.prepare("SELECT n FROM df WHERE word = ? AND project = ? AND kind = 'doc'");
  const dn = (r: Row | undefined) => (r ? n0(r, 'n') : 0);
  const words = [...qw].filter(([w, wt]) => wt === 1 && w[0] !== '#').map(([w]) => w);
  const s = specificity(words, (w) => [dn(df.get(w, project)), dn(df.get(w, fb.name))], N.doc, nGeneral);
  if (S.trace) S.trace.spec = s;
  if (s < (opts.genericSpec ?? GENERIC_SPEC)) return giveUp('generic-words');
  return undefined;
}

// search() step 4: learned links, both directions.
function loadLearned(S: SearchState): void {
  const { db, project, opts, now } = S;
  // learned links, both directions, already faded by age; they only help to spread, never to start a search
  const learned = new Map<number, [number, number][]>();
  if (opts.learn !== false) {
    try {
      const add = (a: number, b: number, w: number) => { let l = learned.get(a); if (!l) { l = []; learned.set(a, l); } l.push([b, w]); };
      const hasProject = db.prepare('PRAGMA table_info(learn)').all().some((c) => c.name === 'project');   // an old map file has no tag yet: all its rows belong to the legacy project
      const sql = 'SELECT a.id AS a, b.id AS b, l.w AS w, l.t AS t FROM learn l CROSS JOIN nodes a ON a.key = l.ka AND a.project = ? CROSS JOIN nodes b ON b.key = l.kb AND b.project = ? WHERE l.n >= ?' + (hasProject ? ' AND l.project = ?' : '');
      for (const r of db.prepare(sql).all(project, project, LEARN_MIN_N, ...(hasProject ? [project] : []))) { // one stray file open is a coincidence, not yet a habit
        const w = effective(n0(r, 'w'), n0(r, 't'), now), a = num(r, 'a'), b = num(r, 'b');
        if (w >= LEARN_PRUNE) { add(a, b, w); add(b, a, w); }
      }
    } catch { /* a map from before learning existed: no learned links */ }
  }
  S.learned = learned;
}

// search() step 5: spreading in a few rounds (act is changed in place).
function spread(S: SearchState): void {
  const { db, act, learned } = S;
  // 3. spreading: a few steps; hubs receive little and do not pass it on; each step keeps only the strongest neurons
  const degOf = db.prepare('SELECT deg FROM nodes WHERE id = ?'), out = db.prepare('SELECT b, w FROM edges WHERE a = ?');
  const degCache = new Map<number, number>();
  const dg = (id: number) => { let d = degCache.get(id); if (d === undefined) { const r = degOf.get(id); d = r ? n0(r, 'deg') : 0; degCache.set(id, d); } return d; };
  const learnedIn = new Map<number, number>();
  for (let r = 0; r < ROUNDS; r++) {
    const front = [...act].filter(([id]) => dg(id) <= HUB).sort((a, b) => b[1] - a[1]).slice(0, FRONTIER);
    const inflow = new Map<number, number>(), viaLearned = new Map<number, number>();
    for (const [u, au] of front) {
      for (const e of out.all(u)) { const b = num(e, 'b'); inflow.set(b, (inflow.get(b) || 0) + au * n0(e, 'w') * DECAY / Math.sqrt(1 + dg(b))); }
      for (const [b, w] of learned.get(u) || []) viaLearned.set(b, (viaLearned.get(b) || 0) + au * w * LEARN_GAIN / Math.sqrt(1 + dg(b)));
    }
    // learned light is capped per neuron (45% of the strongest unlearned activation): many seeds pointing at one learned file must never outshine what words and meaning found
    let topFree = 0;                                   // the strongest activation that did not come from learning
    for (const [id, a] of act) topFree = Math.max(topFree, a - (learnedIn.get(id) || 0));
    for (const [b, f] of viaLearned) {
      const room = LEARN_CAP * topFree - (learnedIn.get(b) || 0), add = Math.min(f, room);
      if (add > 0) { learnedIn.set(b, (learnedIn.get(b) || 0) + add); inflow.set(b, (inflow.get(b) || 0) + add); }
    }
    for (const [id, f] of inflow) act.set(id, (act.get(id) || 0) + f);
    if (act.size > FRONTIER * 4) { const keep = [...act].sort((a, b) => b[1] - a[1]).slice(0, FRONTIER * 4); act.clear(); for (const [id, a] of keep) act.set(id, a); }
  }
}

// search() step 6: first lists of docs and code.
function pickResults(S: SearchState): void {
  const { db, act, opts } = S;
  // 4. read the strongest neurons of each layer
  const one = db.prepare('SELECT * FROM nodes WHERE id = ?');
  const info = { get: (id: number) => toNode(one.get(id)) };
  const ranked = [...act].sort((a, b) => b[1] - a[1]);
  // code: up to two types per file first (a class, interface or record), methods and file nodes only when too few types fire
  const docs: Hit[] = [], seen = new Map<string, number>(), types: Hit[] = [], extra: Hit[] = [], files = new Map<string, number>();
  const shown = new Set<string>();
  for (const [id, a] of ranked) {
    const n = info.get(id); if (!n) continue;
    if (n.kind === 'doc') {
      if (docs.length >= MAX_DOCS || (seen.get(n.file) || 0) >= 2 || (docs.length && a < (docs[0]?.a ?? 0) * 0.3)) continue;
      seen.set(n.file, (seen.get(n.file) || 0) + 1); docs.push({ a, n });
    } else {
      if (n.deg > HUB || !n.file || n.label.length < 4 || GENERIC.has(n.label) || shown.has(n.label)) continue; // framework names say nothing; one result per name (the graph keeps a stub node per referencing file)
      shown.add(n.label);
      const isFile = n.label.toLowerCase() === path.basename(n.file).toLowerCase(), isMethod = n.label.startsWith('.');
      if (isFile || isMethod) { if (extra.length < MAX_CODE) extra.push({ a, n }); continue; }
      if ((files.get(n.file) || 0) >= 2 || types.length >= MAX_CODE || (types.length && a < (types[0]?.a ?? 0) * 0.3)) continue; // up to 2 types per file (a Map counts them)
      files.set(n.file, (files.get(n.file) || 0) + 1); types.push({ a, n });
    }
  }
  // padding with file and method nodes keeps the same 0.3 cut as the types (a weak padding line is noise)
  const padCut = opts.padCut === false || !types.length ? 0 : (types[0]?.a ?? 0) * 0.3;
  const code = types.length >= 3 ? types : types.concat(extra.filter((e) => !files.has(e.n.file) && e.a >= padCut).slice(0, 3 - types.length));
  S.info = info; S.ranked = ranked; S.docs = docs; S.code = code;
}

// search() step 8: trained doc ranking; stops when nothing was found.
function rankDocRows(S: SearchState): null | undefined {
  const { db, project, opts, text, N, qw, info, ranked, act, score, kindOf, hscore, simOf, hsimOf, qsimOf, giveUp } = S;
  // doc ranking: a few signals per candidate section, combined with weights learned from written-down questions (rank.json, made by train-rank.ts)
  S.why = null;   // why: the candidates in rank order (only for opts.why, see eval-map.ts --why)
  const W = opts.rankW === undefined ? loadRank(project) : opts.rankW;
  if (opts.pv && (W || opts.feat)) {
    try {
      const pv = opts.pv, dfq = S.dfq;
      if (!dfq) throw new TypeError('no df statement');   // seedByWords always sets it
      const nodeOf = (id: number) => { const n = info.get(id); if (!n) throw new TypeError(`no node ${id}`); return n; };   // a missing node fails like n.file did: keep the plain ranking
      const isDoc = (id: number) => info.get(id)?.kind === 'doc';
      const topIds = (m: Map<number, number>, k: number, f = (x: number) => x) => [...m].sort((a, b) => f(b[1]) - f(a[1])).slice(0, k).map(([id]) => id);
      const wOnly = new Map<number, number>(); for (const [id, s] of score) if (kindOf.get(id)?.[0] === 'doc') wOnly.set(id, s - (hscore.get(id) || 0));
      const pool = new Set([...ranked.filter(([id]) => isDoc(id)).slice(0, 40).map(([id]) => id), ...topIds(wOnly, 15), ...topIds(simOf, 15), ...topIds(hsimOf, 10), ...topIds(qsimOf, 15)]);
      if (isFallback(project)) {   // heading meaning for the candidates only
        const one = db.prepare('SELECT v FROM vech WHERE node = ?');
        for (const id of pool) { const r = one.get(id); if (r) { const v = f32(blob(r, 'v')); hsimOf.set(id, dot(v, pv, 0, v.length)); } }
      }
      const plain = [...qw].filter(([w, wt]) => w[0] !== '#' && wt === 1).map(([w]) => w), idfD = new Map<string, number>();
      for (const w of plain) { const r = dfq.all(w, project).find((x) => x.kind === 'doc'); if (r) idfD.set(w, Math.log(1 + N.doc / n0(r, 'n'))); }
      const total = [...idfD.values()].reduce((s, v) => s + v, 0) || 1;
      const kwOf = db.prepare('SELECT word FROM kw WHERE node = ?'), fileOf = db.prepare("SELECT MIN(id) AS m, COUNT(*) AS c FROM nodes WHERE file = ? AND kind = 'doc' AND project = ?"), fcache = new Map<string, Row | undefined>();
      const metaQ = [...families(text)].some((f) => META_Q.has(f));   // the question is about problems, drift or gaps: the findings and backlog docs are the place
      const rows = [...pool].map((id) => {
        const n = nodeOf(id), ws = new Set(kwOf.all(id).map((r) => txt(r, 'word')));
        let cov = 0, hcov = 0, mc = 0; for (const [w, idf] of idfD) { if (ws.has(w)) { cov += idf; mc++; } if (ws.has('#' + w)) hcov += idf; }
        let fi = fcache.get(n.file);
        if (!fi) { fi = fileOf.get(n.file, project); fcache.set(n.file, fi); }
        if (!fi) throw new TypeError('no file row');   // an aggregate always gives one row
        const meta = /\/(10-findings|19-known-unfixed-bugs|20-improvement-suggestions|09-repo-metrics)\.md$/.test(n.file) ? 1 : 0, nonDev = /for-non-dev\//.test(n.file) || /\/README\.md$/.test(n.file) ? 1 : 0;
        return { id, n, f: [act.get(id) || 0, wOnly.get(id) || 0, hscore.get(id) || 0, (simOf.get(id) ?? 0.3) - 0.3, (hsimOf.get(id) ?? 0.3) - 0.3, cov / total, hcov / total, Math.log(1 + n0(fi, 'c')) / 5, id === n0(fi, 'm') ? 1 : 0, (n.section || '').split(' > ').length / 4, 0, 0, 0, meta, nonDev, 0, mc / Math.sqrt(Math.max(ws.size, 4)) * 3, 0, 0, metaQ && meta ? 1 : 0, (coreDoc(project)?.test(n.file) ? 1 : 0), (qsimOf.get(id) ?? 0.3) - 0.3, 0] };
      });
      const fk = (r: { f: number[] }, k: number) => r.f[k] as number;   // ponytail: every row has the same 23 features
      const secKey = (n: MapNode) => `${n.file}::${String(n.section)}`;
      const mx = [0, 1, 2].map((k) => Math.max(1e-9, ...rows.map((r) => fk(r, k))));
      for (const r of rows) for (const k of [0, 1, 2]) r.f[k] = fk(r, k) / (mx[k] as number);
      const top = (k: number) => Math.max(...rows.map((r) => fk(r, k))), tS = top(3), tH = top(4), tC = top(5), secMax = new Map<string, number>();
      for (const r of rows) { const key = secKey(r.n); secMax.set(key, Math.max(secMax.get(key) ?? -1, fk(r, 3))); }
      const fileSim = new Map<string, number>(), fileWord = new Map<string, number>();   // file-level evidence: the best meaning and the total word score of the file's candidate chunks
      for (const r of rows) { fileSim.set(r.n.file, Math.max(fileSim.get(r.n.file) ?? -1, fk(r, 3))); fileWord.set(r.n.file, (fileWord.get(r.n.file) || 0) + fk(r, 1)); }
      const fwMax = Math.max(1e-9, ...fileWord.values()), fsMax = Math.max(...fileSim.values());
      for (const r of rows) { r.f[17] = (fileSim.get(r.n.file) as number) - fsMax; r.f[18] = (fileWord.get(r.n.file) as number) / fwMax; }   // set for every row just above
      const tQ = Math.max(...rows.map((r) => fk(r, 21))); for (const r of rows) r.f[22] = fk(r, 21) - tQ;   // question meaning vs the best
      for (const r of rows) { r.f[10] = fk(r, 3) - tS; r.f[11] = fk(r, 4) - tH; r.f[12] = fk(r, 5) - tC; r.f[15] = secMax.get(secKey(r.n)) as number; }
      if (opts.feat) S.feat = rows.map((r) => ({ n: r.n, f: r.f }));
      if (W) {
        const byScore = rows.map((r) => ({ a: rowScore(W, r.f), n: r.n })).sort((x, y) => y.a - x.a);
        const picked = cueSwap(text, rankDocs(rows, W).map((r) => ({ a: r.z, n: r.n })), byScore, MAX_DOCS, gapOf(W));   // section-cue.ts: show the asked section kind of the top doc
        if (picked.length) S.docs = picked;
        if (opts.why) S.why = rows.map((r) => ({ r, z: rowScore(W, r.f) })).sort((a, b) => b.z - a.z).slice(0, 40).map(({ r }) => ({ file: r.n.file, sec: r.n.section || '' }));
      }
    } catch { /* keep the plain ranking */ }
  }
  if (!S.docs.length && !S.code.length) return giveUp('nothing-to-show');
  return undefined;
}

// Returns { docs, code, comms, commit, built } or null. `pv` is the prompt's meaning vector (optional).
function search(home: string | undefined, text: string, opts: SearchOpts = {}): MapResult | null {
  let db: DatabaseSync;
  const project = opts.project || defaultProject() || '';
  const trace = isObj(opts.trace) ? (opts.trace as Trace) : null, giveUp = (reason: string) => { if (trace) trace.reason = reason; return null; };   // opts.trace (a caller's object) gets why the search gave no map
  if (trace) trace.best = 0;
  try { db = openRead(dbFile(home), opts.deadline); } catch (e) { debug('search open', e); return giveUp('no-map-file'); }
  try {
    const meta = Object.fromEntries(db.prepare('SELECT k, v FROM meta WHERE project = ?').all(project).map((r) => [txt(r, 'k'), r.v]));
    if (Number(meta.version) !== DB_VERSION) return giveUp('old-version');
    const q = words(text);
    if (!q.size) return giveUp('no-words');
    const qw = expand(q, opts.thesaurus || loadThesaurus().concat(mkSynonyms()));
    for (const [w, wt] of [...qw]) qw.set('#' + w, wt);            // every question word also looks at section headings
    const N = { doc: Number(meta.nDoc), code: Number(meta.nCode) };
    const S: SearchState = {
      db, project, opts, trace, giveUp, home, text, qw, N, why: null,
      // filled by the steps below, in order
      score: new Map(), kindOf: new Map(), hscore: new Map(), simOf: new Map(), hsimOf: new Map(), qsimOf: new Map(), seeds: new Map(),
      best: 0, act: new Map(), nSeeds: 0, now: 0, seedKeys: [], learned: new Map(), info: { get: () => undefined }, ranked: [], docs: [], code: [],
    };
    seedByWords(S);
    seedByMeaning(S);
    memorySeeds(S); // missed prompts add candidates before the usual gate
    if (gateAndNormalize(S) !== undefined) return null;   // giveUp() returns null: the search stops here
    if (genericGate(S) !== undefined) return null;
    seedCodeByMeaning(S);
    loadLearned(S);
    spread(S);
    pickResults(S);
    addNamedCode(S);
    pairHandlers(S);
    if (rankDocRows(S) !== undefined) return null;   // the nothing-to-show stop
    addNeighbours(S);
    addSenders(S);
    addDocNamed(S);
    addExactLines(S);
    if (opts.pool) codePool(S);
    const { docs, code, feat, why, ranked, info, best, nSeeds, seedKeys, learned, pool } = S;
    // --why only: the candidate sections in rank order (the ranked list when no rank file is used)
    const cands = opts.why ? (why || ranked.filter(([id]) => info.get(id)?.kind === 'doc').slice(0, 40).map(([id]) => { const n = info.get(id); return { file: n?.file ?? '', sec: n?.section || '' }; })) : undefined;
    if (trace) trace.reason = 'shown';
    const commit = meta.commit;
    return { project, docs, code, commit: typeof commit === 'string' ? commit : undefined, built: Number(meta.built), seeds: nSeeds, best, seedKeys, learned: learned.size, feat, cands, pool: opts.pool ? pool : undefined, memoryPass: !!S.memPass }; // expose memory gate for multi-project routing
  } catch (e) { debug('search', e); return giveUp('error'); } finally { try { db.close(); } catch { /* already closed */ } }
}

// Which project does a prompt belong to? Every main project is asked; score = best match + the project's routing prior (projects.json "prior"; the default project has one, because the other projects copy its layout and generic prompts match both)
// + a bonus for a project named in the prompt (its aliases; a bonus, not a rule: one project's docs may name another) + a small bonus for the working folder (cwdHints). The highest score wins.
// The owner's eval (private, 487 written questions): 98.6% routed to the right project (the default project 99.1%, the second 88.5%, the third 100%; no priors at all: 88%, the third 13%). The fallback (general docs) is only a fallback: the slowest to search and the least specific.
const SESSION_STRONG = 1.4;
function hadMap(home: string | undefined, session: string | undefined, project: string, opts: SearchOpts = {}): boolean {   // did this session already get a map of this project? (remember() writes one `last` row per session)
  if (!session) return false;
  let db: DatabaseSync; try { db = openRead(dbFile(home), opts.deadline); } catch { return false; }
  try { const r = db.prepare('SELECT project FROM last WHERE session = ?').get(session); return !!r && (r.project || legacyProject() || defaultProject()) === project; } catch { return false; } finally { try { db.close(); } catch { /* closed */ } }
}
// Projects named in the (lower-case) prompt by an alias. When one matched alias sits inside a longer matched one
// ("gabriel" in "gabriel-dev": the dash is a word boundary), only the longer one counts.
function namedProjects(projects: Project[], lc: string): string[] {
  const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const hits = projects.map((p) => ({ p, a: (p.aliases || []).map((a) => a.toLowerCase()).filter((a) => new RegExp('\\b' + esc(a) + '\\b').test(lc)) })).filter((x) => x.a.length);
  return hits.filter((x) => !x.a.every((a) => hits.some((y) => y !== x && y.a.some((b) => b.length > a.length && b.includes(a))))).map((x) => x.p.name);
}
// True when the working folder names the project (its name or a cwdHints entry). The router gives such a project a bonus.
const inCwd = (p: Project, cwd: string) => [p.name, ...(p.cwdHints || [])].some((h) => cwd.includes(h.toLowerCase()));
// The project whose folder the prompt came from, or null. remember() stores a no-map prompt only for such a project.
function cwdProject(cwd: string | null | undefined): string | null { const lc = (cwd || '').toLowerCase(); const p = lc && loadProjects().find((x) => !x.fallback && inCwd(x, lc)); return p ? p.name : null; }
function searchAll(home: string | undefined, text: string, opts: SearchOpts = {}): MapResult | null {
  const lc = (text || '').toLowerCase(), cwd = (opts.cwd || '').toLowerCase();
  const outTrace = isObj(opts.trace) ? (opts.trace as Trace) : null, record = (name: string, t: Trace) => { if (outTrace) { const sets = outTrace.sets ?? {}; outTrace.sets = sets; sets[name] = { reason: t.reason, best: t.best || 0, gate: t.gate ?? GATE }; } };   // opts.trace: per doc set, why it gave no map (search() fills a fresh object for each set)
  const ps = loadProjects(), fb = ps.find((p) => p.fallback);
  let main = ps.filter((p) => !p.fallback);
  const pinList: unknown[] = Array.isArray(opts.pins) ? opts.pins : [];
  const pins = pinList.filter((n) => main.some((p) => p.name === n));
  if (pins.length) main = main.filter((p) => pins.includes(p.name));   // a session pinned with "gabriel use a b" (src/cli/pin.ts): only those sets, one block each
  const named = namedProjects(main, lc);
  const hits: { r: MapResult; score: number }[] = [];
  for (const p of main) {   // file order; a tie keeps the earlier project
    const tr: Trace | undefined = outTrace ? {} : undefined, r = search(home, text, { ...opts, project: p.name, learn: p.learn ? opts.learn : false, trace: tr });
    if (tr) record(p.name, tr);
    if (r) hits.push({ r, score: r.best + (p.prior ?? 0) + (named.includes(p.name) ? ROUTE_NAMED : 0) + (inCwd(p, cwd) ? 0.3 : 0) });   // prior defaults to 0 (projects.ts DEFAULTS)
  }
  hits.sort((a, b) => b.score - a.score);
  // Session gate: off-topic prompts (job tips, questions about this brain) scored 0.68-1.40 here while real unnamed questions have a median of 1.68
  // (2026-11-09 measurement). So a weak, unnamed match outside the repo folder shows a map only when this session already had one for that project.
  // Opt-in per project (projects.json "sessionGate": true). Off by default.
  const gated = (h: { r: MapResult }) => !h.r.memoryPass && getProject(h.r.project)?.sessionGate && !named.includes(h.r.project) && !cwd.includes(h.r.project) && h.r.best < (opts.strong ?? SESSION_STRONG) && !hadMap(home, opts.session, h.r.project, opts);   // a memory pass is strong enough for session routing
  if (pins.length >= 2) { while (hits[0] && gated(hits[0])) { if (outTrace) { outTrace.sessionGate = true; outTrace.gated ??= hits[0].r.project; } hits.shift(); } }   // 2+ pins: drop each gated set from the top, the other pinned sets still show
  else if (pins.length !== 1 && hits[0] && gated(hits[0])) { if (outTrace) { outTrace.sessionGate = true; outTrace.gated ??= hits[0].r.project; } hits.length = 0; }   // one pin: the user chose this set, so the gate does not hide it
  const top = hits[0], also: MapResult[] = [];
  if (pins.length >= 2) also.push(...hits.slice(1).map((h) => h.r));   // two or more pinned sets: every other pinned set that matched gets a short block
  else if (top && hits[1] && hits[1].score >= top.score - ALSO_CLOSE) also.push(hits[1].r);   // a close call: the second project gets a short block too
  // The fallback project (general docs): the answer when no project answers, and a short extra block when the project's own answer is weak and the general docs are clearly stronger.
  // A words-only look costs 0.3 s; the meaning scan of the fallback chunks about 1 s, so it only runs when the project is weak and the words already match something.
  if (fb && (!top || top.r.best < FALLBACK_IF_WEAKER_THAN)) {
    const ptr: Trace | undefined = outTrace ? {} : undefined, probe = search(home, text, { ...opts, pv: null, gate: 0, project: fb.name, learn: false, trace: ptr });
    if (ptr) record(fb.name, ptr);
    if (probe && probe.best >= (top ? FALLBACK_PROBE_WITH_PROJECT : FALLBACK_PROBE_ALONE)) {
      const ttr: Trace | undefined = outTrace ? {} : undefined, t = search(home, text, { ...opts, gate: FALLBACK_GATE, project: fb.name, learn: false, trace: ttr });
      if (ttr) record(fb.name, ttr);
      if (t && !top) { t.also = []; return t; }
      const own = top && getProject(top.r.project), chosen = !!own && (pins.length > 0 || named.includes(own.name) || inCwd(own, cwd));   // a pin, a name in the prompt or the working folder: the user chose this project, so it keeps the large block (2026-12-27: 6 of 300 right answers were cut from the short second block)
      if (t && top && !chosen && t.best >= top.r.best + FALLBACK_FIRST) { t.also = [top.r, ...also]; return t; }   // the general docs are far stronger than a weak project match: they lead
      if (t && top && t.best >= top.r.best + FALLBACK_MARGIN) also.push(t);
    }
  }
  if (!top) return null;
  top.r.also = also;
  return top.r;
}

export type { MapResult };
export { memorySeeds, specificity, search, namedProjects, cwdProject, searchAll };
