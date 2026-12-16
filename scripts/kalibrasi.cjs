'use strict';
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const assert = require('node:assert/strict');
const root = path.join(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');
const { M, I, predict } = vm.runInNewContext(
  read('data.js') + '\n' + read('model.js') + '\n;({M,I,predict})'
);
const [header, ...lines] = read('unduhan/dataset_fitur.csv').trim().split(/\r?\n/);
const keys = header.split(',');
const features = M.features.map((f) => keys.indexOf(f));
assert(features.every((i) => i >= 0));
const logit = (p) => Math.log(p / (1 - p));
const logistic = (z) => 1 / (1 + Math.exp(-z));

function samples(split) {
  const rows = [];
  for (const line of lines) {
    if (!line.startsWith(split.periode + '-')) continue;
    const fields = line.split(',');
    assert.equal(fields.length, keys.length);
    const score = predict(features.map((i) => parseFloat(fields[i])));
    const y = Number(fields[keys.indexOf('banjir')]);
    assert((y === 0 || y === 1) && score > 0 && score < 1);
    rows.push({ score, x: logit(score), y });
  }
  assert.equal(rows.length, split.baris);
  assert.equal(
    rows.reduce((n, r) => n + r.y, 0),
    split.hari_banjir
  );
  return rows;
}

function fit(rows) {
  let a = 1,
    b = -2;
  for (let i = 0; i < 80; i++) {
    let aa = 0,
      ab = 0,
      bb = 0,
      ga = 0,
      gb = 0;
    for (const { x, y } of rows) {
      const p = logistic(a * x + b);
      const w = p * (1 - p);
      ga += x * (y - p);
      gb += y - p;
      aa += w * x * x;
      ab += w * x;
      bb += w;
    }
    const det = aa * bb - ab * ab;
    const da = (bb * ga - ab * gb) / det;
    const db = (aa * gb - ab * ga) / det;
    a += da;
    b += db;
    if (Math.abs(da) + Math.abs(db) < 1e-10) return { a, b };
  }
  throw Error('Estimasi parameter belum konvergen');
}

const validation = samples(I.split.validasi);
const { a, b } = fit(validation);
const scores = validation.map((r) => r.score);
const low = Math.min(...scores),
  high = Math.max(...scores);
const calibration = {
  a,
  b,
  low,
  high,
  year: I.split.validasi.periode,
  model: M.kind,
  trees: M.trees.length,
  threshold: M.threshold,
};

const test = samples(I.split.uji);
for (const [cut, stats] of [
  [M.warning, I.waspada],
  [M.threshold, I.siaga],
]) {
  const alerts = test.filter((r) => r.score >= cut);
  assert.equal(alerts.length, stats.alarm);
  assert.equal(alerts.filter((r) => r.y).length, stats.tp);
}
const eligible = test.filter((r) => r.score >= low && r.score <= high);
const prob = (r) => logistic(a * r.x + b);
const mean = (f) => eligible.reduce((s, r) => s + f(r), 0) / eligible.length;
console.log({
  calibration,
  tested: test.length,
  eligible: eligible.length,
  mean: mean(prob),
  frequency: mean((r) => r.y),
  brier: mean((r) => (prob(r) - r.y) ** 2),
  rawBrier: mean((r) => (r.score - r.y) ** 2),
});

function localSamples() {
  const rows = read('scripts/cimahi.csv').trim().split(/\r?\n/).slice(1);
  const history = [];
  const data = [];
  for (let i = 0; i < rows.length; i++) {
    const [date, r, soil, events] = rows[i].split(',');
    assert.equal(date, new Date(Date.UTC(2019, 11, 1 + i)).toISOString().slice(0, 10));
    assert(r && soil && +r >= 0 && +soil >= 0 && +soil <= 1);
    history.unshift(+r);
    if (date < '2020-01-01') continue;
    assert(events && Number.isInteger(+events) && +events >= 0);
    const total = (n) => history.slice(0, n).reduce((s, x) => s + x, 0);
    const vector = [
      ...history.slice(0, 4),
      total(3),
      total(7),
      total(30),
      +soil,
      779,
      +date.slice(5, 7),
    ];
    const score = predict(vector);
    assert(score > 0 && score < 1);
    data.push({ date, score, x: logit(score), y: Number(+events > 0) });
  }
  return data;
}
const local = localSamples();
const training = local.filter((r) => r.date < '2025'),
  heldOut = local.filter((r) => r.date >= '2025');
assert.equal(training.length, 1827);
assert.equal(heldOut.length, 365);
const limits = training.map((r) => r.score);
const localCalibration = {
  ...fit(training),
  low: Math.min(...limits),
  high: Math.max(...limits),
  days: training.length,
  floods: training.filter((r) => r.y).length,
};
const localProb = (r) => logistic(localCalibration.a * r.x + localCalibration.b);
const average = (f) => heldOut.reduce((s, r) => s + f(r), 0) / heldOut.length;
assert(heldOut.every((r) => r.score >= localCalibration.low && r.score <= localCalibration.high));
console.log({
  localCalibration,
  test: heldOut.length,
  floods: heldOut.filter((r) => r.y).length,
  mean: average(localProb),
  brier: average((r) => (localProb(r) - r.y) ** 2),
  baseline: average((r) => (localCalibration.floods / localCalibration.days - r.y) ** 2),
});
const emit = (name, value) =>
  'const ' + name + ' = Object.freeze(' + JSON.stringify(value, null, 2) + ');\n';
fs.writeFileSync(
  path.join(root, 'calibration.js'),
  emit('calibration', calibration) + emit('localCalibration', localCalibration)
);
