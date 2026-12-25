import assert from 'node:assert/strict';
import * as em from '../eval/eval-map.ts';
import type { EvalCase } from '../eval/cases.ts';

// The checks pass partial cases and partial results: only the fields these functions read. The cast only widens the parameter types.
type Loose<F> = F extends (c: EvalCase, res: never) => infer R ? (c: Partial<EvalCase>, res: unknown) => R : never;
const judge = em.judge as Loose<typeof em.judge>, rowExtra = em.rowExtra as Loose<typeof em.rowExtra>;
const noiseOf = em.noiseOf as Loose<typeof em.noiseOf>, whyOf = em.whyOf as Loose<typeof em.whyOf>;
const poolDumpRow = em.poolDumpRow as Loose<typeof em.poolDumpRow>;

const res = {
  docs: [
    { n: { file: 'W01-a.md', section: 'First > Detail' } },
    { n: { file: 'W07-b.md' } },
    { n: { file: 'X.md', section: 'Other' } },
  ],
  cands: Array.from({ length: 12 }, (_, i) => ({ file: `file-${i}`, sec: i ? `section-${i}` : '' })),
  code: [{ n: { label: 'Example.method()' } }],
};
const extra = rowExtra({ q: 'A question' }, res);
assert.equal(extra.q, 'A question');
assert.deepEqual(extra.shown, [
  { file: 'W01-a.md', section: 'First > Detail', rank: 1 },
  { file: 'W07-b.md', section: '', rank: 2 },
  { file: 'X.md', section: 'Other', rank: 3 },
]);
assert.deepEqual(extra.cands, res.cands.slice(0, 10).map((x) => ({ file: x.file, section: x.sec })));
assert.deepEqual(extra.codeShown, ['Example.method()']);
assert.deepEqual(rowExtra({ q: 'Empty' }, null), { q: 'Empty', shown: [], cands: [], codeShown: [] });
assert.equal(noiseOf({ doc: 'W0[1-3]' }, res), 2);
assert.equal(noiseOf({ none: true, doc: 'W01' }, res), null);
assert.equal(noiseOf({}, res), null);

const ranked = { docs: [...res.docs, { n: { file: 'other.md', section: '' } }, { n: { file: 'target.md', section: 'Right section' } }], code: [] };
assert.equal(judge({ doc: 'target', sec: 'Right section' }, ranked), 'OK');
assert.equal(judge({ doc: 'target', sec: 'Wrong section' }, ranked), 'DOC');
// notProject: only that project's block is a leak; other maps are allowed.
const notMk = { none: true, notProject: 'makillez' };
assert.equal(judge(notMk, null), 'OK');
assert.equal(judge(notMk, { project: 'tech', docs: [], code: [] }), 'OK');
assert.equal(judge(notMk, { project: 'makillez', docs: [], code: [] }), 'LEAK');
assert.equal(judge(notMk, { project: 'tech', docs: [], code: [], also: [{ project: 'makillez' }] }), 'LEAK');
assert.equal(judge({ none: true }, { project: 'tech', docs: [], code: [] }), 'LEAK');

assert.equal(typeof whyOf, 'function');
assert.equal(whyOf({ code: '^Foo$' }, { docs: [], code: [{ n: { label: 'Bar' } }], pool: [{ label: 'Bar' }, { label: 'Foo' }] }), 'code-rank');
assert.equal(whyOf({ code: '^Foo$' }, { docs: [], code: [], pool: [{ label: 'Bar' }] }), 'code-not-in-pool');
assert.equal(whyOf({ code: '^Foo$' }, null), 'code-not-in-pool');
assert.equal(whyOf({ doc: 'W01', code: '^Foo$' }, { docs: [{ n: { file: 'W01-a.md', section: 'S' } }], code: [], cands: [], pool: [{ label: 'Foo' }] }), 'code-only-miss');
assert.equal(whyOf({ doc: 'Z9' }, { docs: [], code: [], cands: [] }), 'wrong-doc');

