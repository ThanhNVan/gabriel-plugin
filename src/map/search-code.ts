// The code side of a project map search: code seeds, named code, handlers, neighbours and the reranker pool.
import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync, StatementSync } from 'node:sqlite';
import { getProject } from '../core/projects.ts';
import { load } from './dq.ts';
import { typeMatch, askedKinds, kindOf } from './code-kind.ts';
import { exactLines } from './repo.ts';
import { HUB, SEED_HUB, CODE_VEC_FLOOR, CODE_VEC_SPAN, CODE_VEC_MAX, CODE_Q_WEIGHT, CODE_SIM, CODE_K, MAX_CODE, POOL, POOL_NEAR, GENERIC, CLASS_NAME, NB_CODE, NB_PER, CHAIN_VERBS, CHAIN_ROLES, CHAIN_DEFAULT, chainNum, f32, dot, CODE_FILLER, families } from './shared.ts';
import { blob, num, str, type Row } from '../types/db.ts';
import type { MapNode } from '../types/domain.ts';
import type { Rank } from './rank.ts';

// ---- types shared with search.ts ----
interface NbRow { label: string | null; file: string | null; loc: string | null; w: number | null; exact?: boolean; moved?: boolean }
interface Hit { a: number; n: MapNode; chain?: boolean; nb?: NbRow[] }
interface PoolItem { label: string; file: string; a: number; source: string; id: number; g?: number[] }
interface Seed { kind: string; s: number }
interface Trace { best?: number; gate?: number; reason?: string; spec?: number; sets?: Record<string, { reason: string | undefined; best: number; gate: number }>; sessionGate?: boolean; gated?: string }
interface ChainOpt { seeds?: unknown; max?: unknown; stem?: unknown }
// search() options. The numbers are for experiments (eval-model.ts, tune); the defaults live in shared.ts.
interface SearchOpts {
  project?: string; pv?: ArrayLike<number> | null; trace?: unknown; deadline?: number; thesaurus?: string[][];
  gate?: number; simFloor?: number; simSpan?: number; simGate?: number; headGate?: number; noDq?: boolean;
  memory?: boolean; memorySim?: number; memoryW?: number; now?: number; genericBest?: number; genericSpec?: number;
  learn?: boolean | undefined; padCut?: boolean; rankW?: Rank | null; feat?: boolean; why?: boolean; pool?: boolean;
  codeVec?: boolean; codeVecFloor?: number; codeVecSpan?: number; codeVecMax?: number; codeQWeight?: number;
  codeSim?: number; codeK?: number; codeGap?: number; chain?: ChainOpt; noRepo?: boolean;
  cwd?: string; pins?: unknown; session?: string; strong?: number;
}
// The state the search steps pass along. Fields after `qw` are filled by the steps in search() order.
interface SearchState {
  db: DatabaseSync; project: string; opts: SearchOpts; trace: Trace | null; giveUp: (reason: string) => null;
  home: string | undefined; text: string; qw: Map<string, number>; N: { doc: number; code: number }; why: { file: string; sec: string }[] | null;
  score: Map<number, number>; kindOf: Map<number, [string, number, number]>; hscore: Map<number, number>; simOf: Map<number, number>; hsimOf: Map<number, number>;
  qsimOf: Map<number, number>; dfq?: StatementSync; seeds: Map<number, Seed>; memSeed?: Map<number, number>; memPass?: boolean;
  best: number; act: Map<number, number>; nSeeds: number; now: number; seedKeys: [string, number][];
  learned: Map<number, [number, number][]>; info: { get(id: number): MapNode | undefined }; ranked: [number, number][];
  docs: Hit[]; code: Hit[]; feat?: { n: MapNode; f: number[] }[]; pool?: PoolItem[]; vecSims?: [string, number][];
}

