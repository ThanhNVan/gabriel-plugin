import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import * as manifest from '../src/core/manifest.ts';
import type { Manifest } from '../src/core/manifest.ts';
const readManifest = (home: string) => JSON.parse(fs.readFileSync(path.join(home, '.gabriel-manifest.json'), 'utf8')) as Manifest;
const root = path.resolve(import.meta.dirname, '..');
const base = fs.mkdtempSync(path.join(os.tmpdir(), 'full project '));
// Run the generator with isolated folders.
function run(args: string[]) { return spawnSync(process.execPath, [path.join(root, 'tools/make-project-skills.js'), ...args], { encoding: 'utf8' }); }
// Create the two skill templates used by the cases.
function templates(dir: string) {
  for (const kind of ['create-plan', 'review-pr']) {
    const folder = path.join(dir, kind);
    fs.mkdirSync(folder, { recursive: true });
    fs.writeFileSync(path.join(folder, 'SKILL.md'), `---\nname: {{name}}-${kind}\n---\nRepo {{repo}} Docs {{docsHome}}\n`);
  }
}
try {
  const home = path.join(base, 'docs home');
  const repo = path.join(base, 'code repo');
  const skills = path.join(base, 'skills dir');
  const tmpl = path.join(base, 'templates dir');
  fs.mkdirSync(home); fs.mkdirSync(repo); templates(tmpl);
  const args = ['demo', '--home', home, '--repo', repo, '--skills-dir', skills, '--templates', tmpl];
  let result = run(args);
  assert.equal(result.status, 0, result.stderr);
  const targets = ['create-plan', 'review-pr'].map((kind) => path.join(skills, `demo-${kind}`, 'SKILL.md')) as [string, string];
  for (const file of targets) assert.ok(!fs.readFileSync(file, 'utf8').includes('{{'));
  assert.match(fs.readFileSync(targets[0], 'utf8'), /name: demo-create-plan/);
  let data = readManifest(home);
  assert.equal(data.items.length, 2); assert.ok(data.items.every((item) => item.owner === 'owned' && item.sha256));
  const foreignForceHome = path.join(base, 'force docs'); const foreignForceSkills = path.join(base, 'force skills'); fs.mkdirSync(foreignForceHome);
  const forceTarget = path.join(foreignForceSkills, 'demo-create-plan', 'SKILL.md'); fs.mkdirSync(path.dirname(forceTarget), { recursive: true }); fs.writeFileSync(forceTarget, 'original user text');
  result = run(['demo', '--home', foreignForceHome, '--repo', repo, '--skills-dir', foreignForceSkills, '--templates', tmpl, '--force']);
  assert.equal(result.status, 0, result.stderr + result.stdout);
  assert.equal(fs.readFileSync(`${forceTarget}.bak`, 'utf8'), 'original user text');
  data = readManifest(foreignForceHome);
  assert.ok(data.items.some((item) => item.path === path.resolve(forceTarget) && item.owner === 'owned'));
  assert.ok(data.items.some((item) => item.path === path.resolve(`${forceTarget}.bak`) && item.owner === 'shared'));
  run(['--undo', foreignForceHome]);
  assert.equal(fs.readFileSync(`${forceTarget}.bak`, 'utf8'), 'original user text');
  // A second --force never overwrites the first backup.
  fs.writeFileSync(forceTarget, 'second user text');
  run(['demo', '--home', foreignForceHome, '--repo', repo, '--skills-dir', foreignForceSkills, '--templates', tmpl, '--force']);
  assert.equal(fs.readFileSync(`${forceTarget}.bak`, 'utf8'), 'original user text');
  assert.equal(fs.readFileSync(`${forceTarget}.bak2`, 'utf8'), 'second user text');
  result = run(args); assert.equal(result.status, 0, result.stderr);
  const foreignHome = path.join(base, 'foreign docs'); const foreignSkills = path.join(base, 'foreign skills'); fs.mkdirSync(foreignHome);
  const foreign = path.join(foreignSkills, 'demo-create-plan', 'SKILL.md'); fs.mkdirSync(path.dirname(foreign), { recursive: true }); fs.writeFileSync(foreign, 'foreign');
  result = run(['demo', '--home', foreignHome, '--repo', repo, '--skills-dir', foreignSkills, '--templates', tmpl]);
  assert.equal(result.status, 1); assert.match(result.stderr + result.stdout, /collision:/); assert.equal(fs.readFileSync(foreign, 'utf8'), 'foreign');
  assert.ok(!fs.existsSync(path.join(foreignSkills, 'demo-review-pr', 'SKILL.md')));
  const dryHome = path.join(base, 'dry docs'); const drySkills = path.join(base, 'dry skills'); fs.mkdirSync(dryHome);
  result = run(['demo', '--home', dryHome, '--repo', repo, '--skills-dir', drySkills, '--templates', tmpl, '--dry-run']);
  assert.equal(result.status, 0); assert.match(result.stdout, /would write/); assert.ok(!fs.existsSync(path.join(dryHome, '.gabriel-manifest.json'))); assert.ok(!fs.existsSync(drySkills));
  const badTemplates = path.join(base, 'bad templates'); templates(badTemplates); fs.writeFileSync(path.join(badTemplates, 'create-plan', 'SKILL.md'), '{{unknown}}');
  const badSkills = path.join(base, 'bad skills'); result = run(['demo', '--home', path.join(base, 'bad docs'), '--repo', repo, '--skills-dir', badSkills, '--templates', badTemplates]);
  assert.equal(result.status, 1); assert.ok(!fs.existsSync(badSkills));
  fs.appendFileSync(targets[0], 'edited'); result = run(['--undo', home]); assert.equal(result.status, 0, result.stderr); assert.match(result.stdout, /kept \(edited\)/); assert.ok(fs.existsSync(targets[0])); assert.ok(!fs.existsSync(targets[1]));
  const sharedHome = path.join(base, 'shared docs'); fs.mkdirSync(sharedHome); const sharedFile = path.join(base, 'shared file'); fs.writeFileSync(sharedFile, 'shared');
  manifest.open(sharedHome, { project: 'demo', repo }); manifest.add(sharedHome, { kind: 'file', path: sharedFile, owner: 'shared' });
  const undone = manifest.undo(sharedHome); assert.ok(fs.existsSync(sharedFile)); assert.ok(undone.kept.some((item) => item.why === 'shared'));
  const generated = path.join(base, 'generated.json'); fs.writeFileSync(generated, 'generated');
  manifest.add(sharedHome, { kind: 'file', path: generated, owner: 'generated' });
  fs.writeFileSync(generated, 'edited generated');
  assert.equal(manifest.owns(sharedHome, generated), true);
  const missing = path.join(base, 'already-gone'); manifest.add(sharedHome, { kind: 'file', path: missing, owner: 'owned', sha256: 'x' });
  const gone = manifest.undo(sharedHome);
  assert.ok(gone.deleted.includes(missing));
  assert.ok(!gone.kept.some((item) => item.path === missing));
  result = run(['Bad Name', '--home', path.join(base, 'bad name docs'), '--repo', repo, '--skills-dir', path.join(base, 'bad name skills'), '--templates', tmpl]);
  assert.notEqual(result.status, 0); assert.match(result.stderr + result.stdout, /bad project name/); assert.ok(!fs.existsSync(path.join(base, 'bad name skills')));
  const fullProject = path.join(root, 'templates/full-project');
  const forbidden = ['makillez', 'metizoft', 'ihm', 'vessel', 'drydock', 'shipyard', 'hkc', 'aipo', 'esg', 'supplier', 'purchase order'];
  const allowed = new Set(['{{name}}', '{{repo}}', '{{docsHome}}']);
  function walk(dir: string): string[] {
    return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
      const file = path.join(dir, entry.name);
      return entry.isDirectory() ? walk(file) : [file];
    });
  }
  for (const file of walk(fullProject)) {
    const content = fs.readFileSync(file, 'utf8');
    for (const word of forbidden) assert.ok(!content.toLowerCase().includes(word), `${path.relative(root, file)} contains forbidden word: ${word}`);
    for (const match of content.matchAll(/{{[^}]*}}/g)) assert.ok(allowed.has(match[0]), `${path.relative(root, file)} has unknown placeholder: ${match[0]}`);
  }
  // Every shipped skill carries the ASD-STE100 writing rule.
  for (const kind of fs.readdirSync(path.join(fullProject, 'skills'))) {
    assert.match(fs.readFileSync(path.join(fullProject, 'skills', kind, 'SKILL.md'), 'utf8'), /ASD-STE100/, `${kind} skill has no ASD-STE100 rule`);
  }
  assert.match(fs.readFileSync(path.join(fullProject, 'guides', 'README.md'), 'utf8'), /Writing rules: .*ASD-STE100/, 'docs README guide has no ASD-STE100 section');
  // The preset offers graph passes (missing edges) and the update-docs skill reruns them.
  const preset = fs.readFileSync(path.join(root, 'skills/setup/full-project.md'), 'utf8');
  assert.match(preset, /## 2b\. Graph passes/);
  assert.match(preset, /docs\/user\/GRAPH-ENHANCEMENT\.md/);
  assert.match(fs.readFileSync(path.join(fullProject, 'skills/update-docs/SKILL.md'), 'utf8'), /graph-passes/);
  // Plugin paths are quoted, so a folder with spaces still works.
  for (const kind of fs.readdirSync(path.join(fullProject, 'skills'))) {
    assert.doesNotMatch(fs.readFileSync(path.join(fullProject, 'skills', kind, 'SKILL.md'), 'utf8'), /node \$\{CLAUDE_PLUGIN_ROOT\}/, `${kind}: unquoted plugin path`);
  }
  // Shipped commands match the project-coverage CLI.
  const updateDocs = fs.readFileSync(path.join(fullProject, 'skills/update-docs/SKILL.md'), 'utf8');
  assert.match(updateDocs, /project-coverage\.js" build "\{\{docsHome\}\}\/graphify-out\/graph\.json" --repo "\{\{repo\}\}" --home "\{\{docsHome\}\}"/);
  assert.doesNotMatch(fs.readFileSync(path.join(fullProject, 'guides/technical/catalog.md'), 'utf8'), /check <graph\.json>/);
  console.log('ALL PASSED');
} finally {
  try { fs.rmSync(base, { recursive: true, force: true }); } catch {}
}
