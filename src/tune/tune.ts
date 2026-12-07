// Optional: tune the meaning model on your own eval questions, score it on a copy of your data, keep it only if it wins.
//   node src/tune/tune.ts [--venv <dir>] [--yes]   the whole run: 5 steps (slow on CPU; see docs/user/TUNING.md)
//                                                  --venv defaults to <dataDir>/tune-venv (made by node src/setup.ts --tune)
//   node src/tune/tune.ts ... --force              keep the tuned model even when the keep rule says roll back (R27)
//   node src/tune/tune.ts ... --no-keep            score and print only: never keep, never change projects.json
//   node src/tune/tune.ts --rollback              remove embedModel from projects.json (config only)
//   node src/tune/tune.ts ... --real               also train on the real questions (rerank-train-cases.json, one per row)
//   node src/tune/tune.ts ... --templates <n>      keep at most n code-name template pairs per project (default: all)
//   node src/tune/tune.ts ... --projects a,b       train and score only these doc sets (default: every set with eval cases)
//   node src/tune/tune.ts ... --sda                add train pairs: a code definition's doc comment is the anchor
//   node src/tune/tune.ts ... --llm-q              add train pairs: each question in code-questions.json is the anchor
//   node src/tune/tune.ts ... --doc-q              add train pairs from doc question files
// Your real data does not change until the scores say keep. The scores run on a copy of the data folder,
// because a model change re-embeds every map and the real maps must stay as they are until the decision.
import fs from 'node:fs';
import path from 'node:path';
import { PATHS } from '../core/entry.ts';
import readline from 'node:readline';
import { spawnSync } from 'node:child_process';
import * as paths from '../core/paths.ts';
import { dbFile } from '../map/shared.ts';
import { writeAtomic } from '../core/rules.ts';
import { loadProjects } from '../core/projects.ts';
import { exportPairs, CODE_CASE_FILES } from './export-pairs.ts';
import { isObj, errCode, errMessage } from '../types/json.ts';

type Env = NodeJS.ProcessEnv;
interface Count { n: number; t: number }
type Counts = Record<string, Count>;
interface Scores { held: Counts; full: Counts; quiet: Counts; code?: Counts }
interface Opts { rollback: boolean; yes: boolean; venv: string | null; force: boolean; noKeep: boolean; real: boolean; templates: number | undefined; train: string[]; sda?: boolean; llmQ?: boolean; docQ?: boolean; projects?: string[] }

const SRC = path.resolve(import.meta.dirname, '..');                  // src/
const BRAIN = PATHS.brain;
const EVAL = PATHS.evalMap;
const TUNED = 'local/gabriel-tuned';
const TRAIN_BASE = 'sentence-transformers/all-MiniLM-L6-v2';   // the PyTorch model the ONNX base model comes from
const STEPS = 5;

// ---- output ----
const bar = (pct: number) => { const w = 6, f = Math.round((w * pct) / 100); return `[${'#'.repeat(f)}${'-'.repeat(w - f)}] ${pct}%`; };
const stepStart = (k: number, label: string) => { console.log(`${bar(Math.round((100 * (k - 1)) / STEPS))} step ${k}/${STEPS} ${label}`); };
const stepDone = (k: number, label: string) => { console.log(`${bar(Math.round((100 * k) / STEPS))} step ${k}/${STEPS} ${label}: done`); };

// ---- child processes: stop on the first failure ----
const exitText = (r: { status: number | null; error?: Error }) => `${r.status != null ? ` (exit ${String(r.status)})` : ''}${r.error ? ` (${r.error.message})` : ''}`;
function run(cmd: string, args: string[], env: Env, what: string) {
  const r = spawnSync(cmd, args, { env, stdio: 'inherit', windowsHide: true });
  if (r.error || r.status !== 0) throw new Error(`${what} failed${exitText(r)}`);
}
function capture(cmd: string, args: string[], env: Env, what: string) {
  const r = spawnSync(cmd, args, { env, encoding: 'utf8', maxBuffer: 256 << 20, windowsHide: true });
  const text = [r.stdout, r.stderr].join('');   // join: both are null when the spawn itself fails (the types say string)
  if (r.error || r.status !== 0) {
    const lines = text.trim().split(/\r?\n/), firstErr = lines.find((l) => /error/i.test(l));   // the cause, then the last lines
    throw new Error(`${what} failed${r.status != null ? ` (exit ${String(r.status)})` : ''}: ${[...new Set([firstErr, ...lines.slice(-3)].filter(Boolean))].join(' | ')}`);
  }
  return text;
}

