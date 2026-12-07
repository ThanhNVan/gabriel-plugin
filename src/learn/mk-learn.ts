// What the project map learns from use: shown items, touched files and mistakes.
import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import * as paths from '../core/paths.ts';
import { debug } from '../core/debuglog.ts';
import { getProject, projectNames } from '../core/projects.ts';
import { openRead, HUB, LEARN_RATE, LEARN_MAX, LEARN_PRUNE, HALF_LIFE_DAYS, LEARN_WINDOW_MS, LEARN_SEEDS, LEARN_TARGETS, GENERIC, defaultProject, legacyProject, isFallback, dbFile, sqlite, words } from '../map/shared.ts';
import { rankCache, codeRankFile } from '../map/rank.ts';
import { txt, n0 } from '../map/search-code.ts';
import { isObj, strList } from '../types/json.ts';
import * as history from './history.ts';
import * as memory from './memory.ts';

type Home = string | undefined;
// One row of the mistakes table: a prompt whose map missed the file the user then opened.
interface Mistake { id: number; project: string; pkey: string; prompt: string; file: string; kind: string; targets: string[]; shown: string[]; sessions: string[]; n: number; t: number }
interface NewMistake { project: string; session: string; prompt: string; file: string; kind: string; targets: string[]; shown: string[] }
type Targets = { kind: 'code'; targets: { key: string; label: string }[] } | { kind: 'doc'; targets: { key: string; section: string; text: string; score: number }[] };

// ---- learning: one store (this file), keyed by stable names, merged on every rebuild ----
const effective = (w: number, t: number, now: number) => w * Math.pow(0.5, Math.max(0, now - t) / (HALF_LIFE_DAYS * 86400000)); // a learned link fades by half every HALF_LIFE_DAYS
const MISTAKES_SQL = 'CREATE TABLE IF NOT EXISTS mistakes(id INTEGER PRIMARY KEY, project TEXT, pkey TEXT, prompt TEXT, file TEXT, kind TEXT, targets TEXT, shown TEXT, sessions TEXT, n INTEGER, t INTEGER, UNIQUE(project, pkey, file))';

const openRw = (home: Home) => {
  const db = new (sqlite())(dbFile(home)); db.exec('PRAGMA busy_timeout = 2000');
  // learn and last got a project tag later; rows from before the tag belong to the legacy project (when the config names one)
  const legacy = legacyProject();
  for (const t of ['learn', 'last']) if (!db.prepare(`PRAGMA table_info(${t})`).all().some((c) => c.name === 'project')) db.exec(`ALTER TABLE ${t} ADD COLUMN project TEXT DEFAULT ${legacy ? `'${paths.checkName(legacy)}'` : 'NULL'}`);
  for (const c of ['prompt', 'printed']) if (!db.prepare('PRAGMA table_info(last)').all().some((x) => x.name === c)) db.exec(`ALTER TABLE last ADD COLUMN ${c} TEXT`);
  db.exec(MISTAKES_SQL);
  return db;
};

// Called by the hook after a map was shown: remember this prompt's strongest seeds for this session.
function remember(home: Home, session: string | null | undefined, res: { project?: string; seedKeys?: [string, number][] } | null | undefined, now = Date.now(), extra: { project?: string | null | undefined; prompt?: string; printed?: unknown } = {}) {
  const project = res?.project || extra.project || defaultProject() || '';
  if (!session || isFallback(project) || (!res && !extra.project)) return false;   // a no-map prompt counts only inside a project folder (mapFor passes cwdProject)
  const prompt = history.redact(extra.prompt || '').slice(0, history.MAX_SAVED);
  const printed = Array.isArray(extra.printed) ? JSON.stringify(extra.printed) : '[]';
  if (!res?.seedKeys?.length) {
    if (!extra.prompt) return false;
    let db: DatabaseSync; try { db = openRw(home); } catch { return false; }
    try { db.prepare('INSERT OR REPLACE INTO last(session, t, seeds, done, project, prompt, printed) VALUES(?,?,?,?,?,?,?)').run(session, now, '[]', '[]', project, prompt, printed); return true; } catch { return false; } finally { try { db.close(); } catch { /* closed */ } }
  }
  let db: DatabaseSync; try { db = openRw(home); } catch { return false; }
  try { db.prepare('INSERT OR REPLACE INTO last(session, t, seeds, done, project, prompt, printed) VALUES(?,?,?,?,?,?,?)').run(session, now, JSON.stringify(res.seedKeys), '[]', project, prompt, printed); return true; } catch { return false; } finally { try { db.close(); } catch { /* closed */ } }
}

