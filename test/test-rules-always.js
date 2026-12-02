'use strict';
// Rules under an "Always" heading go out on every prompt, even when no prompt word matches. Temp home only.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { build, rank } = require('../src/core/rules.js');

const home = fs.mkdtempSync(path.join(os.tmpdir(), 'rules-always-'));
try {
  // A temp home has no preferences.md, so the plugin defaults are a source.
  const g = build(home);
  const always = g.nodes.filter((n) => n.always);
  assert.ok(always.some((n) => /ASD-STE100/.test(n.text)), 'defaults have no Always ASD-STE100 line');
  // No word matches: the Always lines still come back, and only they.
  const none = rank(g, new Map());
  assert.ok(none.length && none.every((n) => n.always), 'always lines missing on an empty match');
  // A matched rule keeps its place; the Always lines come first.
  const other = g.nodes.find((n) => !n.always && !n.inContext);
  const some = rank(g, new Map([[other.id, 1]]));
  assert.ok(some[0].always);
  assert.ok(some.some((n) => n.id === other.id));
  // A rule already in context is never sent again.
  const ctx = { ...g, nodes: g.nodes.map((n) => ({ ...n, inContext: !!n.always })) };
  assert.equal(rank(ctx, new Map()).length, 0);
  console.log('ALL PASSED');
} finally {
  fs.rmSync(home, { recursive: true, force: true });
}
