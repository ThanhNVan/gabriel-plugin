'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const { replay, resolveTargets, copyData, makeLinksLearner, LEARNERS } = require('../eval/replay.js');

(async () => {
  const log = [];
  const learner = {
    async init() { log.push('init'); },
    async teach(ctx, c) { log.push('teach:' + c.id); },
    async refresh() { log.push('refresh'); },
  };
  await replay(
    [{ id: 'A-1', q: 'a' }, { id: 'A-2', q: 'b' }, { id: 'N-1', q: 'n', none: true }],
    {
      learners: [learner],
      searchCase: async (c) => { log.push('search:' + c.id); return { res: null, res0: null }; },
      judge: (c) => c.none ? 'OK' : 'FAIL',
      judgeRendered: (c) => c.none ? 'OK' : 'FAIL',
      refreshEvery: 1,
    },
  );
  assert.deepEqual(log, ['init', 'search:A-1', 'teach:A-1', 'refresh', 'search:A-2', 'teach:A-2', 'refresh', 'search:N-1']);

  const learned = new Set();
  const lessonResult = await replay(
    [{ id: 'A-1' }, { id: 'A-2' }],
    {
      learners: [{ async teach(ctx, c) { learned.add(c.id); } }],
      searchCase: async () => ({ res: { learned: [...learned] }, res0: null }),
      judge: (c, res) => res.learned.includes('A-1') ? 'OK' : 'FAIL',
      judgeRendered: () => 'FAIL',
      refreshEvery: 1,
    },
  );
  assert.equal(lessonResult.rows[0].status, 'FAIL');
  assert.equal(lessonResult.rows[1].status, 'OK');

  const countResult = await replay(
    [{ id: '1' }, { id: '2' }, { id: '3' }, { id: '4', none: true }],
    {
      searchCase: async () => ({ res: null, res0: null }),
      judge: (c) => ({ 1: 'OK', 2: 'DOC', 3: 'FAIL', 4: 'OK' })[c.id],
      judgeRendered: () => 'FAIL',
    },
  );
  assert.equal(countResult.strict, 1);
  assert.equal(countResult.rightDoc, 2);
  assert.equal(countResult.quiet, 1);
  assert.equal(countResult.curve.length, 1);
  const scoped = await replay([{ id: 'k', known: true }, { id: 'o', project: 'other' }, { id: 'm' }], { searchCase: async () => ({}), judge: () => 'OK', judgeRendered: () => 'OK', ctx: { DEFAULT: 'mine' } });
  assert.equal(scoped.strict, 1, 'known cases and cases of another project are not counted, as in eval-map.js');

  const nodes = [
    { key: 'd|1', kind: 'doc', file: 'docs/W01-a.md', section: 'Intro > Save' },
    { key: 'd|2', kind: 'doc', file: 'docs/W02.md', section: 'X' },
    { key: 'c|9', kind: 'code', label: 'OrderHandler', file: 'a.cs' },
  ];
  assert.deepEqual(resolveTargets(nodes, { doc: 'W01', sec: 'save', code: '^orderhandler$' }), { doc: ['d|1'], code: ['c|9'] });
  assert.deepEqual(resolveTargets(nodes, { none: true, doc: 'W01' }), { doc: [], code: [] });

  assert.equal(typeof LEARNERS.links, 'function');
  const calls = [];
  const links = makeLinksLearner({
    mk: {
      format(res) { res.printed = ['map']; return 'map'; },
      remember(home, session, res, now, extra) { calls.push(['remember', session, res, now, extra]); },
      touched(home, session, file, options) { calls.push(['touched', session, file, options]); },
    },
    nodes: [
      { key: 'c|1', kind: 'code', label: 'OrderHandler', file: 'src/A.cs' },
      { key: 'c|2', kind: 'code', label: 'Other', file: 'src/B.cs' },
    ],
    now: () => 123,
  });
  const result = { project: 'p', seedKeys: [['d|9', 1]], docs: [], code: [] };
  await links.teach({ DEFAULT: 'p' }, { id: 'X-1', q: 'save order', code: '^OrderHandler$' }, result);
  assert.equal(calls[0][0], 'remember');
  assert.equal(calls[0][1], 'replay-X-1');
  assert.equal(calls[0][4].prompt, 'save order');
  assert.equal(calls[0][4].project, 'p');
  assert.deepEqual(calls.filter((x) => x[0] === 'touched').map((x) => x.slice(1, 3)), [['replay-X-1', 'src/A.cs']]);
  calls.length = 0;
  await links.teach({ DEFAULT: 'p' }, { id: 'X-2', q: 'missing', code: '^Missing$' }, result);
  assert.deepEqual(calls, []);

  const src = fs.mkdtempSync(path.join(os.tmpdir(), 'replay-test-'));
  const dst = fs.mkdtempSync(path.join(os.tmpdir(), 'replay-test-'));
  try {
    const put = (rel, data) => {
      const file = path.join(src, rel);
      fs.mkdirSync(path.dirname(file), { recursive: true });
      fs.writeFileSync(file, data);
    };
    put('projects.json', '{"alpha":true}');
    put('mk.db', Buffer.from([0, 1, 2]));
    put('dq.alpha.bin', 'alpha');
    put('dq.beta.bin', 'beta');
    put('private/alpha/rank.json', '{"rank":1}');
    put('private/beta/x.json', '{"x":1}');
    put('models/m.txt', 'model');
    const sourceFiles = [];
    const walk = (dir) => {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const file = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(file);
        else sourceFiles.push(file);
      }
    };
    walk(src);
    const hashes = new Map(sourceFiles.map((file) => [file, crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex')]));
    copyData(src, dst, 'alpha');
    for (const rel of ['projects.json', 'mk.db', 'dq.alpha.bin', 'sets/alpha/rank.json', 'models/m.txt']) {   // the source uses the old private/ name; the copy uses sets/
      assert.equal(fs.readFileSync(path.join(dst, rel), 'utf8'), rel === 'mk.db' ? '\u0000\u0001\u0002' : rel === 'models/m.txt' ? 'model' : rel === 'projects.json' ? '{"alpha":true}' : rel === 'dq.alpha.bin' ? 'alpha' : '{"rank":1}');
    }
    assert.equal(fs.existsSync(path.join(dst, 'dq.beta.bin')), false);
    assert.equal(fs.existsSync(path.join(dst, 'sets/beta')), false);
    for (const [file, hash] of hashes) {
      assert.equal(crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'), hash);
    }
  } finally {
    fs.rmSync(src, { recursive: true, force: true });
    fs.rmSync(dst, { recursive: true, force: true });
  }
  console.log('ALL PASSED');
})().catch((e) => {
  console.log('FAILED: ' + e.message);
  process.exitCode = 1;
});
