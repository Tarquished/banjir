const fields = ['ch_h0', 'ch_h1', 'ch_h2', 'ch_h3', 'akum_7', 'akum_30', 'kelembapan_tanah'];
const rainLabels = ['Hari pilihan', '1 hari lalu', '2 hari lalu', '3 hari lalu'];
function numberField(id, label) {
  const bounds = id === 'kelembapan_tanah' ? 'min="0.03" max="0.55"' : 'min="0"';
  return `<label>${label}<span class="numberFrame">
    <input id="${id}" required type="number" step="any" ${bounds} inputmode="decimal">
    <span aria-hidden="true" class="numberPreview"></span>
  </span></label>`;
}
function rainColumn(i) {
  return `<div class="rainColumn">
    <div class="track">
      <i></i><span></span>
      <input type="range" min="0" max="150" step="0.1" aria-label="Hujan ${rainLabels[i].toLowerCase()} dalam milimeter" data-for="${fields[i]}">
    </div>
    ${numberField(fields[i], rainLabels[i])}
  </div>`;
}
function soilSection() {
  return `<section class="soil">
    <div class="row"><h2>Kelembapan tanah</h2><output id="soilPct" for="soil"></output></div>
    <div class="soilControls">
      <div>
        <input type="range" min=".03" max=".55" step=".00001" id="soil" aria-label="Geser kelembapan tanah">
        <div class="ends"><span>Lebih kering</span><span>Lebih basah</span></div>
      </div>
      ${numberField(fields[6], 'm³/m³')}
    </div>
  </section>`;
}
function manualForm() {
  return `<div class="manualNav" aria-label="Pilihan simulasi">
    <a href="#simulasi">${icon('rain')}Ubah hujan</a><a href="#manual" aria-current="page">${icon('calc')}Input manual</a>
  </div>
  <div class="manualHeading">
    <h1>Input manual</h1>
    <p>Atur hujan dan kelembapan tanah untuk melihat perubahan peluang banjir.</p>
  </div>
  <div class="manualGrid">
    <div id="inputs">
      <button id="jumpResult" type="button" aria-label="Peluang banjir"><span>Peluang banjir</span><b></b>${icon('right')}</button>
      <div class="pair areaFields">
        <label>Wilayah<select id="kab">${names.map((k) => `<option>${k}</option>`).join('')}</select></label>
        <label>Bulan<select id="bulan">${months.map((m, i) => `<option value="${i + 1}">${m}</option>`).join('')}</select></label>
      </div>
      <div class="sourceLine"><span id="inputSource"></span><button id="useWeather">${icon('retry')}Gunakan cuaca</button></div>
      <section class="dailyEditor">
        <div class="row"><h2>Curah hujan</h2><span>mm per hari</span></div>
        <p>Geser batang ke atas atau isi angkanya.</p>
        <div class="rainbars">${[3, 2, 1, 0].map(rainColumn).join('')}</div>
        <div class="pair totals">
          ${numberField(fields[4], 'Total 7 hari (mm)')}${numberField(fields[5], 'Total 30 hari (mm)')}
        </div>
        <p>Total mencakup hari pilihan dan menyesuaikan saat hujan harian berubah.</p>
      </section>
      ${soilSection()}
      <p id="manualError" class="invalid" role="alert" hidden></p>
    </div>
    <aside>
      <section id="result" aria-label="Hasil simulasi">
        <div class="assessment">
          <div class="valley">
            <span id="resultPlace"></span>
            <div class="chanceHero" aria-live="polite" aria-atomic="true"><b id="manualChance"></b><span>Peluang banjir</span></div>
          </div>
          <div class="conditions">
            <div class="condition"><span>Risiko simulasi</span><strong id="manualStatus"></strong></div>
            <div class="condition localRain"><span>Hujan hari pilihan</span><strong>${icon('rain')}<b id="manualAmount"></b></strong></div>
          </div>
        </div>
        <p id="manualMeaning"></p>
        <details class="manualTech"><summary>${detailIcon('math')}Detail perhitungan</summary>
          <div class="foldBody">
            <div class="scoreMeter"><i></i></div>
            <div class="thresholds"><span>Normal</span><span>Waspada</span><span>Siaga</span></div>
            <dl id="manualBreakdown"></dl>
            <a href="#model">Cara membaca skor ${icon('right')}</a>
          </div>
        </details>
      </section>
      <details id="archiveInputs"><summary>${icon('history')}Gunakan data riwayat</summary>
        <div id="examples" class="foldBody">${I.examples.map((e, i) => `<button data-example="${i}">${e.kab}<span>${fmtDate(e.tanggal, true)}</span>${icon('right')}</button>`).join('')}</div>
      </details>
    </aside>
  </div>`;
}
$('manual').innerHTML = manualForm();
bindFolds($('manual'));
const tracks = [...document.querySelectorAll('.track input')];
const fieldValues = () => fields.map((id) => $(id).valueAsNumber);
let limit = 150,
  manualEdited = false,
  sourceLabel = '',
  priorDaily = null;
