// Build and check source coverage catalogs from a graphify graph.
import fs from 'node:fs';
import path from 'node:path';
import { CODE_EXTS, UNCHECKED_EXTS, listRepoFiles } from '../src/map/repo-files.ts';
import { moveIntoPlace } from '../src/core/paths.ts';
import * as manifest from '../src/core/manifest.ts';
import { errMessage } from '../src/types/json.ts';

type Command = 'build' | 'check';
type Opts = { command: Command; exclude: string[]; excludeExplicit: boolean; manifest?: boolean; repo: string; home: string; graph?: string };
// one coverage.json item, and one catalog row
type Item = { id: string; name: string; kind: string; file: string | null; line: string | null; status: string; catalog: string; doc: string | null };
type Ext = { tracked: number; inGraph: number; symbols: number; fileOnly: number };
// graph.json as graphify writes it: only the fields read here
type GNode = { id: string; label?: string; source_file?: string | null; source_location?: string | number | null; file_type?: string };
type Graph = { nodes?: GNode[]; built_at_commit?: string | null };
type Coverage = { version: number; graphCommit: string | null; exclude?: string[]; items: Item[]; exts: Record<string, Ext> };

const DEFAULT_EXCLUDE = ['.env*', '*secret*', '*.key', '*.pem'];

// Parse command line options.
function options(argv: string[], command: Command): Opts {
  const opts: Omit<Opts, 'repo' | 'home'> & { repo?: string; home?: string } = { command, exclude: DEFAULT_EXCLUDE, excludeExplicit: false };
  for (let i = 1; i < argv.length; i++) {
    const a = argv[i] ?? '';
    if (a === '--manifest') opts.manifest = true;   // record coverage.json and catalog parts in <home>/.gabriel-manifest.json
    else if (a === '--repo' || a === '--home' || a === '--exclude') {
      const value = argv[i + 1];
      if (!value) throw new Error(`missing value for ${a}`);
      i++;
      if (a === '--exclude') { opts.exclude = value.split(',').filter(Boolean); opts.excludeExplicit = true; }
      else opts[a === '--repo' ? 'repo' : 'home'] = path.resolve(value);
    } else if (!opts.graph && command === 'build' && !a.startsWith('--')) opts.graph = path.resolve(a);
    else throw new Error(`unknown argument: ${a}`);
  }
  if (!opts.repo || !opts.home || (command === 'build' && !opts.graph)) throw new Error('usage: project-coverage.ts build <graph.json> --repo <repo> --home <home> [--exclude <glob,glob>] or check --repo <repo> --home <home>');
  return { ...opts, repo: opts.repo, home: opts.home };
}

// Match simple * patterns against a repo path.
function matches(file: string, patterns: string[]) {
  return patterns.some((pattern) => new RegExp(`^${pattern.split('*').map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`, 'i').test(file));
}

// Return source files covered by the supported extension lists.
function trackedFiles(repo: string, exclude: string[]) {
  return listRepoFiles(repo).filter((file) => CODE_EXTS.has(path.extname(file).toLowerCase()) || UNCHECKED_EXTS.has(path.extname(file).toLowerCase()))
    .map((file) => path.relative(repo, file).split(path.sep).join('/')).filter((file) => !matches(file, exclude)).sort();
}

// Map a file or concept to its catalog part.
function partFor(item: Item) {
  if (item.kind === 'concept') return 'concepts';
  if (!item.file) return 'concepts';
  const part = item.file.includes('/') ? item.file.split('/')[0] ?? '' : 'root';
  return part.toLowerCase() === 'readme' ? `${part}-folder` : part; // README.md is the catalog index
}

// Escape a Markdown table cell.
function cell(value: string | null | undefined) { return (value || '').replace(/\|/g, '\\|').replace(/[\r\n]+/g, ' '); }

// Split catalog rows so each part stays within the line limit. Each group holds its rows and the items behind them.
function catalogParts(items: Item[], part: string) {
  const header = [`# Code catalog: ${part}`, 'Built by tools/project-coverage.ts from the graph at commit {commit}. Do not edit by hand.', '', '| Id | Name | Kind | File | Line | Status | Doc |', '| --- | --- | --- | --- | --- | --- | --- |'];
  const groups: { rows: string[]; items: Item[] }[] = [];
  let group: { rows: string[]; items: Item[] } = { rows: [], items: [] };
  for (const item of items) {
    const doc = item.doc ? `[${cell(item.doc)}](../../${item.doc})` : '—';
    const row = `| ${cell(item.id)} | ${cell(item.name)} | ${cell(item.kind)} | ${cell(item.file || '—')} | ${cell(item.line || '—')} | ${cell(item.status)} | ${doc} |`;
    if (group.rows.length && header.length + group.rows.length + 1 > 280) { groups.push(group); group = { rows: [], items: [] }; }
    group.rows.push(row);
    group.items.push(item);
  }
  if (group.rows.length || !groups.length) groups.push(group);
  return groups;
}

