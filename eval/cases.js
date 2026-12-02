const fs = require('fs');

function loadCases(casesFile, { set, tier, area, half } = {}) {
  const all = JSON.parse(fs.readFileSync(casesFile, 'utf8'));
  return all.filter((c) => (!set || c.set === set) && (!tier || c.tier === tier) && (!area || c.id.toUpperCase().startsWith(area.toUpperCase())) && (!half || !c.half || c.half === half));
}

module.exports = { loadCases };
