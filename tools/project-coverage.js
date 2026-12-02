'use strict';
// Build and check source coverage catalogs from a graphify graph.
const fs = require('node:fs');
const path = require('node:path');
const { CODE_EXTS, UNCHECKED_EXTS, listRepoFiles } = require('../src/map/repo-files.js');
const { moveIntoPlace } = require('../src/core/paths.js');

const DEFAULT_EXCLUDE = ['.env*', '*secret*', '*.key', '*.pem'];

// Parse command line options.
function options(argv, command) {
  const opts = { command, exclude: DEFAULT_EXCLUDE, excludeExplicit: false };
  for (let i = 1; i < argv.length; i++) {
    if (argv[i] === '--manifest') opts.manifest = true;   // record coverage.json and catalog parts in <home>/.gabriel-manifest.json
    else if (argv[i] === '--repo' || argv[i] === '--home' || argv[i] === '--exclude') {
      const key = argv[i].slice(2);
      if (!argv[i + 1]) throw new Error(`missing value for ${argv[i]}`);
      opts[key] = key === 'exclude' ? argv[++i].split(',').filter(Boolean) : path.resolve(argv[++i]);
      if (key === 'exclude') opts.excludeExplicit = true;
    } else if (!opts.graph && command === 'build' && !argv[i].startsWith('--')) opts.graph = path.resolve(argv[i]);
    else throw new Error(`unknown argument: ${argv[i]}`);
  }
  if (!opts.repo || !opts.home || (command === 'build' && !opts.graph)) throw new Error('usage: project-coverage.js build <graph.json> --repo <repo> --home <home> [--exclude <glob,glob>] or check --repo <repo> --home <home>');
  return opts;
}

// Match simple * patterns against a repo path.
function matches(file, patterns) {
  return patterns.some((pattern) => new RegExp(`^${pattern.split('*').map((part) => part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('.*')}$`, 'i').test(file));
}

// Return source files covered by the supported extension lists.
function trackedFiles(repo, exclude) {
  return listRepoFiles(repo).filter((file) => CODE_EXTS.has(path.extname(file).toLowerCase()) || UNCHECKED_EXTS.has(path.extname(file).toLowerCase()))
    .map((file) => path.relative(repo, file).split(path.sep).join('/')).filter((file) => !matches(file, exclude)).sort();
}

// Map a file or concept to its catalog part.
function partFor(item) {
  if (item.kind === 'concept') return 'concepts';
  if (!item.file) return 'concepts';
  const part = item.file.includes('/') ? item.file.split('/')[0] : 'root';
  return part.toLowerCase() === 'readme' ? `${part}-folder` : part; // README.md is the catalog index
}

// Escape a Markdown table cell.
function cell(value) { return String(value || '').replace(/\|/g, '\\|').replace(/[\r\n]+/g, ' '); }

// Split catalog rows so each part stays within the line limit.
function catalogParts(items, part) {
  const header = [`# Code catalog: ${part}`, 'Built by tools/project-coverage.js from the graph at commit {commit}. Do not edit by hand.', '', '| Id | Name | Kind | File | Line | Status | Doc |', '| --- | --- | --- | --- | --- | --- | --- |'];
  const groups = [];
  const itemGroups = [];
  let rows = [];
  for (const item of items) {
    const doc = item.doc ? `[${cell(item.doc)}](../../${item.doc})` : '—';
    const row = `| ${cell(item.id)} | ${cell(item.name)} | ${cell(item.kind)} | ${cell(item.file || '—')} | ${cell(item.line || '—')} | ${cell(item.status)} | ${doc} |`;
    if (rows.length && header.length + rows.length + 1 > 280) { groups.push(rows); rows = []; }
    rows.push(row);
    itemGroups.push(item);
  }
  if (rows.length || !groups.length) groups.push(rows);
  let offset = 0;
  for (const group of groups) { group.items = itemGroups.slice(offset, offset + group.length); offset += group.length; }
  return groups;
}

