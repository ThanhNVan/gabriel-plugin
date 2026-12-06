// src/hosts/common.ts; src/hosts/claude.ts; src/hosts/codex.ts; src/hosts/gemini.ts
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

// src/hosts/common.ts
export interface HostInput {
  prompt: string;
  sessionId: string;
  cwd: string;
  transcriptPath: string;
}

// src/hosts/codex.ts; src/hosts/gemini.ts
export interface HostSetup {
  configFile(): string;
  entries(root: string): Record<string, { matcher?: string; hooks: { type: string; command: string; timeout: number }[] }[]>;
}

// src/hosts/claude.ts; src/hosts/codex.ts; src/hosts/copilot.ts; src/hosts/gemini.ts; src/hosts/generic.ts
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
