// Meaning: the class type a question asks for ("which endpoint" -> controller) and the type of a class name. Feeds code feature g[12] (CODE_NAMES 'asked type match').
type CodeKind = 'controller' | 'component' | 'handler' | 'repository' | 'service' | 'interface';
// [kind, label rule, question words]. ponytail: English cue words only, add more when a new set shows a miss
const KINDS: [CodeKind, RegExp, RegExp][] = [
  ['interface', /^I[A-Z][a-z]/, /\binterface\b/i],
  ['controller', /Controller$/, /\b(endpoint|controller|api|route|http|40[0-9])\b/i],
  ['component', /(Component|Dialog)$/, /\b(component|tab|dialog|page|screen|renders?|draws?)\b/i],
  ['repository', /Repository$/, /\b(repository|interface for saving|stored? in the database)\b/i],
  ['handler', /Handler$/, /\bhandler\b/i],
  ['service', /Service$/, /\b(angular|frontend) (class|service)\b/i],
];
const kindOf = (label: string): CodeKind | null => KINDS.find(([, rx]) => rx.test(label))?.[0] ?? null;
const nameCoreOf = (label: string): string => label.replace(/^\./, '').replace(/\(\)$/, '')
  .replace(/^I(?=[A-Z][a-z])/, '').replace(/^(Get|Create|Update|Delete|Add|Remove|Purge)(?=[A-Z])/, '')
  .replace(/(CommandHandler|QueryHandler|Handler|Command|Query|Controller|Service|Component|Repository|Dto|Aggr)$/, '');
// each word singular: FlagStatesController and CreateFlagStateCommandHandler share the key 'flagstate'
const coreKey = (label: string): string => (nameCoreOf(label).match(/[A-Z]?[a-z]+|[A-Z]+(?=[A-Z][a-z]|$)|\d+/g) ?? []).slice(0, 2).map((w) => w.toLowerCase().replace(/(?<=[^s])s$/, '')).join('');
// the service: Services/Vessels holds both Vessels.API (controllers) and Vessels.Application (handlers)
const areaOf = (file: string): string => file.replace(/\\/g, '/').split('/').slice(0, 2).join('/');
const askedKinds = (q: string): Set<CodeKind> => new Set(KINDS.filter(([, , cue]) => cue.test(q)).map(([k]) => k));
// 1 = the class has an asked type, 0 = the question asks no type, -1 = the question asks another type
function typeMatch(q: string, label: string): number {
  const asked = askedKinds(q);
  if (!asked.size) return 0;
  const k = kindOf(label);
  return k && asked.has(k) ? 1 : -1;
}
export type { CodeKind };
export { kindOf, askedKinds, typeMatch, nameCoreOf, coreKey, areaOf };
