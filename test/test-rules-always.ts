// Rules under an "Always" heading go out on every prompt, even when no prompt word matches. Temp home only.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { build, rank } from '../src/core/rules.ts';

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
  assert.ok(other, 'a plain rule exists');
  const some = rank(g, new Map([[other.id, 1]]));
  assert.ok(some[0]?.always);
  assert.ok(some.some((n) => n.id === other.id));
  // A rule already in context is never sent again.
  const ctx = { ...g, nodes: g.nodes.map((n) => ({ ...n, inContext: n.always })) };
  assert.equal(rank(ctx, new Map()).length, 0);
  console.log('ALL PASSED');
} finally {
  fs.rmSync(home, { recursive: true, force: true });
}
