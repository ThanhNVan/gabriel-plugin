// Doc checker: size, code-block, line-number, placeholder, link and path problems in a docs folder. Prints file:line per hit.
import fs from 'node:fs';
import path from 'node:path';
import { errMessage } from '../src/types/json.ts';

type Hit = { line: number; rule: string; detail: string };
type Block = { start: number; lang: string; end?: number };
type Paragraph = { rel: string; line: number; parts: { text: string; line: number }[] };
type Opts = { docs: string; code: string | null; size: boolean; warn: boolean };

const SKIP_DIRS = new Set(['node_modules', '.git', 'graphify-out', 'private', 'private-data', 'work']);
const CODE_PATH = /^(src|eval|test|skills|tools|hooks|defaults)\//;

// Fence blocks: start and end are line indexes of the fence lines (end = lines.length if never closed).
function fenceBlocks(lines: string[]) {
  const blocks: Block[] = [];
  lines.forEach((text, i) => {
    const m = text.match(/^\s*```\s*(\S*)/);
    const open = blocks.at(-1);
    if (!m) return;
    if (open && open.end === undefined) open.end = i;
    else blocks.push({ start: i, lang: m[1] ?? '' });
  });
  return blocks.map((b) => ({ end: lines.length, ...b }));
}

function codeMask(lines: string[]) {
  const mask = lines.map(() => false);
  for (const b of fenceBlocks(lines)) mask.fill(true, b.start, Math.min(b.end, lines.length - 1) + 1);
  return mask;
}

function sizeHits(rel: string, lines: string[]): Hit[] {
  const max = rel.split('/').slice(0, -1).includes('workflows') ? 120 : 300;
  return lines.length > max ? [{ line: 1, rule: 'size', detail: `${lines.length} lines (max ${max})` }] : [];
}

// Folder trees (box-drawing glyphs) are pictures of a layout, not code.
function codeBlockHits(lines: string[]): Hit[] {
  return fenceBlocks(lines)
    .filter((b) => b.lang !== 'mermaid' && b.end - b.start - 1 > 5)
    .filter((b) => !lines.slice(b.start + 1, b.end).some((l) => /[├└│]/.test(l)))
    .map((b) => ({ line: b.start + 1, rule: 'code-block', detail: `${b.end - b.start - 1} lines in a ${b.lang || 'plain'} block (max 5)` }));
}

// Rules below check prose lines only (fenced code is skipped). find() returns a detail string or a falsy value.
function proseHits(lines: string[], mask: boolean[], rule: string, find: (text: string) => string | null | undefined): Hit[] {
  return lines.flatMap((text, i) => {
    const detail = mask[i] ? null : find(text);
    return detail ? [{ line: i + 1, rule, detail }] : [];
  });
}

function lineNumberHits(lines: string[], mask: boolean[]) {
  return proseHits(lines, mask, 'line-number', (text) => {
    const m = text.replace(/https?:\/\/\S+/g, '').match(/[\w-]+\.[A-Za-z]{1,5}:\d+\b/);
    return m && `cite ${m[0]}`;
  });
}

// Backtick text and "quoted" words are named, not used. "planned" counts only as a section marker (a heading or line start).
function placeholderHits(lines: string[], mask: boolean[]) {
  return proseHits(lines, mask, 'placeholder', (text) => {
    const prose = text.replace(/`[^`]*`/g, '').replace(/"[^"]*"/g, '');
    const m = prose.match(/\bTBD\b|\bTODO\b|maybe later/) || prose.match(/^\s*(?:#+\s*)?(planned)\b/i);
    return m && `word "${m[1] || m[0]}"`;
  });
}

function pathHits(lines: string[], mask: boolean[], repo: string | null) {
  if (!repo) return [];
  const isMissing = (t: string) => CODE_PATH.test(t) && !/[\s<*]/.test(t) && !fs.existsSync(path.join(repo, t));
  return proseHits(lines, mask, 'path', (text) => {
    const miss = [...text.matchAll(/`([^`]+)`/g)].map((m) => (m[1] ?? '').replace(/\(\)$/, '').replace(/:.*$/, '')).find(isMissing);
    return miss && `missing ${miss}`;
  });
}

function linkHits(file: string, lines: string[]): Hit[] {
  return lines.flatMap((text, i) => [...text.matchAll(/\]\(([^)\s]+)\)/g)].flatMap((m) => {
    const link = m[1] ?? '';
    if (!/^(?:[^:]*\.md)?#[^#]+$/i.test(link) && !/^[^:]*\.md$/i.test(link)) return [];
    const [name, anchor] = link.split('#');
    const target = name ? path.resolve(path.dirname(file), name) : file;
    if (!fs.existsSync(target)) return [{ line: i + 1, rule: 'link', detail: `missing ${link}` }];
    if (anchor && !headingSlugs(fs.readFileSync(target, 'utf8')).has(anchor)) {
      return [{ line: i + 1, rule: 'anchor', detail: `missing anchor ${link}` }];
    }
    return [];
  }));
}

function headingSlugs(text: string) {
  const lines = text.split(/\r?\n/);
  const mask = codeMask(lines);
  const counts = new Map<string, number>();
  const slugs = new Set<string>();
  lines.forEach((line, i) => {
    const heading = !mask[i] && line.match(/^\s{0,3}#{1,6}\s+(.+?)\s*#*\s*$/);
    if (!heading) return;
    const base = (heading[1] ?? '').toLowerCase().replace(/`/g, '').replace(/[^\p{L}\p{N} _-]/gu, '').replace(/ /g, '-');
    let slug = base;
    let suffix = counts.get(base) || 0;
    while (slugs.has(slug)) slug = `${base}-${++suffix}`;
    counts.set(base, suffix);
    slugs.add(slug);
  });
  return slugs;
}

function paragraphs(lines: string[], mask: boolean[], rel: string) {
  const result: Paragraph[] = [];
  let current: Paragraph | null = null;
  let comment = false;
  const flush = () => { if (current) result.push(current); current = null; };
  lines.forEach((raw, i) => {
    if (mask[i]) { flush(); return; }
    let text = '';
    let rest = raw;
    while (rest) {
      const at = rest.indexOf(comment ? '-->' : '<!--');
      if (at < 0) { if (!comment) text += rest; break; }
      if (!comment) text += rest.slice(0, at);
      rest = rest.slice(at + (comment ? 3 : 4));
      comment = !comment;
    }
    if (/^\s*(?:\||#{1,6}(?:\s|$))/.test(text)) { flush(); return; }
    text = text.replace(/\]\([^)]*\)/g, ']').replace(/`[^`]*`/g, '').trim();
    if (!text) { flush(); return; }
    const isolated = /^(?:>\s*|(?:[-+*]|\d+[.)])\s+)/.test(text);
    if (isolated) { flush(); text = text.replace(/^(?:>\s*|(?:[-+*]|\d+[.)])\s+)/, ''); }
    current ??= { rel, line: i + 1, parts: [] };
    current.parts.push({ text, line: i + 1 });
    if (isolated) flush();
  });
  flush();
  return result;
}

function writingWarnings(paragraph: Paragraph): Hit[] {
  const text = paragraph.parts.map((p) => p.text).join(' ');
  const starts: { offset: number; line: number }[] = [];
  let offset = 0;
  for (const part of paragraph.parts) { starts.push({ offset, line: part.line }); offset += part.text.length + 1; }
  const sentences = [...text.matchAll(/\S[\s\S]*?(?:[.!?](?=\s|$)|$)/g)];
  const hits = sentences.flatMap((m) => {
    const line = starts.filter((p) => p.offset <= m.index).at(-1)?.line ?? paragraph.line;   // the first start has offset 0, so a start always matches
    const words = m[0].match(/\b[\w]+\b/g) || [];
    const found = [...m[0].matchAll(/\b(?:utilize|in order to|basically|leverage|simply)\b/gi)];
    return [
      ...(words.length > 25 ? [{ line, rule: 'ste', detail: `long sentence (${words.length} words)` }] : []),
      ...found.map((word) => ({ line, rule: 'ste', detail: `word "${word[0].toLowerCase()}"` })),
    ];
  });
  if (sentences.length > 6) hits.push({ line: paragraph.line, rule: 'ste', detail: `long paragraph (${sentences.length} sentences)` });
  return hits;
}

function repeatWarnings(paragraphs: Paragraph[]) {
  const candidates = paragraphs.map((p) => {
    const words = (p.parts.map((part) => part.text).join(' ').toLowerCase().match(/\w+/g) || []);
    return { ...p, words, shingles: new Set(words.slice(4).map((_, i) => words.slice(i, i + 5).join(' '))) };
  }).filter((p) => p.words.length >= 20);
  const warnings: (Hit & { rel: string })[] = [];
  // ponytail: O(n^2) pair scan, fine for a few hundred paragraphs; add MinHash if docs grow past that
  for (const [i, b] of candidates.entries()) {
    for (const a of candidates.slice(0, i)) {
      const overlap = [...a.shingles].filter((s) => b.shingles.has(s)).length;
      const score = overlap / (a.shingles.size + b.shingles.size - overlap);
      if (score >= 0.8) warnings.push({ rel: b.rel, line: b.line, rule: 'repeat', detail: `repeat of ${a.rel}:${a.line} (${score.toFixed(2)})` });
    }
  }
  return warnings;
}

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    const full = path.join(dir, e.name);
    if (e.isDirectory()) return SKIP_DIRS.has(e.name) ? [] : walk(full);
    return e.isFile() && e.name.endsWith('.md') ? [full] : [];
  }).sort();
}

function checkFile(docsDir: string, file: string, opts: Opts) {
  const rel = path.relative(docsDir, file).split(path.sep).join('/');
  const lines = fs.readFileSync(file, 'utf8').replace(/\r?\n$/, '').split(/\r?\n/);
  const mask = codeMask(lines);
  return [
    ...(opts.size ? sizeHits(rel, lines) : []), ...codeBlockHits(lines), ...lineNumberHits(lines, mask),
    ...placeholderHits(lines, mask), ...linkHits(file, lines), ...pathHits(lines, mask, opts.code),
  ].sort((a, b) => a.line - b.line).map((h) => `${rel}:${h.line}: ${h.rule}: ${h.detail}`);
}

function parseArgs(argv: string[]): Opts {
  const opts: Omit<Opts, 'docs'> & { docs: string | null } = { docs: null, code: null, size: true, warn: true };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i] ?? '', next = argv[i + 1];
    if (a === '--code' && next !== undefined) { opts.code = path.resolve(next); i++; }
    else if (a === '--no-size') opts.size = false;
    else if (a === '--no-warn') opts.warn = false;
    else if (!opts.docs && !a.startsWith('--')) opts.docs = path.resolve(a);
    else throw new Error(`unknown or incomplete argument: ${a}`);
  }
  if (!opts.docs) throw new Error('usage: check-docs.ts <docs folder> [--code <repo>] [--no-size] [--no-warn]');
  return { ...opts, docs: opts.docs };
}

try {
  const opts = parseArgs(process.argv.slice(2));
  const files = walk(opts.docs);
  const report = files.flatMap((f) => checkFile(opts.docs, f, opts));
  const prose = opts.warn ? files.flatMap((file) => {
    const lines = fs.readFileSync(file, 'utf8').split(/\r?\n/);
    return paragraphs(lines, codeMask(lines), path.relative(opts.docs, file).split(path.sep).join('/'));
  }) : [];
  const warnings = [...prose.flatMap((p) => writingWarnings(p).map((h) => ({ ...h, rel: p.rel }))), ...repeatWarnings(prose)];
  console.log([...report, ...warnings.map((h) => `warn ${h.rel}:${h.line}: ${h.rule}: ${h.detail}`), `check-docs: ${report.length} hits, ${warnings.length} warnings`].join('\n'));
  process.exitCode = report.length ? 1 : 0;
} catch (e) {
  console.error(`check-docs: ${errMessage(e)}`);
  process.exitCode = 2;
}
