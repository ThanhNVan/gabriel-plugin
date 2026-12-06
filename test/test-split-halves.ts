import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { assignHalf, splitCases } from '../eval/split-halves.ts';
const script = path.resolve(import.meta.dirname, '../eval/split-halves.ts');
const base = fs.mkdtempSync(path.join(os.tmpdir(), 'split halves '));

try {
  assert.equal(assignHalf('WF-02'), assignHalf('WF-02'));
  const cases: (Record<string, unknown> & { id: string })[] = ['WF', 'CODE'].flatMap((area) => Array.from({ length: 10 }, (_, i) => ({
    id: `${area}-${String(i + 1).padStart(2, '0')}`, question: `Question ${i}`, extra: i
  })));
  cases.push({ id: 'NOISE-01', none: true }, { id: 'NOISE-02', none: true });
  const original = structuredClone(cases);
  const split = splitCases(cases);
  assert.deepEqual(cases, original);
  split.forEach((item: Record<string, unknown>, i: number) => {
    const c = cases[i];
    assert.ok(c);
    assert.notStrictEqual(item, c);
    for (const [key, value] of Object.entries(c)) assert.deepEqual(item[key], value);
  });
  for (const [area, expected] of [['WF', 5], ['CODE', 5], ['NOISE', 1]] as const) {
    const items = (split as { id: string; half?: string }[]).filter((item) => item.id.startsWith(`${area}-`));
    assert.equal(items.filter((item) => item.half === 'tune').length, expected);
    assert.equal(items.filter((item) => item.half === 'check').length, expected);
  }
  assert.equal((splitCases([{ id: 'KEEP-01', half: 'check' }]) as { half?: string }[])[0]?.half, 'check');

  const file = path.join(base, 'cases.json');
  const contents = JSON.stringify(cases);
  fs.writeFileSync(file, contents);
  let result = spawnSync(process.execPath, [script, file, '--dry-run'], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /intersection 0/);
  assert.equal(fs.readFileSync(file, 'utf8'), contents);
  result = spawnSync(process.execPath, [script, file, '--write'], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  const backups = fs.readdirSync(base).filter((name) => name.startsWith('cases.json.bak-'));
  assert.equal(backups.length, 1);
  assert.equal(fs.readFileSync(path.join(base, backups[0] ?? ''), 'utf8'), contents);
  assert.ok((JSON.parse(fs.readFileSync(file, 'utf8')) as { half: string }[]).every((item) => ['tune', 'check'].includes(item.half)));
  console.log('ALL PASSED');
} finally {
  fs.rmSync(base, { recursive: true, force: true });
}
