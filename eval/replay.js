'use strict';

const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const crypto = require('node:crypto');
const { spawnSync } = require('node:child_process');

const LEARNERS = {};

function makeLinksLearner({ mk = require('../src/map/mk.js'), home = require('../src/core/rules.js').homeDir(), nodes = null, now = () => Date.now() } = {}) {
  let loadedNodes = nodes;
  return {
    init(ctx) {
      if (loadedNodes !== null) return;
      const { DatabaseSync } = require('node:sqlite');
      const db = new DatabaseSync(mk.dbFile(home), { readOnly: true });
      try { loadedNodes = db.prepare('SELECT key, kind, label, file, section FROM nodes WHERE project = ?').all(ctx.DEFAULT); }
      finally { db.close(); }
    },
    teach(ctx, c, res) {
      const targets = resolveTargets(loadedNodes, c);
      const files = [...new Set(targets.code.map((key) => (loadedNodes || []).find((n) => n.key === key)?.file).filter(Boolean))].slice(0, 5);   // a broad code regex can match many files: teach the first 5
      if (!files.length) return;
      const sid = 'replay-' + c.id;
      if (res) mk.format(res);   // format() sets res.printed: what the map really showed
      const printed = res ? res.printed || [] : [];
      mk.remember(home, sid, res, now(), { prompt: c.q, printed, project: ctx.DEFAULT });
      for (const file of files) mk.touched(home, sid, file, { now: now() });
    },
  };
}
LEARNERS.links = () => makeLinksLearner();
// memory: the same lesson (touched() records the mistake), then refresh rebuilds the memory index from the mistakes table
function makeMemoryLearner({ home = require('../src/core/rules.js').homeDir(), minN = 1, embed } = {}) {
  const links = makeLinksLearner({ home });
  const rebuild = (ctx) => require('../src/learn/memory.js').buildMemory(home, ctx.DEFAULT, { minN, embed: embed || ctx.embed || undefined });
  return { init: async (ctx) => { links.init(ctx); await rebuild(ctx); }, teach: (ctx, c, res) => links.teach(ctx, c, res), refresh: rebuild };
}
LEARNERS.memory = (o) => makeMemoryLearner(o);
function makeDqLearner({ home = require('../src/core/rules.js').homeDir(), minN = 2, embed } = {}) {
  const links = makeLinksLearner({ home });
  const rebuild = (ctx) => require('../src/map/dq.js').learnDq(home, ctx.DEFAULT, { minN, embed: embed || ctx.embed || undefined });
  return { init: async (ctx) => { links.init(ctx); await rebuild(ctx); }, teach: (ctx, c, res) => links.teach(ctx, c, res), refresh: rebuild };
}
LEARNERS.dq = (o) => makeDqLearner(o);

// Prequential replay: each case is searched and judged first, then (only when it missed) the learners get its lesson.
// So case k never sees its own lesson. Learners refresh after every `refreshEvery` lessons.
async function replay(cases, { learners = [], searchCase, judge, judgeRendered, refreshEvery = 25, ctx = {} } = {}) {
  const call = async (name, ...a) => { for (const l of learners) if (l && typeof l[name] === 'function') await l[name](ctx, ...a); };
  await call('init');
  const rows = [], curve = [];
  let strict = 0, rightDoc = 0, rendered = 0, quiet = 0, quietTotal = 0, lessons = 0, block = 0, total = 0;
  for (let i = 0; i < cases.length; i++) {
    const c = cases[i];
    if (c.known) continue;   // listed near misses: eval-map.js does not count them either
    const mine = !c.project || !ctx.DEFAULT || c.project === ctx.DEFAULT;   // the headline numbers are the project under test only
    const { res = null, res0 = null } = (await searchCase(c, ctx)) || {};
    const status = judge(c, res), shown = judgeRendered(c, res, res0);
    rows.push({ id: c.id, status, rendered: shown });
    if (c.none) { quietTotal++; if (status === 'OK') quiet++; } else if (mine) {
      total++;
      if (status === 'OK') { strict++; block++; }
      if (status === 'OK' || status === 'DOC') rightDoc++;
      if (shown === 'OK') rendered++;
    }
    if ((i + 1) % 50 === 0 || i === cases.length - 1) { curve.push(block); block = 0; }   // strict count per block of 50 cases
    if (!c.none && (status === 'DOC' || status === 'FAIL')) {
      await call('teach', c, res);
      if (refreshEvery > 0 && ++lessons % refreshEvery === 0) await call('refresh');
    }
    if ((i + 1) % 25 === 0) console.log(`progress ${i + 1}/${cases.length} (${Math.round((100 * (i + 1)) / cases.length)}%)`);
  }
  return { rows, strict, rightDoc, rendered, quiet, quietTotal, total, curve };
}
function resolveTargets(nodes, c) {
  if (c.none) return { doc: [], code: [] };
  const matches = (value, pattern) => {
    if (!pattern) return false;
    try { return new RegExp(pattern, 'i').test(String(value || '')); } catch { return false; }
  };
  return {
    doc: (nodes || []).filter((n) => n.kind === 'doc' && matches(n.file, c.doc) && (!c.sec || matches(n.section, c.sec))).map((n) => n.key),
    code: (nodes || []).filter((n) => n.kind === 'code' && matches(n.label, c.code)).map((n) => n.key),
  };
}

