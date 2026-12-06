// The status block of one doc set, for `brain.ts mk-status all`. Pure: no file reads, no console output.
// v = { label, name, s, graphPath, graphExists, repo, repoExists, fix }; s is what mk.status() returns.
import type { MapStatus } from '../map/build.ts';

interface StatusView { label: string; name: string; s?: Partial<MapStatus> | null; graphPath?: string | null; graphExists?: boolean; repo?: string | null | undefined; repoExists?: boolean; fix?: string | null; drift?: { commits?: number; changed?: number; docsBehindDays?: number | null } | null | undefined }

// The lines of one doc set: a header with the state word, then the map, graph and repo lines, then the fix line.
function statusBlock(v: StatusView) {
  const s: Partial<MapStatus> = v.s || {};
  let state = 'ok';
  if (v.graphPath && !v.graphExists) state = 'GRAPH MISSING';
  else if (!s.nDoc) state = 'no map';
  else if (s.stale) state = 'STALE';
  else if (v.repo && !v.repoExists) state = 'REPO MISSING';

  const lines = [v.label + '  ' + state];
  if (s.nDoc) {
    const built = new Date(s.built ?? NaN).toISOString().slice(0, 16).replace('T', ' ');   // UTC, the same as the old one-line status
    lines.push(`  map    ${s.nCode ?? 0} code + ${s.nDoc} doc neurons, built ${built}${s.mapCommit ? ', @' + s.mapCommit.slice(0, 8) : ''}`);
  }
  if (v.graphPath) lines.push('  graph  ' + v.graphPath + (v.graphExists ? '' : '   GRAPH MISSING'));
  if (v.repo) lines.push('  repo   ' + v.repo + (v.repoExists ? '' : '   REPO MISSING'));
  else if (v.graphPath) lines.push(`  repo   none (add-docs ${v.name} --repo <folder> --relink)`);
  if (v.drift) {
    const d = v.drift, parts: string[] = [];
    if (d.commits) parts.push(`${d.commits} commits behind, ${d.changed ?? 0} code files changed`);
    if ((d.docsBehindDays ?? 0) > 7) parts.push(`docs ${Math.round(d.docsBehindDays ?? 0)} days behind`);
    if (parts.length) lines.push('  drift  ' + parts.join(', '));
  }
  if (v.fix) lines.push('  fix: ' + v.fix);
  return lines;
}

export { statusBlock };
