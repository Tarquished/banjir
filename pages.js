// Simulasi lokal. Nilai asli contoh dipertahankan sampai pengguna mengedit.
const fields=['ch_h0','ch_h1','ch_h2','ch_h3','akum_7','akum_30','kelembapan_tanah'];
const rainLabels=['Hari H','H−1','H−2','H−3'];
const field=(id,label)=>`<label>${label}<span class="numberFrame"><input id="${id}" required type="number" step="any" min="${id===fields[6]?'0.03':'0'}" ${id===fields[6]?'max="0.55"':''} inputmode="decimal"><span aria-hidden="true" class="numberPreview"></span></span></label>`;
const {air,laut,kuning,jingga,merah,marun}=config.colors;
document.documentElement.style.setProperty('--risk',`linear-gradient(90deg,${air},${laut} ${config.waspada*100}%,${kuning} ${config.waspada*100}%,${jingga} ${config.siaga*100}%,${merah} ${config.siaga*100}%,${marun})`);
document.documentElement.style.setProperty('--warning-edge',config.waspada*100+'%');
document.documentElement.style.setProperty('--alert-edge',config.siaga*100+'%');
$('manual').innerHTML=`<div class="manualNav" aria-label="Pilihan simulasi">
<a href="#simulasi">Ubah hujan</a><a href="#manual" aria-current="page">Data sendiri</a><a href="#contoh">Contoh Karawang</a></div>
<h1>Simulasi dengan data sendiri</h1>
<p>Isi data hujan dan kelembapan tanah, atau mulai dari contoh tahun 2025.</p>
<div id="examples"><b>Contoh</b>${I.examples.map((e,i)=>`<button data-example="${i}">${e.kab}<span>${fmtDate(e.tanggal,true)}</span></button>`).join('')}</div>
<div class="manualGrid">
<section id="inputs">
<div class="pair"><label>Wilayah<select id="kab">${names.map(k=>`<option value="${k}">${k}</option>`).join('')}</select></label>
<label>Bulan<select id="bulan">${months.map((m,i)=>`<option value="${i+1}">${m}</option>`).join('')}</select></label></div>
<p id="elev"></p>
<h2>Curah hujan (mm/hari)</h2><p>Hari H adalah tanggal yang dihitung. Geser batang atau isi angka untuk tiap hari.</p>
<div class="rainbars">${rainLabels.map((label,i)=>`<div><div class="track"><i></i><input type="range" min="0" max="150" step="0.1" aria-label="Geser hujan ${label.toLowerCase()}"></div>${field(fields[i],label)}</div>`).join('')}</div>
<div class="pair">${field(fields[4],'Total 7 hari (mm)')}${field(fields[5],'Total 30 hari (mm)')}</div>
<div class="pair soil">${field(fields[6],'Kelembapan tanah (m³/m³)')}<input type="range" min=".03" max=".55" step=".00001" id="soil" aria-label="Geser kelembapan tanah"></div>
<p>Rentang 0,03 hingga 0,55 m³/m³. Median data latih ${num(I.sm_median,3)} m³/m³.</p>
</section><aside><div id="result" aria-live="polite"></div>
<p>${caution}</p>
<a href="#model">Pelajari batasan model ${icon('right')}</a></aside></div>`;
const tracks=Array.from(document.querySelectorAll('.track input'));
let example=null,limit=150,manualDate=null,manualEdited=false;
function updateManual(target){
  const k=$('kab').value,g=meta(k);
  $('manual').classList.toggle('referenceOnly',k===cimahi);
  if(k===cimahi){
    $('elev').textContent='Pilih wilayah lain untuk simulasi harian. Di Cimahi tersedia indeks banjir tahunan dari BNPB.';
    $('result').innerHTML=annualIndex();return;
  }
  $('elev').textContent='Elevasi rata-rata stasiun '+num(g.elev,1)+' m';
  const x=fields.map(id=>$(id).valueAsNumber);
  const daily=x.slice(0,4),total=sum(daily);
  if(!tracks.includes(target))limit=Math.max(150,...daily.filter(valid).map(n=>Math.ceil(n/50)*50));
  tracks.forEach((el,i)=>{
    el.max=limit;el.value=daily[i]||0;
    el.previousElementSibling.style.height=Math.max(0,Math.min(100,(daily[i]||0)/limit*100))+'%';
  });
  $('soil').value=valid(x[6])?x[6]:I.sm_median;
  if(target&&daily.every(valid)){
    if((fields.slice(0,4).includes(target.id)||tracks.includes(target))&&x[4]<total)
      $('akum_7').value=x[4]=+total.toFixed(10);
    if(target.id!=='akum_30'&&target.id!=='kelembapan_tanah'&&x[5]<x[4])
      $('akum_30').value=x[5]=x[4];
  }
  // Pertahankan nilai raw untuk komputasi, sajikan angka ringkas di luar mode edit.
  fields.forEach((id,i)=>{
    const input=$(id),preview=input.nextElementSibling;
    preview.textContent=valid(x[i])?num(x[i],i===6?3:1):'';
  });
  let error='';
  if(!x.every(valid)||x.slice(0,6).some(n=>n<0))error='Isi semua kolom dengan angka nol atau positif.';
  else if(x[6]<.03||x[6]>.55)error='Kelembapan tanah harus 0,03 sampai 0,55 m³/m³.';
  else if(x[4]+1e-9<total)error='Total 7 hari minimal '+num(total,3)+' mm, sesuai jumlah hujan empat hari.';
  else if(x[5]<x[4])error='Total 30 hari minimal sebesar total 7 hari.';
  
  if(error){$('result').innerHTML=`<p class="invalid">${error}</p>`;return}
  const values=Object.fromEntries(fields.map((key,i)=>[key,x[i]]));
  const vector=featureVector({...values,bulan:+$('bulan').value},k),three=vector[4],p=predict(vector);
  $('result').innerHTML=`<h2>Hasil perhitungan</h2><div class="row">${flag(p)}</div>
  <details class="manualTech" ${$('result').querySelector('details[open]')?'open':''}><summary>Rincian perhitungan</summary>
  <strong>Skor ${scoreText(p)}</strong>
  <div class="scale risk"><i style="left:${p*100}%"></i></div>
  <div class="ends"><span>0</span><span>${num(config.waspada,3)}</span><span>${num(config.siaga,3)}</span><span>1</span></div>
  <dl><dt>Wilayah</dt><dd>${k}</dd><dt>Total 3 hari</dt><dd>${num(three,1)} mm</dd><dt>Ambang Waspada</dt><dd>${num(config.waspada,3)}</dd><dt>Ambang Siaga</dt><dd>${num(config.siaga,3)}</dd></dl></details>
  ${example?`<div class="actual">${icon('calendar')}<div>${fmtDate(example.tanggal)}<b>${example.label}</b></div></div>`:''}`;
}
function setExample(i){
  manualDate=null;example=I.examples[i];$('kab').value=example.kab;
  [...fields,'bulan'].forEach(id=>$(id).value=example[id]);
  document.querySelectorAll('[data-example]').forEach((b,j)=>b.setAttribute('aria-pressed',i===j));
  updateManual();
}
function edited(target){
  manualEdited=true;example=null;manualDate=null;
  document.querySelectorAll('[data-example]').forEach(b=>b.setAttribute('aria-pressed',false));
  if(tracks.includes(target))$(fields[tracks.indexOf(target)]).value=target.value;
  if(target===$('soil'))$('kelembapan_tanah').value=target.value;
  updateManual(target);
}
function setManualRegion(k){
  $('kab').value=k;
  if(k===cimahi){edited($('kab'));manualEdited=false;return}
  const r=!state.history&&rowFor(k);
  $('bulan').value=r?r.x[9]:+todayWIB().slice(5,7);
  fields.forEach(id=>{
    const v=r?.x[M.features.indexOf(id)];
    $(id).value=valid(v)?v:id===fields[6]?I.sm_median:0;
  });
  edited($('kab'));
  manualEdited=false;manualDate=r?.date??sim?.date??null;
  
}
$('inputs').oninput=e=>edited(e.target);
$('examples').onclick=e=>{const b=e.target.closest('button');if(b){manualEdited=true;setExample(+b.dataset.example)}};
setExample(0);

