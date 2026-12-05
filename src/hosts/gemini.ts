// Gemini CLI. Hooks live in ~/.gemini/settings.json under "hooks" (see docs/user/HOSTS.md). Timeouts are in milliseconds.
import os from 'node:os';
import path from 'node:path';
import { PATHS, ROOT } from '../core/entry.ts';
import { readCommon, toolInput, pathsFrom } from './common.ts';
import type { HostAdapter } from '../types/host.ts';

const rulesHome = () => path.resolve(path.join(os.homedir(), '.gemini'));

const gemini: HostAdapter = {
  name: 'gemini',
  readInput: readCommon,
  // AfterTool: the file path is one of these fields in tool_input (relative paths are made absolute from cwd).
  readTouched(raw) {
    const { ti, cwd } = toolInput(raw);
    return pathsFrom(ti, ['file_path', 'absolute_path', 'path'], cwd);
  },
  // Only the model text. The hook output has no user-facing line here.
  writeOutput({ text }) {
    return text ? JSON.stringify({ hookSpecificOutput: { additionalContext: text } }) : '';
  },
  rulesHome,
  defaultRuleFiles: ['GEMINI.md'],
  contextFile: 'GEMINI.md',
  maxChars: undefined,
  setup: {
    configFile: () => path.join(rulesHome(), 'settings.json'),
    entries(root) {
      const brain = path.join(root, path.relative(ROOT, PATHS.brain));
      const data = process.env.GABRIEL_DATA ? ` --data "${process.env.GABRIEL_DATA}"` : '';   // Gemini does not see Claude Code's settings.json env
      return {
        BeforeAgent: [{ hooks: [{ type: 'command', command: `node "${brain}" hook --host gemini${data}`, timeout: 60000 }] }],
        AfterTool: [{ matcher: 'write_file|replace|read_file', hooks: [{ type: 'command', command: `node "${brain}" touched --host gemini${data}`, timeout: 5000 }] }],
      };
    },
  },
};
export default gemini;
