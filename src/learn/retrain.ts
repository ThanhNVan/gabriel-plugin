// Retrain one project's doc ranking. The new weights are kept only when they do not lower the strict score.
//   node src/learn/retrain.ts [name] [--force]     (default: the default project; --force keeps the new weights even if strict falls)
// 1. No eval-cases.json yet: write suggested cases (eval/suggest-cases.ts) and stop. You review and save them, then run again.
// 2. Rebuild the project's map (brain.ts build-mk), score the current weights (eval-map), train new weights into a temp file (train-rank --out),
//    score those (eval-map --rank). Copy them to the project's rank file only when the new strict count is not lower (--force: always).
//    Before a kept file replaces an existing rank file, the old one is saved as rank.prev.json next to it.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { PATHS } from '../core/entry.ts';
import { spawn } from 'node:child_process';
import { defaultProject } from '../map/shared.ts';
import { codeRankFile } from '../map/rank.ts';
import * as paths from '../core/paths.ts';
import { getProject } from '../core/projects.ts';

type Strict = { n: number; t: number } | null;   // the strict score line of an eval run

// Keep the new weights? force (--force): keep them even when strict falls. No new score: keep the current weights.
// No old score: keep the new weights. Otherwise keep them only when the new strict count is not lower.
function keepNew(oldS: Strict, newS: Strict, force = false) {
  if (force) return true;
  if (!newS) return false;
  if (!oldS) return true;
  return newS.n >= oldS.n;
}
// Why the current weights were kept: a missing count is named, otherwise the lower count is shown
function reason(oldS: Strict, newS: Strict) { return !oldS || !newS ? `no strict count for the ${!oldS ? 'current' : 'new'} weights` : `the new strict count is lower (${newS.n} < ${oldS.n})`; }
export { keepNew, reason };

