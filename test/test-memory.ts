import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mk-memory-'));
const home = path.join(tmp, 'home'), root = path.join(tmp, 'docs');
process.env.GABRIEL_DATA = path.join(tmp, 'data');
fs.mkdirSync(process.env.GABRIEL_DATA, { recursive: true });
fs.mkdirSync(root, { recursive: true });
fs.writeFileSync(path.join(root, 'notes.md'), '# Alpha\n\nA document about alpha operations and service behavior.\n');
fs.mkdirSync(path.join(root, 'guide'));
fs.writeFileSync(path.join(root, 'guide', 'sections.md'), '# First\n\nOrdinary opening content.\n\n# Second\n\nAnother ordinary section.\n\n# Third\n\nMore ordinary content.\n\n# Fourth\n\nDistinctive zephyr troubleshooting details.\n');
fs.writeFileSync(path.join(process.env.GABRIEL_DATA, 'projects.json'), JSON.stringify({ version: 1, legacyProject: 'alpha', projects: [{ name: 'alpha', root, aliases: ['alpha'] }] }));
const mk = await import('../src/map/mk.ts');
const memory = await import('../src/learn/memory.ts');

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
  const checkDb = new DatabaseSync(mk.dbFile(home));
  const prepare = checkDb.prepare.bind(checkDb), prepared = [];
  checkDb.prepare = (sql) => { prepared.push(sql); return prepare(sql); };
  const state = (pv) => ({ db: checkDb, project: 'alpha', home, opts: { pv }, seeds: new Map() });
  const missed = state([0, 1, 0, 0]);
  mk.memorySeeds(missed);
  assert(!prepared.includes('SELECT id, key, kind FROM nodes WHERE project = ?'));
  assert.strictEqual(missed.memSeed, undefined);
  const matched = state(vector);
  mk.memorySeeds(matched);
  const targetNode = prepare('SELECT id, kind FROM nodes WHERE project = ? AND key = ?').get('alpha', target.key);
  assert.strictEqual(matched.seeds.get(targetNode.id).kind, targetNode.kind);
  assert.strictEqual(matched.seeds.get(targetNode.id).s, memory.MEMORY_W * memory.MEMORY_K);
  assert.strictEqual(matched.memSeed.get(targetNode.id), matched.seeds.get(targetNode.id).s);
  assert.strictEqual(matched.memPass, true);
  checkDb.close();
  const docDb = new DatabaseSync(mk.dbFile(home));
  const late = docDb.prepare("SELECT key FROM nodes WHERE project = ? AND file = ? AND section LIKE ? ORDER BY id").get('alpha', 'guide/sections.md', '%Fourth%');
  docDb.close();
  assert(late);
  assert(mk.remember(home, 'late-section', null, Date.now(), { prompt: 'zephyr troubleshooting', printed: [], project: 'alpha' }));
  mk.touched(home, 'late-section', path.join(root, 'guide', 'sections.md'));
  assert.strictEqual(mk.listMistakes(home, { project: 'alpha' }).find((x) => x.sessions.includes('late-section')).targets[0], late.key);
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
