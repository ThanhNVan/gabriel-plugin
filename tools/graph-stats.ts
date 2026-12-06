// Graph check: counts nodes and links, then flags dangling links, excluded nodes and a graph built at another commit. Never prints the graph.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { errMessage, isObj } from '../src/types/json.ts';

type Opts = { graph: string | null; repo: string | null; exclude: string; excludes: string[] };
// graph.json as read here: node-link data; every field is checked before use
type GNode = { id?: unknown; community?: unknown; source_file?: unknown };
type GLink = { source?: unknown; target?: unknown };

const DEFAULT_EXCLUDE = 'private/,private-data/,work/,node_modules/,graphify-out/';

function parseArgs(argv: string[]) {
  const opts: Opts = { graph: null, repo: null, exclude: DEFAULT_EXCLUDE, excludes: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i] ?? '', next = argv[i + 1];
    if (a === '--repo' && next !== undefined) { opts.repo = path.resolve(next); i++; }
    else if (a === '--exclude' && next !== undefined) { opts.exclude = next; i++; }
    else if (!opts.graph && !a.startsWith('--')) opts.graph = path.resolve(a);
    else throw new Error(`unknown or incomplete argument: ${argv[i]}`);
  }
  if (!opts.graph) throw new Error('usage: graph-stats.ts <graph.json> [--repo <repo>] [--exclude private/,private-data/,work/,node_modules/,graphify-out/]');
  opts.excludes = opts.exclude.split(',').map((s) => s.trim().replace(/\\/g, '/')).filter(Boolean);
  return opts;
}

// A link end is an id string, or an object with an id (node-link style).
const endId = (end: unknown) => String(isObj(end) ? end.id : end);

function headCommit(repo: string): { error: string; sha?: undefined } | { sha: string; error?: undefined } {
  const r = spawnSync('git', ['-C', repo, 'rev-parse', 'HEAD'], { encoding: 'utf8' });
  if (r.status !== 0) return { error: (r.stderr || (r.error && r.error.message) || 'git failed').trim() };
  return { sha: r.stdout.trim() };
}

try {
  const opts = parseArgs(process.argv.slice(2));
  const stats: string[] = [];
  const hits: string[] = [];
  let data: Record<string, unknown> | null = null;
  try {
    const parsed: unknown = JSON.parse(fs.readFileSync(opts.graph ?? '', 'utf8'));
    data = isObj(parsed) ? parsed : null;
  } catch (e) {
    hits.push(`unreadable graph: ${errMessage(e)}`);
  }

  if (data) {
    const nodes = (Array.isArray(data.nodes) ? data.nodes : []) as GNode[];
    const links = (Array.isArray(data.links) ? data.links : Array.isArray(data.edges) ? data.edges : []) as GLink[];
    const ids = new Set(nodes.map((n) => String(n.id)));
    const commit = data.built_at_commit === undefined ? null : data.built_at_commit as string | null;   // graphify writes a sha or null

    stats.push(`nodes ${nodes.length}`, `links ${links.length}`);
    if (nodes.some((n) => n.community !== undefined)) {
      stats.push(`communities ${new Set(nodes.map((n) => n.community).filter((c) => c !== undefined)).size}`);
    }
    stats.push(`built_at_commit ${commit === null ? 'none' : commit}`);

    for (const link of links) {
      const src = endId(link.source);
      const tgt = endId(link.target);
      if (!ids.has(src) || !ids.has(tgt)) hits.push(`dangling link: ${src} -> ${tgt}`);
    }
    for (const node of nodes) {
      if (typeof node.source_file !== 'string') continue;
      const file = node.source_file.replace(/\\/g, '/');
      if (opts.excludes.some((ex) => file.includes(ex))) hits.push(`excluded node: ${String(node.id)} ${file}`);
    }

    if (opts.repo) {
      const head = headCommit(opts.repo);
      if (head.error) hits.push(`commit check failed: ${head.error}`);
      else if (commit !== head.sha) hits.push(`commit mismatch: graph ${commit === null ? 'none' : commit} head ${head.sha}`);
    }
  }

  const out = [...stats, ...hits, `graph-stats: ${hits.length} hits`];
  console.log(out.join('\n'));
  process.exitCode = hits.length ? 1 : 0;
} catch (e) {
  console.error(`graph-stats: ${errMessage(e)}`);
  process.exitCode = 2;
}
