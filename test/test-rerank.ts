import assert from 'node:assert';
import { rerankCode, rerankMap } from '../src/learn/rerank.ts';
import type { RRes } from '../src/learn/rerank.ts';
import type { PoolItem } from '../src/map/search-code.ts';
void (async () => {
  const n = (label: string) => ({ label, file: `src/${label}.cs` });
  // a pool item; rerank reads only label, file and a
  const poolItem = (label: string, a = 0): PoolItem => ({ ...n(label), a, source: 'test', id: 0 });
  const res: RRes = { code: [{ a: 1, n: n('Alpha') }, { a: 0.9, n: n('Beta') }], pool: ['Alpha', 'Beta', 'Gamma', 'Delta'].map((l) => poolItem(l)) };
  const score = (_q: string, texts: string[]) => Promise.resolve(texts.map((t) => (t.startsWith('gamma') ? 9 : t.startsWith('delta') ? 5 : 0)));
  const out = await rerankCode(res, 'where is gamma', score, { max: 2 });
  assert.deepStrictEqual(out.code?.map((c) => c.n.label), ['Gamma', 'Delta']);
  // a newly picked class keeps its node id (gabriel_read needs it), and the next ranked classes come back as names only
  const withIds: RRes = { code: res.code ?? [], pool: (res.pool ?? []).map((p, i) => ({ ...p, id: i + 1 })) };
  const ids = await rerankCode(withIds, 'where is gamma', score, { max: 1 });
  assert.strictEqual(ids.code?.[0]?.n.id, 3, 'a picked class keeps its node id');
  assert.deepStrictEqual(ids.more, [{ label: 'Delta', id: 4 }, { label: 'Alpha', id: 1 }, { label: 'Beta', id: 2 }], 'the classes ranked below the shown ones');
  const { format } = await import('../src/map/format.ts');
  const block = { project: 'alpha', built: 0, docs: [], code: ids.code ?? [], more: ids.more };
  assert.ok(format(block, { ids: true, asked: true }).includes('- more code (names only): Delta [alpha#4], Alpha [alpha#1], Beta [alpha#2]\n'), 'an asked map ends its code with the names');
  assert.ok(!format(block).includes('more code'), 'the hook block does not grow');
  // ids do not use the character limit: the same lines show with and without them
  const crowded = { project: 'alpha', built: 0, docs: [], code: Array.from({ length: 60 }, (_, i) => ({ n: { id: 1000000 + i, label: `Hit${i}Handler`, file: `src/${'Long'.repeat(20)}/Hit${i}.cs` } })) };
  const codeCount = (s: string) => s.split('\n').filter((l) => l.startsWith('- code ')).length;
  assert.strictEqual(codeCount(format(crowded, { ids: true, asked: true })), codeCount(format(crowded, { asked: true })), 'an id never pushes a line out');
  const same = await rerankCode(res.code ? { code: res.code } : {}, 'q', score, { max: 2 });
  assert.deepStrictEqual(same.code?.map((c) => c.n.label), ['Alpha', 'Beta'], 'no pool: unchanged');
  const bad = await rerankCode(res, 'q', () => Promise.reject(new Error('boom')), { max: 2 });
  assert.ok((bad.code?.length ?? 0) >= 1, 'a scorer error never breaks the result');
  assert.deepStrictEqual(res.code?.map((c) => c.n.label), ['Alpha', 'Beta'], 'input res.code not mutated');
  const withChain: RRes = { code: [{ a: 1, n: n('Alpha') }, { a: 0, n: n('Chain'), chain: true }], pool: res.pool };
  const chained = await rerankCode(withChain, 'where is gamma', score, { max: 2 });
  assert.strictEqual(chained.code?.at(-1)?.n.label, 'Chain', 'chain item stays last');
  // a chain item follows its hit when the hit is picked; a picked label is never shown twice
  const pairIn: RRes = { code: [{ a: 1, n: n('Gamma') }, { a: 1, n: n('OnGamma'), chain: true }, { a: 1, n: n('Alpha') }], pool: [...(res.pool ?? []), { ...poolItem('Zed'), file: 'z.cs' }] };
  const pairScore = (_q: string, texts: string[]) => Promise.resolve(texts.map((t) => (/gamma/i.test(t) ? 9 : /zed/i.test(t) ? 5 : 0)));
  const pairOut = (await rerankCode(pairIn, 'q', pairScore, { max: 3 })).code?.map((c) => c.n.label) ?? [];
  assert.strictEqual(pairOut[pairOut.indexOf('Gamma') + 1], 'OnGamma', 'handler stays right after its hit: ' + pairOut.join(','));
  const dupIn: RRes = { code: [{ a: 1, n: n('Alpha') }, { a: 0, n: n('Gamma'), chain: true }], pool: res.pool };
  const dupOut = (await rerankCode(dupIn, 'where is gamma', score, { max: 2 })).code?.map((c) => c.n.label) ?? [];
  assert.strictEqual(dupOut.filter((l) => l === 'Gamma').length, 1, 'no label twice: ' + dupOut.join(','));
  const { getReranker, rerankModel } = await import('../src/learn/rerank.ts');
  const tmp = (await import('node:fs')).mkdtempSync((await import('node:path')).join((await import('node:os')).tmpdir(), 'rerank-'));
  assert.strictEqual(await getReranker('local/none-such', tmp), null, 'missing model folder gives null');
  process.env.GABRIEL_RERANK_MODEL = '';
  assert.strictEqual(rerankModel(), null, 'empty env disables the reranker');
  delete process.env.GABRIEL_RERANK_MODEL;

  // richText: the code body from the repo folder (temp data folder + temp repo, same stub as the other tests)
  const fs = await import('node:fs'), pth = await import('node:path'), os = await import('node:os');
  const dataDir = fs.mkdtempSync(pth.join(os.tmpdir(), 'rt-data-')), repo = fs.mkdtempSync(pth.join(os.tmpdir(), 'rt-repo-'));
  process.env.GABRIEL_DATA = dataDir;
  fs.writeFileSync(pth.join(dataDir, 'projects.json'), JSON.stringify({ version: 1, projects: [{ name: 'demo', root: 'docs', repo }] }));
  fs.mkdirSync(pth.join(repo, 'src'));
  fs.writeFileSync(pth.join(repo, 'src', 'foo.ts'), ['import x from "y";', '', 'export class FooService {', '  constructor() {}', '  bar(a: number) {', '    const total = a * 2;', '    return total;', '  }', '}', ''].join('\n'));
  fs.writeFileSync(pth.join(repo, 'src', 'short.ts'), ['export class Short {', 'h1', '', 'h2', 't1', 't2', 't3', 't4', 't5', 't6', 't7', 't8', 't9', 't10', 't11', 't12', 't13', '}', ''].join('\n'));
  fs.writeFileSync(pth.join(repo, 'src', 'long.ts'), ['export class LongOne {', ...Array.from({ length: 12 }, () => 'w'.repeat(100)), '}', ''].join('\n'));
  const { richText } = await import('../src/learn/rerank.ts');
  const { codeText, resetCodeDesc } = await import('../src/map/mk.ts');
  const base = codeText('FooService', 'src/foo.ts');
  const rich = richText('FooService', 'src/foo.ts', 'demo');
  const descDir = pth.join(dataDir, 'private', 'demo');
  fs.mkdirSync(descDir, { recursive: true });
  fs.writeFileSync(pth.join(descDir, 'code-desc.json'), JSON.stringify({ FooService: 'Orders: Checks the order.' }));
  resetCodeDesc();
  assert.strictEqual(richText('FooService', 'src/foo.ts', 'demo'), base + ' | Orders: Checks the order.' + rich.slice(base.length));
  assert.strictEqual(richText('FooService', 'src/none.ts', 'demo'), codeText('FooService', 'src/none.ts') + ' | Orders: Checks the order.');
  fs.writeFileSync(pth.join(descDir, 'code-desc.json'), '{');
  resetCodeDesc();
  assert.strictEqual(richText('FooService', 'src/foo.ts', 'demo'), rich, 'bad JSON preserves original text');
  assert.ok(rich.startsWith(base), 'rich text starts with the codeText base');
  assert.ok(rich.includes(' | '), 'rich text has a body after the base');
  assert.ok(rich.includes('constructor'), 'rich text has a body word');
  const meth = richText('.bar()', 'src/foo.ts', 'demo');
  assert.ok(meth.includes('total'), 'method label .bar() finds the bar( line and its body');
  assert.strictEqual(richText('FooService', 'src/none.ts', 'demo'), codeText('FooService', 'src/none.ts'), 'missing file: codeText');
  assert.strictEqual(richText('FooService', 'src/foo.ts', 'no-such-project'), base, 'unknown project: codeText');
  const shortRich = richText('Short', 'src/short.ts', 'demo');
  assert.ok(shortRich.includes('export class Short') && shortRich.includes('t9') && !shortRich.includes('t10'), 'body is 12 non-empty lines from the definition line (class line, h1, h2, t1..t9)');
  const longRich = richText('LongOne', 'src/long.ts', 'demo');
  const longBase = codeText('LongOne', 'src/long.ts');
  assert.strictEqual(longRich.slice(longBase.length + 3).length, 600, 'body capped at 600 chars');

  // doc comments right above the definition: XML /// (tags dropped), /** */ and // lines, at most 3 comment lines
  fs.writeFileSync(pth.join(repo, 'src', 'invoice.cs'), ['using System;', '/// <summary>', '/// Sends the invoice to the buyer.', '/// </summary>', 'public class InvoiceSender', '{', '    public void Send() { }', '}', ''].join('\n'));
  fs.writeFileSync(pth.join(repo, 'src', 'line.ts'), ['/**', ' * Adds a line item to the order.', ' */', 'export class LineAdder {', '  run() { return 1; }', '}', ''].join('\n'));
  fs.writeFileSync(pth.join(repo, 'src', 'plain.ts'), ['// Keeps the total in cents.', 'export class CentsTotal {', '  run() { return 1; }', '}', ''].join('\n'));
  fs.writeFileSync(pth.join(repo, 'src', 'many.cs'), ['/// Line one here.', '/// Line two here.', '/// Line three here.', '/// Line four here.', '/// Line five here.', 'public class ManyNotes {', '}', ''].join('\n'));
  const invRich = richText('InvoiceSender', 'src/invoice.cs', 'demo');
  const invBase = codeText('InvoiceSender', 'src/invoice.cs');
  const at = invRich.indexOf('Sends the invoice to the buyer.');
  assert.ok(at > invBase.length, 'doc comment text comes after the codeText base');
  assert.ok(at < invRich.indexOf('class InvoiceSender'), 'doc comment text comes before the body lines');
  assert.ok(!invRich.includes('///') && !invRich.includes('<summary>'), 'no comment marks or XML tags');
  assert.ok(richText('LineAdder', 'src/line.ts', 'demo').includes('Adds a line item to the order.'), '/** */ comment text is used');
  assert.ok(richText('CentsTotal', 'src/plain.ts', 'demo').includes('Keeps the total in cents.'), '// comment text is used');
  const many = richText('ManyNotes', 'src/many.cs', 'demo');
  assert.ok(!many.includes('Line two here.') && many.includes('Line three here.') && many.includes('Line five here.'), 'only the 3 comment lines nearest the definition');

  const capture: string[] = [];
  const capScore = (_q: string, texts: string[]) => { capture.push(...texts); return Promise.resolve(texts.map(() => 0)); };
  const resR: RRes = { project: 'demo', code: [], pool: [{ ...poolItem('FooService'), file: 'src/foo.ts' }, { ...poolItem('.bar()'), file: 'src/foo.ts' }] };
  await rerankCode(resR, 'q', capScore, { max: 2, rich: true });
  assert.deepStrictEqual(capture, [richText('FooService', 'src/foo.ts', 'demo'), richText('.bar()', 'src/foo.ts', 'demo')], 'rich:true sends rich texts');
  capture.length = 0;
  await rerankCode(resR, 'q', capScore, { max: 2 });
  assert.deepStrictEqual(capture, [codeText('FooService', 'src/foo.ts'), codeText('.bar()', 'src/foo.ts')], 'default sends codeText');

  // rerankMap: the main set and every also set, inside one time limit
  assert.strictEqual(await rerankMap(null, 'q', score, 5000), null, 'null res gives null');
  const item = (label: string, a = 0) => poolItem(label, a);
  const set = (label: string) => ({ a: 1, n: { label, file: `src/${label}.cs`, kind: 'code' } });
  const mapRes = (): RRes => ({
    project: 'p', code: [set('Alpha'), set('Beta')], pool: [item('Alpha', 1), item('Beta', 0.9), item('Gamma')],
    also: [{ project: 'p2', code: [set('Delta')], pool: [item('Delta'), item('Echo')] }],
  });
  const pick = (_q: string, texts: string[]) => Promise.resolve(texts.map((t) => (t.startsWith('gamma') ? 9 : t.startsWith('echo') ? 8 : 0)));
  const mapIn = mapRes(), before = JSON.stringify(mapIn);
  const mapOut = await rerankMap(mapIn, 'where is gamma', pick, 5000);
  assert.strictEqual(mapOut.code?.[0]?.n.label, 'Gamma', 'main set: best pool item first');
  assert.strictEqual(mapOut.also?.[0]?.code?.[0]?.n.label, 'Echo', 'also set: best pool item first');
  assert.strictEqual(JSON.stringify(mapIn), before, 'input res not mutated');
  const chainIn: RRes = { ...mapRes(), code: [set('Alpha'), { a: 0, n: { label: 'Chain', file: 'c.cs', kind: 'code' }, chain: true }] };
  const chainOut = await rerankMap(chainIn, 'where is gamma', pick, 5000);
  assert.ok(chainOut.code?.some((c) => c.chain && c.n.label === 'Chain'), 'chain item stays in code');
  const slow = async (_q: string, texts: string[]) => { await new Promise((r) => setTimeout(r, 200)); return texts.map(() => 0); };
  const slowIn = mapRes();
  assert.strictEqual(await rerankMap(slowIn, 'q', slow, 50), slowIn, 'timeout gives the same object');
  const badIn = mapRes();
  assert.strictEqual(await rerankMap(badIn, 'q', () => Promise.reject(new Error('boom')), 5000), badIn, 'scorer throws gives the same object');

  console.log('ALL PASSED');
})().catch((e: unknown) => { console.error(e); process.exitCode = 1; });
