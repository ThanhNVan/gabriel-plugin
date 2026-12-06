// src/map/build.ts:80
export interface Neuron {
  id: number;
  kind: string | null;
  label: string | null;
  file: string | null;
  loc: string | null;
  section: string | null;
  text: string | null;
  comm: number | null;
  deg: number | null;
  nkw: number | null;
  key: string | null;
}

// A nodes row as the map search reads it (toNode in src/map/search-code.ts): null text is '', a null number is 0.
// Kept null where the code tests for it (loc, section, text, comm). chunk is never set by the DB; old code reads it as a fallback.
export interface MapNode {
  id: number;
  kind: string;
  label: string;
  file: string;
  loc: string | null;
  section: string | null;
  text: string | null;
  comm: number | null;
  deg: number;
  nkw: number;
  key: string;
  chunk?: string;
  exact?: boolean;
  moved?: boolean;
}

// src/core/projects.js:7-10,31-37
export interface Project {
  name: string;
  root?: string;
  rootEnv?: string;
  rank?: string;
  codeRank?: string; // src/map/rank.ts:11
  label?: string;
  layout?: string;
  graph?: string | null;
  skipDirs?: string[];
  aliases?: string[];
  cwdHints?: string[];
  prior?: number;
  learn?: boolean;
  fallback?: boolean;
  sessionGate?: boolean;
  coreDocs?: string | null; // src/map/shared.ts:95
  extensions?: string[] | null;
  codeVec?: boolean;
  chain?: { seeds?: number; max?: number; stem?: number };
  repo?: string | null;
  repoBase?: string;
}

// src/core/projects.js:24,31,39-44
export interface ProjectsFile {
  version: number;
  projects?: Project[];
  legacyProject?: string | null;
  ruleFiles?: unknown;
  embedModel?: string | null;
  rerankModel?: string | null;
  mode?: string;
}

// src/map/search-code.ts:128-129
export interface SearchNeighbour {
  label: string | null;
  file: string | null;
  loc: string | null;
  w: number | null;
}

// src/map/search.ts:243; src/map/search-code.ts:129,170; src/learn/rerank.ts:81
export interface SearchHit {
  a: number;
  n: Neuron | { label: string; file: string; kind: string };
  chain?: boolean;
  nb?: SearchNeighbour[];
  rs?: number;
}

// src/map/search-code.ts:218,260-268; src/learn/rerank.ts:74
export interface SearchPoolItem {
  label: string;
  file: string;
  a: number;
  source: string;
  id: number;
  g: number[];
  rs?: number;
}

// src/map/search.ts:297,341,343,389-407; src/map/format.ts:32
export interface SearchResult {
  project: string;
  docs: SearchHit[];
  code: SearchHit[];
  commit: string | undefined;
  built: number;
  seeds: number;
  best: number;
  seedKeys: [string, number][];
  learned: number;
  feat: { n: Neuron; f: number[] }[] | undefined;
  cands: { file: string; sec: string }[] | undefined;
  pool: SearchPoolItem[] | undefined;
  memoryPass: boolean;
  also?: SearchResult[];
  printed?: string[];
}

// One row of eval-cases.json (eval/cases.ts loadCases). The owner writes these files; the loader trusts their shape.
export interface EvalCase {
  id: string;
  q: string;
  doc?: string;          // regex on the doc file
  sec?: string;          // regex on the section
  code?: string;         // regex on the code label ('none': no code answer)
  file?: string;         // regex on the code file
  fn?: string;
  project?: string;
  notProject?: string;   // a none case: this project must not show
  set?: string;          // dev | held | fresh | suggested | mistakes
  tier?: string;         // easy | middle | hard
  half?: string;         // tune | check
  none?: boolean;        // no map is the right answer
  known?: boolean;
  any?: boolean;         // the doc or the code may answer
  nomap?: boolean;
  want?: string;
  why?: string;          // a known case: why it is not counted
  cwd?: string;
  target?: { label: string; file: string };
}