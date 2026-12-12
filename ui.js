const $ = id => document.getElementById(id);
const paths = {
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5',
  backView: 'M9 5 3 11l6 6M3 11h11a6 6 0 0 1 6 6v2',
  waves: 'M2 6c4 4 6-4 10 0s6-4 10 0M2 12c4 4 6-4 10 0s6-4 10 0M2 18c4 4 6-4 10 0s6-4 10 0',
  pin: 'M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 0 1 16 0ZM15 10a3 3 0 1 0-6 0 3 3 0 0 0 6 0Z',
  external: 'M14 4H20V10M20 4L10 14M10 5H5V20H19V14',
  map: 'M3 5l6-2 6 2 6-2v16l-6 2-6-2-6 2zM9 3v16m6-14v16',
  calc: 'M6 2h12q2 0 2 2v16q0 2-2 2H6q-2 0-2-2V4q0-2 2-2ZM8 7h8m-8 5h.2m3.8 0h.2m3.8 0h.2M8 16h.2m3.8 0h.2m3.8 0h.2',
  chart: 'M3 3v17h18M7 15l4-5 4 2 6-8M16 4h5v5',
  clock: 'M21.5 12a9.5 9.5 0 1 1-19 0 9.5 9.5 0 1 1 19 0ZM12 6v6l4 2',
  moon: 'M20.8 14.1A9 9 0 0 1 9.9 3.2a9 9 0 1 0 10.9 10.9Z',
  sun: 'M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0ZM12 2v2m0 16v2M2 12h2m16 0h2M5 5l1 1m12 12 1 1M5 19l1-1M18 6l1-1',
  signal:
    'M10 12a2 2 0 1 0 4 0 2 2 0 0 0-4 0ZM7.6 7.6a6.2 6.2 0 0 0 0 8.8M16.4 7.6a6.2 6.2 0 0 1 0 8.8M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14',
  history: 'M3 4v6h6M3 10a9 9 0 1 1 1 7M12 7v5l3 2',
  menu: 'M3 6h18M3 12h18M3 18h18',
  layers: 'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
  expand: 'M4 9V4h5m6 0h5v5m0 6v5h-5m-6 0H4v-5',
  shrink: 'M9 4v5H4m16 0h-5V4M4 15h5v5m6 0v-5h5',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  target:
    'M20 12a8 8 0 1 0-16 0 8 8 0 1 0 16 0ZM12 2v4m0 12v4M2 12h4m12 0h4m-9 0a1 1 0 1 1-2 0 1 1 0 1 1 2 0Z',
  sort: 'M4 6h11M4 11h8M4 16h5M18 9v11m-3-3 3 3 3-3',
  search: 'M17 10a7 7 0 1 1-14 0 7 7 0 1 1 14 0Zm-2 5 6 6',
  right: 'M9 6l6 6-6 6',
  left: 'M15 6l-6 6 6 6',
  close: 'M5 5l14 14M19 5 5 19',
  play: 'M7 4v16l13-8Z',
  pause: 'M7 5h3v14H7ZM15 5h3v14h-3Z',
  retry: 'M21 4v6h-6m6 0a9 9 0 1 0-1 7',
  info: 'M21 12a9 9 0 1 0-18 0 9 9 0 1 0 18 0ZM12 11v5m0-9v.2',
  rain: 'M5 15A4 4 0 1 1 6 7a6 6 0 0 1 11.6 1A4 4 0 0 1 19 16m-9-3-2 5m7-5-3 8',
  calendar: 'M4 5h16v16H4ZM8 3v4m8-4v4M4 10h16'
};
const icon = key =>
  `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" fill="${['play', 'pause'].includes(key) ? 'currentColor' : 'none'}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${paths[key]}"/></svg>`;
document
  .querySelectorAll('[data-icon]')
  .forEach(el => el.insertAdjacentHTML('afterbegin', icon(el.dataset.icon)));
const num = (v, n = 0) =>
  valid(v)
    ? v.toLocaleString('id-ID', { minimumFractionDigits: n, maximumFractionDigits: n })
    : 'Tidak ada';
const scoreText = p => (valid(p) ? num(p, 2) : 'Tanpa data');
const fmtDate = (date, short = false) =>
  new Date(date + 'T12:00:00+07:00').toLocaleDateString('id-ID', {
    day: 'numeric',
    month: short ? 'short' : 'long',
    year: 'numeric',
    timeZone: config.zone
  });
