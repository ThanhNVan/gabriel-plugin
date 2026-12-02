const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { DatabaseSync } = require('node:sqlite');

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'learn-dq-'));
const home = path.join(tmp, 'home'), root = path.join(tmp, 'docs');
process.env.GABRIEL_DATA = path.join(tmp, 'data');
fs.mkdirSync(process.env.GABRIEL_DATA, { recursive: true });
fs.mkdirSync(root, { recursive: true });
fs.writeFileSync(path.join(root, 'notes.md'), '# Alpha\n\nA document about alpha operations and service behavior.\n');
fs.writeFileSync(path.join(process.env.GABRIEL_DATA, 'projects.json'), JSON.stringify({ version: 1, legacyProject: 'alpha', projects: [{ name: 'alpha', root, aliases: ['alpha'] }] }));
const mk = require('../src/mk.js');
const dq = require('../src/dq.js');
const paths = require('../src/paths.js');
const fakeEmbed = async (texts) => texts.map((text) => {
  if (text === 'Existing question') return [0, 1, 0, 0];
  if (text.includes('new doc question') || text.includes('near duplicate')) return [1, 0, 0, 0];
  return [0, 0, 1, 0];
});
const files = (kind) => {
  const base = kind === 'doc' ? 'doc-questions.json' : 'code-questions.json';
  const tag = kind === 'doc' ? 'dq' : 'dqc';
  const dir = paths.privateDir('alpha');
  const data = require('../src/rules.js').dataDir(home);
  return { q: path.join(dir, base), bin: path.join(data, `${tag}.alpha.bin`), idx: path.join(data, `${tag}.alpha.idx.json`) };
};

async function main() {
  assert(await mk.build(home, { root, noEmbed: true }));
  const db = new DatabaseSync(mk.dbFile(home));
  const nodes = db.prepare("SELECT key, kind, label, file FROM nodes WHERE project = 'alpha'").all();
  const doc = nodes.find((n) => n.key.startsWith('d|'));
  assert(doc, 'doc node exists');
  const add = (prompt, targets = [doc.key], n = 2, kind = 'doc') => {
    for (let i = 0; i < n; i++) mk.recordMistake(db, { project: 'alpha', session: `${prompt}-${i}`, prompt, file: 'x', kind, targets, shown: [] });
  };
  const userFile = files('doc').q;
  fs.mkdirSync(path.dirname(userFile), { recursive: true });
  const originalUserBytes = Buffer.from(JSON.stringify({ [doc.key]: ['Existing question'] }));
  fs.writeFileSync(userFile, originalUserBytes);
  const before = crypto.createHash('sha256').update(originalUserBytes).digest('hex');
  add('new doc question');
  const resultDry = await dq.learnDq(home, 'alpha', { dryRun: true, embed: fakeEmbed });
  assert(resultDry.added.some((x) => x.key === doc.key));
  assert(!fs.existsSync(path.join(path.dirname(userFile), 'learned-doc-questions.json')));

  const result = await dq.learnDq(home, 'alpha', { embed: fakeEmbed });
  assert(result.added.some((x) => x.prompt === 'new doc question'));
  const learnedDoc = path.join(path.dirname(userFile), 'learned-doc-questions.json');
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(learnedDoc, 'utf8'))[doc.key], ['new doc question']);
  add('near duplicate question');
  await dq.learnDq(home, 'alpha', { embed: fakeEmbed });
  assert(!JSON.parse(fs.readFileSync(learnedDoc, 'utf8'))[doc.key].includes('near duplicate question'));

  for (let i = 1; i <= 6; i++) { add(`cap question ${i}`); await dq.learnDq(home, 'alpha', { embed: fakeEmbed }); }
  assert(JSON.parse(fs.readFileSync(learnedDoc, 'utf8'))[doc.key].length <= 5);
  await dq.undoLearnedDq(home, 'alpha', { embed: fakeEmbed });
  assert(!fs.existsSync(learnedDoc));
  assert(!fs.existsSync(path.join(path.dirname(userFile), 'learned-code-questions.json')));
  assert.strictEqual(crypto.createHash('sha256').update(fs.readFileSync(userFile)).digest('hex'), before);

  for (const kind of ['doc', 'code']) {
    const f = files(kind);
    fs.rmSync(f.q, { force: true });
    fs.rmSync(path.join(path.dirname(f.q), `learned-${kind}-questions.json`), { force: true });
    fs.writeFileSync(f.bin, Buffer.from([1])); fs.writeFileSync(f.idx, '{}');
    const empty = await dq.embedAll(home, 'alpha', kind, { embed: fakeEmbed });
    assert.strictEqual(empty.questions, 0);
    assert(!fs.existsSync(f.bin)); assert(!fs.existsSync(f.idx));
  }

  fs.writeFileSync(userFile, JSON.stringify({ [doc.key]: ['user one'] }));
  fs.writeFileSync(path.join(path.dirname(userFile), 'learned-doc-questions.json'), JSON.stringify({ [doc.key]: ['learned one', 'user one'] }));
  let seen = [];
  await dq.embedAll(home, 'alpha', 'doc', { embed: async (texts) => { seen = texts; return fakeEmbed(texts); } });
  assert.deepStrictEqual(seen, ['user one', 'learned one']);
  process.env.GABRIEL_LEARNED_DQ = '0';
  await dq.embedAll(home, 'alpha', 'doc', { embed: async (texts) => { seen = texts; return fakeEmbed(texts); } });
  assert.deepStrictEqual(seen, ['user one']);
  delete process.env.GABRIEL_LEARNED_DQ;

  const code = nodes.find((n) => n.key.startsWith('c|'));
  if (code) {
    add('code question', [code.key], 2, 'code');
    await dq.learnDq(home, 'alpha', { embed: fakeEmbed });
    const learnedCode = path.join(path.dirname(files('code').q), 'learned-code-questions.json');
    assert.deepStrictEqual(JSON.parse(fs.readFileSync(learnedCode, 'utf8'))[code.label], ['code question']);
    db.prepare('INSERT INTO nodes(key, kind, label, file, project) VALUES(?,?,?,?,?)').run('c|duplicate-label', 'code', code.label, `${code.file}-other`, 'alpha');
    add('ambiguous code question', [code.key], 2, 'code');
    const ambiguous = await dq.learnDq(home, 'alpha', { embed: fakeEmbed });
    assert(ambiguous.skipped.some((x) => x.key === code.label && x.why === 'label-many-files'));
  }
  fs.writeFileSync(userFile, originalUserBytes);
  assert.strictEqual(crypto.createHash('sha256').update(fs.readFileSync(userFile)).digest('hex'), before);
  assert.strictEqual(typeof paths.moveIntoPlace, 'function');
  db.close();
  console.log('ALL PASSED');
}

main().catch((e) => { console.error(e); process.exitCode = 1; });
