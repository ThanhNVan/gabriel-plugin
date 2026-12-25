#!/usr/bin/env node
// Brain graph v2: turn ~/.claude rules and memory into a graph, then pick the few nodes a prompt needs.
// Matches by words (plus thesaurus.json synonyms) and by meaning (a small local embedding model).
//   node brain.ts build [--require-embeddings]   build graph.json, then vectors (downloads the model once)
//   node brain.ts query "<text>"                 show what would be injected for this text
//   node brain.ts hook [--host claude|codex|gemini|generic]     prompt hook (JSON on stdin, JSON on stdout for the host, fails open)
//   node brain.ts touched [--host <name>]                        post-tool hook (JSON on stdin, prints nothing)
//   node brain.ts context "<prompt>" [--host <name>] [--session <id>]   the same block as plain text, for any tool
//   node brain.ts refresh                        embed nodes that have no vector yet (the hook starts this itself)
// Host: --host, else env GABRIEL_HOST, else claude. Env BRAIN_HOME overrides ~/.claude (used by the test). Only the build step may use the network (model download).
// --data <dir> sets the data folder (GABRIEL_DATA) for this run: other hosts do not see Claude Code's settings.json env.
import { enableCompileCache } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { PATHS } from './core/entry.ts';
import * as history from './learn/history.ts';
import { homeDir, graphFile, dataDir, tokens, build, fresh, loadThesaurus, wordScores, rank, query, writeAtomic } from './core/rules.ts';
import { ehash, withTimeout, getEmbedder, readVectors, embedNodes } from './core/embed.ts';
import * as projectsMod from './core/projects.ts';
import * as paths from './core/paths.ts';
import { debug } from './core/debuglog.ts';
import * as hosts from './hosts/index.ts';
import * as mkMod from './map/mk.ts';
import * as pinMod from './cli/pin.ts';
import * as gateMod from './cli/gate.ts';
import * as rerankMod from './learn/rerank.ts';
import * as extractMod from './map/extract.ts';
import * as tipsMod from './cli/tips.ts';
import * as dqMod from './map/dq.ts';
import * as memoryMod from './learn/memory.ts';
import * as statusMod from './cli/statusview.ts';
import * as repoMod from './map/repo.ts';
import * as graphdb from './learn/graphdb.ts';
import { txt, n0 } from './map/search-code.ts';
import { errMessage } from './types/json.ts';
import type { HostAdapter } from './types/host.ts';
import type { Embedder } from './core/embed.ts';
import type { RankedRule } from './core/rules.ts';
import type { Trace } from './map/search-code.ts';

type Hist = ReturnType<typeof history.searchHistory>;
type PinCmd = NonNullable<ReturnType<typeof pinMod.parsePin>>;
interface SearchFullOpts { thesaurus?: Parameters<typeof wordScores>[2]; model?: string; embed?: Embedder | null; timeoutMs?: number; withHistory?: boolean }
interface DriftSet { changed: number; commits: number; docsBehindDays: number | null; commitsSince?: number; neverChecked?: boolean }
interface ModeCtx { arg: string | undefined; host: HostAdapter; home: string; argv: string[] }

enableCompileCache();
if (import.meta.main) { const i = process.argv.indexOf('--data'); const v = process.argv[i + 1]; if (i > 0 && v) { process.env.GABRIEL_DATA = v; process.argv.splice(i, 2); } }
const MODEL = projectsMod.embedModel();   // the model id in use, read once at start
const { getProject } = projectsMod;

const MAX_CHARS = 2400, NODE_CHARS = 320;
const SIM_FLOOR = 0.2, SIM_SPAN = 0.35, SIM_GATE = 0.3;            // calibrated on the real rules: unrelated prompts peak at 0.18
const EMBED_TIMEOUT = 9000, REFRESH_LOCK_MS = 120000, MK_LOCK_MS = 600000; // the hook timeout is 60 s (hooks/hooks.json); the map search is skipped after 11 s
const MK_BUDGET_MS = 11000;
const DRIFT_FILES = 10, DRIFT_EVERY = 2, MISS_FILES = 3, DRIFT_MS = 3600000, MISS_KEEP = 20, DOCS_STALE_DAYS = 7;   // warnings: a set's graph is behind by 10+ changed code files; 3+ touched files are not in the graph; docs more than 7 days older than the code

// Words + synonyms + meaning. Any trouble with the model falls back to words + synonyms.
async function searchFull(home: string, text: string, opts: SearchFullOpts = {}) {
  const g = fresh(home), cand = g.nodes.some((n) => !n.inContext);   // rank() drops inContext nodes: with no other node, skip the scoring, keep pv and hist
  const score = cand ? wordScores(g, text, opts.thesaurus || loadThesaurus()) : new Map<string, number>();
  let hist: Hist = [], pv: number[] | null = null;
  const vecs = readVectors(home, opts.model || MODEL);   // rule vectors; null after a model change until the refresh re-embeds them
  {
    try {
      const embed = opts.embed || (await getEmbedder(false));
      if (embed) {   // pv does not need the rule vectors: the map search uses it too
        const qv = (await withTimeout(embed([text.slice(0, 500)]), opts.timeoutMs || EMBED_TIMEOUT))[0] ?? [];
        pv = qv;
        if (opts.withHistory !== false) hist = history.searchHistory(home, qv, opts.model || MODEL, { max: 2, exclude: text.trim() });
        if (cand && vecs) for (const n of g.nodes) {
          const v = vecs.get(ehash(n));
          if (!v || v.length !== qv.length) continue;               // vector of another size: ignore
          let sim = 0;
          for (let i = 0; i < v.length; i++) sim += (v[i] ?? 0) * (qv[i] ?? 0);
          if (sim < SIM_GATE && !score.has(n.id)) continue;        // meaning alone needs a clear match
          const s =Math.min(Math.max((sim - SIM_FLOOR) / SIM_SPAN, 0), 1);
          if (s > 0) score.set(n.id, (score.get(n.id) || 0) + s);
        }
      }
    } catch (e) { debug('searchFull', e); /* words and synonyms only */ }
  }
  if (opts.withHistory !== false) try { // exact rare words (ids, file names) fill the free history slots: meaning search can miss them
    for (const e of graphdb.lexical(home, text, tokens, { max: 2, exclude: text.trim() })) if (hist.length < 2 && !hist.some((h) => h.p === e.p)) hist.push(e);
  } catch { /* the keyword graph is optional */ }
  return { nodes: cand ? rank(g, score) : [], hist, pv };
}

// The project map (mk.ts): a spreading search over the project's docs + its code graph. Empty when there is no map or nothing fits.
// scoreFn is for tests only: undefined = the local reranker (rerank.ts), null = no rerank.
async function mapFor(home: string, text: string, pv: number[] | null, started: number, session: string, cwd = '', scoreFn?: unknown, opts: { pins?: string[] | undefined; ids?: boolean | undefined; asked?: boolean | undefined } = {}) {
  try {
    if (Date.now() - started > MK_BUDGET_MS) return '';
    const mk = mkMod;
    let res = mk.searchAll(home, text, { pv, cwd, session, pins: opts.pins ?? pinMod.getPins(home, session), pool: true, deadline: started + MK_BUDGET_MS - 1500 });   // one of the projects in projects.json, or (as a fallback) the general docs
    const rr = rerankMod;
    const left = () => MK_BUDGET_MS - 1500 - (Date.now() - started);
    const score = scoreFn === undefined ? (left() > 0 ? await withTimeout(rr.getReranker(), left()).catch(() => null) : null) : scoreFn;   // a slow cold load must not stall the hook
    res = await rr.rerankMap(res, text, score, left());   // the reranker keeps today's list on any problem
    const out = mk.format(res, { ids: opts.ids, asked: opts.asked });
    if (session) mk.remember(home, session, res, Date.now(), { prompt: text, printed: res ? res.printed : [], project: res ? undefined : mk.cwdProject(cwd) || undefined });   // remembers the prompt and files shown with the pre-rerank seeds
    return out;
  } catch (e) { debug('mapFor', e); return ''; }
}

