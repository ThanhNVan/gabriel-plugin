// Formats a project map search result as the map text block.
const { getProject } = require('../core/projects');
const { ALSO_CHARS, MAX_CHARS, DOC_CHARS, CODE_KEEP, NB_CHARS, defaultProject } = require('./shared.js');

// The "(...)" part of a code line or a neighbour line. exact true: the line on disk, with a check mark (" moved" when the name was found in another file); exact false: the file or name is not in the repo; no exact mark: today's text.
const where = (n, file, withLine) => n.exact === true ? `${file}:${n.loc.replace(/^L/, '')} ✓${n.moved ? ' moved' : ''}`
  : n.exact === false && n.file ? `${file}, not found in repo`
    : `${file}${withLine && n.loc ? ':' + n.loc.replace(/^L/, '') : ''}`;
function format(res, lim = {}) {   // lim: a shorter block (max characters, number of docs and code lines) for a second project
  if (!res) return '';
  const printed = [];
  const pj = res.project || defaultProject(), P = getProject(pj) || {}, pn = P.label || pj;
  let out = P.fallback
    ? `${pn} (general programming and architecture, from public docs; built ${new Date(res.built).toISOString().slice(0, 10)}; background reading, not a rule of this repo):\n`
    : `${pn} map (spreading search over ${P.graph ? 'docs + code graph' : 'docs'}${res.commit ? ' @' + res.commit.slice(0, 8) : ''}, built ${new Date(res.built).toISOString().slice(0, 10)}; start here, then confirm in the code, the map can be old):\n`;
  const codeLine = (c) => `- code ${c.n.label} (${where(c.n, c.n.file, true)})${c.chain ? ' 2 links away' : ''}`;
  const codes = res.code.slice(0, lim.code ?? 99);
  let keep = lim.max ? 0 : codes.slice(0, CODE_KEEP).reduce((s, c) => s + codeLine(c).length + 1, 0);   // room kept for the first code lines: long docs must not push out an exact code hit
  const add = (s) => { if (out.length - nbUsed + s.length + 1 <= (lim.max ?? MAX_CHARS) - keep) out += s + '\n'; };
  let nbUsed = 0;   // neighbor lines have their own budget, so they never push a code hit out
  const addNb = (s) => { if (nbUsed + s.length + 1 <= NB_CHARS) { out += s + '\n'; nbUsed += s.length + 1; } };
  for (const d of res.docs.slice(0, lim.docs ?? 99)) { const before = out.length; add(`- doc ${d.n.file.replace(/^technical-docs\//, '')}${d.n.loc ? ':' + d.n.loc.replace(/^L/, '') : ''} > ${d.n.section || '(top)'}: ${d.n.text.length > DOC_CHARS ? d.n.text.slice(0, DOC_CHARS) + '...' : d.n.text}`); if (out.length !== before) printed.push(d.n.file); }
  keep = 0;
  for (const c of codes) {
    const before = out.length;
    add(codeLine(c));
    if (out.length === before) continue;   // the code line did not fit: show no orphan neighbor lines
    printed.push(c.n.file);
    if (!lim.max) for (const x of c.nb || []) addNb(`    ↔ ${x.label} (${where(x, x.file || 'external', false)}) ${x.w >= 1 ? 'calls/implements' : x.w >= 0.7 ? 'method' : 'defines/related'}`);
  }
  if (!lim.max) for (const a of res.also || []) { out += format(a, { max: ALSO_CHARS, docs: 2, code: 2 }); printed.push(...(a.printed || [])); }
  res.printed = [...new Set(printed)];
  return out;
}

module.exports = { where, format };
