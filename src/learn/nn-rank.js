'use strict';

function mulberry32(seed) {
  let state = seed >>> 0;
  return function random() {
    state = (state + 0x6D2B79F5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function makeLayer(input, output, rng) {
  const W = new Float64Array(input * output);
  const scale = Math.sqrt(2 / input);
  for (let i = 0; i < W.length; i++) {
    const u1 = Math.max(rng(), Number.EPSILON);
    const u2 = rng();
    W[i] = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2) * scale;
  }
  return { input, output, W, b: new Float64Array(output) };
}

function createNet({ sizes, seed = 1, dropout = 0.1 } = {}) {
  if (!Array.isArray(sizes) || sizes.length < 2 || sizes.some(n => !Number.isInteger(n) || n < 1)) {
    throw new TypeError('sizes must contain positive integers');
  }
  if (dropout < 0 || dropout >= 1) throw new RangeError('dropout must be in [0, 1)');
  const rng = mulberry32(seed);
  return { sizes: sizes.slice(), dropout, layers: sizes.slice(1).map((n, i) => makeLayer(sizes[i], n, rng)) };
}

function forward(net, x, { train = false, rng, masks } = {}) {
  if (x.length !== net.sizes[0]) throw new RangeError('input size does not match network');
  let activation = Float64Array.from(x);
  const cache = { x: Float64Array.from(x), z1: null, h1: null, z2: null, h2: null, m1: null, m2: null };
  const keep = 1 - net.dropout;
  for (let li = 0; li < net.layers.length - 1; li++) {
    const layer = net.layers[li];
    const z = new Float64Array(layer.output);
    for (let o = 0; o < layer.output; o++) {
      let sum = layer.b[o];
      for (let i = 0; i < layer.input; i++) sum += layer.W[o * layer.input + i] * activation[i];
      z[o] = sum;
    }
    let mask = new Float64Array(layer.output).fill(1);
    if (train) {
      const suppliedGroup = masks && (li === 0 ? masks.m1 : masks.m2);
      const supplied = suppliedGroup && (typeof suppliedGroup[0] === 'number'
        ? suppliedGroup : suppliedGroup[0]);
      mask = supplied ? Float64Array.from(supplied) : Float64Array.from({ length: layer.output }, () => rng() < keep ? 1 : 0);
    }
    const next = new Float64Array(layer.output);
    for (let i = 0; i < layer.output; i++) next[i] = Math.max(0, z[i]) * mask[i] / (train ? keep : 1);
    if (li === 0) { cache.z1 = z; cache.h1 = next; cache.m1 = mask; }
    else if (li === 1) { cache.z2 = z; cache.h2 = next; cache.m2 = mask; }
    activation = next;
  }
  const last = net.layers[net.layers.length - 1];
  let score = last.b[0];
  for (let i = 0; i < last.input; i++) score += last.W[i] * activation[i];
  return { score, cache };
}

function logSumExp(values) {
  const max = Math.max(...values);
  let sum = 0;
  for (const value of values) sum += Math.exp(value - max);
  return max + Math.log(sum);
}

function groupLoss(net, group, { train = false, rng, masks, wgt = group.weight ?? 1 } = {}) {
  const positives = group.rows.map((row, i) => row.y ? i : -1).filter(i => i >= 0);
  if (!positives.length) return null;
  const fwd = group.rows.map((row, i) => forward(net, row.f, {
    train, rng,
    masks: masks ? { m1: masks.m1 && (Array.isArray(masks.m1[0]) || ArrayBuffer.isView(masks.m1[0]) ? masks.m1[i] : masks.m1), m2: masks.m2 && (Array.isArray(masks.m2[0]) || ArrayBuffer.isView(masks.m2[0]) ? masks.m2[i] : masks.m2) } : undefined,
  }));
  const scores = fwd.map(item => item.score);
  const posScores = positives.map(i => scores[i]);
  const allLse = logSumExp(scores), posLse = logSumExp(posScores);
  const loss = (allLse - posLse) * wgt;
  const grads = net.layers.map(layer => ({ W: new Float64Array(layer.W.length), b: new Float64Array(layer.b.length) }));
  const allP = scores.map(s => Math.exp(s - allLse));
  const posP = scores.map((s, i) => group.rows[i].y ? Math.exp(s - posLse) : 0);
  const L = net.layers.length;
  for (let r = 0; r < fwd.length; r++) {
    const ds = (allP[r] - posP[r]) * wgt;
    const { x, z1, h1, z2, h2, m1, m2 } = fwd[r].cache;
    const g3 = grads[L - 1], l3 = net.layers[L - 1];
    const hidden2 = h2 || h1;
    for (let i = 0; i < l3.input; i++) g3.W[i] += ds * hidden2[i];
    g3.b[0] += ds;
    const dh2 = new Float64Array(l3.input);
    for (let i = 0; i < dh2.length; i++) dh2[i] = ds * l3.W[i];
    if (L === 2) {
      for (let j = 0; j < dh2.length; j++) {
        const dz = dh2[j] * (z1[j] > 0 ? 1 : 0);
        grads[0].b[j] += dz;
        for (let k = 0; k < x.length; k++) grads[0].W[j * x.length + k] += dz * x[k];
      }
      continue;
    }
    const l2 = net.layers[L - 2], g2 = grads[L - 2], dz2 = new Float64Array(l2.output);
    const scale = train ? 1 / (1 - net.dropout) : 1;
    for (let j = 0; j < l2.output; j++) {
      dz2[j] = dh2[j] * (train ? m2[j] * scale : 1) * (z2[j] > 0 ? 1 : 0);
      g2.b[j] += dz2[j];
      for (let i = 0; i < l2.input; i++) g2.W[j * l2.input + i] += dz2[j] * h1[i];
    }
    const l1 = net.layers[L - 3], g1 = grads[L - 3], dz1 = new Float64Array(l1.output);
    for (let i = 0; i < l1.output; i++) {
      let dh = 0;
      for (let j = 0; j < l2.output; j++) dh += l2.W[j * l2.input + i] * dz2[j];
      dz1[i] = dh * (train ? m1[i] * scale : 1) * (z1[i] > 0 ? 1 : 0);
      g1.b[i] += dz1[i];
      for (let k = 0; k < l1.input; k++) g1.W[i * l1.input + k] += dz1[i] * x[k];
    }
  }
  return { loss, grads, flatGrads: grads.flatMap(grad => [grad.W, grad.b]) };
}

function l2Grad(net, l2) {
  return net.layers.map(layer => ({ W: Float64Array.from(layer.W, value => value * l2), b: new Float64Array(layer.b.length) }));
}

function trainNet(groups, { sizes, epochs = 200, lr = 0.003, l2 = 0.01, batch = 16, patience = 20, seed = 1, dropout = 0.1, onEpoch } = {}) {
  if (!sizes) throw new TypeError('sizes is required');
  const rng = mulberry32(seed), net = createNet({ sizes, seed, dropout });
  const validation = [], training = [];
  const order = groups.map((_, i) => i);
  for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
  const valCount = groups.length >= 10 ? Math.max(1, Math.floor(groups.length * 0.1)) : 0;
  order.forEach((index, i) => (i < valCount ? validation : training).push(groups[index]));
  const history = [], bestWeights = () => net.layers.map(layer => ({ W: layer.W.slice(), b: layer.b.slice() }));
  let best = Infinity, bestState = bestWeights(), stale = 0, step = 0;
  const m = net.layers.map(layer => ({ W: new Float64Array(layer.W.length), b: new Float64Array(layer.b.length) }));
  const v = net.layers.map(layer => ({ W: new Float64Array(layer.W.length), b: new Float64Array(layer.b.length) }));
  for (let epoch = 1; epoch <= epochs; epoch++) {
    for (let i = training.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [training[i], training[j]] = [training[j], training[i]]; }
    let epochLoss = 0, epochWeight = 0;
    for (let start = 0; start < training.length; start += batch) {
      const chunk = training.slice(start, start + batch), sums = net.layers.map(layer => ({ W: new Float64Array(layer.W.length), b: new Float64Array(layer.b.length) }));
      let weightSum = 0;
      for (const group of chunk) {
        const wgt = group.weight ?? 1;
        const result = groupLoss(net, group, { train: true, rng, wgt });
        if (!result) continue;
        weightSum += wgt; epochLoss += result.loss; epochWeight += wgt;
        for (let li = 0; li < sums.length; li++) {
          for (let j = 0; j < sums[li].W.length; j++) sums[li].W[j] += result.grads[li].W[j];
          for (let j = 0; j < sums[li].b.length; j++) sums[li].b[j] += result.grads[li].b[j];
        }
      }
      if (!weightSum) continue;
      step++;
      for (let li = 0; li < net.layers.length; li++) {
        const layer = net.layers[li], lg = l2Grad({ layers: [layer] }, l2)[0];
        for (const key of ['W', 'b']) {
          for (let j = 0; j < layer[key].length; j++) {
            let grad = sums[li][key][j] / weightSum + (key === 'W' ? lg.W[j] : 0);
            m[li][key][j] = 0.9 * m[li][key][j] + 0.1 * grad;
            v[li][key][j] = 0.999 * v[li][key][j] + 0.001 * grad * grad;
            const mh = m[li][key][j] / (1 - 0.9 ** step), vh = v[li][key][j] / (1 - 0.999 ** step);
            layer[key][j] -= lr * mh / (Math.sqrt(vh) + 1e-8);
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
  net.layers.forEach((layer, i) => { layer.W.set(bestState[i].W); layer.b.set(bestState[i].b); });
  return { net, history };
}

function scoreNet(model, f) {
  if (model && Array.isArray(model.members)) return model.members.reduce((sum, member) => sum + scoreNet(member, f), 0) / model.members.length;
  return forward(model, f).score;
}

function toJSON(model) {
  const one = net => ({ sizes: net.sizes.slice(), dropout: net.dropout, layers: net.layers.map(layer => ({ W: Array.from(layer.W), b: Array.from(layer.b) })) });
  return model && Array.isArray(model.members) ? { members: model.members.map(one) } : one(model);
}

function fromJSON(obj) {
  const one = item => ({ sizes: item.sizes.slice(), dropout: item.dropout, layers: item.layers.map((layer, i) => ({ input: item.sizes[i], output: item.sizes[i + 1], W: Float64Array.from(layer.W), b: Float64Array.from(layer.b) })) });
  return obj && Array.isArray(obj.members) ? { members: obj.members.map(one) } : one(obj);
}

module.exports = { createNet, forward, groupLoss, trainNet, scoreNet, toJSON, fromJSON, mulberry32, l2Grad };
