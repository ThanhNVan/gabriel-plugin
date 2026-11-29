'use strict';
// Doc checker: each rule hits in a bad fixture, the clean doc and known false hits stay quiet. Temp folders only.
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const CHECK = path.resolve(__dirname, '..', 'tools', 'check-docs.js');
const ROOT = fs.mkdtempSync(path.join(os.tmpdir(), 'check-docs-test-'));

function write(file, lines) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, lines.join('\n') + '\n');
}

function check(args) {
  return spawnSync(process.execPath, [CHECK, ...args], { encoding: 'utf8' });
}

try {
  const repo = path.join(ROOT, 'repo');
  fs.mkdirSync(path.join(repo, 'src'), { recursive: true });
  fs.writeFileSync(path.join(repo, 'src', 'real.js'), '');
  const dir = path.join(ROOT, 'docs');

  const bad = ['# Bad doc', '', '## Planned', '', 'TBD: fill this in.', '', 'See cli.js:123 for the flow.', '',
    '[gone](nope.md) is missing.', '', '`src/nope.js` is gone.', '',
    '```text', 'a', 'b', 'c', 'd', 'e', 'f', '```'];
  while (bad.length < 305) bad.push('Filler line.');
  write(path.join(dir, 'bad.md'), bad);
  const flow = [];
  while (flow.length < 121) flow.push('Step line.');
  write(path.join(dir, 'workflows', 'W01-flow.md'), flow);
  write(path.join(dir, 'clean.md'), ['# Clean', '', 'See [bad](bad.md) and `src/real.js`. Run at 10:30.',
    'Open https://example.com:8080/x for more.', '',
    '```mermaid', 'flowchart LR', 'a-->b', 'b-->c', 'c-->d', 'd-->e', 'e-->f', '```', '',
    '```text', 'TBD in code and cite cli.js:5', '```']);
  write(path.join(dir, 'node_modules', 'junk.md'), ['TBD']);
  write(path.join(dir, 'false-hits.md'), ['# False hits', '', 'Never leave a "TBD" section or "maybe later" text.',
    'Step 6 is planned only when the file exists.', '', '```text', '├─ docs/', '│  └─ README.md',
    '└─ src/', '   ├─ a.js', '   ├─ b.js', '   └─ c.js', '```']);

  let r = check([dir, '--code', repo]);
  assert.strictEqual(r.status, 1);
  for (const rule of ['size', 'code-block', 'line-number', 'placeholder', 'link', 'path']) {
    assert.match(r.stdout, new RegExp(': ' + rule + ':'), rule);
  }
  assert.match(r.stdout, /workflows\/W01-flow\.md:\d+: size:/);
  assert.match(r.stdout, /bad\.md:3: placeholder: word "Planned"/, 'planned as a heading is a marker');
  assert.doesNotMatch(r.stdout, /clean\.md/);
  assert.doesNotMatch(r.stdout, /junk\.md/, 'node_modules is skipped');
  assert.doesNotMatch(r.stdout, /false-hits\.md/, 'quoted words, a planned condition and a folder tree are not hits');
  assert.match(r.stdout, /check-docs: \d+ hits/);

  r = check([dir, '--code', repo, '--no-size']);
  assert.strictEqual(r.status, 1, 'other rules still hit');
  assert.doesNotMatch(r.stdout, /: size:/, '--no-size turns off size');

  r = check([dir]);
  assert.doesNotMatch(r.stdout, /: path:/, 'no --code: no path rule');

  write(path.join(ROOT, 'ok', 'clean.md'), ['# Ok', '', 'Fine.']);
  r = check([path.join(ROOT, 'ok'), '--code', repo]);
  assert.strictEqual(r.status, 0);
  assert.match(r.stdout, /check-docs: 0 hits/);

  const anchors = path.join(ROOT, 'anchors');
  write(path.join(anchors, 'target.md'), ['# Two -- spaces', '', '## Repeat', '## Repeat', '', '```', '# Hidden', '```']);
  write(path.join(anchors, 'links.md'), ['# Local', '', '[good](target.md#two----spaces) [duplicate](target.md#repeat-1)',
    '[local](#local) [wrong](target.md#hidden)']);
  r = check([anchors, '--no-warn']);
  assert.strictEqual(r.status, 1);
  assert.match(r.stdout, /links\.md:4: anchor: missing anchor target\.md#hidden/);
  assert.doesNotMatch(r.stdout, /missing anchor target\.md#(?:two----spaces|repeat-1)/);
  assert.doesNotMatch(r.stdout, /missing anchor #local/);

  const warnings = path.join(ROOT, 'warnings');
  const repeated = 'These twenty words describe the same process with enough detail to make the repeated paragraph clear and easy to find in both files today.';
  write(path.join(warnings, 'a.md'), ['# Warnings', '', repeated, '',
    'One. Two. Three. Four. Five. Six. Seven.', '',
    'We utilize tools in order to basically leverage simply better results.', '',
    'This sentence has more than twenty five words because it includes several extra words to show that the checker can count a long sentence in prose correctly today.', '',
    '<!-- utilize -->', '| utilize |', '```', 'utilize', '```']);
  write(path.join(warnings, 'b.md'), ['# Other', '', repeated.replace('today.', 'again.')]);
  r = check([warnings]);
  assert.strictEqual(r.status, 0, 'warnings do not change the exit code');
  assert.match(r.stdout, /warn a\.md:5: ste: long paragraph \(7 sentences\)/);
  assert.match(r.stdout, /warn a\.md:9: ste: long sentence \(\d+ words\)/);
  for (const word of ['utilize', 'in order to', 'basically', 'leverage', 'simply']) {
    assert.match(r.stdout, new RegExp(`warn a\\.md:7: ste: word "${word}"`));
  }
  assert.match(r.stdout, /warn b\.md:3: repeat: repeat of a\.md:3 \(0\.\d{2}\)/);
  r = check([warnings, '--no-warn']);
  assert.strictEqual(r.status, 0);
  assert.doesNotMatch(r.stdout, /warn /);
  assert.match(r.stdout, /check-docs: 0 hits, 0 warnings\s*$/);
  r = check([path.join(ROOT, 'ok')]);
  assert.match(r.stdout, /check-docs: 0 hits, 0 warnings\s*$/);

  console.log('ALL PASSED');
} finally {
  fs.rmSync(ROOT, { recursive: true, force: true });
}
