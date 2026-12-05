// Runs every test/test-*.ts in alphabetical order, then the privacy scan (tools/check-public.js).
// Prints one line per test. A failed test also prints its last 20 output lines. Exit 1 on any failure.
// A test that exits 0 but prints a skip line (e.g. "lint skipped (...)") shows SKIP. It is not a failure.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { spawnSync } from 'node:child_process';
import { PATHS } from '../src/core/entry.ts';
import { errCode } from '../src/types/json.ts';

type Status = { status: 'PASS' | 'FAIL' | 'SKIP'; reason: string };
type Inventory = { tests: string[]; skipped: number };

const ROOT = path.resolve(import.meta.dirname, '..');
const TIMEOUT_MS = 600000;
const lastLine = (s: string) => s.split(/\r?\n/).filter(Boolean).pop() ?? '';
// spawnSync gives null stdout and stderr when the spawn itself fails
const joinOut = (...parts: (string | null)[]) => parts.join('');
const SKIP_LINE = / skipped \(.*\)\s*$/;

// Pure: the status of one test from its output and exit code (null code = it did not run or errored).
function statusOf(output: string, code: number | null): Status {
  if (code !== 0) return { status: 'FAIL', reason: '' };
  // SKIP only when the skip line is the last line: the whole check was skipped. A skipped part followed by passing checks is a PASS.
  const last = output.split(/\r?\n/).map((l) => l.trim()).filter(Boolean).pop() ?? '';
  if (SKIP_LINE.test(last)) return { status: 'SKIP', reason: last };
  return { status: 'PASS', reason: '' };
}

// Pure: the last line of the run.
function summaryLine(failed: number, skipped: number): string {
  if (failed) return `${String(failed)} check(s) failed`;
  return skipped ? `all checks passed (${String(skipped)} skipped)` : 'all checks passed';
}

function main(): void {
  // One run at a time: two runs share the real data folder and models, and failed at random when they overlapped.
  const LOCK = path.join(os.tmpdir(), 'gabriel-test.lock');
  const alive = (pid: number) => { try { process.kill(pid, 0); return true; } catch (e) { return errCode(e) === 'EPERM'; } };
  try { fs.writeFileSync(LOCK, String(process.pid), { flag: 'wx' }); } catch {
    const other = Number(fs.readFileSync(LOCK, 'utf8')) || 0;
    if (other && other !== process.pid && alive(other)) { console.error(`another test run is going (pid ${String(other)}). Wait for it, or delete ${LOCK} if it is stuck.`); process.exit(1); }
    fs.writeFileSync(LOCK, String(process.pid));   // the old run is gone: take its lock
  }
  process.on('exit', () => { try { if (fs.readFileSync(LOCK, 'utf8') === String(process.pid)) fs.rmSync(LOCK); } catch { /* gone */ } });

  const files = fs.readdirSync(import.meta.dirname).filter((f) => /^test-.*\.(js|ts)$/.test(f)).sort();
  let failed = 0;
  let skipped = 0;

  // Type check first (tsc --noEmit, see tsconfig.json). Node runs the .ts files itself; tsc only checks them.
  const tc = spawnSync(process.execPath, [path.join(ROOT, 'node_modules', 'typescript', 'bin', 'tsc'), '--noEmit'], { encoding: 'utf8', timeout: TIMEOUT_MS, cwd: ROOT });
  if (tc.status !== 0) {
    failed++;
    for (const line of joinOut(tc.stdout, tc.stderr).split(/\r?\n/).filter(Boolean).slice(0, 20)) console.log('    ' + line);
  }
  console.log(`typecheck: ${tc.status === 0 ? 'PASS' : 'FAIL'}`);

  files.forEach((file, i) => {
    const start = Date.now();
    const r = spawnSync(process.execPath, [path.join(import.meta.dirname, file)], { encoding: 'utf8', timeout: TIMEOUT_MS, cwd: ROOT });
    const ms = Date.now() - start;
    const output = [joinOut(r.stdout), joinOut(r.stderr), r.error?.message ?? ''].join('\n');
    const { status, reason } = statusOf(output, r.error ? null : r.status);
    if (status === 'FAIL') failed++;
    if (status === 'SKIP') skipped++;
    const label = status === 'SKIP' ? `SKIP (${reason})` : status;
    console.log(`${String(i + 1)}/${String(files.length)} ${file}: ${label} (${String(ms)} ms)`);
    if (status === 'FAIL') {
      const lines = output.split(/\r?\n/).filter((l) => l.trim() !== '');
      for (const line of lines.slice(-20)) console.log('    ' + line);
    }
  });

  const scan = spawnSync(process.execPath, [PATHS.checkPublic], { encoding: 'utf8', timeout: TIMEOUT_MS, cwd: ROOT });
  const scanStdout = joinOut(scan.stdout), scanStderr = joinOut(scan.stderr);
  const scanOut = scanStdout + scanStderr;
  // no owner word list on this machine: a scan with 0 hits and the "word list not found" note still passes
  const scanOk = scan.status === 0 || (scanOut.includes('word list not found') && /0 hits/.test(scanOut));
  if (!scanOk) failed++;
  console.log(`privacy scan: ${scanOk ? 'PASS' : 'FAIL'} - ${lastLine(scanStdout) || lastLine(scanStderr) || 'no output'}`);

  const inventory = path.join(ROOT, 'work', 'ts-migration', 'test-inventory.json');
  const tests = [...new Set(files.map((file) => file.replace(/\.(js|ts)$/, '')))].sort();
  if (process.env.GABRIEL_WRITE_INVENTORY === '1') {
    fs.mkdirSync(path.dirname(inventory), { recursive: true });
    fs.writeFileSync(inventory, JSON.stringify({ tests, skipped }, null, 2) + '\n');
  } else if (fs.existsSync(inventory)) {
    const stored = JSON.parse(fs.readFileSync(inventory, 'utf8')) as Inventory;
    const missing = stored.tests.filter((name) => !tests.includes(name));
    if (missing.length) { console.log(`inventory: FAIL missing ${missing.join(', ')}`); failed++; }
    if (skipped > stored.skipped) { console.log(`inventory: FAIL skipped ${String(skipped)} > ${String(stored.skipped)}`); failed++; }
    if (!missing.length && skipped <= stored.skipped) console.log('inventory: PASS');
  }
  console.log(summaryLine(failed, skipped));
  process.exitCode = failed ? 1 : 0;
}

export { statusOf, summaryLine };
if (import.meta.main) main();
