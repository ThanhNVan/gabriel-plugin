// Every script path that gabriel spawns or prints. Phase B changes the extensions here only.
import path from 'node:path';
const ROOT = path.join(import.meta.dirname, '..', '..');
const PATHS = {
  brain: path.join(ROOT, 'src', 'brain.ts'),
  setup: path.join(ROOT, 'src', 'setup.ts'),
  makeCorpus: path.join(ROOT, 'src', 'cli', 'make-corpus.ts'),
  embed: path.join(ROOT, 'src', 'core', 'embed.ts'),
  migrate: path.join(ROOT, 'src', 'cli', 'migrate-data.ts'),
  trainRank: path.join(ROOT, 'src', 'learn', 'train-rank.ts'),
  exportOnnx: path.join(ROOT, 'src', 'tune', 'export-onnx.ts'),
  evalMap: path.join(ROOT, 'eval', 'eval-map.ts'),
  suggestCases: path.join(ROOT, 'eval', 'suggest-cases.ts'),
  checkPublic: path.join(ROOT, 'tools', 'check-public.ts'),
};
const RUN_ON_LOAD = [PATHS.brain, PATHS.setup, PATHS.makeCorpus];   // these run their command line when loaded
const nodeCommand = (name: keyof typeof PATHS, args: string[] = []) => [`node "${PATHS[name]}"`, ...args].join(' ');
export { ROOT, PATHS, RUN_ON_LOAD, nodeCommand };
