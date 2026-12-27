// Formats a project map search result as the map text block.
import { getProject } from '../core/projects.ts';
import { ALSO_CHARS, MAX_CHARS, ASK_CHARS, DOC_CHARS, CODE_KEEP, NB_CHARS, defaultProject } from './shared.ts';

// The fields format() reads. SearchResult (src/types/domain.ts) fits this shape.
interface FNode { id?: number | null; label?: string | null; file?: string | null; loc?: string | null; section?: string | null; text?: string | null; exact?: boolean; moved?: boolean }
interface FNb extends FNode { w: number | null }
interface FRes { project?: string; built: number; commit?: string | undefined; docs: { n: FNode }[]; code: { n: FNode; chain?: boolean; nb?: FNb[] }[]; more?: { label: string; id: number }[] | undefined; also?: FRes[]; printed?: (string | null | undefined)[] }
interface Lim { max?: number; docs?: number; code?: number; ids?: boolean | undefined; asked?: boolean | undefined }   // asked: the main block gets ASK_CHARS, not MAX_CHARS
const line = (loc: string | null | undefined) => (loc ?? '').replace(/^L/, '');
// The "(...)" part of a code line or a neighbour line. exact true: the line on disk, with a check mark (" moved" when the name was found in another file); exact false: the file or name is not in the repo; no exact mark: today's text.
const where = (n: FNode, file: string, withLine: boolean) => n.exact === true ? `${file}:${line(n.loc)} ✓${n.moved ? ' moved' : ''}`
  : n.exact === false && n.file ? `${file}, not found in repo`
    : `${file}${withLine && n.loc ? ':' + line(n.loc) : ''}`;
function format(res: FRes | null | undefined, lim: Lim = {}): string {   // lim: a shorter block (max characters, number of docs and code lines) for a second project
  if (!res) return '';
  const printed: (string | null | undefined)[] = [];
  const pj = res.project || defaultProject(), P = pj === undefined ? undefined : getProject(pj), pn = String(P?.label || pj);
  const tag = (n: FNode) => (lim.ids && n.id != null ? `  [${String(pj)}#${n.id}]` : '');
  let out = P?.fallback
    ? `${pn} (general programming and architecture, from public docs; built ${new Date(res.built).toISOString().slice(0, 10)}; background reading, not a rule of this repo):\n`
    : `${pn} map (spreading search over ${P?.graph ? 'docs + code graph' : 'docs'}${res.commit ? ' @' + res.commit.slice(0, 8) : ''}, built ${new Date(res.built).toISOString().slice(0, 10)}; start here, then confirm in the code, the map can be old):\n`;
  const codeLine = (c: FRes['code'][number]) => `- code ${String(c.n.label)} (${where(c.n, String(c.n.file), true)})${c.chain ? ' 2 links away' : ''}`;
  const codes = res.code.slice(0, lim.code ?? 99);
  let keep = lim.max ? 0 : codes.slice(0, CODE_KEEP).reduce((s, c) => s + codeLine(c).length + 1, 0);   // room kept for the first code lines: long docs must not push out an exact code hit
  let tagUsed = 0;   // the ids are outside the limit: an id never pushes a line out
  const add = (s: string, id = '') => { if (out.length - nbUsed - tagUsed + s.length + 1 <= (lim.max ?? (lim.asked ? ASK_CHARS : MAX_CHARS)) - keep) { out += s + id + '\n'; tagUsed += id.length; } };
  let nbUsed = 0;   // neighbor lines have their own budget, so they never push a code hit out
  const addNb = (s: string) => { if (nbUsed + s.length + 1 <= NB_CHARS) { out += s + '\n'; nbUsed += s.length + 1; } };
  for (const d of res.docs.slice(0, lim.docs ?? 99)) { const before = out.length; const text = d.n.text ?? '';
    add(`- doc ${(d.n.file ?? '').replace(/^technical-docs\//, '')}${d.n.loc ? ':' + line(d.n.loc) : ''} > ${d.n.section || '(top)'}: ${text.length > DOC_CHARS ? text.slice(0, DOC_CHARS) + '...' : text}`, tag(d.n)); if (out.length !== before) printed.push(d.n.file); }
  keep = 0;
  for (const c of codes) {
    const before = out.length;
    add(codeLine(c), tag(c.n));
    if (out.length === before) continue;   // the code line did not fit: show no orphan neighbor lines
    printed.push(c.n.file);
    if (!lim.max) for (const x of c.nb || []) addNb(`    ↔ ${String(x.label)} (${where(x, x.file || 'external', false)}) ${(x.w ?? 0) >= 1 ? 'calls/implements' : (x.w ?? 0) >= 0.7 ? 'method' : 'defines/related'}`);
  }
  if (lim.asked && res.more?.length) out += `- more code (names only): ${res.more.map((m) => m.label + tag(m).replace('  ', ' ')).join(', ')}\n`;   // outside the character limit: it never pushes a full line out
  if (!lim.max) for (const a of res.also || []) { out += format(a, { max: ALSO_CHARS, docs: 2, code: 2, ids: lim.ids }); printed.push(...(a.printed || [])); }
  res.printed = [...new Set(printed)];
  return out;
}

export { where, format };
