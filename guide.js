const { tuning, akurasi_uji: accuracy, stasiun_dibuang: removed } = I.meta;
const params = tuning.param_terbaik.XGBoost;
const metrics = { presisi: 'Presisi', recall: 'Sensitivitas', f1: 'F1', pr_auc: 'PR-AUC' };
const f1 = (m) => (2 * m.tp) / (2 * m.tp + m.fp + m.fn);
const mcn = I.mcnemar;
const importance = Object.entries(I.imp).sort((a, b) => b[1] - a[1]);
const thresholdTest = [
  ['Presisi', S.presisi, W.presisi],
  ['Sensitivitas', S.recall, W.recall],
  ['F1', f1(S), f1(W)],
];

const guideSamples = [
  ['Semua hari', split.uji.persen, 'di seluruh wilayah uji'],
  ['Waspada', 100 * W.presisi, 'berstatus Waspada atau Siaga'],
  ['Siaga', 100 * S.presisi, 'berstatus Siaga'],
];
function dayExample(index) {
  const [label, rate, group] = guideSamples[index];
  const value = Math.round(rate);
  $('exampleCount').innerHTML =
    `Dari 100 hari ${group}, banjir tercatat pada sekitar <b>${value} hari</b>.`;
  $('exampleHint').textContent = `Frekuensi pada 2025 sebesar ${num(rate, index === 0 ? 2 : 1)}%.`;
  $('exampleNumber').textContent = value;
  $('explanation').dataset.level = label;
  $('exampleGrid')
    .querySelectorAll('i')
    .forEach((el, i) => el.classList.toggle('filled', i < value));
  $('explanation')
    .querySelectorAll('button')
    .forEach((el, i) => el.setAttribute('aria-pressed', String(index === i)));
}
function chapter(id, title) {
  return `<h2 id="${id}" tabindex="-1">${title}</h2>`;
}
const chapters = [
  ['calculation', 'rain', 'Cara hitung'],
  ['howOften', 'calendar', 'Frekuensi banjir'],
  ['validation', 'chart', 'Hasil uji'],
  ['limits', 'map', 'Cakupan peta'],
  ['unduhan', 'download', 'Data &amp; download'],
];
const detected = [
  ['Siaga', S.tp],
  ['Waspada', W.tp - S.tp],
  ['Normal', total - W.tp],
];