if (import.meta.main) {
const named = !!(process.argv[2] && !process.argv[2].startsWith('--'));
const force = process.argv.includes('--force');   // keep the new weights even when strict falls
const kindAt = process.argv.indexOf('--kind'), kind = kindAt >= 0 ? process.argv[kindAt + 1] ?? '' : 'doc';
const modelAt = process.argv.indexOf('--model'), model = modelAt >= 0 ? process.argv[modelAt + 1] ?? '' : 'linear';
const withMistakes = process.argv.includes('--with-mistakes');
if (!['doc', 'code'].includes(kind)) throw new Error('--kind must be doc or code');
if (!['linear', 'nn'].includes(model)) throw new Error('--model must be linear or nn');
const name = (named ? process.argv[2] : defaultProject()) ?? '';
const P = getProject(name);
if (!P) throw new Error('unknown project: ' + name);
const ROOT = path.resolve(import.meta.dirname, '..', '..');
const casesFile = path.join(paths.privateDir(name), 'eval-cases.json');
const suggestFile = path.join(paths.privateDir(name), 'eval-cases.suggested.json');

// Run one step as a child. Resolves { ok, out } (stdout and stderr together).
// Every 30 s it prints a status line to stderr (phase, n/total, %), so a watcher sees the run is alive.
function runNode(script: string, args: string[], phase: string, n: number, total: number): Promise<{ ok: boolean; out: string }> {
  const pct = () => Math.round(((n - 1) / total) * 100);
  console.error(`${phase} (${n}/${total}) ${pct()}%`);
  return new Promise((resolve) => {
    const t0 = Date.now();
    const tick = setInterval(() => { console.error(`${phase} (${n}/${total}) ${pct()}%, running ${Math.round((Date.now() - t0) / 1000)} s`); }, 30000);
    const child = spawn(process.execPath, [path.join(ROOT, script), ...args], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    child.stdout.on('data', (d: Buffer) => { out += d.toString(); });
    child.stderr.on('data', (d: Buffer) => { out += d.toString(); });
    child.on('error', (e: Error) => { clearInterval(tick); resolve({ ok: false, out: out + String(e) }); });
    child.on('close', (code) => { clearInterval(tick); resolve({ ok: code === 0, out }); });
  });
}
const strictOf = (text: string): Strict => { const m = text.match(/^ {2}.+? questions\s+strict (\d+)\/(\d+)/m); return m ? { n: Number(m[1]), t: Number(m[2]) } : null; };
const show = (label: string, s: Strict) => (s ? `${label}: strict ${s.n}/${s.t}` : `${label}: no strict line`);

void (async function main() {
  if (!fs.existsSync(casesFile)) {
    const r = await runNode(path.relative(ROOT, PATHS.suggestCases), ['--project', name], 'suggesting cases', 1, 1);
    process.stdout.write(r.out);
    if (!r.ok) { console.error('suggest-cases failed'); process.exitCode = 1; return; }
    console.log(`no eval cases for ${name} yet. Review ${suggestFile}, rewrite the questions in your own words, save it as ${casesFile}, then run retrain again. See docs/user/EVAL.md.`);
    return;
  }
  const build = await runNode(path.relative(ROOT, PATHS.brain), ['build-mk', name], 'building map', 1, 4);
  if (!build.ok) { console.error(build.out.trim()); console.error(`map not built for ${name}: no retrain`); process.exitCode = 1; return; }
  const rankFile = kind === 'code' ? codeRankFile(name) : P.rank;
  if (!rankFile) { console.error(`no "rank" file is set for ${name} in projects.json`); process.exitCode = 1; return; }
  const before = await runNode(path.relative(ROOT, PATHS.evalMap), ['--project', name, ...(kind === 'code' ? ['--rerank'] : [])], 'scoring current weights', 2, 4);
  if (!before.ok) { console.error(before.out.trim()); process.exitCode = 1; return; }
  const oldS = strictOf(before.out);
  console.log(show(`current weights (${fs.existsSync(rankFile) ? rankFile : 'no rank file: plain order'})`, oldS));
  const tmp = path.join(os.tmpdir(), `retrain-${kind}-${name}-${process.pid}.json`);
  try {
    const trainArgs = ['--project', name, '--kind', kind, '--model', model, '--out', tmp, ...(withMistakes ? ['--with-mistakes'] : [])];
    const trained = await runNode(path.relative(ROOT, PATHS.trainRank), trainArgs, 'training new weights', 3, 4);
    if (!trained.ok && /needs the local meaning model/.test(trained.out)) {   // not a failure: no model installed, so nothing to train
      console.log(`meaning model is missing (train-rank needs it): no training; kept the current weights`); return;
    }
    if (!trained.ok) {
      console.error(`training failed; kept the current weights\n${trained.out.trim().split('\n').slice(-3).join('\n')}`);
      process.exitCode = 1; return;
    }
    const afterArgs = ['--project', name, ...(kind === 'code' ? ['--rerank', '--code-rank', tmp] : ['--rank', tmp])];
    const after = await runNode(path.relative(ROOT, PATHS.evalMap), afterArgs, 'scoring new weights', 4, 4);
    if (!after.ok) { console.error(after.out.trim()); process.exitCode = 1; return; }
    const newS = strictOf(after.out);
    console.log(show('new weights', newS));
    if (keepNew(oldS, newS, force)) {
      fs.mkdirSync(path.dirname(rankFile), { recursive: true });
      const prev = path.join(path.dirname(rankFile), kind === 'code' ? 'code-rank.prev.json' : 'rank.prev.json');
      if (fs.existsSync(rankFile)) { fs.copyFileSync(rankFile, prev); console.log(`old weights saved: ${prev}`); }
      fs.copyFileSync(tmp, rankFile);
      if (force && oldS && newS && newS.n < oldS.n) console.log(`--force: kept the new weights although strict fell ${oldS.n} -> ${newS.n}`);
      console.log(`kept the new weights: ${rankFile}`);
    } else {
      console.log(`kept the current weights: ${reason(oldS, newS)}`);
    }
  } finally { try { fs.rmSync(tmp, { force: true }); } catch { /* none */ } }
})();
}
