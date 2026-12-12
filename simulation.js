// Skenario disimpan terpisah dari prakiraan, arsip, dan formulir manual.
const demoSource=I.examples.find(e=>e.kab==='Kab. Karawang'&&e.tanggal==='2025-01-29');
const rainPresets=[...document.querySelectorAll('[data-rain]')];
const compact=new Intl.NumberFormat('id-ID',{maximumFractionDigits:6});
const preciseScore=new Intl.NumberFormat('id-ID',{minimumFractionDigits:6,maximumFractionDigits:6});
const complete=r=>r?.x?.length===M.features.length&&r.x.every(valid)&&valid(r.p);
const weatherDays=()=>state.forecastReady?state.dates.map((date,i)=>({date,i})).filter(({i})=>covered.some(k=>complete(state.forecast[k]?.[i]))):[];
let rainFrame=0;
function snapshot(){
  const {history,year,day,selected,sorted}=state;
  return {mode:{history,year,day,selected,sorted},camera:atlas.snapshot(),
    layers:['showNames','showEvents','showStations'].map(id=>$(id).checked),sim,
    listScroll:$('list').scrollTop,detailScroll:$('detail').scrollTop,
    expanded:$('detail').querySelector('details')?.open};
}
function startSimulation(demo=false){
  if(sim?.demo||(!demo&&sim))return;
  stop();layers(false);suggestions.hidden=true;
  if(rainFrame)flushRain();
  const before=snapshot();
  sim={before,demo,one:demo||!!state.selected,day:state.history?config.today:state.day,rain:null,base:{},rows:{},date:null};
  state.history=false;
  if(demo){
    state.selected=demoSource.kab;
    $('showEvents').checked=$('showStations').checked=false;
    $('showNames').checked=true;
    atlas.restore({x:0,y:0,z:1});
  }else atlas.restore(before.camera);
  sim.view=atlas.snapshot();
  loadReference();
  render(true);
  if(document.activeElement?.matches(':focus-visible'))$(demo?'demo':'rainTab').focus({preventScroll:true});
  if(narrow()&&!$('peta').classList.contains('wide'))$('modes').scrollIntoView({block:'start'});
}
function leaveSimulation(unwind=false){
  if(!sim)return;
  cancelAnimationFrame(rainFrame);rainFrame=0;
  let prior=sim.before;
  if(unwind)while(prior.sim)prior=prior.sim.before;
  sim=prior.sim;Object.assign(state,prior.mode);
  ['showNames','showEvents','showStations'].forEach((id,i)=>$(id).checked=prior.layers[i]);
  atlas.restore(prior.camera);
  layers(false);suggestions.hidden=true;
  if(sim&&(!sim.date||sim.needsWeather)&&state.forecastReady){loadReference();sim.needsWeather=false}
  render(true);
  $('list').scrollTop=prior.listScroll;
  const exp=$('detail').querySelector('details');
  if(exp)exp.open=!!prior.expanded;
  $('detail').scrollTop=prior.detailScroll;
  if(document.activeElement?.matches(':focus-visible'))$(sim?'rainTab':state.history?'history':'current').focus({preventScroll:true});
}
function loadReference(){
  sim.base={};
  if(sim.demo){
    const e=demoSource,x=featureVector(e,e.kab);
    sim.date=e.tanggal;sim.base[e.kab]={x,p:predict(x)};
  }else{
    const days=weatherDays();
    if(!days.some(d=>d.i===sim.day)){
      sim.day=days.slice().sort((a,b)=>Math.abs(a.i-config.today)-Math.abs(b.i-config.today))[0]?.i??config.today;
    }
    sim.date=days.find(d=>d.i===sim.day)?.date??null;
    if(sim.date)for(const k of covered){
      const r=state.forecast[k]?.[sim.day];
      if(complete(r))sim.base[k]={x:r.x.slice(),p:r.p};
    }
    $('rainDate').innerHTML=days.map(({date,i})=>`<option value="${i}">${fmtDate(date,true)}</option>`).join('');
    $('rainDate').value=sim.day;
  }
  computeScenario();
}
function targetRegion(){return sim.demo?demoSource.kab:sim.one?state.selected:null}
function computeScenario(){
  const target=targetRegion();
  const rows={};let changed=0;
  for(const [k,r] of Object.entries(sim.base)){
    const result=valid(sim.rain)&&(!sim.one||k===target)?rainScenario(r.x,sim.rain):r;
    rows[k]=result;
    if(statusOf(r.p)!==statusOf(result.p))changed++;
  }
  sim.rows=rows;sim.changed=changed;
}
function simulationContext(){
  const {demo,date,one,base}=sim,n=Object.keys(base).length,k=targetRegion();
  const ready=n>0&&(!one||!!base[k]);
  $('rainDate').hidden=demo||!n;$('dateLabel').hidden=demo||!n;
  $('demoDate').hidden=!demo;
  $('demoDate').textContent=demo?fmtDate(date)+' WIB':'';
  $('coverage').textContent=demo?'Karawang':n+' dari '+covered.length+' wilayah';
  $('rainScope').hidden=demo||!n;
  pressed('oneRain',one);pressed('allRain',!one);
  $('scopeNote').textContent=demo?'':
    !n?'':one&&k===cimahi?'Simulasi tersedia untuk 26 wilayah dalam model.':one?k?'Perubahan hujan hanya berlaku di '+k+'.':'Pilih wilayah di peta, pencarian, atau daftar.':
    'Curah hujan yang dipilih berlaku di semua wilayah dalam model.';
  $('rainHelp').textContent=ready&&!demo?'Total hujan 3, 7, dan 30 hari ikut berubah.':'';
  $('rainControls').hidden=!ready;$('rainEmpty').hidden=ready;
  $('rainEmpty').querySelector('b').textContent=state.loading&&!n?'Memuat data cuaca':one&&k===cimahi?'Pilih wilayah lain':one&&!k?'Pilih wilayah':'Data simulasi belum lengkap';
  $('emptyNote').textContent=n?'':state.loading?'Contoh Karawang tetap bisa dibuka.':'Pilih Contoh Karawang atau masukkan data sendiri.';
  $('simRetry').hidden=!!n||state.loading;
  if(!n)$('coverage').textContent='Tanpa data acuan';
  $('exitTop').textContent=$('exitSim').textContent=demo?'Tutup contoh':'Ke peta';
  if(ready)syncRain();
}
function syncRain(keepNumber=false){
  const ref=sim.base[targetRegion()]?.x[0], manual=valid(sim.rain);
  const v=manual?sim.rain:ref, offered=valid(v)&&v<=150&&Number.isInteger(v);
  const slider=$('rainSlider'),field=$('rainNumber');
  $('rainError').hidden=true;
  field.setAttribute('aria-invalid','false');
  // Nilai asli tetap di sim.base. Tampilan acuan dibulatkan sampai satu desimal.
  field.step=manual?'1':'any';
  if(!keepNumber)field.value=manual?sim.rain:'';
  field.placeholder=manual?'':sim.one&&valid(ref)?num(ref,1):'Bervariasi';
  field.required=manual;
  field.classList.toggle('reference',!manual);
  slider.value=offered?v:valid(v)&&v<=150?Math.round(v):0;
  slider.classList.toggle('pending',!offered);
  slider.setAttribute('aria-valuetext',valid(v)?num(v,1)+' mm per hari':'Berbeda tiap wilayah, pilih jumlah hujan');
  rainPresets.forEach(b=>b.setAttribute('aria-pressed',manual&&+b.dataset.rain===sim.rain));
}
function renderSimSummary(){
  const n=Object.keys(sim.rows).length;
  const counts={Normal:0,Waspada:0,Siaga:0};
  for(const r of Object.values(sim.rows))counts[statusOf(r.p)]++;
  $('counts').innerHTML=n?Object.entries(counts).map(([label,count])=>`<span class="flag ${label}">${count} ${label}</span>`).join(''):'';
  const msg=!n?'Belum ada acuan cuaca lengkap.':sim.changed?sim.changed+' wilayah berubah status.':'Tidak ada perubahan status.';
  const missing=!sim.demo&&n&&n<covered.length?' Data simulasi belum lengkap di '+(covered.length-n)+' wilayah.':'';
  $('changeCount').textContent=sim.demo?(sim.changed?'Status berubah dari '+statusOf(sim.base[demoSource.kab].p)+' ke '+statusOf(score(demoSource.kab))+'.':'Status tetap '+statusOf(score(demoSource.kab))+'.'):msg+missing;
  $('counts').hidden=sim.demo;
  $('simCaution').hidden=!!state.selected||!n;
  $('simCaution').textContent=caution;
  $('summary').textContent=sim.demo?'Kasus Karawang':n+' wilayah dihitung';
}
function simulationBody(k){
  if(k===cimahi&&!sim.demo)return `${annualIndex()}<p class="coverageNote">Cimahi memiliki indeks tahunan dari BNPB. Perubahan hujan hanya dihitung untuk wilayah dalam model.</p>`;
  if(!sim.base[k])return `<h3>${missingLabel(k)}</h3><p>${sim.demo?'Kasus ini hanya mencakup Karawang.':'Wilayah ini tidak dihitung. Periksa tanggal atau ketersediaan data.'}</p>
    ${sim.demo?'<button class="backDemo">Kembali ke Karawang</button>':''}`;
  return `<div id="comparison" aria-live="polite" aria-atomic="true"></div>
    <details id="simInputs"><summary>Rincian perhitungan</summary>
      <table><thead><tr><th>Masukan</th><th>Acuan</th><th>Skenario</th></tr></thead>
      <tbody>${labels.map((name,i)=>`<tr><td>${i===0?'Hari H':i<4?'H−'+i:name}${i<7?' (mm)':i===7?' (m³/m³)':i===8?' (m)':''}</td><td></td><td></td></tr>`).join('')}</tbody></table>
      <p>Hanya hujan pada ${fmtDate(sim.date)} yang diubah. Total 3, 7, dan 30 hari ikut dihitung ulang.</p>
      <p>Kondisi lain tetap. Hujan yang lebih tinggi bisa menghasilkan skor yang sama atau lebih rendah.</p></details>
      <p class="caution">${caution}</p>`;
}
function updateComparison(){
  const el=$('comparison'),k=state.selected;
  if($('peta').classList.contains('wide'))transitions.focusInfo();
  if(!el||!sim.base[k])return;
  const a=sim.base[k],r=sim.rows[k],active=valid(sim.rain)&&(!sim.one||k===targetRegion());
  const tile=(row,title)=>`<div><span>${title}</span>${flag(row.p)}<small>${num(row.x[0],1)} mm/hari</small></div>`;
  el.innerHTML=`<div class="scores" aria-label="Acuan → Skenario">${tile(a,'Acuan')}<span aria-hidden="true">→</span>${tile(r,'Skenario')}</div>
    ${!active?`<p class="refNote">${sim.demo?demoSource.label+' pada data acuan.':valid(sim.rain)?'Wilayah ini tetap pada acuan.':'Masih menggunakan data acuan.'}</p>`:''}`;
  let exact=$('exactScores');
  if(!exact){
    exact=document.createElement('p');exact.id='exactScores';
    $('simInputs').querySelector('table').after(exact);
  }
  exact.textContent='Skor acuan '+preciseScore.format(a.p)+', skor skenario '+preciseScore.format(r.p)+'.';
  const fmt=(v,i)=>i===9?months[v-1]:compact.format(v);
  [...$('simInputs').querySelectorAll('tbody tr')].forEach((tr,i)=>{
    tr.cells[1].textContent=fmt(a.x[i],i);tr.cells[2].textContent=fmt(r.x[i],i);
    tr.classList.toggle('different',Math.abs(a.x[i]-r.x[i])>1e-9);
  });
}
function flushRain(){
  cancelAnimationFrame(rainFrame);rainFrame=0;
  if(!sim)return;
  if(valid(sim.pending)){sim.rain=sim.pending;sim.pending=null}
  computeScenario();
  atlas.immediate();
  updateComparison();renderSimSummary();patchList();
}
// Urutkan sesudah gestur selesai, bukan saat jari masih menggeser.
function commitOrder(){
  if(!sim||!state.sorted)return;
  if(rainFrame){requestAnimationFrame(commitOrder);return}
  const list=$('list'),nodes=new Map([...list.children].map(b=>[b.dataset.k,b]));
  const order=rankedRegions();
  if(order.some((k,i)=>list.children[i].dataset.k!==k)){
    const focus=document.activeElement;
    list.replaceChildren(...order.map(k=>nodes.get(k)));
    if(list.contains(focus))focus.focus({preventScroll:true});
  }
}
function enterRain(v,typing=false){
  if(!sim)return;
  if(!Number.isInteger(v)||v<0||v>150){
    cancelAnimationFrame(rainFrame);rainFrame=0;sim.pending=null;
    $('rainError').textContent='Isi bilangan bulat 0 sampai 150 mm/hari. Hasil terakhir tetap tampil.';
    $('rainError').hidden=false;$('rainNumber').setAttribute('aria-invalid','true');return;
  }
  sim.pending=v;
  $('rainError').hidden=true;$('rainNumber').setAttribute('aria-invalid','false');
  sim.typing=typing;
  if(!rainFrame)rainFrame=requestAnimationFrame(()=>{
    const typed=document.activeElement===$('rainNumber');
    flushRain();syncRain(typed&&sim.typing);
  });
}
function setScope(one){
  if(rainFrame)flushRain();
  sim.one=one;computeScenario();render();
  if(one&&!state.selected){query.focus({preventScroll:true});if(narrow())$('maptools').scrollIntoView()}
}
$('rainTab').onclick=()=>location.hash='simulasi';
$('demo').onclick=()=>location.hash='contoh';
$('manualTab').onclick=()=>location.hash='manual';
$('exitTop').onclick=$('exitSim').onclick=()=>location.hash=sim?.demo?'simulasi':'peta';
$('allRain').onclick=()=>setScope(false);
$('oneRain').onclick=()=>setScope(true);
$('rainDate').onchange=e=>{
  if(rainFrame)flushRain();
  sim.day=+e.target.value;loadReference();render();
};
$('rainSlider').oninput=e=>enterRain(e.target.valueAsNumber);
$('rainSlider').onkeydown=e=>{
  if(e.key==='Home'&&e.target.classList.contains('pending'))enterRain(0);
};
$('rainSlider').onclick=e=>{if(e.target.classList.contains('pending')&&e.detail)enterRain(e.target.valueAsNumber)};
$('rainSlider').onchange=$('rainNumber').onchange=commitOrder;
$('rainNumber').oninput=e=>enterRain(e.target.valueAsNumber,true);
rainPresets.forEach(b=>b.onclick=()=>{enterRain(+b.dataset.rain);commitOrder()});
$('rainReset').onclick=()=>{
  cancelAnimationFrame(rainFrame);rainFrame=0;sim.rain=sim.pending=null;
  syncRain();flushRain();commitOrder();
};
$('simRetry').onclick=()=>loadWeather();
