// Any other tool, through `brain.ts context "<prompt>"`. Plain text out (the block only). No session unless --session is given.
// Rules folder: GABRIEL_RULES_HOME, then BRAIN_HOME, then ~/.claude. Rule file: CLAUDE.md by default. No context file, so every rule can be injected.
import os from 'node:os';
import path from 'node:path';
import { readCommon } from './common.ts';
import type { HostAdapter } from '../types/host.ts';

const generic: HostAdapter = {
  name: 'generic',
  readInput(raw) { return { ...readCommon(raw), sessionId: '' }; },
  readTouched: () => [],
  writeOutput: ({ text }) => text || '',
  rulesHome: () => path.resolve(process.env.GABRIEL_RULES_HOME || process.env.BRAIN_HOME || path.join(os.homedir(), '.claude')),
  defaultRuleFiles: ['CLAUDE.md'],
  contextFile: '',
  maxChars: undefined,
  setup: null,
};
export default generic;
