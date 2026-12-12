// Satu permukaan gulir di layar tegak. Saat mendatar, peta tetap di sebelah hasil.
const handset=(()=>{
  const root=document.documentElement, vv=window.visualViewport;
  const layout=matchMedia('(min-width:560px) and (max-height:580px) and (min-aspect-ratio:5/4), (min-width:861px) and (max-height:615px) and (pointer:coarse)');
  const split=()=>root.classList.contains('split'), mobile=()=>narrow()||split();
  const behavior=()=>'smooth';
  const top=()=>window.scrollTo({top:0,behavior:behavior()});
  let resizeFrame=0,previousScroll=0,fullHeight=innerHeight,fullWidth=innerWidth;
  const expanded=()=>$('peta').classList.contains('wide');
  function reveal(){
    if(expanded()||!mobile())return;
    if(split()){top();return}
    $('mapframe').scrollIntoView({block:'start',behavior:behavior()});
  }
  function insets(width,height,small){
    if(split()){
      const full=expanded()&&height>innerHeight-90;
      const top=(sim&&!expanded())?36:full?13:8;
      return {top,bottom:height<315?55:64};
    }
    if(narrow()){
      const top=sim?40:13;
      return {top,bottom:width<600?(state.history?61:sim?94:80):48};
    }
    return {top:74,bottom:small?(state.history?82:sim?124:112):sim?50:43};
  }
  function dismiss(){
    $('suggestions').hidden=true;
    if(document.activeElement===$('query'))$('query').blur();
  }
  function fullscreen(on){
    if(on)previousScroll=scrollY;
    root.classList.toggle('mapOpen',on);
    document.querySelector('header').inert=on;
    $('peta').scrollTop=0;
    if(!on&&mobile())window.scrollTo({top:previousScroll,behavior:'instant'});
  }
  // Papan ketik dapat memperkecil area terlihat tanpa mengubah tinggi halaman.
  function fit(){
    if(resizeFrame)return;
    resizeFrame=requestAnimationFrame(()=>{
      resizeFrame=0;
      const active=document.activeElement, editing=active.matches('input[type=number],input[type=search]');
      const height=vv?.height||innerHeight,offset=vv?.offsetTop||0;
      if(!editing||innerWidth!==fullWidth){fullHeight=innerHeight;fullWidth=innerWidth}
      const keyboard=editing&&height<Math.max(fullHeight,innerHeight)*.85;
      // Perubahan tinggi karena papan ketik tidak menandakan rotasi perangkat.
      if(!keyboard&&split()!==layout.matches)arrange();
      root.classList.toggle('editing',keyboard&&mobile());
      if(mobile()&&!$('peta').hidden){
        const bottom=$('query').getBoundingClientRect().bottom;
        const dock=split()||expanded()||keyboard?0:$('nav').offsetHeight;
        const room=Math.max(48,Math.floor(height+offset-bottom-16-dock));
        root.style.setProperty('--menu-room',room+'px');
      }
      if(keyboard&&active.type==='number'){
        const r=active.getBoundingClientRect();
        if(r.bottom>height+offset-8||r.top<offset+70)active.scrollIntoView({block:'center',behavior:'instant'});
      }
    });
  }
  function placeSummary(){
    const panel=$('peta'),link=$('focusInfo');
    const beside=split()&&expanded()&&['simulating','revealTime'].some(c=>panel.classList.contains(c));
    if(beside&&link.parentNode!==panel)panel.insertBefore(link,$('timeline'));
    if(!beside&&link.parentNode!==$('mapframe'))$('mapframe').insertBefore(link,$('overview'));
  }
  function arrange(){
    root.classList.toggle('split',layout.matches);
    placeSummary();
    fit();
  }
  arrange();
  layout.addEventListener('change',fit);
  addEventListener('resize',fit,{passive:true});
  vv?.addEventListener('resize',fit,{passive:true});
  vv?.addEventListener('scroll',fit,{passive:true});
  document.addEventListener('focusin',fit);
  document.addEventListener('focusout',fit);
  $('nav').addEventListener('click',e=>{
    const a=e.target.closest('a');
    if(a&&mobile()&&a.hash===(location.hash||'#peta')){
      e.preventDefault();dismiss();top();
    }
  });
  $('surface').addEventListener('pointerdown',dismiss);
  return {mobile,split,top,reveal,fit,fullscreen,insets,dismiss,placeSummary};
})();