// An agent job prompt (run-codex.ps1 starts each one with "RUN-ID:") is not a user question, so it never becomes a mistake.
// ponytail: prefix check only; it caught 137 of 178 distinct prompts on real data. Add other agent markers when they show up.
const isAgentPrompt = (prompt: string | null | undefined) => /^\s*RUN-ID:/i.test(prompt || '');

function recordMistake(db: DatabaseSync, m: NewMistake, now = Date.now()) {
  if (isAgentPrompt(m.prompt)) return null;
  const prompt = history.redact(m.prompt);
  const pkey = [...words(prompt)].join(' ').toLowerCase();
  const get = db.prepare('SELECT id, sessions, n FROM mistakes WHERE project = ? AND pkey = ? AND file = ?');
  const old = get.get(m.project, pkey, m.file);
  const sessions = old ? strList(txt(old, 'sessions')) : [];
  if (!sessions.includes(m.session)) sessions.push(m.session);
  const kept = sessions.slice(-20), n = old ? n0(old, 'n') + (sessions.length > strList(txt(old, 'sessions')).length ? 1 : 0) : 1;
  if (!old) db.prepare('INSERT INTO mistakes(project,pkey,prompt,file,kind,targets,shown,sessions,n,t) VALUES(?,?,?,?,?,?,?,?,?,?)').run(m.project,pkey,prompt,m.file,m.kind,JSON.stringify(m.targets),JSON.stringify(m.shown),JSON.stringify(kept),n,now);
  else db.prepare('UPDATE mistakes SET prompt=?,kind=?,targets=?,shown=?,sessions=?,n=?,t=? WHERE id=?').run(prompt,m.kind,JSON.stringify(m.targets),JSON.stringify(m.shown),JSON.stringify(kept),n,now,n0(old, 'id'));
  return { id: old ? n0(old, 'id') : n0(db.prepare('SELECT last_insert_rowid() AS id').get() ?? {}, 'id'), n };
}

// The map stores code files relative to a project folder (some projects: under src/, others: the repo root).
// Try the path's tails, longest first, and keep the first one the project's map knows.
function mapFile(db: DatabaseSync, project: string, file: string | null | undefined) {
  const parts = (file || '').replace(/\\/g, '/').split('/').filter(Boolean), has = db.prepare('SELECT 1 FROM nodes WHERE project = ? AND file = ? LIMIT 1');
  for (let i = 0; i < parts.length - 1; i++) { const rel = parts.slice(i).join('/'); if (has.get(project, rel)) return rel; }
  return null;
}

function fileTargets(db: DatabaseSync, project: string, rel: string, prompt: string | null | undefined): Targets | null {
  const base = path.basename(rel).replace(/\.[^.]+$/, '');
  const targets = db.prepare("SELECT key, label FROM nodes WHERE project = ? AND kind = 'code' AND file = ? AND deg <= ? ORDER BY (label = ?) DESC, deg DESC LIMIT 12").all(project, rel, HUB, base)
    .map((n) => ({ key: txt(n, 'key'), label: txt(n, 'label') }))
    .filter((n) => !n.label.startsWith('.') && n.label.length >= 4 && !GENERIC.has(n.label)).slice(0, LEARN_TARGETS);
  if (targets.length) return { kind: 'code', targets };
  const promptWords = words(prompt || '');
  const docs = db.prepare("SELECT key, section, text FROM nodes WHERE project = ? AND file = ? AND kind = 'doc' ORDER BY id").all(project, rel)
    .map((doc) => ({ key: txt(doc, 'key'), section: txt(doc, 'section'), text: txt(doc, 'text') }))
    .map((doc) => ({ ...doc, score: [...words(doc.section + ' ' + doc.text)].filter((word) => promptWords.has(word)).length }))
    .sort((a, b) => b.score - a.score).slice(0, LEARN_TARGETS);
  return docs.length ? { kind: 'doc', targets: docs } : null;
}

