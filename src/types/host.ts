// src/hosts/common.js:7-15; src/hosts/claude.js:12-13; src/hosts/codex.js:17-18; src/hosts/gemini.js:15
export interface HookInput {
  prompt?: unknown;
  session_id?: unknown;
  cwd?: unknown;
  transcript_path?: unknown;
  tool_name?: unknown;
  tool_input?: {
    file_path?: unknown;
    notebook_path?: unknown;
    path?: unknown;
    absolute_path?: unknown;
    command?: unknown;
  };
}

// src/hosts/common.js:7-10
export interface HostInput {
  prompt: string;
  sessionId: string;
  cwd: string;
  transcriptPath: string;
}

// src/hosts/codex.js:33-43; src/hosts/gemini.js:25-34
export interface HostSetup {
  configFile(): string;
  entries(root: string): Record<string, { matcher?: string; hooks: { type: string; command: string; timeout: number }[] }[]>;
}

// src/hosts/claude.js:7-25; src/hosts/codex.js:10-44; src/hosts/copilot.js:10-19; src/hosts/gemini.js:9-35; src/hosts/generic.js:7-16
export interface HostAdapter {
  name: string;
  readInput(raw: string): HostInput;
  readTouched(raw: string): string[];
  writeOutput(output: { text: string; note: string }): string;
  rulesHome(): string;
  defaultRuleFiles: string[];
  contextFile: string;
  maxChars: number | undefined;
  setup: HostSetup | null;
}