// PostToolUse hook: a file was opened or edited. If a map was shown for this session a moment ago, learn from it. JSON on stdin; prints nothing; fails open.
function touchedHook(host: HostAdapter) {
  try {
    if (!fs.existsSync(path.join(paths.dataDir(), 'mk.db'))) return; // no map yet (before setup): nothing to learn from
    const raw = fs.readFileSync(0, 'utf8');
    const { sessionId } = host.readInput(raw);
    const files = host.readTouched(raw);
    if (!files.length || !sessionId) return;
    for (const file of files) {
      const r = mkMod.touched(homeDir(), sessionId, file);
      if (r.ignored === 'file not in the map' && isRepoCodeFile(r.project ?? '', file)) noteMiss(sessionId, file);
    }
  } catch (e) { debug('touchedHook', e); /* never block a tool call */ }
}

// True when the file is a code file (its extension is used by the map's code files) inside the set's repo folder.
function isRepoCodeFile(project: string, file: string) {
  try {
    const P = getProject(project);
    if (!P || !P.repo) return false;
    const { pathKey } = paths;
    const rel = path.relative(pathKey(P.repo), pathKey(file));
    if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return false;
    const ext = path.extname(file).toLowerCase(), { SUPPORTED, OPT_IN } = extractMod;
    if (SUPPORTED.includes(ext) || OPT_IN.includes(ext)) return false;   // doc and data files: graphify can list them, but they are not code
    const exts = new Set([...mkMod.codeFiles(homeDir(), project)].map((f) => path.extname(f).toLowerCase()));
    return exts.has(ext);
  } catch { return false; }
}

// The session's touched files that the map does not know: seen/<sid>.miss (a JSON array, distinct, at most MISS_KEEP).
function noteMiss(sessionId: string, file: string) {
  try {
    const sid = (sessionId || '').replace(/[^A-Za-z0-9_-]/g, '');
    if (!sid) return;
    const f = path.join(paths.dataDir(), 'seen', sid + '.miss');
    let list: unknown[] = [];
    try { const j: unknown = JSON.parse(fs.readFileSync(f, 'utf8')); if (Array.isArray(j)) list = j; } catch { list = []; }
    if (list.includes(file) || list.length >= MISS_KEEP) return;
    list.push(file);
    fs.mkdirSync(path.dirname(f), { recursive: true });
    fs.writeFileSync(f, JSON.stringify(list));
  } catch (e) { debug('noteMiss', e); }
}

// When a doc or the code graph changed since the map was built, rebuild it in the background (once per 10 minutes). The old map keeps serving.
// A folder under <data>/docs with files that is not a doc set yet: run `setup.ts --update` in the background, which adds it and builds its map.
// Only with a projects.json (without one, auto mode already reads every folder there). At most one run per 10 minutes. True when started.
function registerNewDocFolders(home: string) {
  const docs = path.join(dataDir(home), 'docs');
  if (!fs.existsSync(paths.projectsFile()) || !fs.existsSync(docs)) return false;
  const projects = projectsMod;
  const list = projects.loadProjects(), roots = new Set(list.flatMap((p) => (p.root ? [path.resolve(p.root)] : []))), names = new Set(list.map((p) => p.name));
  const fresh = fs.readdirSync(docs, { withFileTypes: true }).some((e) => {
    if (!e.isDirectory() || names.has(e.name)) return false;
    const dir = path.join(docs, e.name);
    try { paths.checkName(e.name); } catch { return false; }
    return !roots.has(path.resolve(dir)) && projects.hasFiles(dir);
  });
  if (!fresh) return false;
  const lock = path.join(dataDir(home), 'docs-add.lock');
  if (fs.existsSync(lock) && Date.now() - fs.statSync(lock).mtimeMs < MK_LOCK_MS) return false;
  fs.writeFileSync(lock, String(Date.now()));
  spawn(process.execPath, [PATHS.setup, '--update'], { detached: true, stdio: 'ignore', windowsHide: true, env: process.env }).unref();
  return true;
}

function refreshMapInBackground(home: string) {
  try {
    if (process.env.BRAIN_HOME || process.env.GABRIEL_NO_BACKGROUND) return; // set only by the tests: they must never start a real map build
    const mk = mkMod;
    const stamp = path.join(dataDir(home), 'mk-check');
    let due = true;
    try { due = Date.now() - fs.statSync(stamp).mtimeMs > 60000; } catch { /* no stamp yet */ }
    if (!due) return;
    try { fs.writeFileSync(stamp, ''); } catch { /* data folder missing: check every time */ }
    let driftDue = true;   // drift.json's age is the stamp: the drift check runs at most once an hour
    try { driftDue = Date.now() - fs.statSync(path.join(dataDir(home), 'drift.json')).mtimeMs > DRIFT_MS; } catch { /* no file yet */ }
    if (driftDue) spawn(process.execPath, [PATHS.brain, 'drift'], { detached: true, stdio: 'ignore', windowsHide: true, env: process.env }).unref();
    if (registerNewDocFolders(home)) return;   // the update also builds their maps
    let staleSet: string | null = null;   // the first doc set with a stale map; a set whose graph file is missing would fail every time, so it is skipped
    for (const p of mk.projectNames()) {
      try { const g = mk.graphPathOf(p); if (mk.stale(home, p) && !(g && !fs.existsSync(g))) { staleSet = p; break; } } catch { /* a bad doc set is skipped, the others are still checked */ }
    }
    if (!staleSet) return;
    const lock = path.join(dataDir(home), 'mk.lock');
    if (fs.existsSync(lock) && Date.now() - fs.statSync(lock).mtimeMs < MK_LOCK_MS) return;
    fs.writeFileSync(lock, staleSet);   // its age (mtime) is the lock; its text names the set, so that build can clear it
    spawn(process.execPath, ['--max-old-space-size=4096', PATHS.brain, 'build-mk', staleSet], { detached: true, stdio: 'ignore', windowsHide: true, env: process.env }).unref();
  } catch (e) { debug('refreshMapInBackground', e); /* never block a prompt */ }
}

async function search(home: string, text: string, opts: SearchFullOpts = {}) { return (await searchFull(home, text, { withHistory: false, ...opts })).nodes; }

function format(nodes: RankedRule[]) {
  let out = 'Relevant rules from the brain graph (matched to this prompt):\n';
  for (const n of nodes) {
    const t = n.text.length > NODE_CHARS ? n.text.slice(0, NODE_CHARS) + '...' : n.text;
    const line = `- [${n.file}${n.section ? ' > ' + n.section : ''}${n.stale ? ', old note: verify' : ''}] ${t}\n`;
    if (out.length + line.length > MAX_CHARS) break;
    out += line;
  }
  return out;
}

// After a source file changed, new nodes have no vector. Embed them in the background (once per 2 minutes, no download).
function refreshInBackground(home: string) {
  try {
    if (process.env.GABRIEL_NO_BACKGROUND) return; // tests: no background embedding
    const vecs = readVectors(home, MODEL);
    // checking history reads the whole vector file, so do it at most once a minute (and not at all when no model is installed)
    const stamp = path.join(dataDir(home), 'history-check');
    let due = true;
    try { due = Date.now() - fs.statSync(stamp).mtimeMs > 60000; } catch { /* no stamp yet */ }
    if (vecs && due) try { fs.writeFileSync(stamp, ''); } catch { /* data folder missing: check every time */ }
    const historyNeedsRefresh = !!vecs && due && history.hasUnembedded(home, MODEL);
    let nodesNeedRefresh = false;
    if (vecs) {
      const g = fresh(home);
      nodesNeedRefresh = g.nodes.some((n) => !n.inContext && !vecs.has(ehash(n)));
    }
    if (!nodesNeedRefresh && !historyNeedsRefresh) return;
    const lock = path.join(dataDir(home), 'refresh.lock');
    if (fs.existsSync(lock) && Date.now() - fs.statSync(lock).mtimeMs < REFRESH_LOCK_MS) return;
    fs.writeFileSync(lock, String(Date.now()));
    spawn(process.execPath, [PATHS.brain, 'refresh'], { detached: true, stdio: 'ignore', windowsHide: true, env: process.env }).unref();
  } catch { /* never block a prompt */ }
}