// ---- files ----
const listDir = (d: string) => (fs.existsSync(d) ? fs.readdirSync(d) : []);
const copyIfThere = (src: string, dst: string) => {
  if (!fs.existsSync(src) || !fs.statSync(src).isFile()) return;
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
};
// read-only folders: hard links (same files, no space used), a copy when the volume does not allow links
function linkTree(src: string, dst: string, skip = new Set<string>()) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dst, { recursive: true });
  for (const e of fs.readdirSync(src, { withFileTypes: true })) {
    if (skip.has(e.name)) continue;
    const s = path.join(src, e.name), d = path.join(dst, e.name);
    if (e.isDirectory()) linkTree(s, d);
    else if (e.isFile()) { try { fs.linkSync(s, d); } catch { fs.copyFileSync(s, d); } }
  }
}

// The copy of the data folder for scoring. Files that get written (maps, vectors, question index, private json) are COPIED:
// a hard link would let a write in the copy change the real file. Models and docs are only read, so they are linked.
function stage(work: string, live?: string | null) {
  const real = paths.dataDir(), T = path.join(work, 'data');
  fs.mkdirSync(T, { recursive: true });
  for (const f of ['mk.db', 'vectors.json', 'graph.json', 'projects.json']) copyIfThere(path.join(real, f), path.join(T, f));
  for (const f of listDir(real)) if (/^dq\..+\.(bin|idx\.json)$/.test(f)) copyIfThere(path.join(real, f), path.join(T, f));
  const sets = path.join(real, 'sets'), old = path.join(real, 'private');
  const priv = fs.existsSync(sets) || !fs.existsSync(old) ? sets : old;
  for (const e of listDir(priv)) {
    const p = path.join(priv, e);
    if (fs.statSync(p).isFile() && e.endsWith('.json')) copyIfThere(p, path.join(T, 'sets', e));
    else if (fs.statSync(p).isDirectory()) for (const f of listDir(p)) if (f.endsWith('.json')) copyIfThere(path.join(p, f), path.join(T, 'sets', e, f));
  }
  // "local" holds tuned models: never linked, so a new export can never write into a real model folder
  linkTree(path.join(real, 'models'), path.join(T, 'models'), new Set(['local']));
  // every doc root inside the data folder (docs/<name>, corpus/tech, …): roots outside it are read in place
  for (const p of loadProjects()) {
    if (!p.root) continue;
    const rel = path.relative(real, p.root);
    if (rel && !rel.startsWith('..') && !path.isAbsolute(rel)) linkTree(p.root, path.join(T, rel));
  }
  if (live) {   // a live model (--no-keep on a kept model): copy it under a fixed name and point the copy's config at it
    const LIVE = 'local/gabriel-live';
    fs.cpSync(path.join(real, 'models', live), path.join(T, 'models', LIVE), { recursive: true });
    const j = JSON.parse(fs.readFileSync(path.join(T, 'projects.json'), 'utf8')) as Record<string, unknown>;
    j.embedModel = LIVE;
    fs.writeFileSync(path.join(T, 'projects.json'), JSON.stringify(j, null, 2) + '\n');
  }
  fs.mkdirSync(path.join(work, 'home'), { recursive: true });   // an empty rules home: the run never reads your ~/.claude
  return T;
}

