const rainPresets = [...document.querySelectorAll('[data-rain]')];
const compact = new Intl.NumberFormat('id-ID', { maximumFractionDigits: 6 });
const complete = (r) => r?.x?.length === M.features.length && r.x.every(valid) && valid(r.p);
const weatherDays = () =>
  state.forecastReady
    ? state.dates
        .map((date, i) => ({ date, i }))
        .filter(({ i }) => mapNames.some((k) => complete(state.forecast[k]?.[i])))
    : [];
let rainFrame = 0;
const layerToggles = ['showNames', 'showEvents', 'showStations'];
function snapshot() {
  const { history, year, day, selected, sorted } = state;
  return {
    mode: { history, year, day, selected, sorted },
    camera: atlas.snapshot(),
    layers: layerToggles.map((id) => $(id).checked),
    listScroll: $('list').scrollTop,
    detailScroll: $('detail').scrollTop,
    open: [...$('detail').querySelectorAll('details[open]:not(.closing)')].map(
      (el) => el.className
    ),
  };
}
function startSimulation() {
  if (sim) return;
  layers(false);
  handset.dismiss();
  sim = {
    before: snapshot(),
    one: !!state.selected,
    day: state.history ? config.today : state.day,
    rain: null,
  };
  state.history = false;
  loadReference();
  render(true);
  if (document.activeElement?.matches(':focus-visible'))
    $('rainTab').focus({ preventScroll: true });
}
function leaveSimulation() {
  if (!sim) return;
  cancelAnimationFrame(rainFrame);
  rainFrame = 0;
  const { before } = sim;
  sim = null;
  Object.assign(state, before.mode);
  layerToggles.forEach((id, i) => ($(id).checked = before.layers[i]));
  atlas.restore(before.camera);
  layers(false);
  handset.dismiss();
  render(true);
  $('list').scrollTop = before.listScroll;
  for (const panel of $('detail').querySelectorAll('details'))
    panel.open = before.open.includes(panel.className);
  $('detail').scrollTop = before.detailScroll;
  if (document.activeElement?.matches(':focus-visible'))
    $(state.history ? 'history' : 'current').focus({ preventScroll: true });
}
function loadReference() {
  sim.base = {};
  const days = weatherDays();
  if (!days.some((d) => d.i === sim.day)) {
    sim.day =
      days.slice().sort((a, b) => Math.abs(a.i - config.today) - Math.abs(b.i - config.today))[0]
        ?.i ?? config.today;
  }
  sim.date = days.find((d) => d.i === sim.day)?.date ?? null;
  if (sim.date)
    for (const k of mapNames) {
      const r = state.forecast[k]?.[sim.day];
      if (complete(r)) sim.base[k] = { x: r.x.slice(), p: r.p };
    }
  $('rainDate').innerHTML = days
    .map(({ date, i }) => `<option value="${i}">${fmtDate(date, true)}</option>`)
    .join('');
  $('rainDate').value = sim.day;
  computeScenario();
}
function targetRegion() {
  return sim.one ? state.selected : null;
}
function computeScenario() {
  const target = targetRegion();
  const rows = {};
  let changed = 0;
  for (const [k, r] of Object.entries(sim.base)) {
    const result = valid(sim.rain) && (!sim.one || k === target) ? rainScenario(r.x, sim.rain) : r;
    rows[k] = result;
    if (statusOf(r.p) !== statusOf(result.p)) changed++;
  }
  sim.rows = rows;
  sim.changed = changed;
}
function simulationContext() {
  const { one, base } = sim,
    n = Object.keys(base).length,
    k = targetRegion();
  const ready = n > 0 && (!one || !!base[k]);
  $('rainDateRow').hidden = $('rainScope').hidden = !n;
  $('coverage').textContent = n === mapNames.length ? '' : n + ' wilayah';
  pressed('oneRain', one);
  pressed('allRain', !one);
  $('scopeNote').textContent = !n
    ? ''
    : one
      ? k
        ? 'Hanya hujan di ' + k + ' yang berubah.'
        : 'Cari nama wilayah atau ketuk peta.'
      : 'Hujan sama di tiap wilayah.';
  $('rainHelp').textContent = ready ? 'Total 3, 7, dan 30 hari ikut berubah.' : '';
  $('rainControls').hidden = !ready;
  $('rainEmpty').hidden = ready;
  $('rainEmpty').querySelector('b').textContent =
    state.loading && !n
      ? 'Memuat cuaca'
      : one && !k
        ? 'Pilih satu wilayah'
        : 'Data cuaca belum lengkap';
  $('emptyNote').textContent = n
    ? one && k
      ? 'Coba tanggal lain atau pilih Input manual.'
      : ''
    : state.loading
      ? ''
      : 'Simulasi tetap bisa dicoba lewat Input manual.';
  $('offlineManual').hidden = !!(ready || (n && one && !k));
  $('simRetry').hidden = !!n || state.loading;
  $('exitTop').textContent = $('exitSim').textContent = 'Ke peta';
  if (ready) syncRain();
}
function syncRain(keepNumber = false) {
  const ref = sim.base[targetRegion()]?.x[0],
    manual = valid(sim.rain);
  const v = manual ? sim.rain : ref;
  const slider = $('rainSlider'),
    field = $('rainNumber');
  $('rainError').hidden = true;
  field.setAttribute('aria-invalid', 'false');

  field.step = manual ? '1' : 'any';
  if (!keepNumber) field.value = manual ? sim.rain : '';
  field.placeholder = manual ? '' : sim.one && valid(ref) ? num(ref, 1) : 'Bervariasi';
  field.required = manual;
  field.classList.toggle('reference', !manual);
  slider.value = valid(v) ? Math.min(150, Math.round(v)) : 0;
  slider.classList.toggle('pending', !manual);
  slider.style.setProperty('--rain', slider.value / 1.5 + '%');
  $('rainReset').disabled = !manual;
  $('rainSlider').setAttribute('aria-label', 'Atur hujan simulasi dalam mm per hari');
  slider.setAttribute(
    'aria-valuetext',
    valid(v) ? num(v, 1) + ' mm per hari' : 'Berbeda tiap wilayah, pilih jumlah hujan'
  );
  rainPresets.forEach((b) =>
    b.setAttribute('aria-pressed', manual && +b.dataset.rain === sim.rain)
  );
}
function renderSimSummary() {
  const n = Object.keys(sim.rows).length;
  const counts = { Normal: 0, Waspada: 0, Siaga: 0 };
  for (const r of Object.values(sim.rows)) counts[statusOf(r.p)]++;
  $('counts').innerHTML = n
    ? Object.entries(counts)
        .map(([label, count]) => `<span class="flag ${label}">${count} ${label}</span>`)
        .join('')
    : '';
  const parts = Object.entries(counts);
  $('simDistribution').innerHTML = n
    ? parts
        .map(([key, count]) => `<i class="${key}" style="width:${(100 * count) / n}%"></i>`)
        .join('')
    : '';
  $('simDistribution').hidden = $('counts').hidden = !n;
  const msg = !n
    ? ''
    : !valid(sim.rain)
      ? 'Geser pengatur hujan untuk melihat perubahan di peta.'
      : sim.one && !state.selected
        ? 'Pilih wilayah untuk melihat hasil.'
        : sim.changed
          ? sim.changed + ' wilayah berubah kategori.'
          : 'Kategori semua wilayah tetap sama.';
  const missing =
    n && n < mapNames.length ? ' Data belum lengkap di ' + (mapNames.length - n) + ' wilayah.' : '';
  $('changeCount').textContent = msg + missing;
}
function simulationBody(k) {
  if (!sim.base[k])
    return `<p>Data untuk ${localName(k)} belum lengkap. Pilih tanggal lain atau gunakan <a href="#manual">Input manual</a>.</p>`;
  return `<div id="comparison" aria-live="polite" aria-atomic="true"></div>
    <details id="simInputs"><summary>Detail perhitungan</summary><div class="foldBody">
      <table><thead><tr><th>Input</th><th>Awal</th><th>Simulasi</th></tr></thead>
      <tbody>${labels.map((name, i) => `<tr><td>${i === 0 ? 'Hujan hari pilihan' : i < 4 ? i + ' hari sebelumnya' : name}${i < 7 ? ' (mm)' : i === 7 ? ' (m³/m³)' : i === 8 ? ' (m)' : ''}</td><td></td><td></td></tr>`).join('')}</tbody></table>
      <p>Peluang berlaku untuk satu hari di ${localName(k)}. ${k === cimahi ? 'Persentase mengikuti kalibrasi lokal Cimahi.' : 'Persentase mengikuti frekuensi banjir dalam data validasi.'} Kategori mengikuti skor asli.</p>
      <p>Total hujan 3, 7, dan 30 hari menyertakan hujan pada ${fmtDate(sim.date)}.</p>
    </div></details>`;
}
function comparisonColumn(row, title, k) {
  const chance = chanceLabel(row.p, k);
  return `<div>
    <span>${title}</span>
    <b class="probability${chance ? '' : ' unavailable'}">${chance || 'Tanpa estimasi'}</b>
    ${flag(row.p)}
    <span class="amount">${icon('rain')}${num(row.x[0], 1)} mm</span>
  </div>`;
}
function updateComparison() {
  const el = $('comparison'),
    k = state.selected;
  if ($('peta').classList.contains('wide')) transitions.focusInfo();
  if (!el || !sim.base[k]) return;
  const a = sim.base[k],
    r = sim.rows[k];
  const before = chanceLabel(a.p, k),
    after = chanceLabel(r.p, k);
  const note = !valid(sim.rain)
    ? 'Ubah curah hujan untuk melihat pengaruhnya.'
    : !before || !after
      ? 'Persentase di luar rentang kalibrasi.'
      : before === after
        ? 'Peluang banjir tetap ' + after + ' setelah pembulatan.'
        : 'Peluang banjir ' +
          (r.p > a.p ? 'naik' : 'turun') +
          ' dari ' +
          before +
          ' menjadi ' +
          after +
          '.';
  const old = el.querySelector('.scores > div:last-child')?.textContent;
  el.innerHTML = `<h3>Peluang banjir</h3><div class="scores">${comparisonColumn(a, 'Awal', k)}${icon('right')}${comparisonColumn(r, 'Simulasi', k)}</div>
    <p class="refNote">${note}</p>`;
  const current = el.querySelector('.scores > div:last-child');
  if (old && old !== current.textContent && !rainFrame)
    transitions.reveal(current.querySelector('.probability'), 180, 2);
  const fmt = (v, i) => (i === 9 ? months[v - 1] : compact.format(v));
  const table = $('simInputs').querySelector('tbody');
  [...table.rows].slice(0, 10).forEach((tr, i) => {
    tr.cells[1].textContent = fmt(a.x[i], i);
    tr.cells[2].textContent = fmt(r.x[i], i);
    tr.classList.toggle('different', Math.abs(a.x[i] - r.x[i]) > 1e-9);
  });
  const scoreRow = table.rows[10] || table.insertRow();
  scoreRow.innerHTML = `<th scope="row">Skor</th><td>${scoreText(a.p)}</td><td>${scoreText(r.p)}</td>`;
}
function flushRain() {
  cancelAnimationFrame(rainFrame);
  rainFrame = 0;
  if (!sim) return;
  if (valid(sim.pending)) {
    sim.rain = sim.pending;
    sim.pending = null;
  }
  computeScenario();
  atlas.immediate();
  updateComparison();
  renderSimSummary();
  patchList();
}

