// Where things live. Code: the plugin folder (may be replaced on update). Data: one folder per user, never inside the plugin.
// The rules folder depends on the host (claude, codex, gemini, generic); the data folder is shared by all hosts.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as hosts from '../hosts/index.ts';
import { errCode } from '../types/json.ts';
import type { HostAdapter } from '../types/host.ts';
const NAME = /^[a-z0-9][a-z0-9_-]{0,39}$/;
const checkName = <T>(n: T) => { if (!NAME.test(String(n))) throw new Error('bad project name: ' + String(n)); return n; };
const pluginRoot = () => path.resolve(import.meta.dirname, '..', '..');

let chosen: string | null = null;   // set by setHost() from the --host flag; otherwise GABRIEL_HOST, otherwise claude
const activeHost = () => chosen || process.env.GABRIEL_HOST || 'claude';
const hostAdapter = (): HostAdapter => hosts.get(activeHost());
const setHost = (name: string) => { chosen = hosts.get(name).name; return chosen; };
const rulesHome = () => hostAdapter().rulesHome();
const defaultRuleFiles = () => hostAdapter().defaultRuleFiles.slice();
const contextFile = () => hostAdapter().contextFile;

// Order: GABRIEL_DATA, then BRAIN_DATA, then the old folder ~/.claude/gabriel-data when it exists, then ~/.gabriel (new installs).
const dataDir = () => {
  const env = process.env.GABRIEL_DATA || process.env.BRAIN_DATA;
  if (env) return path.resolve(env);
  const old = path.join(os.homedir(), '.claude', 'gabriel-data');
  return fs.existsSync(old) ? old : path.join(os.homedir(), '.gabriel');
};
const modelsDir = () => path.join(dataDir(), 'models');
const projectsFile = () => path.join(dataDir(), 'projects.json');
const docsDir = (n: string) => path.join(dataDir(), 'docs', checkName(n));
// sets/ is the per-set folder; private/ is the old name, used while it is the only one.
const oldSetsRoot = () => path.join(dataDir(), 'private');
const setsRoot = () => { const s = path.join(dataDir(), 'sets'), o = oldSetsRoot(); return fs.existsSync(s) || !fs.existsSync(o) ? s : o; };
const privateDir = (n: string) => path.join(setsRoot(), checkName(n));
// True for a path a plugin update can replace: inside any .claude/plugins/cache folder (Claude Code's installed copy).
// A git clone of the plugin (dev repo, Codex or Gemini install) is not: git pull keeps untracked folders.
// A resolved path to compare with another: lower case where the file system ignores case (Windows, macOS by default).
const pathKey = (x: string) => { const r = path.resolve(x); return process.platform === 'win32' || process.platform === 'darwin' ? r.toLowerCase() : r; };
const insidePluginCache = (p: string) => {
  const parts = pathKey(p).split(/[\\/]+/);
  return parts.some((s, i) => s === '.claude' && parts[i + 1] === 'plugins' && parts[i + 2] === 'cache');
};
// Renames a finished temp file over the real one. Windows can refuse for a moment while antivirus or the indexer holds
// the file (EPERM, EACCES, EBUSY): retry for about 1 s. On failure the temp file is removed and the error thrown.
const renameWithRetry = (tmp: string, file: string) => {
  for (let i = 0; ; i++) {
    try { fs.renameSync(tmp, file); return; } catch (e) {
      if (i >= 20 || !['EPERM', 'EACCES', 'EBUSY'].includes(errCode(e) ?? '')) throw e;
      Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 50);
    }
  }
};
const moveIntoPlace = (tmp: string, file: string) => { try { renameWithRetry(tmp, file); } catch (e) { fs.rmSync(tmp, { force: true }); throw e; } };
export { pluginRoot, pathKey, moveIntoPlace, renameWithRetry, insidePluginCache, dataDir, rulesHome, modelsDir, projectsFile, docsDir, setsRoot, oldSetsRoot, privateDir, checkName, activeHost, setHost, defaultRuleFiles, contextFile };
