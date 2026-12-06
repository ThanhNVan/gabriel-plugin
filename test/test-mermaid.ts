// Every ```mermaid block in the repo's Markdown (README, docs, skills) must parse with the real Mermaid parser.
// Needs the dev packages mermaid and jsdom (npm install). Without them it prints a skip line and exits 0.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = path.resolve(process.argv[2] || path.join(import.meta.dirname, '..'));   // optional folder: setup --full-project checks a docs home
const require = createRequire(import.meta.url);
let JSDOM: (typeof import('jsdom'))['JSDOM'];
try { ({ JSDOM } = await import('jsdom')); require.resolve('dompurify'); require.resolve('mermaid'); }
catch { console.log('mermaid check skipped (dev packages missing: run npm install)'); process.exit(0); }

const SKIP = new Set(['node_modules', 'private', 'private-data', 'work', '.git', 'graphify-out']);
function mdFiles(dir: string): string[] {
  const out: string[] = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) out.push(...mdFiles(p));
    else if (e.name.endsWith('.md')) out.push(p);
  }
  return out;
}

const dom = new JSDOM('<!doctype html><html><body></body></html>');
const g = globalThis as Record<string, unknown>;   // mermaid reads these browser globals
g.window = dom.window; g.document = dom.window.document;
g.DOMPurify = (await import('dompurify')).default;

void (async () => {
  const mermaid = (await import('mermaid')).default;
  mermaid.initialize({ startOnLoad: false });
  let total = 0, bad = 0;
  for (const file of mdFiles(ROOT)) {
    const md = fs.readFileSync(file, 'utf8');
    for (const m of md.matchAll(/```mermaid\r?\n([\s\S]*?)```/g)) {
      total++;
      const line = md.slice(0, m.index).split('\n').length;
      try { await mermaid.parse(m[1] ?? ''); }
      catch (e) { bad++; console.log(`FAIL ${path.relative(ROOT, file)}:${String(line)}: ${(e instanceof Error ? e.message : String(e)).split('\n').slice(0, 3).join(' | ')}`); }
    }
  }
  console.log(`${total - bad}/${total} mermaid diagrams parse`);
  if (bad) process.exitCode = 1; else console.log('ALL PASSED');
})();
