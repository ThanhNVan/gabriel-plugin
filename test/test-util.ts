// Helpers shared by the tests: a temp home that is removed when the test ends, and a way to run brain.ts as a child process.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync, type SpawnSyncOptions, type SpawnSyncReturns } from 'node:child_process';

const brainPath = path.join(import.meta.dirname, '..', 'src', 'brain.ts');
const homes: string[] = [];
process.on('exit', () => { for (const h of homes) fs.rmSync(h, { recursive: true, force: true }); });

const tempHome = (prefix = 'brain-test-') => { const h = fs.mkdtempSync(path.join(os.tmpdir(), prefix)); homes.push(h); return h; };
// run `node brain.ts <args>` with BRAIN_HOME set; `input` goes to stdin. `env` adds variables, `opts` (timeout, maxBuffer) goes to spawnSync.
const runBrain = (home: string, args: string[], input?: string, env: NodeJS.ProcessEnv = {}, opts: Pick<SpawnSyncOptions, 'timeout' | 'maxBuffer' | 'cwd'> = {}): SpawnSyncReturns<string> =>
  spawnSync(process.execPath, [brainPath, ...args], { ...(input === undefined ? {} : { input }), env: { ...process.env, BRAIN_HOME: home, GABRIEL_DATA: path.join(home, 'brain', 'data'), ...env }, encoding: 'utf8', ...opts });
// stdout then stderr of a child; spawnSync gives null for both when the spawn itself fails
const outText = (r: SpawnSyncReturns<string>) => [r.stdout, r.stderr].join('');

export { brainPath, tempHome, runBrain, outText };