// Atomically write JSON through the shared path helper.
function writeJson(file: string, value: unknown) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
  moveIntoPlace(tmp, file);
}

// Build coverage items, catalogs, and extension totals.
function build(opts: Opts) {
  const graph = JSON.parse(fs.readFileSync(opts.graph ?? '', 'utf8')) as Graph;
  const docs = path.join(opts.home, 'docs');
  const catalogDir = path.join(docs, 'technical', 'catalog');
  const coveragePath = path.join(docs, 'coverage.json');
  let old: { items?: { id: string; doc?: string | null }[] } = { items: [] };
  try { old = JSON.parse(fs.readFileSync(coveragePath, 'utf8')) as typeof old; } catch { /* no old coverage: start empty */ }
  const oldDocs = new Map((old.items || []).map((item) => [item.id, item.doc ?? null]));
  const files = trackedFiles(opts.repo, opts.exclude);
  const seen = new Map<string, number>();
  const items: Item[] = (graph.nodes || []).map((node) => {
    const raw = node.source_file ? node.source_file.replace(/\\/g, '/') : null;
    const file = raw && fs.existsSync(path.join(opts.repo, ...raw.split('/'))) ? raw : null;   // a package name or URL as source_file is a concept, not a file
    const line = (node.source_location && String(node.source_location).match(/\d+/)?.[0]) || null;
    const name = (node.label || 'Unnamed').replace(/\(\)$/, '');
    let id = file ? `${file}#${name}` : `concept#${name}`;
    const base = id;
    const count = seen.get(base) || 0;
    if (count) id += `~${node.id}`;
    if (count && seen.has(id)) id += `~${count + 1}`;
    seen.set(base, count + 1);
    seen.set(id, 1);
    return { id, name, kind: node.file_type || 'code', file, line, status: 'parsed', catalog: '', doc: oldDocs.get(id) || null };
  });
  const graphFiles = new Set(items.map((item) => item.file).filter(Boolean));
  for (const file of files) if (!graphFiles.has(file)) items.push({ id: file, name: path.posix.basename(file), kind: 'file', file, line: null, status: 'file-only', catalog: '', doc: oldDocs.get(file) || null });
  const currentIds = new Set(items.map((item) => item.id));
  for (const [id, doc] of oldDocs) if (doc && !currentIds.has(id)) console.log(`doc-lost: ${id} (${doc})`);
  const byPart = new Map<string, Item[]>();
  for (const item of items) {
    const part = partFor(item);
    const list = byPart.get(part) ?? [];
    list.push(item);
    byPart.set(part, list);
  }
  fs.mkdirSync(catalogDir, { recursive: true });
  for (const name of fs.readdirSync(catalogDir)) {
    const file = path.join(catalogDir, name);
    if (!fs.statSync(file).isFile() || !name.endsWith('.md')) continue;
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((line) => line.trim());
    if (/^Built by tools\/project-coverage\.(js|ts) /.test(lines[1] ?? '')) fs.rmSync(file);   // .js: catalogs built before the TypeScript move
  }
  const readme = ['# Code catalog', '', 'Generated catalog parts:', ''];
  const catalogFiles: string[] = [];
  for (const [part, rows] of [...byPart].sort(([a], [b]) => a.localeCompare(b))) {
    const groups = catalogParts(rows, part);
    groups.forEach((group, index) => {
      const filename = `${part}${index ? `~${index + 1}` : ''}.md`; // ~ never clashes with a folder part like src-2
      const target = path.join(catalogDir, filename);
      const lines = [`# Code catalog: ${part}`, `Built by tools/project-coverage.ts from the graph at commit ${graph.built_at_commit || 'null'}. Do not edit by hand.`, '', '| Id | Name | Kind | File | Line | Status | Doc |', '| --- | --- | --- | --- | --- | --- | --- |', ...group.rows];
      fs.writeFileSync(target, `${lines.join('\n')}\n`, 'utf8');
      catalogFiles.push(filename);
      for (const item of group.items) item.catalog = `technical/catalog/${filename}`;
      readme.push(`- [${filename}](${filename}): ${group.rows.length} rows`);
    });
  }
  fs.writeFileSync(path.join(catalogDir, 'README.md'), `${readme.join('\n')}\n`, 'utf8');
  const exts: Record<string, Ext> = {};
  const extOf = (ext: string) => (exts[ext] ??= { tracked: 0, inGraph: 0, symbols: 0, fileOnly: 0 });
  for (const file of files) {
    const entry = extOf(path.posix.extname(file).toLowerCase());
    entry.tracked++;
    if (graphFiles.has(file)) entry.inGraph++;
    else entry.fileOnly++;
  }
  for (const item of items) if (item.file && item.kind === 'code') extOf(path.posix.extname(item.file).toLowerCase()).symbols++;
  const coverage: Coverage = { version: 1, graphCommit: graph.built_at_commit || null, exclude: opts.exclude, items, exts };
  writeJson(coveragePath, coverage);
  if (opts.manifest) {
    manifest.open(opts.home, { project: path.basename(opts.repo), repo: opts.repo });
    manifest.add(opts.home, { kind: 'file', path: coveragePath, owner: 'generated' });
    for (const filename of [...catalogFiles, 'README.md']) manifest.add(opts.home, { kind: 'file', path: path.join(catalogDir, filename), owner: 'generated' });
  }
  for (const [ext, entry] of Object.entries(exts).sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))) {
    console.log(`coverage ${ext}: files ${entry.inGraph}/${entry.tracked}, symbols ${entry.symbols}, file-only ${entry.fileOnly}`);
    if (entry.tracked && entry.fileOnly === entry.tracked) console.log(`unsupported: ${ext}`);
  }
  const fileOnly = items.filter((item) => item.status === 'file-only').length;
  const unsupported = Object.values(exts).filter((entry) => entry.tracked && entry.fileOnly === entry.tracked).length;
  console.log(`coverage: ${items.length} items, ${fileOnly} file-only, ${unsupported} unsupported`);
}