function copyData(srcDir, dstDir, project) {
  const copied = [];
  const copyFile = (src, dst) => {
    if (!fs.existsSync(src) || !fs.statSync(src).isFile()) return;
    fs.mkdirSync(path.dirname(dst), { recursive: true });
    if (path.basename(src) === 'mk.db') {
      try {
        const { DatabaseSync } = require('node:sqlite');
        const quoted = dst.replace(/\\/g, '/').replace(/'/g, "''");
        const db = new DatabaseSync(src, { readOnly: true });
        try { db.exec(`VACUUM INTO '${quoted}'`); } finally { db.close(); }
      } catch { fs.copyFileSync(src, dst); }
    } else fs.copyFileSync(src, dst);
    copied.push(src);
  };
  for (const name of ['projects.json', 'mk.db']) copyFile(path.join(srcDir, name), path.join(dstDir, name));
  for (const name of fs.readdirSync(srcDir)) if (new RegExp(`^(dq|dqc)\\.${project.replace(/[.*+?^${}()|[\\]\\]/g, '\\$&')}\\.`).test(name)) copyFile(path.join(srcDir, name), path.join(dstDir, name));
  const sets = path.join(srcDir, 'sets', project), old = path.join(srcDir, 'private', project);
  const priv = fs.existsSync(sets) ? sets : old;
  if (fs.existsSync(priv)) { fs.cpSync(priv, path.join(dstDir, 'sets', project), { recursive: true }); copied.push(priv); }
  const models = path.join(srcDir, 'models');
  if (fs.existsSync(models)) { fs.symlinkSync(models, path.join(dstDir, 'models'), 'junction'); copied.push(models); }
  return copied;
}

module.exports = { replay, resolveTargets, copyData, LEARNERS, makeLinksLearner, makeMemoryLearner, makeDqLearner };

if (require.main === module) {
  (async () => {
    const args = process.argv.slice(2), has = (x) => args.includes(x), opt = (x) => { const i = args.indexOf(x); return i < 0 ? null : args[i + 1]; };
    if (!has('--child')) {
      const project = opt('--project') || require('../src/map/mk.js').defaultProject();
      const src = require('../src/core/paths.js').dataDir();
      const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gabriel-replay-'));
      const files = copyData(src, tmp, project);
      const hash = (file) => crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
      const before = new Map(files.filter((f) => fs.statSync(f).isFile()).map((f) => [f, hash(f)]));
      for (const [file, digest] of before) console.log(`${digest} ${file}`);
      const childArgs = args.concat('--child');
      const child = spawnSync(process.execPath, [__filename, ...childArgs], { env: { ...process.env, GABRIEL_DATA: tmp }, stdio: 'inherit' });
      let changed = false;
      for (const [file, digest] of before) if (hash(file) !== digest) { console.error(`REAL DATA CHANGED: ${file}`); changed = true; }
      if (!has('--keep')) fs.rmSync(tmp, { recursive: true, force: true });
      process.exitCode = changed ? 2 : (child.status == null ? 1 : child.status);
      return;
    }
    const project = opt('--project') || require('../src/map/mk.js').defaultProject();
    const evalMap = require('./eval-map.js');
    const casesFile = opt('--cases');
    const cases = require('./cases.js').loadCases(casesFile, { set: opt('--set'), half: opt('--half') });
    const embed = has('--no-meaning') ? null : await require('../src/core/embed.js').getEmbedder(false);
    let rr = null, scorer = null;
    if (has('--rerank')) { rr = require('../src/learn/rerank.js'); scorer = await rr.getReranker(); }
    const learnerNames = (opt('--learners') || '').split(',').filter(Boolean), learners = [];
    if (learnerNames.includes('links') && !has('--learn')) console.error('note: links needs --learn to have an effect');
    for (const name of learnerNames) {
      if (!LEARNERS[name]) { console.error(`unknown learner: ${name}`); process.exitCode = 1; return; }
      learners.push(LEARNERS[name]({ minN: Number(opt('--memory-min-n') || 1) }));
    }
    const refreshEvery = Number(opt('--refresh') || 25);
    const rankOpt = {};   // memory grid: passed into search() options
    if (opt('--memory-sim')) rankOpt.memorySim = Number(opt('--memory-sim'));
    if (opt('--memory-w')) rankOpt.memoryW = Number(opt('--memory-w'));
    const result = await replay(cases, { learners, refreshEvery, ctx: { DEFAULT: project, embed, rr, scorer },
      searchCase: (c) => evalMap.searchCase(c, { DEFAULT: project, embed, rr, scorer, route: has('--route'), sessionGate: has('--session-gate'), cwd: opt('--cwd') || '', learn: has('--learn'), rankOpt }),
      judge: evalMap.judge, judgeRendered: evalMap.judgeRendered });
    if (opt('--json')) fs.writeFileSync(opt('--json'), JSON.stringify(result.rows, null, 2) + '\n');
    console.log(`replay strict ${result.strict}/${result.total} right doc or code ${result.rightDoc}/${result.total} rendered ${result.rendered}/${result.total} quiet ${result.quiet}/${result.quietTotal} curve ${result.curve.join(',')}`);
  })().catch((e) => { console.error(e.stack || e); process.exitCode = 1; });
}
