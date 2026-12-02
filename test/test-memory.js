const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { DatabaseSync } = require('node:sqlite');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mk-memory-'));
const home = path.join(tmp, 'home'), root = path.join(tmp, 'docs');
process.env.GABRIEL_DATA = path.join(tmp, 'data');
fs.mkdirSync(process.env.GABRIEL_DATA, { recursive: true });
fs.mkdirSync(root, { recursive: true });
fs.writeFileSync(path.join(root, 'notes.md'), '# Alpha\n\nA document about alpha operations and service behavior.\n');
fs.writeFileSync(path.join(process.env.GABRIEL_DATA, 'projects.json'), JSON.stringify({ version: 1, legacyProject: 'alpha', projects: [{ name: 'alpha', root, aliases: ['alpha'] }] }));
const mk = require('../src/mk.js');
const memory = require('../src/memory.js');

async function main() {
  const built = await mk.build(home, { root, noEmbed: true });
  assert(built);
  const db = new DatabaseSync(mk.dbFile(home));
  const nodes = db.prepare("SELECT key, kind FROM nodes WHERE project = 'alpha' LIMIT 3").all();
  assert(nodes.length > 0);
  const target = nodes[0];
  const vector = [1, 0, 0, 0];
  const add = (prompt, n = 2, targets = [target.key]) => {
    for (let i = 0; i < n; i++) mk.recordMistake(db, { project: 'alpha', session: `${prompt}-${i}`, prompt, file: 'x', kind: 'doc', targets, shown: [] });
  };
  add('near memory query');
  add('medium memory query');
  add('repeat memory query one');
  add('repeat memory query two');
  add('repeat memory query three');
  add('weak query');
  add('single memory query', 1);
  add('empty target query', 2, []);
  db.close();
  const v85 = [0.85, Math.sqrt(1 - 0.85 ** 2), 0, 0];
  const vectors = Array.from({ length: 5 }, () => [1, 0, 0, 0]);
  const builtMemory = await memory.buildMemory(home, 'alpha', { embed: async () => vectors });
  assert.strictEqual(builtMemory.prompts, 5);
  const idx = JSON.parse(fs.readFileSync(builtMemory.file.replace(/\.bin$/, '.idx.json'), 'utf8'));
  assert.strictEqual(idx.keys.length, 5);
  assert(memory.load(home, 'alpha'));
  const search = (text, pv, extra = {}) => mk.search(home, text, { project: 'alpha', pv, learn: false, ...extra });
  const trace = {}, near = search('zzqv nothing', vector, { trace });
  if (!near) console.log('TRACE', JSON.stringify(trace));
  assert(near && (near.docs.some((x) => x.n.key === target.key) || near.code.some((x) => x.n.key === target.key)));
  assert.strictEqual(search('zzqv nothing', v85), null);
  assert.strictEqual(search('zzqv nothing', v85), null);
  assert.strictEqual(search('alpha zzqv', v85), null);
  assert.strictEqual(search('zzqv nothing', vector, { memory: false }), null);
  // a close match whose targets left the map must not pass the gate
  const db2 = new DatabaseSync(mk.dbFile(home));
  db2.exec('DELETE FROM mistakes');
  for (let i = 0; i < 2; i++) mk.recordMistake(db2, { project: 'alpha', session: `stale-${i}`, prompt: 'stale memory query', file: 'gone.md', kind: 'doc', targets: ['d|gone.md#nothing'], shown: [] });
  db2.close();
  await memory.buildMemory(home, 'alpha', { embed: async () => [[1, 0, 0, 0]] });
  assert.strictEqual(search('alpha operations service behavior', vector, { gate: 99 }), null);   // a word seed below the gate exists, so only the memory rule decides
  process.env.GABRIEL_MEMORY = '0';
  assert.strictEqual(search('zzqv nothing', vector), null);
  console.log('ALL PASSED');
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
