import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import crypto from 'node:crypto';
import * as paths from './paths.ts';
import { isObj, readJson } from '../types/json.ts';
// Return the manifest path for a docs home.
function fileFor(home: string) { return path.join(path.resolve(home), '.gabriel-manifest.json'); }
// Hash a file's bytes.
function sha256(file: string) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }
// Write JSON through a temporary file and the shared atomic move helper.
function save(home: string, data: unknown) {
  const file = fileFor(home); fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = path.join(path.dirname(file), `.gabriel-manifest-${process.pid}-${Date.now()}.tmp`);
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n'); paths.moveIntoPlace(tmp, file);
}
interface ManifestItem { kind: string; path: string; owner: string; sha256: string | null; at: string }
interface Manifest { version: number; project: string; repo: string; createdAt: string; items: ManifestItem[] }
interface NewItem { kind: string; path: string; owner: string; sha256?: string | null }
// Read the manifest file. gabriel writes this file itself, so only its shape is checked.
function load(file: string): Manifest {
  const raw = readJson(file);
  if (!isObj(raw) || !Array.isArray(raw.items)) throw new Error(`${file}: not a gabriel manifest`);
  return raw as unknown as Manifest;   // ponytail: own file, items trusted; check each item if hand edits become a problem
}
// Read an existing manifest or create a new one.
function open(home: string, { project, repo }: { project: string; repo: string }): Manifest {
  const file = fileFor(home);
  if (fs.existsSync(file)) return load(file);
  const now = new Date().toISOString(); const data: Manifest = { version: 1, project, repo: path.resolve(repo), createdAt: now, items: [] };
  save(home, data); return data;
}
// Add or replace one manifest item and save immediately.
function add(home: string, item: NewItem): Manifest {
  const file = fileFor(home); const data = load(file);
  const entry: ManifestItem = { kind: item.kind, path: item.kind === 'file' ? path.resolve(item.path) : item.path, owner: item.owner, sha256: item.kind === 'file' ? (item.sha256 || sha256(item.path)) : (item.sha256 ?? null), at: new Date().toISOString() };
  data.items = data.items.filter((old) => old.kind !== entry.kind || old.path !== entry.path); data.items.push(entry); save(home, data); return data;
}
// Check whether a file still matches an owned manifest item.
function owns(home: string, absPath: string): boolean {
  const file = fileFor(home); if (!fs.existsSync(file)) return false;
  const target = path.resolve(absPath); const data = load(file);
  return data.items.some((item) => item.kind === 'file' && ['owned', 'generated'].includes(item.owner) && item.path === target && (item.owner === 'generated' || (fs.existsSync(target) && sha256(target) === item.sha256)));
}
// Remove empty parents without crossing the docs home or default skills directory.
function cleanParents(file: string, home: string) {
  const stop = new Set([path.resolve(home), path.resolve(os.homedir(), '.claude', 'skills'), path.dirname(path.dirname(file))]);
  let dir = path.dirname(file);
  while (!stop.has(dir) && dir.startsWith(path.dirname(dir))) {
    try { if (fs.readdirSync(dir).length) break; fs.rmdirSync(dir); } catch { break; }
    dir = path.dirname(dir);
  }
}
// Undo owned files and report anything retained.
function undo(home: string, { removeRegistration }: { removeRegistration?: (p: string) => void } = {}): { deleted: string[]; kept: { path: string; why: string }[] } {
  const file = fileFor(home); const data = load(file); const deleted: string[] = []; const kept: { path: string; why: string }[] = [];
  for (const item of data.items) {
    if (item.kind === 'registration') {
      if (removeRegistration) { removeRegistration(item.path); deleted.push(item.path); } else kept.push({ path: item.path, why: 'no remover' });
    } else if (item.owner === 'shared') kept.push({ path: item.path, why: 'shared' });
    else if (item.kind === 'file' && item.owner === 'generated') { if (fs.existsSync(item.path)) fs.rmSync(item.path); deleted.push(item.path); cleanParents(item.path, home); }
    else if (item.kind === 'file' && !fs.existsSync(item.path)) deleted.push(item.path);
    else if (item.kind === 'file' && sha256(item.path) === item.sha256) { fs.rmSync(item.path); deleted.push(item.path); cleanParents(item.path, home); }
    else kept.push({ path: item.path, why: 'edited' });
  }
  if (!kept.length) fs.rmSync(file, { force: true });
  return { deleted, kept };
}
export type { Manifest, ManifestItem, NewItem };
export { open, add, owns, sha256, undo };