// Atomically write JSON through the shared path helper.
function writeJson(file, value) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = `${file}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, `${JSON.stringify(value, null, 2)}\n`, 'utf8');
  moveIntoPlace(tmp, file);
}

// Build coverage items, catalogs, and extension totals.
function build(opts) {
  const graph = JSON.parse(fs.readFileSync(opts.graph, 'utf8'));
  const docs = path.join(opts.home, 'docs');
  const catalogDir = path.join(docs, 'technical', 'catalog');
  const coveragePath = path.join(docs, 'coverage.json');
  let old = { items: [] };
  try { old = JSON.parse(fs.readFileSync(coveragePath, 'utf8')); } catch {}
  const oldDocs = new Map((old.items || []).map((item) => [item.id, item.doc ?? null]));
  const files = trackedFiles(opts.repo, opts.exclude);
  const seen = new Map();
  const items = (graph.nodes || []).map((node) => {
    const raw = node.source_file ? node.source_file.replace(/\\/g, '/') : null;
    const file = raw && fs.existsSync(path.join(opts.repo, ...raw.split('/'))) ? raw : null;   // a package name or URL as source_file is a concept, not a file
    const line = node.source_location && String(node.source_location).match(/\d+/)?.[0] || null;
    const name = String(node.label || 'Unnamed').replace(/\(\)$/, '');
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
  const byPart = new Map();
  for (const item of items) {
    const part = partFor(item);
    if (!byPart.has(part)) byPart.set(part, []);
    byPart.get(part).push(item);
  }
  fs.mkdirSync(catalogDir, { recursive: true });
  for (const name of fs.readdirSync(catalogDir)) {
    const file = path.join(catalogDir, name);
    if (!fs.statSync(file).isFile() || !name.endsWith('.md')) continue;
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/).filter((line) => line.trim());
    if (lines[1]?.startsWith('Built by tools/project-coverage.js')) fs.rmSync(file);
  }
  const readme = ['# Code catalog', '', 'Generated catalog parts:', ''];
  const catalogFiles = [];
  for (const [part, rows] of [...byPart].sort(([a], [b]) => a.localeCompare(b))) {
    const groups = catalogParts(rows, part);
    groups.forEach((group, index) => {
      const filename = `${part}${index ? `~${index + 1}` : ''}.md`; // ~ never clashes with a folder part like src-2
      const target = path.join(catalogDir, filename);
      const lines = [`# Code catalog: ${part}`, `Built by tools/project-coverage.js from the graph at commit ${graph.built_at_commit || 'null'}. Do not edit by hand.`, '', '| Id | Name | Kind | File | Line | Status | Doc |', '| --- | --- | --- | --- | --- | --- | --- |', ...group];
      fs.writeFileSync(target, `${lines.join('\n')}\n`, 'utf8');
      catalogFiles.push(filename);
      for (const item of group.items) item.catalog = `technical/catalog/${filename}`;
      readme.push(`- [${filename}](${filename}): ${group.length} rows`);
    });
  }
  fs.writeFileSync(path.join(catalogDir, 'README.md'), `${readme.join('\n')}\n`, 'utf8');
  const exts = {};
  for (const file of files) {
    const ext = path.posix.extname(file).toLowerCase();
    if (!exts[ext]) exts[ext] = { tracked: 0, inGraph: 0, symbols: 0, fileOnly: 0 };
    exts[ext].tracked++;
    if (graphFiles.has(file)) exts[ext].inGraph++;
    else exts[ext].fileOnly++;
  }
  for (const item of items) if (item.file && item.kind === 'code') {
    const ext = path.posix.extname(item.file).toLowerCase();
    if (!exts[ext]) exts[ext] = { tracked: 0, inGraph: 0, symbols: 0, fileOnly: 0 };
    exts[ext].symbols++;
  }
  const coverage = { version: 1, graphCommit: graph.built_at_commit || null, exclude: opts.exclude, items, exts };
  writeJson(coveragePath, coverage);
  if (opts.manifest) {
    const manifest = require('../src/core/manifest.js');
    manifest.open(opts.home, { project: path.basename(opts.repo), repo: opts.repo });
    manifest.add(opts.home, { kind: 'file', path: coveragePath, owner: 'generated' });
    for (const filename of [...catalogFiles, 'README.md']) manifest.add(opts.home, { kind: 'file', path: path.join(catalogDir, filename), owner: 'generated' });
  }
  for (const ext of Object.keys(exts).sort()) {
    const entry = exts[ext];
    console.log(`coverage ${ext}: files ${entry.inGraph}/${entry.tracked}, symbols ${entry.symbols}, file-only ${entry.fileOnly}`);
    if (entry.tracked && entry.fileOnly === entry.tracked) console.log(`unsupported: ${ext}`);
  }
  const fileOnly = items.filter((item) => item.status === 'file-only').length;
  const unsupported = Object.values(exts).filter((entry) => entry.tracked && entry.fileOnly === entry.tracked).length;
  console.log(`coverage: ${items.length} items, ${fileOnly} file-only, ${unsupported} unsupported`);
}

// Create heading slugs using the documented anchor rules.
function headingSlugs(text) {
  return new Set([...text.matchAll(/^#{1,6}\s+(.+)\s*#*\s*$/gm)].map((match) => match[1].trim().toLowerCase().replace(/ /g, '-').replace(/[^a-z0-9_-]/g, '')));
}

// Check current coverage records against files, rows, and documentation.
function check(opts) {
  const docs = path.join(opts.home, 'docs');
  const coverage = JSON.parse(fs.readFileSync(path.join(docs, 'coverage.json'), 'utf8'));
  const files = trackedFiles(opts.repo, opts.excludeExplicit ? opts.exclude : coverage.exclude || DEFAULT_EXCLUDE);
  const known = new Set(coverage.items.map((item) => item.file).filter(Boolean));
  const hits = [];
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
        const full = path.join(docs, docFile);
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
  if (!['build', 'check'].includes(command)) throw new Error('expected build or check');
  const opts = options([command, ...argv], command);
  if (command === 'build') build(opts);
  else check(opts);
} catch (error) {
  console.error(`project-coverage: ${error.message}`);
  process.exitCode = 2;
}
