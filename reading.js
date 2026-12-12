function detailIcon(name) {
  const drawing = {
    question:
      'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M8.7 9a3.3 3.3 0 1 1 5.1 2.8c-1.3.8-1.8 1.2-1.8 2.7M12 17.7v.2',
    bars: 'M3 20h18M5 16V9h3v7M11 16V4h3v12M17 16v-5h3v5',
    math: 'M4 7h7M7.5 3.5v7M15 7h6M5 15l5 5M10 15l-5 5M15 16h6M15 19h6',
    hill: 'M2 19l9-15 6 10 2-3 4 8H2M8 9l2 1 2-1 2 1',
    soil: 'M12 2c-1 2-4.5 5.2-4.5 8a4.5 4.5 0 0 0 9 0c0-2.8-3.5-6-4.5-8zM3 18h18M6 21h3m3 0h6'
  };
  return drawing[name]
    ? `<svg class="icon" viewBox="0 0 24 24" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" stroke="currentColor" fill="none" aria-hidden="true"><path d="${drawing[name]}"/></svg>`
    : icon(name);
}
function dailySummary(k, r) {
  const day = state.day,
    date = fmtDate(state.dates[day], true),
    past = day < config.today;
  const when = (!past || day === config.today - 1 ? dayTitle(day) + ', ' : '') + date;
  const mm = r?.x[0],
    rain = valid(mm) ? num(mm, 1) + ' mm' : 'Belum ada data';
  if (!valid(r?.p))
    return `<p class="noWeather">Data cuaca ${date} belum lengkap. Peluang banjir belum tersedia.</p>${riskOutlook(k)}`;
  const name = statusOf(r.p),
    chance = chanceLabel(r.p, k);
  const rainTitle = past ? 'Curah hujan' : 'Prakiraan hujan';
  const number = chance ? chance.slice(0, -1).replace('<', '&lt;') : '';
  const result = number ? `<b>${number}<span>%</span></b>` : '<strong>Belum tersedia</strong>';
  return `<section class="assessment" aria-label="Peluang banjir ${date}">
    <div class="valley ${name}">
      ${valid(mm) ? ridgeArt(mm) : ''}
      <time datetime="${state.dates[day]}">${when}</time>
      <div class="chanceHero">${result}<span>Peluang banjir</span></div>
    </div>
    <div class="conditions">
      <div class="condition"><span>${k === cimahi ? 'Risiko lokal' : 'Risiko banjir'}</span><strong class="riskResult flag ${name}">${name}</strong></div>
      <div class="condition localRain"><span>${rainTitle}</span><strong>${icon('rain')}${rain}</strong></div>
    </div>
  </section>${riskOutlook(k)}`;
}
function inputDetails(k, r) {
  const { x, p, date } = r;
  const chance = chanceLabel(p, k),
    days = daysFrom(date),
    max = Math.max(1, ...x.slice(0, 4));
  const rain = [3, 2, 1, 0]
    .map(j => {
      const iso = days[config.today - j];
      return `<div class="rainDay${j === 0 ? ' chosen' : ''}"><dt><time datetime="${iso}">${shortDay(iso)}</time></dt>
      <dd data-input="${j}"><span>${num(x[j], 1)}</span><i aria-hidden="true" style="--amount:${(100 * x[j]) / max}%"></i></dd></div>`;
    })
    .join('');
  const windowTotals = [3, 7, 30]
    .map(
      (n, j) =>
        `<div><dt>${n} hari</dt><dd data-input="${4 + j}">${num(x[4 + j], 1)} <small>mm</small></dd></div>`
    )
    .join('');
  const place = localName(k),
    when = fmtDate(date, true);
  return `<details class="explainRisk inputDetails">
    <summary>${detailIcon('bars')}Detail cuaca dan wilayah</summary>
    <div class="foldBody">
      <div class="dataHeading"><h3>Curah hujan</h3><span>mm per hari</span></div>
      <dl class="rainDays" aria-label="Curah hujan harian dalam milimeter">${rain}</dl>
      <h3>Total hujan</h3>
      <dl class="rainTotals">${windowTotals}</dl>
      <p class="dataNote">Ketiga periode berakhir pada ${shortDay(date)}.</p>
      <dl class="groundValues">
        <div><dt>${detailIcon('soil')}Kelembapan tanah</dt><dd data-input="7">${num(x[7] * 100, 1)}%</dd></div>
        <div><dt>${detailIcon('hill')}${k === cimahi ? 'Elevasi stasiun Cimahi' : 'Ketinggian rata-rata stasiun'}</dt><dd data-input="8">${num(x[8], 1)} m</dd></div>
        <div><dt>${icon('calendar')}Bulan</dt><dd data-input="9">${months[x[9] - 1]}</dd></div>
      </dl>
      <div class="dataConclusion">
        <span>${when}</span>
        <p>${chance ? `Berdasarkan data ini, perkiraan peluang banjir di ${place} sebesar <b>${chance}</b>.` : `Data di ${place} masuk kategori <b>${statusOf(p)}</b>. Persentase belum tersedia.`}</p>
      </div>
    </div>
  </details>`;
}
function riskExplanation(k, r) {
  if (!valid(r?.p)) return '';
  const { p, x } = r,
    name = statusOf(p),
    label = chanceLabel(p, k);
  const inputValue = (v, i) =>
    !valid(v)
      ? 'Tidak tersedia'
      : i === 9
        ? months[v - 1]
        : num(v, i === 7 ? 4 : 2) + (i === 7 ? ' m&sup3;/m&sup3;' : i === 8 ? ' m' : ' mm');
  const inputNames = [
    'Hujan tanggal pilihan',
    'Hujan 1 hari sebelumnya',
    'Hujan 2 hari sebelumnya',
    'Hujan 3 hari sebelumnya',
    'Total 3 hari',
    'Total 7 hari',
    'Total 30 hari',
    'Kelembapan tanah',
    k === cimahi ? 'Elevasi stasiun Cimahi' : 'Elevasi rata-rata stasiun',
    'Bulan'
  ];
  const range =
    name === 'Normal'
      ? 'di bawah batas Waspada'
      : name === 'Waspada'
        ? 'di antara batas Waspada dan Siaga'
        : 'di atas atau tepat pada batas Siaga';
  return (
    inputDetails(k, r) +
    `<details class="explainRisk calculus">
    <summary>${detailIcon('math')}Rincian perhitungan</summary>
    <div class="foldBody">
      <h3>Dari data ke skor</h3>
      <p>${M.kind} mengolah 10 masukan dengan ${M.trees.length} pohon keputusan. Setiap pohon mengenali pola dari catatan hujan dan banjir tahun 2020 sampai 2023.</p>
      <p>Skor gabungannya <strong>${scoreText(p)}</strong> dari 1, ${range}.</p>
      <div class="scoreMeter" aria-hidden="true" style="--position:${p * 100}%"><i></i></div>
      <div class="thresholds"><span>Normal</span><span>Waspada</span><span>Siaga</span></div>
      <p>Model menentukan status sebelum membulatkan skor untuk tampilan.</p>
      <h3>Dari skor ke peluang</h3>
      <p>${k === cimahi ? 'Kalibrasi lokal memakai 32 hari banjir dari 1.827 hari di Cimahi pada 2020 sampai 2024. Data hujan dan tanah berasal dari Open-Meteo di titik stasiun Cimahi.' : 'Kalibrasi menyesuaikan skor dengan seberapa sering banjir tercatat pada kondisi serupa di tahun 2024.'} ${!label ? 'Skor ini berada di luar rentang kalibrasi.' : `Hasil untuk ${fmtDate(r.date, true)} adalah <b>${label}</b>.`}</p>
      <details class="inputsUsed"><summary>Nilai masukan model</summary><dl>${x.map((v, i) => `<dt>${inputNames[i]}</dt><dd>${inputValue(v, i)}</dd>`).join('')}</dl></details>
      ${complete(r) ? `<button type="button" id="tryRain">Simulasikan hujan di ${k} ${icon('right')}</button>` : ''}
    </div></details>`
  );
}

function bindFolds(root) {
  if (!Element.prototype.animate) return;
  for (const panel of root.querySelectorAll('details')) {
    const heading = panel.querySelector(':scope > summary');
    if (!heading || !heading.nextElementSibling) continue;
    const body = document.createElement('div');
    body.className = 'foldReveal';
    while (heading.nextSibling) body.append(heading.nextSibling);
    panel.append(body);
    let motion = null;
    heading.addEventListener('click', event => {
      event.preventDefault();
      const expanding = !panel.open || panel.classList.contains('closing');
      const from = panel.open ? body.getBoundingClientRect().height : 0;
      motion?.cancel();
      panel.classList.toggle('closing', !expanding);
      panel.open = true;
      const height = body.scrollHeight;
      const to = expanding ? height : 0;
      const duration = Math.min(480, 250 + height * 0.28);
      motion = body.animate([{ height: from + 'px' }, { height: to + 'px' }], {
        duration: expanding ? duration : duration * 0.8,
        easing: timings.ease
      });
      motion.onfinish = () => {
        panel.open = expanding;
        panel.classList.remove('closing');
        motion = null;
      };
    });
  }
}
