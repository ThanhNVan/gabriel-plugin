// The fallback set (general docs) leads only when nobody chose a project: a pin, a name in the prompt or the working folder keeps the project first.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mk-fallback-'));
const home = path.join(tmp, 'home'), data = path.join(tmp, 'data');
process.env.BRAIN_HOME = home;
process.env.GABRIEL_DATA = data;
const write = (f: string, t: string) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, t); };
const filler = (name: string) => ['# Filler', '', ...Array.from({ length: 120 }, (_, i) => `Filler ${name} note ${i} about subject${i} and gadget${i}.\n`)].join('\n');
write(path.join(data, 'projects.json'), JSON.stringify({ version: 1, projects: [
  { name: 'alpha', label: 'Alpha', root: path.join(tmp, 'alpha'), aliases: ['alpha'], cwdHints: ['alpha-repo'] },
  { name: 'ref', label: 'Ref docs', root: path.join(tmp, 'ref'), fallback: true },
] }));
write(path.join(tmp, 'alpha', 'orders.md'), '# Orders\n\n## Rules\n\nAn order import has a retry backoff with jitter.\n');
write(path.join(tmp, 'alpha', 'filler.md'), filler('alpha'));
write(path.join(tmp, 'ref', 'retry.md'), '# Retry backoff jitter\n\n## Exponential retry backoff with jitter\n\nExponential retry backoff with jitter spreads the retry load.\n');
write(path.join(tmp, 'ref', 'filler.md'), filler('ref'));

try {
  const mk = await import('../src/map/mk.ts');
  await mk.build(home, { project: 'alpha', noEmbed: true });
  await mk.build(home, { project: 'ref', noEmbed: true });
  const q = 'exponential retry backoff with jitter';
  const sets = (opts: object, text = q) => { const r = mk.searchAll(home, text, opts); return [r?.project, ...(r?.also ?? []).map((a) => a.project)]; };
  assert.deepEqual(sets({}), ['ref', 'alpha'], 'nobody chose a project: far stronger general docs lead');
  assert.deepEqual(sets({ cwd: path.join(tmp, 'alpha-repo') }), ['alpha', 'ref'], 'the working folder keeps its project first');
  assert.deepEqual(sets({ pins: ['alpha'] }), ['alpha', 'ref'], 'a pinned project stays first');
  assert.equal(sets({}, 'alpha ' + q)[0], 'alpha', 'a project named in the prompt stays first');
  console.log('ALL PASSED');
} finally {
  fs.rmSync(tmp, { recursive: true, force: true });
}
