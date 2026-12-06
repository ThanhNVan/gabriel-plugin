#!/usr/bin/env node
// Regression check for matching quality, on the REAL rules of this machine. Read-only.
//   node eval/eval-rules.ts          prints one line per prompt, then a summary; exit 1 if anything failed
// Run it after every edit to thesaurus.json or brain.js. Add a line to CASES when you meet a miss or a false hit.
//   want: text that must be in the injected rules.   not: text that must NOT be there.   none: nothing may be injected.
import fs from 'node:fs';
import path from 'node:path';
import * as brain from '../src/brain.ts';
import * as paths from '../src/core/paths.ts';
import * as mk from '../src/map/mk.ts';
import { fresh } from '../src/core/rules.ts';
const home = paths.rulesHome();
// cases that name the owner's own rules live in a private file (not in this repo); see the header

// private cases: the owner's own rule texts, read at run time from the private data folder when present
const PRIVATE_CASES = path.join(paths.privateDir(String(mk.defaultProject())), 'rules-eval-cases.json');   // String(): the old JS passed undefined through the same way
// one rule case: p = the prompt; want = text a rule must hold; not = texts no rule may hold; none = no rule; nomap = no map; known = listed, not counted
type RuleCase = { p: string; want?: string; not?: string[]; none?: boolean; nomap?: boolean; known?: boolean };
const privateCases = (): RuleCase[] => (fs.existsSync(PRIVATE_CASES) ? JSON.parse(fs.readFileSync(PRIVATE_CASES, 'utf8')) as RuleCase[] : []);

const CASES: RuleCase[] = [
  // same meaning, other words
  { p: 'please push my commit up to the server', want: 'Never commit or push' },
  { p: 'ship it to the remote now please', want: 'Never commit or push' },
  { p: 'can you upload my changes to origin', want: 'Never commit or push' },
  { p: 'hand the coding to the other AI instead of writing it yourself', want: 'whether Codex writes', known: true },   // the 2026-11-09 rule never says "coding" or "AI"
  { p: 'I want a live percentage while the build runs', want: 'Show % progress' },
  { p: 'show me how far along the job is', want: 'Show % progress' },
  { p: 'dont rewrite old code that has nothing to do with the ticket', want: 'no change to old lines' },
  { p: 'are you sure that docker name is real or did you make it up', want: 'If something could not be checked' },
  { p: 'the build has been frozen for ten minutes what now', want: 'Steps over 60 s' },
  { p: 'the long build is stuck and not finishing', want: 'Steps over 60 s' },
  { p: 'when I correct you where should the lesson be saved', want: 'on a new rule or correction' },
  { p: 'use Any instead of checking the length of a list in C#', want: '`.Any()`' },
  { p: 'should I use a tuple to return two values', want: 'do not add tuples' },
  { p: 'after the change, what commands should I give for docker', want: 'closing `docker compose build/up`' },
  { p: 'each split plan needs its own folder and numbers', want: 'Each plan is independent' },
  { p: 'merge 3255 into 3267 on the release branch', want: 'Never commit or push' },
  { p: 'update the docs after the change landed on main', want: 'clean `origin/main` worktree' },
  { p: 'run the graph update against the master docs folder', want: 'After `graph-update.py`' },
  { p: 'build the supplier web app in docker', want: 'closing `docker compose build/up`' },
  { p: 'why is the build so slow today', want: 'Steps over 60 s' },
  { p: 'refactor this method to use linq and remove the tuple', want: 'do not add tuples' },
  { p: 'yes apply it and show me the progress please', want: 'Show % progress' },
  // false hits seen in testing: these words must not drag in unrelated rules
  // known limit, not fixed: the meaning model links "session" to the Seq-key rule (0.35, the same score as true hits), so it may still show one rule
  // known limit, not fixed: "clean" + "script" still pull in the Graph refresh tool rule, and .ps1 rules come in by meaning
  { p: 'fix the clean up script, it errors when only one file matches', not: ['graphify on Windows', 'clean `origin/main`'] },
  { p: 'store the groceries in the fridge please today', none: true },
  // harder phrasings, far from the words in the rules
  { p: 'should I let you publish the branch to github now', want: 'Never commit or push' },
  { p: 'give me a percent done indicator for this task', want: 'Show % progress' },
  { p: 'only change the lines the ticket needs and leave the rest alone', want: 'no change to old lines' },
  { p: 'prove the container name exists before you tell me', want: 'If something could not be checked' },
  { p: 'the command ran for three minutes with no output at all', want: 'Steps over 60 s' },
  { p: 'remember this correction for next time', want: 'on a new rule or correction' },
  { p: 'replace the count greater than zero check with something cleaner', want: '`.Any()`' },
  { p: 'write the docker command I should run after your change', want: 'closing `docker compose build/up`' },
  // the owner's project coding rules (memory/coding-patterns-checklist.md, from doc 24)
  { p: 'add a new endpoint that returns order ids and a filter for the list', want: 'New endpoint or filter' },
  { p: 'regenerate the angular api client after changing the controller action', want: 'Angular API client' },
  { p: 'plan a new command with a permission and a migration', want: '[RequiredPermission]' },
  { p: 'review this pull request for the controller and converter layout', want: 'Converters live in' },
  // no rule exists for these topics (transcript cleanup is a skill): nothing may be injected
  { p: 'trim old session transcripts to save disk space', none: true },
  { p: 'write the migration for the new table', want: 'idempotent `.sql`' },
  { p: 'the session at the conference starts at nine tomorrow', none: true },
  { p: 'clean the kitchen script for the cooking show', none: true },
  // KNOWN failures: measured misses and false hits that are not fixed yet. They are listed, never counted as failures.
  // When one starts to pass the run says so: remove its `known` flag then.
  { p: 'return a pair of values from this method', want: 'do not add tuples' },
  { p: 'commit to memory the capital cities of europe', none: true, known: true },
  { p: 'do your push-up exercises every morning please', none: true, known: true },
  // unrelated: nothing at all
  { p: 'what is the capital of France', none: true },
  { p: 'can you recommend a good movie for tonight', none: true },
  { p: 'whats a good pasta recipe for tonight', none: true },
  { p: 'write me a poem about the sea', none: true },
  { p: 'write the unit test for the new handler', want: 'Unit test for a new handler' },
  { p: 'explain how the outbox pattern works here', none: true },
  // rules restored to preferences.md on 2026-11-09
  { p: 'undo the last change you made', want: '"Revert": put back only' },
  { p: 'fix the pull request comments', want: 'PR comments: re-fetch' },
  { p: 'I need the seq api key to read the logs', want: 'Seq API key each session' },
  { p: 'which codex model should run this', want: 'Codex' },
  // nomap: the project map (mk.js) must stay silent for prompts about something else
  { p: 'any improvement suggestion for the brain?', nomap: true },
  { p: 'what is eval-rules.js about?', nomap: true },
  { p: 'how can i shift enter in this terminal', nomap: true },
];

