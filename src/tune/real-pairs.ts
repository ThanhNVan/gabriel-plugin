// Reranker training pairs from REAL labelled questions (the cases a user wrote for each project).
// Input per project: <privateDir(p)>/rerank-train-cases.json, an array of {id, q, code, file?, project, target?}:
//   code: regex for the answer's label; file: optional regex for the end of its path; target: {label, file} used when the answer is not in the search pool.
//   realPairs(cases, searchFn(c) -> search result | null, {negs, textOf(label, file, c)}) -> {rows: {q, pos, negs, project}[], stats}
//   node src/tune/real-pairs.ts --out <dir> [--negs 7] [--projects a,b] [--rich]   (writes <dir>/pairs.real.jsonl)
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { dbFile } from '../map/shared.ts';
import { search } from '../map/search.ts';
import { codeText } from '../map/code-text.ts';
import * as paths from '../core/paths.ts';
import * as rules from '../core/rules.ts';
import { loadProjects } from '../core/projects.ts';
import { getEmbedder } from '../core/embed.ts';
import { richText } from '../learn/rerank.ts';
import { txt } from '../map/search-code.ts';
import { readCases } from './export-pairs.ts';
import type { TuneCase } from './export-pairs.ts';
import type { DatabaseSync as Db } from 'node:sqlite';
import { errMessage } from '../types/json.ts';

interface Item { label: string; file: string }
type TextOf = (label: string, file: string, c: TuneCase) => string;

const CASES = 'rerank-train-cases.json';
const casesFile = (name: string) => path.join(paths.privateDir(name), CASES);
const normPath = (f: string) => f.replace(/\\/g, '/');

// the label regex and the full matcher (label + file) of one case
function matchersOf(c: TuneCase) {
  const re = new RegExp(c.code ?? '', 'i'), fre = c.file ? new RegExp(c.file, 'i') : null;
  return { re, match: (x: Item) => re.test(x.label) && (!fre || fre.test(normPath(x.file))) };
}

function realPairs(cases: TuneCase[], searchFn: (c: TuneCase) => { pool?: Item[] | undefined } | null, { negs = 7, textOf = codeText }: { negs?: number; textOf?: TextOf } = {}) {
  const rows: { q: string; pos: string; negs: string[]; project: string | undefined }[] = [], stats = { cases: 0, inPool: 0, notInPool: 0, noResult: 0 };
  for (const c of cases) {
    stats.cases++;
    const res = searchFn(c);
    if (!res) { stats.noResult++; continue; }
    const { re, match } = matchersOf(c);
    const pool = res.pool || [];
    let item: Item | undefined = pool.find(match);
    if (item) stats.inPool++;
    else if (c.target) { item = c.target; stats.notInPool++; }
    else continue;
    const pos = textOf(item.label, item.file, c);
    const seen = new Set([pos]), picked: string[] = [];
    for (const x of pool) {
      if (picked.length >= negs) break;
      if (re.test(x.label)) continue;   // a negative must not carry the answer's label
      const t = textOf(x.label, x.file, c);
      if (seen.has(t)) continue;
      seen.add(t); picked.push(t);
    }
    if (!picked.length) continue;
    rows.push({ q: c.q, pos, negs: picked, project: c.project });
  }
  return { rows, stats };
}

const USAGE = `usage: node src/tune/real-pairs.ts --out <dir> [--negs 7] [--projects a,b]
  --out <dir>      output folder (required); writes pairs.real.jsonl
  --negs <n>       negative texts per pair (default 7)
  --projects a,b   only these projects (default: every project with ${CASES})
  --rich           code body from the repo folder too (richText), not only the name and path
  --help           show this text`;

