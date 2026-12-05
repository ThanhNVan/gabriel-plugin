
type Rng = () => number;
type Vec = ArrayLike<number>;
interface Layer { input: number; output: number; W: Float64Array; b: Float64Array }
interface Net { sizes: number[]; dropout: number; layers: Layer[] }
interface Ensemble { members: Net[] }
type Model = Net | Ensemble;
interface Grad { W: Float64Array; b: Float64Array }
interface Masks { m1?: Vec | Vec[] | null | undefined; m2?: Vec | Vec[] | null | undefined }
interface Cache { x: Float64Array; z1: Float64Array | null; h1: Float64Array | null; z2: Float64Array | null; h2: Float64Array | null; m1: Float64Array | null; m2: Float64Array | null }
interface Row { f: Vec; y?: unknown }
interface Group { rows: Row[]; weight?: number }
interface EpochRecord { epoch: number; epochs: number; loss: number; val: number }
interface LayerJSON { W: number[]; b: number[] }
interface NetJSON { sizes: number[]; dropout: number; layers: LayerJSON[] }
interface EnsembleJSON { members: NetJSON[] }

// ponytail: reads as the JS original did; an out-of-range index gives undefined (NaN in sums), a null array throws
const at = (a: Vec | null, i: number) => (a as Vec)[i] as number;
const nth = <T>(a: readonly T[], i: number) => a[i] as T;
const add = (a: Float64Array, i: number, v: number) => { a[i] = at(a, i) + v; };
const isEnsemble = (m: Model): m is Ensemble => Array.isArray((m as Partial<Ensemble>).members);

function mulberry32(seed: number): Rng {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6D2B79F5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function makeLayer(input: number, output: number, rng: Rng): Layer {
  const W = new Float64Array(input * output);
  const scale = Math.sqrt(2 / input);
  for (let i = 0; i < W.length; i++) {
    const u1 = Math.max(rng(), Number.EPSILON);
    const u2 = rng();
    W[i] = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2) * scale;
  }
  return { input, output, W, b: new Float64Array(output) };
}

function createNet({ sizes, seed = 1, dropout = 0.1 }: { sizes?: number[]; seed?: number; dropout?: number } = {}): Net {
  if (!Array.isArray(sizes) || sizes.length < 2 || sizes.some(n => !Number.isInteger(n) || n < 1)) {
    throw new TypeError('sizes must contain positive integers');
  }
  if (dropout < 0 || dropout >= 1) throw new RangeError('dropout must be in [0, 1)');
  const rng = mulberry32(seed);
  return { sizes: sizes.slice(), dropout, layers: sizes.slice(1).map((n, i) => makeLayer(nth(sizes, i), n, rng)) };
}

// one mask list, or the first of a list of per-row masks
const pickMask = (g: Vec | Vec[] | null | undefined): Vec | null | undefined => {
  if (!g) return g;
  const first = (g as ArrayLike<unknown>)[0];
  return typeof first === 'number' ? (g as Vec) : (first as Vec | undefined);
};

function forward(net: Net, x: Vec, { train = false, rng, masks }: { train?: boolean; rng?: Rng | undefined; masks?: Masks | undefined } = {}): { score: number; cache: Cache } {
  if (x.length !== net.sizes[0]) throw new RangeError('input size does not match network');
  let activation = Float64Array.from(x);
  const cache: Cache = { x: Float64Array.from(x), z1: null, h1: null, z2: null, h2: null, m1: null, m2: null };
  const keep = 1 - net.dropout;
  for (let li = 0; li < net.layers.length - 1; li++) {
    const layer = nth(net.layers, li);
    const z = new Float64Array(layer.output);
    for (let o = 0; o < layer.output; o++) {
      let sum = at(layer.b, o);
      for (let i = 0; i < layer.input; i++) sum += at(layer.W, o * layer.input + i) * at(activation, i);
      z[o] = sum;
    }
    let mask = new Float64Array(layer.output).fill(1);
    if (train) {
      const supplied = masks && pickMask(li === 0 ? masks.m1 : masks.m2);
      mask = supplied ? Float64Array.from(supplied) : Float64Array.from({ length: layer.output }, () => (rng as Rng)() < keep ? 1 : 0);
    }
    const next = new Float64Array(layer.output);
    for (let i = 0; i < layer.output; i++) next[i] = Math.max(0, at(z, i)) * at(mask, i) / (train ? keep : 1);
    if (li === 0) { cache.z1 = z; cache.h1 = next; cache.m1 = mask; }
    else if (li === 1) { cache.z2 = z; cache.h2 = next; cache.m2 = mask; }
    activation = next;
  }
  const last = nth(net.layers, net.layers.length - 1);
  let score = at(last.b, 0);
  for (let i = 0; i < last.input; i++) score += at(last.W, i) * at(activation, i);
  return { score, cache };
}

function logSumExp(values: number[]): number {
  const max = Math.max(...values);
  let sum = 0;
  for (const value of values) sum += Math.exp(value - max);
  return max + Math.log(sum);
}