// Create heading slugs using the documented anchor rules.
function headingSlugs(text: string) {
  return new Set([...text.matchAll(/^#{1,6}\s+(.+)\s*#*\s*$/gm)].map((match) => (match[1] ?? '').trim().toLowerCase().replace(/ /g, '-').replace(/[^a-z0-9_-]/g, '')));
}

// Check current coverage records against files, rows, and documentation.
function check(opts: Opts) {
  const docs = path.join(opts.home, 'docs');
  const coverage = JSON.parse(fs.readFileSync(path.join(docs, 'coverage.json'), 'utf8')) as Coverage;
  const files = trackedFiles(opts.repo, opts.excludeExplicit ? opts.exclude : coverage.exclude || DEFAULT_EXCLUDE);
  const known = new Set(coverage.items.map((item) => item.file).filter(Boolean));
  const hits: string[] = [];
  for (const item of coverage.items) {
    if (!item.catalog) hits.push(`no-catalog-row: ${item.id}`);
    else {
      const catalogPath = path.join(docs, item.catalog);
      const expected = `| ${cell(item.id)} | ${cell(item.name)} | ${cell(item.kind)} | ${cell(item.file || '—')} | ${cell(item.line || '—')} | ${cell(item.status)} | ${item.doc ? `[${cell(item.doc)}](../../${item.doc})` : '—'} |`;
      const rowPrefix = expected.slice(0, expected.indexOf(` | ${cell(item.kind)} |`));
      if (!fs.existsSync(catalogPath) || !fs.readFileSync(catalogPath, 'utf8').split(/\r?\n/).some((line) => line.startsWith(rowPrefix))) hits.push(`no-catalog-row: ${item.id}`);
    }
    if (item.doc) {
      const [docFile, anchor] = item.doc.split('#');
      if (anchor) {
        const full = path.join(docs, docFile ?? '');
        if (!fs.existsSync(full) || !headingSlugs(fs.existsSync(full) ? fs.readFileSync(full, 'utf8') : '').has(anchor)) hits.push(`broken-doc: ${item.id} -> ${item.doc}`);
      }
    }
    if (item.file && !fs.existsSync(path.join(opts.repo, ...item.file.split('/')))) hits.push(`deleted: ${item.file}`);
  }
  for (const file of files) if (!known.has(file)) hits.push(`missing-file: ${file}`);
  console.log(`behavior docs: ${coverage.items.filter((item) => item.doc).length}/${coverage.items.length}`);
  console.log([...hits, `coverage-check: ${hits.length} hits`].join('\n'));
  process.exitCode = hits.length ? 1 : 0;
}

try {
  const argv = process.argv.slice(2);
  const command = argv.shift();
  if (command !== 'build' && command !== 'check') throw new Error('expected build or check');
  const opts = options([command, ...argv], command);
  if (command === 'build') build(opts);
  else check(opts);
} catch (error) {
  console.error(`project-coverage: ${errMessage(error)}`);
  process.exitCode = 2;
}
