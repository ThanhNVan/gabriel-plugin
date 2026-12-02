'use strict';
const assert = require('node:assert/strict');
const { trimByScore, rerankCode, rerankMap } = require('../src/learn/rerank.js');

async function main() {
  const items = [{ rs: 3 }, { rs: 1 }, { rs: -2 }];
  assert.deepEqual(trimByScore(items, { floor: 0, gap: Infinity }), items.slice(0, 2));
  assert.deepEqual(items, [{ rs: 3 }, { rs: 1 }, { rs: -2 }]);
  const gap = [{ rs: 5 }, { rs: 4.8 }, { rs: 1 }];
  assert.deepEqual(trimByScore(gap, { floor: -Infinity, gap: 2 }), gap.slice(0, 2));
  assert.deepEqual(trimByScore([{ rs: 2 }], { floor: 0, gap: Infinity }), [{ rs: 2 }]);
  const noScore = { n: 'chain' };
  assert.deepEqual(trimByScore([{ rs: -1 }, noScore], { floor: 0, gap: Infinity }), [noScore]);

  const res = { docs: [{ n: { label: 'doc' } }], code: [{ n: { label: 'one', file: 'one.js' } }], pool: [{ label: 'one', file: 'one.js' }, { label: 'two', file: 'two.js' }] };
  assert.strictEqual(await rerankMap(res, 'q', null, 30000), res);
  assert.strictEqual(await rerankMap(res, 'q', async () => { throw new Error('failure'); }, 30000), res);
  const result = await rerankCode(res, 'q', async () => [1, 3]);
  assert.deepEqual(result.docs, res.docs);
  assert.deepEqual(result.code.map((item) => item.rs), [3, 1]);
  console.log('ALL PASSED');
}
main().catch((error) => { console.error(error); process.exitCode = 1; });