// ---- config (projects.json): only the embedModel key changes ----
function readConfig(): Record<string, unknown> | null {
  try { const j: unknown = JSON.parse(fs.readFileSync(paths.projectsFile(), 'utf8')); return isObj(j) ? j : {}; } catch (e) { if (errCode(e) === 'ENOENT') return null; throw e; }
}
function setConfigModel(model: string | null) {   // model: an id, or null to remove the key
  // no projects.json yet: write the list the loader derives from the docs folder, so nothing else changes
  const j: Record<string, unknown> = readConfig() || { version: 1, projects: loadProjects().map((p) => ({ name: p.name, root: path.join('docs', p.name) })) };
  if (model) j.embedModel = model; else delete j.embedModel;
  fs.mkdirSync(paths.dataDir(), { recursive: true });
  writeAtomic(paths.projectsFile(), JSON.stringify(j, null, 2) + '\n');
}

function venvPython(venv: string) {
  const py = process.platform === 'win32' ? path.join(venv, 'Scripts', 'python.exe') : path.join(venv, 'bin', 'python');
  if (!fs.existsSync(py)) throw new Error(`python not found at ${py}: create the venv and install src/tune/requirements.txt`);
  return py;
}

// Does this venv's torch see a GPU (Intel xpu or cuda)? 60 s limit: a busy GPU can hang the check.
function venvHasGpu(venv: string) {
  try {
    const r = spawnSync(venvPython(venv), ['-c', 'import sys,torch; sys.exit(0 if (hasattr(torch,"xpu") and torch.xpu.is_available()) or torch.cuda.is_available() else 1)'], { timeout: 60000, windowsHide: true, stdio: 'ignore' });
    return r.status === 0;
  } catch { return false; }
}

// The default venv: the first <dir>/tune-venv* that sees a GPU (reverse name order, so tune-venv-xpu-old comes before tune-venv-xpu), else <dir>/tune-venv (CPU).
function pickVenv(dir: string, probe: (venv: string) => boolean = venvHasGpu) {
  const names = fs.existsSync(dir) ? fs.readdirSync(dir).filter((n) => /^tune-venv/.test(n) && fs.statSync(path.join(dir, n)).isDirectory()).sort().reverse() : [];
  const gpu = names.find((n) => n !== 'tune-venv' && probe(path.join(dir, n)));
  return path.join(dir, gpu || 'tune-venv');
}

// the question index (dq) is embedded with one model: rebuild it for each project that has a question list
function rebuildQuestionIndex(projects: string[], env: Env) {
  for (const p of projects) {
    if (fs.existsSync(path.join(paths.privateDir(p), 'doc-questions.json'))) {
      run(process.execPath, [BRAIN, 'build-dq', '--project', p], env, `question index (${p})`);
    }
  }
}

