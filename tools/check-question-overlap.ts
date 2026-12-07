// Find candidate questions that are too close to test questions.
// Usage: node tools/check-question-overlap.ts <candidates.json> --against <a.json>,<b.json> [--threshold 0.9] [--out-keep <file>] [--out-reject <file>]
import fs from 'node:fs';
import { getEmbedder, type Embedder } from '../src/core/embed.ts';
import { cosine } from '../src/map/dq.ts';

export async function overlap(candidates: string[], tests: string[], embed: Embedder, threshold: number): Promise<{ i: number; j: number; sim: number }[]> {
  const vectors = async (texts: string[]): Promise<number[][]> => {
    const result: number[][] = [];
    for (let i = 0; i < texts.length; i += 64) result.push(...await embed(texts.slice(i, i + 64)));
    return result;
  };
  const candidateVectors = await vectors(candidates);
  const testVectors = await vectors(tests);
  const hits: { i: number; j: number; sim: number }[] = [];
  for (let i = 0; i < candidateVectors.length; i++) {
    let best = -Infinity, bestIndex = -1;
    for (let j = 0; j < testVectors.length; j++) {
      const sim = cosine(candidateVectors[i] ?? [], testVectors[j] ?? []);
      if (sim > best) { best = sim; bestIndex = j; }
    }
    if (bestIndex >= 0 && best >= threshold) hits.push({ i, j: bestIndex, sim: best });
  }
  return hits;
}

if (import.meta.main) {
  const usage = 'Usage: node tools/check-question-overlap.ts <candidates.json> --against <a.json>,<b.json> [--threshold 0.9] [--out-keep <file>] [--out-reject <file>]';
  const args = process.argv.slice(2);
  const candidateFile = args.shift();
  const options = new Map<string, string>();
  let valid = !!candidateFile && !candidateFile.startsWith('--');
  while (args.length) {
    const flag = args.shift() ?? '', value = args.shift();
    if (!['--against', '--threshold', '--out-keep', '--out-reject'].includes(flag) || !value || value.startsWith('--') || options.has(flag)) { valid = false; break; }
    options.set(flag, value);
  }
  const against = options.get('--against');
  const threshold = Number(options.get('--threshold') ?? '0.9');
  if (!valid || !against || against.split(',').some((file) => !file) || !Number.isFinite(threshold)) {
    console.error(usage);
    process.exit(2);
  }
  try {
    const read = (file: string): { q: string; [key: string]: unknown }[] => {
      const value: unknown = JSON.parse(fs.readFileSync(file, 'utf8'));
      if (!Array.isArray(value) || !value.every((item: unknown) => item !== null && typeof item === 'object' && typeof (item as { q?: unknown }).q === 'string')) throw new Error(`Invalid questions in ${file}`);
      return value as { q: string; [key: string]: unknown }[];
    };
    const candidates = read(candidateFile ?? '');
    const tests = against.split(',').flatMap(read);
    const embed = await getEmbedder(false);
    if (!embed) throw new Error('Embedding model is not available.');
    const hits = await overlap(candidates.map((item) => item.q), tests.map((item) => item.q), embed, threshold);
    for (const hit of hits) console.log(`reject ${hit.sim}: ${candidates[hit.i]?.q}  ~  ${tests[hit.j]?.q}`);
    const rejected = new Set(hits.map((hit) => hit.i));
    const keep = candidates.filter((_, i) => !rejected.has(i));
    const reject = candidates.filter((_, i) => rejected.has(i));
    console.log(`overlap: ${candidates.length} candidates, ${reject.length} rejected, ${keep.length} kept`);
    for (const [flag, items] of [['--out-keep', keep], ['--out-reject', reject]] as const) {
      const file = options.get(flag);
      if (file) fs.writeFileSync(file, JSON.stringify(items, null, 2) + '\n');
    }
  } catch (error) {
    console.error(error instanceof Error ? error.message : String(error));
    process.exitCode = 1;
  }
}