// Readable terminal view of the hook text: one short line per item, file names instead of full paths, no doc snippets.
// Lines it does not recognise (wrapped text of a multi-line item) are dropped from the view only.
function humanize(text: string) {
  const cut = (s: string, n: number) => (s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s);
  const base = (p: string) => p.split('/').pop() ?? p;
  const out: string[] = [];
  for (const line of text.split('\n')) {
    let m;
    if (line.startsWith('Relevant rules')) out.push('\n📏 Rules that apply');
    else if (line.startsWith('Earlier prompts')) out.push('\n🕘 Similar earlier prompts');
    else if ((m = line.match(/^(.+?) map \(.*?(?:@(\w+))?, built (\S+);/))) out.push(`\n🧭 ${m[1]} map  (${m[2] ? `graph ${m[2]}, ` : ''}built ${m[3]})`);
    else if (line.startsWith('Tech docs')) out.push('\n📚 Tech docs (background, not a repo rule)');
    else if ((m = line.match(/^- \[you asked (\S+)\] (.*)/))) out.push(`   ${m[1]}  ${cut(m[2] ?? '', 90)}`);
    else if ((m = line.match(/^- \[([^\]]+)\] (.*)/))) out.push(`   • ${cut(m[2] ?? '', 110)}  (${(m[1] ?? '').split(' > ').pop()})`);
    else if ((m = line.match(/^- doc (\S+) > (.*?): /))) out.push(`   📄 ${base(m[1] ?? '')}  ›  ${cut((m[2] ?? '').split(' > ').pop() ?? '', 70)}`);
    else if ((m = line.match(/^- code (.+) \((.+?)\)$/))) out.push(`   🔹 ${m[1] ?? ''}  ${base(m[2] ?? '')}`);
    else if ((m = line.match(/^\s+↔ (.+) \((.+?)\) (.+)$/))) out.push(`        └ ${m[1] ?? ''}  ${base(m[2] ?? '')}  · ${m[3]}`);
  }
  return out.join('\n').trim();
}

// Drop items this session was already given. An item is a "- " line plus its indented lines; a header with no items left is dropped.
// Seen keys live in data/seen/<session>.json. They reset when the transcript shows a compaction (the old context is gone),
// and every SEEN_RESET_PROMPTS prompts (covers rewinds, blocked prompts and cases nobody thought of).
// The caller runs save() only after the text is written, so a crash or timeout never marks unsent items as sent.
const SEEN_RESET_PROMPTS = 30;
function dedupe(home: string, text: string, sessionId: string, transcriptPath: string) {
  if (!sessionId || !/^[\w-]+$/.test(sessionId)) return { text, skipped: 0, save: () => { /* no session: nothing to save */ } };
  const dir = path.join(dataDir(home), 'seen');
  const file = path.join(dir, sessionId + '.json');
  let st: { offset: number; keys: string[]; prompts: number } = { offset: 0, keys: [], prompts: 0 };
  try { st = { ...st, ...(JSON.parse(fs.readFileSync(file, 'utf8')) as Partial<typeof st>) }; } catch { /* no state yet */ }
  try {
    const size = fs.statSync(transcriptPath).size;
    if (size < st.offset) st = { offset: 0, keys: [], prompts: 0 };
    else if (size > st.offset) {
      const fd = fs.openSync(transcriptPath, 'r');
      const buf = Buffer.alloc(size - st.offset);
      fs.readSync(fd, buf, 0, buf.length, st.offset);
      fs.closeSync(fd);
      if (buf.includes('"subtype":"compact_boundary"') || buf.includes('"isCompactSummary":true')) st.keys = [];
      st.offset = size;
    }
  } catch { /* no transcript: keep keys */ }
  if (++st.prompts > SEEN_RESET_PROMPTS) { st.keys = []; st.prompts = 1; }
  const seen = new Set(st.keys);
  const blocks: { head: string; items: { key: string; lines: string[] }[] }[] = [];
  for (const line of text.split('\n')) {
    const b = blocks[blocks.length - 1];
    if (line.startsWith('- ')) { if (b) b.items.push({ key: line, lines: [line] }); }
    else if (/^\s+\S/.test(line)) { const it = b && b.items[b.items.length - 1]; if (it) it.lines.push(line); }
    else if (line.trim()) blocks.push({ head: line, items: [] });
  }
  let skipped = 0;
  const out: string[] = [];
  for (const b of blocks) {
    const fresh = b.items.filter((it) => !seen.has(it.key));
    skipped += b.items.length - fresh.length;
    if (!fresh.length) continue;
    out.push(b.head, ...fresh.flatMap((it) => it.lines), '');
    fresh.forEach((it) => seen.add(it.key));
  }
  const save = () => {
    try {
      fs.mkdirSync(dir, { recursive: true });
      fs.writeFileSync(file, JSON.stringify({ offset: st.offset, keys: [...seen], prompts: st.prompts }));
      for (const f of fs.readdirSync(dir)) { const p = path.join(dir, f); if (Date.now() - fs.statSync(p).mtimeMs > 7 * 864e5) fs.unlinkSync(p); }
    } catch { /* best effort */ }
  };
  return { text: out.join('\n').trim(), skipped, save };
}

// First-run hint: until setup has run (no mk.db, no projects.json, no docs folder), the hook adds this line to systemMessage once per session.
// Returns the line, or '' when it was already shown or setup is done. Never throws.
const SETUP_HINT = 'gabriel is not set up yet. Run /gabriel:setup to finish the install.';
function setupHint(sessionId: string) {
  try {
    const dir = paths.dataDir();
    if (['mk.db', 'projects.json', 'docs'].some((f) => fs.existsSync(path.join(dir, f)))) return '';
    const sid = (sessionId || '').replace(/[^A-Za-z0-9_-]/g, '');
    if (!sid) return SETUP_HINT;                       // no session id: nothing to mark, so show it
    const mark = path.join(dir, 'seen', sid + '.setup');
    if (fs.existsSync(mark)) return '';
    fs.mkdirSync(path.dirname(mark), { recursive: true });
    fs.writeFileSync(mark, '');
    return SETUP_HINT;
  } catch { return ''; }
}

// <data>/docs-checked.json: per doc set, the repo commit the docs were last checked at ({} when missing or bad). Never throws.
function readDocsChecked(): Record<string, { commit: string; t: number } | undefined> {
  try { return (JSON.parse(fs.readFileSync(path.join(paths.dataDir(), 'docs-checked.json'), 'utf8')) as Record<string, { commit: string; t: number }> | null) || {}; } catch { return {}; }
}

// True the first time for this session and kind (writes seen/<sid>.<kind>). False with no session id or when already marked.
function firstInSession(sessionId: string, kind: string) {
  const sid = (sessionId || '').replace(/[^A-Za-z0-9_-]/g, '');
  if (!sid) return false;
  const mark = path.join(paths.dataDir(), 'seen', sid + '.' + kind);
  if (fs.existsSync(mark)) return false;
  fs.mkdirSync(path.dirname(mark), { recursive: true });
  fs.writeFileSync(mark, '');
  return true;
}

// True on the 1st, (n+1)th, (2n+1)th... call for this session and kind; the count is kept in seen/<sid>.<kind>. False with no session id.
function everyNth(sessionId: string, kind: string, n: number) {
  const sid = (sessionId || '').replace(/[^A-Za-z0-9_-]/g, '');
  if (!sid) return false;
  const mark = path.join(paths.dataDir(), 'seen', sid + '.' + kind);
  let count = 0;
  try { count = Number(fs.readFileSync(mark, 'utf8')) || 0; } catch { /* first time */ }
  fs.mkdirSync(path.dirname(mark), { recursive: true });
  fs.writeFileSync(mark, String(count + 1));
  return count % n === 0;
}

