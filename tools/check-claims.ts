// Claim checker: backticked paths, function names, constants and flags in docs must exist in the code. Prints file:line per hit.
import fs from 'node:fs';
import path from 'node:path';
import { CODE_EXTS, UNCHECKED_EXTS, listRepoFiles } from '../src/map/repo-files.ts';
import { errMessage } from '../src/types/json.ts';

type Index = { code: string; definitions: Set<string>; flags: string; files: string[]; unchecked: string[]; ignore: string[] };

const SKIP_DIRS = new Set(['node_modules', '.git', 'graphify-out']);
const PATH_EXT = /\.[A-Za-z]{1,5}$/;
const FUNC = /^([A-Za-z_][\w.]*)\(\)$/;
const CONST = /^[A-Z][A-Z0-9]*(?:_[A-Z0-9]+)+$/;
const FLAG = /^--[A-Za-z][\w-]*$/;

function walk(dir: string, pick: (name: string) => boolean): string[] {
  let entries: fs.Dirent[];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return []; }
  return entries.flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return SKIP_DIRS.has(e.name) ? [] : walk(full, pick);
    return e.isFile() && pick(e.name) ? [full] : [];
  }).sort();
}

function readText(file: string) {
  try { return fs.readFileSync(file, 'utf8'); } catch { return ''; }
}