// Called when a file was opened or edited (PostToolUse). If a map was shown for this session within LEARN_WINDOW_MS, the prompt's
// strongest seeds are linked to the file's main types. Each file counts once per map. Returns { learned } or { ignored: why }.
function touched(home: Home, session: string | null | undefined, file: string | null | undefined, opts: { now?: number } = {}) {
  const now = opts.now ?? Date.now();
  if (!session || !file) return { ignored: 'no session or file' };
  let db: DatabaseSync; try { db = openRw(home); } catch { return { ignored: 'no map' }; }
  try {
    const row = session === '*'   // '*' = the newest map of any session (used after a Codex step, run from a shell that has no session id)
      ? db.prepare('SELECT session, t, seeds, done, project, prompt, printed FROM last ORDER BY t DESC LIMIT 1').get()
      : db.prepare('SELECT session, t, seeds, done, project, prompt, printed FROM last WHERE session = ?').get(session);
    if (!row || now - n0(row, 't') > LEARN_WINDOW_MS) return { ignored: 'no recent map' };
    const project = txt(row, 'project') || defaultProject() || '', rel = mapFile(db, project, file);
    const sid = txt(row, 'session'), prompt = txt(row, 'prompt'), printed = strList(txt(row, 'printed')), mistake = !!prompt;
    if (!rel) {
      const normalized = file.replace(/\\/g, '/');
      if (mistake && row.seeds !== '[]' && !printed.some((p) => normalized.endsWith('/' + p) || normalized === p)) try { recordMistake(db, { project, session: sid, prompt, file: normalized, kind: 'unknown', targets: [], shown: printed }, now); } catch { /* learning must continue */ }
      return { ignored: 'file not in the map', project };
    }
    const done = strList(txt(row, 'done'));
    if (done.includes(rel)) return { ignored: 'already counted' };
    const found = fileTargets(db, project, rel, prompt);
    if (!found || found.kind === 'doc') {
      if (found && mistake && !printed.includes(rel)) try { recordMistake(db, { project, session: sid, prompt, file: rel, kind: 'doc', targets: found.targets.map((d) => d.key), shown: printed }, now); } catch { /* learning must continue */ }
      done.push(rel); db.prepare('UPDATE last SET done = ? WHERE session = ?').run(JSON.stringify(done), sid);
      return { ignored: 'no named code in the file' };
    }
    const targets = found.targets;
    if (mistake && !printed.includes(rel)) try { recordMistake(db, { project, session: sid, prompt, file: rel, kind: 'code', targets: targets.map((t) => t.key), shown: printed }, now); } catch { /* learning must continue */ }
    if (row.seeds === '[]') { done.push(rel); db.prepare('UPDATE last SET done = ? WHERE session = ?').run(JSON.stringify(done), sid); return { learned: 0, file: rel, mistake: true }; }
    const inFile = new Set(db.prepare('SELECT key FROM nodes WHERE project = ? AND file = ?').all(project, rel).map((r) => txt(r, 'key')));
    const seedList: unknown = JSON.parse(txt(row, 'seeds'));
    const seeds = (Array.isArray(seedList) ? seedList as [string, number][] : []).filter(([k]) => !inFile.has(k)).slice(0, LEARN_SEEDS);   // ponytail: remember() wrote the seeds; each is trusted as [key, activation]
    const get = db.prepare('SELECT w, n, t FROM learn WHERE ka = ? AND kb = ?'), put = db.prepare('INSERT OR REPLACE INTO learn(ka, kb, w, n, t, project) VALUES(?,?,?,?,?,?)');
    let learned = 0;
    db.exec('BEGIN');
    for (const [sk, act] of seeds) for (const t of targets) {
      const [ka, kb] = sk < t.key ? [sk, t.key] : [t.key, sk], cur = get.get(ka, kb);
      const w0 = cur ? effective(n0(cur, 'w'), n0(cur, 't'), now) : 0;
      put.run(ka, kb, Math.min(LEARN_MAX, w0 + LEARN_RATE * act * (1 - w0 / LEARN_MAX)), (cur ? n0(cur, 'n') : 0) + 1, now, project);
      learned++;
    }
    done.push(rel);
    db.prepare('UPDATE last SET done = ? WHERE session = ?').run(JSON.stringify(done), sid);
    db.exec('COMMIT');
    return { learned, file: rel, targets: targets.map((t) => t.label) };
  } catch (e) { debug('touched', e); try { db.exec('ROLLBACK'); } catch { /* none */ } return { ignored: 'error' }; } finally { try { db.close(); } catch { /* closed */ } }
}