// Warning on every DRIFT_EVERY-th prompt of a session while the drift lasts (1 in 2), ignores tips:false. Up to three sentences, one per case: the graph is behind (changed code files >= DRIFT_FILES),
// the docs were last checked more than DOCS_STALE_DAYS before the latest code commit, or the docs were never checked (only with a graph drift). Never throws.
function driftNote(sessionId: string) {
  try {
    const sets = Object.entries((JSON.parse(fs.readFileSync(path.join(paths.dataDir(), 'drift.json'), 'utf8')) as { sets?: Record<string, DriftSet> }).sets || {});   // ponytail: written by the drift mode below
    const top = (pred: (e: [string, DriftSet]) => boolean, key: 'changed' | 'docsBehindDays') => sets.filter(pred).sort((a, b) => (b[1][key] ?? 0) - (a[1][key] ?? 0))[0];
    const g = top(([, x]) => x.changed >= DRIFT_FILES, 'changed');
    const d = top(([, x]) => (x.docsBehindDays ?? 0) > DOCS_STALE_DAYS, 'docsBehindDays');
    const never = sets.find(([, x]) => x.neverChecked && x.changed >= DRIFT_FILES);
    if (!g && !d && !never) return '';
    const sentences: string[] = [];
    if (g) sentences.push(`The ${g[0]} graph is ${g[1].commits} commits behind (${g[1].changed} code files changed). Run /gabriel:refresh-docs ${g[0]}.`);
    if (d) sentences.push(`The ${d[0]} docs were last checked ${Math.round(d[1].docsBehindDays ?? 0)} days before the latest code commit (${d[1].commitsSince ?? 0} commits since). Run /gabriel:refresh-docs ${d[0]}.`);
    if (never) sentences.push(`The ${never[0]} docs were never checked with /gabriel:refresh-docs.`);
    if (!everyNth(sessionId, 'drift', DRIFT_EVERY)) return '';
    return '⚠️ gabriel: ' + sentences.join(' ');
  } catch { return ''; }
}

// Warning, once per session: at least MISS_FILES touched files are not in the code graph. Ignores tips:false. Never throws.
function missNote(sessionId: string) {
  try {
    const sid = (sessionId || '').replace(/[^A-Za-z0-9_-]/g, '');
    if (!sid) return '';
    const list: unknown = JSON.parse(fs.readFileSync(path.join(paths.dataDir(), 'seen', sid + '.miss'), 'utf8'));
    if (!Array.isArray(list) || list.length < MISS_FILES || !firstInSession(sessionId, 'missnote')) return '';
    return `⚠️ gabriel: ${list.length} files you touched are not in the code graph. It may be old. Run /gabriel:refresh-docs.`;
  } catch { return ''; }
}

// The one hint line for a prompt: setup first, then the warnings, then a tip.
function noteHint(sid: string) {
  return setupHint(sid) || driftNote(sid) || missNote(sid) || tipsMod.tipFor(sid);
}

// The items for one prompt: rules, the project map, similar earlier prompts. Logs the prompt and starts the background refreshes.
// withMap false (hook --no-map): no map block; the agent pulls docs and code with gabriel_search. A pinned session gets one line naming the sets to pass.
async function gather(prompt: string, sid: string, cwd: string, { withMap = true, pinned = [] as string[], asked = false } = {}) {
  const started = Date.now();
  const { nodes, hist, pv } = await searchFull(homeDir(), prompt);
  try { history.append(homeDir(), prompt, cwd); } catch { /* history is optional */ }
  refreshInBackground(homeDir());
  refreshMapInBackground(homeDir());
  const parts: string[] = [];
  if (nodes.length) parts.push(format(nodes));
  const map = withMap ? await mapFor(homeDir(), prompt, pv, started, sid, cwd, undefined, { asked }) : '';
  if (map) parts.push(map);
  // a head plus one "- " item: dedupe() keeps only blocks with items (and shows the line once per session context)
  if (!withMap && pinned.length) parts.push(`gabriel pin:\n- this session is pinned to ${pinned.join(', ')}. Pass project "${pinned.join(',')}" to gabriel_search.`);
  if (!withMap) {   // open the PreToolUse gate: the doc set this prompt is about, routed with the meaning vector (no rerank, no repo reads, no map text)
    let related = '';
    try { related = mkMod.searchAll(homeDir(), prompt, { pv, cwd, session: sid, pins: pinned, noRepo: true, deadline: started + MK_BUDGET_MS - 1500 })?.project ?? ''; } catch (e) { debug('gate route', e); }
    if (related && getProject(related)?.fallback) related = '';   // the general tech docs are internet background, not a project: warn only
    gateMod.markAsk(sid, prompt, cwd, related);
    if (!pinned.length) {   // no map and no pin: name the routed set to match the gate, else the folder's set
      const here = mkMod.cwdProject(cwd), target = related || here;
      if (target) parts.push(`gabriel:\n- ${related && related !== here ? 'this question is about' : 'this folder belongs to'} ${target}. Call gabriel_search (project "${target}") before you search files.`);
    }
  }
  if (hist.length) parts.push(history.formatHistory(hist));
  return parts;
}

// Cut a block to max characters, at a line break when there is one. No max = no cut. Codex caps hook output (see hosts/codex.ts).
function capText(text: string, max?: number) {
  if (!max || text.length <= max) return text;
  const cut = text.slice(0, max), nl = cut.lastIndexOf('\n');
  return (nl > 0 ? cut.slice(0, nl) : cut) + '\n';
}

// Writes host output to stdout and waits for the write to finish. Empty output writes nothing.
const emit = (s: string) => (s ? new Promise<void>((resolve) => { process.stdout.write(s, () => { resolve(); }); }) : undefined);

// "gabriel use <set>..." pins this session to one or more doc sets; "gabriel use +<set>" adds; "gabriel use auto" clears (src/cli/pin.ts).
// Returns the note to show, or null when the words are an ordinary prompt (C1b: 2+ words and no word is a known set). Fails open.
function pinNote(cmd: PinCmd, sid: string): string | null {
  try {
    const pin = pinMod, { loadProjects } = projectsMod, home = homeDir();
    const noSid = 'gabriel: could not pin. This tool sends no session id, so there is no session to pin.';
    if (cmd.auto) return pin.setPins(home, sid, null) && pin.setMode(home, sid, 'auto') ? 'gabriel: pin removed, auto mode. The map runs on each prompt and searches all doc sets again.' : noSid;
    if (cmd.manual) return pin.setMode(home, sid, 'manual') ? 'gabriel: manual mode. The map runs only when you type "/gabriel <question>". Type "gabriel use auto" to undo.' : noSid;
    const sets = loadProjects().filter((p) => !p.fallback), names = sets.map((p) => p.name);
    const resolve = (word: string) => {   // the whole word is a set name or an alias (any case); "esg-tool" is not esg
      const lc = word.toLowerCase();
      return names.find((n) => n.toLowerCase() === lc) || sets.find((p) => (p.aliases || []).some((a) => a.toLowerCase() === lc))?.name;
    };
    const asked = cmd.names || cmd.add || [];
    const all = [...names, ...sets.flatMap((p) => p.aliases || [])];
    const near = (w: string) => { const n = pin.nearName(w, all); return n ? resolve(n) : null; };   // a typo of a set name or alias -> that set
    // 2+ words: a pin command only when each word is a set, an alias, or a near-miss of one. Any other word: a real question, searched.
    if (asked.length >= 2 && !asked.every((w) => resolve(w) || near(w))) return null;
    const existing = cmd.add ? pin.getPins(home, sid).filter((n) => names.includes(n)) : [];   // a set removed from projects.json drops out
    const seen = new Set<string>(), words: string[] = [];
    for (const w of [...existing, ...asked]) if (!seen.has(w.toLowerCase())) { seen.add(w.toLowerCase()); words.push(w); }   // duplicates, any case, are dropped
    if (words.length > pin.MAX_PINS) return `gabriel: at most ${pin.MAX_PINS} doc sets can be pinned. Nothing changed.`;
    const typo = asked.find((w) => !resolve(w) && near(w));
    if (typo) {   // nothing is pinned: the user confirms by typing the corrected command
      const fixed = asked.map((w) => (cmd.add ? '+' : '') + (resolve(w) ? w : near(w) || w)).join(' ');
      return `gabriel: no doc set "${typo}". Did you mean "${near(typo)}"? To pin, type: gabriel use ${fixed}. Nothing changed.`;
    }
    const list: string[] = [];
    for (const w of words) {
      const name = resolve(w);
      if (!name) return `gabriel: no doc set "${w}". Your doc sets: ${names.join(', ')}. Type "gabriel use <name>" with one of them.`;
      if (!list.includes(name)) list.push(name);
    }
    const joined = list.join(', ');
    if (!pin.setPins(home, sid, list)) return noSid;
    return `gabriel: pinned to ${joined}. The map now searches only ${joined} in this session. Type "gabriel use auto" to undo.`;
  } catch (e) { debug('pinNote', e); return null; }   // fail open: the prompt goes on as an ordinary question
}

