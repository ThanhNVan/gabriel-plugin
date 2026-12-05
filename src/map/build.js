// Builds the project map (mk.db) from the docs and the code graph, and reports its state.
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { homeDir } = require('../core/rules.js');
const { extSet, isDocName, extractText } = require('./extract.js');
const { getProject, embedModel, DEFAULT_EMBED_MODEL } = require('../core/projects');
const { DB_VERSION, openRead, LEARN_PRUNE, HALF_LIFE_DAYS, HANDLER_REL, REL, defaultProject, docsRoot, legacyProject, dbFile, sqlite, words, families } = require('./shared.js');
const { codeLabels, richText, roleWords } = require('./code-text.js');
const { effective, MISTAKES_SQL, mapFile, fileTargets } = require('../learn/mk-learn.js');

// ---- reading the docs ----
const AUTO_SKIP = new Set(['graphify-out', 'node_modules', '.git', 'atlas', '_tools']);
// layout: 'auto' = technical-docs/ when there is one, else every doc file; 'technical-docs' = only that folder; 'all-md' = every doc file, except skipDirs
// exts: a Set of lowercase extensions with the dot (extSet): the project's "extensions", default every default type
function listDocs(root, layout = 'auto', skipDirs = [...AUTO_SKIP], exts = extSet(null)) {
  const out = [], base = path.join(root, 'technical-docs');
  const walk = (d) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (e.name !== 'atlas' && e.name !== '_tools') walk(p); } else if (isDocName(e.name, exts)) out.push(p); } };
  const walkAll = (d, skip) => { for (const e of fs.readdirSync(d, { withFileTypes: true })) { const p = path.join(d, e.name); if (e.isDirectory()) { if (!skip.has(e.name)) walkAll(p, skip); } else if (isDocName(e.name, exts)) out.push(p); } };
  if (layout === 'all-md') walkAll(root, new Set(skipDirs));
  else if (fs.existsSync(base)) walk(base);
  else if (layout === 'auto') walkAll(root, AUTO_SKIP);   // a project without technical-docs/: every .md under the root, except tool folders
  return out.sort();
}

const clean = (s) => s.replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/\*{1,3}/g, '').replace(/(^|\s)_+|_+(?=\s|$)/g, '$1').replace(/\s+/g, ' ').trim(); // keeps underscores inside names like DEFINITION_OF_DONE
const slug = (h) => h.toLowerCase().replace(/[^a-z0-9 -]/g, '').trim().replace(/ /g, '-');

