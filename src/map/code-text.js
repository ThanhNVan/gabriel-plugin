// The text of a code node for the project map: label words, doc comments and descriptions.
const fs = require('fs');
const path = require('path');
const paths = require('../core/paths.js');
const repo = require('./repo.js');
const { getProject } = require('../core/projects');
const { GENERIC, CLASS_NAME, camel, nameCore } = require('./shared.js');
// the text embedded for a class name: its words, then the last 4 folders of its file (the file name is left out)
const codeText = (label, file) => {
  const parts = String(file || '').replace(/\\/g, '/').split('/');
  parts.pop();
  return camel(nameCore(label)).replace(/[_.]+/g, ' ').trim().toLowerCase() + ' | ' + parts.slice(-4).join(' ');
};
const MAX_RICH_BYTES = 2 * 1024 * 1024, BODY_LINES = 12, BODY_CHARS = 600, COMMENT_LINES = 3;
const codeDesc = new Map();
function resetCodeDesc() { codeDesc.clear(); }
function descriptions(project) {
  if (!codeDesc.has(project)) {
    let data = {};
    try {
      const value = JSON.parse(fs.readFileSync(path.join(paths.privateDir(project), 'code-desc.json'), 'utf8'));
      if (value && typeof value === 'object' && !Array.isArray(value)) data = value;
    } catch { /* missing or invalid file */ }
    codeDesc.set(project, data);
  }
  return codeDesc.get(project);
}
function codeLabels(db, project) {
  const fileOf = new Map();
  const where = project === undefined ? '' : ' AND project = ?';
  const stmt = db.prepare("SELECT label, file, deg FROM nodes WHERE kind = 'code' AND file != ''" + where + ' ORDER BY deg ASC');
  for (const r of (project === undefined ? stmt.all() : stmt.all(project))) {
    if (fileOf.has(r.label) || GENERIC.has(r.label)) continue;
    if (CLASS_NAME.test(r.label) || (/^\.?[A-Za-z_][A-Za-z0-9_]*\(\)$/.test(r.label) && nameCore(r.label).length >= 5)) fileOf.set(r.label, r.file);
  }
  return fileOf;
}
// the doc comment right above the definition (def = 1-based line): up to 3 comment lines, nearest first; text only (no /// or /** marks, no XML tags)
function docComment(lines, def) {
  const out = [];
  let walked = 0;
  for (let i = def - 2; i >= 0 && walked < COMMENT_LINES; i--) {
    const t = lines[i].trim();
    if (!/^(\/\/|\/\*|\*)/.test(t)) break;
    walked++;
    const text = t.replace(/^\/\/\/?|^\/\*\*?|\*\/$|^\*/g, '').replace(/<[^>]+>/g, ' ').trim();
    if (text) out.unshift(text);
  }
  return out.join(' ');
}
// the lines of a code file in the project's repo folder (cached per call); null when there is no repo, no file or a file over 2 MB. Never throws.
function fileLines(project, file, cache) {
  try {
    const P = getProject(project) || {};
    if (!P.repo || !fs.existsSync(P.repo)) return null;
    const key = path.join(P.repo, P.repoBase || '', String(file).replace(/\\/g, '/'));
    if (!cache.has(key)) {
      let lines = false;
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
function commentOf(label, file, project, cache = new Map()) {
  try {
    const lines = fileLines(project, file, cache);
    if (!lines) return '';
    const def = repo.defLine(lines.join('\n'), String(label).replace(/^\./, '').replace(/\(\)$/, ''));
    return def ? docComment(lines, def) : '';
  } catch {
    return '';
  }
}
// codeText plus the doc comment above the definition and the code body from the project's repo folder: the 12 non-empty lines from the definition, cut to 600 chars.
// cache (a Map) holds each file's lines for one call: false when the file is missing or over 2 MB. Never throws.
function richText(label, file, project, cache = new Map()) {
  const desc = descriptions(project)[label];
  const base = codeText(label, file) + (typeof desc === 'string' && desc ? ' | ' + desc : '');
  try {
    const lines = fileLines(project, file, cache);
    if (!lines) return base;
    const name = String(label).replace(/^\./, '').replace(/\(\)$/, '');
    const def = repo.defLine(lines.join('\n'), name);   // 1-based, 0 = not found
    if (!def) return base;
    const body = [];
    for (let i = def - 1; i < lines.length && body.length < BODY_LINES; i++) {   // from the definition line itself (its signature carries the most)
      const t = lines[i].trim();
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
const ROLE_FOLDER = [[/Aggr$/, 'aggregate'], [/^Events$/, 'event'], [/^Queries$/, 'query'], [/^Commands$/, 'command'], [/^Controllers$/, 'controller'], [/^Policies$/, 'policy'], [/^Repositories$/, 'repository'], [/\.Domain$/, 'domain'], [/\.Application$/, 'application']];
const roleWords = (file) => {
  const segs = String(file || '').split('/').slice(0, -1), out = [];
  for (const seg of segs) for (const [re, w] of ROLE_FOLDER) if (re.test(seg)) out.push(w);
  const i = segs.indexOf('Services');
  if (i >= 0 && segs[i + 1]) out.push(segs[i + 1].replace(/([a-z])([A-Z])/g, '$1 $2'));   // the service a class lives in (Services/<Name>/…) is part of what it is
  return out.join(' ');
};

module.exports = { codeText, resetCodeDesc, codeLabels, commentOf, richText, roleWords };