// per-row mask when the list holds one mask per row, else the shared mask
const rowMask = (m: Vec | Vec[] | null | undefined, i: number): Vec | Vec[] | null | undefined => {
  if (!m) return m;
  const first = (m as ArrayLike<unknown>)[0];
  return Array.isArray(first) || ArrayBuffer.isView(first) ? (m as Vec[])[i] : m;
};

function groupLoss(net: Net, group: Group, { train = false, rng, masks, wgt = group.weight ?? 1 }: { train?: boolean; rng?: Rng; masks?: Masks; wgt?: number } = {}): { loss: number; grads: Grad[]; flatGrads: Float64Array[] } | null {
  const positives = group.rows.map((row, i) => row.y ? i : -1).filter(i => i >= 0);
  if (!positives.length) return null;
  const fwd = group.rows.map((row, i) => forward(net, row.f, {
    train, rng,
    masks: masks ? { m1: rowMask(masks.m1, i), m2: rowMask(masks.m2, i) } : undefined,
  }));
  const scores = fwd.map(item => item.score);
  const posScores = positives.map(i => at(scores, i));
  const allLse = logSumExp(scores), posLse = logSumExp(posScores);
  const loss = (allLse - posLse) * wgt;
  const grads: Grad[] = net.layers.map(layer => ({ W: new Float64Array(layer.W.length), b: new Float64Array(layer.b.length) }));
  const allP = scores.map(s => Math.exp(s - allLse));
  const posP = scores.map((s, i) => nth(group.rows, i).y ? Math.exp(s - posLse) : 0);
  const L = net.layers.length;
  for (let r = 0; r < fwd.length; r++) {
    const ds = (at(allP, r) - at(posP, r)) * wgt;
    const { x, z1, h1, z2, h2, m1, m2 } = nth(fwd, r).cache;
    const g3 = nth(grads, L - 1), l3 = nth(net.layers, L - 1);
    const hidden2 = h2 || h1;
    for (let i = 0; i < l3.input; i++) add(g3.W, i, ds * at(hidden2, i));
    add(g3.b, 0, ds);
    const dh2 = new Float64Array(l3.input);
    for (let i = 0; i < dh2.length; i++) dh2[i] = ds * at(l3.W, i);
    if (L === 2) {
      const g0 = nth(grads, 0);
      for (let j = 0; j < dh2.length; j++) {
        const dz = at(dh2, j) * (at(z1, j) > 0 ? 1 : 0);
        add(g0.b, j, dz);
        for (let k = 0; k < x.length; k++) add(g0.W, j * x.length + k, dz * at(x, k));
      }
      continue;
    }
    const l2 = nth(net.layers, L - 2), g2 = nth(grads, L - 2), dz2 = new Float64Array(l2.output);
    const scale = train ? 1 / (1 - net.dropout) : 1;
    for (let j = 0; j < l2.output; j++) {
      dz2[j] = at(dh2, j) * (train ? at(m2, j) * scale : 1) * (at(z2, j) > 0 ? 1 : 0);
      add(g2.b, j, at(dz2, j));
      for (let i = 0; i < l2.input; i++) add(g2.W, j * l2.input + i, at(dz2, j) * at(h1, i));
    }
    const l1 = nth(net.layers, L - 3), g1 = nth(grads, L - 3), dz1 = new Float64Array(l1.output);
    for (let i = 0; i < l1.output; i++) {
      let dh = 0;
      for (let j = 0; j < l2.output; j++) dh += at(l2.W, j * l2.input + i) * at(dz2, j);
      dz1[i] = dh * (train ? at(m1, i) * scale : 1) * (at(z1, i) > 0 ? 1 : 0);
      add(g1.b, i, at(dz1, i));
      for (let k = 0; k < l1.input; k++) add(g1.W, i * l1.input + k, at(dz1, i) * at(x, k));
    }
  }
  return { loss, grads, flatGrads: grads.flatMap(grad => [grad.W, grad.b]) };
}

function l2Grad(net: { layers: Layer[] }, l2: number): Grad[] {
  return net.layers.map(layer => ({ W: Float64Array.from(layer.W, value => value * l2), b: new Float64Array(layer.b.length) }));
}

