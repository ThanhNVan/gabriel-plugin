'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const paths = require('../src/core/paths.js');
const manifest = require('../src/core/manifest.js');
// Parse the command line into flags and positional arguments.
function parse(argv) {
  const opts = { positional: [], force: false, dryRun: false };
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--force') opts.force = true;
    else if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--undo') opts.undo = argv[++i];
    else if (['--home', '--repo', '--skills-dir', '--templates'].includes(arg)) opts[arg.slice(2)] = argv[++i];
    else if (arg.startsWith('--')) throw new Error('usage error: unknown option ' + arg);
    else opts.positional.push(arg);
  }
  return opts;
}
// Replace supported template tokens with normalized values.
function fill(source, values) { return source.replace(/{{(name|repo|docsHome)}}/g, (_, key) => values[key]); }
// Print one undo result row.
function printUndo(result) {
  for (const file of result.deleted) console.log(`deleted ${file}`);
  for (const item of result.kept) console.log(`kept (${item.why}) ${item.path}`);
  console.log(`undo: ${result.deleted.length} deleted, ${result.kept.length} kept`);
}
// Run the skill generator CLI.
function main(argv) {
  let opts;
  try { opts = parse(argv); } catch (error) { console.error(error.message); return 2; }
  if (opts.undo) {
    if (opts.positional.length || !opts.undo) { console.error('usage: node tools/make-project-skills.js --undo <docs home>'); return 2; }
    const file = path.join(path.resolve(opts.undo), '.gabriel-manifest.json');
    if (!fs.existsSync(file)) { console.error('manifest missing: ' + file); return 1; }
    try { printUndo(manifest.undo(opts.undo, {})); return 0; } catch (error) { console.error(error.message); return 1; }
  }
  const [name] = opts.positional;
  if (!name || opts.positional.length !== 1 || !opts.home || !opts.repo) { console.error('usage: node tools/make-project-skills.js <name> --home <docs home> --repo <code folder> [--skills-dir <dir>] [--templates <dir>] [--force] [--dry-run]'); return 2; }
  try { paths.checkName(name); } catch (error) { console.error(error.message); return 1; }
  const home = path.resolve(opts.home); const repo = path.resolve(opts.repo);
  const skillsDir = path.resolve(opts['skills-dir'] || path.join(os.homedir(), '.claude', 'skills'));
  const templatesDir = path.resolve(opts.templates || path.join(paths.pluginRoot(), 'templates', 'full-project', 'skills'));
  if (!fs.existsSync(templatesDir) || !fs.statSync(templatesDir).isDirectory()) { console.error('bad template directory: ' + templatesDir); return 1; }
  let skills;
  try {
    skills = fs.readdirSync(templatesDir, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => ({ kind: entry.name, source: path.join(templatesDir, entry.name, 'SKILL.md') })).filter((entry) => fs.existsSync(entry.source)).map((entry) => {
      const target = path.join(skillsDir, `${name}-${entry.kind}`, 'SKILL.md');
      const content = fill(fs.readFileSync(entry.source, 'utf8'), { name, repo: repo.replace(/\\/g, '/'), docsHome: home.replace(/\\/g, '/') });
      if (/{{[^}]+}}/.test(content)) throw new Error('unknown template placeholder: ' + entry.source);
      return { target, content };
    });
  } catch (error) { console.error(error.message); return 1; }
  const existingManifest = path.join(home, '.gabriel-manifest.json');
  const collisions = skills.filter(({ target }) => fs.existsSync(target) && !(fs.existsSync(existingManifest) && manifest.owns(home, target)) && !opts.force);
  for (const item of collisions) console.error('collision: ' + item.target);
  if (collisions.length) return 1;
  if (opts.dryRun) { for (const item of skills) console.log('would write ' + item.target); return 0; }
  try {
    manifest.open(home, { project: name, repo });
    for (const item of skills) {
      if (opts.force && fs.existsSync(item.target) && !manifest.owns(home, item.target)) {
        let backup = `${item.target}.bak`;
        for (let n = 2; fs.existsSync(backup); n++) backup = `${item.target}.bak${n}`;
        fs.copyFileSync(item.target, backup);
        manifest.add(home, { kind: 'file', path: backup, owner: 'shared' });
      }
      fs.mkdirSync(path.dirname(item.target), { recursive: true }); fs.writeFileSync(item.target, item.content);
      manifest.add(home, { kind: 'file', path: item.target, owner: 'owned' }); console.log('wrote ' + item.target);
    }
    console.log(`skills: ${skills.length} written`); return 0;
  } catch (error) { console.error(error.message); return 1; }
}
if (require.main === module) process.exitCode = main(process.argv.slice(2));
module.exports = { main };
