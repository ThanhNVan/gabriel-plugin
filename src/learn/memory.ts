import path from 'node:path';
import fs from 'node:fs';
import { dataDir } from '../core/rules.ts';
import { writeVecIndex, readVecIndex } from '../map/dq.ts';
import type { VecIndex } from '../map/dq.ts';
import { embedModel } from '../core/projects.ts';
import { listMistakes } from './mk-learn.ts';
import { getEmbedder } from '../core/embed.ts';
import type { Embedder } from '../core/embed.ts';

type MemoryIndex = VecIndex<number> & { targets: string[][] };   // one row per remembered prompt: its meaning numbers and the keys it led to

const MEMORY_MIN_N = 2, MEMORY_SIM = 0.82, MEMORY_PASS = 0.92, MEMORY_W = 0.6, MEMORY_K = 3;
const cache = new Map<string, MemoryIndex | null>();
const indexFiles = (home: string | undefined, project: string) => {
  const dir = dataDir(home);
  return { bin: path.join(dir, `mem.${project}.bin`), idx: path.join(dir, `mem.${project}.idx.json`), key: `${dir}|${project}` };
};

async function buildMemory(home: string | undefined, project: string, { embed, minN = MEMORY_MIN_N }: { embed?: Embedder; minN?: number } = {}) {   // minN: the replay eval teaches each prompt once, so it uses 1
  const rows = listMistakes(home, { project, minN, limit: 100000 })
    .filter((r) => r.targets.length > 0 && r.prompt.trim());
  const prompts = rows.map((r) => r.prompt);
  const makeEmbeddings = embed || await getEmbedder(false);
  if (!makeEmbeddings) throw new Error('the local meaning model is not installed');
  const vectors: number[][] = [];
  for (let i = 0; i < prompts.length; i += 64) vectors.push(...await makeEmbeddings(prompts.slice(i, i + 64)));
  const f = indexFiles(home, project);
  fs.mkdirSync(dataDir(home), { recursive: true });
  writeVecIndex(f.bin, f.idx, rows.map((_, i) => i), vectors, { targets: rows.map((r) => r.targets), model: embedModel() });
  cache.delete(f.key);
  return { prompts: prompts.length, file: f.bin };
}

function load(home: string | undefined, project: string): MemoryIndex | null {
  const f = indexFiles(home, project);
  if (cache.has(f.key)) return cache.get(f.key) ?? null;
  const raw = readVecIndex<number>(f.bin, f.idx);
  const loaded = raw && Array.isArray(raw.targets) ? raw as MemoryIndex : null;   // ponytail: buildMemory wrote the file; each target list is trusted as strings
  cache.set(f.key, loaded);
  return loaded;
}

function enabled(opts: { memory?: boolean | undefined } = {}) { return opts.memory !== false && process.env.GABRIEL_MEMORY !== '0'; }

export type { MemoryIndex };
export { MEMORY_MIN_N, MEMORY_SIM, MEMORY_PASS, MEMORY_W, MEMORY_K, buildMemory, load, enabled, indexFiles, cache };
export default { MEMORY_MIN_N, MEMORY_SIM, MEMORY_PASS, MEMORY_W, MEMORY_K, buildMemory, load, enabled, indexFiles, cache };
