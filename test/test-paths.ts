import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

// A temp home: os.homedir() reads HOME / USERPROFILE on each call, so the real home is never checked.
const tmpHome = fs.mkdtempSync(path.join(os.tmpdir(), 'paths-home-'));
process.on('exit', () => { fs.rmSync(tmpHome, { recursive: true, force: true }); });
process.env.HOME = tmpHome;
process.env.USERPROFILE = tmpHome;

type Paths = typeof import('../src/core/paths.ts');
// Each call runs paths.ts in a child process with env, so module-level state never leaks between cases.
const load = (env: NodeJS.ProcessEnv): Paths => {
  const drop = ['GABRIEL_DATA', 'BRAIN_DATA', 'BRAIN_HOME', 'GABRIEL_HOST', 'CODEX_HOME', 'GABRIEL_RULES_HOME'];
  const childEnv: NodeJS.ProcessEnv = Object.fromEntries(Object.entries(process.env).filter(([k]) => !drop.includes(k)));
  Object.assign(childEnv, env);
  let host: unknown;
  return new Proxy({} as Paths, { get: (_, name) => (...args: unknown[]) => {
    const code = `const p = require(${JSON.stringify(path.join(import.meta.dirname, '..', 'src', 'core', 'paths.ts'))});
      if (${JSON.stringify(host)} !== undefined) p.setHost(${JSON.stringify(host)});
      try { console.log(JSON.stringify({ value: p[${JSON.stringify(name)}](...${JSON.stringify(args)}) })); }
      catch (e) { console.log(JSON.stringify({ error: e.message })); }`;
    const r = spawnSync(process.execPath, ['-e', code], { env: childEnv, encoding: 'utf8', cwd: import.meta.dirname });
    if (r.status !== 0) throw new Error(r.stderr);
    const result = JSON.parse(r.stdout) as { value?: unknown; error?: string };
    if (result.error) throw new Error(result.error);
    if (name === 'setHost') host = args[0];
    return result.value;
  } });
};

// 1: new install: no old folder, so the data folder is ~/.gabriel; the rules folder is ~/.claude
let p = load({});
assert.strictEqual(p.dataDir(), path.join(tmpHome, '.gabriel'));
assert.strictEqual(p.rulesHome(), path.join(tmpHome, '.claude'));
assert.strictEqual(p.modelsDir(), path.join(p.dataDir(), 'models'));
assert.strictEqual(p.docsDir('notes'), path.join(p.dataDir(), 'docs', 'notes'));
assert.strictEqual(p.privateDir('notes'), path.join(p.dataDir(), 'sets', 'notes'));
assert.strictEqual(p.projectsFile(), path.join(p.dataDir(), 'projects.json'));
assert.strictEqual(p.pluginRoot(), path.resolve(import.meta.dirname, '..'));
assert.deepStrictEqual(p.defaultRuleFiles(), ['CLAUDE.md']);

// 2: old installs: ~/.claude/gabriel-data is still used when it exists
const old = path.join(tmpHome, '.claude', 'gabriel-data');
fs.mkdirSync(old, { recursive: true });
p = load({});
assert.strictEqual(p.dataDir(), old);
fs.rmSync(path.join(tmpHome, '.claude'), { recursive: true, force: true });

// 3: env wins: GABRIEL_DATA, then BRAIN_DATA; BRAIN_HOME sets the claude rules folder
p = load({ GABRIEL_DATA: '/tmp/gd', BRAIN_DATA: '/tmp/bd', BRAIN_HOME: '/tmp/home' });
assert.strictEqual(p.dataDir(), path.resolve('/tmp/gd'));
assert.strictEqual(p.rulesHome(), path.resolve('/tmp/home'));
p = load({ BRAIN_DATA: '/tmp/bd' });
assert.strictEqual(p.dataDir(), path.resolve('/tmp/bd'));

// 4: hosts: GABRIEL_HOST picks the adapter; setHost() beats the env; each host has its own rules folder and default file
p = load({ GABRIEL_HOST: 'codex', CODEX_HOME: '/tmp/cx' });
assert.strictEqual(p.activeHost(), 'codex');
assert.strictEqual(p.rulesHome(), path.resolve('/tmp/cx'));
assert.deepStrictEqual(p.defaultRuleFiles(), ['AGENTS.md']);
assert.strictEqual(p.contextFile(), 'AGENTS.md');
p = load({});
assert.strictEqual(p.setHost('gemini'), 'gemini');
assert.strictEqual(p.rulesHome(), path.join(tmpHome, '.gemini'));
assert.deepStrictEqual(p.defaultRuleFiles(), ['GEMINI.md']);
assert.throws(() => p.setHost('nope'), /unknown host: nope/);
assert.strictEqual(p.setHost('claude'), 'claude');

// 5: names are checked
assert.throws(() => p.docsDir('../x'), /bad project name/);
assert.throws(() => p.privateDir('A B'), /bad project name/);

// Fallback: each case uses a fresh data folder.
const savedData = process.env.GABRIEL_DATA;
for (const kind of ['new install', 'old private only', 'sets wins']) {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'paths-fallback-'));
  try {
    if (kind !== 'new install') fs.mkdirSync(path.join(tmp, 'private', 'a'), { recursive: true });
    if (kind === 'sets wins') fs.mkdirSync(path.join(tmp, 'sets', 'a'), { recursive: true });
    p = load({ GABRIEL_DATA: tmp });
    const root = kind === 'old private only' ? 'private' : 'sets';
    assert.strictEqual(p.privateDir('a'), path.join(tmp, root, 'a'), `fallback: ${kind}`);
    if (kind === 'new install') assert.strictEqual(p.setsRoot(), path.join(tmp, 'sets'));
    if (kind === 'old private only') assert.strictEqual(fs.existsSync(path.join(tmp, 'sets')), false);
  } finally {
    if (savedData === undefined) delete process.env.GABRIEL_DATA;
    else process.env.GABRIEL_DATA = savedData;
    fs.rmSync(tmp, { recursive: true, force: true });
  }
}
console.log('ALL PASSED');