// The session's pinned sets that still exist in projects.json (a removed set drops out, as in searchAll). [] when none or on error.
function livePins(home: string, sid: string) {
  try {
    const live = new Set(projectsMod.loadProjects().filter((p) => !p.fallback).map((p) => p.name));
    return pinMod.getPins(home, sid).filter((n) => live.has(n));
  } catch { return []; }
}

// "/gabriel <question>" asks for the map in any mode: returns the question ('' when none), or null for any other prompt.
// "/gabriel:<skill>" is not a match: the space or the end must follow "/gabriel".
function askedQuestion(prompt: unknown) {
  const m = typeof prompt === 'string' && prompt.match(/^\s*\/gabriel(?:\s+([\s\S]*))?$/i);
  return m ? (m[1] || '').trim() : null;
}

// True when this session runs the map only on "/gabriel <question>": the session's choice, else projects.json "mode". Fails open (auto).
function isManual(home: string, sid: string) {
  try { return (pinMod.getMode(home, sid) || projectsMod.loadConfig().mode) === 'manual'; } catch { return false; }
}

// Why hook() and contextText() skip a prompt: the reason, or '' when the prompt is searched. Checked in this order.
function skipReason(prompt: string) {
  if (/^\s*\//.test(prompt)) return 'slash command';
  if (prompt.trim().split(/\s+/).length < 4) return 'under 4 words';
  if (history.isAutomated(prompt)) return 'automated prompt';
  return '';
}

// The note for one prompt, as lines: the pinned line, the view, the skipped count, then at most ONE 💡 line.
// The setup hint or tip wins over the pin hint. The pin hint shows only with a view, unpinned and with 2+ doc sets.
// Empty parts are left out; all empty gives ''. skipPrefix goes in front of the skipped count (the no-context note).
const PIN_HINT = '💡 Working in one project? Type "gabriel use <set>" to search only that doc set this session.';
const pinLine = (names: string[]) => `\n📌 pinned: ${names.join(', ')}  ("gabriel use auto" to undo)`;
function buildNote({ view, skipped, hint, pinned = [], manySets, skipPrefix = '' }: { view: string; skipped: number; hint: string; pinned?: string[]; manySets: boolean; skipPrefix?: string }) {   // pinned: the session's doc sets, [] = not pinned
  const lines: string[] = [];
  if (pinned.length) lines.push(pinLine(pinned));
  if (view) lines.push(view);
  if (skipped) lines.push(`${skipPrefix}(${skipped} item${skipped > 1 ? 's' : ''} already in context, not repeated)`);
  const oneHint = hint || (!pinned.length && manySets && view ? PIN_HINT : '');
  if (oneHint) lines.push(oneHint);
  return lines.join('\n');
}

async function hook(host: HostAdapter) {
  try {
    const { prompt, sessionId: sid, cwd, transcriptPath } = host.readInput(fs.readFileSync(0, 'utf8'));
    if (history.isAutomated(prompt)) return;   // a harness or subagent message, not the user's prompt: no map, no note, no history
    // --no-map: close the PreToolUse gate (src/cli/gate.ts); gather() opens it again for an ordinary prompt
    if (process.argv.includes('--no-map')) gateMod.markAsk(sid, '', cwd);
    const pinned = livePins(homeDir(), sid);
    if (pinned.length) pinMod.touchPin(homeDir(), sid);   // a pin used now lasts another 7 days
    const withPin = (note: string) => pinned.length ? pinLine(pinned) + (note ? '\n' + note : '') : note;
    const hintOnly = async () => { // this hook prints nothing for the prompt: print the setup hint alone, if due
      await emit(host.writeOutput({ text: '', note: withPin(noteHint(sid)) }));
    };
    const cmd = pinMod.parsePin(prompt), cmdNote = cmd ? pinNote(cmd, sid) : null;
    if (cmdNote !== null) {   // null: an ordinary prompt (C1b), the normal flow goes on. An error reply also shows the pin line.
      const failed = /^gabriel: (no doc set|at most)/.test(cmdNote);
      return await emit(host.writeOutput({ text: '', note: failed ? withPin(cmdNote) : cmdNote }));
    }
    const asked = askedQuestion(prompt);
    if (asked === null && isManual(homeDir(), sid)) return;   // manual mode: no map and no note until "/gabriel <question>"
    if (asked === '') { await hintOnly(); return; }
    if (asked === null && skipReason(prompt)) { await hintOnly(); return; }
    // --no-map: the map comes through MCP (gabriel_search); "/gabriel <question>" still shows it, since the user asked for it
    const parts = await gather(asked ?? prompt, sid, cwd, { withMap: asked !== null || !process.argv.includes('--no-map'), pinned, asked: asked !== null });
    if (!parts.length) { await hintOnly(); return; }
    const { text: additionalContext, skipped, save } = dedupe(homeDir(), capText(parts.join('\n'), host.maxChars), sid, transcriptPath);
    const hint = noteHint(sid);   // the setup hint first; then the warnings; then one tip per session
    if (!additionalContext) {
      await emit(host.writeOutput({ text: '', note: buildNote({ view: '', skipped, hint, pinned, manySets: false, skipPrefix: '🧭 Brain: ' }) }));
      save();
      return;
    }
    // additionalContext (full text) goes to the model; note is a short, readable view of the same items for the user.
    const manySets = () => { try { return projectsMod.loadProjects().filter((p) => !p.fallback).length > 1; } catch { return false; } };
    await emit(host.writeOutput({ text: additionalContext, note: buildNote({ view: humanize(additionalContext), skipped, hint, pinned, manySets: !pinned.length && manySets() }) }));
    save();
  } catch (e) { debug('hook', e); /* fail open: never block a prompt */ }
}

// For `brain.ts context "<prompt>"`: the same items as the hook, as plain text. Pin commands give their reply. Short prompts and slash commands give ''.
async function contextText(prompt: string, sid: string, host: HostAdapter, transcriptPath = '', cwd = '') {
  const cmd = pinMod.parsePin(prompt), cmdNote = cmd ? pinNote(cmd, sid) : null;
  if (cmdNote !== null) return cmdNote;   // the same pin reply as hook()
  const asked = askedQuestion(prompt);
  if (asked === null && (isManual(homeDir(), sid) || skipReason(prompt))) return '';
  if (asked === '') return '';
  const parts = await gather(asked ?? prompt, sid, cwd);
  if (!parts.length) return '';
  const { text, save } = dedupe(homeDir(), capText(parts.join('\n'), host.maxChars), sid, transcriptPath);
  save();
  return text;
}

// For the pull tools (gabriel_search, `context --project`): the rules and the map for the agent's own query, with item ids.
// No skip rule (the agent asked on purpose) and no history line (a query is not a user prompt).
async function searchText(query: string, { project = '', session = '', cwd = '', dedupe: useDedupe = true }: { project?: string | undefined; session?: string | undefined; cwd?: string | undefined; dedupe?: boolean | undefined } = {}) {
  if (!query.trim()) return 'gabriel: empty query.';
  const started = Date.now();
  const { nodes, pv } = await searchFull(homeDir(), query, { withHistory: false });
  const parts: string[] = [];
  if (nodes.length) parts.push(format(nodes));
  const map = await mapFor(homeDir(), query, pv, started, session, cwd, undefined, { pins: project ? project.split(',').map((p) => p.trim()).filter(Boolean) : undefined, ids: true, asked: true });   // "a,b": the sets of a pinned session
  if (map) parts.push(map);
  if (!parts.length) return `gabriel: nothing found for "${query}".`;
  if (!useDedupe || !session) return parts.join('\n');
  const { text, save } = dedupe(homeDir(), parts.join('\n'), session, '');
  save();
  return text.trim() ? text : 'gabriel: every item for this query is already in context.';
}

// For gabriel_read and `read <id>`: the item in full. A read counts as "used" for learning, like a file read.
function readText(id: string, session = '') {
  const r = mkMod.readItem(homeDir(), id);
  if (r.file && session) try { mkMod.touched(homeDir(), session, r.file); } catch (e) { debug('readText touched', e); }   // no session: no learning ('*' would pick another session's map)
  return r.text;
}

export { build, query, search, searchFull, embedNodes, tokens, capText, skipReason, askedQuestion, driftNote, missNote, noteMiss, isRepoCodeFile, mapFor, contextText, searchText, readText };

// The value after a flag ("--host codex"), or undefined.
function flagValue(name: string) { const i = process.argv.indexOf(name); return i >= 0 ? process.argv[i + 1] : undefined; }

// The prompt, --session and --cwd for `context`: the first word that is not a flag or a flag value.
function contextArgs(argv: string[]) {
  const out = { prompt: '', session: flagValue('--session') || '', cwd: flagValue('--cwd') || '', project: flagValue('--project') || '' }, valued = new Set(['--host', '--session', '--cwd', '--project']);
  for (let i = 3; i < argv.length; i++) {
    const a = argv[i] ?? '';
    if (valued.has(a)) i++;
    else if (!a.startsWith('--') && !out.prompt) out.prompt = a;
  }
  return out;
}

// The CLI modes, in the order usage() lists them. run(ctx) gets { arg, host, home, argv }. Requiring this file runs no mode.
const MODES: Record<string, { args: string; run: (ctx: ModeCtx) => void | Promise<void> }> = {
  'build': {
    args: '[--require-embeddings]',
    run: async ({ home }) => {
      const g = build();
      console.log(`built ${g.nodes.length} nodes, ${g.links.length} links -> ${graphFile(home)}`);
      for (const w of g.graph.warnings) console.log('WARNING ' + w);
      const embed = await getEmbedder(true);
      if (!embed) {
        console.log('embeddings: not available (run /gabriel:setup, or node src/setup.ts, to install the model). Words and synonyms only.');
        if (process.argv.includes('--require-embeddings')) process.exitCode = 3;
      } else {
        const r = await embedNodes(home, g, embed);
        console.log(`embeddings: ${r.total} nodes with ${MODEL} (${r.added} new)`);
        const hr = await history.embedHistory(home, embed, MODEL); // prompts pulled from git on a new machine need their numbers too
        console.log(`history: ${hr.total} prompts with meaning numbers (${hr.added} new)`);
      }
    },
  },
  'query': {
    args: '"<text>"',
    run: async ({ arg, home }) => {
      console.log(format(await search(home, arg || '')));
    },
  },
  'hook': {
    args: '[--host <name>]',
    run: async ({ host }) => {
      await hook(host);
    },
  },
  // plain text for any tool: node brain.ts context "<prompt>" [--host <name>] [--session <id>]
  'context': {
    args: '"<prompt>" [--host <name>] [--session <id>] [--project <name>]',
    run: async ({ host }) => {
      const { prompt, session, cwd, project } = contextArgs(process.argv);
      const text = project ? await searchText(prompt, { project, session, cwd }) : await contextText(prompt, session, host, '', cwd);
      if (text) process.stdout.write(text.endsWith('\n') ? text : text + '\n');
    },
  },
  // one map item in full: node brain.ts read <set>#<id> [--session <id>]
  'read': {
    args: '<set>#<id> [--session <id>]',
    run: ({ arg }) => { console.log(readText(arg ?? '', flagValue('--session') || '')); },
  },
  'refresh': {
    args: '',
    run: async ({ home }) => {
      const embed = await getEmbedder(false);
      if (embed) {
        await embedNodes(home, fresh(home), embed);
        await history.embedHistory(home, embed, MODEL);
      }
      try { graphdb.sync(home, tokens); } catch { /* the keyword graph is optional */ }
    },
  },
  'forget': {
    args: '"<text>"',
    run: ({ arg, home }) => {
      if (!arg) console.log('usage: node brain.ts forget "<text>"');
      else console.log(`forgot ${history.forget(home, arg)} prompt(s)`);
    },
  },
  // rebuild the keyword graph of your prompts if needed, then show the strongest keyword pairs
  'graph': {
    args: '',
    run: ({ home }) => {
      const gdb = graphdb, r = gdb.sync(home, tokens);
      console.log(`${r.prompts} prompts, ${r.keywords} keywords, ${r.edges} links${r.rebuilt ? ' (rebuilt)' : ''} -> ${gdb.dbFile(home)}`);
      for (const e of gdb.top(home)) console.log(`${String(e.w).padStart(4)}  ${txt(e, 'x')} -- ${txt(e, 'y')}`);
    },
  },
  // node brain.ts related "word": linked keywords and the prompts that hold it
  'related': {
    args: '"<word>"',
    run: ({ arg, home }) => {
      const gdb = graphdb;
      gdb.sync(home, tokens);
      const r = gdb.related(home, arg || '', tokens);
      console.log(`${r.word}: in ${r.df} prompt(s)`);
      if (r.neighbours.length) console.log('linked: ' + r.neighbours.map((n) => `${txt(n, 'word')} (${String(n0(n, 'w'))})`).join(', '));
      for (const p of r.prompts) console.log(`- ${txt(p, 't').slice(0, 10)} ${txt(p, 'p').replace(/\s+/g, ' ').slice(0, 140)}`);
    },
  },
  // problems in note headers (valid-until, supersedes) and notes dropped on purpose
  'check': {
    args: '',
    run: ({ home }) => {
      const w = build(home).graph.warnings;
      console.log(w.length ? w.map((x) => 'WARNING ' + x).join('\n') : 'no problems in note headers');
      process.exitCode = w.some((x) => !/dropped/.test(x)) ? 1 : 0;
    },
  },
  // embed the section questions in the project's doc-questions.json into dq.<project>.bin (the question index); --code embeds code-questions.json into dqc.<project>.bin; about a minute
  'build-dq': {
    args: '[--project <name>] [--code]',
    run: async ({ home }) => {
      const bi = process.argv.indexOf('--project'), project = bi >= 0 ? process.argv[bi + 1] ?? '' : mkMod.defaultProject() || '';   // node brain.ts build-dq [--project <name>] [--code]
      const kind = process.argv.includes('--code') ? 'code' : 'doc';
      try { const r = await dqMod.embedAll(home, project, kind); console.log(`${kind} question index: ${r.questions} questions for ${r.sections} sections (${project})`); } catch (e) { console.error('build-dq failed: ' + errMessage(e)); process.exitCode = 1; }
    },
  },
  'learn-dq': {
    args: '[--project <name>] [--min-n 2] [--dry-run] [--undo]',
    run: async ({ home }) => {
      const mk = mkMod, dq = dqMod, project = flagValue('--project') || mk.defaultProject() || '', minN = Number(flagValue('--min-n')) || 2;
      try {
        if (process.argv.includes('--undo')) { await dq.undoLearnedDq(home, project); console.log(`removed learned questions (${project})`); return; }
        const result = await dq.learnDq(home, project, { minN, dryRun: process.argv.includes('--dry-run') });
        const counts: Record<string, number> = {};
        for (const item of result.added) counts[item.kind] = (counts[item.kind] || 0) + 1;
        for (const [kind, count] of Object.entries(counts)) console.log(`${count} ${kind} question(s) added (${project})`);
        const reasons: Record<string, number> = {};
        for (const item of result.skipped) reasons[item.why] = (reasons[item.why] || 0) + 1;
        for (const [why, count] of Object.entries(reasons)) console.log(`${count} skipped: ${why}`);
        if (!result.added.length && !result.skipped.length) console.log(`no questions learned (${project})`);
      } catch (e) { console.error('learn-dq failed: ' + errMessage(e)); process.exitCode = 1; }
    },
  },
  'build-memory': {
    args: '[--project <name>]',
    run: async ({ home }) => {
      const bi = process.argv.indexOf('--project'), project = bi >= 0 ? process.argv[bi + 1] ?? '' : mkMod.defaultProject() || '';
      try { const r = await memoryMod.buildMemory(home, project); console.log(`memory: ${r.prompts} prompts (${project})`); } catch (e) { console.error('build-memory failed: ' + errMessage(e)); process.exitCode = 1; }
    },
  },
  // build a project's map from its docs folder (projects.json); about a minute
  'build-mk': {
    args: '[<project name>|all]',
    run: async ({ arg, home }) => {
      const mk = mkMod, bad = !!arg && arg !== 'all' && !getProject(arg), list = bad ? [] : arg === 'all' ? mk.projectNames() : [arg || mk.defaultProject() || ''];   // node brain.ts build-mk [<project name>|all]
      if (bad) { console.log(`unknown doc set: ${arg}`); process.exitCode = 1; }   // a typo must not build the default set
      for (const [i, project] of list.entries()) {
        if (list.length > 1) console.log(`[${String(i + 1)}/${String(list.length)}] ${getProject(project)?.label ?? project}`);
        try {
          const r = await mk.build(home, { project, log: (m) => { console.log(m); }, progress: (n, total, phase) => { if (n === total || n % 320 === 0) console.log(`meaning numbers, ${phase} ${n}/${total} (${Math.round((100 * n) / total)}%)`); } });
          console.log(`map built in ${(r.ms / 1000).toFixed(1)} s: ${r.code} code neurons, ${r.docs} doc neurons from ${r.files} files${r.skipped ? ` (${r.skipped} skipped: no readable text)` : ''}, ${r.synapses} code synapses, ${r.vectors} meaning numbers, graph @${r.commit.slice(0, 8)}, ${r.docLinked} doc sections linked to code`);
          console.log(`old map merged in: ${r.merged.kept} learned links kept, ${r.merged.dropped} dropped (neuron gone or faded), ${r.merged.sessions} recent session(s) carried over`);
        } catch (e) { console.log('map not built: ' + errMessage(e)); process.exitCode = 1; } finally { try { const lk = path.join(dataDir(home), 'mk.lock'); let held = ''; try { held = fs.readFileSync(lk, 'utf8'); } catch { /* no lock */ } if (held === '' || held === project) fs.rmSync(lk, { force: true }); } catch { /* none */ } }   // the background lock names the doc set it built; an empty (old-style) lock is cleared
      }
    },
  },
  // show a project's map for a text: node brain.ts mk "text" [--no-meaning] [--project <name>]
  'mk': {
    args: '"<text>"',
    run: async ({ arg, home }) => {
      const mk = mkMod;
      let pv: number[] | null = null;
      if (!process.argv.includes('--no-meaning')) { const embed = await getEmbedder(false); if (embed) pv = (await embed([(arg || '').slice(0, 500)]))[0] ?? null; }
      const pi = process.argv.indexOf('--project'), proj = pi >= 0 ? process.argv[pi + 1] : mk.defaultProject(), t0 = Date.now(), res = mk.search(home, arg || '', { pv, ...(proj === undefined ? {} : { project: proj }) });
      console.log(mk.format(res) || '(no map for this text)');
      console.log(`[${Date.now() - t0} ms${res ? `, ${res.seeds} seeds, best ${res.best.toFixed(2)}` : ''}]`);
    },
  },
  // why a prompt got no map, one line per doc set: node brain.ts why "<prompt>" [--session <id>]. Writes nothing: no learning, no session state.
  'why': {
    args: '"<prompt>" [--session <id>]',
    run: async ({ arg, home }) => {
      const prompt = arg || '', skip = skipReason(prompt);
      if (skip) { console.log(`gabriel skips this prompt: ${skip}. No search runs.`); return; }
      const mk = mkMod, session = flagValue('--session') || '', pins = livePins(home, session);
      let pv: number[] | null = null;
      const embed = await getEmbedder(false); if (embed) pv = (await embed([prompt.slice(0, 500)]))[0] ?? null;
      const trace: Trace = {};
      const res = mk.searchAll(home, prompt, { pv, cwd: process.cwd(), session, pins, learn: false, trace });
      const won = res?.project, shownSets = new Set([res?.project, ...(res?.also || []).map((a) => a.project)]);   // the top set, and the extra blocks (pinned sets, a close call)
      const label = (name: string) => getProject(name)?.label || name;
      const noWord = (L: string) => `${L}: no map, no word of this prompt is in these docs`;
      for (const p of projectsMod.loadProjects()) {
        const s = (trace.sets || {})[p.name]; if (!s) continue;
        const L = label(p.name), b = s.best.toFixed(2), gate = s.gate.toFixed(2);
        const lines: Record<string, string> = { 'no-map-file': `${L}: no map file yet. Run /gabriel:setup`, 'old-version': `${L}: map format is old. Run /gabriel:update`,
          'no-words': noWord(L), 'no-seeds': noWord(L), 'below-gate': `${L}: no map, best match ${b} is under the gate ${gate}`, 'nothing-to-show': `${L}: no map, best match ${b} is under the gate ${gate}`,
          error: `${L}: no map, an error stopped the search. Set GABRIEL_DEBUG=1 and read debug.log`, shown: shownSets.has(p.name) ? `${L}: shown (best ${b})` : `${L}: matched (best ${b}), not shown` + (won ? `: ${label(won)} ranked higher` : '') };
        const line = lines[s.reason ?? ''];
        if (line) console.log(line);
      }
      if (pins.length) console.log(`pinned: ${pins.join(', ')}. Only those doc sets are searched. Type "gabriel use auto" to undo.`);
      if (trace.sessionGate) console.log(`session gate: a weak match, and this session had no map of ${label(trace.gated ?? '')} yet.`);
    },
  },
  // one line per project (mk-status all), or the status of the default map
  'mk-status': {
    args: '[all]',
    run: ({ arg, home }) => {
      if (arg === 'all') {
        const mk = mkMod;
        // the first problem of a set and the one command that fixes it (null when the set is healthy)
        const fixFor = (p: string, s: ReturnType<typeof mk.status>, gp: string | null | undefined) => {
          if (gp && !fs.existsSync(gp)) return `/gabriel:add-docs ${p} --code ${path.dirname(path.dirname(gp))} --relink`;
          if (!s.nDoc) return `node src/brain.ts build-mk ${p}`;
          if (s.stale) return '/gabriel:update';
          if (!getProject(p)?.fallback && !fs.existsSync(path.join(paths.privateDir(p), 'eval-cases.json'))) return `node eval/suggest-cases.ts --project ${p}`;
          return null;
        };
        const { statusBlock } = statusMod;
        const names = mk.projectNames();
        const driftSets: Record<string, DriftSet | undefined> = (() => { try { return (JSON.parse(fs.readFileSync(path.join(paths.dataDir(), 'drift.json'), 'utf8')) as { sets?: Record<string, DriftSet> }).sets || {}; } catch { return {}; } })();   // written by the drift mode
        names.forEach((p, i) => {
          const s = mk.status(home, p), gp = mk.graphPathOf(p), P = getProject(p), rp = P?.repo;
          const lines = statusBlock({ label: P?.label ?? p, name: p, s, graphPath: gp, graphExists: !!gp && fs.existsSync(gp), repo: rp, repoExists: !!rp && fs.existsSync(rp), fix: fixFor(p, s, gp), drift: driftSets[p] });
          lines.forEach((l) => { console.log(l); });
          if (i < names.length - 1) console.log('');   // one empty line between doc sets
        });
      } else {
        const s = mkMod.status(home);
        console.log(`map:   ${s.mapCommit ? s.mapCommit.slice(0, 8) : 'none'}${s.built ? ' built ' + new Date(s.built).toISOString().slice(0, 16).replace('T', ' ') : ''}${s.nCode ? `, ${s.nCode} code + ${s.nDoc} doc neurons, ${s.learned} learned link(s)` : ''}`);
        console.log(`graph: ${s.graphCommit ? s.graphCommit.slice(0, 8) : 'unknown'} (graphify-out/graph.json)   .last_update_commit: ${s.lastUpdateCommit ? s.lastUpdateCommit.slice(0, 8) : 'none'}`);
        const same = s.mapCommit && s.graphCommit && s.mapCommit === s.graphCommit;
        console.log(s.stale || !same ? 'STALE: run  node --max-old-space-size=4096 brain.ts build-mk' : 'OK: the map matches the graph and the docs');
        if (s.graphCommit && s.lastUpdateCommit && s.graphCommit !== s.lastUpdateCommit) console.log('NOTE: graph.json commit differs from .last_update_commit (see the Stamp check in the update-docs skill)');
      }
    },
  },
  // the strongest learned links, with their age-faded weight
  'learn-show': {
    args: '',
    run: ({ arg, home }) => {
      const r = mkMod.learnShow(home, Number(arg) || 15);
      console.log(`${r.total} learned link(s)`); for (const l of r.lines) console.log(l);
    },
  },
  'mistakes': {
    args: '[--project <name>] [--min-n <n>] [--forget]',
    run: async ({ home }) => {
      const project = flagValue('--project'), minN = Number(flagValue('--min-n')) || 1;
      if (process.argv.includes('--forget')) {
        const mk = mkMod;
        if (project && !mk.projectNames().includes(project)) { console.log(`unknown doc set: ${project}`); process.exitCode = 1; return; }
        const result = mk.forgetMistakes(home, project);
        for (const name of project ? [project] : mk.projectNames()) {
          try { await dqMod.undoLearnedDq(home, name); }
          catch { console.log(`learned questions removed; run: node src/brain.ts build-dq --project ${name}`); }
        }
        console.log(`forgot ${result.rows} mistake row(s) and ${result.files.length} file(s)`);
        return;
      }
      const rows = mkMod.listMistakes(home, { project, minN, limit: 200 });
      if (!rows.length) { console.log('no mistakes recorded'); return; }
      for (const r of rows) console.log(`${r.n}x  ${new Date(r.t).toISOString().slice(0, 10)}  ${r.kind}  ${r.file}  "${r.prompt.slice(0, 80)}"`);
    },
  },
  // node brain.ts learn-reset [name]: forget what the map learned from use (the docs and graph are untouched); a name limits it to one doc set
  'learn-reset': {
    args: '[name]',
    run: ({ arg, home }) => {
      const mk = mkMod;
      if (arg && !mk.projectNames().includes(arg)) { console.log(`unknown doc set: ${arg}`); process.exitCode = 1; }
      else console.log(`forgot ${mk.learnReset(home, arg || undefined)} learned link(s)`);
    },
  },
  // PostToolUse hook (see settings.json): learn from a file that was just opened or edited
  'touched': {
    args: '[--host <name>]',
    run: ({ host }) => {
      touchedHook(host);
    },
  },
  // PreToolUse hook (Claude Code): the first file search of a project question waits for gabriel_search (src/cli/gate.ts)
  'gate': {
    args: '',
    run: () => {
      let out: Record<string, unknown> | null = null;
      try { out = gateMod.gate(fs.readFileSync(0, 'utf8')); } catch (e) { debug('gate', e); }   // fail open
      if (out) process.stdout.write(JSON.stringify(out));
    },
  },
  // after /gabriel:refresh-docs: record the repo HEAD that the docs now match, in <data>/docs-checked.json
  'docs-checked': {
    args: '<name>',
    run: ({ arg }) => {
      const P = arg ? getProject(arg) : null;
      if (!P) { console.log(`unknown doc set: ${arg || ''}`); process.exitCode = 1; return; }
      if (!P.repo) { console.log(`${arg} has no repo folder. Add one with /gabriel:add-docs ${arg} --repo <folder> --relink`); process.exitCode = 1; return; }
      const h = repoMod.headCommit(P.repo);
      if (!h) { console.log(`${arg}: the repo folder is not a git repo with a commit: ${P.repo}`); process.exitCode = 1; return; }
      const file = path.join(paths.dataDir(), 'docs-checked.json');
      let all: Record<string, unknown> = {};
      try { all = JSON.parse(fs.readFileSync(file, 'utf8')) as Record<string, unknown>; } catch { all = {}; }
      all[arg ?? ''] = { commit: h.commit, t: h.t, at: Date.now() };
      fs.mkdirSync(path.dirname(file), { recursive: true });
      writeAtomic(file, JSON.stringify(all, null, 2) + '\n');
      // the docs are checked now: clear the miss lists so the miss count starts again (*.miss and <sid>.missnote)
      try {
        const seen = path.join(paths.dataDir(), 'seen');
        for (const f of fs.readdirSync(seen)) {
          if (f.endsWith('.miss')) fs.rmSync(path.join(seen, f), { force: true });
          if (f.endsWith('.missnote')) fs.rmSync(path.join(seen, f), { force: true });
        }
      } catch { /* no seen folder yet */ }
      console.log(`docs checked for ${arg} at ${h.commit.slice(0, 7)}`);
    },
  },
  // how far each doc set's code graph is behind its repo HEAD: writes <data>/drift.json (started hourly by refreshMapInBackground)
  'drift': {
    args: '',
    run: ({ home }) => {
      const mk = mkMod, { graphDrift, lastCommitTime, commitsSince } = repoMod, sets: Record<string, Record<string, unknown>> = {}, checked = readDocsChecked();
      for (const p of mk.projectNames()) {
        try {
          const P = getProject(p), g = mk.graphPathOf(p), entry: Record<string, unknown> = {};
          if (!P?.repo) continue;
          const commit = g && fs.existsSync(g) ? mk.status(home, p).graphCommit : null;
          const d = commit ? graphDrift(P.repo, commit, mk.codeFiles(home, p), P.repoBase || '') : null;
          if (d) Object.assign(entry, { commits: d.commits, changed: d.changed });
          const c = checked[p], codeT = lastCommitTime(P.repo);
          if (c && codeT != null) Object.assign(entry, { docsBehindDays: (codeT - c.t) / 86400, commitsSince: commitsSince(P.repo, c.commit) });
          else if (!c) Object.assign(entry, { docsBehindDays: null, neverChecked: true });   // no docs-checked entry yet
          if (Object.keys(entry).length) sets[p] = entry;
        } catch (e) { debug('drift', e); }
      }
      writeAtomic(path.join(paths.dataDir(), 'drift.json'), JSON.stringify({ t: Date.now(), sets }));
    },
  },
  // after a Codex step: node brain.ts touched-files <file>... ; learns from the newest map (any session, last 45 min)
  'touched-files': {
    args: '<file>...',
    run: ({ home }) => {
      const mk = mkMod;
      for (const f of process.argv.slice(3)) { const r = mk.touched(home, '*', path.resolve(f)); console.log(`${f}: ${r.learned ? `learned ${r.learned} (${(r.targets ?? []).join(', ')})` : r.ignored}`); }
    },
  },
};
export { MODES, buildNote };

// The usage line, built from MODES so it cannot go stale.
function usage() {
  return 'usage: node brain.ts ' + Object.keys(MODES).map((name) => `${name} ${MODES[name]?.args ?? ''}`.trim()).join(' | ');
}

export async function main() {
  {
    const [mode, arg] = process.argv.slice(2);
    const host = hosts.get(flagValue('--host') || process.env.GABRIEL_HOST || 'claude');
    paths.setHost(host.name);   // before any path is read: it picks the rules folder and the graph file
    const home = homeDir();
    const entry = mode !== undefined && Object.prototype.hasOwnProperty.call(MODES, mode) ? MODES[mode] ?? null : null;
    if (entry) await entry.run({ arg, host, home, argv: process.argv });
    else console.log(usage());
  }
}

if (import.meta.main) void main().then(() => process.exit()); // onnx keeps threads alive; exit with the code set above
