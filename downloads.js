const downloads = [
  [
    'dataset_fitur.csv',
    '8,3 MB',
    `Tabel siap latih berisi ${num(I.rows)} baris, satu wilayah per hari, ${M.features.length} fitur dan label banjir.`
  ],
  [
    'kelembapan_tanah_openmeteo.csv',
    '2,9 MB',
    `Kelembapan tanah harian per wilayah dari Open-Meteo, 2020 sampai 2025.`
  ],
  ['pipeline_banjir_jabar.py', '16,3 KB', `Kode pengolahan data mentah hingga pemilihan model.`],
  ['latih_model_banjir.ipynb', '10,6 KB', `Notebook pelatihan bertahap untuk Google Colab.`],
  [
    'model_xgboost.json',
    '613,8 KB',
    `Model terpilih dengan ${M.trees.length} pohon dalam format asli XGBoost.`
  ],
  ['results.json', '14,5 KB', `Pembagian data, metrik kedua model dan uji McNemar.`],
  ['tuning_XGBoost.csv', '1,1 KB', `PR-AUC tiap konfigurasi XGBoost.`],
  ['tuning_Random_Forest.csv', '0,6 KB', `PR-AUC tiap konfigurasi Random Forest.`],
  ['gambar_kurva_pr.png', '104,3 KB', `Kurva presisi dan sensitivitas dalam laporan.`],
  ['gambar_kepentingan_fitur.png', '151,5 KB', `Grafik kepentingan fitur dalam laporan.`]
];
function downloadChapter() {
  const rows = downloads.map(
    ([name, size, description], index) => `
    <tr>
      <th scope="row">${name.replaceAll('_', '_<wbr>')}</th>
      <td>${description}</td>
      <td>${name.split('.').pop().toUpperCase()}</td>
      <td id="fileSize${index}">${size}</td>
      <td><a href="unduhan/${name}" download="${name}" aria-label="Download ${name}" aria-describedby="fileSize${index}">Download</a></td>
    </tr>`
  );
  return `<section class="sources">
    ${chapter('unduhan', 'Data &amp; download')}
    <p>Catatan dari ${I.meta.stasiun_total} stasiun hujan dan ${num(I.meta.kejadian_banjir_total)} kejadian banjir mencakup tahun 2020 sampai 2025. Sebanyak ${num(G.events.length)} kejadian memiliki koordinat di peta.</p>
    <details><summary>Sumber data dan batas wilayah</summary><div class="foldBody">
      <p>Saputra, H., Dasanto, B. D., Tarigan, S. D., Santikayasa, I. P., &amp; Darmawan, Y. (2026).
      <a href="https://doi.org/10.17632/d7j3s64vvr.3"><i lang="en">Daily Rainfall Observations from 460 Stations and Flood Event Records across West Java, Indonesia (2020-2025)</i></a>.
      Mendeley Data, versi 3, CC BY 4.0.</p>
      <p><a href="https://open-meteo.com/">Open-Meteo</a> (Zippenfenig, 2023, <a href="https://doi.org/10.5281/zenodo.7970649">Zenodo</a>), <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>, menyediakan kelembapan tanah historis dan prakiraan cuaca harian.</p>
      <p>Batas kabupaten dan kota dari <a href="https://www.geoboundaries.org/">geoBoundaries IDN ADM2</a>, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</p>
      <p>Indeks banjir tahunan Kota Cimahi dari <a href="${irbi.url}">IRBI 2025 BNPB</a>.</p>
    </div></details>
    <table id="downloadTable">
      <caption>Data olahan, kode dan hasil penelitian</caption>
      <thead><tr>${['Nama file', 'Isi', 'Format', 'Ukuran', 'Link'].map(label => `<th scope="col">${label}</th>`).join('')}</tr></thead>
      <tbody>${rows.join('')}</tbody>
    </table>
  </section>`;
}
