// The code side of a project map search: code seeds, named code, handlers, neighbours and the reranker pool.
const fs = require('fs');
const path = require('path');
const { getProject } = require('../core/projects');
const { HUB, SEED_HUB, CODE_VEC_FLOOR, CODE_VEC_SPAN, CODE_VEC_MAX, CODE_Q_WEIGHT, CODE_SIM, CODE_K, MAX_CODE, POOL, POOL_NEAR, GENERIC, CLASS_NAME, NB_CODE, NB_PER, CHAIN_VERBS, CHAIN_ROLES, CHAIN_DEFAULT, chainNum, f32, CODE_FILLER, families } = require('./shared.js');

// Meaning of every class-name row vs the question, computed once per search (addNamedCode and codePool both read it). Row order kept; a vector of another size stops the scan, as before.
function vecSims(S) {
  if (S.vecSims) return S.vecSims;
  const out = [];
  for (const r of S.db.prepare('SELECT label, v FROM vecc WHERE project = ?').all(S.project)) {
    const v = f32(r.v); if (v.length !== S.opts.pv.length) break;
    let s = 0; for (let i = 0; i < v.length; i++) s += v[i] * S.opts.pv[i];
    out.push([r.label, s]);
  }
  return (S.vecSims = out);
}

// The code node of a class label: the lowest-deg one with a file (seedCodeByMeaning and addNamedCode).
const codeByLabel = (db) => db.prepare("SELECT id FROM nodes WHERE kind = 'code' AND label = ? AND file != '' AND project = ? ORDER BY deg ASC LIMIT 1");
// Opt-in (projects.json "codeVec": true): class-name meaning seeds the spread, after the gate. Not on by default: 2026-11-28 check half gained scenario cases but no exact cases (plan 2026-11-28 T2).
function seedCodeByMeaning(S) {
  const { db, project, opts, act } = S;
  const on = opts.codeVec ?? (getProject(project) || {}).codeVec;
  if (!on || !opts.pv) return;
  const floor = opts.codeVecFloor ?? CODE_VEC_FLOOR, span = opts.codeVecSpan ?? CODE_VEC_SPAN, max = opts.codeVecMax ?? CODE_VEC_MAX;
  const qw = opts.codeQWeight ?? CODE_Q_WEIGHT;
  // best meaning per label: the class-name row (vecc), and each code question (dqc index) times qw; the higher one wins
  const sim = new Map();
  try {
    for (const [label, s] of vecSims(S)) if (CLASS_NAME.test(label)) sim.set(label, s);
  } catch { /* a map without class-name numbers */ }
  let Q = null;
  try { Q = require('./dq.js').load(S.home, project, 'code'); } catch { Q = null; }   // no code question index: class-name rows only
  if (Q && Q.dim === opts.pv.length) {
    for (let i = 0; i < Q.keys.length; i++) {
      let s = 0; const o = i * Q.dim; for (let j = 0; j < Q.dim; j++) s += Q.vecs[o + j] * opts.pv[j];
      s *= qw;
      if (s > (sim.get(Q.keys[i]) ?? -Infinity)) sim.set(Q.keys[i], s);
    }
  }
  const byLabel = codeByLabel(db);
  const near = [];
  for (const [label, s] of sim) if (s >= floor && byLabel.get(label, project)) near.push([label, Math.min(1, (s - floor) / span)]);   // labels with no code node cannot take a slot
  near.sort((a, b) => b[1] - a[1]);
  const degree = db.prepare('SELECT deg FROM nodes WHERE id = ?');
  for (const [label, a] of near.slice(0, max)) {
    const row = byLabel.get(label, project), n = row && degree.get(row.id);
    if (n && n.deg <= SEED_HUB) act.set(row.id, Math.max(act.get(row.id) || 0, a));
  }
}

