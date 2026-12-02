'use strict';
const assert = require('assert');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { loadCases } = require('../eval/cases.js');
const rank = require('../src/learn/train-rank.js');

const pools = [[{ label: 'AlphaThing', file: 'a.js', g: [1] }, { label: 'BetaThing', file: 'b.js', g: [0] }]];
const cases = [{ id: 'A-1', code: 'Alpha', q: 'a' }];
assert.deepStrictEqual(rank.codeGroups(cases, pools)[0].rows.map((r) => r.y), [true, false]);

const file = path.join(os.tmpdir(), `cases-${process.pid}.json`);
try {
  fs.writeFileSync(file, JSON.stringify([{ id: 'A-1', half: 'tune' }, { id: 'B-1', half: 'check' }, { id: 'C-1' }]));
  assert.deepStrictEqual(loadCases(file, { half: 'tune' }).map((c) => c.id), ['A-1', 'C-1']);
} finally { fs.rmSync(file, { force: true }); }

const held = [{ id: 'A-1', q: 'held' }];
const mistake = { c: { id: 'mistake' }, rows: [{ n: 'mistake', f: [1], y: true }], area: null, mistake: true };
const ordinary = { c: { id: 'A-2' }, rows: [{ n: 'ordinary', f: [0], y: true }], area: 'A' };
const groups = [mistake, ordinary];
const heldFold = rank.foldRows(groups, 'A', { sim: () => 0, heldCases: held });
assert(heldFold.includes(mistake));
assert(!heldFold.includes(ordinary));
assert(!rank.foldRows([mistake], 'A', { sim: (a, b) => a === 'mistake' && b === held[0] ? 0.95 : 0, heldCases: held }).includes(mistake));
const areaGroups = [{ area: 'A', rows: [] }, { area: 'B', rows: [] }, { mistake: true, area: 'A', rows: [] }, { mistake: true, area: 'B', rows: [] }, { mistake: true, area: null, rows: [] }];
assert.deepStrictEqual(rank.foldRows(areaGroups, 'A'), [areaGroups[1], areaGroups[3], areaGroups[4]]);

const weighted = [{ rows: [{ f: [1], y: true }, { f: [0], y: false }], weight: 0.5 }];
const halfWeight = rank.train(weighted, 0, 1, { rowW: true });
const fullWeight = rank.train([{ ...weighted[0], weight: 1 }], 0, 1, { rowW: true });
assert.notDeepStrictEqual(halfWeight, fullWeight);
assert.deepStrictEqual(rank.train(weighted, 0, 5, { rowW: true }), rank.train(weighted, 0, 5, { rowW: true }));
const opposite = [{ rows: [{ f: [1], y: true }, { f: [0], y: false }] }, { mistake: true, weight: 0.5, rows: [{ f: [1], y: false }, { f: [0], y: true }] }];
assert.notDeepStrictEqual(rank.train(opposite, 0, 200, { rowW: true }), rank.train(opposite, 0, 200));
// a code group counts as a hit only when a right class is among the first 6 by score (the live map shows at most 6)
const deep = rank.codeGroups([{ id: 'A-1', code: '^Right$', q: 'a' }], [Array.from({ length: 10 }, (_, i) => ({ label: i === 7 ? 'Right' : 'Other' + i, file: 'x.js', g: [10 - i] }))])[0];
assert.strictEqual(rank.hit(deep, [1]), false);
assert.strictEqual(rank.hit(deep, [-1]), true);
console.log('ALL PASSED');
