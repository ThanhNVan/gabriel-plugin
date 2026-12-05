// Rules graph: turn ~/.claude rules and memory into graph.json, then score its nodes by words and synonyms (no model needed).
import fs from 'node:fs';
import path from 'node:path';
import * as paths from './paths.ts';
import { loadConfig } from './projects.ts';
import { isObj, readJson } from '../types/json.ts';

const MAX_NODES = 6, MIN_SCORE = 2.5, STALE_DAYS = 30, DECAY = 0.4, MIN_RATIO = 0.35;
const WORD_SCALE = 12, THESAURUS_WEIGHT = 0.5;                       // word score = idf sum / 12; synonyms count half
const STOP = new Set('the and for with that this from have has not are was were you your use used using when what how why into out all any can will but its per via then than also only one two new does did they them there here about after before should would could just very more most some such like make made need needs file run line step write each read work first say edit path word user check'.split(' '));
const GRAPH_VERSION = 4; // bump when the way words are cut changes (STOP, stem, tokens): old graph.json files are then rebuilt
const SECRET = /\b(key|token|secret|password)\b.*[A-Za-z0-9_-]{24,}/i; // a line that looks like it holds a key is never stored

interface RuleNode { id: string; label: string; file: string; section: string; text: string; kind: string; inContext: boolean; stale: boolean; kw: string[]; always: boolean }
interface RuleLink { source: string; target: string; weight: number }
interface RulesGraph {
  directed: boolean; multigraph: boolean;
  graph: { built: number; mtimes: Record<string, number>; expires: number; warnings: string[]; version: number };
  nodes: RuleNode[]; links: RuleLink[];
}
type RankedRule = RuleNode & { score: number };
interface Source { rel: string; abs: string; note: boolean }

const homeDir = paths.rulesHome;
// An explicit other home (used by in-process tests) keeps its own data under <home>/brain/data; otherwise the real data folder.
const dataDir = (home?: string) => (home && path.resolve(home) !== paths.rulesHome()) ? path.join(home, 'brain', 'data') : paths.dataDir();
// Claude keeps graph.json (the owner's data). Other hosts get their own file, so two hosts never overwrite each other.
const graphName = () => (paths.activeHost() === 'claude' ? 'graph.json' : `graph.${paths.activeHost()}.json`);
const graphFile = (home?: string) => path.join(dataDir(home), graphName());
function writeAtomic(file: string, text: string) { // write to a temp name, then rename: a reader never sees half a file
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, text);
  paths.moveIntoPlace(tmp, file);
}
const stem = (w: string) => (w.length > 4 && w.endsWith('s') && !w.endsWith('ss') ? w.slice(0, -1) : w);

function tokens(text: string): Set<string> {
  const t = text.toLowerCase(), out = new Set<string>();
  for (const w of t.split(/[^a-z0-9]+/)) if (w.length >= 3 && !STOP.has(w)) out.add(stem(w));
  for (const w of t.match(/[a-z0-9_.-]{5,}/g) || []) {
    const c = w.replace(/^[-.]+|[-.]+$/g, '');
    if (/[-.]/.test(c)) out.add(c);
  }
  return out;
}
const spans = (text: string) => [...text.matchAll(/`([^`]{2,60})`/g)].map((m) => (m[1] ?? '').toLowerCase().trim());

function sources(home: string): Source[] {
  const list: Source[] = [];
  let files: string[];   // the rule files named in projects.json (fail open: the host's default file only)
  try { files = loadConfig().ruleFiles; } catch { files = paths.defaultRuleFiles(); }
  for (const f of files) if (fs.existsSync(path.join(home, f))) list.push({ rel: f, abs: path.join(home, f), note: false });
  // the plugin's default preferences, only when the user has no preferences.md of their own
  const def = path.join(paths.pluginRoot(), 'defaults', 'preferences.md');
  if (!fs.existsSync(path.join(home, 'preferences.md')) && fs.existsSync(def)) list.push({ rel: 'gabriel/default-preferences.md', abs: def, note: false });
  const proj = path.join(home, 'projects');
  if (fs.existsSync(proj)) {
    for (const p of fs.readdirSync(proj)) {
      const mem = path.join(proj, p, 'memory');
      if (!fs.existsSync(mem)) continue;
      for (const f of fs.readdirSync(mem)) if (f.endsWith('.md') && f !== 'MEMORY.md') list.push({ rel: `memory/${f}`, abs: path.join(mem, f), note: true });
    }
  }
  return list;
}

// Split one markdown file into blocks: a bullet (with its continuation lines) or a paragraph.
function blocks(body: string): { section: string; text: string }[] {
  const out: { section: string; text: string }[] = [];
  let section = '', cur: string | null = null, fence = false;
  const flush = () => { if (cur) out.push({ section, text: cur.replace(/\s+/g, ' ').trim() }); cur = null; };
  for (const line of body.split(/\r?\n/)) {
    if (/^\s*```/.test(line)) { flush(); fence = !fence; continue; }
    if (fence) continue;
    const h = line.match(/^#{1,6}\s+(.*)$/);
    if (h) { flush(); section = (h[1] ?? '').trim(); continue; }
    if (!line.trim()) { flush(); continue; }
    const b = line.match(/^\s*(?:[-*]|\d+\.)\s+(.*)$/);
    if (b) { flush(); cur = b[1] ?? ''; } else if (cur !== null) cur += ' ' + line.trim(); else cur = line.trim();
  }
  flush();
  return out.filter((b) => b.text.length >= 12);
}

