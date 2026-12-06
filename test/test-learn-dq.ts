import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import { DatabaseSync } from 'node:sqlite';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'learn-dq-'));
const home = path.join(tmp, 'home'), root = path.join(tmp, 'docs');
process.env.GABRIEL_DATA = path.join(tmp, 'data');
fs.mkdirSync(process.env.GABRIEL_DATA, { recursive: true });
fs.mkdirSync(root, { recursive: true });
fs.writeFileSync(path.join(root, 'notes.md'), '# Alpha\n\nA document about alpha operations and service behavior.\n');
fs.writeFileSync(path.join(process.env.GABRIEL_DATA, 'projects.json'), JSON.stringify({ version: 1, legacyProject: 'alpha', projects: [{ name: 'alpha', root, aliases: ['alpha'] }] }));
const mk = await import('../src/map/mk.ts');
const dq = await import('../src/map/dq.ts');
const paths = await import('../src/core/paths.ts');
const rules = await import('../src/core/rules.ts');
const fakeEmbed = (texts: string[]) => Promise.resolve(texts.map((text) => {
  if (text === 'Existing question') return [0, 1, 0, 0];
  if (text.includes('new doc question') || text.includes('near duplicate')) return [1, 0, 0, 0];
  return [0, 0, 1, 0];
}));
const files = (kind: string) => {
  const base = kind === 'doc' ? 'doc-questions.json' : 'code-questions.json';
  const tag = kind === 'doc' ? 'dq' : 'dqc';
  const dir = paths.privateDir('alpha');
  const data = rules.dataDir(home);
  return { q: path.join(dir, base), bin: path.join(data, `${tag}.alpha.bin`), idx: path.join(data, `${tag}.alpha.idx.json`) };
};
// the question list for one key in a questions file, or a failed assert
const listOf = (file: string, key: string): string[] => {
  const v = (JSON.parse(fs.readFileSync(file, 'utf8')) as Partial<Record<string, string[]>>)[key];
  assert(v, `${file} has ${key}`);
  return v;
};

async function main() {
  assert(await mk.build(home, { root, noEmbed: true }));
  const db = new DatabaseSync(mk.dbFile(home));
  db.prepare('INSERT INTO nodes(key, kind, label, file, project) VALUES(?,?,?,?,?)').run('beta:d|prefixed', 'doc', 'Prefixed', 'notes.md', 'beta');
  for (let i = 0; i < 2; i++) mk.recordMistake(db, { project: 'beta', session: `prefix-${i}`, prompt: 'prefixed question', file: 'x', kind: 'doc', targets: ['beta:d|prefixed'], shown: [] });
  const prefixed = await dq.learnDq(home, 'beta', { embed: fakeEmbed });
  assert.strictEqual(prefixed.added.filter((x) => x.key === 'beta:d|prefixed').length, 1);
  assert.deepStrictEqual(listOf(path.join(paths.privateDir('beta'), 'learned-doc-questions.json'), 'beta:d|prefixed'), ['prefixed question']);
  const nodes = db.prepare("SELECT key, kind, label, file FROM nodes WHERE project = 'alpha'").all() as { key: string; kind: string; label: string; file: string }[];
  const doc = nodes.find((n) => n.key.startsWith('d|'));
  assert(doc, 'doc node exists');
  const add = (prompt: string, targets: string[] = [doc.key], n = 2, kind = 'doc') => {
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
  assert.deepStrictEqual(listOf(learnedDoc, doc.key), ['new doc question']);
  add('near duplicate question');
  await dq.learnDq(home, 'alpha', { embed: fakeEmbed });
  assert(!listOf(learnedDoc, doc.key).includes('near duplicate question'));

  for (let i = 1; i <= 6; i++) { add(`cap question ${i}`); await dq.learnDq(home, 'alpha', { embed: fakeEmbed }); }
  assert(listOf(learnedDoc, doc.key).length <= 5);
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
  let seen: string[] = [];
  await dq.embedAll(home, 'alpha', 'doc', { embed: (texts: string[]) => { seen = texts; return fakeEmbed(texts); } });
  assert.deepStrictEqual(seen, ['user one', 'learned one']);
  assert.strictEqual(dq.load(home, 'alpha')?.keys.length, 2);
  process.env.GABRIEL_LEARNED_DQ = '0';
  assert.strictEqual(dq.load(home, 'alpha')?.keys.length, 1);
  await dq.embedAll(home, 'alpha', 'doc', { embed: (texts: string[]) => { seen = texts; return fakeEmbed(texts); } });
  assert.deepStrictEqual(seen, ['user one', 'learned one']);
  delete process.env.GABRIEL_LEARNED_DQ;
  assert.strictEqual(dq.load(home, 'alpha')?.keys.length, 2);

  const first = files('doc'), secondBin = path.join(tmp, 'second.bin'), secondIdx = path.join(tmp, 'second.json');
  dq.writeVecIndex(secondBin, secondIdx, ['other', 'another'], [[1, 2, 3, 4], [4, 3, 2, 1]]);
  fs.copyFileSync(secondBin, first.bin);
  assert.strictEqual(dq.readVecIndex(first.bin, first.idx), null);
  fs.writeFileSync(secondBin, Buffer.from(new Float32Array([1, 2]).buffer));
  fs.writeFileSync(secondIdx, JSON.stringify({ keys: ['old'], dim: 2 }));
  assert.deepStrictEqual(Array.from(dq.readVecIndex(secondBin, secondIdx)?.vecs ?? []), [1, 2]);

  const code = nodes.find((n) => n.key.startsWith('c|'));
  if (code) {
    add('code question', [code.key], 2, 'code');
    await dq.learnDq(home, 'alpha', { embed: fakeEmbed });
    const learnedCode = path.join(path.dirname(files('code').q), 'learned-code-questions.json');
    assert.deepStrictEqual(listOf(learnedCode, code.label), ['code question']);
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

main().catch((e: unknown) => { console.error(e); process.exitCode = 1; });
