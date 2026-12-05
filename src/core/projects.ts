// Which doc sets the map knows. From <dataDir>/projects.json (file order is the routing order);
// with no file, one project per folder under <dataDir>/docs/.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { dataDir, projectsFile, privateDir, setsRoot, checkName, defaultRuleFiles } from './paths.ts';
import { isObj, readJson } from '../types/json.ts';
import type { Project } from '../types/domain.ts';
const DEFAULTS: Omit<Project, 'name' | 'chain'> & { chain: { seeds: number; max: number; stem: number } } = { layout: 'auto', graph: null, skipDirs: ['graphify-out', 'node_modules', '.git', 'atlas', '_tools'],
  aliases: [], cwdHints: [], prior: 0, learn: true, fallback: false, sessionGate: false, coreDocs: null, extensions: null,
  codeVec: false,   // opt in: class-name meaning seeds the spread
  chain: { seeds: 4, max: 3, stem: 3 }, repo: null, repoBase: '' };   // extensions: null = every default type; e.g. ["md","json"] (json/yaml are opt-in). chain = the "two links away" step: seeds = top code hits it starts from, max = extra lines, stem = name parts that must match (a higher stem is stricter). repo = the checked code folder (add-docs --repo); repoBase = '' or 'src' (graph paths relative to <repo>/src)
const resolveRoot = (r: unknown) => { const s = typeof r === 'string' ? r : '';
  if (s.startsWith('~')) return path.join(os.homedir(), s.slice(1).replace(/^[\\/]/, ''));
  return path.isAbsolute(s) ? path.resolve(s) : path.join(dataDir(), s); };
// A folder with at least one file (any depth, hidden files not counted). An empty folder such as docs/stack is not a doc set yet.
const hasFiles = (dir: string) => { try { return fs.readdirSync(dir, { recursive: true, withFileTypes: true }).some((e) => e.isFile() && !e.name.startsWith('.')); } catch { return false; } };

interface Config { projects: Project[]; legacyProject: string | null; ruleFiles: string[]; embedModel: string | null; rerankModel: string | null; mode: 'auto' | 'manual' }

// The parsed config. Only these checks are enforced (as before): version, names, duplicates, legacyProject.
// ponytail: the other project fields are the owner's config and are trusted as written (no per-field check), like the JS code; add field checks when a bad config bites.
function parseProjects(j: Record<string, unknown>): Config {
  const seen = new Set<string>();
  const list: unknown[] = Array.isArray(j.projects) ? j.projects : [];
  const projects = list.map((item): Project => {
    const p: Record<string, unknown> = isObj(item) ? item : {};
    const name = String(checkName(p.name)); if (seen.has(name)) throw new Error('duplicate project: ' + name); seen.add(name);
    const env = typeof p.rootEnv === 'string' ? process.env[p.rootEnv] : undefined;
    const root = env || resolveRoot(p.root);   // rootEnv is used raw, like MK_DOCS today
    // Old projects.json files name private/<set>/...; it follows the renamed folder.
    const rankIn = typeof p.rank === 'string' ? p.rank : '';
    const parts = rankIn.split(/[\\/]/);
    const rank = rankIn ? (parts[0] === 'private' ? path.join(setsRoot(), ...parts.slice(1)) : resolveRoot(rankIn)) : path.join(privateDir(name), 'rank.json');
    const own = p as Partial<Project>;   // trusted owner config (see the ponytail note above)
    return { ...DEFAULTS, label: name, ...own, name, root, rank, chain: { ...DEFAULTS.chain, ...(isObj(p.chain) ? own.chain : {}) } };
  });
  const legacyProject = typeof j.legacyProject === 'string' && j.legacyProject ? j.legacyProject : null;   // tag for map rows written before projects existed (owner only)
  if (legacyProject && !seen.has(legacyProject)) throw new Error(`legacyProject ${legacyProject} is not a project`);
  const embedModel = typeof j.embedModel === 'string' && j.embedModel ? j.embedModel : null;   // optional: a tuned meaning model, e.g. "local/gabriel-tuned"
  const rerankModel = typeof j.rerankModel === 'string' && j.rerankModel ? j.rerankModel : null;   // optional: a tuned reranker, e.g. "local/gabriel-rerank"
  const mode = j.mode === 'manual' ? 'manual' : 'auto';   // optional: "manual" = the map runs only on "/gabriel <question>" (a session can switch with "gabriel use auto|manual")
  const ruleFiles = Array.isArray(j.ruleFiles) ? j.ruleFiles.map(String) : defaultRuleFiles();
  return { projects, legacyProject, ruleFiles, embedModel, rerankModel, mode };
}

let cache: Config | undefined, cacheKey: string | undefined;
function loadConfig(): Config {
  const file = projectsFile();
  const st = fs.statSync(file, { throwIfNoEntry: false }); const mtime = st ? st.mtimeMs : 0;   // no throw: a thrown ENOENT is slow on every call
  const key = file + '@' + String(mtime); if (cache && cacheKey === key) return cache;
  let j: Record<string, unknown>;
  if (mtime) {
    const raw = readJson(file);
    if (!isObj(raw) || raw.version !== 1) throw new Error(`projects.json version ${isObj(raw) ? String(raw.version) : 'undefined'} is not supported (expected 1)`);
    j = raw;
  } else {
    const docs = path.join(dataDir(), 'docs');
    j = { projects: fs.existsSync(docs) ? fs.readdirSync(docs, { withFileTypes: true }).filter((e) => e.isDirectory() && hasFiles(path.join(docs, e.name)))
      .map((e) => ({ name: e.name, root: path.join('docs', e.name) })) : [] };
  }
  cache = parseProjects(j); cacheKey = key; return cache;
}
const loadProjects = () => loadConfig().projects;
const getProject = (name: string) => loadProjects().find((p) => p.name === name);
const projectNames = () => loadProjects().map((p) => p.name);
const DEFAULT_EMBED_MODEL = 'Xenova/all-MiniLM-L6-v2';
// The meaning model id: env GABRIEL_EMBED_MODEL first, then projects.json "embedModel", then the default. Never throws.
function embedModel(): string {
  if (process.env.GABRIEL_EMBED_MODEL) return process.env.GABRIEL_EMBED_MODEL;
  try { return loadConfig().embedModel || DEFAULT_EMBED_MODEL; } catch { return DEFAULT_EMBED_MODEL; }
}
// The reranker id: env GABRIEL_RERANK_MODEL first (empty = off), then projects.json "rerankModel", else null. Never throws.
function rerankModel(): string | null {
  if (process.env.GABRIEL_RERANK_MODEL !== undefined) return process.env.GABRIEL_RERANK_MODEL || null;
  try { return loadConfig().rerankModel || null; } catch { return null; }
}
export type { Config };
export { parseProjects, hasFiles, loadConfig, loadProjects, getProject, projectNames, embedModel, DEFAULT_EMBED_MODEL, rerankModel };
