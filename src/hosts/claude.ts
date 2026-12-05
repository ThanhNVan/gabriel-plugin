// Claude Code. This is today's behavior: the same stdin fields and the same stdout bytes for the same input.
// Installed as a plugin (hooks/hooks.json), so setup.js writes nothing for it.
import os from 'node:os';
import path from 'node:path';
import { readCommon, toolInput } from './common.ts';
import type { HostAdapter } from '../types/host.ts';

const claude: HostAdapter = {
  name: 'claude',
  readInput: readCommon,
  // PostToolUse (Read, Edit, Write, MultiEdit, NotebookEdit): the file is in tool_input.
  readTouched(raw) {
    const { ti } = toolInput(raw);
    const f = [ti.file_path, ti.notebook_path, ti.path].find((v): v is string => typeof v === 'string' && v !== '');
    return f ? [f] : [];
  },
  // The user's view (systemMessage) and the model's text (hookSpecificOutput.additionalContext).
  writeOutput({ text, note }) {
    if (text) return JSON.stringify({ systemMessage: note, hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: text } });
    return note ? JSON.stringify({ systemMessage: note }) : '';
  },
  rulesHome: () => path.resolve(process.env.BRAIN_HOME || path.join(os.homedir(), '.claude')),
  defaultRuleFiles: ['CLAUDE.md'],
  contextFile: 'CLAUDE.md',   // loaded every session, so its rules are never injected again
  maxChars: undefined,
  setup: null,                // a plugin: no hook file to write
};
export default claude;
