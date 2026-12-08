// Shared constants, project helpers and word helpers of the project map (src/map/mk.ts is the public facade).
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { dataDir, tokens } from '../core/rules.ts';
import { loadConfig, loadProjects, getProject, projectNames } from '../core/projects.ts';

const DB_VERSION = 7;     // 2 = stable node keys + learning tables; 3 = plural stems (ies -> y) and heading words ('#word') in the word index; 6 = class-name text has folders; 7 = handler table
const READ_WAIT_MS = 1500;
// R01, findings #8: wait briefly for a map writer without blocking the prompt.
function openRead(file: string, deadline?: number): DatabaseSync {
  const wait = deadline ? Math.max(0, Math.min(deadline - Date.now(), READ_WAIT_MS)) : READ_WAIT_MS;
  const db = new (sqlite())(file, { readOnly: true, timeout: wait });
  db.exec(`PRAGMA busy_timeout = ${wait}`);
  return db;
}
const DECAY = 0.55, ROUNDS = 3, FRONTIER = 300, HUB = 600;     // spreading: damping per step, steps, neurons kept per step, a neuron with more links only receives
const SEED_DOCS = 30, SEED_CODE = 30, SEED_HUB = 800;          // seeds kept per layer; code nodes with more links than SEED_HUB are never seeds
// codeVec seeds: best of 9 settings on the tune half (2026-11-28): exact 17->19/33, chain 22->24/35, scenario 20->22/51
const CODE_VEC_FLOOR = 0.4, CODE_VEC_SPAN = 0.1, CODE_VEC_MAX = 6, CODE_Q_WEIGHT = 0.9;   // CODE_Q_WEIGHT: weight of a code question's meaning (dqc index) vs the class-name row; 0.9 best of 0/0.8/0.9/1.0/1.2 on the tune half (2026-11-29)
const CODE_NAMES = ['activation', 'shown code', 'meaning neighbour', 'name meaning', 'label word overlap', 'path word overlap', 'log degree', 'named in shown doc', 'code question match', 'learned push', 'cross-encoder', 'cross-encoder rank', 'asked type match'];
const NAMES = ['activation', 'words', 'heading words', 'meaning', 'heading meaning', 'word coverage', 'heading coverage', 'file size', 'first chunk of file', 'depth', 'meaning vs best', 'heading meaning vs best', 'coverage vs best', 'findings or backlog doc', 'non-developer or README', 'best meaning in section', 'query share of chunk', 'file best meaning vs best', 'file word share', 'problem question and findings doc', 'core doc', 'question meaning', 'question meaning vs best'];
const NN_GAP = 3;
const MIN_SCORE = 2.5, WORD_SCALE = 12, THESAURUS_WEIGHT = 0.5; // same word scoring as rules.ts
const SIM_FLOOR = 0.2, SIM_SPAN = 0.35, SIM_GATE = 0.3;         // meaning score of a doc chunk, same calibration as brain.ts
const HEAD_GATE = 0.52;   // a question this close in meaning to a section title passes the gate on its own
const ROUTE_NAMED = 1.2;   // see searchAll
const ALSO_CLOSE = 0.4, FALLBACK_IF_WEAKER_THAN = 1.6, ALSO_CHARS = 1100;   // a second project block when its score is within 0.4 of the best; the fallback docs are only asked when the project's own best is under 1.6
const FALLBACK_FIRST = 0.8;
const FALLBACK_GATE = 1.7, FALLBACK_MARGIN = 0.3, FALLBACK_PROBE_ALONE = 0.5, FALLBACK_PROBE_WITH_PROJECT = 1.0;   // general docs: their own stricter gate (positives: median 2.35, 10th percentile 1.75; unrelated prompts: median 0.67, 90th percentile 1.10), the lead needed over a project, and the words-only look that decides whether the full tech search runs
const CODE_SIM = 0.55;  // a class name must be this close in meaning to the question to be added
const CODE_K = 2;       // at most this many class names (closest in meaning first) are added to the code list
const MAX_DOCS = 6, MAX_CODE = 6, MAX_CHARS = 2200, DOC_CHARS = 210, GATE = 0.65, CODE_KEEP = 2;
const POOL = 50;   // candidate pool size for the code reranker (search opts.pool)
const POOL_NEAR = 20;   // pool slots for the closest class names by meaning (no score cut)
// Learning from use: opening or editing a file soon after a map was shown strengthens the links from that prompt's strongest seeds to the file's main types.
// Bounded on purpose: a link saturates at LEARN_MAX (a full link counts like one full graph edge), fades with a half-life, needs several confirmations to show, and is never used to start a search or pass the gate.
const LEARN_RATE = 0.2, LEARN_MAX = 1, LEARN_GAIN = 1, LEARN_PRUNE = 0.02, LEARN_MIN_N = 2, LEARN_CAP = 0.45, HALF_LIFE_DAYS = 45, LEARN_WINDOW_MS = 45 * 60000, LEARN_SEEDS = 8, LEARN_TARGETS = 3;
const GENERIC = new Set('Empty Task CancellationToken IEnumerable DateTime Guid List Dictionary String Int32 Result IRequest IRequestHandler Unit Component Object Json Action Func Exception Boolean Nullable Type Tuple'.split(' '));
const CLASS_NAME = /^[A-Za-z][A-Za-z0-9]{4,}$/;   // a class name (the old vecc rows); function and method names are also embedded, but only classes are shown
const NB_CODE = 3, NB_PER = 4, NB_CHARS = 900;   // map output: neighbors shown for the top 3 code hits, 4 each
const CHAIN_VERBS = new Set(['Set', 'Get', 'Create', 'Update', 'Delete', 'Add', 'Remove', 'On']);
const CHAIN_ROLES = new Set(['Command', 'Query', 'Request', 'Handler', 'Dto', 'Event', 'Notification', 'Message', 'Service', 'Repository', 'Result']);   // trailing role words are not the stem (VesselPurgeCommandHandler -> Vessel%Purge, which also finds OnVesselPurged)
const CHAIN_DEFAULT = { seeds: 4, max: 3, stem: 3 };   // seeds 4: 11/12 on eval-cases-chain.json vs 10/12 with 3; main gate unchanged (523/569, quiet 30/31), 2026-11-14   // fallback for the "two links away" step (seeds, max, stem); the real values come from the project's chain setting in projects.ts, or opts.chain. Clamped in search().
// a setting that is not a finite number falls back to its default; the rest is clamped into its range
const chainNum = (v: unknown, d: number, lo: number, hi: number) => typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, Math.round(v))) : d;
const HANDLER_REL = new Set(['handled_by', 'sends_to_handler', 'dapr_to_handler']);   // graph links from a sender or event to its handler
const REL = { calls: 1, implements: 1, inherits: 1, extends: 1, dispatches_to: 1, rationale_for: 0.8, conceptually_related_to: 0.6, semantically_similar_to: 0.6, method: 0.7, defines: 0.6, contains: 0.5, references: 0.3, imports: 0.2, imports_from: 0.2, re_exports: 0.2, handled_by: 1, publishes_event: 1, raises_event: 1, sends_to_handler: 1, publishes_to_handler: 1, implemented_by: 1, http_route: 1, template_calls: 1, template_uses: 1, uses_dbset: 1 };