function learnShow(home: Home, limit = 15, now = Date.now()) {
  const db = openRead(dbFile(home));
  try {
    const rows = db.prepare('SELECT l.ka, l.kb, l.w, l.n, l.t, a.label AS la, a.section AS sa, a.file AS fa, b.label AS lb, b.file AS fb FROM learn l LEFT JOIN nodes a ON a.key = l.ka LEFT JOIN nodes b ON b.key = l.kb').all()
      .map((r) => ({ n: n0(r, 'n'), la: txt(r, 'la'), sa: txt(r, 'sa'), fa: txt(r, 'fa'), lb: txt(r, 'lb'), fb: txt(r, 'fb'), eff: effective(n0(r, 'w'), n0(r, 't'), now) }))
      .filter((r) => r.eff >= LEARN_PRUNE).sort((x, y) => y.eff - x.eff);
    const name = (l: string, s: string, f: string) => (l.startsWith('doc ') ? `${l} > ${s || f}` : `${l} (${f})`);
    return { total: rows.length, lines: rows.slice(0, limit).map((r) => `${r.eff.toFixed(2)} (x${r.n})  ${name(r.la, r.sa, r.fa)}  <->  ${name(r.lb, '', r.fb)}`) };
  } finally { db.close(); }
}

function listMistakes(home: Home, { project, minN = 1, limit = 50 }: { project?: string | undefined; minN?: number; limit?: number } = {}): Mistake[] {
  try {
    const db = openRw(home);
    try {
      const rows = project
        ? db.prepare('SELECT * FROM mistakes WHERE project = ? AND n >= ? ORDER BY t DESC LIMIT ?').all(project, minN, limit)
        : db.prepare('SELECT * FROM mistakes WHERE n >= ? ORDER BY t DESC LIMIT ?').all(minN, limit);
      return rows.map((r) => ({ id: n0(r, 'id'), project: txt(r, 'project'), pkey: txt(r, 'pkey'), prompt: txt(r, 'prompt'), file: txt(r, 'file'), kind: txt(r, 'kind'),
        targets: strList(txt(r, 'targets')), shown: strList(txt(r, 'shown')), sessions: strList(txt(r, 'sessions')), n: n0(r, 'n'), t: n0(r, 't') }));
    } finally { db.close(); }
  } catch { return []; }
}

function forgetMistakes(home: Home, project?: string) {
  const names = project ? [project] : projectNames(), result = { rows: 0, files: [] as string[] };
  const db = openRw(home);
  try {
    for (const name of names) {
      result.rows += Number(db.prepare('DELETE FROM mistakes WHERE project = ?').run(name).changes);
      db.prepare('UPDATE last SET prompt = NULL, printed = NULL WHERE project = ?').run(name);
      const indexes = memory.indexFiles(home, name);
      memory.cache.delete(indexes.key);
      const dir = paths.privateDir(name);
      for (const file of [indexes.bin, indexes.idx, path.join(dir, 'learned-doc-questions.json'), path.join(dir, 'learned-code-questions.json')]) {
        if (fs.existsSync(file)) { fs.rmSync(file); result.files.push(file); }
      }
      const P = getProject(name);
      const ranks: [string | undefined, string][] = [[P?.rank, 'rank.prev.json'], [codeRankFile(name), 'code-rank.prev.json']];
      for (const [file, previous] of ranks) {
        if (!file || !fs.existsSync(file)) continue;
        let rank: unknown; try { rank = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { continue; }
        if (!(isObj(rank) && typeof rank.mistakes === 'number' && rank.mistakes > 0)) continue;
        const backup = path.join(path.dirname(file), previous);
        if (fs.existsSync(backup)) fs.copyFileSync(backup, file); else fs.rmSync(file);
        rankCache.delete(file); result.files.push(file);
      }
    }
  } finally { db.close(); }
  return result;
}

// Forget learned links. With no project: all of them. With a project: only the links whose from-neuron belongs to that doc set. Returns the number of learn rows deleted.
function learnReset(home: Home, project?: string) {
  const db = openRw(home);
  try {
    if (!project) { const n = n0(db.prepare('SELECT COUNT(*) AS c FROM learn').get() ?? {}, 'c'); db.exec('DELETE FROM learn; DELETE FROM last;'); return n; }
    const own = 'ka IN (SELECT key FROM nodes WHERE project = ?)';   // old learn rows have no project column: a link belongs to the set that owns its from-neuron
    const n = n0(db.prepare('SELECT COUNT(*) AS c FROM learn WHERE ' + own).get(project) ?? {}, 'c');
    db.prepare('DELETE FROM learn WHERE ' + own).run(project); db.prepare('DELETE FROM last WHERE project = ?').run(project);
    return n;
  } finally { db.close(); }
}

export type { Mistake };
export { effective, MISTAKES_SQL, isAgentPrompt, remember, recordMistake, mapFile, fileTargets, touched, learnShow, listMistakes, forgetMistakes, learnReset };
