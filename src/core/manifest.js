'use strict';
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const crypto = require('node:crypto');
const paths = require('./paths.js');
// Return the manifest path for a docs home.
function fileFor(home) { return path.join(path.resolve(home), '.gabriel-manifest.json'); }
// Hash a file's bytes.
function sha256(file) { return crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex'); }
// Write JSON through a temporary file and the shared atomic move helper.
function save(home, data) {
  const file = fileFor(home); fs.mkdirSync(path.dirname(file), { recursive: true });
  const tmp = path.join(path.dirname(file), `.gabriel-manifest-${process.pid}-${Date.now()}.tmp`);
  fs.writeFileSync(tmp, JSON.stringify(data, null, 2) + '\n'); paths.moveIntoPlace(tmp, file);
}
// Read an existing manifest or create a new one.
function open(home, { project, repo }) {
  const file = fileFor(home);
  if (fs.existsSync(file)) return JSON.parse(fs.readFileSync(file, 'utf8'));
  const now = new Date().toISOString(); const data = { version: 1, project, repo: path.resolve(repo), createdAt: now, items: [] };
  save(home, data); return data;
}
// Add or replace one manifest item and save immediately.
function add(home, item) {
  const file = fileFor(home); const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  const entry = { kind: item.kind, path: item.kind === 'file' ? path.resolve(item.path) : item.path, owner: item.owner, sha256: item.kind === 'file' ? (item.sha256 || sha256(item.path)) : (item.sha256 ?? null), at: new Date().toISOString() };
  data.items = data.items.filter((old) => old.kind !== entry.kind || old.path !== entry.path); data.items.push(entry); save(home, data); return data;
}
// Check whether a file still matches an owned manifest item.
function owns(home, absPath) {
  const file = fileFor(home); if (!fs.existsSync(file)) return false;
  const target = path.resolve(absPath); const data = JSON.parse(fs.readFileSync(file, 'utf8'));
  return data.items.some((item) => item.kind === 'file' && ['owned', 'generated'].includes(item.owner) && item.path === target && (item.owner === 'generated' || (fs.existsSync(target) && sha256(target) === item.sha256)));
}
// Remove empty parents without crossing the docs home or default skills directory.
function cleanParents(file, home) {
  const stop = new Set([path.resolve(home), path.resolve(os.homedir(), '.claude', 'skills'), path.dirname(path.dirname(file))]);
  let dir = path.dirname(file);
  while (!stop.has(dir) && dir.startsWith(path.dirname(dir))) {
    try { if (fs.readdirSync(dir).length) break; fs.rmdirSync(dir); } catch { break; }
    dir = path.dirname(dir);
  }
}
// Undo owned files and report anything retained.
function undo(home, { removeRegistration } = {}) {
  const file = fileFor(home); const data = JSON.parse(fs.readFileSync(file, 'utf8')); const deleted = []; const kept = [];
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
module.exports = { open, add, owns, sha256, undo };
