// Project map: a neuron-like network over one project's docs (technical-docs, or every .md; see projects.ts) + its graphify code graph.
//   neurons   doc chunks (technical-docs), code nodes (graphify graph.json), communities (hidden layer)
//   synapses  graphify edges (calls/implements/... strong, imports weak), doc->code (cited paths and symbols),
//             doc->doc (links, same section, shared code names)
//   firing    a prompt lights seed neurons by words, synonyms and meaning; the light then spreads a few steps
//             along the synapses (hubs are damped, each step keeps only the strongest) and the strongest neurons are shown.
// Everything lives in one derived file, data/mk.db (not in git; rebuilt by `node brain.ts build-mk`). Any trouble = no map, never a failed prompt.
import { CODE_NAMES, NAMES, NN_GAP, defaultProject, projectNames, dbFile, docsRoot, graphPathOf } from './shared.ts';
import { codeText, richText, commentOf, codeLabels, resetCodeDesc } from './code-text.ts';
import { rowScore, loadRankFile, codeRankFile, rankDocs } from './rank.ts';
import { build, stale, hasMap, chunkDoc, listDocs, status, codeFiles } from './build.ts';
import { remember, touched, recordMistake, listMistakes, learnShow, learnReset, forgetMistakes } from '../learn/mk-learn.ts';
import { cwdProject, specificity, search, searchAll, namedProjects, memorySeeds } from './search.ts';
import { pairHandlers } from './search-code.ts';
import { format } from './format.ts';
import { readItem } from './read.ts';

export { CODE_NAMES, NAMES, NN_GAP, rowScore, loadRankFile, codeRankFile, cwdProject, specificity, defaultProject, projectNames, dbFile, docsRoot, graphPathOf, build, stale, hasMap, search, searchAll, namedProjects,format, chunkDoc, listDocs, rankDocs, remember, touched, recordMistake, listMistakes, learnShow, learnReset, forgetMistakes, status, codeFiles, pairHandlers, codeText, richText, commentOf, codeLabels, resetCodeDesc, memorySeeds, readItem };
