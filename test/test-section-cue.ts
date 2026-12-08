import assert from 'node:assert/strict';
import { sectionCue, cueSwap } from '../src/map/section-cue.ts';

const it = (file: string, section: string, a = 1) => ({ a, n: { file, section } });
const happy = it('f.md', 'Widget flow > 5. Happy path'), actors = it('f.md', 'Widget flow > 2. Actors and audiences');
const unhappy = it('f.md', 'Widget flow > 10. Unhappy paths'), rules = it('f.md', 'Widget flow > 9. Business rules');
const other = it('g.md', 'Other > Actors');
assert.equal(sectionCue('who can start a widget', actors.n.section), 1);
assert.equal(sectionCue('who can start a widget', happy.n.section), -1);
assert.equal(sectionCue('where is the widget table', happy.n.section), 0);
const labels = (xs: { n: { section: string } }[]) => xs.map((x) => x.n.section);
const pool = [happy, rules, other, unhappy, actors];
// the top doc shows two sections, neither matches the cue: the lower one gives its place to the best cue match
assert.deepEqual(labels(cueSwap('the supplier never received the ticket, why', [happy, rules, other], pool, 6, 3)), labels([happy, unhappy, other]));
assert.deepEqual(labels(cueSwap('who can start a widget', [happy, rules, other], pool, 6, 3)), labels([happy, actors, other]));
// one section of the top doc shown and room left: the cue match is added
assert.deepEqual(labels(cueSwap('who can start a widget', [happy, other], pool, 6, 3)), labels([happy, other, actors]));
// no room left: a doc that shows two sections gives one; a doc's only section is never dropped
const other2 = it('g.md', 'Other > Setup');
assert.deepEqual(labels(cueSwap('who can start a widget', [happy, other, other2], pool, 3, 3)), labels([happy, other, actors]));
const lone = [happy, other];
assert.equal(cueSwap('who can start a widget', lone, pool, 2, 3), lone, 'full and no doc with two sections: unchanged');
// a cue section scored below the rankDocs gap stays out
const low = it('f.md', 'Widget flow > 2. Actors and audiences', -5);
const one = [happy, other];
assert.equal(cueSwap('who can start a widget', one, [happy, other, low], 6, 3), one, 'below the gap: unchanged');
// a cue heading in another doc is not taken
assert.equal(cueSwap('who can start a widget', one, [happy, other], 6, 3), one, 'only the top doc gives a section');
const kept = [happy, rules, other];
assert.equal(cueSwap('where is the widget table', kept, pool, 6, 3), kept, 'no cue: unchanged');
assert.equal(cueSwap('who can start a widget', [actors, rules], pool, 6, 3)[0], actors, 'a cue match already shown: unchanged');
const readme = [it('README.md', 'Intro'), it('README.md', 'Setup')];
assert.equal(cueSwap('who can start a widget', readme, readme, 6, 3), readme, 'no cue heading in the top doc: unchanged');
console.log('ALL PASSED');
