import { words } from './shared.ts';

export type MineSource = { kind: 'heading' | 'table' | 'paren' | 'xmldoc' | 'route' | 'catalog'; text: string; label?: string };

const suffixes = new Set(['controller', 'handler', 'command', 'query', 'service', 'component', 'dto', 'aggr', 'repository', 'impl']);
const symbol = '[A-Z][A-Za-z0-9]*[a-z][A-Za-z0-9]*[A-Z][A-Za-z0-9]*';

export function mineSynonyms(sources: MineSource[], codeWords: Set<string>, docDf: (w: string) => number): string[][] {
  type Group = { code: Set<string>; counts: Map<string, number>; sources: Set<number> };
  const groups: Group[] = [];
  const add = (codeText: string, plainText: string, source: number, limit: number, skipSuffixes = false) => {
    // plain letters only: dates, hashes and dotted names (2026-11-28, 156c9770a, dto.supplierid) made noise groups
    const code = [...words(codeText)].filter((w) => /^[a-z]{3,}$/.test(w) && codeWords.has(w) && !(skipSuffixes && suffixes.has(w)));
    const plain = [...words(plainText)].filter((w) => /^[a-z]{3,}$/.test(w) && !codeWords.has(w) && docDf(w) <= 0.05).slice(0, limit);
    if (!code.length || !plain.length) return;
    const matches = groups.filter((g) => code.some((w) => g.code.has(w)));
    const group: Group = { code: new Set(code), counts: new Map(), sources: new Set([source]) };
    for (const w of new Set([...code, ...plain])) group.counts.set(w, 1);
    for (const old of matches) {
      for (const w of old.code) group.code.add(w);
      for (const [w, n] of old.counts) group.counts.set(w, (group.counts.get(w) || 0) + n);
      for (const n of old.sources) group.sources.add(n);
      groups.splice(groups.indexOf(old), 1);
    }
    groups.push(group);
  };
  sources.forEach((source, i) => {
    if (source.kind === 'heading') {
      const m = source.text.match(/^(.+?)(?::|\s+—\s+|\s+-\s+)(.+)$/);
      // the left side must name a class (WidgetLogs: ...); a plain "Finding: ..." heading links nothing
      if (m && new RegExp(symbol).test(m[1] ?? '')) add(m[1] ?? '', m[2] ?? '', i, 4);
    } else if (source.kind === 'table') {
      const term = source.text.match(/\*\*([^*]+)\*\*/)?.[1];
      const symbols = [...source.text.matchAll(/`([A-Z][A-Za-z0-9]{2,})`/g)].map((m) => m[1]);   // a table cell names one-word types too (`Vessel`)
      if (term && symbols.length) add(symbols.join(' '), term, i, Infinity);
    } else if (source.kind === 'paren') {
      const re = new RegExp('\\b(' + symbol + ')\\s*\\(([^()]*)\\)|([^()]+)\\(\\s*`(' + symbol + ')`\\s*\\)', 'g');
      for (const m of source.text.matchAll(re)) {
        const plain = m[2] || m[3] || '';
        if (!/[\d.]/.test(m[2] ?? '')) add(m[1] || m[4] || '', plain, i, 4);   // "(2026-11-28 dto.id)" is a date or code, not a meaning
      }
    } else if (source.label) add(source.label, source.text, i, 4, true);
  });
  const compare = (a: string, b: string) => a < b ? -1 : a > b ? 1 : 0;
  return groups.map((g) => {
    const ranked = [...g.counts.keys()].sort((a, b) => ((g.counts.get(b) ?? 0) - (g.counts.get(a) ?? 0)) || compare(a, b)).slice(0, 8);
    ranked.sort((a, b) => Number(g.code.has(b)) - Number(g.code.has(a)) || compare(a, b));
    return { words: ranked, count: g.sources.size };
  }).filter((g) => g.words.length >= 2).sort((a, b) => b.count - a.count || compare(a.words[0] ?? '', b.words[0] ?? '') || compare(a.words.join('\0'), b.words.join('\0'))).slice(0, 300).map((g) => g.words);
}
