import fs from 'node:fs';
import type { EvalCase } from '../src/types/domain.ts';

type CaseFilter = { set?: string | undefined; tier?: string | undefined; area?: string | undefined; half?: string | undefined };
function loadCases(casesFile: string, { set, tier, area, half }: CaseFilter = {}): EvalCase[] {
  const all = JSON.parse(fs.readFileSync(casesFile, 'utf8')) as EvalCase[];
  return all.filter((c) => (!set || c.set === set) && (!tier || c.tier === tier) && (!area || c.id.toUpperCase().startsWith(area.toUpperCase())) && (!half || !c.half || c.half === half));
}

export { loadCases };
export type { EvalCase, CaseFilter };