// Exercise project coverage with small temporary repos and graphs.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';

const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'project-coverage-'));
const TOOL = path.resolve(import.meta.dirname, '..', 'tools', 'project-coverage.js');

type CoverageItem = { id: string; status?: string; doc?: string; catalog: string };
type Coverage = { items: CoverageItem[] };
const readCoverage = (file: string) => JSON.parse(fs.readFileSync(file, 'utf8')) as Coverage;
// The first row; the test needs at least one.
const first = (c: Coverage) => { const x = c.items[0]; assert(x, 'coverage has no rows'); return x; };

// Write a UTF-8 fixture.
function write(file: string, text: string) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, text, 'utf8');
}

// Run the coverage tool.
function run(args: string[]) {
  return spawnSync(process.execPath, [TOOL, ...args], { encoding: 'utf8' });
}

try {
  const repo = path.join(ROOT, 'repo');
  const home = path.join(ROOT, 'home');
  const graphPath = path.join(ROOT, 'graph.json');
  for (const [name, body] of Object.entries({
    'app/Order.php': '<?php class Order { public function place() {} }',
    'src/Main.java': 'class Main { void run() {} }',
    'web/Cart.tsx': 'export function Cart() {}',
    'lib/x.rs': 'fn x() {}',
    'README.md': '# Demo',
  })) write(path.join(repo, name), body);
  const nodes = [
    { id: 'order', label: 'Order', file_type: 'code', source_file: 'app/Order.php', source_location: 'L1' },
    { id: 'place', label: 'place()', file_type: 'code', source_file: 'app/Order.php', source_location: 'L1' },
    { id: 'main', label: 'Main', file_type: 'code', source_file: 'src/Main.java', source_location: 'L1' },
    { id: 'dupe-a', label: 'run()', file_type: 'code', source_file: 'src/Main.java', source_location: 'L3' },
    { id: 'dupe-b', label: 'run()', file_type: 'code', source_file: 'src/Main.java', source_location: 'L9' },
    { id: 'cart', label: 'Cart', file_type: 'code', source_file: 'web/Cart.tsx', source_location: 'L1' },
    { id: 'concept', label: 'Orders', file_type: 'concept', source_file: null, source_location: null },
  ];
  write(graphPath, JSON.stringify({ nodes, links: [], built_at_commit: 'abc123' }));
  let r = run(['build', graphPath, '--repo', repo, '--home', home]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.match(r.stdout, /unsupported: \.rs/);
  let coverage = readCoverage(path.join(home, 'docs', 'coverage.json'));
  assert(coverage.items.some((x) => x.id === 'lib/x.rs' && x.status === 'file-only'));
  assert(coverage.items.some((x) => x.id.endsWith('~dupe-b')));
  write(path.join(home, 'docs', 'business', 'rules.md'), '# Dupe\n');
  const duplicate = coverage.items.find((x) => x.id.endsWith('~dupe-b'));
  assert(duplicate);
  duplicate.doc = 'business/rules.md#dupe';
  write(path.join(home, 'docs', 'coverage.json'), JSON.stringify(coverage, null, 2));
  const dupeB = nodes[4];
  assert(dupeB);
  dupeB.source_location = 'L10';
  write(graphPath, JSON.stringify({ nodes, links: [], built_at_commit: 'abc123' }));
  r = run(['build', graphPath, '--repo', repo, '--home', home]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  coverage = readCoverage(path.join(home, 'docs', 'coverage.json'));
  assert.equal(coverage.items.find((x) => x.id.endsWith('~dupe-b'))?.doc, 'business/rules.md#dupe');
  write(graphPath, JSON.stringify({ nodes: nodes.filter((node) => node.id !== 'dupe-b'), links: [], built_at_commit: 'abc123' }));
  r = run(['build', graphPath, '--repo', repo, '--home', home]);
  assert.match(r.stdout, /doc-lost: .*dupe-b .*business\/rules\.md#dupe/);
  let parts = fs.readdirSync(path.join(home, 'docs', 'technical', 'catalog')).filter((x) => x !== 'README.md');
  assert(parts.length >= 4);
  assert(parts.every((x) => fs.readFileSync(path.join(home, 'docs', 'technical', 'catalog', x), 'utf8').split('\n').length <= 281));
  assert.match(fs.readFileSync(path.join(home, 'docs', 'technical', 'catalog', 'README.md'), 'utf8'), /\[.*\]\(.*\.md\)/);
  assert.equal(run(['check', '--repo', repo, '--home', home]).status, 0);
  const excludeRepo = path.join(ROOT, 'exclude-repo');
  const excludeHome = path.join(ROOT, 'exclude-home');
  write(path.join(excludeRepo, 'gen', 'x.js'), 'const x = 1;');
  const emptyGraph = path.join(ROOT, 'empty.json');
  write(emptyGraph, JSON.stringify({ nodes: [] }));
  assert.equal(run(['build', emptyGraph, '--repo', excludeRepo, '--home', excludeHome, '--exclude', 'gen/*']).status, 0);
  assert.match(run(['check', '--repo', excludeRepo, '--home', excludeHome]).stdout, /coverage-check: 0 hits/);
  assert.match(run(['check', '--repo', excludeRepo, '--home', excludeHome, '--exclude', 'other/*']).stdout, /missing-file: gen\/x\.js/);
  const manifestHome = path.join(ROOT, 'manifest-home');
  assert.equal(run(['build', emptyGraph, '--repo', repo, '--home', manifestHome, '--manifest']).status, 0);
  const manifest = await import('../src/core/manifest.ts');
  const generatedCoverage = path.join(manifestHome, 'docs', 'coverage.json');
  write(generatedCoverage, 'edited');
  assert.equal(manifest.owns(manifestHome, generatedCoverage), true);
  const generatedParts = fs.readdirSync(path.join(manifestHome, 'docs', 'technical', 'catalog')).filter((name) => name !== 'README.md');
  const undoneGenerated = manifest.undo(manifestHome);
  assert.ok(generatedParts.every((name) => !fs.existsSync(path.join(manifestHome, 'docs', 'technical', 'catalog', name))));
  assert.ok(undoneGenerated.deleted.includes(generatedCoverage));
  assert.ok(!fs.existsSync(path.join(manifestHome, 'docs', 'technical', 'catalog', 'README.md')), 'catalog README left after undo');
  // A source type outside both lists still gets a file-only row; a non-source file does not.
  const oddRepo = path.join(ROOT, 'odd-repo'); const oddHome = path.join(ROOT, 'odd-home');
  write(path.join(oddRepo, 'lib', 'app.ex'), 'defmodule App do end');
  write(path.join(oddRepo, 'logo.png'), 'x');
  assert.equal(run(['build', emptyGraph, '--repo', oddRepo, '--home', oddHome]).status, 0);
  const odd = readCoverage(path.join(oddHome, 'docs', 'coverage.json'));
  assert.ok(odd.items.some((x) => x.id === 'lib/app.ex'), '.ex file has no row');
  assert.ok(!odd.items.some((x) => x.id === 'logo.png'));
  // A folder named like a split part keeps its own catalog file.
  const clashRepo = path.join(ROOT, 'clash-repo'); const clashHome = path.join(ROOT, 'clash-home');
  write(path.join(clashRepo, 'src', 'Big.java'), 'class Big {}');
  write(path.join(clashRepo, 'src-2', 'Small.java'), 'class Small {}');
  const clashGraph = path.join(ROOT, 'clash.json');
  write(clashGraph, JSON.stringify({ nodes: Array.from({ length: 400 }, (_, i) => ({ id: `c${i}`, label: `Big${i}`, file_type: 'code', source_file: 'src/Big.java', source_location: `L${i + 1}` })) }));
  assert.equal(run(['build', clashGraph, '--repo', clashRepo, '--home', clashHome]).status, 0);
  assert.match(run(['check', '--repo', clashRepo, '--home', clashHome]).stdout, /coverage-check: 0 hits/);
  // A top folder named README never overwrites the catalog index.
  write(path.join(clashRepo, 'README', 'Doc.java'), 'class Doc {}');
  assert.equal(run(['build', clashGraph, '--repo', clashRepo, '--home', clashHome]).status, 0);
  assert.match(run(['check', '--repo', clashRepo, '--home', clashHome]).stdout, /coverage-check: 0 hits/);
  assert.match(fs.readFileSync(path.join(clashHome, 'docs', 'technical', 'catalog', 'README.md'), 'utf8'), /^# Code catalog\n/);
  fs.rmSync(path.join(repo, 'web', 'Cart.tsx'));
  assert.match(run(['check', '--repo', repo, '--home', home]).stdout, /deleted:/);
  write(path.join(repo, 'src', 'New.java'), 'class New {}');
  assert.match(run(['check', '--repo', repo, '--home', home]).stdout, /missing-file:/);
  fs.mkdirSync(path.join(home, 'docs', 'business'), { recursive: true });
  write(path.join(home, 'docs', 'business', '05-business-rules.md'), '# Other heading\n');
  first(coverage).doc = 'business/05-business-rules.md#no-such-heading';
  write(path.join(home, 'docs', 'coverage.json'), JSON.stringify(coverage, null, 2));
  assert.match(run(['check', '--repo', repo, '--home', home]).stdout, /broken-doc:/);
  write(path.join(home, 'docs', 'business', '05-business-rules.md'), '# No Such Heading\n');
  assert.doesNotMatch(run(['check', '--repo', repo, '--home', home]).stdout, /broken-doc:/);
  const partPath = path.join(home, 'docs', first(coverage).catalog);
  let part = fs.readFileSync(partPath, 'utf8');
  part = part.replace(new RegExp(`^\\| ${first(coverage).id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')} \\|.*\\n`, 'm'), '');
  write(partPath, part);
  assert.match(run(['check', '--repo', repo, '--home', home]).stdout, /no-catalog-row:/);
  r = run(['build', graphPath, '--repo', repo, '--home', home]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  coverage = readCoverage(path.join(home, 'docs', 'coverage.json'));
  assert(coverage.items.some((x) => x.doc === 'business/05-business-rules.md#no-such-heading'));
  const many = path.join(ROOT, 'many.json');
  write(many, JSON.stringify({ nodes: Array.from({ length: 700 }, (_, i) => ({ id: `${i}`, label: `Symbol${i}`, file_type: 'code', source_file: 'src/Main.java', source_location: `L${i + 1}` })), built_at_commit: null }));
  r = run(['build', many, '--repo', repo, '--home', home]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  parts = fs.readdirSync(path.join(home, 'docs', 'technical', 'catalog')).filter((x) => x.startsWith('src'));
  assert(parts.length >= 3);
  const large = path.join(ROOT, 'large.json');
  write(large, JSON.stringify({ nodes: Array.from({ length: 20000 }, (_, i) => ({ id: `node-${i}`, label: `Large${i}`, file_type: 'code', source_file: 'src/Main.java', source_location: `L${i + 1}` })) }));
  const started = Date.now();
  r = run(['build', large, '--repo', repo, '--home', home]);
  assert.equal(r.status, 0, r.stdout + r.stderr);
  assert.ok(Date.now() - started < 15000, `20,000 node build took ${String(Date.now() - started)}ms`);
  // A package name as source_file (graphify does this for dependencies) is a concept, never a deleted file.
  const pkg = path.join(ROOT, 'pkg.json');
  write(pkg, JSON.stringify({ nodes: [{ id: 'p', label: 'some-package', file_type: 'concept', source_file: 'some-package' }], built_at_commit: null }));
  assert.equal(run(['build', pkg, '--repo', repo, '--home', home]).status, 0);
  assert.doesNotMatch(run(['check', '--repo', repo, '--home', home]).stdout, /deleted: some-package/);
  const pipeGraph = path.join(ROOT, 'pipe.json');
  write(pipeGraph, JSON.stringify({ nodes: [{ id: 'pipe-id', label: 'Pipe | Name', file_type: 'code', source_file: 'src/Main.java' }] }));
  assert.equal(run(['build', pipeGraph, '--repo', repo, '--home', home]).status, 0);
  assert.match(run(['check', '--repo', repo, '--home', home]).stdout, /coverage-check: 0 hits/);
  coverage = readCoverage(path.join(home, 'docs', 'coverage.json'));
  first(coverage).catalog = '';
  write(path.join(home, 'docs', 'coverage.json'), JSON.stringify(coverage, null, 2));
  r = run(['check', '--repo', repo, '--home', home]);
  assert.equal(r.status, 1, r.stdout + r.stderr);
  assert.match(r.stdout, /no-catalog-row:/);
  console.log('ALL PASSED');
} finally {
  try { fs.rmSync(ROOT, { recursive: true, force: true }); } catch {}
}
