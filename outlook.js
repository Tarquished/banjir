function calibrated(score, k) {
  const { model, trees, threshold } = calibration;
  const { a, b, low, high } = k === cimahi ? localCalibration : calibration;
  if (!valid(score) || score < low || score > high) return null;
  if (M.kind !== model || M.trees.length !== trees || M.threshold !== threshold) return null;
  return 1 / (1 + Math.exp(-a * Math.log(score / (1 - score)) - b));
}
function chanceLabel(score, k) {
  const p = calibrated(score, k);
  return p === null ? '' : p < 0.01 ? '<1%' : Math.round(100 * p) + '%';
}
function plainChance(p, k) {
  const estimate = calibrated(p, k);
  if (estimate === null)
    return 'Skor pada tanggal ini berada di luar rentang data kalibrasi. Hanya kategori risiko yang tersedia.';
  if (estimate < 0.01) return 'Peluang banjir diperkirakan kurang dari 1%.';
  return `Dari 100 hari dengan kondisi serupa, setidaknya satu banjir diperkirakan terjadi pada sekitar <b>${Math.round(estimate * 100)} hari</b>.`;
}
function explainChance(k, p) {
  const label = chanceLabel(p, k);
  const near =
    label && [config.waspada, config.siaga].some((limit) => chanceLabel(limit, k) === label);
  return `<details class="explainRisk odds"><summary>${detailIcon('question')}${!label ? 'Mengapa persentasenya kosong?' : k === cimahi ? 'Bagaimana perhitungan di Cimahi?' : 'Apa arti persentase ini?'}</summary>
    <div class="foldBody">
    <p>${plainChance(p, k)}</p>
    ${k === cimahi ? '<p>Untuk Cimahi, skor cuaca disesuaikan dengan hari banjir yang tercatat di kota ini pada 2020 sampai 2024. Kategori warna mengikuti batas skor yang sama di seluruh peta.</p>' : ''}
    <p>Yang dihitung adalah peluang setidaknya satu kejadian banjir di ${localName(k)} pada tanggal pilihan. Peluang di masing-masing lingkungan bisa berbeda.</p>
    ${near ? '<p>Persentase dibulatkan. Di dekat batas kategori, dua wilayah bisa memiliki angka yang sama dan kategori berbeda.</p>' : ''}
    <a href="#model">Cara membaca peta ${icon('right')}</a>
    </div></details>`;
}
let outlookStart = null;
function dayTitle(i) {
  return ['Kemarin', 'Hari ini', 'Besok', 'Lusa'][i - config.today + 1] || shortDay(state.dates[i]);
}
function trendLine(days) {
  const upcoming = days.filter((d) => d.i >= config.today);
  const recent = upcoming.length >= 2,
    range = recent ? upcoming : days;
  if (range.some((d) => !valid(d.p))) return 'Sebagian tanggal belum memiliki data lengkap.';
  const first = range[0],
    rank = (d) => ['Normal', 'Waspada', 'Siaga'].indexOf(statusOf(d.p));
  const high = range.reduce((a, b) => (rank(a) >= rank(b) ? a : b));
  if (range.every((d) => rank(d) === rank(first))) {
    return recent
      ? `Risiko diperkirakan tetap ${statusOf(first.p)} hingga ${dayTitle(range.at(-1).i).toLowerCase()}.`
      : `Risiko tetap ${statusOf(first.p)} selama empat hari ini.`;
  }
  const other = rank(high) > rank(first) ? high : range.find((d) => rank(d) < rank(first));
  const desc = rank(other) > rank(first) ? 'naik' : 'turun';
  return `${dayTitle(other.i)}, risiko ${recent ? 'diperkirakan ' : ''}${desc} ke ${statusOf(other.p)}.`;
}

