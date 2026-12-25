// addSenders and addDocNamed on a tiny in-memory map (made-up names). Prints PASSED or the first failure.
import assert from 'node:assert/strict';
import { DatabaseSync } from 'node:sqlite';
import { addSenders, addDocNamed, toNode } from '../src/map/search-code.ts';
import type { Hit, SearchState } from '../src/map/search-code.ts';

type N = [id: number, kind: string, label: string, file: string, section?: string];
function mapDb(nodes: N[], edges: [number, number][] = [], handler: [number, number][] = []): DatabaseSync {
  const db = new DatabaseSync(':memory:');
  db.exec('CREATE TABLE nodes(id INTEGER PRIMARY KEY, kind TEXT, label TEXT, file TEXT, loc TEXT, section TEXT, text TEXT, comm INTEGER, deg INTEGER, nkw INTEGER, key TEXT, project TEXT); CREATE TABLE edges(a INTEGER, b INTEGER, w REAL); CREATE TABLE handler(a INTEGER, b INTEGER);');
  const n = db.prepare("INSERT INTO nodes VALUES(?, ?, ?, ?, 'L1', ?, '', 0, 3, 0, '', 'p')");
  for (const [id, kind, label, file, section] of nodes) n.run(id, kind, label, file, section ?? '');
  const e = db.prepare('INSERT INTO edges VALUES(?, ?, 1)'); for (const [a, b] of edges) e.run(a, b);
  const h = db.prepare('INSERT INTO handler VALUES(?, ?)'); for (const [a, b] of handler) h.run(a, b);
  return db;
}
function state(db: DatabaseSync, text: string, codeIds: number[], docs: Hit[] = []): SearchState {
  const one = db.prepare('SELECT * FROM nodes WHERE id = ?'), info = { get: (id: number) => toNode(one.get(id)) };
  const code: Hit[] = codeIds.map((id) => ({ a: 1, n: info.get(id) as NonNullable<ReturnType<typeof info.get>> }));
  return { db, project: 'p', text, info, code, docs, opts: {} } as unknown as SearchState;
}
const labels = (S: SearchState) => S.code.map((c) => c.n.label + (c.chain ? '*' : ''));

// C: a controller method sends work to the shown handler's Handle() (handler table a -> b)
const cNodes: N[] = [[1, 'code', 'ZetaWorkCommandHandler', 'svc/ZetaWorkCommandHandler.cs'], [2, 'code', 'ZetaWorkCommandHandler.Handle()', 'svc/ZetaWorkCommandHandler.cs'],
  [3, 'code', 'ZetaController', 'api/ZetaController.cs'], [4, 'code', 'ZetaController.Post()', 'api/ZetaController.cs'], [5, 'code', 'ZetaWorkCommand', 'svc/ZetaWorkCommand.cs']];
{
  const S = state(mapDb(cNodes, [], [[4, 2]]), 'which endpoint takes the zeta work request?', [1, 5]);
  addSenders(S);
  assert.deepEqual(labels(S), ['ZetaWorkCommandHandler', 'ZetaController*', 'ZetaWorkCommand'], 'controller follows its handler as a chain line');
}
{
  const S = state(mapDb(cNodes, [], [[4, 2]]), 'how does zeta work run?', [1, 5]);
  addSenders(S);
  assert.deepEqual(labels(S), ['ZetaWorkCommandHandler', 'ZetaWorkCommand'], 'no controller asked: nothing added');
}
{
  const S = state(mapDb(cNodes, [], [[4, 2]]), 'which endpoint takes the zeta work request?', [1, 3]);
  addSenders(S);
  assert.deepEqual(labels(S), ['ZetaWorkCommandHandler', 'ZetaController'], 'a shown controller is not added twice');
}
{
  const S = state(mapDb(cNodes, [], [[2, 4]]), 'which endpoint takes the zeta work request?', [1]);
  addSenders(S);
  assert.deepEqual(labels(S), ['ZetaWorkCommandHandler'], 'only senders count, not the handlers a hit sends to');
}
console.log('addSenders PASSED');

