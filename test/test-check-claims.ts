// Claim checker: a doc whose claims all exist passes; a doc with made-up path, function, constant and flag claims fails. Temp folders only.
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const CHECK = path.resolve(import.meta.dirname, '..', 'tools', 'check-claims.ts');
const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'check-claims-test-'));

function write(file: string, lines: string[]) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, lines.join('\n') + '\n');
}

function check(args: string[]) {
  return spawnSync(process.execPath, [CHECK, ...args], { encoding: 'utf8' });
}

try {
  const repo = path.join(ROOT, 'repo');
  write(path.join(repo, 'src', 'real.js'), ['function realFn() {', '  return MAX_ITEMS_HERE;', '}', 'const MAX_ITEMS_HERE = 1;', 'module' + '.exports = { realFn };']);
  write(path.join(repo, 'skills', 'demo', 'SKILL.md'), ['Use --relink to fix.']);

  // Every claim here exists, or is skipped on purpose (fence, placeholder, command with spaces, URL).
  const good = path.join(ROOT, 'good');
  write(path.join(good, 'guide', 'a.md'), ['# Good', '',
    'See `src/real.js`, `realFn()` and `MAX_ITEMS_HERE`.',
    'Flag `--relink` and file `helper/b.js` next door.',
    'Skipped: `<name>/x.js`, `node tools/x.js run`, `https://example.com/a.md`.', '',
    '```text', 'Inside a fence: `src/gone.js` and `goneFn()`.', '```']);
  write(path.join(good, 'guide', 'helper', 'b.js'), ['']);

  let r = check([good, '--code', repo]);
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  assert.strictEqual(r.stdout.trim(), 'check-claims: 0 hits');

  // Four false claims, one per kind. The true claim on line 7 is not reported.
  const bad = path.join(ROOT, 'bad');
  write(path.join(bad, 'bad.md'), ['# Bad', '',
    'Path `src/nope.js` is gone.',
    'Call `ghostFn()` now.',
    'Const `NO_SUCH_CONST` too.',
    'Flag `--nope-flag` too.',
    '', '`realFn()` is fine.']);

  r = check([bad, '--code', repo]);
  assert.strictEqual(r.status, 1, r.stdout + r.stderr);
  assert.deepStrictEqual(r.stdout.trim().split('\n'), [
    'bad.md:3: path not found: src/nope.js',
    'bad.md:4: function not found: ghostFn()',
    'bad.md:5: constant not found: NO_SUCH_CONST',
    'bad.md:6: flag not found: --nope-flag',
    'check-claims: 4 hits',
  ]);

  // A short path matches a repo file that ends with it; home, data-folder and --ignore paths are skipped.
  write(path.join(repo, 'deep', 'hosts', 'only.js'), ['']);
  const short = path.join(ROOT, 'short');
  write(path.join(short, 's.md'), ['# S', '',
    'Short path `hosts/only.js` is under deep/.',
    'Home `~/.codex/hooks.json`, data `history/graph.db`, other repo `docs/README.md`.',
    'Missing `hosts/none.js`.']);
  r = check([short, '--code', repo, '--ignore', 'docs/README.md']);
  assert.strictEqual(r.status, 1, r.stdout + r.stderr);
  assert.deepStrictEqual(r.stdout.trim().split('\n'), ['s.md:5: path not found: hosts/none.js', 'check-claims: 1 hits']);

  // C# method names pass only when declarations define them.
  const csharp = path.join(ROOT, 'csharp');
  write(path.join(csharp, 'Svc', 'OrderService.cs'), ['public class OrderService {', '  public async Task<int> PlaceOrder(int id) { return id; }', '  public void Use() { x.CancelOrder(1); }', '}']);
  const csharpGood = path.join(ROOT, 'csharp-good');
  write(path.join(csharpGood, 'guide.md'), ['`PlaceOrder()` and `OrderService()`']);
  r = check([csharpGood, '--code', csharp]);
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  const csharpBad = path.join(ROOT, 'csharp-bad');
  write(path.join(csharpBad, 'guide.md'), ['`CancelOrder()` and `MissingThing()`']);
  r = check([csharpBad, '--code', csharp]);
  assert.strictEqual(r.status, 1, r.stdout + r.stderr);
  assert.deepStrictEqual(r.stdout.trim().split('\n'), [
    'guide.md:1: function not found: CancelOrder()',
    'guide.md:1: function not found: MissingThing()',
    'check-claims: 2 hits',
  ]);

  // Java and PHP declarations count, while made-up names fail.
  const mixed = path.join(ROOT, 'mixed');
  write(path.join(mixed, 'src', 'Worker.java'), ['class Worker {', '  public int runTask() { return 1; }', '}']);
  write(path.join(mixed, 'src', 'worker.php'), ['<?php', 'class Worker { public function saveTask() {} }']);
  const mixedGood = path.join(ROOT, 'mixed-good');
  write(path.join(mixedGood, 'guide.md'), ['`runTask()` and `saveTask()`']);
  r = check([mixedGood, '--code', mixed]);
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  const mixedBad = path.join(ROOT, 'mixed-bad');
  write(path.join(mixedBad, 'guide.md'), ['`inventedTask()`']);
  r = check([mixedBad, '--code', mixed]);
  assert.strictEqual(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /function not found: inventedTask\(\)/);

  // React default exports, Python async defs and TypeScript generics and return types count as definitions.
  const forms = path.join(ROOT, 'forms');
  write(path.join(forms, 'web', 'Cart.tsx'), ['export default function Cart() {}']);
  write(path.join(forms, 'web', 'gen.ts'), ['function pickRows<R extends { id: string }>(rows: R[]): R[] { return rows; }', 'const keepName = <T>(n: T) => n;', 'class Box {', '  open<T>(x: T): Promise<T> {', '    return Promise.resolve(x);', '  }', '}']);
  write(path.join(forms, 'svc', 'fetch.py'), ['async def fetch_rows():', '    pass']);
  const formsDocs = path.join(ROOT, 'forms-docs');
  write(path.join(formsDocs, 'guide.md'), ['`Cart()` and `fetch_rows()`, `pickRows()`, `keepName()` and `open()`']);
  r = check([formsDocs, '--code', forms]);
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);

  // A non-git repo still indexes files through the fallback walk.
  const noGit = path.join(ROOT, 'no-git');
  write(path.join(noGit, 'src', 'only.py'), ['def fallback_name():', '    pass']);
  const noGitDocs = path.join(ROOT, 'no-git-docs');
  write(path.join(noGitDocs, 'guide.md'), ['`fallback_name()`']);
  r = check([noGitDocs, '--code', noGit]);
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);

  // Unsupported common source types are reported without changing success.
  const rust = path.join(ROOT, 'rust');
  write(path.join(rust, 'src', 'main.rs'), ['fn main() {}']);
  const rustDocs = path.join(ROOT, 'rust-docs');
  write(path.join(rustDocs, 'guide.md'), ['No checked claims.']);
  r = check([rustDocs, '--code', rust]);
  assert.strictEqual(r.status, 0, r.stdout + r.stderr);
  assert.deepStrictEqual(r.stdout.trim().split('\n'), ['unchecked: .rs (1 files)', 'check-claims: 0 hits']);

  // In a git repo, a new file not yet committed (and not ignored) still counts; an ignored file does not.
  const gitRepo = path.join(ROOT, 'git-repo');
  write(path.join(gitRepo, 'src', 'tracked.js'), ['function trackedFn() {}']);
  write(path.join(gitRepo, 'src', 'fresh.js'), ['function freshFn() {}']);
  write(path.join(gitRepo, 'out', 'gen.js'), ['function ignoredFn() {}']);
  write(path.join(gitRepo, '.gitignore'), ['out/']);
  const git = (...a: string[]) => spawnSync('git', a, { cwd: gitRepo, encoding: 'utf8' });
  if (git('init', '-q').status === 0) {
    git('add', 'src/tracked.js', '.gitignore');
    const gitDocs = path.join(ROOT, 'git-docs');
    write(path.join(gitDocs, 'guide.md'), ['`trackedFn()` and `freshFn()`.']);
    r = check([gitDocs, '--code', gitRepo]);
    assert.strictEqual(r.status, 0, r.stdout + r.stderr);
    write(path.join(gitDocs, 'guide.md'), ['`ignoredFn()`']);
    assert.match(check([gitDocs, '--code', gitRepo]).stdout, /function not found: ignoredFn\(\)/);
  }
  const ignoredOnly = path.join(ROOT, 'ignored-only');
  write(path.join(ignoredOnly, 'ignored', 'found.js'), ['function fallbackIgnored() {}']);
  const initIgnored = spawnSync('git', ['init', '-q'], { cwd: ignoredOnly });
  if (initIgnored.status === 0) {
    write(path.join(ignoredOnly, '.git', 'info', 'exclude'), ['ignored/']);
    const { listRepoFiles } = await import('../src/map/repo-files.ts');
    assert.ok(listRepoFiles(ignoredOnly).some((file) => file.endsWith(path.join('ignored', 'found.js'))));
  }

  console.log('ALL PASSED');
} finally {
  fs.rmSync(ROOT, { recursive: true, force: true });
}