// ---- row readers ----
const txt = (r: Row, k: string) => { const v = r[k]; return v === null || v === undefined ? '' : str(r, k); };
const n0 = (r: Row, k: string) => { const v = r[k]; return v === null || v === undefined ? 0 : num(r, k); };
const sOrNull = (r: Row, k: string) => { const v = r[k]; return v === null || v === undefined ? null : str(r, k); };
const nOrNull = (r: Row, k: string) => { const v = r[k]; return v === null || v === undefined ? null : num(r, k); };
// A nodes row (SELECT *) as a MapNode. Null text is '' and a null number is 0: the old comparisons give the same result.
const toNode = (r: Row | undefined): MapNode | undefined => r && ({
  id: num(r, 'id'), kind: txt(r, 'kind'), label: txt(r, 'label'), file: txt(r, 'file'), loc: sOrNull(r, 'loc'), section: sOrNull(r, 'section'),
  text: sOrNull(r, 'text'), comm: nOrNull(r, 'comm'), deg: n0(r, 'deg'), nkw: n0(r, 'nkw'), key: txt(r, 'key'),
});
const nbRow = (r: Row): NbRow => ({ label: sOrNull(r, 'label'), file: sOrNull(r, 'file'), loc: sOrNull(r, 'loc'), w: nOrNull(r, 'w') });
// the prompt vector; the callers check it first, so a missing one throws like the old pv.length did
const pvOf = (S: SearchState): ArrayLike<number> => { const pv = S.opts.pv; if (!pv) throw new TypeError('no prompt vector'); return pv; };

// Meaning of every class-name row vs the question, computed once per search (addNamedCode and codePool both read it). Row order kept; a vector of another size stops the scan, as before.
function vecSims(S: SearchState): [string, number][] {
  if (S.vecSims) return S.vecSims;
  const pv = pvOf(S), out: [string, number][] = [];
  for (const r of S.db.prepare('SELECT label, v FROM vecc WHERE project = ?').all(S.project)) {
    const v = f32(blob(r, 'v')); if (v.length !== pv.length) break;
    out.push([str(r, 'label'), dot(v, pv)]);
  }
  return (S.vecSims = out);
}

// The code node of a class label: the lowest-deg one with a file (seedCodeByMeaning and addNamedCode).
const codeByLabel = (db: DatabaseSync) => db.prepare("SELECT id FROM nodes WHERE kind = 'code' AND label = ? AND file != '' AND project = ? ORDER BY deg ASC LIMIT 1");
// Opt-in (projects.json "codeVec": true): class-name meaning seeds the spread, after the gate. Not on by default: 2026-11-28 check half gained scenario cases but no exact cases (plan 2026-11-28 T2).
function seedCodeByMeaning(S: SearchState): void {
  const { db, project, opts, act } = S;
  const on = opts.codeVec ?? getProject(project)?.codeVec;
  if (!on || !opts.pv) return;
  const pv = opts.pv;
  const floor = opts.codeVecFloor ?? CODE_VEC_FLOOR, span = opts.codeVecSpan ?? CODE_VEC_SPAN, max = opts.codeVecMax ?? CODE_VEC_MAX;
  const qw = opts.codeQWeight ?? CODE_Q_WEIGHT;
  // best meaning per label: the class-name row (vecc), and each code question (dqc index) times qw; the higher one wins
  const sim = new Map<string, number>();
  try {
    for (const [label, s] of vecSims(S)) if (CLASS_NAME.test(label)) sim.set(label, s);
  } catch { /* a map without class-name numbers */ }
  let Q = null;
  try { Q = load(S.home, project, 'code'); } catch { Q = null; }   // no code question index: class-name rows only
  if (Q && Q.dim === pv.length) {
    for (let i = 0; i < Q.keys.length; i++) {
      const key = Q.keys[i] as string, s = dot(Q.vecs, pv, i * Q.dim, Q.dim) * qw;
      if (s > (sim.get(key) ?? -Infinity)) sim.set(key, s);
    }
  }
  const byLabel = codeByLabel(db);
  const near: [string, number][] = [];
  for (const [label, s] of sim) if (s >= floor && byLabel.get(label, project)) near.push([label, Math.min(1, (s - floor) / span)]);   // labels with no code node cannot take a slot
  near.sort((a, b) => b[1] - a[1]);
  const degree = db.prepare('SELECT deg FROM nodes WHERE id = ?');
  for (const [label, a] of near.slice(0, max)) {
    const row = byLabel.get(label, project), n = row && degree.get(num(row, 'id'));
    if (row && n && n0(n, 'deg') <= SEED_HUB) { const id = num(row, 'id'); act.set(id, Math.max(act.get(id) || 0, a)); }
  }
}

