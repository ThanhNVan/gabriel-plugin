import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';

const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'mk-mine-build-'));
const home = path.join(tmp, 'home'), root = path.join(tmp, 'docs');
const betaRoot = path.join(tmp, 'beta');
process.env.GABRIEL_DATA = path.join(tmp, 'data');
fs.mkdirSync(process.env.GABRIEL_DATA, { recursive: true });
fs.mkdirSync(root, { recursive: true });
fs.writeFileSync(path.join(process.env.GABRIEL_DATA, 'projects.json'), JSON.stringify({ version: 1, legacyProject: 'alpha', projects: [{ name: 'alpha', root, graph: 'graph.json' }, { name: 'beta', root: betaRoot }] }));
fs.writeFileSync(path.join(root, 'graph.json'), JSON.stringify({ nodes: [
  { id: 'n1', label: 'GadgetController', source_file: 'Svc/A/x/GadgetController.cs', community: 0 },
  { id: 'n2', label: 'WidgetLogsQueryHandler', source_file: 'Svc/A/x/WidgetLogsQueryHandler.cs', community: 0 },
  { id: 'n3', label: 'WidgetLogsController', source_file: 'Svc/A/x/WidgetLogsController.cs', community: 0 },
  { id: 'n4', label: 'WidgetLogsController', source_file: 'Svc/B/x/WidgetLogsController.cs', community: 0 },
], links: [], built_at_commit: 'abc1234' }));
// Extra chunks keep single-use terms below the miner's frequency limit.
fs.writeFileSync(path.join(root, 'guide.md'), '# GadgetParts: bulk onboarding of a widget\n\nA short guide.\n\n' + Array.from({ length: 21 }, (_, i) => `## Section ${i}\n\nGeneral details.\n`).join('\n'));
fs.writeFileSync(path.join(root, 'table.md'), '# Terms\n\n| **Yard log** | entries | `WidgetLogsQueryHandler` |\n');
const mk = await import('../src/map/mk.ts');
const { minedGroups } = await import('../src/map/shared.ts');
const { layerPartners } = await import('../src/map/search-code.ts');

try {
  await mk.build(home, { root, noEmbed: true });
  assert((mk.status(home, 'alpha').nSyn ?? 0) >= 1);
  assert((mk.status(home, 'alpha').nLayers ?? 0) >= 2);
  let db = new DatabaseSync(mk.dbFile(home));
  const partners = layerPartners(db, 'alpha', 'WidgetLogsQueryHandler', 'Svc/A/x/WidgetLogsQueryHandler.cs', 'controller');
  assert.equal(partners.length, 1);
  assert(partners[0]?.file.startsWith('Svc/A/'));
  const empty = new DatabaseSync(':memory:');
  assert.deepEqual(layerPartners(empty, 'alpha', 'WidgetLogsQueryHandler', 'Svc/A/x/WidgetLogsQueryHandler.cs', 'controller'), []);
  empty.close();
  const groups = minedGroups(db, 'alpha');
  db.close();
  assert(groups.some((g) => (g.includes('gadget') || g.includes('gadgets')) && g.includes('onboarding')));
  assert(groups.some((g) => g.includes('yard') && (g.includes('widget') || g.includes('logs') || g.includes('log'))));
  await mk.build(home, { root, noEmbed: true });
  db = new DatabaseSync(mk.dbFile(home));
  assert.deepEqual(minedGroups(db, 'alpha'), groups);
  db.close();
  fs.mkdirSync(betaRoot, { recursive: true });
  for (let i = 0; i < 20; i++) fs.writeFileSync(path.join(betaRoot, `doc-${i}.md`), `# Section ${i}\n\nPlain prose for this document.\n`);
  const lines: string[] = [];
  await mk.build(home, { project: 'beta', root: betaRoot, noEmbed: true, log: (line) => lines.push(line) });
  assert(lines.includes('warning: no synonyms mined (no "A: B" headings, glossary tables or class comments found)'));
  console.log('ALL PASSED');
} finally { try { fs.rmSync(tmp, { recursive: true, force: true }); } catch { /* an open db file after a failed assert: keep the real error */ } }