// D: the shown doc section links to the asked controller; no code line is a controller
const dNodes: N[] = [[10, 'doc', 'doc w', 'w.md', 'W > 5. Happy path'], [11, 'doc', 'doc w', 'w.md', 'W > 5. Happy path'],
  [20, 'code', 'ZetaWidgetsController', 'api/ZetaWidgetsController.cs'], [21, 'code', 'ZetaWidgetSavedHandler', 'svc/ZetaWidgetSavedHandler.cs'], [22, 'code', 'ZetaWidgetSaved', 'svc/ZetaWidgetSaved.cs']];
const wDoc = (db: DatabaseSync): Hit[] => { const n = toNode(db.prepare('SELECT * FROM nodes WHERE id = 10').get()); return n ? [{ a: 1, n }] : []; };
{
  const db = mapDb(dNodes, [[10, 20], [11, 21]]), S = state(db, 'which endpoint saves zeta widgets?', [22], wDoc(db));
  addDocNamed(S);
  assert.deepEqual(labels(S), ['ZetaWidgetSaved', 'ZetaWidgetsController*'], 'the doc-named controller is added; the handler is the wrong type');
}
{
  const db = mapDb(dNodes, [[10, 20]]), S = state(db, 'which endpoint saves zeta widgets?', [22, 20], wDoc(db));
  addDocNamed(S);
  assert.deepEqual(labels(S), ['ZetaWidgetSaved', 'ZetaWidgetsController'], 'a shown class of the asked type: nothing added');
}
{
  const db = mapDb(dNodes, [[10, 20]]), S = state(db, 'which handler or endpoint saves zeta widgets?', [22], wDoc(db));
  addDocNamed(S);
  assert.deepEqual(labels(S), ['ZetaWidgetSaved'], 'two types asked: nothing added');
}
{
  const many: N[] = Array.from({ length: 301 }, (_, i): N => [100 + i, 'code', 'Filler' + String(i) + 'Controller', 'api/F' + String(i) + '.cs']);
  const db = mapDb([...dNodes, ...many], [[10, 20], ...many.map(([id]): [number, number] => [10, id])]), S = state(db, 'which endpoint saves zeta widgets?', [22], wDoc(db));
  addDocNamed(S);
  assert.deepEqual(labels(S), ['ZetaWidgetSaved'], 'a catalog-size section (over 300 code links) is skipped');
}
{
  const db = mapDb([...dNodes, [23, 'code', 'ZetaOtherController', 'api/ZetaOtherController.cs']], [[10, 20]]), S = state(db, 'which endpoint saves zeta widgets?', [22, 23], wDoc(db));
  addDocNamed(S);
  assert.deepEqual(labels(S), ['ZetaWidgetSaved', 'ZetaOtherController', 'ZetaWidgetsController*'], 'a shown controller that no shown doc names does not block the doc-named one');
}
{
  // a catalog file: 8 small sections (each under 300 links), over 2000 links in all; one section names the shown wrong controller
  const cat: N[] = Array.from({ length: 8 }, (_, j): N => [30 + j, 'doc', 'cat', 'cat.md', 'Cat > S' + String(j)]);
  const fill: N[] = Array.from({ length: 2008 }, (_, i): N => [1000 + i, 'code', 'Filler' + String(i) + 'Thing', 'lib/F' + String(i) + '.cs']);
  const links: [number, number][] = [[10, 20], [30, 23], ...fill.map(([id], i): [number, number] => [30 + (i % 8), id])];
  const db = mapDb([...dNodes, [23, 'code', 'ZetaOtherController', 'api/ZetaOtherController.cs'], ...cat, ...fill], links);
  const catDoc = toNode(db.prepare('SELECT * FROM nodes WHERE id = 30').get()), S = state(db, 'which endpoint saves zeta widgets?', [22, 23], [...wDoc(db), ...(catDoc ? [{ a: 1, n: catDoc }] : [])]);
  addDocNamed(S);
  assert.deepEqual(labels(S), ['ZetaWidgetSaved', 'ZetaOtherController', 'ZetaWidgetsController*'], 'a catalog file (over 2000 code links) does not block or feed the step');
}
console.log('addDocNamed PASSED');
