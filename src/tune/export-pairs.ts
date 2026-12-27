// Training pairs for the optional embedding fine-tune (see docs/user/TUNING.md). Reads the eval cases and the map, writes JSON lines.
//   node src/tune/export-pairs.ts [--projects a,b] [--out <dir>] [--seed 42] [--min 50] [--no-code] [--real] [--templates <n>] [--sda]
// A pair = one case's question (anchor) and the first doc section it matches (positive). One pair per case.
// The split is BY DOC FILE: a seeded shuffle of the files, about 20% go to held-out. A file never sits on both sides.
// Code pairs (class names, src/tune/code-pairs.ts) are added to pairs.train.jsonl only; --no-code leaves them out.
// --templates <n> keeps at most n code pairs per project (seeded sample). --real adds one train pair per row of
// <privateDir>/rerank-train-cases.json (anchor = q, positive = the matched code node's text); never held-out.
// Writes to <out> (default <data>/tune): pairs.train.jsonl, pairs.heldout.jsonl, split.json, <project>.heldout-cases.json.
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import * as paths from '../core/paths.ts';
import { loadProjects, getProject } from '../core/projects.ts';
import { dbFile } from '../map/shared.ts';
import { embedText } from '../core/embed.ts';
import { codePairs, questionKey } from './code-pairs.ts';
import { richText, commentOf, codeText } from '../map/code-text.ts';
import { mulberry32 } from '../learn/nn-rank.ts';
import { txt } from '../map/search-code.ts';
import { isObj, errMessage } from '../types/json.ts';

// One case of an eval-cases*.json or rerank-train-cases.json file. ponytail: the owner's files, trusted like the JS code
interface TuneCase { id?: string; q: string; doc?: string; sec?: string; none?: boolean; code?: string; file?: string; project?: string; target?: { label: string; file: string } }
const readCases = (file: string) => JSON.parse(fs.readFileSync(file, 'utf8')) as TuneCase[];
interface CodeRow { label: string; file: string }
interface PairOpts { projects?: string[]; out?: string; seed?: number; min?: number; code?: boolean; real?: boolean; templates?: number; sda?: boolean; llmQ?: boolean; docQ?: boolean }

const HELD_SHARE = 0.2;
const CODE_CASE_FILES = ['eval-cases-exact.json', 'eval-cases-chain.json', 'eval-cases-scenario.json', 'eval-cases-written.json'];   // scored as the code total in tune.ts
const CASE_FILES = ['eval-cases.json', ...CODE_CASE_FILES];

// Same seed = same numbers = same split (mulberry32 is the seeded random number generator).
function seededShuffle<T>(list: T[], seed: number): T[] {
  const rnd = mulberry32(seed), a = list.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    const x = a[i] as T; a[i] = a[j] as T; a[j] = x;   // i and j are in range
  }
  return a;
}

const casesFile = (name: string) => path.join(paths.privateDir(name), 'eval-cases.json');
const realCasesFile = (name: string) => path.join(paths.privateDir(name), 'rerank-train-cases.json');
const projectsWithCases = () => loadProjects().map((p) => p.name).filter((n) => fs.existsSync(casesFile(n)));

// Lower-cased eval questions (q) of every case file of the given projects. Code anchors equal to one are dropped.
function caseQuestionSkip(names: Iterable<string>) {
  const skip = new Set<string>();
  for (const name of names) {
    const dir = paths.privateDir(name);
    const extra = fs.existsSync(dir) ? fs.readdirSync(dir).filter((f) => f.endsWith('-do-not-train.json')) : [];
    for (const f of [...CASE_FILES, ...extra]) {
      const fp = path.join(dir, f);
      if (fs.existsSync(fp)) for (const c of readCases(fp) as (TuneCase | null)[]) if (c?.q) skip.add(questionKey(c.q));
    }
  }
  return skip;
}

// --sda: the doc comment above a code definition, kept as an anchor when it has 4+ words, no name core of the label, and is not an eval question.
function sdaAnchor(comment: string, label: string, skip: Set<string>) {
  const text = (comment || '').trim();
  if (text.split(/\s+/).filter(Boolean).length < 4) return null;
  const core = label.replace(/^\./, '').replace(/\(\)$/, '').toLowerCase();
  if (text.toLowerCase().includes(core) || skip.has(questionKey(text))) return null;
  return text;
}