// search() step 7: code-name pass and class-name meaning.
function addNamedCode(S: SearchState): void {
  const { db, project, text, opts, N, info } = S;
  let code = S.code;
  // code-name pass: a type whose name families cover (nearly) every known word of the question. It only adds to the code list; it never starts or feeds the spreading above.
  {
    const fam = [...families(text, CODE_FILLER)], idf2 = new Map<string, number>(), nCode = N.code;
    const d2 = db.prepare('SELECT n FROM df2 WHERE word = ? AND project = ?');
    for (const f of fam) { const r = d2.get(f, project); if (r) idf2.set(f, Math.log(1 + nCode / num(r, 'n'))); }
    const total = [...idf2.values()].reduce((s, v) => s + v, 0);
    if (idf2.size >= 2 && total > 0) {
      interface Named { r: { node: number; label: string; file: string; deg: number; nkw: number }; n: number; s: number }
      const per = new Map<number, Named>(), post2 = db.prepare('SELECT k.node AS node, n.label AS label, n.file AS file, n.deg AS deg, n.nkw AS nkw FROM kw2 k JOIN nodes n ON n.id = k.node WHERE k.word = ? AND k.project = ?');
      for (const [f, idf] of idf2) for (const row of post2.all(f, project)) {
        const node = num(row, 'node');
        let o = per.get(node);
        if (!o) { o = { r: { node, label: txt(row, 'label'), file: txt(row, 'file'), deg: n0(row, 'deg'), nkw: n0(row, 'nkw') }, n: 0, s: 0 }; per.set(node, o); }
        o.n++; o.s += idf;
      }
      const pickF = new Set<string>(), extraCode: Hit[] = [];
      const named = [...per.values()].filter((o) => o.n >= 2 && o.s / total >= 0.6 && o.r.file && o.r.deg <= SEED_HUB && o.r.label.length >= 4 && !GENERIC.has(o.r.label) && /^[A-Za-z_][A-Za-z0-9_]*$/.test(o.r.label) && o.r.label.toLowerCase() !== path.basename(o.r.file).toLowerCase())
        .sort((a, b) => (b.s / total) - (a.s / total) || b.s / Math.sqrt(b.r.nkw) - a.s / Math.sqrt(a.r.nkw));
      for (const o of named) {
        if (pickF.has(o.r.file) || extraCode.some((e) => e.n.label === o.r.label)) continue;
        if (extraCode.length >= 3) break;
        pickF.add(o.r.file);
        const old = code.find((c) => c.n.id === o.r.node || (c.n.label === o.r.label && c.n.file === o.r.file));
        const n = old ? old.n : info.get(o.r.node);
        if (n) extraCode.push({ a: old ? old.a : 0, n });   // a result the search already had keeps its place at the front; it is moved up, not dropped
      }
      const front = new Set(extraCode.map((e) => e.n.id));
      code = [...extraCode, ...code.filter((c) => !front.has(c.n.id))].slice(0, MAX_CODE);
    }
    // meaning of class names: names read as words that are close to the question (only the one or two clearly closest)
    if (opts.pv) {
      const T = opts.codeSim ?? CODE_SIM, near: [string, number][] = [];
      try {
        for (const [label, s] of vecSims(S)) if (CLASS_NAME.test(label) && s >= T) near.push([label, s]);
      } catch { /* a map without class-name numbers */ }
      near.sort((a, b) => b[1] - a[1]);
      const byLabel = codeByLabel(db);
      const add: Hit[] = [], K = opts.codeK ?? CODE_K, gap = opts.codeGap ?? 0.05;
      const best = near[0]?.[1] ?? 0;   // the loop runs only when near is not empty
      for (const [label, s] of near) {
        if (add.length >= K) break;
        if (s < best - gap) continue;
        if (code.some((c) => c.n.label === label) || add.some((e) => e.n.label === label)) continue;
        const row = byLabel.get(label, project), n = row && info.get(num(row, 'id'));
        if (n && n.deg <= SEED_HUB) add.push({ a: s, n });
      }
      if (add.length) { const front2 = new Set(add.map((e) => e.n.id)); const keep = code.filter((c) => !front2.has(c.n.id)); code = [...keep.slice(0, 1), ...add, ...keep.slice(1)].slice(0, MAX_CODE); }
    }
  }
  S.code = code;
}

