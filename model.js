const { M, G, I } = DATA;
const config = {
  api: 'https://api.open-meteo.com/v1/forecast',
  zone: 'Asia/Jakarta',
  past: 61,
  forecast: 3,
  today: 30,
  siaga: M.threshold,
  waspada: M.warning,
  colors: {
    air: '#b8dff7',
    laut: '#549cdc',
    kuning: '#ffe197',
    jingga: '#f8ac4c',
    merah: '#f98977',
    marun: '#da484c',
  },
  history: ['#d3e8e9', '#a7d8d9', '#73c2c5', '#43a4b2', '#2487a2', '#176786'],
  soil: ['soil_moisture_0_to_1cm', 'soil_moisture_1_to_3cm', 'soil_moisture_3_to_9cm'],
};
const names = Object.keys(G.kabs).sort();
const covered = names.filter((k) => G.kabs[k].covered);

const cimahi = 'Kota Cimahi';
const rainSite = { ...G.kabs[cimahi], lat: -6.869, lon: 107.556, elev: 779 };
const mapNames = [...covered, cimahi];
const meta = (k) => (k === cimahi ? rainSite : G.kabs[k]);
const years = G.kabs[names[0]].per_year.map((_, i) => 2020 + i);
const labels = [
  'Hujan hari ini',
  'Hujan kemarin',
  'Hujan 2 hari lalu',
  'Hujan 3 hari lalu',
  'Total 3 hari',
  'Total 7 hari',
  'Total 30 hari',
  'Kelembapan tanah',
  'Elevasi',
  'Bulan',
];
const sum = (a) => a.reduce((s, n) => s + n, 0);
const valid = Number.isFinite;
const statusOf = (p) =>
  !valid(p)
    ? 'Tanpa data'
    : p >= config.siaga
      ? 'Siaga'
      : p >= config.waspada
        ? 'Waspada'
        : 'Normal';

function predict(x) {
  if (x.length !== M.features.length || !x.every(valid)) return null;
  // XGBoost memakai float32 saat membandingkan ambang dan menjumlahkan nilai daun.
  const rf = M.kind === 'Random Forest';
  let s = rf ? 0 : M.margin;
  for (const [F, T, L, R] of M.trees) {
    let i = 0;
    while (F[i] >= 0) {
      const n = Math.fround(x[F[i]]);
      const left = rf ? n <= T[i] : n < Math.fround(T[i]);
      i = left ? L[i] : R[i];
    }
    s = rf ? s + T[i] : Math.fround(s + Math.fround(T[i]));
  }
  if (rf) return s / M.trees.length;
  return Math.fround(1 / Math.fround(1 + Math.fround(Math.exp(-s))));
}
function todayWIB(now = new Date()) {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: config.zone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}
function daysFrom(today) {
  return Array.from({ length: config.today + config.forecast }, (_, i) =>
    todayWIB(new Date(Date.parse(today + 'T00:00:00+07:00') + (i - config.today) * 86400000))
  );
}
function requestURL(includeRainSite = false) {
  const url = new URL(config.api);
  const positions = (key) =>
    (includeRainSite ? mapNames : covered).map((k) => meta(k)[key]).join(',');
  url.search = new URLSearchParams({
    latitude: positions('lat'),
    longitude: positions('lon'),
    daily: 'precipitation_sum',
    hourly: config.soil.join(','),
    past_days: config.past,
    forecast_days: config.forecast,
    timezone: config.zone,
  });
  return url;
}
function timeSeries(location, k, dates) {
  const { daily, hourly } = location;
  if (
    !Array.isArray(daily?.time) ||
    !Array.isArray(daily.precipitation_sum) ||
    !Array.isArray(hourly?.time)
  )
    return null;
  const soil = new Map(),
    rain = new Map();
  hourly.time.forEach((time, i) => {
    const layers = config.soil.map((key) => hourly[key]?.[i]);
    if (!layers.every((v) => valid(v) && v >= 0 && v <= 1)) return;
    if (typeof time !== 'string' || !/^\d{4}-\d{2}-\d{2}T(?:[01]\d|2[0-3]):00$/.test(time)) return;
    const day = time.slice(0, 10);
    if (!soil.has(day)) soil.set(day, new Map());
    soil.get(day).set(time, (layers[0] + 2 * layers[1] + 4 * layers[2]) / 7);
  });
  daily.time.forEach((date, i) => rain.set(date, daily.precipitation_sum[i]));
  const start = daysFrom(dates[0]).slice(0, config.today);
  const series = start
    .concat(dates)
    .map((day) => (valid(rain.get(day)) && rain.get(day) >= 0 ? rain.get(day) : NaN));
  return dates.map((date, j) => {
    const i = j + config.today;
    const total = (n) => sum(series.slice(i - n + 1, i + 1));
    const h = soil.get(date);
    const x = [
      series[i],
      series[i - 1],
      series[i - 2],
      series[i - 3],
      total(3),
      total(7),
      total(30),
      h?.size === 24 ? sum([...h.values()]) / 24 : NaN,
      meta(k).elev,
      +date.slice(5, 7),
    ];
    return {
      date,
      x,
      partial: x.some((n) => !valid(n)),
      p: daily.time.includes(date) && x.every(valid) ? predict(x) : null,
    };
  });
}
function decodeForecast(json, dates) {
  const rows = Array.isArray(json) ? json : [json],
    result = {};
  rows.forEach((row, i) => {
    if (!row || row.error) return;
    let k = mapNames[row.location_id ?? i];
    if (rows.length === 1 && valid(row.latitude) && valid(row.longitude)) {
      const dist = (name) =>
        Math.hypot(meta(name).lat - row.latitude, meta(name).lon - row.longitude);
      k = mapNames.slice().sort((a, b) => dist(a) - dist(b))[0];
    }
    if (k) result[k] = timeSeries(row, k, dates);
  });
  if (!Object.values(result).some((r) => valid(r?.[config.today].p))) throw Error('Data kosong');
  return result;
}

function featureVector(values, kab) {
  return M.features.map((key) =>
    key === 'akum_3'
      ? values.ch_h0 + values.ch_h1 + values.ch_h2
      : key === 'elevasi'
        ? meta(kab).elev
        : values[key]
  );
}

function rainScenario(base, rain) {
  if (
    !base ||
    base.length !== 10 ||
    !Array.from(base).every(Number.isFinite) ||
    !Number.isFinite(rain) ||
    rain < 0
  )
    return null;
  const x = base.slice();
  const delta = rain - base[0];
  x[0] = rain;
  for (const i of [4, 5, 6]) x[i] = base[i] + delta;
  const p = predict(x);
  return { x, p, status: statusOf(p) };
}