// ---- scoring ----
// "strict a/b" from the question line, "quiet a/b" from the unrelated line; "-" means no such questions (0/0)
function countOf(text: string, re: RegExp, what: string): Count {
  const m = text.match(re);
  if (!m) throw new Error(`could not read the ${what} line of eval-map`);
  return { n: Number(m[1] || 0), t: Number(m[2] || 0) };
}
function evalMap(project: string, env: Env, casesFile: string | null) {
  const args = [EVAL, '--project', project];
  if (casesFile) args.push('--cases', casesFile);
  const text = capture(process.execPath, args, env, `eval ${project}${casesFile ? ' (held-out)' : ''}`);
  return {
    strict: countOf(text, /^ {2}.+? questions\s+strict (?:(\d+)\/(\d+)|-)/m, 'strict'),
    quiet: countOf(text, /unrelated questions\s+quiet (?:(\d+)\/(\d+)|-)/, 'quiet'),
  };
}
// The case files a project has: main = eval-cases.json (full, quiet, held-out), code = exact, chain and scenario files.
function caseFilesOf(p: string) {
  const dir = paths.privateDir(p);
  return { main: fs.existsSync(path.join(dir, 'eval-cases.json')), code: CODE_CASE_FILES.map((f) => path.join(dir, f)).filter((f) => fs.existsSync(f)) };
}
function measure(label: string, env: Env, projects: string[], work: string) {
  const res: Required<Scores> = { held: {}, full: {}, quiet: {}, code: {} };
  for (const p of projects) {
    const has = caseFilesOf(p);
    const full = has.main ? evalMap(p, env, null) : null;   // a project with only code case files gets the code score only
    if (full) { res.full[p] = full.strict; res.quiet[p] = full.quiet; }
    const hc = path.join(work, 'pairs', `${p}.heldout-cases.json`);
    const n = fs.existsSync(hc) ? (JSON.parse(fs.readFileSync(hc, 'utf8')) as unknown[]).length : 0;
    const held = n ? evalMap(p, env, hc).strict : null;
    if (held) res.held[p] = held;
    // code score: exact, chain and scenario case files in the private folder (only on the machine that has them)
    const codeFiles = has.code;
    let codeTxt = '';
    if (codeFiles.length) {
      const c = { n: 0, t: 0 };
      for (const f of codeFiles) { const r = evalMap(p, env, f).strict; c.n += r.n; c.t += r.t; }
      res.code[p] = c;
      codeTxt = `, code ${c.n}/${c.t}`;
    }
    const parts = [full && `full ${full.strict.n}/${full.strict.t}`, held && `held-out ${held.n}/${held.t}`, full && `quiet ${full.quiet.n}/${full.quiet.t}`, codeTxt.replace(/^, /, '')];
    console.log(`  ${label} ${p}: ${parts.filter(Boolean).join(', ')}`);
  }
  return res;
}
function score(T: string, work: string, projects: string[]) {
  const scrub = (extra: Env) => { const e = { ...process.env, ...extra }; delete e.GABRIEL_EMBED_MODEL; delete e.BRAIN_DATA; return e; };
  const envBase = scrub({ GABRIEL_DATA: T, BRAIN_HOME: path.join(work, 'home') });
  const envTuned = { ...envBase, GABRIEL_EMBED_MODEL: TUNED };
  // both sides use maps built from the same docs (the base side is rebuilt here too, in the copy only)
  run(process.execPath, ['--max-old-space-size=4096', BRAIN, 'build-mk', 'all'], envBase, 'build maps (base)');
  const base = measure('base ', envBase, projects, work);
  run(process.execPath, ['--max-old-space-size=4096', BRAIN, 'build-mk', 'all'], envTuned, 'build maps (tuned)');
  rebuildQuestionIndex(projects, envTuned);
  const tuned = measure('tuned', envTuned, projects, work);
  if (!Object.keys(base.code).length) console.log('no exact/chain cases: code score skipped');
  return { base, tuned };
}

const tot = (obj: Counts) => Object.values(obj).reduce((a, r) => a + r.n, 0);
const totT = (obj: Counts) => Object.values(obj).reduce((a, r) => a + r.t, 0);

// keep rule: held-out total strictly higher; no project's held-out lower by more than 1; full strict not lower; quiet not lower
function decide(base: Scores, tuned: Scores) {
  const reasons: string[] = [];
  if (!(tot(tuned.held) > tot(base.held))) reasons.push(`held-out total did not go up (${tot(base.held)} -> ${tot(tuned.held)})`);
  for (const p of Object.keys(base.held)) {
    const b = base.held[p]?.n ?? 0, a = tuned.held[p]?.n ?? 0;
    if (a - b < -1) reasons.push(`${p} held-out fell by more than 1 (${b} -> ${a})`);
  }
  if (tot(tuned.full) < tot(base.full)) reasons.push(`full strict fell (${tot(base.full)} -> ${tot(tuned.full)})`);
  if (tot(tuned.quiet) < tot(base.quiet)) reasons.push(`quiet fell (${tot(base.quiet)} -> ${tot(tuned.quiet)})`);
  // code is never required to rise; it only must not fall
  if (base.code && tuned.code && tot(tuned.code) < tot(base.code)) reasons.push(`code total fell (${tot(base.code)} -> ${tot(tuned.code)})`);
  return { keep: reasons.length === 0, reasons };
}

