// Tests for the sqlite row readers in src/types/db.ts: numbers (and bigint in the safe range), text, null text, blobs, a missing row.
import assert from 'node:assert/strict';
import { num, str, strOrNull, blob, rowOrNull } from '../src/types/db.ts';

assert.equal(num({ a: 3 }, 'a'), 3);
assert.equal(num({ a: 3n }, 'a'), 3);
assert.throws(() => num({ a: 2n ** 60n }, 'a'), /integer too large/);
assert.throws(() => num({ a: 'x' }, 'a'), /expected a number/);
assert.equal(str({ s: 'x' }, 's'), 'x');
assert.equal(strOrNull({ s: null }, 's'), null);
assert.deepEqual(blob({ v: new Uint8Array([1]) }, 'v'), new Uint8Array([1]));
assert.equal(rowOrNull(undefined), null);
console.log('ALL PASSED');
