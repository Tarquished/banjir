// Koreksi tampilan setelah prediksi. Warna, urutan, dan status tetap memakai skor V9.
function calibrated(score){
  const c=calibration;
  if(!valid(score)||score<c.low||score>c.high||M.kind!==c.model||M.trees.length!==c.trees)return null;
  const p=1/(1+Math.exp(-c.a*Math.log(score/(1-score))-c.b));
  return p>=c.cut?c.tail:p;
}
function chanceLabel(score){
  const p=calibrated(score);
  return p===null?'':p<.01?'<1%':Math.round(100*p)+'%';
}
function plainChance(p){
  const estimate=calibrated(p);
  if(estimate===null)return 'Skor pada tanggal ini berada di luar rentang data kalibrasi. Hanya kategori risiko yang tersedia.';
  if(estimate<.01)return 'Peluang banjir diperkirakan kurang dari 1%. Banjir tetap bisa terjadi.';
  return `Dari 100 hari dengan kondisi serupa, setidaknya satu banjir diperkirakan terjadi pada sekitar <b>${Math.round(estimate*100)} hari</b>.`;
}
function explainChance(k,p){
  const c=calibration,estimate=calibrated(p),label=chanceLabel(p);
  const near=label&&[config.waspada,config.siaga].some(limit=>chanceLabel(limit)===label);
  const tail=estimate===c.tail;
  return `<details class="explainRisk odds"><summary>${detailIcon('question')}${label?'Apa arti persentase ini?':'Mengapa persentasenya kosong?'}</summary>
    <div class="foldBody">
    <p>${plainChance(p)}</p>
    <p>Perkiraan ini berlaku untuk seluruh ${localName(k)} selama satu hari. Peluang di tiap lingkungan bisa berbeda.</p>
    ${tail?`<p>Untuk perkiraan mulai 15%, data digabung. Ada ${num(c.tailFlood)} hari banjir dari ${num(c.tailN)} pengamatan. Angka ${label} adalah rata-rata kelompok tersebut setelah pembulatan.</p>`:''}
    ${near?'<p>Persentase dibulatkan. Di dekat batas kategori, dua wilayah bisa memiliki angka yang sama dan kategori berbeda.</p>':''}
    <a href="#model">Cara membaca peta ${icon('right')}</a>
    </div></details>`;
}
let outlookStart=null;
function dayTitle(i){
  return ['Kemarin','Hari ini','Besok','Lusa'][i-config.today+1]||shortDay(state.dates[i]);
}
function trendLine(days){
  const upcoming=days.filter(d=>d.i>=config.today);
  const recent=upcoming.length>=2,range=recent?upcoming:days;
  if(range.some(d=>!valid(d.p)))return 'Sebagian tanggal belum memiliki data lengkap.';
  const first=range[0],rank=d=>['Normal','Waspada','Siaga'].indexOf(statusOf(d.p));
  const high=range.reduce((a,b)=>rank(a)>=rank(b)?a:b);
  if(range.every(d=>rank(d)===rank(first))){
    return recent?`Risiko diperkirakan tetap ${statusOf(first.p)} hingga ${dayTitle(range.at(-1).i).toLowerCase()}.`:
      `Risiko tetap ${statusOf(first.p)} selama empat hari ini.`;
  }
  const other=rank(high)>rank(first)?high:range.find(d=>rank(d)<rank(first));
  const desc=rank(other)>rank(first)?'naik':'turun';
  return `${dayTitle(other.i)}, risiko ${recent?'diperkirakan ':''}${desc} ke ${statusOf(other.p)}.`;
}
// Garis mengikuti persentase pada skala tetap. Bagian tanpa estimasi tidak disambung.
function ribbon(days){
  const y=d=>{
    const value=calibrated(d?.p);
    return value===null?null:36-(value<.01?.5:Math.round(value*100))*1.75;
  };
  const tone=d=>valid(d?.p)?({Normal:'#418fcf',Waspada:'#e69a1a',Siaga:'#da574a'})[statusOf(d.p)]:'#dee9eb';
  const stops=days.map((d,i)=>`<stop offset="${12.5+25*i}%" stop-color="${tone(d)}"/>`).join('');
  const segments=days.map((d,i)=>{
    const h=y(d);if(h===null)return '';
    const prev=y(days[i-1]),next=y(days[i+1]),x=50+i*100;
    let line=`M${x} ${h}`;
    if(prev===null)line=`M${x-46} ${h}H${x}`;
    line+=next===null?`H${x+46}`:`C${x+52} ${h} ${x+48} ${next} ${x+100} ${next}`;
    return `<path d="${line}V44H${prev===null?x-46:x}Z" fill="url(#outlookInk)" opacity=".13"/><path d="${line}" stroke="url(#outlookInk)" stroke-width="3.3" fill="none" stroke-linecap="round"/>`;
  }).join('');
  return `<svg class="forecastRibbon" viewBox="0 0 400 44" preserveAspectRatio="none" aria-hidden="true"><defs><linearGradient id="outlookInk" gradientUnits="userSpaceOnUse" x1="0" x2="400">${stops}</linearGradient></defs>${segments}</svg>`;
}
let pickingDay=false;
function riskOutlook(k){
  if(k===cimahi||waitingRisk()||sim||state.history)return '';
  const i=state.day;
  if(outlookStart===null||i<outlookStart||i>outlookStart+3||(!pickingDay&&i>=config.today))
    outlookStart=Math.min(Math.max(0,i-1),state.dates.length-4);
  const days=Array.from({length:4},(_,j)=>{
    const i=outlookStart+j;
    return {i,p:state.forecast[k]?.[i]?.p};
  });
  return `<section class="outlook" aria-label="Tren risiko banjir empat hari">
    <div class="outlookHead"><h3>Tren 4 hari</h3><button id="seeWeek" type="button">Grafik hujan ${icon('right')}</button></div>
    <div class="forecastDays" role="group" aria-label="Pilih hari" style="--slot:${i-outlookStart}">
      ${ribbon(days)}
      ${days.map(({i,p})=>{
        const risk=valid(p)?statusOf(p):'Belum ada',chance=chanceLabel(p);
        const date=fmtDate(state.dates[i],true);
        return `<button type="button" data-day="${i}" aria-label="${date}, ${risk}${chance?', peluang '+chance:''}" aria-pressed="${state.day===i}">
          <span>${dayTitle(i)}</span><b>${chance||(valid(p)?'<span class="noEstimate">Tanpa %</span>':'&nbsp;')}</b><small>${risk}</small>
        </button>`;
      }).join('')}
    </div>
    <p class="outlookNote" aria-live="polite">${trendLine(days)}</p>
  </section>`;
}
function bindOutlook(detail){
  const group=detail.querySelector('.forecastDays');
  if(!group)return;
  group.onclick=e=>{
    const target=e.target.closest('button[data-day]');if(!target)return;
    const before=state.day,old=outlookStart,day=Number(target.dataset.day);
    if(before===day){stop();return}
    pickingDay=true;
    try{seek(day)}finally{pickingDay=false}
    const next=detail.querySelector('.forecastDays');
    const btn=next.querySelector('[aria-pressed=true]');
    if(!motion.matches&&old===outlookStart&&typeof KeyframeEffect!=='undefined'&&'pseudoElement' in KeyframeEffect.prototype){
      const offset=(before-day)*100;
      next.animate([{transform:`translateX(${offset}%)`},{transform:'translateX(0)'}],
        {duration:380,easing:'cubic-bezier(.18,.75,.22,1)',pseudoElement:'::before'});
    }
    btn.focus({preventScroll:true});
  };
  group.onkeydown=e=>{
    if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;
    e.preventDefault();
    const next=e.key==='Home'?0:e.key==='End'?3:state.day-outlookStart+(e.key==='ArrowLeft'?-1:1);
    group.querySelectorAll('button')[Math.max(0,Math.min(3,next))].click();
  };
}