// opts: projects (names), out (folder), seed (default 42), min (default 50 training pairs),
// real (bool: add the real questions), templates (whole number: cap on code pairs per project; default all),
// sda (bool: add train pairs whose anchor is a code definition's doc comment), llmQ (bool: add train pairs from code-questions.json)
function exportPairs(opts: PairOpts = {}) {
  const seed = opts.seed ?? 42, min = opts.min ?? 50;
  const tcap = opts.templates ?? null;
  if (tcap !== null && !(Number.isInteger(tcap) && tcap >= 0)) throw new Error('templates needs a whole number');
  const out = opts.out || path.join(paths.dataDir(), 'tune');
  const names = (opts.projects || projectsWithCases()).filter((n) => fs.existsSync(casesFile(n)));   // doc pairs: projects with eval-cases.json (a code-only project adds none)
  const codeNames = opts.projects || loadProjects().map((p) => p.name);   // code pairs: every project (one with no code rows adds none)
  const file = dbFile();
  if (!fs.existsSync(file)) throw new Error('no map database yet: run node src/brain.ts build-mk all first');

  const db = new DatabaseSync(file, { readOnly: true });
  const matched: { project: string; c: TuneCase; row: { file: string; section: string; text: string } }[] = [];   // { project, c, row }: a case with the first doc section it matches
  const codeByProject = new Map<string, { rows: CodeRow[]; skip: Set<string> }>();   // project -> { rows, skip }: class names (first row per label, lowest deg)
  const docsByProject = new Map<string, Map<string, { file: string; section: string; text: string }>>();
  let unmatched = 0;
  const realRows: { anchor: string; positive: string; project: string; id: string | undefined }[] = [];   // real questions (--real): { anchor, positive, project, id }
  const rcache = new Map<string, string[] | false>();   // file lines for richText (one cache for the whole export)
  let realSkipped = 0, realDropped = 0;
  try {
    for (const name of names) {
      if (!getProject(name)) throw new Error('unknown project: ' + name);
      const cases = readCases(casesFile(name)).filter((c) => c.doc && !c.none);
      // same matching as eval/eval-map.ts judge(): case-insensitive regexes on the doc file and the section
      const docs = db.prepare("SELECT id, key, file, section, text FROM nodes WHERE kind = 'doc' AND project = ? ORDER BY id").all(name).map((r) => ({ key: txt(r, 'key'), file: txt(r, 'file'), section: txt(r, 'section'), text: txt(r, 'text') }));
      docsByProject.set(name, new Map(docs.map((r) => [r.key, r])));
      for (const c of cases) {
        const docRe = new RegExp(c.doc ?? '', 'i'), secRe = c.sec ? new RegExp(c.sec, 'i') : null;
        const row = docs.find((r) => docRe.test(r.file) && (!secRe || secRe.test(r.section || '')));
        if (row) matched.push({ project: name, c, row }); else unmatched++;
      }
    }
    // every eval question of EVERY project: a code anchor equal to one is dropped (no eval text in training).
    // One list for all projects: a template made from one project's code can equal another project's question.
    const skip = caseQuestionSkip(new Set([...names, ...codeNames]));
    for (const name of opts.code === false ? [] : codeNames) {
      if (!getProject(name)) throw new Error('unknown project: ' + name);
      const seen = new Set<string>(), rows: CodeRow[] = [];
      const raw = db.prepare("SELECT label, file, deg FROM nodes WHERE kind = 'code' AND file != '' AND project = ? ORDER BY deg ASC").all(name);
      for (const r of raw) {
        const label = txt(r, 'label');
        if (!/^[A-Za-z][A-Za-z0-9]{4,}$/.test(label) || seen.has(label)) continue;   // same label filter as build() in mk.ts
        seen.add(label); rows.push({ label, file: txt(r, 'file') });
      }
      codeByProject.set(name, { rows, skip });
    }
    // real questions: a row whose q is an eval question is dropped; a row whose code regex (and file regex) match no node is skipped
    if (opts.real) {
      for (const name of codeNames) {
        const fp = realCasesFile(name);
        if (!fs.existsSync(fp)) continue;
        const nodes = db.prepare("SELECT label, file FROM nodes WHERE kind = 'code' AND file != '' AND project = ? ORDER BY deg ASC").all(name).map((r) => ({ label: txt(r, 'label'), file: txt(r, 'file') }));
        for (const c of readCases(fp)) {
          const q = c.q || '';
          if (skip.has(questionKey(q))) { realDropped++; continue; }
          const codeRe = new RegExp(c.code ?? '', 'i'), fileRe = c.file ? new RegExp(c.file, 'i') : null;
          const n = nodes.find((r) => codeRe.test(r.label) && (!fileRe || fileRe.test(r.file.replace(/\\/g, '/'))));
          if (!n) { realSkipped++; continue; }
          realRows.push({ anchor: q, positive: richText(n.label, n.file, name, rcache), project: name, id: c.id });
        }
      }
    }
  } finally { db.close(); }

  // split by doc file name (across projects too, so a shared file cannot leak into training)
  const files = [...new Set(matched.map((m) => m.row.file))].sort();
  if (files.length < 2) throw new Error(`too few doc files with eval cases: need at least 2, have ${files.length}`);
  const nHeld = Math.min(files.length - 1, Math.max(1, Math.round(files.length * HELD_SHARE)));
  const heldFiles = new Set(seededShuffle(files, seed).slice(0, nHeld));

  const train: Record<string, unknown>[] = [], heldout: Record<string, unknown>[] = [];
  const heldCases: Record<string, TuneCase[]> = Object.fromEntries(names.map((n) => [n, []]));
  for (const m of matched) {
    const pair = { anchor: m.c.q, positive: embedText(m.row), project: m.project, file: m.row.file, id: m.c.id };
    if (heldFiles.has(m.row.file)) { heldout.push(pair); heldCases[m.project]?.push(m.c); } else train.push(pair);
  }
  if (train.length < min) throw new Error(`too few cases: add or review more in eval-cases.json (have ${train.length}, need ${min})`);

  // code pairs go to training only; the held-out side stays eval questions
  const codeCounts: Record<string, number> = {};
  for (const [name, { rows, skip }] of codeByProject) {
    let cp = codePairs(rows, { seed, skip, project: name }).map((p) => ({ ...p, project: name }));
    if (tcap !== null && cp.length > tcap) {   // seeded sample of tcap pairs, kept in their original order
      const keep = new Set(seededShuffle(cp.map((_, i) => i), seed).slice(0, tcap));
      cp = cp.filter((_, i) => keep.has(i));
    }
    codeCounts[name] = cp.length;
    train.push(...cp);
  }
  train.push(...realRows);
  // --llm-q pairs: questions from <privateDir>/code-questions.json, train only; an eval question is dropped
  const llmPairs: Record<string, unknown>[] = [];
  if (opts.llmQ) {
    for (const [name, { rows, skip }] of codeByProject) {
      const fp = path.join(paths.privateDir(name), 'code-questions.json');
      if (!fs.existsSync(fp)) continue;
      const fileOf = new Map(rows.map((r) => [r.label, r.file]));
      const parsed: unknown = JSON.parse(fs.readFileSync(fp, 'utf8'));
      for (const [label, qs] of Object.entries(isObj(parsed) ? parsed : {})) {
        const file = fileOf.get(label);
        if (file === undefined || !Array.isArray(qs)) continue;
        for (const q of qs) {
          if (typeof q !== 'string' || skip.has(questionKey(q))) continue;
          llmPairs.push({ anchor: q, positive: richText(label, file, name, rcache), project: name, kind: 'llm-q' });
        }
      }
    }
  }
  train.push(...llmPairs);
  // --doc-q pairs: doc questions go to training only.
  const docQPairs: Record<string, unknown>[] = [];
  let docQSkipped = 0;
  if (opts.docQ) {
    const skip = caseQuestionSkip(new Set([...names, ...codeNames]));
    const seen = new Set<string>();
    for (const name of names) {
      const dir = paths.privateDir(name), docs = docsByProject.get(name);
      const add = (key: string, q: unknown) => {
        if (typeof q !== 'string' || !q.trim()) return;
        const row = docs?.get(key);
        if (!row || skip.has(questionKey(q)) || heldFiles.has(row.file)) { docQSkipped++; return; }
        const id = JSON.stringify([name, key, q]);
        if (seen.has(id)) return;
        seen.add(id);
        docQPairs.push({ anchor: q, positive: embedText(row), project: name, file: row.file, kind: 'doc-q' });
      };
      const fp = path.join(dir, 'doc-questions.json');
      if (fs.existsSync(fp)) {
        const parsed: unknown = JSON.parse(fs.readFileSync(fp, 'utf8'));
        for (const [key, qs] of Object.entries(isObj(parsed) ? parsed : {})) {
          if (Array.isArray(qs)) for (const q of qs) add(key, q);
        }
      }
      for (const f of fs.readdirSync(dir).filter((f) => /^section-questions-.*\.json$/.test(f)).sort()) {
        const parsed: unknown = JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8'));
        if (Array.isArray(parsed)) for (const item of parsed) {
          if (isObj(item) && typeof item.dqKey === 'string') add(item.dqKey, item.q);
        }
      }
    }
  }
  train.push(...docQPairs);
  // --sda pairs: train only (the held-out side stays eval questions)
  const sdaPairs: Record<string, unknown>[] = [];
  if (opts.sda) {
    const sdaCache = new Map<string, string[] | false>();
    for (const [name, { rows, skip }] of codeByProject) {
      for (const r of rows) {
        const anchor = sdaAnchor(commentOf(r.label, r.file, name, sdaCache), r.label, skip);
        if (anchor) sdaPairs.push({ anchor, positive: codeText(r.label, r.file), project: name, kind: 'sda' });
      }
    }
  }
  train.push(...sdaPairs);

  fs.mkdirSync(out, { recursive: true });
  const jsonl = (rows: unknown[]) => rows.map((r) => JSON.stringify(r)).join('\n') + (rows.length ? '\n' : '');
  fs.writeFileSync(path.join(out, 'pairs.train.jsonl'), jsonl(train));
  fs.writeFileSync(path.join(out, 'pairs.heldout.jsonl'), jsonl(heldout));
  for (const n of names) fs.writeFileSync(path.join(out, `${n}.heldout-cases.json`), JSON.stringify(heldCases[n], null, 2) + '\n');
  const split = {
    seed, held_share: HELD_SHARE, unit: 'doc file',
    train_files: files.filter((f) => !heldFiles.has(f)), heldout_files: [...heldFiles].sort(),
  };
  fs.writeFileSync(path.join(out, 'split.json'), JSON.stringify(split, null, 2) + '\n');
  const templatePairs = Object.values(codeCounts).reduce((s, n) => s + n, 0);
  return {
    out, seed, train: train.length, heldout: heldout.length, unmatched, trainFiles: split.train_files.length, heldoutFiles: split.heldout_files.length, codeCounts,
    docPairs: matched.length, templatePairs, realPairs: realRows.length, realSkipped, realDropped, sdaPairs: sdaPairs.length, llmPairs: llmPairs.length, docQPairs: docQPairs.length, docQSkipped,
  };
}