// search() step: a shown XCommand/XQuery/XRequest is swapped for its XCommandHandler... from the same folder (the class that does the work)
function pairHandlers(S: Pick<SearchState, 'db' | 'project' | 'code'>): void {
  const { db, project, code } = S;
  try {
    const dirOf = (f: string | null) => (f || '').replace(/\\/g, '/').split('/').slice(0, -1).join('/');
    const byHandler = db.prepare("SELECT * FROM nodes WHERE kind = 'code' AND label = ? AND file != '' AND project = ? ORDER BY deg DESC");
    const have = new Set(code.map((c) => c.n.label));
    for (let i = 0; i < code.length; i++) {
      const c = code[i] as Hit;   // i < code.length
      if (!/(Command|Query|Request)$/.test(c.n.label)) continue;
      const label = c.n.label + 'Handler';
      if (have.has(label)) continue;
      const row = byHandler.all(label, project).map(toNode).find((r) => r && dirOf(r.file) === dirOf(c.n.file));
      if (!row) continue;   // no pairing across folders
      code[i] = { a: c.a, n: row }; have.add(label);
    }
  } catch { /* fails open: the list stays */ }
}

// search() step 9: one-hop and two-hop code neighbours.
function addNeighbours(S: SearchState): void {
  const { db, info, code, project, opts } = S;
  // One hop out from the top code hits: strong graph links only (calls/implements/inherits = 1, method = 0.7, defines = 0.6; see REL).
  try {
    const nb = db.prepare("SELECT n.label, n.file, n.loc, e.w FROM edges e JOIN nodes n ON n.id = e.b WHERE e.a = ? AND e.w >= 0.6 AND n.kind = 'code' ORDER BY e.w DESC, n.deg DESC LIMIT ?");
    for (const c of code.slice(0, NB_CODE)) c.nb = nb.all(c.n.id, NB_PER).map(nbRow);
  } catch { /* neighbors are optional */ }
  // Two hops out: code types that share the name stem of the top code hits, reached by two strong links (seeds, max and stem: see CHAIN_DEFAULT).
  try {
    const pc: ChainOpt = getProject(project)?.chain || {}, oc: ChainOpt = opts.chain || {};   // a bad value falls back one level: opts -> the project's setting -> CHAIN_DEFAULT
    const pick = (k: keyof typeof CHAIN_DEFAULT, lo: number, hi: number) => chainNum(oc[k], chainNum(pc[k], CHAIN_DEFAULT[k], lo, hi), lo, hi);
    const seeds = pick('seeds', 0, 10), max = pick('max', 0, 10), stemN = pick('stem', 1, 6);
    const stemOf = (label: string) => { let p: string[] = label.match(/[A-Z][a-z0-9]*/g) || []; if (CHAIN_VERBS.has(p[0] ?? '')) p = p.slice(1); const full = p.length; while (p.length && CHAIN_ROLES.has(p[p.length - 1] ?? '')) p.pop(); if (full >= stemN && p.length >= 2) return p.slice(0, stemN).join('%'); return null; };   // a leading verb is not the stem (SetIhmEventTask... -> IhmEventTask); fewer name parts = too generic, no chain
    const twoHop = db.prepare("SELECT n.id AS id FROM edges e1 JOIN edges e2 ON e2.a = e1.b JOIN nodes n ON n.id = e2.b WHERE e1.a = ? AND e1.w >= 0.6 AND e2.w >= 0.6 AND n.kind = 'code' AND n.file != '' AND n.deg <= ? AND n.id != ? AND n.label LIKE ? GROUP BY n.id ORDER BY MAX(e1.w + e2.w) DESC, n.deg DESC LIMIT 10");
    // an event handler (On<stem>...) is found by name: it hangs off a different framework hub than the command, so no two-link path joins them
    const onByName = db.prepare("SELECT id FROM nodes WHERE project = ? AND kind = 'code' AND file != '' AND deg <= ? AND label LIKE ? ORDER BY deg DESC LIMIT 3");
    const have = new Set(code.map((c) => c.n.id)), labels = new Set(code.map((c) => c.n.label)), listed = new Set(code.flatMap((c) => (c.nb || []).map((x) => `${String(x.label)}|${String(x.file)}`)));
    let added = 0;
    const add = (id: number) => {
      const n = info.get(id);
      if (added >= max || !n || have.has(n.id) || labels.has(n.label) || listed.has(n.label + '|' + n.file) || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(n.label)) return;
      have.add(n.id); labels.add(n.label); code.push({ a: 0, n, chain: true }); added++;
    };
    for (const c of code.slice(0, seeds)) {
      const stem = stemOf(c.n.label);
      if (!stem) continue;
      for (const r of onByName.all(project, SEED_HUB, 'On' + stem + '%')) add(num(r, 'id'));
      for (const r of twoHop.all(c.n.id, SEED_HUB, c.n.id, '%' + stem + '%')) add(num(r, 'id'));
    }
  } catch { /* chain is optional */ }
  // Handler table: the handlers that a top hit links to by a handler relation (table 'handler'), placed right after it. At most 2 per hit, 3 per search.
  const top = code.slice(0, 6), topIds = new Set(top.map((c) => c.n.id)), gotTable = new Set<number>();   // snapshot: the list grows below
  try {
    const hq = db.prepare('SELECT b FROM handler WHERE a = ? AND project = ?');
    const placed = new Set<number>();   // handlers this step placed: a handler linked from two hits is placed once
    let tabled = 0;
    for (const c of top) {
      if (tabled >= 3) break;
      if (!code.includes(c)) continue;   // this hit was moved as a handler of an earlier hit
      let per = 0;
      for (const r of hq.all(c.n.id, project)) {
        if (per >= 2 || tabled >= 3) break;
        const n = info.get(num(r, 'b'));
        if (!n || !n.file || n.deg > SEED_HUB || n.id === c.n.id || placed.has(n.id)) continue;
        const at = code.findIndex((x) => x.n.id === n.id);
        if (at >= 0) code.splice(at, 1);   // it is somewhere else in the list (even the top 6): move it right after its hit
        code.splice(code.indexOf(c) + 1, 0, { a: c.a, n, chain: true });
        placed.add(n.id); topIds.add(n.id); gotTable.add(c.n.id); per++; tabled++;
      }
    }
  } catch { /* an old map has no handler table: skip */ }
  // Handler step: the On<Event> handler of a top hit, placed right after it. Its link is weak (0.3), so the one-hop query above skips it.
  try {
    const exactOn = db.prepare("SELECT id FROM nodes WHERE project = ? AND kind = 'code' AND file != '' AND deg <= ? AND label = ? LIMIT 1");
    const linkedOn = db.prepare("SELECT n.id AS id FROM edges e JOIN nodes n ON n.id = e.b WHERE e.a = ? AND n.project = ? AND n.kind = 'code' AND n.file != '' AND n.deg <= ? AND n.label LIKE 'On%' ORDER BY e.w DESC LIMIT 20");
    const twoOn = db.prepare("SELECT n.id AS id FROM edges e1 JOIN edges e2 ON e2.a = e1.b JOIN nodes n ON n.id = e2.b WHERE e1.a = ? AND n.project = ? AND n.kind = 'code' AND n.file != '' AND n.deg <= ? AND n.label LIKE 'On%' ORDER BY e1.w + e2.w DESC LIMIT 20");
    let placed = 0;
    for (const c of top) {
      if (placed >= 2) break;   // at most 2 handlers per search
      if (gotTable.has(c.n.id)) continue;   // the handler table already placed one for this hit
      // a handler is an On<Name> code node with a file, and not a hub
      const words = (s: string) => new Set((s.match(/[A-Z][a-z0-9]*/g) || []).filter((w) => !CHAIN_ROLES.has(w) && w !== 'On'));
      const hitWords = words(c.n.label.split('.')[0] ?? '');
      // linked handlers must share 2+ name words with the hit (a hub link alone brings unrelated handlers)
      const ok = (id: number, linked?: boolean) => { const n = info.get(id); if (!n || topIds.has(id) || !/^On[A-Z][A-Za-z0-9_]*$/.test(n.label) || !n.file || n.deg > SEED_HUB) return null; if (linked && [...words(n.label)].filter((w) => hitWords.has(w)).length < 2) return null; return n; };
      const base = c.n.label, names: string[] = [];
      if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(base)) names.push('On' + base, 'On' + base.replace(/(DomainEvent|Event|Command)$/, ''));   // OrderPlacedEvent -> OnOrderPlaced
      let h: MapNode | null | undefined = null;
      for (const name of names) { const r = exactOn.get(project, SEED_HUB, name); h = r && ok(num(r, 'id')); if (h) break; }   // (c) exact name first
      if (!h) for (const r of linkedOn.all(c.n.id, project, SEED_HUB)) { if ((h = ok(num(r, 'id'), true))) break; }   // (a) one link away
      if (!h) for (const r of twoOn.all(c.n.id, project, SEED_HUB)) { if ((h = ok(num(r, 'id'), true))) break; }   // (b) two links away
      if (!h) continue;
      const hn = h, at = code.findIndex((x) => x.n.id === hn.id);
      if (at >= 0) code.splice(at, 1);   // it is further down: move it up
      code.splice(code.indexOf(c) + 1, 0, { a: c.a, n: hn, chain: true });
      topIds.add(hn.id); placed++;
    }
  } catch { /* handler step is optional */ }
}