function guideIntro() {
  return `<div class="guideHero">
    ${ridgeArt(8)}
    <div class="guideDate">${icon('map')}Jawa Barat</div>
    <h1>Cara membaca<br><em>peluang banjir</em></h1>
    <p>Persentase menunjukkan peluang banjir di satu kabupaten atau kota pada hari yang dipilih.</p>
  </div>`;
}
function scoreChapter() {
  return `<section>
    ${chapter('calculation', 'Dari hujan ke warna peta')}
    <p>Model membaca hujan hari itu dan riwayat 30 hari terakhir, lalu memperhitungkan kelembapan tanah, ketinggian stasiun, dan bulan. Hasilnya berupa skor antara 0 dan 1.</p>
    <figure class="scoreExample">
      <figcaption>Batas tiap kategori risiko</figcaption>
      <div class="scoreScale" style="--watch:${100 * M.warning}%;--high:${100 * M.threshold}%">
        <div class="scoreBand"></div>
        <span>0</span><span class="watch">${num(M.warning, 2)}</span><span class="high">${num(M.threshold, 2)}</span><span>1</span>
      </div>
      <div class="scoreLegend">${['Normal', 'Waspada', 'Siaga'].map((name) => `<span class="flag ${name}">${name}</span>`).join('')}</div>
    </figure>
    <p>Warna mengikuti skor. Untuk menghitung persentase, kami melihat seberapa sering banjir tercatat pada kondisi serupa. Karena itu, sebuah wilayah bisa berstatus Siaga meski peluang banjirnya di bawah 50%.</p>
    <a class="simulationLink" href="#simulasi">${icon('rain')}Coba ubah curah hujan ${icon('right')}</a>
    <details><summary>Sepuluh input dan batas risiko</summary><div class="foldBody">
      <ul class="inputsList">
        <li>Hujan pada tanggal pilihan dan masing-masing dari tiga hari sebelumnya.</li>
        <li>Total hujan selama 3, 7, dan 30 hari hingga tanggal pilihan.</li>
        <li>Kelembapan tanah, ketinggian rata-rata stasiun, dan bulan.</li>
      </ul>
      <p>Model XGBoost memberi skor antara 0 dan 1. Skor di bawah ${num(M.warning, 2)} masuk kategori Normal. Waspada dimulai dari ${num(M.warning, 2)} dan Siaga dari sekitar ${num(M.threshold, 4)}. Status ditentukan sebelum angka dibulatkan.</p>
      <p>Untuk menghitung persentase di ${covered.length} wilayah, kami memakai ${num(split.validasi.baris)} pengamatan tahun ${split.validasi.periode}. Kalibrasi menggunakan regresi logistik pada logit skor. Persentase hanya muncul jika skor berada dalam rentang kalibrasi. Cimahi memakai catatan lokal.</p>
    </div></details>
    <details><summary>Data pelatihan dan bobot input</summary><div class="foldBody">
      <p>Dari ${I.meta.stasiun_total} stasiun, ${I.meta.stasiun_dipakai} memenuhi syarat kelengkapan. Ada ${num(I.flood)} hari banjir dari ${num(I.rows)} pengamatan di ${covered.length} wilayah. Bobot kelas banjir dalam pelatihan sebesar ${num(I.meta.bobot_kelas, 2)}.</p>
      <table>
        <thead><tr><th scope="col">Tahap</th><th scope="col">Tahun</th><th scope="col">Baris</th><th scope="col">Hari banjir</th></tr></thead>
        <tbody>${Object.values(split)
          .map(
            (row, i) =>
              `<tr><th scope="row">${['Latih', 'Validasi', 'Uji'][i]}</th><td>${row.periode.replace('-', ' sampai ')}</td><td>${num(row.baris)}</td><td>${num(row.hari_banjir)}</td></tr>`
          )
          .join('')}</tbody>
      </table>
      <figure>
        <figcaption>Bobot relatif input dalam model</figcaption>
        ${importance.map(([k, v]) => `<div class="importance"><span>${labels[M.features.indexOf(k)]}</span><div aria-hidden="true"><i style="width:${(100 * v) / importance[0][1]}%"></i></div>${num(v * 100, 2)}%</div>`).join('')}
        <figcaption>Bobot ini berlaku untuk keseluruhan model. Peran tiap input bisa berbeda menurut tanggal dan wilayah.</figcaption>
      </figure>
    </div></details>
  </section>`;
}
function frequencyChapter() {
  return `<section id="explanation" aria-labelledby="howOften">
    ${chapter('howOften', 'Seberapa sering banjir tercatat?')}
    <p>Pilih kelompok hari untuk melihat catatan banjir tahun 2025. Setiap kotak mewakili satu hari di satu wilayah.</p>
    <div class="exampleTabs" role="group" aria-label="Pilih kelompok hari">
      ${guideSamples.map(([name], i) => `<button type="button" class="${i ? 'flag ' + name : ''}" aria-pressed="false">${name}${i === 1 ? '<span class="alsoHigh"> atau Siaga</span>' : ''}</button>`).join('')}
    </div>
    <div class="exampleReading">
      <div id="exampleGrid" aria-hidden="true">${Array.from({ length: 100 }, (_, i) => `<i style="--delay:${Math.min(i, 12) * 23}ms"></i>`).join('')}</div>
      <div aria-live="polite" aria-atomic="true">
        <div class="dayFraction" aria-hidden="true"><strong id="exampleNumber"></strong> dari 100 hari</div>
        <p id="exampleCount"></p>
        <p id="exampleHint"></p>
      </div>
    </div>
    <p class="exampleCaption">Kotak berwarna menandai hari banjir. Di peta, peluang tiap wilayah berubah mengikuti kondisi pada tanggal pilihan.</p>
  </section>`;
}
function evaluationChapter() {
  return `<section>
    ${chapter('validation', 'Hasil uji tahun 2025')}
    <p>Dari ${num(split.uji.baris)} pengamatan di ${covered.length} wilayah, banjir tercatat pada ${total} hari. Beberapa kejadian di wilayah dan tanggal yang sama dihitung sekali.</p>
    <figure class="eventChart">
      <figcaption>Status pada ${total} hari banjir</figcaption>
      <div class="eventBar" aria-hidden="true">${detected.map(([name, n]) => `<i class="${name}" style="width:${(100 * n) / total}%"></i>`).join('')}</div>
      <dl>${detected.map(([name, n]) => `<div><dt class="flag ${name}">${name}</dt><dd>${n} hari</dd></div>`).join('')}</dl>
    </figure>
    <p>Model memberi status Waspada atau Siaga pada <b>${W.tp} dari ${total} hari banjir</b>. Pengujian memakai hujan yang tercatat pada hari kejadian. Untuk besok dan lusa, peta memakai prakiraan cuaca.</p>
    <details><summary>Presisi, sensitivitas, dan kurva hasil uji</summary><div class="foldBody">
      <p>Presisi (<i lang="en">precision</i>) mengukur bagian peringatan yang sesuai dengan catatan banjir. <i lang="en">Recall</i> (sensitivitas) mengukur bagian hari banjir yang berhasil ditemukan. F1 merangkum keduanya dengan rata-rata harmonik.</p>
      <table>
        <caption>Hasil model yang digunakan di peta</caption>
        <thead><tr><th scope="col">Ukuran</th><th scope="col">Siaga</th><th scope="col">Waspada atau Siaga</th></tr></thead>
        <tbody>${thresholdTest.map(([name, a, b]) => `<tr><th scope="row">${name}</th><td>${num(a, 4)}</td><td>${num(b, 4)}</td></tr>`).join('')}
        <tr><th scope="row">PR-AUC</th><td colspan="2">${num(I.pr_auc, 4)} untuk seluruh ambang</td></tr></tbody>
      </table>
      <p>Dari ${total} hari banjir, ${S.tp} masuk kategori Siaga (${pct(S.tp / total)}). Jika Waspada ikut dihitung, jumlahnya menjadi ${W.tp} hari (${pct(W.tp / total)}).</p>
      <p>Dari ${S.alarm} peringatan Siaga, ada ${S.tp} yang sesuai dengan catatan banjir dan ${S.fp} tanpa catatan banjir. Sebanyak ${S.fn} hari banjir berada di bawah batas Siaga.</p>
      <figure class="prCurve">${precisionRecall()}
        <figcaption>Kurva presisi dan sensitivitas pada berbagai ambang. Garis putus-putus menunjukkan acuan acak sebesar ${num(I.base, 3)}. Kami menghitung PR-AUC dengan metode <i lang="en">average precision</i>.</figcaption>
      </figure>
      <p>Akurasi XGBoost pada data uji 2025 sebesar ${num(100 * accuracy.XGBoost, 1)}%. Angka ini terlihat tinggi, tetapi model yang selalu menebak &ldquo;tidak banjir&rdquo; juga mencapai akurasi ${num(100 * accuracy.selalu_tidak_banjir, 1)}% karena hari banjir hanya sekitar ${num(split.uji.persen)}%. Karena itu, evaluasi utama memakai presisi, recall, F1, dan PR-AUC.</p>
    </div></details>
    <details id="comparisonTest"><summary>XGBoost dan Random Forest</summary><div class="foldBody">
      <p>Kami membandingkan ${tuning.konfigurasi.XGBoost} konfigurasi XGBoost dan ${tuning.konfigurasi['Random Forest']} konfigurasi Random Forest dengan ${tuning.metode.split(' pada')[0]}. Di setiap putaran, data latih mendahului data yang dinilai.</p>
      <p>Model dipilih berdasarkan PR-AUC data validasi 2024. Data 2025 hanya dipakai untuk pengujian akhir.</p>
      <p>${I.meta.pemilihan_model.replaceAll('.', ',')}. XGBoost terpilih memakai ${params.n_estimators} pohon dengan kedalaman maksimum ${params.max_depth}, <i>learning rate</i> ${num(params.learning_rate, 2)}, dan <i>min_child_weight</i> ${params.min_child_weight}. Tiap pohon memakai ${pct(params.subsample)} baris dan ${pct(params.colsample_bytree)} fitur.</p>
      <table class="modelCompare">
        <caption>Rata-rata dan simpangan baku dari lima pelatihan per model</caption>
        <thead><tr><th scope="col">Ukuran</th>${Object.keys(cmp)
          .map((k) => `<th scope="col">${k}</th>`)
          .join('')}</tr></thead>
        <tbody>${Object.entries(metrics)
          .map(
            ([key, title]) =>
              `<tr><th scope="row">${title}</th>${Object.values(cmp)
                .map(
                  (model) =>
                    `<td>${num(model[key][0], 4)} <span>&plusmn; ${num(model[key][1], 4)}</span></td>`
                )
                .join('')}</tr>`
          )
          .join('')}</tbody>
      </table>
      <table>
        <caption>Uji McNemar dengan koreksi kontinuitas</caption>
        <tbody>
          <tr><th scope="row">XGBoost benar, Random Forest salah</th><td>${mcn.rf_salah_xgb_benar}</td></tr>
          <tr><th scope="row">Random Forest benar, XGBoost salah</th><td>${mcn.rf_benar_xgb_salah}</td></tr>
          <tr><th scope="row">Chi-kuadrat</th><td>${num(mcn.statistik, 2)}</td></tr>
          <tr><th scope="row">Nilai p</th><td>${mcn.p_value < 0.001 ? '&lt; 0,001' : num(mcn.p_value, 3)}</td></tr>
        </tbody>
      </table>
      <p>Hasil kedua model ${mcn.p_value < 0.05 ? 'berbeda signifikan' : 'tidak berbeda signifikan'} pada taraf 5%. ${I.meta.mcnemar_5_pelatihan_p.every((p) => p < 0.001) ? 'Kelima pelatihan memberi p &lt; 0,001.' : ''}</p>
    </div></details>
  </section>`;
}
function coverageChapter() {
  return `<section>
    ${chapter('limits', 'Apa yang bisa dibaca dari peta?')}
    <p>Persentase berlaku untuk satu kabupaten atau kota selama satu hari. Peluang di tiap lingkungan bisa berbeda. Peta memakai satu titik cuaca per wilayah sehingga tinggi air, luas genangan, dan luapan dari hulu tidak terlihat di sini.</p>
    <details><summary>Rentang waktu dan data tanah</summary><div class="foldBody">
      <p>Grafik menampilkan 30 hari terakhir, hari ini, dan dua hari ke depan dalam WIB. Kami menggabungkan tiga lapisan tanah dengan bobot 1, 2, dan 4 sesuai ketebalannya, lalu merata-ratakan kelembapan selama 24 jam.</p>
    </div></details>
    <details id="cimahi"><summary>Bagaimana peluang di Cimahi dihitung?</summary><div class="foldBody">
      <p>Di Cimahi, 79 laporan banjir jatuh pada 40 tanggal berbeda selama 2020 sampai 2025. Jika beberapa lokasi terdampak pada tanggal yang sama, hari itu dihitung sekali.</p>
      <p>Stasiun Cimahi kehilangan ${num(removed.Cimahi.missing_persen, 2)}% catatan hujan. Batas penelitian ${I.meta.aturan_data_hilang_persen}%, jadi pelatihan dan hasil uji utama tetap mencakup 26 wilayah.</p>
      <p>Peta memakai data cuaca Open-Meteo di koordinat stasiun Cimahi. Model XGBoost dan batas kategori tetap sama. Untuk mengubah skor menjadi persentase, kami mencocokkannya dengan 32 hari banjir dari 1.827 hari di Cimahi pada 2020 sampai 2024.</p>
      <h3>Data dan hasil uji Cimahi</h3>
      <p>Dalam uji terpisah tahun 2025, banjir tercatat pada 8 dari 365 hari. Peluang rata-rata dari model 1,75%, sedangkan frekuensi tercatat 2,19%. Dengan delapan hari banjir, ketepatan untuk kejadian langka masih sulit diukur.</p>
      <p>Brier score sebesar 0,02129, sedikit lebih rendah dari 0,02146 jika memakai rata-rata 2020 sampai 2024 setiap hari. Nilai yang lebih kecil berarti kesalahan lebih rendah. Uji ini memakai arsip cuaca pada hari kejadian. Akurasi untuk besok dan lusa belum diukur terpisah.</p>
      <p>Hujan dari arsip Open-Meteo dan kelembapan tanah dari ERA5-Land dihitung menurut WIB. Titik acuan berada di 6,869&deg; LS dan 107,556&deg; BT, pada elevasi 779 m. Indeks BNPB 8,93 berlaku untuk tahun 2025 dan hanya ditampilkan di Riwayat.</p>
      <p><a href="scripts/cimahi.csv" download>Download data harian Cimahi (CSV)</a></p>
      <p><a href="https://data.mendeley.com/datasets/d7j3s64vvr/3" target="_blank" rel="noopener">Katalog banjir Jawa Barat</a></p>
      <p><a href="https://open-meteo.com/en/docs/historical-weather-api" target="_blank" rel="noopener">Arsip cuaca Open-Meteo</a></p>
      <a href="${irbi.url}" target="_blank" rel="noopener">Lihat IRBI 2025, baris 423</a>
    </div></details>
    <details><summary>Apa yang berubah saat simulasi?</summary><div class="foldBody">
      <p>Penggeser menerima 0 sampai 150 mm per hari. Saat hujan satu hari diubah, total 3, 7, dan 30 hari ikut berubah. Input lain tetap. Tambahan hujan bisa menaikkan, menurunkan, atau mempertahankan risiko karena model membaca semua input bersama.</p>
      <a href="#manual">Coba input manual</a>
    </div></details>
  </section>`;
}