// Split one markdown file into chunks of about 450 characters. A chunk keeps its heading path.
function chunkDoc(rel, raw) {
  const out = [], stack = [];
  // line: the 1-based line of the section's heading in the file. Only formats whose text keeps the file's own lines get one (extract.js rewrites the rest, so 0 there).
  const numbered = /\.(md|markdown|mdx|txt|text)$/i.test(rel), topLines = /\.(txt|text)$/i.test(rel) ? 1 : 0;   // extract.js puts a "# name" line on top of a .txt file
  let fence = false, buf = '', sec = '', secLine = 1, lineNo = 0;
  const lineOf = () => numbered ? Math.max(1, secLine - topLines) : 0;
  const flush = () => {
    let t = buf.trim(); buf = '';
    if (!t || /^[-=]+$/.test(t)) return;
    while (t.length > 450) {
      const space = t.lastIndexOf(' ', 450);
      let end = space > 0 ? space : 450;
      if (/[\uD800-\uDBFF]/.test(t[end - 1])) end--;
      out.push({ section: sec, text: t.slice(0, end), line: lineOf() }); t = t.slice(end).trimStart();
    }
    if (t) out.push({ section: sec, text: t, line: lineOf() });
  };
  for (const line of raw.split(/\r?\n/)) {
    lineNo++;
    if (/^\s*```/.test(line)) { flush(); fence = !fence; continue; }
    const h = !fence && line.match(/^(#{1,4})\s+(.*)$/);
    if (h) { flush(); stack.length = h[1].length - 1; stack[h[1].length - 1] = clean(h[2]); sec = stack.filter(Boolean).join(' > '); secLine = lineNo; continue; }
    if (!line.trim()) { flush(); continue; }
    if (/^\s*\|?[\s:|-]+\|?\s*$/.test(line)) continue;             // table separator row
    const text = clean(line.replace(/^\s*[-*]\s+|^\s*\d+\.\s+|^\s*>\s?/, '').replace(/^\||\|$/g, '').replace(/\|/g, ' · '));
    if (!text) continue;
    if (buf && buf.length + text.length > 450) flush();
    buf += (buf ? ' ' : '') + text;
  }
  flush();
  const links = [...raw.matchAll(/\]\(([^)#\s]+\.md)(?:#([^)]*))?\)/g)].map((m) => ({ file: path.basename(m[1]), anchor: m[2] || '' }));
  return { rel, no: (path.basename(rel).match(/^(\d+)/) || [])[1] || path.parse(rel).name, chunks: out, links };
}

const PATH_RE = /[\w./-]+\.(?:cs|ts|html|scss|py|yml|json|ps1)\b/g;
const spansOf = (t) => [...t.matchAll(/`([^`]{2,80})`/g)].map((m) => m[1].trim());

// ---- build ----
async function build(home = homeDir(), opts = {}) {
  const project = opts.project || defaultProject(), P = getProject(project) || {}, root = opts.root || docsRoot(project), t0 = Date.now(), log = opts.log || (() => {});
  const gp = P.graph || null, graphPath = gp ? path.resolve(root, gp) : null;   // a project without a code graph (the general docs) has none
  if (graphPath && !fs.existsSync(graphPath)) throw new Error(`graph not found: ${graphPath}; run /graphify on the code repo, or fix "graph" for ${project} in projects.json`);   // before any write: the old map stays
  const g = graphPath && fs.existsSync(graphPath) ? JSON.parse(fs.readFileSync(graphPath, 'utf8')) : { nodes: [], links: [], built_at_commit: '' };
  const files = listDocs(root, P.layout, P.skipDirs, extSet(P.extensions));
  const tmp = dbFile(home) + '.' + process.pid + '.tmp';
  fs.mkdirSync(path.dirname(tmp), { recursive: true });
  for (const f of fs.readdirSync(path.dirname(tmp))) if (f.startsWith(path.basename(dbFile(home)) + '.') && f.endsWith('.tmp')) { try { fs.rmSync(path.join(path.dirname(tmp), f), { force: true }); } catch { /* still in use by a build that is running */ } }
  const db = new (sqlite())(tmp);
  db.exec(`CREATE TABLE nodes(id INTEGER PRIMARY KEY, kind TEXT, label TEXT, file TEXT, loc TEXT, section TEXT, text TEXT, comm INTEGER, deg INTEGER, nkw INTEGER, key TEXT);
    CREATE TABLE learn(ka TEXT, kb TEXT, w REAL, n INTEGER, t INTEGER, PRIMARY KEY(ka, kb));
    CREATE TABLE last(session TEXT PRIMARY KEY, t INTEGER, seeds TEXT, done TEXT);
    CREATE TABLE kw(word TEXT, node INTEGER);
    CREATE TABLE kw2(word TEXT, node INTEGER);
    CREATE TABLE df(word TEXT, kind TEXT, n INTEGER, PRIMARY KEY(word, kind));
    CREATE TABLE edges(a INTEGER, b INTEGER, w REAL);
    CREATE TABLE handler(a INTEGER, b INTEGER);
    CREATE TABLE comm(id INTEGER PRIMARY KEY, name TEXT, size INTEGER);
    CREATE TABLE vec(node INTEGER PRIMARY KEY, v BLOB);
    CREATE TABLE vech(node INTEGER PRIMARY KEY, v BLOB);
    CREATE TABLE vecc(label TEXT PRIMARY KEY, v BLOB);
    CREATE TABLE meta(k TEXT PRIMARY KEY, v TEXT);`);
  const addNode = db.prepare('INSERT INTO nodes VALUES(?,?,?,?,?,?,?,?,?,?,?)'), addKw = db.prepare('INSERT INTO kw VALUES(?,?)'), addKw2 = db.prepare('INSERT INTO kw2 VALUES(?,?)'), addEdge = db.prepare('INSERT INTO edges VALUES(?,?,?)');
  db.exec('BEGIN');
  let nid = 0;
  // 1. code neurons
  const codeId = new Map(), labelOf = new Map(), byFile = new Map(), byLabel = new Map(), comms = new Map(), migr = new Set();   // migr: ids of EF migration nodes (noise)
  for (const n of g.nodes) {
    const id = ++nid; codeId.set(n.id, id); labelOf.set(id, n.label || ''); if (n.migration) migr.add(id);
    const kws = words(n.label || '');
    addNode.run(id, 'code', n.label || '', n.source_file || '', n.source_location || '', '', '', n.community ?? -1, 0, kws.size, 'c|' + n.id);   // the graph's own id: stable across rebuilds
    if (!n.migration) for (const w of kws) addKw.run(w, id);   // no keyword rows for migration nodes
    for (const f of families((n.label || '') + ' ' + roleWords(n.source_file))) addKw2.run(f, id);   // the code-name pass: word families, never used to start a doc search or to spread
    if (n.source_file) (byFile.get(n.source_file) || byFile.set(n.source_file, []).get(n.source_file)).push(id);
    if (n.label) (byLabel.get(n.label) || byLabel.set(n.label, []).get(n.label)).push(id);
    if (n.community !== undefined) { const c = comms.get(n.community) || { name: n.community_name || '', size: 0 }; c.size++; comms.set(n.community, c); }
  }
  const addComm = db.prepare('INSERT INTO comm VALUES(?,?,?)');
  for (const [id, c] of comms) addComm.run(id, c.name, c.size);
  log(`code neurons ${g.nodes.length}, communities ${comms.size}`);
  // 2. code synapses (one row per direction; the strongest relation of a pair wins)
  const M = g.nodes.length + 1;   // code ids are 1..nodes, so M is above every id; the pair key is a * M + b (safe while M * M < 2^53)
  const pair = new Map();
  for (const e of g.links) {
    const a = codeId.get(e.source), b = codeId.get(e.target);
    if (!a || !b || a === b) continue;
    const w = (REL[e.relation] ?? 0.3) * (e.confidence_score ?? 1);
    const w2 = migr.has(a) || migr.has(b) ? w * 0.2 : w;   // migration end: weak synapse
    const k = a < b ? a * M + b : b * M + a;
    if ((pair.get(k) || 0) < w2) pair.set(k, w2);
  }
  const deg = new Map();
  for (const [k, w] of pair) {
    const a = Math.floor(k / M), b = k % M;
    addEdge.run(a, b, w); addEdge.run(b, a, w);
    deg.set(a, (deg.get(a) || 0) + 1); deg.set(b, (deg.get(b) || 0) + 1);
  }
  log(`code synapses ${pair.size}`);
  // 2b. handler links: the sender and the event (by name) each point to the handler. Skips duplicates.
  const addHandler = db.prepare('INSERT INTO handler VALUES(?,?)'), hseen = new Set();
  const putHandler = (a, b) => { if (hseen.has(a * M + b)) return; hseen.add(a * M + b); addHandler.run(a, b); };
  for (const e of g.links) {
    const b = codeId.get(e.target);
    if (!b || !HANDLER_REL.has(e.relation)) continue;
    const a = codeId.get(e.source);
    if (a) putHandler(a, b);
    for (const ev of byLabel.get(e.event) || []) putHandler(ev, b);
  }
  // 3. doc neurons and their synapses
  const docs = [];
  let skipped = 0;   // files with no readable text (unreadable, empty, scanned PDF, opt-in file too big or skipped)
  for (const f of files) {
    const text = await extractText(f);
    if (!text.trim()) { skipped++; continue; }
    docs.push(chunkDoc(path.relative(root, f).replace(/\\/g, '/'), text));
  }
  const docIds = [], byDocName = new Map(), spanChunks = new Map();
  let linkedChunks = 0;   // doc chunks with at least one link to a code neuron
  const link = (a, b, w) => { addEdge.run(a, b, w); addEdge.run(b, a, w); deg.set(a, (deg.get(a) || 0) + 1); deg.set(b, (deg.get(b) || 0) + 1); };
  for (const d of docs) {
    d.ids = [];
    let prev = 0;
    for (const c of d.chunks) {
      const id = ++nid; c.id = id; d.ids.push(id);
      const sp = spansOf(c.text);
      const heading = (c.section.split(' > ').pop() || '');
      const kws = new Set([...[...words(c.section + ' ' + c.text)].filter((w) => w[0] !== '~'), ...sp.map((s) => s.toLowerCase()), ...[...c.text.matchAll(PATH_RE)].map((m) => m[0].toLowerCase()), ...[...words(heading)].map((w) => '#' + w)]); // '#word' = a word of the chunk's own heading: a question that names a heading should find its section
      addNode.run(id, 'doc', 'doc ' + d.no, d.rel, c.line ? 'L' + c.line : '', c.section, c.text, -1, 0, kws.size, 'd|' + d.rel + '|' + crypto.createHash('sha1').update(c.section + '\n' + c.text).digest('hex').slice(0, 12));   // changes only when the chunk's text changes
      for (const w of kws) addKw.run(w, id);
      docIds.push(id);
      if (prev) link(prev, id, 0.3);                      // next chunk in the same file
      prev = id;
      for (const s of new Set(sp)) (spanChunks.get(s) || spanChunks.set(s, []).get(s)).push(id);
      // doc -> code: a cited file path, a cited symbol (toCode counts the links to code neurons from this chunk)
      let toCode = 0;
      for (const p0 of new Set([...c.text.matchAll(PATH_RE)].map((m) => m[0]))) {
        const p = p0.replace(/^src\//, '').replace(/^\.\//, '');
        const hit = byFile.get(p) || [...byFile].find(([f]) => f.endsWith('/' + p))?.[1];
        if (!hit) continue;
        const base = path.basename(p).replace(/\.[^.]+$/, '');
        const top = hit.slice().sort((x, y) => (labelOf.get(x) === base ? 0 : 1) - (labelOf.get(y) === base ? 0 : 1)).slice(0, 6);
        for (const t of top) { link(id, t, 1); toCode++; }
      }
      for (const s of new Set(sp)) {
        const sym = s.replace(/\(\)$/, '').split('.').pop(), name = s.replace(/\(\)$/, '');
        // a lowercase name links only as an exact label (graphify writes functions as name()), at 4+ characters, camelCase or a call: `addDocs`, `addDocs()`
        const lower = /^[a-z]/.test(sym) && name.length >= 4 && (/[A-Z]/.test(name.slice(1)) || /\(\)$/.test(s));
        const hit = lower ? byLabel.get(name + '()') || byLabel.get(s) : byLabel.get(sym) || byLabel.get(s);
        if (hit && hit.length <= 3 && (lower || /^[A-Z]/.test(sym))) for (const t of hit) { link(id, t, 0.9); toCode++; }
      }
      if (toCode) linkedChunks++;
    }
    byDocName.set(path.basename(d.rel), d);
  }
  // doc -> doc: markdown links (to the chunk whose heading matches the anchor, else the first chunk), shared code names, same section
  for (const d of docs) for (const l of d.links) {
    const t = byDocName.get(l.file); if (!t || !t.chunks.length || !d.ids.length) continue;
    const hit = l.anchor ? t.chunks.find((c) => slug(c.section.split(' > ').pop() || '') === l.anchor) : null;
    link(d.ids[0], (hit || t.chunks[0]).id, 0.8);
  }
  for (const [, ids] of spanChunks) if (ids.length >= 2 && ids.length <= 6) for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) link(ids[i], ids[j], 0.7);
  const bySec = new Map();
  for (const d of docs) for (const c of d.chunks) { const k = d.rel + '::' + c.section; (bySec.get(k) || bySec.set(k, []).get(k)).push(c.id); }
  for (const ids of bySec.values()) if (ids.length <= 8) for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) link(ids[i], ids[j], 0.4);
  log(`doc neurons ${docIds.length} from ${docs.length} files`);
  if (g.nodes.length && docIds.length && linkedChunks * 100 < docIds.length) log(`warning: the docs name almost none of this graph's code (${linkedChunks} of ${docIds.length} sections link to it); is the code graph the right repo?`);
  // 4. degrees, word counts per layer, meta
  const setDeg = db.prepare('UPDATE nodes SET deg = ? WHERE id = ?');
  for (const [id, d] of deg) setDeg.run(d, id);
  db.exec('CREATE INDEX kw_w ON kw(word); CREATE INDEX kw2_w ON kw2(word); CREATE INDEX edges_a ON edges(a); CREATE INDEX nodes_kind ON nodes(kind);');
  db.exec('CREATE TABLE df2(word TEXT PRIMARY KEY, n INTEGER); INSERT INTO df2 SELECT word, COUNT(*) FROM kw2 GROUP BY word;');
  db.exec('INSERT INTO df SELECT k.word, n.kind, COUNT(*) FROM kw k JOIN nodes n ON n.id = k.node GROUP BY k.word, n.kind;');
  const setMeta = db.prepare('INSERT INTO meta VALUES(?,?)');
  for (const [k, v] of Object.entries({ version: DB_VERSION, built: Date.now(), commit: g.built_at_commit || '', root, stamp: JSON.stringify(sources(root, project)), nCode: g.nodes.length, nDoc: docIds.length, embed: embedModel() })) setMeta.run(k, String(v));   // embed: the meaning model these numbers come from
  db.exec('COMMIT');
  // 5. meaning numbers for the doc chunks (skipped when the local model is not installed)
  let vecs = 0;
  if (!opts.noEmbed) {
    const embed = opts.embed || (await require('../core/embed.js').getEmbedder(false));
    if (embed) {
      const rows = db.prepare("SELECT id, section, text FROM nodes WHERE kind = 'doc'").all();
      const put = db.prepare('INSERT INTO vec VALUES(?,?)');
      db.exec('BEGIN');
      for (let i = 0; i < rows.length; i += 32) {
        const part = rows.slice(i, i + 32), got = await embed(part.map((r) => (r.section ? r.section + ': ' : '') + r.text));
        part.forEach((r, j) => { const f = Float32Array.from(got[j]); put.run(r.id, Buffer.from(f.buffer, f.byteOffset, f.byteLength)); vecs++; });
        if (opts.progress) opts.progress(Math.min(i + 32, rows.length), rows.length, 'docs');
      }
      db.exec('COMMIT');
      // the heading alone (last two levels of the path), one number set per distinct heading: a question often matches the title of the section that answers it
      const headOf = (s) => (s || '').split(' > ').slice(-2).join(': ');
      const uniq = [...new Set(rows.map((r) => headOf(r.section)).filter(Boolean))], hv = new Map();
      for (let i = 0; i < uniq.length; i += 32) { const part = uniq.slice(i, i + 32), got = await embed(part); part.forEach((h, j) => hv.set(h, Float32Array.from(got[j]))); if (opts.progress) opts.progress(Math.min(i + 32, uniq.length), uniq.length, 'headings'); }
      const puth = db.prepare('INSERT INTO vech VALUES(?,?)');
      db.exec('BEGIN');
      for (const r of rows) { const f = hv.get(headOf(r.section)); if (f) puth.run(r.id, Buffer.from(f.buffer, f.byteOffset, f.byteLength)); }
      db.exec('COMMIT');
      // the meaning of class names: each distinct type name, read as words (DomainServiceDomainEventsHolder -> "domain service domain events holder")
      // one row per label: the file of its lowest-deg node (the folders of that file are part of the text)
      const fileOf = codeLabels(db);
      const names = [...fileOf.keys()], rcache = new Map();   // one file-lines cache for this build
      const putc = db.prepare('INSERT INTO vecc VALUES(?,?)');
      db.exec('BEGIN');
      for (let i = 0; i < names.length; i += 64) {
        const part = names.slice(i, i + 64), got = await embed(part.map((l) => richText(l, fileOf.get(l), project, rcache)));
        part.forEach((l, j) => { const f = Float32Array.from(got[j]); putc.run(l, Buffer.from(f.buffer, f.byteOffset, f.byteLength)); });
        if (opts.progress) opts.progress(Math.min(i + 64, names.length), names.length, 'code names');
      }
      db.exec('COMMIT');
    }
  }
  db.close();
  const merged = integrate(home, tmp, project);         // the project's fresh rows replace its old rows in mk.db; learned links stay where they are
  return { merged, code: g.nodes.length, docs: docIds.length, files: docs.length, skipped, synapses: pair.size, vectors: vecs, commit: g.built_at_commit || '', ms: Date.now() - t0, docLinked: linkedChunks };
}

// ---- one file for all projects ----
// Every table carries a `project` tag (kw, kw2, vec, vech, df, df2, comm, meta, nodes). Edges and learned links need none: ids are unique, and keys of the other projects start with "<project>:".
// Open mk.db and make sure the tables exist. A file from before projects existed (no `project` column) is replaced; what it learned is carried over.
function openMain(home) {
  const file = dbFile(home);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  let carry = null;
  if (fs.existsSync(file)) {
    let old;
    try {
      old = new (sqlite())(file, { readOnly: true });
      const cols = old.prepare('PRAGMA table_info(nodes)').all().map((c) => c.name);
      if (cols.length && !cols.includes('project')) carry = { learn: old.prepare('SELECT * FROM learn').all(), last: old.prepare('SELECT * FROM last').all() };
    } catch { /* not a map file: start again */ } finally { try { old.close(); } catch { /* closed */ } }
    if (carry) fs.rmSync(file, { force: true });
  }
  const db = new (sqlite())(file);
  db.exec('PRAGMA busy_timeout = 8000');
  try { db.exec('PRAGMA journal_mode = WAL'); } catch { /* another connection holds the file: stays in its current mode, next build retries */ }   // WAL: readers keep the old rows while a build commits (findings #8)
  db.exec(`CREATE TABLE IF NOT EXISTS nodes(id INTEGER PRIMARY KEY, kind TEXT, label TEXT, file TEXT, loc TEXT, section TEXT, text TEXT, comm INTEGER, deg INTEGER, nkw INTEGER, key TEXT, project TEXT);
    CREATE TABLE IF NOT EXISTS learn(ka TEXT, kb TEXT, w REAL, n INTEGER, t INTEGER, PRIMARY KEY(ka, kb));
    CREATE TABLE IF NOT EXISTS last(session TEXT PRIMARY KEY, t INTEGER, seeds TEXT, done TEXT);
    CREATE TABLE IF NOT EXISTS kw(word TEXT, node INTEGER, project TEXT);
    CREATE TABLE IF NOT EXISTS kw2(word TEXT, node INTEGER, project TEXT);
    CREATE TABLE IF NOT EXISTS df(word TEXT, kind TEXT, n INTEGER, project TEXT, PRIMARY KEY(word, kind, project));
    CREATE TABLE IF NOT EXISTS df2(word TEXT, n INTEGER, project TEXT, PRIMARY KEY(word, project));
    CREATE TABLE IF NOT EXISTS edges(a INTEGER, b INTEGER, w REAL);
    CREATE TABLE IF NOT EXISTS handler(a INTEGER, b INTEGER, project TEXT);
    CREATE INDEX IF NOT EXISTS handler_a ON handler(a, project);
    CREATE TABLE IF NOT EXISTS comm(id INTEGER, name TEXT, size INTEGER, project TEXT);
    CREATE TABLE IF NOT EXISTS vec(node INTEGER PRIMARY KEY, v BLOB, project TEXT);
    CREATE TABLE IF NOT EXISTS vech(node INTEGER PRIMARY KEY, v BLOB, project TEXT);
    CREATE TABLE IF NOT EXISTS vecc(label TEXT, v BLOB, project TEXT, PRIMARY KEY(label, project));
    CREATE TABLE IF NOT EXISTS meta(k TEXT, v TEXT, project TEXT, PRIMARY KEY(k, project));
    CREATE INDEX IF NOT EXISTS kw_w ON kw(word, project); CREATE INDEX IF NOT EXISTS kw2_w ON kw2(word, project);
    CREATE INDEX IF NOT EXISTS kw_node ON kw(node); CREATE INDEX IF NOT EXISTS kw2_node ON kw2(node);
    CREATE INDEX IF NOT EXISTS edges_a ON edges(a); CREATE INDEX IF NOT EXISTS nodes_p ON nodes(project, kind); CREATE INDEX IF NOT EXISTS nodes_file ON nodes(file, project); CREATE INDEX IF NOT EXISTS nodes_label ON nodes(label, project);
    CREATE INDEX IF NOT EXISTS nodes_key ON nodes(key, project);
    CREATE INDEX IF NOT EXISTS vec_p ON vec(project); CREATE INDEX IF NOT EXISTS vech_p ON vech(project);`);
  db.exec(MISTAKES_SQL);
  if (carry) {
    const put = db.prepare('INSERT OR REPLACE INTO learn(ka, kb, w, n, t) VALUES(?,?,?,?,?)'), putLast = db.prepare('INSERT OR REPLACE INTO last(session, t, seeds, done) VALUES(?,?,?,?)');
    db.exec('BEGIN');
    for (const r of carry.learn) put.run(r.ka, r.kb, r.w, r.n, r.t);
    for (const r of carry.last) putLast.run(r.session, r.t, r.seeds, r.done);
    db.exec('COMMIT');
  }
  return db;
}

// Move a freshly built project (a temporary file with the old one-project layout) into mk.db, in one transaction: a reader sees the old rows or the new rows, never half.
// Ids move up by an offset, so the project keeps its order. A learned link is kept only when both its neurons still exist and it has not faded away.
function integrate(home, tmp, project) {
  const db = openMain(home), out = { kept: 0, dropped: 0, sessions: 0, mistakes: 0 };
  try {
    db.exec(`ATTACH DATABASE '${tmp.replace(/'/g, "''")}' AS t`);
    db.exec('BEGIN IMMEDIATE');
    try {
      const mine = '(SELECT id FROM nodes WHERE project = ?)';
      for (const tbl of ['kw', 'kw2']) db.prepare(`DELETE FROM ${tbl} WHERE node IN ${mine}`).run(project);
      db.prepare(`DELETE FROM edges WHERE a IN ${mine}`).run(project);
      for (const tbl of ['handler', 'vec', 'vech', 'vecc', 'df', 'df2', 'comm', 'meta', 'nodes']) db.prepare(`DELETE FROM ${tbl} WHERE project = ?`).run(project);
      const off = db.prepare('SELECT COALESCE(MAX(id), 0) AS m FROM nodes').get().m, plainKey = project === legacyProject(), learns = !!(getProject(project) || {}).learn;   // the legacy project keeps its old node keys (no prefix); only a project that learns gets its links pruned
      db.prepare(`INSERT INTO nodes SELECT id + ?, kind, label, file, loc, section, text, comm, deg, nkw, ${plainKey ? 'key' : "? || ':' || key"}, ? FROM t.nodes`).run(...(plainKey ? [off, project] : [off, project, project]));
      db.prepare('INSERT INTO kw SELECT word, node + ?, ? FROM t.kw').run(off, project);
      db.prepare('INSERT INTO kw2 SELECT word, node + ?, ? FROM t.kw2').run(off, project);
      db.prepare('INSERT INTO edges SELECT a + ?, b + ?, w FROM t.edges').run(off, off);
      db.prepare('INSERT INTO handler SELECT a + ?, b + ?, ? FROM t.handler').run(off, off, project);
      db.prepare('INSERT INTO vec SELECT node + ?, v, ? FROM t.vec').run(off, project);
      db.prepare('INSERT INTO vech SELECT node + ?, v, ? FROM t.vech').run(off, project);
      db.prepare('INSERT INTO vecc SELECT label, v, ? FROM t.vecc').run(project);
      db.prepare('INSERT INTO df SELECT word, kind, n, ? FROM t.df').run(project);
      db.prepare('INSERT INTO df2 SELECT word, n, ? FROM t.df2').run(project);
      db.prepare('INSERT INTO comm SELECT id, name, size, ? FROM t.comm').run(project);
      db.prepare('INSERT INTO meta SELECT k, v, ? FROM t.meta').run(project);
      const live = new Set(db.prepare('SELECT key FROM nodes WHERE project = ?').all(project).map((r) => r.key));
      const updateMistake = db.prepare('UPDATE mistakes SET kind = ?, targets = ? WHERE id = ?');
      const deleteMistake = db.prepare('DELETE FROM mistakes WHERE id = ?');
      const cutoff = Date.now() - 3 * HALF_LIFE_DAYS * 86400000;
      for (const m of db.prepare('SELECT id, file, prompt, kind, targets, n, t FROM mistakes WHERE project = ?').all(project)) {
        if (m.t < cutoff && m.n < 3) { deleteMistake.run(m.id); out.mistakes++; continue; }
        let targets = JSON.parse(m.targets || '[]').filter((key) => live.has(key));
        let kind = targets.length ? m.kind : 'unknown';
        if (m.kind === 'unknown') {
          const rel = mapFile(db, project, m.file), found = rel && fileTargets(db, project, rel, m.prompt);
          if (found) { kind = found.kind; targets = found.targets.map((target) => target.key); }
        }
        const encoded = JSON.stringify(targets);
        if (kind !== m.kind || encoded !== m.targets) { updateMistake.run(kind, encoded, m.id); out.mistakes++; }
      }
      if (learns) {   // learning: drop links whose neurons are gone or have faded
        const delLink = db.prepare('DELETE FROM learn WHERE ka = ? AND kb = ?');
        const before = db.prepare('SELECT COUNT(*) AS c FROM learn').get().c, now = Date.now();
        db.exec('DELETE FROM learn WHERE ka NOT IN (SELECT key FROM nodes) OR kb NOT IN (SELECT key FROM nodes)');
        for (const r of db.prepare('SELECT ka, kb, w, t FROM learn').all()) if (effective(r.w, r.t, now) < LEARN_PRUNE) delLink.run(r.ka, r.kb);
        out.kept = db.prepare('SELECT COUNT(*) AS c FROM learn').get().c; out.dropped = before - out.kept;
        out.sessions = db.prepare('SELECT COUNT(*) AS c FROM last').get().c;
      }
      db.exec('COMMIT');
    } catch (e) { try { db.exec('ROLLBACK'); } catch { /* nothing open */ } throw e; }
    db.exec('DETACH DATABASE t');
  } finally { try { db.close(); } catch { /* closed */ } }
  if (out.mistakes) {
    const memory = require('../learn/memory.js'), files = memory.indexFiles(home, project);
    memory.cache.delete(files.key);
    fs.rmSync(files.bin, { force: true }); fs.rmSync(files.idx, { force: true });
  }
  fs.rmSync(tmp, { force: true });
  return out;
}

// The distinct code files of one doc set, as the map stores them (graph paths). An empty Set when there is no map.
function codeFiles(home = homeDir(), project = defaultProject()) {
  try {
    const db = openRead(dbFile(home));
    try { return new Set(db.prepare("SELECT DISTINCT file FROM nodes WHERE project = ? AND kind = 'code' AND file != ''").all(project).map((r) => r.file)); }
    finally { db.close(); }
  } catch { return new Set(); }
}

// Is the map as new as the graph and the docs? Reads only the last bytes of graph.json (that is where built_at_commit is).
function status(home = homeDir(), project = defaultProject()) {
  const root = docsRoot(project), P = getProject(project) || {}, out = { stale: stale(home, project), root };
  try {
    const db = openRead(dbFile(home));
    try {
      const m = Object.fromEntries(db.prepare('SELECT k, v FROM meta WHERE project = ?').all(project).map((r) => [r.k, r.v]));
      Object.assign(out, { mapCommit: m.commit, built: Number(m.built), nCode: Number(m.nCode), nDoc: Number(m.nDoc), learned: db.prepare('SELECT COUNT(*) AS c FROM learn WHERE ka IN (SELECT key FROM nodes WHERE project = ?)').get(project).c });
    } finally { db.close(); }
  } catch { out.mapCommit = null; }
  out.graphCommit = null;
  if (P.graph) try { // graphify writes built_at_commit as the last key, so the last 400 bytes are enough (the file is ~90 MB)
    const f = path.resolve(root, P.graph), size = fs.statSync(f).size, n = Math.min(400, size), b = Buffer.alloc(n), fd = fs.openSync(f, 'r');
    try { fs.readSync(fd, b, 0, n, size - n); } finally { fs.closeSync(fd); }
    out.graphCommit = (b.toString('utf8').match(/"built_at_commit"\s*:\s*"([0-9a-f]{7,40})"/) || [])[1] || null;
  } catch { out.graphCommit = null; }
  try { out.lastUpdateCommit = fs.readFileSync(path.join(root, '.last_update_commit'), 'utf8').trim(); } catch { out.lastUpdateCommit = null; }
  return out;
}

// What the map was built from: the graph file and every technical doc. Cheap to compare (a few stat calls).
function sources(root, project) {
  const P = getProject(project) || {}, st = (f) => { try { const s = fs.statSync(f); return `${Math.round(s.mtimeMs)}:${s.size}`; } catch { return 'none'; } };
  return { graph: st(path.resolve(root, P.graph || 'graphify-out/graph.json')), docs: listDocs(root, P.layout, P.skipDirs, extSet(P.extensions)).map((f) => path.relative(root, f).replace(/\\/g, '/') + '@' + st(f)).join('|') };
}

// no rows yet: a map is due only for the default project, and only when its graph file exists (the other projects are built on request)
const graphOnDisk = (project) => { const P = getProject(project) || {}; return project === defaultProject() && !!P.graph && fs.existsSync(path.resolve(docsRoot(project), P.graph)); };
function stale(home = homeDir(), project = defaultProject()) { // true when there is no map, or a doc or the graph changed since it was built
  try {
    const db = openRead(dbFile(home));
    try {
      const m = Object.fromEntries(db.prepare('SELECT k, v FROM meta WHERE project = ?').all(project).map((r) => [r.k, r.v]));
      if (!m.root) return graphOnDisk(project);   // this project has no rows yet
      return Number(m.version) !== DB_VERSION || m.stamp !== JSON.stringify(sources(m.root, project)) || (m.embed || DEFAULT_EMBED_MODEL) !== embedModel();   // a new meaning model = rebuild once (old maps have no "embed" row: they used the default)
    } finally { db.close(); }
  } catch { return graphOnDisk(project); }   // the other projects are built on request, so no map is not "stale"
}

// True when the project has a map in mk.db. stale() is false for a new non-default project with no rows (built on request), so --update checks this too.
function hasMap(home = homeDir(), project = defaultProject()) {
  try {
    const db = openRead(dbFile(home));
    try { return !!db.prepare("SELECT 1 FROM meta WHERE project = ? AND k = 'root'").get(project); } finally { db.close(); }
  } catch { return false; }
}

module.exports = { listDocs, chunkDoc, build, codeFiles, status, stale, hasMap };