const months = Array.from({ length: 12 }, (_, i) =>
  new Date(2025, i, 1).toLocaleDateString('id-ID', { month: 'long' })
);
const pressed = (id, on) => $(id).setAttribute('aria-pressed', String(on));
const narrow = () => matchMedia('(max-width: 860px)').matches;
const state = {
  history: false,
  forecastReady: false,
  weatherError: false,
  year: -1,
  day: config.today,
  forecast: {},
  dates: daysFrom(todayWIB()),
  selected: null,
  loading: true,
  sorted: true
};
let sim = null;
const waitingRisk = () => !sim && !state.history && !state.forecastReady;
const rowFor = k => (sim ? sim.rows[k] : state.forecast[k]?.[state.day]);
const missingLabel = () => (sim ? 'Data simulasi belum lengkap' : 'Tanpa data');

const irbi = Object.freeze({
  city: cimahi,
  year: 2025,
  index: 8.93,
  level: 'Sedang',
  url: 'https://inarisk.bnpb.go.id/IRBI-2025/files/basic-html/page224.html'
});
function annualIndex() {
  return `<a class="irbiLink" href="${irbi.url}" target="_blank" rel="noopener" aria-label="Indeks risiko banjir Kota Cimahi tahun 2025, 8,93, kelas sedang. Buka sumber BNPB di tab baru">
    <span><b>Risiko banjir ${irbi.year}</b><small>Indeks tahunan BNPB</small></span><strong>${irbi.level} <span>${num(irbi.index, 2)}</span></strong>${icon('external')}</a>`;
}
const localName = k => k.replace('Kab. ', 'Kabupaten ');
const pastCount = k => (state.year < 0 ? G.kabs[k].events : G.kabs[k].per_year[state.year]);
const score = k => rowFor(k)?.p;
const value = k => (state.history ? pastCount(k) : score(k));
const highest = () => Math.max(...names.map(k => value(k) || 0), 1);
const flag = p => (valid(p) ? `<span class="flag ${statusOf(p)}">${statusOf(p)}</span>` : '');
const period = () =>
  sim?.date
    ? fmtDate(sim.date, true)
    : state.history
      ? state.year < 0
        ? '2020 sampai 2025'
        : String(years[state.year])
      : fmtDate(state.dates[state.day], true);
const rgb = h =>
  h
    .slice(1)
    .match(/../g)
    .map(v => parseInt(v, 16));
const mix = (a, b, t) => a.map((n, i) => Math.round(n * (1 - t) + b[i] * t));
const styles = getComputedStyle(document.documentElement);
const token = key => styles.getPropertyValue('--' + key).trim();
const ink = Object.fromEntries(
  ['paper', 'surface', 'line', 'ink', 'sub', 'normal', 'alert', 'warning', 'sea', 'land', 'accent'].map(
    key => [key, token(key)]
  )
);
const tint = (a, b, t) => 'rgb(' + mix(rgb(a), rgb(b), t) + ')';
const shade = (a, b, t) =>
  '#' +
  mix(rgb(a), rgb(b), t)
    .map(v => v.toString(16).padStart(2, '0'))
    .join('');
const mapColors = {
  air: shade(ink.sea, ink.normal, 0.14),
  laut: shade(ink.sea, ink.normal, 0.77),
  kuning: shade(ink.warning, ink.surface, 0.48),
  jingga: shade(ink.warning, ink.alert, 0.24),
  merah: shade(ink.alert, ink.surface, 0.48),
  marun: ink.alert
};
const annualColors = [0.08, 0.21, 0.38, 0.55, 0.72, 0.92].map(t => shade(ink.sea, ink.normal, t));
const timings = Object.freeze({
  fast: parseFloat(token('fast')),
  medium: parseFloat(token('medium')),
  outline: parseFloat(token('outline')),
  panel: parseFloat(token('panel')),
  ease: token('ease')
});
function colorAt(v, history = state.history) {
  const c = mapColors;
  if (!valid(v)) return rgb(ink.line);
  if (history) {
    return rgb(annualColors[Math.min(5, Math.floor(v * 6))]);
  }
  if (v < config.waspada) return mix(rgb(c.air), rgb(c.laut), v / config.waspada);
  if (v < config.siaga)
    return mix(rgb(c.kuning), rgb(c.jingga), (v - config.waspada) / (config.siaga - config.waspada));
  return mix(rgb(c.merah), rgb(c.marun), (v - config.siaga) / (1 - config.siaga));
}
