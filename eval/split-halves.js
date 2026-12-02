// Split eval cases into tune and check halves.
// Keep each area balanced and preserve existing halves.
'use strict';

const crypto = require('node:crypto');
const fs = require('node:fs');

function hash(id) { return crypto.createHash('sha1').update(id).digest('hex'); }
function assignHalf(id) { return parseInt(hash(id).slice(0, 2), 16) % 2 === 0 ? 'tune' : 'check'; }
function areaOf(id) { return id.replace(/[-_\s]*\d+$/, ''); }

function splitCases(cases) {
  const result = cases.map((item) => ({ ...item }));
  const areas = new Map();
  result.forEach((item) => {
    const area = areaOf(item.id);
    if (!areas.has(area)) areas.set(area, []);
    areas.get(area).push(item);
  });
  for (const items of areas.values()) {
    items.sort((a, b) => hash(a.id).localeCompare(hash(b.id)) || a.id.localeCompare(b.id));
    items.forEach((item, index) => {
      if (!Object.hasOwn(item, 'half')) item.half = index % 2 === 0 ? 'tune' : 'check';
    });
  }
  return result;
}

function main(args) {
  if (args.length !== 2 || !['--dry-run', '--write'].includes(args[1])) {
    console.error('Usage: node eval/split-halves.js <cases.json> --dry-run | --write');
    return 2;
  }
  const [file, flag] = args;
  const cases = splitCases(JSON.parse(fs.readFileSync(file, 'utf8')));
  const areas = new Map();
  const halves = { tune: new Set(), check: new Set() };
  for (const item of cases) {
    const area = areaOf(item.id);
    if (!areas.has(area)) areas.set(area, { tune: 0, check: 0 });
    if (item.half === 'tune' || item.half === 'check') {
      areas.get(area)[item.half]++;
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
    const pad = (n) => String(n).padStart(2, '0');
    const stamp = `${now.getFullYear()}${pad(now.getMonth() + 1)}${pad(now.getDate())}-${pad(now.getHours())}${pad(now.getMinutes())}${pad(now.getSeconds())}`;
    fs.copyFileSync(file, `${file}.bak-${stamp}`, fs.constants.COPYFILE_EXCL);
    fs.writeFileSync(file, `${JSON.stringify(cases, null, 2)}\n`);
  }
  return 0;
}

module.exports = { assignHalf, splitCases };
if (require.main === module) {
  try { process.exitCode = main(process.argv.slice(2)); }
  catch (error) { console.error(error.message); process.exitCode = 1; }
}