// search() step 9b: a question that asks for a controller gets the controller that sends work to a top hit.
// Map path: <Controller>.<Method>() -handler table-> the hit class or one of its methods. Reverse of the "Handler table" step above.
// A chain line: rerankCode() keeps it after its source hit, so the code ranker cannot push it out (the 2026-12-07 pool try failed there).
const SENDER_MAX = 2;   // controllers added per search; held-out 2026-12-23: 0.78 senders per controller question on average
function addSenders(S: Pick<SearchState, 'db' | 'project' | 'info' | 'code' | 'text'>): void {
  const { db, project, info, code, text } = S;
  if (!askedKinds(text).has('controller')) return;
  try {
    const senders = db.prepare("SELECT DISTINCT s.label AS label, s.file AS file FROM nodes m JOIN handler h ON h.b = m.id JOIN nodes s ON s.id = h.a WHERE m.project = ? AND m.kind = 'code' AND m.file = ? AND (m.id = ? OR m.label LIKE ?)");
    const inFile = db.prepare("SELECT id FROM nodes WHERE project = ? AND kind = 'code' AND label = ? AND file = ? LIMIT 1"), byLabel = codeByLabel(db);
    const have = new Set(code.map((c) => c.n.label));
    let placed = 0;
    for (const c of code.slice(0, 6)) {   // snapshot of the top 6, as in the handler table step
      if (placed >= SENDER_MAX) break;
      if (!c.n.file || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(c.n.label)) continue;
      for (const r of senders.all(project, c.n.file, c.n.id, c.n.label + '.%')) {
        const label = txt(r, 'label').replace(/^\./, '').split('.')[0] ?? '';
        if (!/Controller$/.test(label) || have.has(label)) continue;
        const row = inFile.get(project, label, txt(r, 'file')) ?? byLabel.get(label, project), n = row && info.get(num(row, 'id'));
        if (!n || !n.file || n.deg > SEED_HUB) continue;
        code.splice(code.indexOf(c) + 1, 0, { a: c.a, n, chain: true });
        have.add(label); placed++;
        break;   // one controller per hit
      }
    }
  } catch { /* an old map has no handler table: the list stays */ }
}

