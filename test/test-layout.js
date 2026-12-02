const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
const src = path.join(root, 'src');
const temps = [];
const temp = () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gabriel-layout-'));
  temps.push(dir);
  return dir;
};
const check = (name, fn) => { fn(); console.log(`  ok: ${name}`); };
const files = (dir) => fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
  const file = path.join(dir, entry.name);
  return entry.isDirectory() ? files(file) : [file];
});

try {
  process.env.GABRIEL_DATA = temp();
  delete process.env.BRAIN_DATA;
  // These run their CLI on load, so they are not required here.
  const runOnLoad = ['brain.js', 'setup.js', path.join('cli', 'make-corpus.js')].map((f) => path.join(src, f));
  check('every module loads', () => {
    for (const file of files(src)) if (file.endsWith('.js') && !runOnLoad.includes(file)) require(file);
  });
  check('facade exports unchanged', () => {
    assert.deepStrictEqual(Object.keys(require('../src/map/mk.js')).sort(), [
      'CODE_NAMES', 'NAMES', 'NN_GAP', 'build', 'chunkDoc', 'codeFiles', 'codeLabels', 'codeRankFile', 'codeText', 'commentOf',
      'cwdProject', 'dbFile', 'defaultProject', 'docsRoot', 'forgetMistakes', 'format', 'graphPathOf', 'hasMap', 'learnReset',
      'learnShow', 'listDocs', 'listMistakes', 'loadRankFile', 'memorySeeds', 'namedProjects', 'pairHandlers', 'projectNames',
      'rankDocs', 'recordMistake', 'remember', 'resetCodeDesc', 'richText', 'rowScore', 'search', 'searchAll', 'specificity',
      'stale', 'status', 'touched',
    ]);
  });
  check('no internal facade use', () => {
    // Only the entry points use the mk.js facade; modules require the narrow module they need.
    const allowed = ['brain.js', 'setup.js', path.join('map', 'mk.js')].map((f) => path.join(src, f));
    const users = files(src).filter((f) => f.endsWith('.js') && !allowed.includes(f) && /require\(['"][./]*(map\/)?mk\.js['"]\)/.test(fs.readFileSync(f, 'utf8')));
    assert.deepStrictEqual(users.map((f) => path.relative(src, f)), [], 'these files require map/mk.js');
  });
  check('pluginRoot has package.json', () => {
    assert.ok(fs.existsSync(path.join(require('../src/core/paths.js').pluginRoot(), 'package.json')));
  });
  check('src root holds only entry points', () => {
    const actual = fs.readdirSync(src, { withFileTypes: true }).filter((entry) => entry.isFile() && entry.name.endsWith('.js')).map((entry) => entry.name).sort();
    assert.deepStrictEqual(actual, ['brain.js', 'setup.js'], `Extra src files: ${actual.filter((name) => !['brain.js', 'setup.js'].includes(name)).join(', ')}`);
  });
  check('hook path exists', () => {
    const hooks = JSON.parse(fs.readFileSync(path.join(root, 'hooks', 'hooks.json'), 'utf8'));
    const commands = [];
    const visit = (value) => {
      if (Array.isArray(value)) value.forEach(visit);
      else if (value && typeof value === 'object') {
        if (typeof value.command === 'string') commands.push(value.command);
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
    const result = spawnSync(process.execPath, ['src/brain.js', 'hook'], {
      cwd: root,
      input: JSON.stringify({ prompt: 'how does the map pick a doc section', session_id: 'layout-test', cwd: temp() }),
      env: { ...process.env, GABRIEL_DATA: temp(), BRAIN_DATA: '', HOME: home, USERPROFILE: home },
      encoding: 'utf8', timeout: 60000,
    });
    assert.strictEqual(result.status, 0, result.error?.message || result.stderr);
  });
  console.log('ALL PASSED');
} finally {
  for (const dir of temps) fs.rmSync(dir, { recursive: true, force: true });
}
