// Tests for tools/check-public.ts. Run: node test/test-check-public.ts
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const SCRIPT = path.resolve(import.meta.dirname, '..', 'tools', 'check-public.ts');
const made: string[] = [];

function mkTmp(prefix: string) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), prefix));
  made.push(dir);
  return dir;
}

// Joins pieces at run time, so the fixtures do not trip the scanner when it scans this file.
const J = (...parts: string[]) => parts.join('');

function makeTree(files: Record<string, string | Buffer>) {
  const root = mkTmp('check-public-tree-');
  for (const [rel, content] of Object.entries(files)) {
    const full = path.join(root, rel);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, content);
  }
  return root;
}

function run(root: string, args: string[], words: string | null, data: string) {
  const r = spawnSync(process.execPath, [SCRIPT, '--root', root, ...args], {
    encoding: 'utf8',
    env: { ...process.env, GABRIEL_DATA: data, BRAIN_DATA: '' },
  });
  return { status: r.status, out: [r.stdout, r.stderr].join('') };
}

function main() {
  const dataDir = mkTmp('check-public-data-');
  const wordsDir = mkTmp('check-public-words-');
  const words = path.join(wordsDir, 'privacy-words.txt'); // outside every tree under test
  fs.writeFileSync(words, '# owner words\n\nZorblax\n');
  const scan = (root: string) => run(root, ['--words', words], words, dataDir);
  const missing = path.join(wordsDir, 'no-such-list.txt');

  // word list: case-insensitive, whole word
  let r = scan(makeTree({ 'a.js': "const x = 'Zorblax';\n" }));
  assert.strictEqual(r.status, 1, r.out);
  assert.ok(r.out.includes('a.js:1: word "Zorblax"'), r.out);

  r = scan(makeTree({ 'a.js': 'zorblaxy\n' }));
  assert.strictEqual(r.status, 0, r.out);

  r = scan(makeTree({ 'a.js': 'ZORBLAX\n' }));
  assert.strictEqual(r.status, 1, r.out);
  assert.ok(r.out.includes('a.js:1: word "Zorblax"'), r.out);

  // email; noreply is allowed
  r = scan(makeTree({ 'b.md': J('someone', '@example.org') + '\n' }));
  assert.strictEqual(r.status, 1, r.out);
  assert.ok(r.out.includes('b.md:1: email'), r.out);

  r = scan(makeTree({ 'b.md': J('noreply', '@github.com') + '\n' }));
  assert.strictEqual(r.status, 0, r.out);

  // an npm version pin is not an email: the domain needs a letter top-level part
  r = scan(makeTree({ 'p.md': '@huggingface/transformers@3.4.2 and eslint@^9.17.0\n' }));
  assert.strictEqual(r.status, 0, r.out);

  // IPv4; loopback and any-address are allowed
  const ip = ['10', '20', '30', '40'].join('.');
  r = scan(makeTree({ 'c.txt': ip + '\n' }));
  assert.strictEqual(r.status, 1, r.out);
  assert.ok(r.out.includes('c.txt:1: ip'), r.out);

  r = scan(makeTree({ 'c.txt': '127.0.0.1\n0.0.0.0\n' }));
  assert.strictEqual(r.status, 0, r.out);

  // secrets
  const secrets = [
    J('api_', 'key = abcdefgh12345'),
    J('pass', 'word: hunter2'),
    J('-----', 'BEGIN PRIVATE KEY-----'),
  ].join('\n') + '\n';
  r = scan(makeTree({ 'd.js': secrets }));
  assert.strictEqual(r.status, 1, r.out);
  for (const n of [1, 2, 3]) {
    assert.ok(r.out.includes(`d.js:${n}: secret`), r.out);
  }

  // user paths; a placeholder user is allowed
  const userPaths = [
    J('C:', '\\Users\\alice\\x'),
    ['', 'home', 'bob', 'x'].join('/'),
    ['', 'Users', 'carol', 'x'].join('/'),
  ].join('\n') + '\n';
  r = scan(makeTree({ 'e.md': userPaths }));
  assert.strictEqual(r.status, 1, r.out);
  for (const n of [1, 2, 3]) {
    assert.ok(r.out.includes(`e.md:${n}: user path`), r.out);
  }

  r = scan(makeTree({ 'e.md': J('C:', '\\Users\\<user>\\x') + '\n' }));
  assert.strictEqual(r.status, 0, r.out);

  // binary file (NUL byte in first 8 KB) is skipped
  r = scan(makeTree({ 'bin.dat': Buffer.concat([Buffer.from([0]), Buffer.from('Zorblax\n')]) }));
  assert.strictEqual(r.status, 0, r.out);

  // node_modules/ and private/ are skipped
  r = scan(makeTree({
    'node_modules/pkg/x.js': 'Zorblax\n',
    'private/x.txt': 'Zorblax\n' + J('someone', '@example.org') + '\n',
    'private-data/x.txt': J('someone', '@example.org') + '\n',
    'work/x.txt': J('someone', '@example.org') + '\n',
  }));
  assert.strictEqual(r.status, 0, r.out);

  // clean tree
  r = scan(makeTree({ 'ok.js': 'const x = 1;\n' }));
  assert.strictEqual(r.status, 0, r.out);
  assert.ok(r.out.includes('privacy scan: 0 hits'), r.out);

  // missing word list
  r = run(makeTree({ 'ok.js': 'const x = 1;\n' }), ['--words', missing], missing, dataDir);
  assert.strictEqual(r.status, 0, r.out);
  assert.ok(r.out.includes('word list not found, words skipped'), r.out);
  assert.ok(r.out.includes('privacy scan: 0 hits'), r.out);

  r = run(makeTree({ 'x.md': J('someone', '@example.org') + '\n' }), ['--words', missing], missing, dataDir);
  assert.strictEqual(r.status, 1, r.out);
  assert.ok(r.out.includes('x.md:1: email'), r.out);

  r = run(makeTree({ 'ok.js': 'const x = 1;\n' }), ['--words', missing, '--release'], missing, dataDir);
  assert.strictEqual(r.status, 2, r.out);
  assert.ok(r.out.includes('word list required'), r.out);

  // git mode: untracked files are scanned, ignored files are not
  const gitTree = makeTree({
    '.gitignore': 'ignored.js\n',
    'ignored.js': 'Zorblax\n',
    'new.js': 'const x = "Zorblax";\n',
  });
  spawnSync('git', ['-C', gitTree, 'init', '-q'], { encoding: 'utf8' });
  r = scan(gitTree);
  assert.strictEqual(r.status, 1, r.out);
  assert.ok(r.out.includes('new.js:1: word "Zorblax"'), r.out);
  assert.ok(!r.out.includes('ignored.js'), r.out);

  // git mode: a tracked private/ file fails the scan (throwaway repo only)
  const privTree = makeTree({ 'private/x.txt': 'hello\n' });
  spawnSync('git', ['-C', privTree, 'init', '-q'], { encoding: 'utf8' });
  spawnSync('git', ['-C', privTree, 'add', '-f', 'private/x.txt'], { encoding: 'utf8' });
  r = scan(privTree);
  assert.strictEqual(r.status, 1, r.out);
  assert.ok(r.out.includes('private/ file is tracked: private/x.txt'), r.out);

  const trackedTree = makeTree({ 'private-data/x.txt': 'hello\n', 'work/x.txt': 'hello\n' });
  spawnSync('git', ['-C', trackedTree, 'init', '-q'], { encoding: 'utf8' });
  spawnSync('git', ['-C', trackedTree, 'add', '-f', 'private-data/x.txt', 'work/x.txt'], { encoding: 'utf8' });
  r = scan(trackedTree);
  assert.strictEqual(r.status, 1, r.out);
  assert.ok(r.out.includes('private-data/ file is tracked: private-data/x.txt'), r.out);
  assert.ok(r.out.includes('work/ file is tracked: work/x.txt'), r.out);

  for (const folder of ['sets', 'private']) {
    const data = mkTmp('check-public-layout-');
    fs.mkdirSync(path.join(data, folder));
    fs.writeFileSync(path.join(data, folder, 'privacy-words.txt'), 'Zorblax\n');
    r = run(makeTree({ 'x.txt': 'Zorblax\n' }), [], null, data);
    assert.strictEqual(r.status, 1, r.out);
    assert.ok(r.out.includes('word "Zorblax"'), r.out);
  }

  console.log('ALL PASSED');
}

try {
  main();
} finally {
  for (const dir of made) fs.rmSync(dir, { recursive: true, force: true });
}
