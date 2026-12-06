import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'bp-')); delete process.env.BRAIN_DATA; process.env.GABRIEL_DATA = dir;
const modulePath = JSON.stringify(path.join(import.meta.dirname, '..', 'src', 'core', 'projects.ts'));
type Projects = typeof import('../src/core/projects.ts');
const runFresh = (code: string) => {
  const r = spawnSync(process.execPath, ['-e', code], { env: { ...process.env }, encoding: 'utf8', cwd: import.meta.dirname });
  if (r.status !== 0) throw new Error(r.stderr);
  return JSON.parse(r.stdout) as { value?: unknown; error?: string };
};
// Each call loads projects.ts in a fresh child process, so its module cache never carries over between cases.
const P = () => new Proxy({} as Projects, { get: (_, name) => (...args: unknown[]) => {
  const result = runFresh(`const p = require(${modulePath}); try { console.log(JSON.stringify({ value: p[${JSON.stringify(name)}](...${JSON.stringify(args)}) })); } catch (e) { console.log(JSON.stringify({ error: e.message })); }`);
  if (result.error) throw new Error(result.error);
  return result.value;
} });
// the item at i, or a failed assert
const at = <T>(a: T[], i: number): T => { const v = a[i]; assert.ok(v !== undefined, `item ${String(i)}`); return v; };
const W = (j: unknown) => { fs.writeFileSync(path.join(dir, 'projects.json'), JSON.stringify(j)); };
// 1: no file -> one project per folder under docs/, defaults applied, no legacy tag, default rule files
fs.mkdirSync(path.join(dir, 'docs', 'recipes'), { recursive: true });
fs.writeFileSync(path.join(dir, 'docs', 'recipes', 'rice.md'), '# Rice\n');
fs.mkdirSync(path.join(dir, 'docs', 'stack'), { recursive: true });   // empty (as setup makes it): not a doc set until it has files
let ps = P().loadProjects();
assert.deepStrictEqual(ps.map((p) => p.name), ['recipes']);
assert.strictEqual(at(ps, 0).root, path.join(dir, 'docs', 'recipes'));
assert.strictEqual(at(ps, 0).layout, 'auto'); assert.strictEqual(at(ps, 0).graph, null); assert.strictEqual(at(ps, 0).learn, true);
assert.strictEqual(at(ps, 0).rank, path.join(dir, 'sets', 'recipes', 'rank.json'));
assert.strictEqual(at(ps, 0).coreDocs, null);
assert.strictEqual(P().loadConfig().legacyProject, null);
assert.deepStrictEqual(P().loadConfig().ruleFiles, ['CLAUDE.md']);
// 2: file wins; file ORDER is kept (no sort); ~ and relative roots resolve; rootEnv value is used raw; rank path may point at another project
fs.mkdirSync(path.join(dir, 'private'));
W({ version: 1, legacyProject: 'zeta', ruleFiles: ['CLAUDE.md', 'extra.md'], projects: [
  { name: 'zeta', root: '~/x', coreDocs: '^(01-a|02-b)$' }, { name: 'b', root: 'docs/b', rootEnv: 'B_DOCS', rank: 'private/zeta/rank.json' }, { name: 'a', root: 'corpus/t', fallback: true } ] });
process.env.B_DOCS = 'rel/elsewhere';
ps = P().loadProjects();
assert.deepStrictEqual(ps.map((p) => p.name), ['zeta', 'b', 'a']);
assert.strictEqual(at(ps, 0).root, path.join(os.homedir(), 'x'));
assert.strictEqual(at(ps, 1).root, 'rel/elsewhere');
assert.strictEqual(at(ps, 1).rank, path.join(dir, 'private', 'zeta', 'rank.json'));   // an explicit rank path stays as written
assert.strictEqual(at(ps, 0).coreDocs, '^(01-a|02-b)$');
assert.strictEqual(P().getProject('a')?.fallback, true);
assert.strictEqual(P().getProject('nope'), undefined);
assert.deepStrictEqual(P().projectNames(), ['zeta', 'b', 'a']);
assert.strictEqual(P().loadConfig().legacyProject, 'zeta');
assert.deepStrictEqual(P().loadConfig().ruleFiles, ['CLAUDE.md', 'extra.md']);
fs.mkdirSync(path.join(dir, 'sets'));
assert.strictEqual(P().loadProjects()[1]?.rank, path.join(dir, 'sets', 'zeta', 'rank.json'));
delete process.env.B_DOCS;
// 3: bad name, duplicate, bad legacy tag -> clear error
W({ version: 1, projects: [{ name: '../x', root: 'a' }] }); assert.throws(() => P().loadProjects(), /bad project name/);
W({ version: 1, projects: [{ name: 'a', root: 'a' }, { name: 'a', root: 'b' }] }); assert.throws(() => P().loadProjects(), /duplicate project/);
W({ version: 1, legacyProject: 'gone', projects: [{ name: 'a', root: 'a' }] }); assert.throws(() => P().loadProjects(), /legacyProject gone/);
// 4: unknown version -> error naming the version
W({ version: 9, projects: [] }); assert.throws(() => P().loadProjects(), /projects.json version 9/);
// 5: empty list -> []
W({ version: 1, projects: [] }); assert.deepStrictEqual(P().loadProjects(), []);
// 6: cache: same mtime -> same array object; rewrite -> new data
W({ version: 1, projects: [{ name: 'a', root: 'a' }] });
runFresh(`const assert = require('node:assert'), fs = require('node:fs'), path = require('node:path');
const m = require(${modulePath}); const x1 = m.loadProjects(); assert.strictEqual(m.loadProjects(), x1);
const later = new Date(Date.now() + 5000); fs.writeFileSync(path.join(${JSON.stringify(dir)}, 'projects.json'), JSON.stringify({ version: 1, projects: [{ name: 'c', root: 'c' }] })); fs.utimesSync(path.join(${JSON.stringify(dir)}, 'projects.json'), later, later);
assert.deepStrictEqual(m.loadProjects().map((p) => p.name), ['c']); console.log(JSON.stringify(true));`);
fs.rmSync(dir, { recursive: true, force: true });
console.log('ALL PASSED');