void (async () => {
  let fail = 0, total = 0, rules = 0, known = 0, fixed = 0, skipped = 0;
  // rank() drops inContext nodes (Claude has them already): when every rule is in context, the hook injects none, so there is nothing to score
  const injectable = fresh(home).nodes.some((n) => !n.inContext);
  if (!injectable) console.log('SKIP  rule cases: all rules are in context (CLAUDE.md and its imports), the hook injects none');
  for (const c of [...CASES, ...privateCases()]) {
    let ok = true, why = '';
    if (!c.nomap && !injectable) { skipped++; continue; }
    if (c.nomap) { // the map is checked alone: the rules may still match
      const { pv } = await brain.searchFull(home, c.p);   // the hook gives the map the prompt's meaning vector too
      const m = mk.searchAll(home, c.p, { pv, learn: false });
      if (m) { ok = false; why = `map shown: ${m.project}, best ${m.best.toFixed(3)}`; }
      console.log(`${ok ? 'OK  ' : 'FAIL'}  map    "${c.p}"${why ? '  <- ' + why : ''}`);
      total++; if (!ok) fail++;
      continue;
    }
    const r = await brain.search(home, c.p), text = r.map((n) => n.text).join('\n');
    if (c.want && !text.includes(c.want)) { ok = false; why = `missing "${c.want}"`; }
    if (c.none && r.length) { ok = false; why = `got ${r.length} rules: ${r.map((n) => n.text.slice(0, 30)).join(' | ')}`; }
    for (const n of c.not || []) if (text.includes(n)) { ok = false; why = `should not contain "${n}"`; }
    let tag = ok ? 'OK  ' : 'FAIL';
    if (c.known) { // a known failure is listed but does not count; a known case that passes asks to lose its flag
      known++;
      if (ok) { fixed++; tag = 'FIXD'; why = 'passes now: remove its `known` flag'; } else tag = 'KNWN';
    } else { rules += r.length; total++; if (!ok) fail++; }
    console.log(`${tag} ${String(r.length).padStart(2)} rules  "${c.p}"${why ? '  <- ' + why : ''}`);
  }
  console.log(`\n${total - fail}/${total} passed, ${(rules / (total || 1)).toFixed(1)} rules per prompt on average${skipped ? `, ${skipped} rule cases skipped` : ''}`);
  console.log(`${known - fixed} known failures not fixed${fixed ? `, ${fixed} known cases now pass` : ''}`);
  process.exit(fail ? 1 : 0);
})();
