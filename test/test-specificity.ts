import assert from 'node:assert/strict';
import { specificity } from '../src/map/mk.ts';
// df per word: [project sections, general sections]; project has 100 sections, general 10000.
const df: Partial<Record<string, [number, number]>> = { vessel: [20, 1], master: [5, 2000], none: [0, 50] };
const of = (w: string) => df[w] ?? [0, 0] as [number, number];
assert.ok(specificity(['vessel'], of, 100, 10000) > 5);         // a project word scores high
assert.equal(specificity(['master'], of, 100, 10000), 0);        // a common dev word adds nothing
assert.equal(specificity(['none', 'unknown'], of, 100, 10000), 0); // words not in the project add nothing
assert.equal(specificity([], of, 100, 10000), 0);
console.log('ALL PASSED');