// search() step 7: code-name pass and class-name meaning.
function addNamedCode(S) {
  const { db, project, text, opts, N, info } = S;
  let code = S.code;
  // code-name pass: a type whose name families cover (nearly) every known word of the question. It only adds to the code list; it never starts or feeds the spreading above.
  {
    const fam = [...families(text, CODE_FILLER)], idf2 = new Map(), nCode = N.code;
    const d2 = db.prepare('SELECT n FROM df2 WHERE word = ? AND project = ?');
    for (const f of fam) { const r = d2.get(f, project); if (r) idf2.set(f, Math.log(1 + nCode / r.n)); }
    const total = [...idf2.values()].reduce((s, v) => s + v, 0);
    if (idf2.size >= 2 && total > 0) {
      const per = new Map(), post2 = db.prepare('SELECT k.node AS node, n.label AS label, n.file AS file, n.deg AS deg, n.nkw AS nkw FROM kw2 k JOIN nodes n ON n.id = k.node WHERE k.word = ? AND k.project = ?');
      for (const [f, idf] of idf2) for (const r of post2.all(f, project)) { const o = per.get(r.node) || per.set(r.node, { r, n: 0, s: 0 }).get(r.node); o.n++; o.s += idf; }
      const pickF = new Set(), extraCode = [];
      const named = [...per.values()].filter((o) => o.n >= 2 && o.s / total >= 0.6 && o.r.file && o.r.deg <= SEED_HUB && o.r.label.length >= 4 && !GENERIC.has(o.r.label) && /^[A-Za-z_][A-Za-z0-9_]*$/.test(o.r.label) && o.r.label.toLowerCase() !== path.basename(o.r.file).toLowerCase())
        .sort((a, b) => (b.s / total) - (a.s / total) || b.s / Math.sqrt(b.r.nkw) - a.s / Math.sqrt(a.r.nkw));
      for (const o of named) {
        if (pickF.has(o.r.file) || extraCode.some((e) => e.n.label === o.r.label)) continue;
        if (extraCode.length >= 3) break;
        pickF.add(o.r.file);
        const old = code.find((c) => c.n.id === o.r.node || (c.n.label === o.r.label && c.n.file === o.r.file));
        const n = old ? old.n : info.get(Number(o.r.node));
        if (n) extraCode.push({ a: old ? old.a : 0, n });   // a result the search already had keeps its place at the front; it is moved up, not dropped
      }
      const front = new Set(extraCode.map((e) => e.n.id));
      code = [...extraCode, ...code.filter((c) => !front.has(c.n.id))].slice(0, MAX_CODE);
    }
    // meaning of class names: names read as words that are close to the question (only the one or two clearly closest)
    if (opts.pv) {
      const T = opts.codeSim ?? CODE_SIM, near = [];
      try {
        for (const [label, s] of vecSims(S)) if (CLASS_NAME.test(label) && s >= T) near.push([label, s]);
      } catch { /* a map without class-name numbers */ }
      near.sort((a, b) => b[1] - a[1]);
      const byLabel = codeByLabel(db);
      const add = [], K = opts.codeK ?? CODE_K, gap = opts.codeGap ?? 0.05;
      for (const [label, s] of near) {
        if (add.length >= K) break;
        if (s < near[0][1] - gap) continue;
        if (code.some((c) => c.n.label === label) || add.some((e) => e.n.label === label)) continue;
        const row = byLabel.get(label, project), n = row && info.get(row.id);
        if (n && n.deg <= SEED_HUB) add.push({ a: s, n });
      }
      if (add.length) { const front2 = new Set(add.map((e) => e.n.id)); const keep = code.filter((c) => !front2.has(c.n.id)); code = [...keep.slice(0, 1), ...add, ...keep.slice(1)].slice(0, MAX_CODE); }
    }
  }
  S.code = code;
}

// search() step: a shown XCommand/XQuery/XRequest is swapped for its XCommandHandler... from the same folder (the class that does the work)
function pairHandlers(S) {
  const { db, project, code } = S;
  try {
    const dirOf = (f) => String(f || '').replace(/\\/g, '/').split('/').slice(0, -1).join('/');
    const byHandler = db.prepare("SELECT * FROM nodes WHERE kind = 'code' AND label = ? AND file != '' AND project = ? ORDER BY deg DESC");
    const have = new Set(code.map((c) => c.n.label));
    for (let i = 0; i < code.length; i++) {
      const c = code[i];
      if (!/(Command|Query|Request)$/.test(c.n.label)) continue;
      const label = c.n.label + 'Handler';
      if (have.has(label)) continue;
      const row = byHandler.all(label, project).find((r) => dirOf(r.file) === dirOf(c.n.file));
      if (!row) continue;   // no pairing across folders
      code[i] = { a: c.a, n: row }; have.add(label);
    }
  } catch { /* fails open: the list stays */ }
}