function ribbon(days, k) {
  const y = (d) => {
    const value = calibrated(d?.p, k);
    return value === null ? null : 36 - (30 * value) / calibrated(calibration.high);
  };
  const tone = (d) =>
    valid(d?.p)
      ? { Normal: ink.normal, Waspada: ink.warning, Siaga: ink.alert }[statusOf(d.p)]
      : ink.line;

  const segments = days
    .map((d, i) => {
      const h = y(d);
      if (h === null) return '';
      const prev = y(days[i - 1]),
        next = y(days[i + 1]),
        x = 50 + i * 100,
        color = tone(d);
      const left =
        prev === null
          ? `M${x - 46} ${h}H${x}`
          : `M${x - 50} ${(prev + h) / 2}C${x - 38} ${(prev + 3 * h) / 4} ${x - 26} ${h} ${x} ${h}`;
      const right =
        next === null
          ? `H${x + 46}`
          : `C${x + 26} ${h} ${x + 38} ${(next + 3 * h) / 4} ${x + 50} ${(next + h) / 2}`;
      return `<path d="${left + right}V44H${x - (prev === null ? 46 : 50)}Z" fill="${color}" opacity=".13"/><path d="${left + right}" stroke="${color}" stroke-width="3.3" fill="none" stroke-linecap="round"/>`;
    })
    .join('');
  return `<svg class="forecastRibbon" viewBox="0 0 400 44" preserveAspectRatio="none" aria-hidden="true">${segments}</svg>`;
}
let pickingDay = false;
function riskOutlook(k) {
  if (waitingRisk() || sim || state.history) return '';
  const i = state.day;
  if (
    outlookStart === null ||
    i < outlookStart ||
    i > outlookStart + 3 ||
    (!pickingDay && i >= config.today)
  )
    outlookStart = Math.min(Math.max(0, i - 1), state.dates.length - 4);
  const days = Array.from({ length: 4 }, (_, j) => {
    const i = outlookStart + j;
    return { i, p: state.forecast[k]?.[i]?.p };
  });
  return `<section class="outlook" aria-label="Tren risiko banjir empat hari">
    <div class="outlookHead"><h3>Tren 4 hari</h3><button id="seeWeek" type="button">Grafik hujan ${icon('right')}</button></div>
    <div class="forecastDays" role="group" aria-label="Pilih hari" style="--slot:${i - outlookStart}">
      ${ribbon(days, k)}
      ${days
        .map(({ i, p }) => {
          const risk = valid(p) ? statusOf(p) : 'Belum ada',
            chance = chanceLabel(p, k);
          const date = fmtDate(state.dates[i], true);
          return `<button type="button" data-day="${i}" aria-label="${date}, ${risk}${chance ? ', peluang ' + chance : ''}" aria-pressed="${state.day === i}">
          <span>${dayTitle(i)}</span><b>${chance || (valid(p) ? '<span class="noEstimate">Tanpa %</span>' : '&nbsp;')}</b><small>${risk}</small>
        </button>`;
        })
        .join('')}
    </div>
    <p class="outlookNote" aria-live="polite">${trendLine(days)}</p>
  </section>`;
}
function bindOutlook(detail) {
  const group = detail.querySelector('.forecastDays');
  if (!group) return;
  group.onclick = (e) => {
    const target = e.target.closest('button[data-day]');
    if (!target) return;
    const before = state.day,
      old = outlookStart,
      day = Number(target.dataset.day);
    if (before === day) return;
    pickingDay = true;
    try {
      seek(day);
    } finally {
      pickingDay = false;
    }
    const next = detail.querySelector('.forecastDays');
    const btn = next.querySelector('[aria-pressed=true]');
    if (
      old === outlookStart &&
      typeof KeyframeEffect !== 'undefined' &&
      'pseudoElement' in KeyframeEffect.prototype
    ) {
      const offset = (before - day) * 100;
      next.animate([{ transform: `translateX(${offset}%)` }, { transform: 'translateX(0)' }], {
        duration: timings.medium,
        easing: timings.ease,
        pseudoElement: '::before',
      });
    }
    btn.focus({ preventScroll: true });
  };
  group.onkeydown = (e) => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return;
    e.preventDefault();
    const next =
      e.key === 'Home'
        ? 0
        : e.key === 'End'
          ? 3
          : state.day - outlookStart + (e.key === 'ArrowLeft' ? -1 : 1);
    group.querySelectorAll('button')[Math.max(0, Math.min(3, next))].click();
  };
}
