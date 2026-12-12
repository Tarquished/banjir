// Contoh untuk menjelaskan kategori, terpisah dari wilayah yang dipilih.
const guideSamples=[
  [.10,'Peluang di bawah sekitar 4% masuk kategori Normal. Banjir setempat tetap bisa terjadi.'],
  [.24,'Waspada dimulai pada peluang sekitar 4%. Perubahan risiko bisa dilihat di grafik empat hari.'],
  [.78,'Siaga dimulai pada peluang sekitar 9%. Sebagai pembanding, banjir tercatat pada sekitar 3% pengamatan tahun 2025.']
];
function dayExample(index){
  const [score,hint]=guideSamples[index],value=parseInt(chanceLabel(score),10);
  $('exampleOdds').textContent=value+'%';
  $('exampleCount').textContent=value+' hari';
  $('exampleHint').textContent=hint;
  $('explanation').dataset.level=statusOf(score);
  $('calendarText').textContent=value+' hari dengan banjir';
  $('exampleGrid').querySelectorAll('i').forEach((el,i)=>el.classList.toggle('filled',i<value));
  $('explanation').querySelectorAll('button').forEach((el,i)=>el.setAttribute('aria-pressed',String(index===i)));
}
function guideMap(){
  const project=([x,y])=>[+((x-106.25)*38+10).toFixed(1),+((-y-5.82)*34+6).toFixed(1)];
  const outline=ring=>{
    let last=null,d='';
    for(const pos of ring){
      const [x,y]=project(pos);
      if(last&&Math.hypot(x-last[0],y-last[1])<1.15)continue;
      d+=(last?'L':'M')+x+' '+y;
      last=[x,y];
    }
    return d+'Z';
  };
  return G.geo.jabar.features.map(({geometry:g,properties:{kab}})=>{
    const polys=g.type==='Polygon'?[g.coordinates]:g.coordinates;
    const d=polys.map(poly=>outline(poly[0])).join('');
    return `<path fill="${kab==='Kab. Bandung'?'#00859b':'#8ccbd4'}" stroke="#f7fcfd" stroke-width=".85" d="${d}"/>`;
  }).join('');
}
function sceneIllustration(n){
  const art=[
    `<path d="M7 76Q28 42 61 53T130 43V79H7Z" fill="#a5cdb4"/><path d="M4 81Q24 63 52 67T91 60T135 63V81Z" fill="#45998b"/>
    <path d="M26 81Q47 69 73 75T120 66L133 70V81Z" fill="#217365"/>
    <path d="M31 75V44H48V75Z" stroke="#224f62" stroke-width="2" fill="#e7fafb"/>
    <path d="M33 60H46V74H33Z" fill="#45b2ce"/><path d="M32 50h6m-6 5h4m-4 5h6m-6 5h4m-4 5h6M26 76h26" stroke="#224f62" stroke-width="1.5"/>
    <circle cx="96" cy="26" r="17" fill="#ffca65"/><path d="M18 34q2-12 16-12C43 1 65 4 71 19Q84 15 92 25Q104 24 106 34Z" fill="#7fb8c9"/>
    <path d="M50 34q3-9 14-9 5-11 18-7 9-10 19 1 14-1 19 15Z" fill="#c7e7ee"/>
    <path d="M58 40l-4 7m15-7-5 10m17-10-4 7m15-7-5 11m17-11-3 7" stroke="#147b9d" stroke-width="2.6" stroke-linecap="round"/>`,
    `<path d="M4 58 30 40 40 44 72 9 82 14 106 41 123 46 136 58Z" fill="#65a9b6"/>
    <path d="M72 9 82 14 106 41 123 46 136 58H106L89 42 76 32 78 23 68 33 53 40Z" fill="#327988"/>
    <path d="M3 57q34-23 75-8 24-21 56-6V80H3Z" fill="#7bb387"/>
    <path d="M3 61Q38 44 68 57T134 48V81H3Z" fill="#c2956d"/>
    <path d="M3 71Q37 55 68 67T134 58V81H3Z" fill="#95cdd9"/>
    <path d="M3 78Q37 62 68 74T134 65V81H3Z" fill="#4a9fb3"/>
    <path d="M18 54V29M112 50V20M99 54V35" stroke="#654c3d" stroke-width="2"/>
    <path d="M18 15 8 44H28ZM112 8 99 37h26ZM99 24 90 45h18Z" fill="#176f63"/>
    <path d="M28 50V39l9-7 10 7v10Z" fill="#ffedc3"/><path d="M24 40l13-10 14 10Z" fill="#d76f4f"/>
    <path d="M56 60q-6 8 0 8t0-8m28 5q-6 8 0 8t0-8" fill="#20798f"/>`,
    `${guideMap()}<path d="M68 54V19" fill="none" stroke="#155167" stroke-width="2.1"/>
    <path d="M68 14q12-8 22-2t22-2v20q-11 8-22 2t-22 2Z" fill="#e37551"/>
    <path d="M68 14q12-8 22-2v20q-11-6-22 2Z" fill="#f9a553"/>`
  ];
  return `<svg viewBox="0 0 140 88" aria-hidden="true" class="scenePrint">${art[n]}</svg>`;
}
function chapter(title,body,id=''){
  return `<details class="guideFold" ${id?'id="'+id+'"':''}><summary>${title}${icon('right')}</summary><div class="foldBody">${body}</div></details>`;
}
const methodBody=`<div class="guideIntro">
    <h1>Cara membaca risiko banjir</h1>
    <p>Warna menunjukkan tingkat risiko. Angka pada peta menunjukkan peluang terjadinya banjir di satu kabupaten atau kota dalam sehari.</p>
  </div>
  <section id="explanation" aria-label="Contoh peluang banjir">
    <div class="exampleCopy">
      <h2>Contoh peluang banjir</h2>
      <div class="exampleTabs" role="group" aria-label="Pilih contoh kategori">
        ${guideSamples.map(([score])=>`<button type="button" class="flag ${statusOf(score)}" aria-pressed="false">${statusOf(score)}</button>`).join('')}
      </div>
      <div aria-live="polite" aria-atomic="true">
        <strong id="exampleOdds"></strong>
        <p class="exampleStatement">Dari 100 hari dengan kondisi serupa, banjir diperkirakan terjadi pada sekitar <b id="exampleCount"></b>.</p>
        <p id="exampleHint"></p>
      </div>
    </div>
    <figure class="calendarExample">
      <div id="exampleGrid" aria-hidden="true">${'<i></i>'.repeat(100)}</div>
      <figcaption><span id="calendarText"></span><span>1 kotak mewakili 1 hari</span></figcaption>
    </figure>
  </section>
  <section class="howData">
    <h2>Dari hujan ke peluang banjir</h2>
    <div class="howColumns">
      ${[
        ['Riwayat hujan','Model membaca curah hujan pada tanggal yang dipilih dan tiga hari sebelumnya, serta total hujan selama 3, 7, dan 30 hari.'],
        ['Kondisi wilayah','Curah hujan yang sama bisa menghasilkan risiko berbeda. Model juga memperhitungkan kelembapan tanah, ketinggian stasiun, dan bulan.'],
        ['Hasil di peta','Dari sepuluh masukan itu, model menentukan kategori risiko. Skornya lalu disesuaikan dengan frekuensi banjir yang tercatat untuk memperkirakan peluang.']
      ].map(([title,body],i)=>`<div>${sceneIllustration(i)}<div><h3>${title}</h3><p>${body}</p></div></div>`).join('')}
    </div>
  </section>
  <section class="technical">
    <h2>Tentang perhitungan</h2>
    ${chapters()}
  </section>`;
