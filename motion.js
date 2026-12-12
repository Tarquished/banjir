// Animasi hanya mengubah cara tampilan masuk. Data dan fokus diperbarui saat interaksi.
const transitions=(()=>{
  const ease='cubic-bezier(.19,.78,.24,1)';
  const active=new WeakMap();
  const run=(el,keys,duration,delay=0)=>{
    if(!el||typeof el.animate!=='function')return;
    if(motion.matches){
      // Pertahankan kesinambungan panel tanpa pantulan atau rotasi.
      if(keys[0].opacity==null)return;
      keys=[{opacity:.55},{opacity:1}];
      duration=Math.min(190,duration);delay=Math.min(delay,45);
    }
    active.get(el)?.cancel();
    const a=el.animate(keys,{duration,delay,easing:ease,fill:'backwards'});
    active.set(el,a);
  };
  const reveal=(el,y=8,delay=0,ms=320)=>run(el,[
    {opacity:.18,transform:'translateY('+y+'px)'},{opacity:1,transform:'translateY(0)'}
  ],ms,delay);
  function detail(el){
    if(el.hidden)return;
    const blocks=Array.from(el.children).filter(e=>!e.hidden&&e.id!=='connection');
    blocks.forEach((e,i)=>{
      if(i===0)run(e.querySelector('h2'),[{opacity:.4,transform:'translateX(9px)'},{opacity:1,transform:'none'}],320);
      else reveal(e,Math.min(12,5+i*2),Math.min(135,i*35),360);
    });
    const mini=el.querySelector('.mini');
    run(mini,[{transform:'scale(.6)',opacity:0},{transform:'scale(1.08)',offset:.65,opacity:1},{transform:'none'}],430,25);
  }
  function chart(){
    const svg=$('profile')?.querySelector('svg');
    if(!svg||pointer!==null||interval)return;
    run(svg,[{opacity:.25,clipPath:'inset(-10px 89% -5px -5px)'},{opacity:1,clipPath:'inset(-10px -5px -5px -5px)'}],490);
    reveal($('bands'),3,35,280);
  }
  function time(direction){
    if(pointer!==null)return;
    reveal($('when'),direction*5,0,210);
    reveal($('guide')?.firstElementChild,0,0,150);
    reveal($('strip').querySelector('.category'),direction*3,0,215);
  }
  function year(button,from,to){
    const bar=button.querySelector('i');
    if(!from||!to||from===to)return;
    run(bar,[{transform:'scaleY('+from/to+')'},{transform:'scaleY(1)'}],410);
    run(button.firstElementChild,[{transform:'translateY('+(to-from)+'px)'},{transform:'none'}],410);
  }
  function mode(){
    const el=$('modes'),to=el.querySelector('[aria-pressed=true]');
    if(!to||!el.offsetWidth)return;
    const key=to.id+'-'+to.offsetLeft+'-'+to.offsetWidth;
    if(el.dataset.layout===key)return;
    el.dataset.layout=key;
    const old=el.dataset.active;
    el.classList.toggle('switching',!!old&&old!==to.id);
    el.style.setProperty('--modeX',to.offsetLeft+'px');
    el.style.setProperty('--modeScale',to.offsetWidth/100);
    el.classList.add('tracked');
    if(el.dataset.active!==to.id){
      if(el.dataset.active){
        const area=sim?$('rainPanel'):$('strip');
        reveal(area,7,0,300);
        if(!state.selected)reveal($('find'),4,0,240);
      }
      el.dataset.active=to.id;
    }
  }
  function focusInfo(){
    const el=$('focusInfo'),k=state.selected;
    el.hidden=!k||!$('peta').classList.contains('wide');
    if(el.hidden)return;
    const p=value(k);
    const message=waitingRisk()?(state.loading?'Memuat cuaca':'Cuaca belum tersedia'):state.history?num(p)+' kejadian':k===cimahi&&!sim?(valid(rowFor(k)?.x[0])?num(rowFor(k).x[0],1)+' mm hujan':'Hujan belum tersedia'):sim&&!valid(p)?missingLabel(k):sim?'Simulasi '+statusOf(p):statusOf(p);
    el.innerHTML=atlas.miniature(k)+'<span><b>'+k+'</b><small>'+message+', '+period()+'</small></span>'+icon('right');
    el.ariaLabel='Buka detail '+k+', '+message;
  }
  $('focusInfo').onclick=()=>{
    wide(false);$('close').focus({preventScroll:true});
    if(handset.mobile())$('detail').scrollIntoView({block:'start',behavior:motion.matches?'instant':'smooth'});
  };
  function expand(){
    run($('mapframe'),[{opacity:.7,transform:'scale(.986)'},{opacity:1,transform:'none'}],340);
  }
  const watcher=new ResizeObserver(mode);
  watcher.observe($('modes'));
  for(const b of $('modes').children)watcher.observe(b);
  for(const area of [$('list'),$('suggestions')]){
    const link=e=>{
      const btn=e.target.closest('[data-k]');
      if(btn&&!narrow()&&(!e.pointerType||e.pointerType==='mouse'))atlas.preview(btn.dataset.k);
    };
    area.addEventListener('pointerover',link);
    area.addEventListener('focusin',link);
    for(const event of ['pointerleave','focusout'])area.addEventListener(event,()=>atlas.preview(null));
  }
  document.addEventListener('click',e=>{
    const b=e.target.closest('button');
    if(!b||b.closest('#list,#suggestions,#detail')||b.id==='play')return;
    const image=b.querySelector('.icon');
    if(!image||b.id==='previousDate')return;
    if(b.id==='retry'||b.id==='feedRetry'||b.id==='rainReset')
      run(image,[{transform:'rotate(0turn)'},{transform:'rotate(1turn)'}],530);
    else run(image,[{transform:'scale(.84)'},{transform:'scale(1.08)',offset:.6},{transform:'scale(1)'}],270);
  },true);
  return {detail,chart,time,mode,year,reveal,focusInfo,expand};
})();