const referenceDate = () => sim?.day ?? (state.history ? config.today : state.day);
const availableWeather = (k) => state.forecast[k]?.[referenceDate()];

function fillManual(k, values, source) {
  $('kab').value = k;
  for (const key of [...fields, 'bulan']) $(key).value = values[key];
  sourceLabel = source;
  priorDaily = null;
  updateManual();
}
function useWeather(k) {
  const row = availableWeather(k);
  if (!complete(row)) return false;
  const data = Object.fromEntries(M.features.map((key, i) => [key, row.x[i]]));
  fillManual(k, data, 'Cuaca ' + fmtDate(row.date, true));
  return true;
}
function prepareManual() {
  if (manualEdited) {
    updateWeatherButton();
    return;
  }
  const k = state.selected || $('kab').value;
  const r = sim?.rows[k];
  if (complete(r) && valid(sim.rain)) {
    const data = Object.fromEntries(M.features.map((key, i) => [key, r.x[i]]));
    fillManual(k, data, 'Simulasi ' + fmtDate(sim.date, true));
  } else if (!useWeather(k)) {
    fillManual(
      k,
      {
        ch_h0: 0,
        ch_h1: 0,
        ch_h2: 0,
        ch_h3: 0,
        akum_7: 0,
        akum_30: 0,
        kelembapan_tanah: I.sm_median,
        bulan: +todayWIB().slice(5, 7),
      },
      'Mulai dari nol'
    );
  }
}
function updateWeatherButton() {
  const row = availableWeather($('kab').value);
  $('useWeather').hidden = !complete(row);
  if (complete(row)) $('useWeather').title = 'Gunakan cuaca ' + fmtDate(row.date, true);
}
function validateManual(x) {
  const missing = x.findIndex((v) => !valid(v) || v < 0);
  if (missing !== -1) return [missing, 'Isi semua kolom dengan angka nol atau positif.'];
  if (x[6] < 0.03 || x[6] > 0.55) return [6, 'Kelembapan tanah harus antara 0,03 dan 0,55 m³/m³.'];
  const daily = sum(x.slice(0, 4));
  if (x[4] + 1e-9 < daily)
    return [4, 'Total 7 hari minimal ' + num(daily, 2) + ' mm, sesuai jumlah hujan empat hari.'];
  if (x[5] + 1e-9 < x[4]) return [5, 'Total 30 hari minimal sebesar total 7 hari.'];
  return [-1, ''];
}
function adjustTotals(x, target) {
  const daily = x.slice(0, 4);
  if (!daily.every((v) => valid(v) && v >= 0)) return;
  const total = sum(daily);
  if (priorDaily !== null && fields.slice(0, 4).includes(target?.id)) {
    const delta = total - priorDaily;
    if (valid(x[4]) && x[4] >= priorDaily - 1e-9) {
      if (valid(x[5]) && x[5] >= x[4] - 1e-9)
        $('akum_30').value = x[5] = +Math.max(total, x[5] + delta).toFixed(10);
      $('akum_7').value = x[4] = +Math.max(total, x[4] + delta).toFixed(10);
    }
  }
  priorDaily = total;
}
function updateWeatherArt(mm) {
  const valley = $('result').querySelector('.valley');
  const level = mm === 0 ? 0 : mm < 10 ? 1 : mm < 20 ? 2 : mm < 50 ? 3 : 4;
  if (valley.dataset.level === String(level)) return;
  valley.dataset.level = level;
  const old = valley.querySelector('.landscape');
  valley.insertAdjacentHTML('afterbegin', ridgeArt(mm));
  if (old) {
    old.remove();
    transitions.reveal(valley.firstElementChild, timings.medium);
  }
}
function renderManual(k, x, error) {
  const data = Object.fromEntries(fields.map((key, i) => [key, x[i]]));
  const vector = featureVector({ ...data, bulan: +$('bulan').value }, k);
  const p = error ? null : predict(vector),
    chance = chanceLabel(p, k);
  const number = $('manualChance'),
    status = $('manualStatus'),
    detail = $('result').querySelector('details');
  const next = error ? 'Cek input' : chance || 'Belum ada';
  if (number.textContent !== next) {
    number.classList.toggle('noNumber', !chance);
    number.innerHTML = chance ? chance.slice(0, -1).replace('<', '&lt;') + '<span>%</span>' : next;
    transitions.reveal(number, 210, 3);
  }
  $('resultPlace').textContent = k;
  status.className = error ? '' : 'flag ' + statusOf(p);
  status.textContent = error ? 'Belum dihitung' : statusOf(p);
  $('manualAmount').textContent = valid(x[0]) && x[0] >= 0 ? num(x[0], 1) + ' mm' : 'Isi hujan';
  $('manualMeaning').innerHTML = error || plainChance(p, k);
  $('manualMeaning').classList.toggle('invalid', !!error);
  $('jumpResult').querySelector('b').textContent = next;
  $('jumpResult').setAttribute('aria-label', 'Peluang banjir, ' + next + '. Lihat hasil simulasi');
  detail.hidden = !!error;
  updateWeatherArt(valid(x[0]) && x[0] >= 0 ? x[0] : 0);
  if (error) return;
  detail.querySelector('.scoreMeter').style.setProperty('--position', p * 100 + '%');
  const rows = [
    ['Skor risiko', scoreText(p)],
    ['Hujan 3 hari', num(vector[4], 1) + ' mm'],
    ['Elevasi stasiun', num(vector[8], 1) + ' m'],
    ['Bulan', months[vector[9] - 1]],
    ['Ambang Waspada', num(config.waspada, 3)],
    ['Ambang Siaga', num(config.siaga, 4)],
  ];
  $('manualBreakdown').innerHTML = rows
    .map(([name, v]) => `<dt>${name}</dt><dd>${v}</dd>`)
    .join('');
}
function updateManual(target) {
  const x = fieldValues();
  adjustTotals(x, target);
  if (!target || !tracks.some((track) => track.matches(':active')))
    limit = Math.max(
      150,
      ...x
        .slice(0, 4)
        .filter(valid)
        .map((v) => Math.ceil(v / 50) * 50)
    );
  for (const track of tracks) {
    const value = $(track.dataset.for).valueAsNumber;
    track.max = limit;
    track.value = valid(value) ? value : 0;
    track.parentElement.style.setProperty('--amount', (track.value * 100) / limit + '%');
    track.setAttribute('aria-valuetext', num(+track.value, 1) + ' mm');
  }
  $('soil').value = valid(x[6]) ? x[6] : I.sm_median;
  $('soil').style.setProperty('--rain', ((+$('soil').value - 0.03) / 0.52) * 100 + '%');
  $('soilPct').textContent =
    valid(x[6]) && x[6] >= 0.03 && x[6] <= 0.55 ? num(x[6] * 100, 1) + '%' : '';
  $('soil').setAttribute('aria-valuetext', $('soilPct').textContent);
  const [index, error] = validateManual(x);
  fields.forEach((key, i) => {
    const field = $(key);
    field.setAttribute('aria-invalid', String(i === index));
    field.nextElementSibling.textContent = valid(x[i]) ? num(x[i], i === 6 ? 3 : 1) : '';
  });
  $('manualError').hidden = !error;
  $('manualError').textContent = error;
  $('inputSource').textContent = sourceLabel;
  updateWeatherButton();
  renderManual($('kab').value, x, error);
}
$('inputs').oninput = (e) => {
  const target = e.target;
  if (target.id === 'kab' && !manualEdited && useWeather(target.value)) return;
  manualEdited = true;
  sourceLabel = 'Input manual';
  if (target.dataset.for || target.id === 'soil') {
    const field = $(target.dataset.for || 'kelembapan_tanah');
    field.value = target.value;
    updateManual(field);
  } else updateManual(target);
};
$('useWeather').onclick = () => {
  useWeather($('kab').value);
};
$('examples').onclick = (e) => {
  const button = e.target.closest('button');
  if (!button) return;
  const data = I.examples[+button.dataset.example];
  manualEdited = true;
  fillManual(data.kab, data, 'Arsip ' + fmtDate(data.tanggal, true));
  $('inputs').scrollIntoView({ behavior: 'smooth', block: 'start' });
};
$('jumpResult').onclick = () => $('result').scrollIntoView({ behavior: 'smooth', block: 'center' });
