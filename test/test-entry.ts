import assert from 'node:assert';
import fs from 'node:fs';
import * as entry from '../src/core/entry.ts';
for (const [name, file] of Object.entries(entry.PATHS)) assert.ok(fs.existsSync(file), `${name}: ${file} must exist`);
assert.match(entry.nodeCommand('brain', ['hook']), /brain\.ts" hook$/);
console.log('ALL PASSED');