const USAGE = `usage: node src/tune/export-pairs.ts [--projects a,b] [--out <dir>] [--seed 42] [--min 50] [--no-code] [--real] [--templates <n>] [--sda] [--llm-q] [--doc-q]
  --projects a,b   projects to export (default: every project with eval cases)
  --out <dir>      output folder (default <data>/tune)
  --seed <n>       seed for the file split and the code templates (default 42)
  --min <n>        refuse when training pairs are fewer (default 50)
  --no-code        leave the code-name pairs out of pairs.train.jsonl
  --real           add one train pair per row of each project's rerank-train-cases.json
  --templates <n>  keep at most n code-name pairs per project (seeded sample; default all)
  --sda            add train pairs: a code definition's doc comment is the anchor
  --llm-q          add train pairs: each question in <privateDir>/code-questions.json is the anchor
  --doc-q          add train pairs from doc question files
  --help           show this text`;

function parseArgs(argv: string[]): PairOpts {
  const o: PairOpts = {};
  const intArg = (name: string, v: string) => { const n = Number(v); if (!Number.isInteger(n) || n < 0) throw new Error(`${name} needs a whole number`); return n; };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i] ?? '', next = (): string => { const v = argv[i + 1]; if (v === undefined) throw new Error(`${a} needs a value`); i++; return v; };
    if (a === '--projects') o.projects = next().split(',').map((s) => s.trim()).filter(Boolean);
    else if (a === '--out') o.out = path.resolve(next());
    else if (a === '--seed') o.seed = intArg(a, next());
    else if (a === '--min') o.min = intArg(a, next());
    else if (a === '--no-code') o.code = false;
    else if (a === '--real') o.real = true;
    else if (a === '--templates') o.templates = intArg(a, next());
    else if (a === '--sda') o.sda = true;
    else if (a === '--llm-q') o.llmQ = true;
    else if (a === '--doc-q') o.docQ = true;
    else throw new Error('unknown argument: ' + a);
  }
  return o;
}