// search() step 9c: the question asks one class type, and a shown doc section names classes of that type, but no code line is one of them.
// A shown class of the asked type that no shown doc names does not block the step: before the rerank it is often a wrong one (2026-12-23: 3 held-out rows).
// The build links each doc chunk to the code it names (edges a = doc chunk, b = code). A section with more links than DOC_NAMED_LINKS is a catalog: skipped.
// Chain lines, not pool items: a new pool source took slots from ranked items (2026-12-13 Task 3).
// A file with more links than DOC_NAMED_FILE_LINKS is a catalog too: its per-service sections are each small (2026-12-23: 11 of 17 under 300).
const DOC_NAMED_LINKS = 300, DOC_NAMED_FILE_LINKS = 2000, DOC_NAMED_MAX = 2;   // 2026-12-23 map: the code catalog file links 5415 code nodes, the next file 1383
function addDocNamed(S: SearchState): void {
  const { db, project, info, code, text, docs, opts } = S;
  const asked = [...askedKinds(text)], kind = asked[0];
  const keys = [...new Set(docs.map((d) => `${d.n.file}\u0000${d.n.section ?? ''}`))];   // shown sections, in doc rank order
  if (asked.length !== 1 || !kind || !keys.length) return;
  try {
    const pairs = keys.map((k) => k.split('\u0000'));   // one query for all shown sections
    const rows = db.prepare(`SELECT DISTINCT d.file AS file, d.section AS section, c.id AS id, c.label AS label FROM nodes d JOIN edges e ON e.a = d.id JOIN nodes c ON c.id = e.b WHERE d.project = ? AND d.kind = 'doc' AND c.kind = 'code' AND (d.file, d.section) IN (VALUES ${pairs.map(() => '(?, ?)').join(', ')})`).all(project, ...pairs.flat());
    const files = [...new Set(pairs.map(([f]) => f ?? ''))];
    const big = new Set(db.prepare(`SELECT d.file AS file FROM nodes d JOIN edges e ON e.a = d.id JOIN nodes c ON c.id = e.b WHERE d.project = ? AND d.kind = 'doc' AND c.kind = 'code' AND d.file IN (${files.map(() => '?').join(', ')}) GROUP BY d.file HAVING COUNT(DISTINCT e.b) > ?`).all(project, ...files, DOC_NAMED_FILE_LINKS).map((r) => txt(r, 'file')));
    const bySection = new Map<string, { id: number; label: string }[]>();
    for (const r of rows) { const k = `${txt(r, 'file')}\u0000${txt(r, 'section')}`, list = bySection.get(k) ?? []; list.push({ id: num(r, 'id'), label: txt(r, 'label') }); bySection.set(k, list); }
    const found = new Map<string, number>();   // label -> node id, in doc rank order
    for (const k of keys) {
      const list = bySection.get(k) ?? [];
      if (list.length > DOC_NAMED_LINKS || big.has(k.split('\u0000')[0] ?? '')) continue;
      for (const { id, label } of list) if (!found.has(label) && kindOf(label) === kind && CLASS_NAME.test(label)) found.set(label, id);
    }
    if (code.some((c) => found.has(c.n.label))) return;   // the map already shows a class of the asked type that a shown doc names
    const sims = new Map(opts.pv ? vecSims(S) : []);
    const order = [...found].sort((a, b) => (sims.get(b[0]) ?? -1) - (sims.get(a[0]) ?? -1));   // stable sort: no meaning keeps doc order
    let added = 0;
    for (const [, id] of order) {
      if (added >= DOC_NAMED_MAX) break;
      const n = info.get(id);
      if (!n || !n.file || n.deg > SEED_HUB) continue;
      code.push({ a: 0, n, chain: true }); added++;
    }
  } catch { /* a map without doc links: the list stays */ }
}