function printTable(base: Scores, tuned: Scores) {
  const f = (r: Count | undefined) => `${r?.n ?? 0}/${r?.t ?? 0}`;
  const rows: [string, string, string][] = [];
  for (const p of Object.keys(base.held)) rows.push([`${p} held-out`, f(base.held[p]), f(tuned.held[p])]);
  for (const p of Object.keys(base.full)) rows.push([`${p} full strict`, f(base.full[p]), f(tuned.full[p])]);
  const sum = (o: Counts) => ({ n: tot(o), t: totT(o) });
  rows.push(['held-out total', f(sum(base.held)), f(sum(tuned.held))]);
  rows.push(['full strict total', f(sum(base.full)), f(sum(tuned.full))]);
  rows.push(['quiet total', f(sum(base.quiet)), f(sum(tuned.quiet))]);
  if (base.code && tuned.code && Object.keys(base.code).length) rows.push(['code total', f(sum(base.code)), f(sum(tuned.code))]);
  const w = Math.max(...rows.map((r) => r[0].length), 18);
  console.log('\n' + ['measure'.padEnd(w), 'before'.padStart(9), 'after'.padStart(9), 'change'.padStart(8)].join('  '));
  for (const [label, b, a] of rows) {
    const d = Number(a.split('/')[0]) - Number(b.split('/')[0]);
    console.log([label.padEnd(w), b.padStart(9), a.padStart(9), (d > 0 ? '+' : '') + String(d)].join('  ').replace(/\s+$/, ''));
  }
}

// ---- keep or roll back ----
function keepModel(T: string, projects: string[]) {
  const dst = path.join(paths.modelsDir(), 'local', 'gabriel-tuned');
  fs.rmSync(dst, { recursive: true, force: true });
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.cpSync(path.join(T, 'models', 'local', 'gabriel-tuned'), dst, { recursive: true });
  setConfigModel(TUNED);
  const env = { ...process.env }; delete env.GABRIEL_EMBED_MODEL;
  rebuildQuestionIndex(projects, env);
  console.log(`kept: ${TUNED} is now the meaning model (projects.json embedModel). The next prompt rebuilds each map once, in the background.`);
}
function rollBackModel() {   // the real data was never changed, so only the (unused) real model folder can go
  fs.rmSync(path.join(paths.modelsDir(), 'local', 'gabriel-tuned'), { recursive: true, force: true });
}

// ---- main ----
function parseArgs(argv: string[]): Opts {
  const o: Opts = { rollback: false, yes: false, venv: null, force: false, noKeep: false, real: false, templates: undefined, train: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i] ?? '', v = argv[i + 1];
    if (a === '--rollback') o.rollback = true;
    else if (a === '--force') o.force = true;
    else if (a === '--no-keep') o.noKeep = true;
    else if (a === '--yes') o.yes = true;
    else if (a === '--real') o.real = true;
    else if (a === '--sda') o.sda = true;
    else if (a === '--llm-q') o.llmQ = true;
    else if (a === '--doc-q') o.docQ = true;
    else if (a === '--templates') {
      const n = Number(argv[i + 1]);
      if (argv[i + 1] === undefined || !Number.isInteger(n) || n < 0) throw new Error('--templates needs a whole number');
      o.templates = n; i++;
    }
    else if (a === '--projects') { if (v === undefined) throw new Error('--projects needs a list: a,b'); i++; o.projects = v.split(',').map((s) => s.trim()).filter(Boolean); }
    else if (a === '--venv') { if (v === undefined) throw new Error('--venv needs a folder'); i++; o.venv = path.resolve(v); }
    else if (a === '--train') { if (v === undefined) throw new Error('--train needs a string: "--flag value ..."'); i++; o.train = v.split(/\s+/).filter(Boolean); }
    else throw new Error('unknown argument: ' + a);
  }
  if (o.noKeep && o.force) throw new Error('--no-keep and --force cannot be used together');
  return o;
}

function ask(question: string) {
  return new Promise<boolean>((resolve) => {
    const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    rl.question(question, (answer) => { rl.close(); resolve(/^y(es)?$/i.test(answer.trim())); });
  });
}