function commitOrder() {
  if (!sim || !state.sorted || state.selected) return;
  if (rainFrame) {
    requestAnimationFrame(commitOrder);
    return;
  }
  const list = $('list'),
    nodes = new Map([...list.children].map((b) => [b.dataset.k, b]));
  const order = rankedRegions();
  if (order.some((k, i) => list.children[i].dataset.k !== k)) {
    const focus = list.contains(document.activeElement) ? document.activeElement : null;
    list.replaceChildren(...order.map((k) => nodes.get(k)));
    if (focus) focus.focus({ preventScroll: true });
  }
}
function enterRain(v, typing = false) {
  if (!sim) return;
  if (!Number.isInteger(v) || v < 0 || v > 150) {
    cancelAnimationFrame(rainFrame);
    rainFrame = 0;
    sim.pending = null;
    $('rainReset').disabled = false;
    $('rainError').textContent = 'Isi angka bulat dari 0 sampai 150.';
    $('rainError').hidden = false;
    $('rainNumber').setAttribute('aria-invalid', 'true');
    return;
  }
  sim.pending = v;
  $('rainError').hidden = true;
  $('rainNumber').setAttribute('aria-invalid', 'false');
  sim.typing = typing;
  if (!rainFrame)
    rainFrame = requestAnimationFrame(() => {
      const typed = document.activeElement === $('rainNumber');
      flushRain();
      syncRain(typed && sim.typing);
    });
}
function setScope(one) {
  if (rainFrame) flushRain();
  sim.one = one;
  computeScenario();
  render();
  if (one && !state.selected) {
    query.focus({ preventScroll: true });
    if (handset.mobile()) handset.reveal();
  }
}
$('rainTab').onclick = () => navigate('simulasi');
$('manualTab').onclick = () => navigate('manual');
$('exitTop').onclick = $('exitSim').onclick = () => navigate('peta');
$('allRain').onclick = () => setScope(false);
$('oneRain').onclick = () => setScope(true);
$('rainDate').onchange = (e) => {
  if (rainFrame) flushRain();
  sim.day = +e.target.value;
  loadReference();
  render();
};
$('rainSlider').oninput = (e) => enterRain(e.target.valueAsNumber);
$('rainSlider').onkeydown = (e) => {
  if (e.key === 'Home' && e.target.classList.contains('pending')) enterRain(0);
};
$('rainSlider').onclick = (e) => {
  if (e.target.classList.contains('pending') && e.detail) enterRain(e.target.valueAsNumber);
};
$('rainSlider').onchange = $('rainNumber').onchange = commitOrder;
$('rainNumber').oninput = (e) => enterRain(e.target.valueAsNumber, true);
rainPresets.forEach(
  (b) =>
    (b.onclick = () => {
      enterRain(+b.dataset.rain);
      commitOrder();
    })
);
$('rainReset').onclick = () => {
  cancelAnimationFrame(rainFrame);
  rainFrame = 0;
  sim.rain = sim.pending = null;
  syncRain();
  flushRain();
  commitOrder();
};
$('simRetry').onclick = () => loadWeather();