interface TrainOptions { sizes?: number[]; epochs?: number; lr?: number; l2?: number; batch?: number; patience?: number; seed?: number; dropout?: number; onEpoch?: (record: EpochRecord) => void }
function trainNet(groups: Group[], { sizes, epochs = 200, lr = 0.003, l2 = 0.01, batch = 16, patience = 20, seed = 1, dropout = 0.1, onEpoch }: TrainOptions = {}): { net: Net; history: EpochRecord[] } {
  if (!sizes) throw new TypeError('sizes is required');
  const rng = mulberry32(seed), net = createNet({ sizes, seed, dropout });
  const validation: Group[] = [], training: Group[] = [];
  const order = groups.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [order[i], order[j]] = [nth(order, j), nth(order, i)]; }
  const valCount = groups.length >= 10 ? Math.max(1, Math.floor(groups.length * 0.1)) : 0;
  order.forEach((index, i) => { (i < valCount ? validation : training).push(nth(groups, index)); });
  const history: EpochRecord[] = [], bestWeights = () => net.layers.map(layer => ({ W: layer.W.slice(), b: layer.b.slice() }));
  let best = Infinity, bestState = bestWeights(), stale = 0, step = 0;
  const m: Grad[] = net.layers.map(layer => ({ W: new Float64Array(layer.W.length), b: new Float64Array(layer.b.length) }));
  const v: Grad[] = net.layers.map(layer => ({ W: new Float64Array(layer.W.length), b: new Float64Array(layer.b.length) }));
  for (let epoch = 1; epoch <= epochs; epoch++) {
    for (let i = training.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [training[i], training[j]] = [nth(training, j), nth(training, i)]; }
    let epochLoss = 0, epochWeight = 0;
    for (let start = 0; start < training.length; start += batch) {
      const chunk = training.slice(start, start + batch), sums: Grad[] = net.layers.map(layer => ({ W: new Float64Array(layer.W.length), b: new Float64Array(layer.b.length) }));
      let weightSum = 0;
      for (const group of chunk) {
        const wgt = group.weight ?? 1;
        const result = groupLoss(net, group, { train: true, rng, wgt });
        if (!result) continue;
        weightSum += wgt; epochLoss += result.loss; epochWeight += wgt;
        for (let li = 0; li < sums.length; li++) {
          const s = nth(sums, li), g = nth(result.grads, li);
          for (let j = 0; j < s.W.length; j++) add(s.W, j, at(g.W, j));
          for (let j = 0; j < s.b.length; j++) add(s.b, j, at(g.b, j));
        }
      }
      if (!weightSum) continue;
      step++;
      for (let li = 0; li < net.layers.length; li++) {
        const layer = nth(net.layers, li), lg = nth(l2Grad({ layers: [layer] }, l2), 0);
        const ml = nth(m, li), vl = nth(v, li), sl = nth(sums, li);
        for (const key of ['W', 'b'] as const) {
          const P = layer[key], M = ml[key], V = vl[key], S = sl[key];
          for (let j = 0; j < P.length; j++) {
            const grad = at(S, j) / weightSum + (key === 'W' ? at(lg.W, j) : 0);
            M[j] = 0.9 * at(M, j) + 0.1 * grad;
            V[j] = 0.999 * at(V, j) + 0.001 * grad * grad;
            const mh = at(M, j) / (1 - 0.9 ** step), vh = at(V, j) / (1 - 0.999 ** step);
            P[j] = at(P, j) - lr * mh / (Math.sqrt(vh) + 1e-8);
          }
        }
      }
    }
    const denom = epochWeight || 1;
    const loss = epochLoss / denom;
    const valSum = validation.reduce((sum, group) => { const result = groupLoss(net, group); return sum + (result ? result.loss : 0); }, 0);
    const valWeight = validation.reduce((sum, group) => sum + (group.rows.some(row => row.y) ? (group.weight ?? 1) : 0), 0);
    const val = validation.length ? valSum / (valWeight || 1) : loss;
    const record = { epoch, epochs, loss, val };
    history.push(record);
    if (onEpoch) onEpoch(record);
    if (val < best) { best = val; bestState = bestWeights(); stale = 0; } else if (++stale >= patience) break;
  }
  net.layers.forEach((layer, i) => { const s = nth(bestState, i); layer.W.set(s.W); layer.b.set(s.b); });
  return { net, history };
}

function scoreNet(model: Model, f: Vec): number {
  if (isEnsemble(model)) return model.members.reduce((sum, member) => sum + scoreNet(member, f), 0) / model.members.length;
  return forward(model, f).score;
}

function toJSON(model: Model): NetJSON | EnsembleJSON {
  const one = (net: Net): NetJSON => ({ sizes: net.sizes.slice(), dropout: net.dropout, layers: net.layers.map(layer => ({ W: Array.from(layer.W), b: Array.from(layer.b) })) });
  return isEnsemble(model) ? { members: model.members.map(one) } : one(model);
}

function fromJSON(obj: NetJSON): Net;
function fromJSON(obj: EnsembleJSON): Ensemble;
function fromJSON(obj: NetJSON | EnsembleJSON): Model;
function fromJSON(obj: NetJSON | EnsembleJSON): Model {
  const one = (item: NetJSON): Net => ({ sizes: item.sizes.slice(), dropout: item.dropout, layers: item.layers.map((layer, i) => ({ input: at(item.sizes, i), output: at(item.sizes, i + 1), W: Float64Array.from(layer.W), b: Float64Array.from(layer.b) })) });
  return Array.isArray((obj as Partial<EnsembleJSON>).members) ? { members: (obj as EnsembleJSON).members.map(one) } : one(obj as NetJSON);
}

export type { Rng, Layer, Net, Ensemble, Model, Grad, Group, Row, EpochRecord, NetJSON, EnsembleJSON };
export { createNet, forward, groupLoss, trainNet, scoreNet, toJSON, fromJSON, mulberry32, l2Grad };
export default { createNet, forward, groupLoss, trainNet, scoreNet, toJSON, fromJSON, mulberry32, l2Grad };