$('model').innerHTML=methodBody;
$('explanation').querySelectorAll('button').forEach((button,i)=>button.onclick=()=>dayExample(i));
dayExample(1);
bindFolds($('model'));

function chapters(){
  return [
  chapter('Cara menentukan kategori dan persentase',`
    <p>Setiap kabupaten atau kota mendapat satu skor per hari. Jika di wilayah yang sama ada beberapa banjir pada satu tanggal, semuanya dihitung sebagai satu hari banjir.</p>
    <div class="bandRules">
      <div><b class="flag Normal">Normal</b><span>Skor di bawah ${num(config.waspada,4)}</span></div>
      <div><b class="flag Waspada">Waspada</b><span>Skor mulai ${num(config.waspada,4)} hingga di bawah ${num(config.siaga,4)}</span></div>
      <div><b class="flag Siaga">Siaga</b><span>Skor mulai ${num(config.siaga,4)}</span></div>
    </div>
    <p>Angka batas di atas dibulatkan. Waspada dan Siaga bersama ditargetkan mencakup minimal 60% hari banjir pada data validasi 2024. Batas Siaga dipilih dari nilai F1 tertinggi, pada skor ${String(M.threshold).replace('.',',')}.</p>
    <h3>Kalibrasi persentase</h3>
    <p>Karena hari banjir jarang terjadi, model memberi bobot lebih besar pada contoh banjir saat pelatihan. Kalibrasi menyesuaikan skor dengan frekuensi banjir menggunakan regresi logistik pada logit skor dari ${num(split.validasi.baris)} pengamatan tahun 2024.</p>
    <p>Peta membulatkan persentase, tetapi menentukan kategori dengan skor asli. Dua persentase yang terlihat sama bisa berada di sisi berbeda dari batas kategori.</p>
    <p>Nilai di bawah 1% ditulis &lt;1%. Estimasi awal mulai 15% digabung karena sampelnya terbatas. Ada ${calibration.tailFlood} hari banjir dalam ${calibration.tailN} pengamatan pada kelompok tersebut. Rata-ratanya dibulatkan menjadi ${num(100*calibration.tail)}%. Jika skor berada di luar rentang kalibrasi, hanya kategorinya yang muncul.</p>`,'probability'),
  chapter('Data hujan, tanah dan riwayat banjir',`
    <h3>Data di peta</h3>
    <p>Open-Meteo menyediakan hujan dan kelembapan tanah pada satu titik acuan per wilayah. Grafik memuat 30 hari terakhir, hari ini dan prakiraan dua hari ke depan menurut WIB. Data kelembapan menggabungkan tiga lapisan tanah dengan bobot 1, 2, dan 4 sesuai ketebalannya, lalu dirata-ratakan selama 24 jam.</p>
    <p>Peluang berlaku untuk satu wilayah administratif. Kondisi di tiap jalan bisa berbeda. Tinggi air, luapan dari hulu dan luas area terdampak berada di luar cakupan peta.</p>
    <h3>Data penelitian</h3>
    <p>Penelitian memakai curah hujan dari ${num(G.stations.length)} stasiun BMKG dan catatan banjir tahun 2020 sampai 2025. Sebanyak ${num(G.events.length)} dari ${num(sum(names.map(k=>G.kabs[k].events)))} kejadian memiliki koordinat. Stasiun yang kehilangan lebih dari 30% catatan tahun 2020 sampai 2023 dikeluarkan. Tersisa ${num(sum(covered.map(k=>G.kabs[k].stations)))} stasiun.</p>
    <p>Kelembapan untuk pelatihan berasal dari ERA5-Land pada kedalaman 0 sampai 7 cm dan dirata-ratakan per hari dalam WIB.</p>
    <table><thead><tr><th>Data</th><th>Periode</th><th>Jumlah</th><th>Hari banjir</th></tr></thead><tbody>${Object.entries(split).map(([k,d])=>`<tr><td>${k[0].toUpperCase()+k.slice(1)}</td><td>${d.periode.replace('-',' sampai ')}</td><td>${num(d.baris)}</td><td>${num(d.hari_banjir)}</td></tr>`).join('')}</tbody></table>

    <p>Setiap pengamatan mewakili satu wilayah pada satu tanggal. Banjir tercatat pada ${num(I.flood)} dari ${num(I.rows)} pengamatan (${num(100*I.flood/I.rows,1)}%).</p>`),
  chapter('Mengapa Cimahi memakai indeks tahunan?',`
    <p>Stasiun hujan di Cimahi kehilangan 84,80% catatan pada 2020 sampai 2023. Batas kehilangan data dalam penelitian adalah 30%. Karena itu, peluang harian dihitung untuk ${covered.length} dari ${names.length} wilayah Jawa Barat.</p>
    <p>Untuk Cimahi, indeks banjir BNPB tahun 2025 sebesar 8,93 masuk kelas sedang. Nilainya tetap saat tanggal berubah. Grafik hujan mengikuti titik Open-Meteo di 6,869&deg; LS dan 107,556&deg; BT.</p>
    <a href="${irbi.url}" target="_blank" rel="noopener">Lihat IRBI 2025, baris 423</a>`,'cimahi'),
  chapter('Cara kerja simulasi hujan',`
    <p>Ubah curah hujan pada satu tanggal untuk melihat perubahan kategori. Simulasi menghitung ulang total 3, 7, dan 30 hari. Nilai masukan lain tetap sama.</p>
    <p>Kontrol menerima 0 sampai 150 mm per hari. Hujan yang lebih tinggi bisa menghasilkan skor yang naik, turun atau tetap karena model juga membaca masukan lain.</p>
    <a href="#contoh">Coba simulasi Karawang</a>`),
  chapter('Hasil uji tahun 2025',`
    <p>Pengujian memakai ${num(split.uji.baris)} pengamatan wilayah dan tanggal, termasuk ${total} hari banjir. Angka berikut memakai hujan yang tercatat pada hari kejadian. Prakiraan besok dan lusa menggunakan data cuaca yang berbeda.</p>
    <div class="testBands">${[
      ['Hari banjir yang masuk Siaga',S.tp,total],
      ['Hari banjir yang masuk Waspada atau Siaga',W.tp,total],
      ['Status Siaga yang disertai kejadian banjir',S.tp,S.alarm]
    ].map(([title,a,b])=>`<div><span>${title}</span><b>${a} dari ${b} (${pct(a/b)})</b><i style="--share:${a/b*100}%"></i></div>`).join('')}</div>
    <p>Jika hanya memakai batas Siaga, ${S.fn} hari banjir berada di bawah batas dan ${S.fp} pengamatan berstatus Siaga tanpa catatan banjir.</p>
    <h3>Ketepatan persentase</h3>
    <p>Dari ${num(calibration.observed.n)} pengamatan dalam rentang kalibrasi, rata-rata peluang sebelum pembulatan sebesar ${num(calibration.observed.mean*100,2)}%. Frekuensi banjir tercatat ${num(100*calibration.observed.floods/calibration.observed.n,2)}%. Satu pengamatan di luar rentang dikeluarkan dari evaluasi ini.</p>
    <p>Setelah kalibrasi, Brier score turun dari ${num(calibration.rawBrier,4)} menjadi ${num(calibration.observed.brier,4)}. Nilai yang lebih kecil menunjukkan galat kuadrat rata-rata yang lebih rendah.</p>
    <div class="charts"><div><h3>Precision dan recall</h3>${precisionRecall()}<p>Precision menunjukkan proporsi peringatan yang sesuai dengan catatan banjir. Recall menunjukkan proporsi hari banjir yang terdeteksi. Garis putus-putus menandai acuan acak.</p></div>
    <div><h3>Feature importance</h3>${Object.entries(I.imp).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="importance"><span>${labels[M.features.indexOf(k)]}</span><div><i style="width:${100*v/Math.max(...Object.values(I.imp))}%"></i></div>${num(v*100,2)}%</div>`).join('')}<p>Bobot ini merangkum peran setiap masukan pada model secara keseluruhan. Kontribusi tiap wilayah dan tanggal bisa berbeda.</p></div></div>
    <p>PR-AUC sebesar ${num(I.pr_auc,3)} dengan acuan ${num(I.base,3)}.</p>`,'validation'),
  chapter('Perbandingan model dan uji McNemar',`
    <p>Peneliti membandingkan 72 konfigurasi XGBoost dan 32 Random Forest dengan empat pembagian waktu dalam validasi silang. Bobot kelas dihitung dari data latih setiap putaran. Konfigurasi dengan rata-rata PR-AUC tertinggi dipilih dari setiap keluarga model. PR-AUC dihitung dengan average precision.</p>
    <p>Tabel merangkum lima pelatihan per model. Nilai setelah tanda &plusmn; menunjukkan simpangan baku.</p>
    <table class="modelCompare"><thead><tr><th>Metrik</th>${Object.keys(cmp).map(k=>`<th>${k}</th>`).join('')}</tr></thead><tbody>
${Object.entries({presisi:'Precision',recall:'Recall',f1:'F1-score',pr_auc:'PR-AUC'}).map(([key,title])=>`<tr><td>${title}</td>${Object.values(cmp).map(model=>`<td>${num(model[key][0],4)} <span>&plusmn; ${num(model[key][1],4)}</span></td>`).join('')}</tr>`).join('')}</tbody></table>
<h3>Pemilihan model dengan uji McNemar</h3>
<p>Pada data uji, XGBoost benar dan Random Forest salah pada ${I.mcnemar.rf_salah_xgb_benar} pengamatan. Kebalikannya terjadi pada ${I.mcnemar.rf_benar_xgb_salah} pengamatan. Uji McNemar dengan koreksi kontinuitas menghasilkan nilai chi-kuadrat = ${num(I.mcnemar.statistik,2)}, p = ${I.mcnemar.p_value<.001?'&lt; 0,001':num(I.mcnemar.p_value,3)}. ${M.preview?"Perbedaannya belum signifikan pada taraf 5%. Peta menggunakan XGBoost dengan 200 pohon keputusan.":"Hasil mendukung pemilihan "+M.kind+"."}</p>

    <p>Data 2025 ikut digunakan dalam pemilihan model.</p>`,'comparisonTest'),
  chapter('Sumber data',`
    <p>PKM-AI, Sistem Peringatan Dini Banjir Berbasis AI dan Website di Provinsi Jawa Barat.</p>
    <p>Saputra dkk. (2026), <a href="https://doi.org/10.17632/d7j3s64vvr.3">Mendeley Data</a>.</p>
    <p>Zippenfenig (2023), <a href="https://open-meteo.com/">Open-Meteo</a>, <a href="https://doi.org/10.5281/zenodo.7970649">Zenodo</a>. Lisensi CC BY 4.0.</p>
    <p>Batas wilayah <a href="https://www.geoboundaries.org/">geoBoundaries IDN ADM2</a>, <a href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>.</p>
    <p>Indeks banjir tahunan dari <a href="${irbi.url}">IRBI 2025 BNPB</a>.</p>`)
  ].join('');
}