export type { TuneCase };
export { readCases, exportPairs, parseArgs, caseQuestionSkip, mulberry32, seededShuffle, CODE_CASE_FILES, CASE_FILES };

if (import.meta.main) {
  try {
    if (process.argv.slice(2).includes('--help')) { console.log(USAGE); process.exit(0); }
    const r = exportPairs(parseArgs(process.argv.slice(2)));
    console.log(`pairs: ${r.train} train, ${r.heldout} held-out (files: ${r.trainFiles} train, ${r.heldoutFiles} held-out, seed ${r.seed})`);
    for (const [name, n] of Object.entries(r.codeCounts)) console.log(`code pairs: ${n} (${name})`);
    console.log(`pair counts: doc ${r.docPairs}, template ${r.templatePairs}, real ${r.realPairs}, real skipped ${r.realSkipped} (real dropped as eval questions: ${r.realDropped})`);
    console.log(`sda pairs: ${r.sdaPairs}`);
    console.log(`llm-q pairs: ${r.llmPairs}`);
    console.log(`doc-q pairs: ${r.docQPairs}`);
    if (r.unmatched) console.log(`cases with no matching doc section (skipped): ${r.unmatched}`);
    console.log(`written to ${r.out}`);
  } catch (e) {
    console.error(errMessage(e));
    process.exitCode = 1;
  }
}
