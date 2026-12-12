// Satu sumber untuk kartu, tren, data masukan dan rincian teknis.
function detailIcon(name){
  const drawing={
    question:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M8.7 9a3.3 3.3 0 1 1 5.1 2.8c-1.3.8-1.8 1.2-1.8 2.7M12 17.7v.2',
    bars:'M3 20h18M5 16V9h3v7M11 16V4h3v12M17 16v-5h3v5',
    math:'M4 7h7M7.5 3.5v7M15 7h6M5 15l5 5M10 15l-5 5M15 16h6M15 19h6',
    hill:'M2 19l9-15 6 10 2-3 4 8H2M8 9l2 1 2-1 2 1',
    soil:'M12 2c-1 2-4.5 5.2-4.5 8a4.5 4.5 0 0 0 9 0c0-2.8-3.5-6-4.5-8zM3 18h18M6 21h3m3 0h6'
  };
  return drawing[name]?`<svg class="icon" viewBox="0 0 24 24" stroke-width="1.65" stroke-linecap="round" stroke-linejoin="round" stroke="currentColor" fill="none" aria-hidden="true"><path d="${drawing[name]}"/></svg>`:icon(name);
}
function dailySummary(k,r){
  const day=state.day,date=fmtDate(state.dates[day],true),past=day<config.today;
  const when=(!past||day===config.today-1?dayTitle(day)+', ':'')+date;
  const mm=r?.x[0],rain=valid(mm)?num(mm,1)+' mm':'Belum ada data';
  const local=k===cimahi;
  if(!valid(r?.p)&&!local)return `<p class="noWeather">Data cuaca ${date} belum lengkap. Peluang banjir belum tersedia.</p>${riskOutlook(k)}`;
  const name=local?'':statusOf(r.p),chance=local?'':chanceLabel(r.p);
  return `<section class="assessment${local?' localWeather':''}" aria-label="${local?'Curah hujan':'Peluang banjir'} ${date}">
    <div class="valley ${name}">
      ${valid(mm)?ridgeArt(mm):''}
      <time datetime="${state.dates[day]}">${when}</time>
      ${local?`<div class="weatherOnly"><b>${rain}</b><span>${past?'Curah hujan':'Prakiraan hujan'}</span></div>`:
      `<div class="chanceHero">${chance?`<b>${chance.slice(0,-1)}<span>%</span></b><span>Peluang<br>banjir</span>`:'<span>Peluang belum tersedia</span>'}</div>
       <strong class="riskResult flag ${name}" aria-label="Kategori risiko ${name}">${name}</strong>`}
    </div>
    ${local?'':`<div class="readingRow localRain">${icon('rain')}<span>${past?'Curah hujan':'Prakiraan hujan'}</span><strong>${rain}</strong></div>`}
  </section>${local?'':riskOutlook(k)+explainChance(k,r.p)}`;
}
function inputDetails(k,r){
  const {x,p,date}=r;
  const chance=chanceLabel(p),days=daysFrom(date),max=Math.max(1,...x.slice(0,4));
  const rain=[3,2,1,0].map(j=>{
    const iso=days[config.today-j];
    return `<div class="rainDay${j===0?' chosen':''}"><dt><time datetime="${iso}">${shortDay(iso)}</time></dt>
      <dd data-input="${j}"><span>${num(x[j],1)}</span><i aria-hidden="true" style="--amount:${100*x[j]/max}%"></i></dd></div>`;
  }).join('');
  const windowTotals=[3,7,30].map((n,j)=>`<div><dt>${n} hari</dt><dd data-input="${4+j}">${num(x[4+j],1)} <small>mm</small></dd></div>`).join('');
  const place=localName(k),when=fmtDate(date,true);
  return `<details class="explainRisk inputDetails">
    <summary>${detailIcon('bars')}<span>Detail</span><small>Data cuaca dan wilayah</small></summary>
    <div class="foldBody">
      <div class="dataHeading"><h3>Curah hujan</h3><span>mm per hari</span></div>
      <dl class="rainDays" aria-label="Curah hujan harian dalam milimeter">${rain}</dl>
      <h3>Total hujan</h3>
      <dl class="rainTotals">${windowTotals}</dl>
      <p class="dataNote">Ketiga periode berakhir pada ${shortDay(date)}.</p>
      <dl class="groundValues">
        <div><dt>${detailIcon('soil')}Kelembapan tanah</dt><dd data-input="7">${num(x[7]*100,1)}%</dd></div>
        <div><dt>${detailIcon('hill')}Ketinggian rata-rata stasiun</dt><dd data-input="8">${num(x[8],1)} m</dd></div>
        <div><dt>${icon('calendar')}Bulan</dt><dd data-input="9">${months[x[9]-1]}</dd></div>
      </dl>
      <div class="dataConclusion">
        <span>${when}</span>
        <p>${chance?`Berdasarkan data ini, perkiraan peluang banjir di ${place} sebesar <b>${chance}</b>.`:`Data di ${place} masuk kategori <b>${statusOf(p)}</b>. Persentase belum tersedia.`}</p>
      </div>
    </div>
  </details>`;
}
function riskExplanation(k,r){
  if(k===cimahi)return annualIndex()+`<details class="explainRisk">
    <summary>Mengapa hanya ada indeks tahunan?</summary>
    <div class="foldBody"><p>Indeks BNPB berlaku untuk tahun 2025. Tanggal yang dipilih hanya mengubah data hujan di titik acuan Cimahi.</p>
    <p>Catatan hujan stasiun setempat belum cukup untuk menghitung peluang banjir harian.</p>
    <a target="_blank" rel="noopener" href="https://www.bmkg.go.id/cuaca/prakiraan-cuaca/32.77">Prakiraan cuaca Cimahi ${icon('external')}</a></div>
  </details>`;
  if(!valid(r?.p))return '';
  const {p,x}=r,name=statusOf(p),label=chanceLabel(p);
  const inputValue=(v,i)=>!valid(v)?'Tidak tersedia':i===9?months[v-1]:num(v,i===7?4:2)+(i===7?' m&sup3;/m&sup3;':i===8?' m':' mm');
  const inputNames=['Hujan tanggal pilihan','Hujan 1 hari sebelumnya','Hujan 2 hari sebelumnya','Hujan 3 hari sebelumnya','Total 3 hari','Total 7 hari','Total 30 hari','Kelembapan tanah','Elevasi rata-rata stasiun','Bulan'];
  const range=name==='Normal'?'di bawah batas Waspada':name==='Waspada'?'di antara batas Waspada dan Siaga':'di atas atau tepat pada batas Siaga';
  return inputDetails(k,r)+`<details class="explainRisk calculus">
    <summary>${detailIcon('math')}Rincian perhitungan</summary>
    <div class="foldBody">
      <h3>Dari data ke skor</h3>
      <p>${M.kind} mengolah 10 masukan dengan ${M.trees.length} pohon keputusan. Setiap pohon mengenali pola dari catatan hujan dan banjir tahun 2020 sampai 2023.</p>
      <p>Skor gabungannya <strong>${scoreText(p)}</strong> dari 1, ${range}.</p>
      <div class="scoreMeter" aria-hidden="true" style="--position:${p*100}%"><i></i></div>
      <div class="thresholds"><span>Normal</span><span>Waspada</span><span>Siaga</span></div>
      <p>Waspada dimulai pada skor sekitar ${num(config.waspada,4)} dan Siaga pada ${num(config.siaga,4)}.</p>
      <h3>Dari skor ke peluang</h3>
      <p>Kalibrasi menyesuaikan skor dengan seberapa sering banjir tercatat pada kondisi serupa di tahun 2024. ${!label?'Skor ini berada di luar rentang kalibrasi.':calibrated(p)===calibration.tail?`Dalam kelompok ini, banjir tercatat pada ${calibration.tailFlood} dari ${calibration.tailN} pengamatan. Hasilnya dibulatkan menjadi <b>${label}</b>.`:`Hasil untuk ${fmtDate(r.date,true)} adalah <b>${label}</b>.`}</p>
      <details class="inputsUsed"><summary>Nilai masukan model</summary><dl>${x.map((v,i)=>`<dt>${inputNames[i]}</dt><dd>${inputValue(v,i)}</dd>`).join('')}</dl></details>
      ${complete(r)?`<button type="button" id="tryRain">Simulasikan hujan di ${k} ${icon('right')}</button>`:''}
    </div></details>`;
}
// Saat bagian yang dipilih ada di bawah layar, sisakan ruang untuk membaca isinya.
function bindFolds(root){
  for(const summary of root.querySelectorAll('.explainRisk>summary,.guideFold>summary')){
    summary.addEventListener('click',()=>{
      const parent=summary.parentElement;
      if(parent.open)return;
      requestAnimationFrame(()=>{
        if(!parent.open||!parent.isConnected)return;
        const edge=handset.mobile()&&!handset.split()?$('nav').getBoundingClientRect().top:Math.min(innerHeight,root.getBoundingClientRect().bottom);
        const bottom=summary.getBoundingClientRect().bottom;
        if(edge-bottom<Math.min(260,parent.scrollHeight-summary.offsetHeight)){
          summary.scrollIntoView({behavior:motion.matches?'instant':'smooth',block:'start'});
        }
      });
    });
  }
}