// Files the host's always-loaded file (CLAUDE.md, AGENTS.md, ...) pulls in with an "@file" line are loaded every session too, so their rules are already in context.
function importedByContext(home: string): Set<string> {
  const ctx = paths.contextFile();
  if (!ctx) return new Set();
  try { return new Set([...fs.readFileSync(path.join(home, ctx), 'utf8').matchAll(/^@(?:~\/\.claude\/|\.\/)?(\S+\.md)\s*$/gm)].map((m) => m[1] ?? '')); } catch { return new Set(); }
}

function build(home: string = homeDir()): RulesGraph {
  const imported = importedByContext(home);
  const nodes: RuleNode[] = [], built = Date.now(), mtimes: Record<string, number> = {}, replaced = new Map<string, string>(), names = new Set<string>(), warnings: string[] = [];
  let expires = 0; // earliest future valid-until date: after it the graph must be rebuilt
  for (const s of sources(home)) {
    const stat = fs.statSync(s.abs);
    mtimes[s.abs] = stat.mtimeMs;
    let raw = fs.readFileSync(s.abs, 'utf8'), name = '', type = '';
    const fm = raw.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
    if (fm) {
      const head = fm[1] ?? '';
      name = head.match(/^name:\s*(.+)$/m)?.[1] || '';
      type = head.match(/^\s*type:\s*(\w+)/m)?.[1] || '';
      raw = raw.slice(fm[0].length);
      // optional header lines: "valid-until: YYYY-MM-DD" drops the note after that day; "supersedes: <note name>" drops the older note
      names.add(name.trim());
      const rawUntil = (head.match(/^\s*valid-until:\s*(.+)$/m)?.[1] || '').replace(/['"]/g, '').trim();
      const ms = /^\d{4}-\d{2}-\d{2}$/.test(rawUntil) ? Date.parse(rawUntil) : NaN;
      const until = !Number.isNaN(ms) && new Date(ms).toISOString().slice(0, 10) === rawUntil ? ms + 86400000 : NaN; // 2026-02-31 would silently become 3 March
      if (rawUntil && Number.isNaN(until)) warnings.push(`${s.rel}: valid-until "${rawUntil}" is not a real date like 2026-12-31, so the note stays active`);
      if (until <= built) { warnings.push(`${s.rel}: dropped, valid-until ${rawUntil} has passed`); continue; } // an expired note replaces nothing
      if (until > built) expires = expires ? Math.min(expires, until) : until;
      for (const m of head.matchAll(/^\s*supersedes:\s*(.+)$/gm)) replaced.set((m[1] ?? '').replace(/['"]/g, '').trim(), s.rel);
    }
    const kind = s.note ? (type === 'feedback' ? 'procedural' : 'semantic') : 'procedural';
    const stale = s.note && (built - stat.mtimeMs) / 86400000 > STALE_DAYS;
    for (const b of blocks(raw)) {
      if (SECRET.test(b.text)) continue;
      const section = s.note ? name.trim() : b.section;
      nodes.push({
        id: `${s.rel}#${nodes.length}`, label: b.text.slice(0, 60), file: s.rel, section, text: b.text, kind,
        inContext: s.rel === paths.contextFile() || imported.has(s.rel), stale,
        kw: [...new Set([...tokens(b.text), ...spans(b.text)])],
        always: !s.note && /^always\b/i.test(b.section),   // "## Always" lines go out on every prompt
      });
    }
  }
  for (const [n, by] of replaced) if (!names.has(n)) warnings.push(`${by}: supersedes "${n}" matches no note name, so nothing was dropped`);
  if (replaced.size) for (let i = nodes.length - 1; i >= 0; i--) { const n = nodes[i]; if (n && n.file.startsWith('memory/') && replaced.has(n.section)) nodes.splice(i, 1); }
  const links: RuleLink[] = [], seen = new Set<string>();
  const link = (a: string, b: string, weight: number) => { const k = a < b ? a + '|' + b : b + '|' + a; if (a !== b && !seen.has(k)) { seen.add(k); links.push({ source: a, target: b, weight }); } };
  const bySection = new Map<string, RuleNode[]>();
  for (const n of nodes) { const k = n.file + '::' + n.section; const g = bySection.get(k); if (g) g.push(n); else bySection.set(k, [n]); }
  for (const group of bySection.values()) if (group.length <= 12) for (const a of group) for (const b of group) link(a.id, b.id, 0.5);
  for (const n of nodes) for (const m of n.text.matchAll(/\[\[([^\]]+)\]\]/g)) for (const t of nodes) if (t.file.startsWith('memory/') && t.section === (m[1] ?? '').trim()) link(n.id, t.id, 1);
  const byCode = new Map<string, string[]>();
  for (const n of nodes) for (const c of new Set(spans(n.text))) { const ids = byCode.get(c); if (ids) ids.push(n.id); else byCode.set(c, [n.id]); }
  for (const ids of byCode.values()) if (ids.length >= 2 && ids.length <= 6) for (const a of ids) for (const b of ids) link(a, b, 0.8);

  const graph: RulesGraph = { directed: false, multigraph: false, graph: { built, mtimes, expires, warnings, version: GRAPH_VERSION }, nodes, links };
  try { writeAtomic(graphFile(home), JSON.stringify(graph)); }
  catch { /* another session is writing the same file right now: use the graph we hold in memory */ }
  return graph;
}

function fresh(home: string): RulesGraph { // missing, half-written or out-of-date graph.json: rebuild it, never fail
  try {
    const g = readJson(graphFile(home));
    const now = sources(home);
    if (isObj(g) && Array.isArray(g.nodes) && isObj(g.graph) && isObj(g.graph.mtimes) && g.graph.version === GRAPH_VERSION) {
      const meta = g.graph, mtimes = g.graph.mtimes;
      const expires = typeof meta.expires === 'number' ? meta.expires : 0;
      // ponytail: graph.json is gabriel's own file; only the fields read here are checked
      if (!(expires && Date.now() > expires) && now.length === Object.keys(mtimes).length && now.every((s) => mtimes[s.abs] === fs.statSync(s.abs).mtimeMs)) return g as unknown as RulesGraph;
    }
  } catch { /* fall through to a rebuild */ }
  return build(home);
}

// ---- words and synonyms ----
// Your own words, kept out of git: <dataDir>/sets/thesaurus.local.json, same shape as thesaurus.json plus "add":
//   {"add": {"<a word already in a group>": ["extra", ...]}, "groups": [["a", "b"], ...]}
// "add" appends each extra word to the first group that holds the key word; "groups" appends whole groups.
const norm = (w: unknown) => stem(String(w).toLowerCase());
function addPrivateThesaurus(groups: string[][]) {
  let j: unknown; try { j = readJson(path.join(paths.setsRoot(), 'thesaurus.local.json')); } catch { return; }
  if (!isObj(j)) return;
  for (const [key, extra] of Object.entries(isObj(j.add) ? j.add : {})) {
    const g = groups.find((x) => x.includes(norm(key)));
    if (g && Array.isArray(extra)) for (const w of extra as unknown[]) g.push(norm(w));
  }
  for (const g of Array.isArray(j.groups) ? (j.groups as unknown[]) : []) if (Array.isArray(g)) groups.push((g as unknown[]).map(norm));
}
// thesaurus.json: { groups: [[word, ...], ...] }. A broken shape throws, and loadThesaurus() then uses no synonyms.
function parseThesaurus(v: unknown): string[][] {
  if (!isObj(v) || !Array.isArray(v.groups)) throw new Error('thesaurus.json: no groups list');
  return (v.groups as unknown[]).map((g) => { if (!Array.isArray(g)) throw new Error('thesaurus.json: a group is not a list'); return (g as unknown[]).map(norm); });
}
let thesaurusCache: string[][] | undefined;
function loadThesaurus(): string[][] { // groups of near-equal words, stemmed like the keywords. Missing or broken file = no synonyms.
  if (!thesaurusCache) {
    let groups: string[][];
    try { groups = parseThesaurus(readJson(path.join(import.meta.dirname, 'thesaurus.json'))); }
    catch { groups = []; }
    try { addPrivateThesaurus(groups); } catch { /* the private file is optional */ }
    thesaurusCache = groups;
  }
  return thesaurusCache;
}

function expand(q: Set<string>, groups: string[][]) { // prompt words at weight 1, their synonyms at THESAURUS_WEIGHT
  const m = new Map<string, number>([...q].map((t) => [t, 1]));
  for (const g of groups) if (g.some((t) => q.has(t))) for (const t of g) if (!m.has(t)) m.set(t, THESAURUS_WEIGHT);
  return m;
}

function wordScores(g: RulesGraph, text: string, groups: string[][]): Map<string, number> {
  const q = tokens(text), score = new Map<string, number>();
  if (!q.size) return score;
  const qw = expand(q, groups), N = g.nodes.length, df = new Map<string, number>();
  for (const n of g.nodes) for (const k of n.kw) df.set(k, (df.get(k) || 0) + 1);
  const idf = (k: string) => Math.log(1 + N / (df.get(k) || 1));
  for (const n of g.nodes) {
    let s = 0, c = 0, strong = false;
    for (const k of n.kw) {
      const w = qw.get(k);
      if (!w) continue;
      const i = idf(k);
      s += i * w; c++;
      if (w === 1 && k.length >= 8 && /[-.]/.test(k) && i >= 3) strong = true;
    }
    // long notes match more words by chance, so a short exact rule must not lose to them: shrink the score of notes over 8 keywords
    if ((c >= 2 && s >= MIN_SCORE) || strong) score.set(n.id, s / WORD_SCALE / Math.sqrt(Math.max(n.kw.length, 8) / 8));
  }
  return score;
}

// Spread to linked neighbours, drop inContext nodes, cut the weak tail, cap the count.
function rank(g: RulesGraph, score: Map<string, number>): RankedRule[] {
  const adj = new Map<string, [string, number][]>();
  const push = (k: string, v: [string, number]) => { const l = adj.get(k); if (l) l.push(v); else adj.set(k, [v]); };
  for (const l of g.links) { push(l.source, [l.target, l.weight]); push(l.target, [l.source, l.weight]); }
  const total = new Map(score);
  for (const [id, s] of score) for (const [nb, w] of adj.get(id) || []) if (!score.has(nb)) total.set(nb, Math.max(total.get(nb) || 0, s * w * DECAY));
  const byId = new Map(g.nodes.map((n) => [n.id, n]));
  const ranked = [...total].flatMap(([id, s]) => { const n = byId.get(id); return n ? [{ ...n, score: s }] : []; }).filter((n) => !n.inContext && !n.always).sort((a, b) => b.score - a.score);
  const always = g.nodes.filter((n) => n.always && !n.inContext).map((n) => ({ ...n, score: 0 }));
  const top = ranked[0]?.score ?? 0;
  return [...always, ...ranked.filter((n) => n.score >= top * MIN_RATIO).slice(0, MAX_NODES)]; // drop weak tail: noise costs tokens
}

function query(home: string, text: string, opts: { thesaurus?: string[][] } = {}): RankedRule[] { // words + synonyms only, no model
  const g = fresh(home);
  return rank(g, wordScores(g, text, opts.thesaurus || loadThesaurus()));
}

export type { RuleNode, RuleLink, RulesGraph, RankedRule };
export { homeDir, graphFile, dataDir, writeAtomic, tokens, build, fresh, loadThesaurus, wordScores, rank, query };
