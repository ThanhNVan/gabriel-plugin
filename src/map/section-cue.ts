// Meaning: workflow docs repeat one flow in several sections (Happy path, Triggers, Edge cases ...).
// The question words name the section kind; put that section first when the top sections come from one doc.
// [question words, heading words]; the first matching row wins. Built from the workflow doc template headings.
// ponytail: English cue words only; add a row when an eval miss shows a new section kind
const CUES: [RegExp, RegExp][] = [
  [/\b(never|refused|keeps failing|fails|failing|nothing|twice|left out|skipped|is that expected|no error|stuck|missing)\b/, /unhappy paths|edge cases/],
  [/\b(who|which role|permission|allowed|can a)\b/, /actors|audiences/],
  [/\b(trigger|start|what starts|kicks off)\b/, /triggers/],
  [/\b(step by step|flow|sequence|in order|trace)\b/, /sequence diagram|happy path/],
  [/\b(error|unexpected|edge|race)\b/, /edge cases|failure/],
  [/\b(rule|must|invariant|limit|allowed values)\b/, /business rules|invariants/],
  [/\b(before|requires|precondition|needs to exist)\b/, /preconditions/],
];
const lastHeading = (section: string): string => (section.split(' > ').pop() ?? '').toLowerCase();
const cueOf = (q: string): RegExp | undefined => CUES.find(([qr]) => qr.test(q.toLowerCase()))?.[1];
// 1 = the heading matches the question cue, 0 = the question has no cue, -1 = it has a cue the heading does not match
function sectionCue(q: string, section: string): number {
  const cue = cueOf(q);
  return !cue ? 0 : cue.test(lastHeading(section)) ? 1 : -1;
}
// The eval and the reader see every shown section, so order inside the list does not help: the cue section must be shown.
// When no shown section of the top doc matches the cue, the best cue match of that doc from `pool` (best first) takes
// the place of the top doc's lower section, or is added when only one shows. When the list is full, the lower section
// of a doc that shows two gives its place; a doc's only section is never dropped. `gap` is the rankDocs score gap (gapOf).
type Item = { a: number; n: { file: string; section?: string | null | undefined } };
function cueSwap<T extends Item>(q: string, picked: T[], pool: T[], max: number, gap: number): T[] {
  const cue = cueOf(q), top = picked[0];
  if (!cue || !top) return picked;
  const matches = (p: T) => p.n.file === top.n.file && cue.test(lastHeading(p.n.section ?? ''));
  if (picked.some(matches)) return picked;
  const pick = pool.find((p) => p.a >= top.a - gap && matches(p) && !picked.some((s) => s.n.file === p.n.file && s.n.section === p.n.section));
  if (!pick) return picked;
  const lastOf = (file: string) => picked.map((p) => p.n.file).lastIndexOf(file);
  const shownTwice = picked.map((p, i) => i > 0 && picked.findIndex((s) => s.n.file === p.n.file) < i ? i : -1).filter((i) => i > 0);
  const at = lastOf(top.n.file) > 0 ? lastOf(top.n.file) : picked.length < max ? picked.length : shownTwice.length ? shownTwice[shownTwice.length - 1] as number : -1;
  if (at < 0) return picked;
  const out = picked.slice();
  out[at] = pick;
  return out;
}
export { sectionCue, cueSwap };