async function main(argv: string[]) {
  const o = parseArgs(argv);
  if (o.rollback) {
    const cur = readConfig();
    if (!cur?.embedModel) { console.log('nothing to roll back: projects.json has no embedModel'); return 0; }
    setConfigModel(null);
    rebuildQuestionIndex(loadProjects().map((p) => p.name), { ...process.env, GABRIEL_EMBED_MODEL: '' });
    console.log(`removed embedModel "${cur.embedModel as string}" from projects.json. The next prompt rebuilds each map once with the default model.`);
    return 0;
  }
  const venv = o.venv ?? pickVenv(paths.dataDir());
  console.log(`venv: ${venv}`);
  if (!fs.existsSync(venv)) throw new Error(`no tune venv at ${venv}: run /gabriel:setup --tune first (or node src/setup.ts --tune)`);
  venvPython(venv);   // fails early when the venv has no python
  const cur = readConfig();
  if (cur?.embedModel && !o.noKeep) throw new Error(`projects.json already sets embedModel "${cur.embedModel as string}". Run --rollback first, then tune again.`);
  const projects = loadProjects().map((p) => p.name).filter((n) => { const h = caseFilesOf(n); return h.main || h.code.length > 0; }).filter((n) => !o.projects || o.projects.includes(n));   // --projects: train and score only these sets
  if (!projects.length) throw new Error('no eval cases yet: write eval-cases.json for a project first (docs/user/EVAL.md)');
  if (!fs.existsSync(dbFile())) throw new Error('no map yet: run node src/brain.ts build-mk all first');
  if (!o.yes) {
    if (!process.stdin.isTTY) throw new Error('this run downloads packages and can take a long time: add --yes to start');
    if (!(await ask('Start the tune run? It can take a long time and downloads packages. (y/N) '))) throw new Error('cancelled');
  }

  const work = path.join(paths.dataDir(), 'tune', 'work');
  fs.rmSync(work, { recursive: true, force: true });
  fs.mkdirSync(work, { recursive: true });
  const venvPy = venvPython(venv);
  try {
    const T = stage(work, o.noKeep && typeof cur?.embedModel === 'string' ? cur.embedModel : null);
    stepStart(1, 'export pairs');
    const pairs = exportPairs({ out: path.join(work, 'pairs'), real: o.real, ...(o.templates === undefined ? {} : { templates: o.templates }), sda: o.sda ?? false, llmQ: o.llmQ ?? false, docQ: o.docQ ?? false, projects });
    console.log(`  ${pairs.train} train pairs, ${pairs.heldout} held-out pairs`);
    stepDone(1, 'export pairs');

    stepStart(2, 'train (device: see the "device:" line below)');
    run(venvPy, [path.join(SRC, 'tune', 'train.py'), '--base', TRAIN_BASE, '--pairs', path.join(work, 'pairs'), '--out', path.join(work, 'model'), ...o.train], process.env, 'train');
    stepDone(2, 'train');

    stepStart(3, 'export ONNX');
    run(process.execPath, [PATHS.exportOnnx, '--model', path.join(work, 'model'),
      '--out', path.join(T, 'models', 'local', 'gabriel-tuned'), '--venv', venv], process.env, 'export ONNX');
    stepDone(3, 'export ONNX');

    stepStart(4, 'score on a copy');
    const res = score(T, work, projects);
    stepDone(4, 'score on a copy');

    stepStart(5, 'keep or roll back');
    const d = decide(res.base, res.tuned);
    if (o.noKeep) console.log(`not kept (--no-keep): the keep rule says ${d.keep ? 'keep' : 'roll back'}${d.keep ? '' : ': ' + d.reasons.join('; ')}`);
    else if (d.keep || o.force) {
      if (!d.keep) console.log(`kept by --force (the user chose it). Numbers that fell or failed the rule: ${d.reasons.join('; ')}`);
      keepModel(T, projects);
    }
    else {
      rollBackModel();
      console.log(`rolled back: the current model stays (projects.json unchanged). Numbers that fell or failed the rule: ${d.reasons.join('; ')}`);
    }
    stepDone(5, 'keep or roll back');
    printTable(res.base, res.tuned);
    return 0;
  } finally {
    fs.rmSync(work, { recursive: true, force: true });   // hard links only: the real files stay
  }
}

export { decide, parseArgs, stage, keepModel, caseFilesOf, pickVenv };

if (import.meta.main) {
  main(process.argv.slice(2)).then((code) => { process.exitCode = code; }).catch((e: unknown) => {
    console.error(`stopped: ${errMessage(e)}`);
    process.exitCode = 1;
  });
}