function parseArgs(argv: string[]) {
  const o: { out?: string; negs?: number; projects?: string[]; rich?: boolean } = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i] ?? '', next = (): string => { const v = argv[i + 1]; if (v === undefined) throw new Error(`${a} needs a value`); i++; return v; };
    if (a === '--out') o.out = path.resolve(next());
    else if (a === '--negs') { const n = Number(next()); if (!Number.isInteger(n) || n < 0) throw new Error('--negs needs a whole number'); o.negs = n; }
    else if (a === '--projects') o.projects = next().split(',').map((s) => s.trim()).filter(Boolean);
    else if (a === '--rich') o.rich = true;
    else throw new Error('unknown argument: ' + a);
  }
  const out = o.out;
  if (!out) throw new Error('--out <dir> is required');
  return { ...o, out };
}

// the first code node of the project that matches the case (used when the answer is not in the pool)
function targetFinder(db: Db, project: string) {
  const nodes = db.prepare("SELECT label, file FROM nodes WHERE project = ? AND kind = 'code' AND file != ''").all(project).map((x) => ({ label: txt(x, 'label'), file: txt(x, 'file') }));
  return (c: TuneCase) => {
    const { match } = matchersOf(c);
    return nodes.find(match) ?? null;
  };
}

async function run(opts: { out: string; negs?: number; projects?: string[]; rich?: boolean }) {
  const embed = await getEmbedder(false);
  if (!embed) throw new Error('embedding model not installed: run node src/brain.js setup');
  const home = rules.homeDir(), dbPath = dbFile(home);
  if (!fs.existsSync(dbPath)) throw new Error('no map database yet: run node src/brain.js build-mk all first');
  const all = loadProjects().map((p) => p.name);
  const names = (opts.projects || all).filter((n) => {
    if (fs.existsSync(casesFile(n))) return true;
    console.log(`skip ${n}: no ${CASES}`);
    return false;
  });

  const db = new DatabaseSync(dbPath, { readOnly: true });
  const lines: string[] = [], counts: Record<string, number> = {};
  try {
    for (const name of names) {
      const cases = readCases(casesFile(name));
      const findTarget = targetFinder(db, name);
      const results = new Map<TuneCase, ReturnType<typeof search>>(), richCache = new Map<string, string[] | false>();
      let last = -10;
      for (let i = 0; i < cases.length; i++) {
        const c0 = cases[i]; if (!c0) continue;
        const c: TuneCase = { ...c0, project: c0.project || name };
        const [pv] = await embed([c.q.slice(0, 500)]);
        const res = search(home, c.q, { pv: pv ?? null, learn: false, project: name, pool: true });
        if (res && !(res.pool || []).some(matchersOf(c).match)) { const t = c.target || findTarget(c); if (t) c.target = t; else delete c.target; }
        results.set(c, res);
        const pct = Math.floor((100 * (i + 1)) / cases.length);
        if (pct >= last + 10 || pct === 100) { last = pct; console.log(`${name} ${pct}%`); }
      }
      const textOf: TextOf = opts.rich ? (label, file, c) => richText(label, file, c.project ?? '', richCache) : codeText;
      const r = realPairs([...results.keys()], (c) => results.get(c) ?? null, { negs: opts.negs ?? 7, textOf });
      const s = r.stats;
      console.log(`real pairs: ${r.rows.length} (${name}) in pool ${s.inPool}, not in pool ${s.notInPool}, no result ${s.noResult}`);
      counts[name] = r.rows.length;
      for (const row of r.rows) lines.push(JSON.stringify(row));
    }
  } finally { db.close(); }

  fs.mkdirSync(opts.out, { recursive: true });
  fs.writeFileSync(path.join(opts.out, 'pairs.real.jsonl'), lines.map((l) => l + '\n').join(''));
  return { counts, total: lines.length, out: opts.out };
}

export { realPairs };

if (import.meta.main) {
  (async () => {
    if (process.argv.slice(2).includes('--help')) { console.log(USAGE); return; }
    const t0 = Date.now();
    const r = await run(parseArgs(process.argv.slice(2)));
    console.log(`real pairs: ${r.total} (total)`);
    console.log(`written to ${r.out}`);
    console.log(`time: ${((Date.now() - t0) / 1000).toFixed(1)} s`);
  })().catch((e: unknown) => {
    console.error(errMessage(e));
    process.exitCode = 1;
  });
}
