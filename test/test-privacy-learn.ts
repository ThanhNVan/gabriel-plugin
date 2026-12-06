import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { DatabaseSync } from 'node:sqlite';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'privacy-learn-'));
const root = path.join(tmp, 'docs');
process.env.GABRIEL_DATA = path.join(tmp, 'data');
fs.mkdirSync(process.env.GABRIEL_DATA, { recursive: true });
fs.mkdirSync(root, { recursive: true });
fs.writeFileSync(path.join(root, 'notes.md'), '# Alpha\n\nAlpha service details.\n');
fs.writeFileSync(path.join(process.env.GABRIEL_DATA, 'projects.json'), JSON.stringify({ version: 1, legacyProject: 'alpha', projects: [{ name: 'alpha', root }] }));
const mk = await import('../src/map/mk.ts'), dq = await import('../src/map/dq.ts'), paths = await import('../src/core/paths.ts');
const home = paths.rulesHome();
const secret = 'sk-TESTONLY0123456789abcdefXYZ', prompt = `How do I use ${secret} with alpha?`;
const check = (text: string) => { assert(!text.includes(secret)); assert(text.includes('[hidden]')); };

async function main() {
  try {
    await mk.build(home, { root, noEmbed: true });
    assert(mk.remember(home, 'privacy', null, Date.now(), { prompt, printed: [], project: 'alpha' }));
    const db = new DatabaseSync(mk.dbFile(home));
    check((db.prepare('SELECT prompt FROM last WHERE session = ?').get('privacy') as { prompt: string }).prompt);
    const target = (db.prepare("SELECT key FROM nodes WHERE project = ? AND kind = 'doc' LIMIT 1").get('alpha') as { key: string }).key;
    mk.recordMistake(db, { project: 'alpha', session: 'privacy', prompt, file: 'notes.md', kind: 'doc', targets: [target], shown: [] });
    const stored = (db.prepare('SELECT prompt FROM mistakes WHERE project = ?').get('alpha') as { prompt: string }).prompt;
    db.close(); check(stored);
    await dq.learnDq(home, 'alpha', { embed: (texts: string[]) => Promise.resolve(texts.map(() => [1, 0, 0, 0])), minN: 1 });
    check(fs.readFileSync(path.join(paths.privateDir('alpha'), 'learned-doc-questions.json'), 'utf8'));
    const child = spawnSync(process.execPath, [path.join(import.meta.dirname, '../src/brain.ts'), 'mistakes', '--project', 'alpha'], { encoding: 'utf8', env: { ...process.env } });
    assert.strictEqual(child.status, 0, child.stderr); check(child.stdout);
    console.log('ALL PASSED');
  } finally { fs.rmSync(tmp, { recursive: true, force: true }); }
}
main().catch((e: unknown) => { console.error(e); process.exitCode = 1; });
