const foldName = (s) =>
  s
    .toLocaleLowerCase('id-ID')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
const gazetteer = names.map((k) => ({
  k,
  type: k.startsWith('Kota') ? 'kota' : 'kab',
  label: foldName(k.slice(5)),
}));
function editDistance(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) =>
    Array.from({ length: b.length + 1 }, (_, j) => (i ? (j ? 0 : i) : j))
  );
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(
        d[i - 1][j] + 1,
        d[i][j - 1] + 1,
        d[i - 1][j - 1] + Number(a[i - 1] !== b[j - 1])
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}
function findRegions(input) {
  const q = foldName(input);
  if (!q) return names;
  const words = q.split(' ');
  if (words.length > 1) {
    for (const i of [0, words.length - 1]) {
      if (words[i].length === 4 && editDistance(words[i], 'kota') === 1) words[i] = 'kota';
      if (
        words[i].length >= 8 &&
        words[i].length <= 10 &&
        editDistance(words[i], 'kabupaten') === 1
      )
        words[i] = 'kabupaten';
    }
  }
  const qualifier = words.find((s) => /^(kabupaten|kab|kota)$/.test(s));
  const type = qualifier?.startsWith('kab') ? 'kab' : qualifier;
  const term = words.filter((w) => w !== qualifier).join('');
  if (term.length > 32) return [];
  const max = term.length < 4 ? 0 : term.length >= 8 ? 2 : 1;
  const records = [];
  for (const row of gazetteer) {
    if (type && row.type !== type) continue;
    const label = row.label.replaceAll(' ', '');
    let rank =
      label === term ? 0 : label.startsWith(term) ? 1 : label.includes(term) ? 2 : Infinity;
    if (max && rank === Infinity) {
      const candidates = [label, ...row.label.split(' ')];
      const cost = Math.min(...candidates.map((v) => editDistance(term, v)));
      if (cost <= max) rank = 3 + cost + (label.length > term.length + max ? 1 : 0);
    }
    if (isFinite(rank)) records.push({ rank, k: row.k });
  }
  return records.sort((a, b) => a.rank - b.rank).map((r) => r.k);
}

const cameraTrails = new WeakMap();
function viewTrail() {
  const key = sim || state;
  if (!cameraTrails.has(key)) cameraTrails.set(key, []);
  return cameraTrails.get(key);
}
function rememberView(k) {
  const trail = viewTrail();
  if (!k) {
    trail.length = 0;
    return;
  }

  const camera = atlas.snapshot();
  const last = trail.at(-1);
  if (last?.k === state.selected && ['x', 'y', 'z'].every((n) => last.camera[n] === camera[n]))
    return;
  trail.push({ camera, k: state.selected });
  if (trail.length > 15) trail.shift();
}
function updateBackView() {
  const b = $('backView'),
    entry = viewTrail().at(-1);
  b.hidden = !entry;
  const label = entry?.k ? 'Kembali ke ' + entry.k : 'Kembali';
  b.title = label;
  b.ariaLabel = label;
}
$('backView').onclick = () => {
  const last = viewTrail().pop();
  if (!last) return;
  selectRegion(last.k, last);
  if (!last.k) {
    $('surface').focus({ preventScroll: true });
    handset.reveal();
  }
};
