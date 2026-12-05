// Shared reading helpers for the host adapters. Each host reads its own stdin shape and returns the same four fields.
import path from 'node:path';
import { isObj } from '../types/json.ts';
import type { HostInput } from '../types/host.ts';

const str = (v: unknown) => (typeof v === 'string' ? v : '');
// The hook stdin as an object ({} when it is not one).
const parse = (raw: string): Record<string, unknown> => { const v = JSON.parse(raw) as unknown; return isObj(v) ? v : {}; };

// Prompt hook stdin (UserPromptSubmit / BeforeAgent): the prompt, the session, the folder and the transcript.
function readCommon(raw: string): HostInput {
  const input = parse(raw);
  return { prompt: str(input.prompt), sessionId: str(input.session_id), cwd: str(input.cwd), transcriptPath: str(input.transcript_path) };
}

// Post-tool stdin: the tool input (an object, or {} when missing).
function toolInput(raw: string): { input: Record<string, unknown>; ti: Record<string, unknown>; cwd: string } {
  const input = parse(raw);
  return { input, ti: isObj(input.tool_input) ? input.tool_input : {}, cwd: str(input.cwd) };
}

// The first non-empty string among ti[keys], made absolute from cwd when given. [] when none.
function pathsFrom(ti: Record<string, unknown>, keys: string[], cwd: string): string[] {
  const f = keys.map((k) => ti[k]).find((v): v is string => typeof v === 'string' && v !== '');
  return f ? [path.resolve(cwd, f)] : [];
}

export { readCommon, toolInput, pathsFrom };
