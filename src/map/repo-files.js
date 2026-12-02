'use strict';
// Shared source file listing rules for repository tools.
const fs = require('node:fs');
const path = require('node:path');
const { spawnSync } = require('node:child_process');

const FALLBACK_SKIP = new Set(['node_modules', '.git', 'graphify-out', 'bin', 'obj', 'dist', 'build', 'vendor']);
const CODE_EXTS = new Set(['.js', '.mjs', '.cjs', '.ts', '.tsx', '.jsx', '.vue', '.py', '.cs', '.java', '.kt', '.php', '.go', '.rb', '.sql']);
// Source types with no name rule: check-claims prints them as unchecked; coverage counts them (file-only when the graph has no node).
const UNCHECKED_EXTS = new Set(['.swift', '.scala', '.rs', '.c', '.cpp', '.h', '.hpp', '.m', '.dart', '.lua', '.pl', '.r',
  '.ps1', '.psm1', '.sh', '.bash', '.html', '.htm', '.css', '.scss', '.less', '.razor', '.cshtml', '.xaml', '.graphql', '.proto', '.svelte',
  '.ex', '.exs', '.erl', '.fs', '.fsx', '.vb', '.phtml', '.groovy', '.gradle', '.clj', '.hs', '.ml', '.cc', '.cxx', '.mm', '.zig', '.nim', '.jl',
  '.tf', '.bicep', '.bat', '.cmd', '.twig', '.blade', '.erb', '.hbs', '.ejs', '.pug', '.sass', '.astro', '.sol', '.asm']);

// Walk files when Git cannot list tracked paths.
function walkSource(dir) {
  let entries;
  try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return []; }
  return entries.flatMap((entry) => {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) return FALLBACK_SKIP.has(entry.name) ? [] : walkSource(full);
    return entry.isFile() ? [full] : [];
  }).sort();
}

// List tracked repository files as absolute paths, with a filesystem fallback.
function listRepoFiles(repo) {
  const root = path.resolve(repo);
  const listed = spawnSync('git', ['ls-files', '-z', '--cached', '--others', '--exclude-standard'], { cwd: root, encoding: 'utf8' });   // new files not yet committed count too; ignored files do not
  if (!listed.error && listed.status === 0) {
    const files = listed.stdout.split('\0').filter(Boolean).map((file) => path.resolve(root, file));
    if (files.length) return files;
  }
  return walkSource(root);
}

module.exports = { CODE_EXTS, UNCHECKED_EXTS, listRepoFiles };
