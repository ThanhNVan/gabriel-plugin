// overlap(): a candidate too close to a test question is reported; a far one is not. Fake embedder: no model needed.
import assert from 'node:assert';
import { overlap } from '../tools/check-question-overlap.ts';

const vec: Record<string, number[]> = { a: [1, 0], 'a copy': [0.99, 0.05], far: [0, 1] };
const embed = (texts: string[]) => Promise.resolve(texts.map((t) => vec[t] ?? [0, 0]));

const hits = await overlap(['a copy', 'far'], ['a'], embed, 0.9);
assert.deepStrictEqual(hits.map((h) => h.i), [0], 'only the near copy is reported');
const [hit] = hits;
assert.ok(hit);
assert.strictEqual(hit.j, 0);
assert.ok(hit.sim > 0.9);
assert.deepStrictEqual(await overlap(['far'], ['a'], embed, 0.9), [], 'a far question passes');
console.log('ALL PASSED');