// Projects come from projects.ts (file order = routing order). A search looks at one project only, so a new project cannot disturb the answers of the others.
// the default project: the one with a routing prior, else the first that is not a fallback
const defaultProject = () => { const ps = loadProjects(); return (ps.find((p) => (p.prior ?? 0) > 0) || ps.find((p) => !p.fallback) || ps[0])?.name; };
const docsRoot = (project: string | undefined = defaultProject()): string => { const p = project === undefined ? undefined : getProject(project); if (!p) throw new Error('unknown project: ' + String(project)); return p.root ?? ''; };   // ponytail: a project without root gives '' (parseProjects always sets one)
const graphPathOf = (project: string) => { const P = getProject(project); return P?.graph ? (path.isAbsolute(P.graph) ? P.graph : path.join(docsRoot(project), P.graph)) : null; };   // an absolute graph path stays as it is (a copied doc root, as in the tune run, keeps it)   // the project's code graph file (null when it sets none); build() and status use the same rule
const legacyProject = () => loadConfig().legacyProject;
const isFallback = (project: string) => !!getProject(project)?.fallback;   // the general docs: answer only when no project does
const dbFile = (home?: string) => path.join(dataDir(home), 'mk.db');   // one file for all projects; every row carries its project
const f32 = (b: Uint8Array): Float32Array => (b.byteOffset % 4 === 0 ? new Float32Array(b.buffer, b.byteOffset, b.byteLength / 4) : new Float32Array(new Uint8Array(b).buffer));   // meaning numbers read in place (a copy only when the bytes are not aligned): the scan covers every chunk of a project
// sum of a[off + i] * b[i] for i < len (len: b.length by default), added in index order like the old inline loops
const dot = (a: ArrayLike<number>, b: ArrayLike<number>, off = 0, len = b.length) => { let s = 0; for (let i = 0; i < len; i++) s += (a[off + i] as number) * (b[i] as number); return s; };   // ponytail: an index past the end gives NaN, as the JS loops did
const sqlite = () => DatabaseSync;       // loaded here so a missing module never breaks the hook

