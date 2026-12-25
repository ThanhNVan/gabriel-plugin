// One map item in full, by its id "<project>#<node id>" (format(res, { ids: true })): the whole doc section, or the code block.
import fs from 'node:fs';
import path from 'node:path';
import { getProject } from '../core/projects.ts';
import { openRead, dbFile, docsRoot } from './shared.ts';
import { defLine } from './repo.ts';

const CODE_MAX = 120, DOC_MAX = 160, TEXT_MAX = 6000, LIST_MAX = 1500;
type Row = { kind: string | null; label: string | null; file: string | null; loc: string | null };
type SecRow = { id: number; section: string | null };
const lineOf = (loc: string | null) => Math.max(1, Number((loc ?? '').replace(/^L/, '')) || 1);

// Doc: from the heading line to the next heading of the same or a higher level.
function docSection(lines: string[], start: number) {
  const level = (lines[start - 1]?.match(/^(#{1,6})\s/)?.[1] ?? '#######').length;
  let end = start;
  while (end < lines.length) { const h = lines[end]?.match(/^(#{1,6})\s/); if (h && (h[1] ?? '').length <= level) break; end++; }
  return lines.slice(start - 1, end);
}

// Code: from the definition line to the first blank line after braces close; without braces, stop at CODE_MAX lines.
function codeBlock(lines: string[], start: number) {
  const out: string[] = []; let depth = 0, opened = false;
  for (let i = start - 1; i < lines.length; i++) {
    if (!opened && out.length >= CODE_MAX) break;
    const l = lines[i] ?? '';
    if (opened && depth <= 0 && !l.trim()) break;
    out.push(l);
    for (const ch of l) { if (ch === '{') { depth++; opened = true; } else if (ch === '}') depth--; }
  }
  return out;   // ponytail: brace count only; a language without braces gets CODE_MAX lines and no note
}

// Cut one line to fit avail characters, ending with " ...".
function cutLine(line: string, avail: number) {
  if (avail <= 0) return '';
  if (line.length <= avail) return line;
  return avail <= 4 ? ' ...'.slice(0, avail) : `${line.slice(0, avail - 4)} ...`;
}

// Cap a doc or code body by lines and characters, adding one continuation note when lines are left out.
function cutBody(header: string, lines: string[], file: string, start: number, maxLines: number, maxChars: number) {
  if (!lines.length) return { text: `${header}\n`.slice(0, maxChars), leftOut: 0, nextLine: start };
  const all = lines.join('\n');
  if (lines.length <= maxLines && header.length + 1 + all.length <= maxChars) return { text: `${header}\n${all}`, leftOut: 0, nextLine: start + lines.length };
  if (lines.length === 1) return { text: `${header}\n${cutLine(lines[0] ?? '', maxChars - header.length - 1)}`.slice(0, maxChars), leftOut: 0, nextLine: start + 1 };
  const noteOf = (kept: number) => `... (${lines.length - kept} more lines; read ${file} from line ${start + kept} for the rest)`;
  const cap = Math.min(lines.length - 1, maxLines);
  let kept = 0, bodyLen = 0;
  for (let i = 0; i < cap; i++) {
    const nextLen = bodyLen + (i > 0 ? 1 : 0) + (lines[i]?.length ?? 0);
    if (header.length + 1 + nextLen + 1 + noteOf(i + 1).length > maxChars) break;
    bodyLen = nextLen; kept = i + 1;
  }
  const n = Math.max(1, kept), note = noteOf(n);
  const body = kept ? lines.slice(0, kept).join('\n') : cutLine(lines[0] ?? '', maxChars - header.length - 2 - note.length);
  return { text: `${header}\n${body}\n${note}`.slice(0, maxChars), leftOut: lines.length - n, nextLine: start + n };
}

// Later sub-sections inside the same doc section, so the agent can read them by id.
function laterSections(home: string | undefined, project: string, file: string, from: number, to: number): string[] {
  if (from > to) return [];
  try {
    const db = openRead(dbFile(home));
    try {
      const rows = db.prepare(
        "SELECT MIN(id) AS id, section, CAST(SUBSTR(loc, 2) AS INTEGER) AS ln FROM nodes WHERE file = ? AND project = ? AND kind = 'doc' AND loc LIKE 'L%' AND CAST(SUBSTR(loc, 2) AS INTEGER) BETWEEN ? AND ? GROUP BY loc ORDER BY ln LIMIT 20"
      ).all(file, project, from, to) as SecRow[];
      return rows.map((r) => `- ${project}#${r.id} ${(r.section ?? '').split(' > ').pop() ?? ''}`);
    } finally { db.close(); }
  } catch { return []; }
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
  const header = `${row.file}:${start}`, maxLines = isDoc ? DOC_MAX : CODE_MAX;
  let out = cutBody(header, body, row.file, start, maxLines, TEXT_MAX);
  if (isDoc && out.leftOut > 0) {
    const res = cutBody(header, body, row.file, start, maxLines, TEXT_MAX - LIST_MAX);
    const list = laterSections(home, project, row.file, res.nextLine, start + body.length - 1);
    if (list.length) {
      const cap = Math.min(LIST_MAX, TEXT_MAX - res.text.length), kept: string[] = [];
      for (let i = 0, used = 0; i < list.length; i++) {
        const item = list[i] ?? '';
        if (used + 1 + item.length > cap) break;
        kept.push(item); used += 1 + item.length;
      }
      if (kept.length) out = { ...res, text: `${res.text}\n${kept.join('\n')}` };
    }
  }
  return { text: out.text, file: abs };
}

export { readItem };
