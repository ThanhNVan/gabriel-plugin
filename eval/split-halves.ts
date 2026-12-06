// Split eval cases into tune and check halves.
// Keep each area balanced and preserve existing halves.
import crypto from 'node:crypto';
import fs from 'node:fs';
import { errMessage } from '../src/types/json.ts';

type HalfCase = { id: string; half?: string };

function hash(id: string) { return crypto.createHash('sha1').update(id).digest('hex'); }
function assignHalf(id: string) { return parseInt(hash(id).slice(0, 2), 16) % 2 === 0 ? 'tune' : 'check'; }
function areaOf(id: string) { return id.replace(/[-_\s]*\d+$/, ''); }

function splitCases<T extends HalfCase>(cases: T[]): T[] {
  const result = cases.map((item) => ({ ...item }));
  const areas = new Map<string, T[]>();
  result.forEach((item) => {
    const area = areaOf(item.id), list = areas.get(area) ?? [];
    list.push(item);
    areas.set(area, list);
  });
  for (const items of areas.values()) {
    items.sort((a, b) => hash(a.id).localeCompare(hash(b.id)) || a.id.localeCompare(b.id));
    items.forEach((item, index) => {
      if (!Object.hasOwn(item, 'half')) item.half = index % 2 === 0 ? 'tune' : 'check';
    });
  }
  return result;
}

function main(args: string[]) {
  if (args.length !== 2 || !['--dry-run', '--write'].includes(args[1] ?? '')) {
    console.error('Usage: node eval/split-halves.ts <cases.json> --dry-run | --write');
    return 2;
  }
  const [file = '', flag] = args;
  const cases = splitCases(JSON.parse(fs.readFileSync(file, 'utf8')) as HalfCase[]);
  const areas = new Map<string, { tune: number; check: number }>();
  const halves = { tune: new Set<string>(), check: new Set<string>() };
  for (const item of cases) {
    const area = areaOf(item.id);
    const counts = areas.get(area) ?? { tune: 0, check: 0 };
    areas.set(area, counts);
    if (item.half === 'tune' || item.half === 'check') {
      counts[item.half]++;
      halves[item.half].add(item.id);
    }
  }
  for (const [area, counts] of [...areas].sort(([a], [b]) => a.localeCompare(b))) {
    console.log(`${area} tune ${counts.tune} check ${counts.check}`);
  }
  console.log(`intersection ${[...halves.tune].filter((id) => halves.check.has(id)).length}`);
  console.log(`total ${cases.length}`);
  if (flag === '--write') {
    const now = new Date();
    const pad = (n: number) => String(n).padStart(2, '0');
    const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    fs.copyFileSync(file, `${file}.bak-${stamp}`, fs.constants.COPYFILE_EXCL);
    fs.writeFileSync(file, `${JSON.stringify(cases, null, 2)}\n`);
  }
  return 0;
}

export { assignHalf, splitCases };
if (import.meta.main) {
  try { process.exitCode = main(process.argv.slice(2)); }
  catch (error) { console.error(errMessage(error)); process.exitCode = 1; }
}