// search() step 9: one-hop and two-hop code neighbours.
function addNeighbours(S) {
  const { db, info, code, project, opts } = S;
  // One hop out from the top code hits: strong graph links only (calls/implements/inherits = 1, method = 0.7, defines = 0.6; see REL).
  try {
    const nb = db.prepare("SELECT n.label, n.file, n.loc, e.w FROM edges e JOIN nodes n ON n.id = e.b WHERE e.a = ? AND e.w >= 0.6 AND n.kind = 'code' ORDER BY e.w DESC, n.deg DESC LIMIT ?");
    for (const c of code.slice(0, NB_CODE)) c.nb = nb.all(c.n.id, NB_PER);
  } catch { /* neighbors are optional */ }
  // Two hops out: code types that share the name stem of the top code hits, reached by two strong links (seeds, max and stem: see CHAIN_DEFAULT).
  try {
    const pc = (getProject(project) || {}).chain || {}, oc = opts.chain || {};   // a bad value falls back one level: opts -> the project's setting -> CHAIN_DEFAULT
    const pick = (k, lo, hi) => chainNum(oc[k], chainNum(pc[k], CHAIN_DEFAULT[k], lo, hi), lo, hi);
    const seeds = pick('seeds', 0, 10), max = pick('max', 0, 10), stemN = pick('stem', 1, 6);
    const stemOf = (label) => { let p = label.match(/[A-Z][a-z0-9]*/g) || []; if (CHAIN_VERBS.has(p[0])) p = p.slice(1); const full = p.length; while (p.length && CHAIN_ROLES.has(p[p.length - 1])) p.pop(); if (full >= stemN && p.length >= 2) return p.slice(0, stemN).join('%'); return null; };   // a leading verb is not the stem (SetIhmEventTask... -> IhmEventTask); fewer name parts = too generic, no chain
    const twoHop = db.prepare("SELECT n.id AS id FROM edges e1 JOIN edges e2 ON e2.a = e1.b JOIN nodes n ON n.id = e2.b WHERE e1.a = ? AND e1.w >= 0.6 AND e2.w >= 0.6 AND n.kind = 'code' AND n.file != '' AND n.deg <= ? AND n.id != ? AND n.label LIKE ? GROUP BY n.id ORDER BY MAX(e1.w + e2.w) DESC, n.deg DESC LIMIT 10");
    // an event handler (On<stem>...) is found by name: it hangs off a different framework hub than the command, so no two-link path joins them
    const onByName = db.prepare("SELECT id FROM nodes WHERE project = ? AND kind = 'code' AND file != '' AND deg <= ? AND label LIKE ? ORDER BY deg DESC LIMIT 3");
    const have = new Set(code.map((c) => c.n.id)), labels = new Set(code.map((c) => c.n.label)), listed = new Set(code.flatMap((c) => (c.nb || []).map((x) => x.label + '|' + x.file)));
    let added = 0;
    const add = (id) => {
      const n = info.get(id);
      if (added >= max || !n || have.has(n.id) || labels.has(n.label) || listed.has(n.label + '|' + n.file) || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(n.label)) return;
      have.add(n.id); labels.add(n.label); code.push({ a: 0, n, chain: true }); added++;
    };
    for (const c of code.slice(0, seeds)) {
      const stem = stemOf(c.n.label);
      if (!stem) continue;
      for (const r of onByName.all(project, SEED_HUB, 'On' + stem + '%')) add(r.id);
      for (const r of twoHop.all(c.n.id, SEED_HUB, c.n.id, '%' + stem + '%')) add(r.id);
    }
  } catch { /* chain is optional */ }
  // Handler table: the handlers that a top hit links to by a handler relation (table 'handler'), placed right after it. At most 2 per hit, 3 per search.
  const top = code.slice(0, 6), topIds = new Set(top.map((c) => c.n.id)), gotTable = new Set();   // snapshot: the list grows below
  try {
    const hq = db.prepare('SELECT b FROM handler WHERE a = ? AND project = ?');
    const placed = new Set();   // handlers this step placed: a handler linked from two hits is placed once
    let tabled = 0;
    for (const c of top) {
      if (tabled >= 3) break;
      if (!code.includes(c)) continue;   // this hit was moved as a handler of an earlier hit
      let per = 0;
      for (const r of hq.all(c.n.id, project)) {
        if (per >= 2 || tabled >= 3) break;
        const n = info.get(r.b);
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
      const words = (s) => new Set((s.match(/[A-Z][a-z0-9]*/g) || []).filter((w) => !CHAIN_ROLES.has(w) && w !== 'On'));
      const hitWords = words(c.n.label.split('.')[0]);
      // linked handlers must share 2+ name words with the hit (a hub link alone brings unrelated handlers)
      const ok = (id, linked) => { const n = info.get(id); if (!n || topIds.has(id) || !/^On[A-Z][A-Za-z0-9_]*$/.test(n.label) || !n.file || n.deg > SEED_HUB) return null; if (linked && [...words(n.label)].filter((w) => hitWords.has(w)).length < 2) return null; return n; };
      const base = c.n.label, names = [];
      if (/^[A-Za-z_][A-Za-z0-9_]*$/.test(base)) names.push('On' + base, 'On' + base.replace(/(DomainEvent|Event|Command)$/, ''));   // OrderPlacedEvent -> OnOrderPlaced
      let h = null;
      for (const name of names) { const r = exactOn.get(project, SEED_HUB, name); h = r && ok(r.id); if (h) break; }   // (c) exact name first
      if (!h) for (const r of linkedOn.all(c.n.id, project, SEED_HUB)) { if ((h = ok(r.id, true))) break; }   // (a) one link away
      if (!h) for (const r of twoOn.all(c.n.id, project, SEED_HUB)) { if ((h = ok(r.id, true))) break; }   // (b) two links away
      if (!h) continue;
      const at = code.findIndex((x) => x.n.id === h.id);
      if (at >= 0) code.splice(at, 1);   // it is further down: move it up
      code.splice(code.indexOf(c) + 1, 0, { a: c.a, n: h, chain: true });
      topIds.add(h.id); placed++;
    }
  } catch { /* handler step is optional */ }
}

// search() step 10: exact lines from the repo folder.
function addExactLines(S) {
  const { project, opts, code } = S;
  // Exact lines: with the set's repo folder, each code name and its neighbours get the line on disk now (src/map/repo.js). Fails open: the graph's lines stay.
  try {
    const P = getProject(project) || {};
    if (P.repo && fs.existsSync(P.repo) && !opts.noRepo) require('./repo.js').exactLines(P.repo, [...code, ...code.flatMap((c) => c.nb || [])], P.repoBase || '');
  } catch { /* the graph's lines stay */ }
}

// Candidate pool for the reranker: shown code first, then close class names by meaning (opts.pv, no score cut, up to POOL_NEAR), then ranked code names fill the rest. Unique labels, max POOL.
function codePool(S) {
  const { db, project, opts, info } = S;
  const pool = [], seen = new Set();
  const push = (label, file, a, source, id) => { if (pool.length < POOL && !seen.has(label)) { seen.add(label); pool.push({ label, file, a, source, id }); } };
  for (const c of S.code) push(c.n.label, c.n.file, c.a, 'shown', c.n.id);
  const meanings = new Map();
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
        const row = byLabel.get(label, project), n = row && info.get(row.id);
        if (n && n.deg <= SEED_HUB) { push(label, n.file, s, 'meaning', row.id); added++; }
      }
    } catch { /* a map without class-name numbers */ }
  }
  for (const [id, a] of S.ranked) {
    if (pool.length >= POOL) break;
    const n = info.get(id);
    if (!n || n.kind === 'doc' || n.deg > HUB || !n.file || n.label.length < 4 || GENERIC.has(n.label) || !/^[A-Za-z_][A-Za-z0-9_]*$/.test(n.label)) continue;
    push(n.label, n.file, a, 'ranked', id);
  }
  const ranked = new Map(S.ranked), acts = S.act || new Map(), qwords = new Set(S.qw.keys());
  const learnedPush = new Map();
  for (const [id, edges] of (S.learned || new Map())) if (acts.has(id)) for (const [other, w] of edges) learnedPush.set(other, (learnedPush.get(other) || 0) + w);
  const splitWords = (value) => String(value || '').replace(/([a-z0-9])([A-Z])/g, '$1 $2').split(/[^A-Za-z0-9]+/).filter(Boolean).map((word) => word.toLowerCase());
  const overlap = (parts) => parts.length ? parts.filter((word) => qwords.has(word)).length / parts.length : 0;
  let questions = null;
  if (opts.pv) try {
    const index = require('./dq.js').load(S.home, project, 'code');
    if (index && index.dim === opts.pv.length) {
      questions = new Map();
      for (let i = 0; i < index.keys.length; i++) {
        let sim = 0, offset = i * index.dim;
        for (let j = 0; j < index.dim; j++) sim += index.vecs[offset + j] * opts.pv[j];
        questions.set(index.keys[i], Math.max(questions.get(index.keys[i]) || 0, sim));
      }
    }
  } catch { /* no code question index */ }
  const docText = S.docs.map((d) => d.n.text || d.n.chunk || '');
  for (const item of pool) {
    const node = info.get(item.id) || {};
    const docMatch = docText.some((text) => text.toLowerCase().includes(item.label.toLowerCase())) ? 1 : 0;
    item.g = [ranked.get(item.id) || 0, item.source === 'shown' ? 1 : 0, item.source === 'meaning' ? 1 : 0,
      meanings.get(item.label) || 0, overlap(splitWords(item.label)), overlap(splitWords(item.file.replace(/[\\/]/g, '/'))),
      Math.log(1 + (node.deg || 0)), docMatch, questions ? (questions.get(item.label) || 0) : 0,
      learnedPush.get(item.id) || 0, 0, 0];
  }
  S.pool = pool;
}

module.exports = { seedCodeByMeaning, addNamedCode, pairHandlers, addNeighbours, addExactLines, codePool };
