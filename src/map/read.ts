// One map item in full, by its id "<project>#<node id>" (format(res, { ids: true })): the whole doc section, or the code block.
import fs from 'node:fs';
import path from 'node:path';
import { getProject } from '../core/projects.ts';
import { openRead, dbFile, docsRoot } from './shared.ts';
import { defLine } from './repo.ts';

const CODE_MAX = 120;
type Row = { kind: string | null; label: string | null; file: string | null; loc: string | null };
const lineOf = (loc: string | null) => Math.max(1, Number((loc ?? '').replace(/^L/, '')) || 1);

// Doc: from the heading line to the next heading of the same or a higher level.
function docSection(lines: string[], start: number) {
  const level = (lines[start - 1]?.match(/^(#{1,6})\s/)?.[1] ?? '#######').length;
  let end = start;
  while (end < lines.length) { const h = lines[end]?.match(/^(#{1,6})\s/); if (h && (h[1] ?? '').length <= level) break; end++; }
  return lines.slice(start - 1, end);
}

// Code: from the definition line, at most CODE_MAX lines, cut at the first blank line after the braces close.
function codeBlock(lines: string[], start: number) {
  const out: string[] = []; let depth = 0, opened = false;
  for (let i = start - 1; i < lines.length && out.length < CODE_MAX; i++) {
    const l = lines[i] ?? '';
    if (opened && depth <= 0 && !l.trim()) break;
    out.push(l);
    for (const ch of l) { if (ch === '{') { depth++; opened = true; } else if (ch === '}') depth--; }
  }
  return out;   // ponytail: brace count only; a language without braces gets CODE_MAX lines
}

function readItem(home: string | undefined, id: string): { text: string; file: string | null } {
  const m = id.trim().match(/^([\w.-]+)#(\d+)$/);
  if (!m) return { text: `gabriel: bad id "${id}". An id looks like alpha#42.`, file: null };
  const project = m[1] ?? '', P = getProject(project);
  if (!P) return { text: `gabriel: no doc set "${project}".`, file: null };
  let row: Row | undefined;
  try {
    const db = openRead(dbFile(home));
    try { row = db.prepare('SELECT kind, label, file, loc FROM nodes WHERE id = ? AND project = ?').get(Number(m[2]), project) as Row | undefined; } finally { db.close(); }
  } catch { return { text: `gabriel: no map for ${project}: run /gabriel:setup.`, file: null }; }
  if (!row?.file) return { text: `gabriel: unknown id ${id}, run gabriel_search again.`, file: null };
  const isDoc = row.kind === 'doc';
  const base = isDoc ? docsRoot(project) : path.join(P.repo ?? docsRoot(project), P.repoBase ?? '');
  const abs = path.resolve(base, row.file), rel = path.relative(path.resolve(base), abs);
  if (!rel || rel.startsWith('..') || path.isAbsolute(rel)) return { text: `gabriel: ${row.file} is outside the doc set or repo folder.`, file: null };   // the map DB must not open files outside its folder
  let text: string;
  try { text = fs.readFileSync(abs, 'utf8'); } catch { return { text: `gabriel: ${row.file} is not on disk. Run gabriel_search again.`, file: null }; }
  const lines = text.split(/\r?\n/);
  const label = (row.label ?? '').replace(/^\./, '').replace(/\(\)$/, ''), stored = lineOf(row.loc);
  // code: the stored line when it still holds the name; else search the file (defLine can pick an import line, so it comes second)
  const start = isDoc || (label && (lines[stored - 1] ?? '').includes(label)) ? stored : (defLine(text, label) || stored);
  const body = isDoc ? docSection(lines, start) : codeBlock(lines, start);
  return { text: `${row.file}:${start}\n${body.join('\n')}`, file: abs };
}

export { readItem };
