import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadCases } from '../eval/cases.ts';
import * as rank from '../src/learn/train-rank.ts';
import type { PoolItem } from '../src/map/search-code.ts';

type QGroup = Parameters<typeof rank.train>[0][number];
const item = (label: string, file: string, g: number[]): PoolItem => ({ label, file, g, a: 0, source: 'test', id: 0 });
// a group with only the fields that the checked code reads
const group = (o: Partial<QGroup>): QGroup => ({ c: { id: 'g', q: '' }, area: null, base: false, rows: [], ...o });

const pools = [[item('AlphaThing', 'a.js', [1]), item('BetaThing', 'b.js', [0])]];
const cases = [{ id: 'A-1', code: 'Alpha', q: 'a' }];
assert.deepStrictEqual(rank.codeGroups(cases, pools)[0]?.rows.map((r) => r.y), [true, false]);

const file = path.join(os.tmpdir(), `cases-${String(process.pid)}.json`);
try {
  fs.writeFileSync(file, JSON.stringify([{ id: 'A-1', half: 'tune' }, { id: 'B-1', half: 'check' }, { id: 'C-1' }]));
  assert.deepStrictEqual((loadCases(file, { half: 'tune' }) as { id: string }[]).map((c) => c.id), ['A-1', 'C-1']);
} finally { fs.rmSync(file, { force: true }); }

const held = [{ id: 'A-1', q: 'held' }];
const mistake = group({ c: { id: 'mistake', q: '' }, rows: [{ n: { label: 'mistake' }, f: [1], y: true }], area: null, mistake: true });
const ordinary = group({ c: { id: 'A-2', q: '' }, rows: [{ n: { label: 'ordinary' }, f: [0], y: true }], area: 'A' });
const groups = [mistake, ordinary];
const heldFold = rank.foldRows(groups, 'A', { sim: () => 0, heldCases: held });
assert(heldFold.includes(mistake));
assert(!heldFold.includes(ordinary));
assert(!rank.foldRows([mistake], 'A', { sim: (a, b) => a.label === 'mistake' && b === held[0] ? 0.95 : 0, heldCases: held }).includes(mistake));
const areaGroups = [group({ area: 'A' }), group({ area: 'B' }), group({ mistake: true, area: 'A' }), group({ mistake: true, area: 'B' }), group({ mistake: true, area: null })];
assert.deepStrictEqual(rank.foldRows(areaGroups, 'A'), [areaGroups[1], areaGroups[3], areaGroups[4]]);

const weighted = [group({ rows: [{ n: {}, f: [1], y: true }, { n: {}, f: [0], y: false }], weight: 0.5 })];
const halfWeight = rank.train(weighted, 0, 1, { rowW: true });
const fullWeight = rank.train(weighted.map((g) => ({ ...g, weight: 1 })), 0, 1, { rowW: true });
assert.notDeepStrictEqual(halfWeight, fullWeight);
assert.deepStrictEqual(rank.train(weighted, 0, 5, { rowW: true }), rank.train(weighted, 0, 5, { rowW: true }));
const opposite = [group({ rows: [{ n: {}, f: [1], y: true }, { n: {}, f: [0], y: false }] }), group({ mistake: true, weight: 0.5, rows: [{ n: {}, f: [1], y: false }, { n: {}, f: [0], y: true }] })];
assert.notDeepStrictEqual(rank.train(opposite, 0, 200, { rowW: true }), rank.train(opposite, 0, 200));
// a code group counts as a hit only when a right class is among the first 8 by score (the live map shows at most 8, MAX_CODE)
const deep = rank.codeGroups([{ id: 'A-1', code: '^Right$', q: 'a' }], [Array.from({ length: 10 }, (_, i) => item(i === 8 ?'Right' : 'Other' + String(i), 'x.js', [10 - i]))])[0];
assert.ok(deep, 'one code group');
assert.strictEqual(rank.hit(deep, [1]), false);
assert.strictEqual(rank.hit(deep, [-1]), true);
console.log('ALL PASSED');