// Evaluasi diambil langsung dari info.json
function precisionRecall(){
  const X=v=>42+v*385,Y=v=>225-v*202;
  const markers=[['Siaga',I.siaga,merah],['Waspada',I.waspada,'#ce8500']];
  return `<svg viewBox="0 0 450 275" role="img" aria-label="Kurva presisi terhadap sensitivitas pada data uji">
   ${[0,.25,.5,.75,1].map(t=>`<path d="M42 ${Y(t)}H427M${X(t)} 23V225" stroke="var(--line)"/><text x="35" y="${Y(t)+4}" text-anchor="end">${num(t,2)}</text><text x="${X(t)}" y="245" text-anchor="middle">${num(t,2)}</text>`).join('')}
   <text x="42" y="14">Precision</text><text x="427" y="268" text-anchor="end">Recall</text>
   <path d="M42 ${Y(I.base)}H427" stroke="var(--sub)" stroke-dasharray="4 4"/>
   <path d="${I.pr.map(([r,p],i)=>(i?'L':'M')+X(r)+' '+Y(p)).join(' ')}" stroke="var(--blue)" fill="none" stroke-width="2.3"/>
   ${markers.map(([s,m,c])=>`<path d="M${X(m.recall)} ${Y(m.presisi)}v-42" stroke="${c}"/><path transform="translate(${X(m.recall)} ${Y(m.presisi)})" d="M0 -6 6 0 0 6 -6 0Z" fill="${c}"/><text x="${X(m.recall)}" y="${Y(m.presisi)-49}" text-anchor="middle">${s}</text>`).join('')}</svg>`;
}
const pct=n=>num(n*100)+'%';
const {siaga:S,waspada:W,split,cmp}=I;
const total=split.uji.hari_banjir;