// ---- words ----
const camel = (s: string) => s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2');
const nameCore = (label: string) => label.replace(/^\./, '').replace(/\(\)$/, '');   // .collect_metrics() -> collect_metrics
// The root of a word, so that forms of one word meet: generated and generator -> generat, sends and sender -> send. Cut up to two endings, drop a doubled end letter and a final e.
function rootOf(w: string): string {
  let r = w;
  for (let pass = 0; pass < 2; pass++) {
    const s = ['ing', 'ers', 'ors', 'ed', 'er', 'or'].find((x) => r.endsWith(x) && r.length - x.length >= 4);
    if (!s) break;
    r = r.slice(0, -s.length);
  }
  const s = ['ation', 'ion'].find((x) => r.endsWith(x) && r.length - x.length >= 4);
  if (s) r = r.slice(0, -s.length);
  if (/([b-df-hj-np-tv-z])\1$/.test(r) && r.length > 4) r = r.slice(0, -1);
  return r.length > 4 && r.endsWith('e') ? r.slice(0, -1) : r;
}
function words(text: string): Set<string> { // normal words, plus the pieces of identifiers: IhmEventTask -> ihmeventtask, ihm, event, task
  const out = tokens(text);
  for (const w of tokens(camel(text))) out.add(w);
  for (const w of [...out]) if (w.length > 5 && w.endsWith('ie')) out.add(w.slice(0, -2) + 'y'); // repositories -> (stemmed) repositorie -> repository
  return out;
}
// word families, for the code-name pass: sends, sender and send are one family; generated and generator are one family
const CODE_SYN = [['update', 'change', 'edit', 'modify'], ['create', 'add', 'new', 'insert'], ['delete', 'remove', 'drop'], ['store', 'save', 'persist', 'keep'], ['get', 'fetch', 'load', 'read'], ['find', 'search', 'lookup'], ['hold', 'collect', 'gather', 'accumulate']];
const CODE_FILLER = new Set(['class', 'type', 'object', 'thing', 'item', 'one']);   // words of a question that never help to find a class name
let canonCache: Map<string, string> | undefined;
const canon = () => canonCache ||= new Map(CODE_SYN.flatMap((g) => g.map((w) => [rootOf(w), rootOf(g[0] ?? w)])));
const familyOf = (w: string): string => { const r = rootOf(w.length === 4 && w.endsWith('s') && !/(ss|us|is)$/.test(w) ? w.slice(0, -1) : w); return canon().get(r) || r; };
const families = (text: string, skip?: Set<string> | null) => { const out = new Set<string>(); for (const w of words(text)) if (w.length >= 3 && /^[a-z]+$/.test(w) && !(skip && skip.has(w))) out.add(familyOf(w)); return out; };
// words that mean nearly the same in this codebase and its docs (only the map uses them; the rules brain keeps its own list)
const MK_SYNONYMS = [['manual', 'manually', 'hand', 'handmade'], ['store', 'storage', 'persist', 'saved', 'kept'], ['working', 'healthy', 'strong', 'shape'], ['base', 'root', 'parent', 'inherit', 'super'],
  ['style', 'convention', 'format', 'lint'], ['disagree', 'drift', 'mismatch', 'differ', 'contradict', 'inconsistent'], ['authorization', 'authorisation', 'permission', 'access', 'rights'],
  ['frontend', 'front', 'ui', 'angular', 'spa'], ['sidecar', 'dapr'], ['install', 'prerequisite', 'requirement', 'setup'], ['start', 'run', 'launch', 'boot'], ['event', 'message', 'notification'],
  ['log', 'trace', 'observability', 'telemetry'], ['fail', 'broken', 'error', 'crash', 'wrong'], ['cors', 'origin'], ['health', 'alive', 'liveness', 'heartbeat'], ['outbox', 'bus']];
