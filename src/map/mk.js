// Project map: a neuron-like network over one project's docs (technical-docs, or every .md; see projects.js) + its graphify code graph.
//   neurons   doc chunks (technical-docs), code nodes (graphify graph.json), communities (hidden layer)
//   synapses  graphify edges (calls/implements/... strong, imports weak), doc->code (cited paths and symbols),
//             doc->doc (links, same section, shared code names)
//   firing    a prompt lights seed neurons by words, synonyms and meaning; the light then spreads a few steps
//             along the synapses (hubs are damped, each step keeps only the strongest) and the strongest neurons are shown.
// Everything lives in one derived file, data/mk.db (not in git; rebuilt by `node brain.js build-mk`). Any trouble = no map, never a failed prompt.
const { CODE_NAMES, NAMES, NN_GAP, defaultProject, projectNames, dbFile, docsRoot, graphPathOf } = require('./shared.js');
const { codeText, richText, commentOf, codeLabels, resetCodeDesc } = require('./code-text.js');
const { rowScore, loadRankFile, codeRankFile, rankDocs } = require('./rank.js');
const { build, stale, hasMap, chunkDoc, listDocs, status, codeFiles } = require('./build.js');
const { remember, touched, recordMistake, listMistakes, learnShow, learnReset, forgetMistakes } = require('../learn/mk-learn.js');
const { cwdProject, specificity, search, searchAll, namedProjects, memorySeeds } = require('./search.js');
const { pairHandlers } = require('./search-code.js');
const { format } = require('./format.js');

module.exports = { CODE_NAMES, NAMES, NN_GAP, rowScore, loadRankFile, codeRankFile, cwdProject, specificity, defaultProject, projectNames, dbFile, docsRoot, graphPathOf, build, stale, hasMap, search, searchAll, namedProjects,format, chunkDoc, listDocs, rankDocs, remember, touched, recordMistake, listMistakes, learnShow, learnReset, forgetMistakes, status, codeFiles, pairHandlers, codeText, richText, commentOf, codeLabels, resetCodeDesc, memorySeeds };
