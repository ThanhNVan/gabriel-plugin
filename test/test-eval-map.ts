import assert from 'node:assert/strict';
import * as em from '../eval/eval-map.ts';
import type { EvalCase } from '../eval/cases.ts';

// The checks pass partial cases and partial results: only the fields these functions read. The cast only widens the parameter types.
type Loose<F> = F extends (c: EvalCase, res: never) => infer R ? (c: Partial<EvalCase>, res: unknown) => R : never;
const judge = em.judge as Loose<typeof em.judge>, rowExtra = em.rowExtra as Loose<typeof em.rowExtra>;
const noiseOf = em.noiseOf as Loose<typeof em.noiseOf>, whyOf = em.whyOf as Loose<typeof em.whyOf>;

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

// routing folder: the case's own cwd, then its project's folder, then --cwd (an esg case must not route as makillez)
const caseCwd = em.caseCwd as (c: Partial<EvalCase>, cwd: string, dirOf: (project: string) => string) => string;
const dirOf = (p: string) => p === 'esg' ? 'E:/esg-docs' : '';
assert.equal(caseCwd({ cwd: 'B' }, 'A', dirOf), 'B');
assert.equal(caseCwd({ project: 'esg' }, 'A', dirOf), 'E:/esg-docs');
assert.equal(caseCwd({ project: 'nowhere' }, 'A', dirOf), 'A');
assert.equal(caseCwd({}, 'A', dirOf), 'A');

console.log('ALL PASSED');
