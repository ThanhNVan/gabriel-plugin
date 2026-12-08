import assert from 'node:assert/strict';
import { mineSynonyms, type MineSource } from '../src/map/mine-synonyms.ts';

const cw = new Set(['gadget', 'gadgets', 'widget', 'dry', 'berth', 'gizmo', 'sprocket', 'part', 'bin']);
const df = (w: string) => w === 'common' ? 0.2 : 0.01;
const sources: MineSource[] = [
  { kind: 'heading', text: 'GadgetParts: bulk onboarding of a widget' },
  { kind: 'table', text: '| **Yard stay** | A planned stay | `DryBerthAggr` |' },
  { kind: 'paren', text: 'a GizmoLog (change history) is kept' },
  { kind: 'xmldoc', label: 'SprocketController', text: 'Serves the cog catalog.' },
  { kind: 'route', label: 'PartBinComponent', text: 'spare storage' },
  { kind: 'heading', text: 'Notes: data list' },
  { kind: 'heading', text: 'GadgetParts: common onboarding' },
];
// noise from real docs: a plain heading word and dates/hashes form no group
assert.equal(mineSynonyms([{ kind: 'heading', text: 'Gadget 2026-09-18: dead wiring 156c9770a' }, { kind: 'paren', text: 'a GizmoLog (2026-11-28 dto.gizmoid)' }], cw, df).length, 0);
const groups = mineSynonyms(sources, cw, df);
const has = (...terms: string[]) => groups.some((g) => terms.every((w) => g.includes(w)));
assert.ok(has('gadget', 'onboarding'));
assert.ok(has('yard', 'berth'));
assert.ok(has('gizmo', 'history'));
assert.ok(has('sprocket', 'cog'));
assert.ok(!groups.some((g) => g.includes('sprocket') && g.includes('controller')));
assert.ok(has('bin', 'spare'));
const notes = sources[5];
assert.ok(notes);
assert.equal(mineSynonyms([notes], cw, df).length, 0);
assert.ok(!groups.some((g) => g.includes('common')));
assert.equal(groups.filter((g) => g.includes('gadget') || g.includes('gadgets')).length, 1);
assert.ok(groups.every((g) => g.length >= 2 && g.length <= 8));
assert.deepEqual(mineSynonyms(sources, cw, df), groups);
console.log('ALL PASSED');
