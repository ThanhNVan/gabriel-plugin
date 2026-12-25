// The learned weights that rank the doc rows and the code rows of the project map.
import fs from 'node:fs';
import path from 'node:path';
import * as paths from '../core/paths.ts';
import { debug } from '../core/debuglog.ts';
import nnRank from '../learn/nn-rank.ts';
import { getProject } from '../core/projects.ts';
import { isObj } from '../types/json.ts';
import type { NetJSON, Ensemble, Layer } from '../learn/nn-rank.ts';
import { CODE_NAMES, NAMES, NN_GAP, MAX_DOCS } from './shared.ts';
// A rank file: linear weights (names, w, optional mean/std) or a small network ensemble (nn header + members).
interface NnHeader { kind: string; names: string[]; mean: number[]; std: number[]; members: NetJSON[] }
interface LinearRank { nn?: undefined; names: string[]; w?: number[]; mean?: number[]; std?: number[] }
interface NnRank { nn: NnHeader; net: Ensemble }
type Rank = LinearRank | NnRank;
const rankCache = new Map<string, Rank | null>();   // file path -> weights for the doc ranking (the project's rank.json); null = none, the plain activation order is used
function codeRankFile(project: string): string {
  const configured = getProject(project)?.codeRank;
  return configured ? (path.isAbsolute(configured) ? configured : path.resolve(paths.dataDir(), configured)) : path.join(paths.privateDir(project), 'code-rank.json');
}
function loadRankFile(file: string, kind = 'doc'): Rank | null {
  try {
    const rank = JSON.parse(fs.readFileSync(file, 'utf8')) as unknown;
    if (!isObj(rank)) throw new Error('rank file is not an object');
    if (rank.nn) {
      if (kind === 'doc' && process.env.GABRIEL_RANK_NN === '0') return null;
      const nn = rank.nn, want = kind === 'code' ? CODE_NAMES : NAMES;
      if (!isObj(nn) || nn.kind !== kind || JSON.stringify(nn.names) !== JSON.stringify(want)) throw new Error('rank feature names do not match');
      const count = want.length;
      if (!Array.isArray(nn.members) || !nn.members.length) throw new Error('rank members are empty');
      if (!Array.isArray(nn.mean) || nn.mean.length !== count || !Array.isArray(nn.std) || nn.std.length !== count) throw new Error('rank normalization size does not match');
      const members = (nn.members as unknown[]).map((member) => {
        const net = nnRank.fromJSON(member as NetJSON), sizes = net.sizes;   // ponytail: a bad member throws here or fails the checks below (caught: no rank)
        if (!Array.isArray(sizes) || sizes.length < 2 || sizes.some((size) => !Number.isInteger(size) || size < 1) || sizes[0] !== count || sizes[sizes.length - 1] !== 1 || net.layers.length !== sizes.length - 1) throw new Error('rank layer sizes do not match');
        for (let i = 0; i < net.layers.length; i++) {
          const { W, b } = net.layers[i] as Layer;
          const source: unknown = (member as { layers: unknown[] }).layers[i];
          const sw: unknown = isObj(source) ? source.W : undefined, sb: unknown = isObj(source) ? source.b : undefined;
          const outN = sizes[i + 1] ?? NaN;
          if (!Array.isArray(sw) || !Array.isArray(sb) || W.length !== (sizes[i] ?? NaN) * outN || b.length !== outN || !(sw as unknown[]).every(Number.isFinite) || !(sb as unknown[]).every(Number.isFinite)) throw new Error('rank layer values do not match');
        }
        return net;
      });
      return { nn: nn as unknown as NnHeader, net: { members } };   // ponytail: header fields checked above
    }
    if (JSON.stringify(rank.names) !== JSON.stringify(kind === 'code' ? CODE_NAMES : NAMES)) throw new Error('rank feature names do not match');
    if (!Array.isArray(rank.w)) return null;
    return rank as unknown as LinearRank;   // ponytail: names and w checked above
  } catch (error) {
    debug('loadRankFile', error);
    return null;
  }
}
function rowScore(rank: Rank | number[] | null | undefined, f: number[]): number {
  if (!rank) return 0;
  if (Array.isArray(rank)) return f.reduce((sum, value, i) => sum + value * (rank[i] || 0), 0);
  const { mean, std } = rank.nn || rank;
  const values = mean && std ? f.map((value, i) => Number.isFinite(value) ? (value - (mean[i] as number)) / (std[i] || 1) : 0) : f;
  if (rank.nn) {
    const score = nnRank.scoreNet(rank.net, values); return Number.isFinite(score) ? score : 0;
  }
  const score = values.reduce((sum, value, i) => sum + value * (rank.w?.[i] || 0), 0);
  return Number.isFinite(score) ? score : 0;
}
function loadRank(project: string): Rank | null {
  const file = getProject(project)?.rank;
  if (!file) return null;
  if (!rankCache.has(file)) rankCache.set(file, loadRankFile(file, 'doc'));
  const rank = rankCache.get(file) ?? null;
  return process.env.GABRIEL_RANK_NN === '0' && rank && rank.nn ? null : rank;
}

// the score gap below the top doc that rankDocs (and cueSwap in section-cue.ts) still accepts
const gapOf = (weights: Rank | number[] | null | undefined): number => weights && !Array.isArray(weights) && weights.nn ? NN_GAP : 3;
interface DocRow { n: { file?: string | null; section?: string | null }; f: number[] }
function rankDocs<R extends DocRow>(rows: R[], weights: Rank | number[] | null | undefined, max = MAX_DOCS): (R & { z: number })[] {
  const scored = rows.map((r) => ({ ...r, z: rowScore(weights, r.f) })).sort((a, b) => b.z - a.z);
  const picked: (R & { z: number })[] = [], per = new Map<string | null | undefined, number>(), sections = new Set<string>();
  const top = scored[0]?.z ?? 0;   // the loop runs only when scored is not empty
  // pass 1: up to 2 sections per file; pass 2: a 3rd section per file, only for slots pass 1 left empty (2026-12-23: 10 section misses were the 3rd section of a shown doc)
  for (const cap of [2, 3]) for (const r of scored) {
    const key = `${String(r.n.file)}::${String(r.n.section)}`;
    if (picked.length >= max || sections.has(key) || (per.get(r.n.file) || 0) >= cap || r.z < top - gapOf(weights)) continue;
    sections.add(key); per.set(r.n.file, (per.get(r.n.file) || 0) + 1); picked.push(r);
  }
  return picked;
}
export type { Rank, LinearRank, NnRank };
export { rankCache, codeRankFile, loadRankFile, rowScore, loadRank, rankDocs, gapOf };
