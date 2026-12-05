import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { RUN_ON_LOAD } from '../src/core/entry.ts';

const root = path.resolve(import.meta.dirname, '..');
const src = path.join(root, 'src');
const temps: string[] = [];
const temp = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gabriel-layout-'));
  temps.push(dir);
  return dir;
};
const check = (name: string, fn: () => void) => { fn(); console.log(`  ok: ${name}`); };
const files = (dir: string): string[] => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const file = path.join(dir, entry.name);
  return entry.isDirectory() ? files(file) : [file];
});

try {
  process.env.GABRIEL_DATA = temp();
  delete process.env.BRAIN_DATA;
  // These run their CLI on load, so they are not required here.
  for (const file of files(src)) if (/\.(js|ts)$/.test(file) && !RUN_ON_LOAD.includes(file)) await import(pathToFileURL(file).href);
  console.log('  ok: every module loads');
  const mk = await import('../src/map/mk.ts');
  check('facade exports unchanged', () => {
    assert.deepStrictEqual(Object.keys(mk).sort(), [
      'CODE_NAMES', 'NAMES', 'NN_GAP', 'build', 'chunkDoc', 'codeFiles', 'codeLabels', 'codeRankFile', 'codeText', 'commentOf',
      'cwdProject', 'dbFile', 'defaultProject', 'docsRoot', 'forgetMistakes', 'format', 'graphPathOf', 'hasMap', 'learnReset',
      'learnShow', 'listDocs', 'listMistakes', 'loadRankFile', 'memorySeeds', 'namedProjects', 'pairHandlers', 'projectNames',
      'rankDocs', 'recordMistake', 'remember', 'resetCodeDesc', 'richText', 'rowScore', 'search', 'searchAll', 'specificity',
      'stale', 'status', 'touched',
    ]);
  });
  check('no internal facade use', () => {
    // Only the entry points use the mk.ts facade; modules import the narrow module they need.
    const allowed = ['brain.ts', 'setup.ts', path.join('map', 'mk.ts')].map((f) => path.join(src, f));
    const users = files(src).filter((f) => /\.(js|ts)$/.test(f) && !allowed.includes(f) && /(from |require\(|import\()['"][./]*(map\/)?mk\.(js|ts)['"]/.test(fs.readFileSync(f, 'utf8')));
    assert.deepStrictEqual(users.map((f) => path.relative(src, f)), [], 'these files require map/mk.ts');
  });
  const paths = await import('../src/core/paths.ts');
  check('pluginRoot has package.json', () => {
    assert.ok(fs.existsSync(path.join(paths.pluginRoot(), 'package.json')));
  });
  check('src root holds only entry points', () => {
    const actual = fs.readdirSync(src, { withFileTypes: true }).filter((entry) => entry.isFile() && /\.(js|ts)$/.test(entry.name)).map((entry) => entry.name).sort();
    const entries = ['brain.js', 'brain.ts', 'setup.js', 'setup.ts'];   // the .js files are the old-path shims
    assert.deepStrictEqual(actual, entries, `Extra src files: ${actual.filter((name) => !entries.includes(name)).join(', ')}`);
  });
  check('hook path exists', () => {
    const hooks: unknown = JSON.parse(fs.readFileSync(path.join(root, 'hooks', 'hooks.json'), 'utf8'));
    const commands: string[] = [];
    const visit = (value: unknown): void => {
      if (Array.isArray(value)) value.forEach(visit);
      else if (value && typeof value === 'object') {
        const command: unknown = (value as { command?: unknown }).command;
        if (typeof command === 'string') commands.push(command);
        Object.values(value).forEach(visit);
      }
    };
    visit(hooks);
    const paths = commands.flatMap((command) => [...command.matchAll(/\$\{CLAUDE_PLUGIN_ROOT\}\/src\/[^\s"']+/g)].map((match) => match[0]));
    assert.ok(paths.length > 0, 'No hook paths found');
    for (const hookPath of paths) assert.ok(fs.existsSync(path.join(root, hookPath.replace('${CLAUDE_PLUGIN_ROOT}/', ''))), hookPath);
  });
  check('hook smoke', () => {
    const home = temp();
    const result = spawnSync(process.execPath, ['src/brain.ts', 'hook'], {
      cwd: root,
      input: JSON.stringify({ prompt: 'how does the map pick a doc section', session_id: 'layout-test', cwd: temp() }),
      env: { ...process.env, GABRIEL_DATA: temp(), BRAIN_DATA: '', HOME: home, USERPROFILE: home },
      encoding: 'utf8', timeout: 60000,
    });
    assert.strictEqual(result.status, 0, result.error?.message ?? result.stderr);
  });
  console.log('ALL PASSED');
} finally {
  for (const dir of temps) fs.rmSync(dir, { recursive: true, force: true });
}