const coreRe = new Map<string | null | undefined, RegExp | null>();   // per project: the broad docs that a general question usually wants (coreDocs in projects.json)
const coreDoc = (project: string) => { const s = getProject(project)?.coreDocs; if (!coreRe.has(s)) coreRe.set(s, s ? new RegExp(s) : null); return coreRe.get(s); };
const META_Q = new Set(['disagree', 'drift', 'mismatch', 'differ', 'contradict', 'bug', 'finding', 'unfixed', 'broken', 'problem', 'improve', 'suggestion', 'gap', 'wrong', 'outdated', 'stale'].map(familyOf));
let mkSynCache: string[][] | undefined;
const mkSynonyms = () => (mkSynCache ||= MK_SYNONYMS.map((g) => g.map((w) => [...tokens(w)][0]).filter((w): w is string => !!w)));
function minedGroups(db: DatabaseSync, project: string): string[][] {
  try {
    const row = db.prepare("SELECT v FROM meta WHERE k = 'synonyms' AND project = ?").get(project);
    const value: unknown = JSON.parse(typeof row?.v === 'string' ? row.v : '[]');
    return Array.isArray(value) && value.every((g) => Array.isArray(g) && g.every((w) => typeof w === 'string')) ? value : [];
  } catch { return []; }
}

export { DB_VERSION, openRead, DECAY, ROUNDS, FRONTIER, HUB, SEED_DOCS, SEED_CODE, SEED_HUB, CODE_VEC_FLOOR, CODE_VEC_SPAN, CODE_VEC_MAX, CODE_Q_WEIGHT, CODE_NAMES, NAMES, NN_GAP, MIN_SCORE, WORD_SCALE, THESAURUS_WEIGHT, SIM_FLOOR, SIM_SPAN, SIM_GATE, HEAD_GATE, ROUTE_NAMED, ALSO_CLOSE, FALLBACK_IF_WEAKER_THAN, ALSO_CHARS, FALLBACK_FIRST, FALLBACK_GATE, FALLBACK_MARGIN, FALLBACK_PROBE_ALONE, FALLBACK_PROBE_WITH_PROJECT, CODE_SIM, CODE_K, MAX_DOCS, MAX_CODE, MAX_CHARS, DOC_CHARS, GATE, CODE_KEEP, POOL, POOL_NEAR, LEARN_RATE, LEARN_MAX, LEARN_GAIN, LEARN_PRUNE, LEARN_MIN_N, LEARN_CAP, HALF_LIFE_DAYS, LEARN_WINDOW_MS, LEARN_SEEDS, LEARN_TARGETS, GENERIC, CLASS_NAME, NB_CODE, NB_PER, NB_CHARS, CHAIN_VERBS, CHAIN_ROLES, CHAIN_DEFAULT, chainNum, HANDLER_REL, REL, defaultProject, docsRoot, graphPathOf, legacyProject, isFallback, dbFile, f32, dot, sqlite, camel, nameCore, words, CODE_FILLER, families, coreDoc, META_Q, mkSynonyms, minedGroups, projectNames };