$('model').innerHTML = `<article>
  ${guideIntro()}
  <div class="guideColumns">
    <div class="contents" role="group" aria-label="Langsung ke bagian">
      ${chapters.map(([id, glyph, name]) => `<button data-section="${id}">${icon(glyph)}${name}</button>`).join('')}
    </div>
    <div class="chapters">
      ${scoreChapter()}${frequencyChapter()}${evaluationChapter()}${coverageChapter()}${downloadChapter()}
    </div>
  </div>
</article>`;
bindFolds($('model'));
const chapterLinks = [...$('model').querySelectorAll('[data-section]')];
for (const button of chapterLinks) {
  button.onclick = () => {
    const heading = $(button.dataset.section);
    heading.focus({ preventScroll: true });
    heading.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
}
function markChapter() {
  if ($('model').hidden) return;
  const active =
    chapterLinks.findLast(
      (button) => $(button.dataset.section).getBoundingClientRect().top <= innerHeight * 0.32
    ) || chapterLinks[0];
  if (active.hasAttribute('aria-current')) return;
  for (const button of chapterLinks) {
    if (button === active) button.setAttribute('aria-current', 'location');
    else button.removeAttribute('aria-current');
  }
}
$('readingPages').addEventListener('scroll', markChapter, { passive: true });
window.addEventListener('scroll', markChapter, { passive: true });
new ResizeObserver(markChapter).observe($('model'));
$('explanation')
  .querySelectorAll('button')
  .forEach((button, i) => (button.onclick = () => dayExample(i)));
dayExample(2);