const rowWhy = em.rowWhy as (status: 'OK' | 'FAIL', c: Partial<EvalCase>, res: unknown) => string | null;
const codeCase = { id: 'X-1', q: 'q', code: '^FooController$' };
const codeResult = { docs: [], pool: [{ label: 'FooController', file: 'src/FooController.ts', a: 1, source: 'meaning', id: 1 }], code: [] };
assert.equal(rowWhy('FAIL', codeCase, codeResult), 'code-rank');
assert.equal(rowWhy('OK', codeCase, { ...codeResult, code: [{ n: { label: 'FooController', file: 'src/FooController.ts', kind: 'code' }, a: 1 }] }), null);

// routing folder: the case's own cwd, then its project's folder, then --cwd (an esg case must not route as makillez)
const caseCwd = em.caseCwd as (c: Partial<EvalCase>, cwd: string, dirOf: (project: string) => string) => string;
const dirOf = (p: string) => p === 'esg' ? 'E:/esg-docs' : '';
assert.equal(caseCwd({ cwd: 'B' }, 'A', dirOf), 'B');
assert.equal(caseCwd({ project: 'esg' }, 'A', dirOf), 'E:/esg-docs');
assert.equal(caseCwd({ project: 'nowhere' }, 'A', dirOf), 'A');
assert.equal(caseCwd({}, 'A', dirOf), 'A');

const dump = poolDumpRow({ id: 'case', q: 'private question', code: '^Foo$', file: 'src/foo' }, { code: [], pool: [
  { label: 'Bar', file: 'src/bar', source: 'shown' },
  { label: 'Foo', file: 'src\\foo', source: 'meaning' },
  { label: 'Baz', file: 'src/baz', source: 'ranked' },
] });
assert.equal(dump.poolSize, 3);
assert.deepEqual(dump.poolSources, { shown: 1, meaning: 1, ranked: 1 });
assert.equal(dump.labelInPool, 1);
assert.equal(dump.rightFileInPool, true);
assert.equal(dump.hits.length, 1);
assert.equal(dump.hits[0]?.rank, 1);
assert.equal('q' in dump, false);
const emptyDump = poolDumpRow({ code: '^Foo$' }, { code: [] });
assert.equal(emptyDump.poolSize, 0);
assert.equal(emptyDump.labelInPool, 0);
assert.deepEqual(emptyDump.hits, []);
const noFileDump = poolDumpRow({ code: '^Foo$' }, { code: [], pool: [{ label: 'Foo', file: 'src/foo', source: 'meaning' }] });
assert.equal(noFileDump.labelInPool, 1);
assert.equal(noFileDump.rightFileInPool, null);
const gDump = poolDumpRow({ code: '^Foo$' }, { code: [{ n: { label: 'Bar' } }], pool: [
  { label: 'Bar', file: 'src/bar', source: 'shown', g: [0, 1], rs: 0.9 },
  { label: 'Foo', file: 'src/foo', source: 'meaning', g: [1, 0], rs: 0.5 },
] });
assert.deepEqual(gDump.hits[0]?.g, [1, 0]);
assert.equal(gDump.hits[0].rs, 0.5);
assert.deepEqual(gDump.lastShownG, [0, 1]);
assert.equal(emptyDump.lastShownG, null);

const { secOk } = em;
assert.equal(secOk('4. Status (`Kind`, Area)', 'Doc > 4. Status (`Kind`, Area)'), true, 'parentheses are text');
assert.equal(secOk('3. Parts [G 3.1]', 'Doc > 3. Parts [G 3.1]'), true, 'brackets are text');
assert.equal(secOk('Happy path|Edge cases', 'Doc > 11. Edge cases'), true, 'a regex label still works');
assert.equal(secOk('Edge (cases', 'Doc > Edge (cases'), true, 'an invalid regex does not throw');
assert.equal(secOk('Triggers', 'Doc > Happy path'), false);
assert.equal(judge({ doc: 'target', sec: 'Part (A)' }, { docs: [{ n: { file: 'target.md', section: 'X > Part (A)' } }], code: [] }), 'OK');
assert.equal(whyOf({ doc: 'target', sec: 'Part (A)' }, { docs: [], code: [], cands: [{ file: 'target.md', sec: 'X > Part (A)' }] }), 'section-rank');

console.log('ALL PASSED');
