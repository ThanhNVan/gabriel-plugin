// The text of a code node for the project map: label words, doc comments and descriptions.
import fs from 'node:fs';
import path from 'node:path';
import type { DatabaseSync } from 'node:sqlite';
import { isRow, str } from '../types/db.ts';
import { isObj } from '../types/json.ts';
import * as paths from '../core/paths.ts';
import * as repo from './repo.ts';
import { getProject } from '../core/projects.ts';
import { GENERIC, CLASS_NAME, camel, nameCore } from './shared.ts';
// the text embedded for a class name: its words, then the last 4 folders of its file (the file name is left out)
const codeText = (label: string, file: string | null | undefined) => {
  const parts = (file || '').replace(/\\/g, '/').split('/');
  parts.pop();
  return camel(nameCore(label)).replace(/[_.]+/g, ' ').trim().toLowerCase() + ' | ' + parts.slice(-4).join(' ');
};
const MAX_RICH_BYTES = 2 * 1024 * 1024, BODY_LINES = 12, BODY_CHARS = 600, COMMENT_LINES = 3;
const codeDesc = new Map<string, Record<string, unknown>>();
function resetCodeDesc() { codeDesc.clear(); }
function descriptions(project: string): Record<string, unknown> {
  if (!codeDesc.has(project)) {
    let data: Record<string, unknown> = {};
    try {
      const value = JSON.parse(fs.readFileSync(path.join(paths.privateDir(project), 'code-desc.json'), 'utf8')) as unknown;
      if (isObj(value)) data = value;
    } catch { /* missing or invalid file */ }
    codeDesc.set(project, data);
  }
  return codeDesc.get(project) ?? {};
}
function codeLabels(db: DatabaseSync, project?: string) {
  const fileOf = new Map<string, string>();
  const where = project === undefined ? '' : ' AND project = ?';
  const stmt = db.prepare("SELECT label, file, deg FROM nodes WHERE kind = 'code' AND file != ''" + where + ' ORDER BY deg ASC');
  for (const r of (project === undefined ? stmt.all() : stmt.all(project))) {
    if (!isRow(r)) continue;
    const label = str(r, 'label'), file = str(r, 'file');
    if (fileOf.has(label) || GENERIC.has(label)) continue;
    if (CLASS_NAME.test(label) || (/^\.?[A-Za-z_][A-Za-z0-9_]*\(\)$/.test(label) && nameCore(label).length >= 5)) fileOf.set(label, file);
  }
  return fileOf;
}
// the doc comment right above the definition (def = 1-based line): up to 3 comment lines, nearest first; text only (no /// or /** marks, no XML tags)
function docComment(lines: string[], def: number): string {
  const out: string[] = [];
  let walked = 0;
  for (let i = def - 2; i >= 0 && walked < COMMENT_LINES; i--) {
    const t = (lines[i] ?? '').trim();
    if (!/^(\/\/|\/\*|\*)/.test(t)) break;
    walked++;
    const text = t.replace(/^\/\/\/?|^\/\*\*?|\*\/$|^\*/g, '').replace(/<[^>]+>/g, ' ').trim();
    if (text) out.unshift(text);
  }
  return out.join(' ');
}
// the lines of a code file in the project's repo folder (cached per call); null when there is no repo, no file or a file over 2 MB. Never throws.
type LineCache = Map<string, string[] | false>;
function fileLines(project: string, file: string, cache: LineCache): string[] | null {
  try {
    const P = getProject(project);
    if (!P?.repo || !fs.existsSync(P.repo)) return null;
    const key = path.join(P.repo, P.repoBase || '', file.replace(/\\/g, '/'));
    if (!cache.has(key)) {
      let lines: string[] | false = false;
      const st = fs.statSync(key, { throwIfNoEntry: false });
      if (st && st.isFile() && st.size <= MAX_RICH_BYTES) lines = fs.readFileSync(key, 'utf8').split('\n');
      cache.set(key, lines);
    }
    return cache.get(key) || null;
  } catch {
    return null;
  }
}
// the doc comment text above a code definition in the repo ('' when none). Same file reader as richText. --sda uses it.
function commentOf(label: string, file: string, project: string, cache: LineCache = new Map()): string {
  try {
    const lines = fileLines(project, file, cache);
    if (!lines) return '';
    const def = repo.defLine(lines.join('\n'), label.replace(/^\./, '').replace(/\(\)$/, ''));
    return def ? docComment(lines, def) : '';
  } catch {
    return '';
  }
}
// codeText plus the doc comment above the definition and the code body from the project's repo folder: the 12 non-empty lines from the definition, cut to 600 chars.
// cache (a Map) holds each file's lines for one call: false when the file is missing or over 2 MB. Never throws.
function richText(label: string, file: string, project: string, cache: LineCache = new Map()): string {
  const desc = descriptions(project)[label];
  const base = codeText(label, file) + (typeof desc === 'string' && desc ? ' | ' + desc : '');
  try {
    const lines = fileLines(project, file, cache);
    if (!lines) return base;
    const name = label.replace(/^\./, '').replace(/\(\)$/, '');
    const def = repo.defLine(lines.join('\n'), name);   // 1-based, 0 = not found
    if (!def) return base;
    const body: string[] = [];
    for (let i = def - 1; i < lines.length && body.length < BODY_LINES; i++) {   // from the definition line itself (its signature carries the most)
      const t = (lines[i] ?? '').trim();
      if (t) body.push(t);
    }
    const text = body.join(' ').replace(/\s+/g, ' ').slice(0, BODY_CHARS);
    const parts = [docComment(lines, def), text].filter(Boolean);
    return parts.length ? base + ' | ' + parts.join(' ') : base;
  } catch {
    return base;
  }
}
// the role a folder gives to the classes inside it: a class under TicketAggr/ is an aggregate, under Queries/ a query
const ROLE_FOLDER: [RegExp, string][] = [[/Aggr$/, 'aggregate'], [/^Events$/, 'event'], [/^Queries$/, 'query'], [/^Commands$/, 'command'], [/^Controllers$/, 'controller'], [/^Policies$/, 'policy'], [/^Repositories$/, 'repository'], [/\.Domain$/, 'domain'], [/\.Application$/, 'application']];
const roleWords = (file: string | null | undefined) => {
  const segs = (file || '').split('/').slice(0, -1), out: string[] = [];
  for (const seg of segs) for (const [re, w] of ROLE_FOLDER) if (re.test(seg)) out.push(w);
  const i = segs.indexOf('Services');
  const svc = i >= 0 ? segs[i + 1] : undefined;
  if (svc) out.push(svc.replace(/([a-z])([A-Z])/g, '$1 $2'));   // the service a class lives in (Services/<Name>/…) is part of what it is
  return out.join(' ');
};

export { codeText, resetCodeDesc, codeLabels, commentOf, richText, roleWords };