// Extract names declared in the supported source languages.
function definedNames(file: string, text: string) {
  const ext = path.extname(file).toLowerCase();
  const names = new Set<string>();
  const add = (pattern: RegExp) => { for (const m of text.matchAll(pattern)) names.add(m[1] ?? ''); };
  if (['.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.vue'].includes(ext)) {
    add(/^\s*(?:export\s+)?(?:default\s+)?(?:async\s+)?function\s+([A-Za-z_$][\w$]*)\s*(?:<[^(\n]*?>)?\s*\(/gm);   // <[^(\n]*?>: TS type parameters
    add(/^\s*(?:export\s+)?(?:const|let|var)\s+([A-Za-z_$][\w$]*)\s*=\s*(?:async\s*)?(?:<[^(\n]*?>\s*)?(?:\(|function\b)/gm);
    add(/^\s*(?:async\s+)?(?:static\s+)?(?:get\s+|set\s+)?(?:public\s+|private\s+|protected\s+)?([A-Za-z_$][\w$]*)\s*(?:<[^(\n]*?>)?\s*\([^\n]*\)\s*(?::[^\n{]*)?\{/gm);   // (?::[^\n{]*)?: a TS return type
    add(/\bclass\s+([A-Za-z_$][\w$]*)\b/g);
    add(/^\s*([A-Za-z_$][\w$]*)\s*:\s*(?:async\s*)?(?:\(|function\b)/gm);
    add(/\bexports\.([A-Za-z_$][\w$]*)\s*=/g);
  } else if (ext === '.py') {
    add(/^\s*(?:async\s+)?def\s+([A-Za-z_]\w*)\s*\(/gm); add(/^\s*class\s+([A-Za-z_]\w*)\b/gm);
  } else if (['.cs', '.java', '.kt'].includes(ext)) {
    add(/^\s*(?:(?:public|private|protected|internal|static|final|abstract|async|override|virtual|synchronized|native|strictfp|open|suspend|inline|operator|tailrec|external|fun|void|\w+(?:<[^>]+>)?(?:\[\])?)\s+)+([A-Za-z_]\w*)\s*\([^\n]*\)\s*(?:\{|=>|$)/gm);
    add(/\b(?:class|interface|record|enum|struct)\s+([A-Za-z_]\w*)\b/g);
    add(/^\s*fun\s+([A-Za-z_]\w*)\s*\(/gm);
  } else if (ext === '.php') {
    add(/\b(?:public\s+|private\s+|protected\s+|static\s+|abstract\s+|final\s+)*function\s+([A-Za-z_]\w*)\s*\(/g);
    add(/\b(?:class|interface|trait)\s+([A-Za-z_]\w*)\b/g);
  } else if (ext === '.go') {
    add(/^\s*func\s+(?:\([^\n)]*\)\s*)?([A-Za-z_]\w*)\s*\(/gm);
  } else if (ext === '.rb') {
    add(/^\s*def\s+(?:self\.)?([A-Za-z_]\w*)\b/gm); add(/\bclass\s+([A-Za-z_]\w*)\b/g);
  } else if (ext === '.sql') {
    add(/^\s*create\s+(?:or\s+replace\s+)?(?:procedure|function|view|table)\s+(?:[\w$]+\.)?([\w$]+)/gim);
  }
  return names;
}

// Build code text and declared names from tracked files, or the fallback walk.
function buildIndex(repo: string) {
  const repoFiles = listRepoFiles(repo);
  const sourceFiles = repoFiles.filter((f) => CODE_EXTS.has(path.extname(f).toLowerCase()));
  const texts = sourceFiles.map((file) => ({ file, text: readText(file) }));
  const code = texts.map((x) => x.text).join('\n');
  const definitions = new Set(texts.flatMap((x) => [...definedNames(x.file, x.text)]));
  const skills = walk(path.join(repo, 'skills'), (n) => n === 'SKILL.md').map(readText).join('\n');
  const files = walkAll(repo).map((f) => '/' + path.relative(repo, f).split(path.sep).join('/'));
  const counts = new Map<string, number>();
  for (const f of repoFiles) {
    const ext = path.extname(f).toLowerCase();
    if (UNCHECKED_EXTS.has(ext)) counts.set(ext, (counts.get(ext) || 0) + 1);
  }
  return { code, definitions, flags: code + '\n' + skills, files, unchecked: [...counts].sort(([a], [b]) => a.localeCompare(b)).map(([ext, n]) => `unchecked: ${ext} (${n} files)`) };
}

// Every file in the repo (graphify-out included, so graph report paths count), for short-path matches.
function walkAll(dir: string): string[] {
  let entries: fs.Dirent[];
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return []; }
  return entries.flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return e.name === 'node_modules' || e.name === '.git' ? [] : walkAll(full);
    return e.isFile() ? [full] : [];
  });
}

// Paths that live outside the repo on purpose: the home folder, env vars, and gabriel's data folder.
const OUTSIDE = /^(~|\$|%|[A-Za-z]:)|^(private|history|seen|models|docs\/stack)\//;

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const seen = new Map<string, boolean>();
// A word is found when it is not glued to letters, digits or underscores (flags also allow a dash).
function found(text: string, word: string, edge: string) {
  const key = edge + word;
  if (!seen.has(key)) seen.set(key, new RegExp(`(?<!${edge})${esc(word)}(?!${edge})`).test(text));
  return seen.get(key) ?? false;
}

// Returns { kind, span } for a claim that is checked and missing, or null for anything else.
function judge(span: string, file: string, repo: string, index: Index) {
  if (/^https?:\/\//i.test(span)) return null;
  if (span.includes('/') && PATH_EXT.test(span) && !/[\s<*]/.test(span)) {
    if (OUTSIDE.test(span) || index.ignore.includes(span)) return null;
    const tail = '/' + span.replace(/^\.?\//, '');   // a short path (hosts/codex.ts) matches a repo file that ends with it (src/hosts/codex.ts)
    const ok = fs.existsSync(path.join(repo, span)) || fs.existsSync(path.join(path.dirname(file), span)) || index.files.some((f) => f.endsWith(tail));
    return ok ? null : { kind: 'path', span };
  }
  const fn = span.match(FUNC);
  if (fn) return index.definitions.has((fn[1] ?? '').split('.').pop() ?? '') ? null : { kind: 'function', span };
  if (CONST.test(span) && span.length >= 4) return found(index.code, span, '[A-Za-z0-9_]') ? null : { kind: 'constant', span };
  if (FLAG.test(span)) return found(index.flags, span, '[\\w-]') ? null : { kind: 'flag', span };
  return null;
}

function checkFile(docsDir: string, file: string, repo: string, index: Index) {
  const rel = path.relative(docsDir, file).split(path.sep).join('/');
  let text: string;
  try { text = fs.readFileSync(file, 'utf8'); } catch (e) { return [`${rel}:1: unreadable: ${errMessage(e)}`]; }
  const hits: string[] = [];
  let fence = false;
  text.split(/\r?\n/).forEach((line, i) => {
    if (/^\s*```/.test(line)) { fence = !fence; return; }
    if (fence) return;
    for (const m of line.matchAll(/`([^`]+)`/g)) {
      const hit = judge(m[1] ?? '', file, repo, index);
      if (hit) hits.push(`${rel}:${i + 1}: ${hit.kind} not found: ${hit.span}`);
    }
  });
  return hits;
}

function parseArgs(argv: string[]) {
  const opts: { docs: string | null; code: string | null; ignore: string[] } = { docs: null, code: null, ignore: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i] ?? '', next = argv[i + 1];
    if (a === '--code' && next !== undefined) { opts.code = path.resolve(next); i++; }
    else if (a === '--ignore' && next !== undefined) { i++; opts.ignore = next.split(',').map((s) => s.trim()).filter(Boolean); }   // paths in another repo or the data folder, named on purpose
    else if (!opts.docs && !a.startsWith('--')) opts.docs = path.resolve(a);
    else throw new Error(`unknown or incomplete argument: ${argv[i]}`);
  }
  if (!opts.docs || !opts.code) throw new Error('usage: check-claims.ts <docs folder> --code <repo> [--ignore <path>,<path>]');
  for (const dir of [opts.docs, opts.code]) {
    if (!fs.existsSync(dir)) throw new Error(`no such folder: ${dir}`);
  }
  return { docs: opts.docs, code: opts.code, ignore: opts.ignore };
}

try {
  const opts = parseArgs(process.argv.slice(2));
  const index: Index = { ...buildIndex(opts.code), ignore: opts.ignore };
  const report = walk(opts.docs, (n) => n.endsWith('.md')).flatMap((f) => checkFile(opts.docs, f, opts.code, index));
  console.log([...report, ...index.unchecked, `check-claims: ${report.length} hits`].join('\n'));
  process.exitCode = report.length ? 1 : 0;
} catch (e) {
  console.error(`check-claims: ${errMessage(e)}`);
  process.exitCode = 2;
}