// search() step 10: exact lines from the repo folder.
function addExactLines(S: SearchState): void {
  const { project, opts, code } = S;
  // Exact lines: with the set's repo folder, each code name and its neighbours get the line on disk now (src/map/repo.ts). Fails open: the graph's lines stay.
  try {
    const P = getProject(project);
    if (P?.repo && fs.existsSync(P.repo) && !opts.noRepo) exactLines(P.repo, [...code, ...code.flatMap((c) => c.nb || [])], P.repoBase || '');
  } catch { /* the graph's lines stay */ }
}

// Candidate pool for the reranker: shown code first, then close class names by meaning (opts.pv, no score cut, up to POOL_NEAR), then ranked code names fill the rest. Unique labels, max POOL.
function codePool(S: SearchState): void {
  const { db, project, opts, info } = S;
  const pool: PoolItem[] = [], seen = new Set<string>();
  const push = (label: string, file: string, a: number, source: string, id: number) => { if (pool.length < POOL && !seen.has(label)) { seen.add(label); pool.push({ label, file, a, source, id }); } };
  for (const c of S.code) push(c.n.label, c.n.file, c.a, 'shown', c.n.id);
  const meanings = new Map<string, number>();
  if (opts.pv) {
    try {
      const near = vecSims(S).slice();   // a copy: the sort below must not reorder the shared list
      for (const [label, sim] of near) meanings.set(label, sim);
      near.sort((a, b) => b[1] - a[1]);
      const byLabel = codeByLabel(db);
      let added = 0;
      for (const [label, s] of near) {
        if (added >= POOL_NEAR || pool.length >= POOL) break;
        if (seen.has(label)) continue;
        const row = byLabel.get(label, project), n = row && info.get(num(row, 'id'));
        if (row && n && n.deg <= SEED_HUB) { push(label, n.file, s, 'meaning', num(row, 'id')); added++; }
      }
    } catch { /* a map without class-name numbers */ }
  }
  for (const [id, a] of S.ranked) {
    if (pool.length >= POOL) break;
    const n = info.get(id);
    if (!n || n.kind === 'doc' || n.deg > HUB || !n.file || n.label.length < 4 || GENERIC.has(n.label) || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(n.label)) continue;
    push(n.label, n.file, a, 'ranked', id);
  }
  const ranked = new Map(S.ranked), acts = S.act, qwords = new Set(S.qw.keys());
  const learnedPush = new Map<number, number>();
  for (const [id, edges] of S.learned) if (acts.has(id)) for (const [other, w] of edges) learnedPush.set(other, (learnedPush.get(other) || 0) + w);
  const splitWords = (value: string) => value.replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[^A-Za-z0-9]+/).filter(Boolean).map((word) => word.toLowerCase());
  const overlap = (parts: string[]) => parts.length ? parts.filter((word) => qwords.has(word)).length / parts.length : 0;
  let questions: Map<string, number> | null = null;
  if (opts.pv) try {
    const pv = opts.pv, index = load(S.home, project, 'code');
    if (index && index.dim === pv.length) {
      questions = new Map();
      for (let i = 0; i < index.keys.length; i++) {
        const key = index.keys[i] as string, sim = dot(index.vecs, pv, i * index.dim, index.dim);
        questions.set(key, Math.max(questions.get(key) || 0, sim));
      }
    }
  } catch { /* no code question index */ }
  const docText = S.docs.map((d) => d.n.text || d.n.chunk || '');
  for (const item of pool) {
    const node = info.get(item.id);
    const docMatch = docText.some((text) => text.toLowerCase().includes(item.label.toLowerCase())) ? 1 : 0;
    item.g = [ranked.get(item.id) || 0, item.source === 'shown' ? 1 : 0, item.source === 'meaning' ? 1 : 0,
      meanings.get(item.label) || 0, overlap(splitWords(item.label)), overlap(splitWords(item.file.replace(/[\\/]/g, '/'))),
      Math.log(1 + (node?.deg || 0)), docMatch, questions ? (questions.get(item.label) || 0) : 0,
      learnedPush.get(item.id) || 0, 0, 0, typeMatch(S.text, item.label)];
  }
  S.pool = pool;
}

export type { NbRow, Hit, PoolItem, Seed, Trace, SearchOpts, SearchState };
export { toNode, txt, n0, seedCodeByMeaning, addNamedCode, pairHandlers, addNeighbours, addSenders, addDocNamed, addExactLines, codePool };
