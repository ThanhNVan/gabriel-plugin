// The host adapters. The engine (rules, map, history) does not know which host runs it; each adapter reads input and writes output its own way.
import claude from './claude.ts';
import codex from './codex.ts';
import gemini from './gemini.ts';
import generic from './generic.ts';
import copilot from './copilot.ts';
import type { HostAdapter } from '../types/host.ts';
const HOSTS: Record<string, HostAdapter> = { claude, codex, gemini, generic, copilot };

// The adapter for a host name (claude when empty). Throws for an unknown name.
function get(name?: string | null): HostAdapter {
  const key = (name || 'claude').toLowerCase();
  const host = Object.hasOwn(HOSTS, key) ? HOSTS[key] : undefined;
  if (!host) throw new Error(`unknown host: ${String(name)} (use claude, codex, gemini, copilot or generic)`);
  return host;
}

export { get };
