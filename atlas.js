// Proyeksi lokal pada lintang tengah Jawa Barat. Posisi teks terpisah dari titik API.
const atlas=(()=>{
  const family=getComputedStyle(document.documentElement).getPropertyValue('--sans').trim();
  const surface=$('surface'),ctx=surface.getContext('2d'),water=$('water'),bg=water.getContext('2d');
  const anchors={
    'Kab. Bekasi':[107.149,-6.20],'Kab. Bogor':[106.965,-6.519],'Kab. Karawang':[107.36,-6.23],
    'Kab. Bandung':[107.605,-7.129],'Kab. Bandung Barat':[107.365,-6.84],'Kab. Garut':[107.79,-7.37],
    'Kab. Sukabumi':[106.71,-7.107],'Kab. Cianjur':[107.145,-7.21],'Kab. Cirebon':[108.48,-6.687],
    'Kab. Indramayu':[108.153,-6.435],'Kab. Tasikmalaya':[108.115,-7.555],
    'Kab. Pangandaran':[108.48,-7.66],'Kab. Ciamis':[108.458,-7.238],
    'Kota Cimahi':[107.543,-6.886],'Kab. Kuningan':[108.55,-7.03],
    'Kab. Sumedang':[107.982,-6.814],'Kab. Majalengka':[108.208,-6.83]
  };
  function project([lon,lat]){return [(lon-107.61)*.993,-lat-6.87]}
  const point=k=>project(anchors[k]||[G.kabs[k].lon,G.kabs[k].lat]);
  const rings=f=>(f.geometry.type==='Polygon'?f.geometry.coordinates:f.geometry.coordinates.flat()).map(r=>r.map(project));
  function shape(rings){
    const path=new Path2D();
    for(const ring of rings){
      ring.forEach(([x,y],i)=>i?path.lineTo(x,y):path.moveTo(x,y));path.closePath();
    }
    return path;
  }
  const shapes=G.geo.jabar.features.map(f=>{
    const poly=rings(f),pts=poly.flat(),xs=pts.map(p=>p[0]),ys=pts.map(p=>p[1]);
    const left=Math.min(...xs),top=Math.min(...ys);
    const length=Math.max(Math.max(...xs)-left,Math.max(...ys)-top);
    const outline=poly.map(r=>'M'+r.map(([x,y])=>Math.round((x-left)/length*100)+','+Math.round((y-top)/length*100)).join('L')+'Z').join('');
    const traces=poly.map(ring=>{
      let length=0;
      for(let i=0;i<ring.length;i++){
        const a=ring[i],b=ring[(i+1)%ring.length];
        length+=Math.hypot(b[0]-a[0],b[1]-a[1]);
      }
      return {path:shape([ring]),length};
    });
    return {k:f.properties.kab,path:shape(poly),outline,traces};
  });
  const byName=Object.fromEntries(shapes.map(s=>[s.k,s]));
  const art=mapArtwork(shapes,byName);
  let flight=1,lastTick=0,velocity={x:0,y:0,z:0};
  const pinned=new Map();
  let emphasis=null,changedAt=0,lit=0,strokeProgress=1,dimStart=0,liveFocus=false;
  const visibleLabels=new Map();
  const unit=t=>Math.max(0,Math.min(1,t));
  const soften=t=>{t=unit(t);return t*t*(3-2*t)};
  function updateEmphasis(now){
    if(emphasis!==state.selected){
      changedAt=now;dimStart=lit;emphasis=state.selected;
    }
    const age=Math.max(0,now-changedAt);
    const fade=soften(age/(motion.matches?210:emphasis?500:360));
    lit=dimStart+((emphasis?1:0)-dimStart)*fade;
    strokeProgress=emphasis?soften((age-55)/(motion.matches?610:1030)):1;
    liveFocus=fade<1||strokeProgress<1;
  }
  function drawBoundary(s){
    ctx.save();ctx.strokeStyle='#07556f';ctx.lineCap='round';
    for(const piece of s.traces){
      if(piece.length<=0)continue;
      if(strokeProgress<1){
        ctx.setLineDash([piece.length*strokeProgress,piece.length*1.01]);
      }
      ctx.stroke(piece.path);
    }
    ctx.restore();
  }
  const lake=shape(G.geo.lake.features.flatMap(rings));
  const adjacent=shape(G.geo.context.features.flatMap(rings));
  const dots=[G.events,G.stations].map(arr=>arr.map(p=>[...project(p),p[2]]));
  const view={x:0,y:0,z:1};
  let w,h,dpr,scale,cx,cy,frame,camera,change,hover,drag,featured;
  function miniature(k){
    const color=`rgb(${byName[k].to})`;
    return `<svg class="mini" viewBox="-3 -3 106 106" aria-hidden="true"><path d="${byName[k].outline}" fill="${color}" stroke="${color}" stroke-width="1" fill-rule="evenodd"/></svg>`;
  }
  // Garis latar hanya digambar ulang saat ukuran atau tema berubah.
  function sea(){
    const seaWash=bg.createLinearGradient(0,0,w*.35,h);
    seaWash.addColorStop(0,'#dfedf4');seaWash.addColorStop(.4,'#e9f7fb');seaWash.addColorStop(1,'#d8eef6');
    bg.fillStyle=seaWash;
    bg.fillRect(0,0,w,h);
  }
  function grid(){
    const interval=view.z>3 ? .25 : view.z>1.2 ? .5 : 1;
    ctx.save();ctx.strokeStyle='#52849a17';
    ctx.lineWidth=1;ctx.setLineDash([2,5]);
    ctx.beginPath();
    for(let lon=103;lon<=112;lon+=interval){
      const [x]=screen(project([lon,-7]));ctx.moveTo(x,0);ctx.lineTo(x,h);
    }
    for(let lat=-10;lat<=-4;lat+=interval){
      const [,y]=screen(project([107,lat]));ctx.moveTo(0,y);ctx.lineTo(w,y);
    }
    ctx.stroke();ctx.restore();
    const km=scale>950?5:scale>390?10:scale>215?20:50;
    const length=Math.round(km/111.2*scale);
    const ruler=$('mapScale');
    if(ruler.textContent!==km+' km')ruler.textContent=km+' km';
    if(ruler.style.width!==length+'px')ruler.style.width=length+'px';
  }
  const screen=([x,y])=>[cx+(x-view.x)*scale,cy+(y-view.y)*scale];
  function colors(){
    const max=state.history?highest():1;
    for(const s of shapes){
      s.from=s.color;
      s.to=waitingRisk()?[213,229,232]:s.k===cimahi&&!state.history&&!sim?.demo?[174,222,210]:sim?.demo&&!valid(value(s.k))?[217,229,232]:colorAt(valid(value(s.k))?value(s.k)/max:null);
      if(!s.from)s.from=s.to;
    }
    featured=names.filter(k=>valid(value(k))&&G.kabs[k].covered).sort((a,b)=>value(b)-value(a))[0];
  }
  function hatch(s){
    ctx.save();ctx.clip(s.path,'evenodd');
    ctx.setTransform(dpr,0,0,dpr,0,0);
    ctx.fillStyle='#dfe5eb';ctx.fillRect(0,0,w,h);ctx.beginPath();
    for(let x=0;x<w+h;x+=5){ctx.moveTo(x,0);ctx.lineTo(x-h,h)}
    ctx.strokeStyle='#61748a';ctx.lineWidth=1.6;ctx.stroke();ctx.restore();
  }
  // Simpan tingkat transparansi agar sakelar dapat dibalik saat animasi berjalan.
  const layerFade=Object.fromEntries(['showEvents','showStations','showNames'].map(id=>{
    const alpha=Number($(id).checked);return [id,{alpha,from:alpha,to:alpha,start:0}];
  }));
  function fade(id,now){
    const v=layerFade[id],next=Number($(id).checked);
    if(next!==v.to){v.from=v.alpha;v.to=next;v.start=now}
    if(v.alpha===v.to)return next;
    const t=Math.min(1,(now-v.start)/(motion.matches?135:185));
    if(t<1)schedule();
    return v.alpha=t===1?next:v.from+(next-v.from)*t*t*(3-2*t);
  }
  function labels(alpha){
    const small=w<560, size=small?11:w<820?12:13;
    const allowed=['Bandung','Bogor','Sukabumi','Cirebon','Karawang','Indramayu','Garut','Cianjur','Tasikmalaya','Subang','Bekasi','Ciamis','Kuningan','Sumedang','Pangandaran','Purwakarta','Majalengka','Bandung Barat'];
    const ranked=[state.selected,...allowed.map(n=>'Kab. '+n),...names.filter(k=>k.startsWith('Kota'))];
    const used=[];
    const visible=new Set(),now=performance.now();
    // Sisakan ruang untuk tombol, judul periode dan legenda saat memperbesar peta.
    const bounds=surface.getBoundingClientRect();
    const controls=['legend','mapright','mapScale','maptools','layerMenu','simMarker','overview','focusInfo']
      .map(id=>$(id).getBoundingClientRect()).filter(r=>r.width&&r.height)
      .map(r=>[r.left-bounds.left-5,r.top-bounds.top-5,r.right-bounds.left+5,r.bottom-bounds.top+5]);
    ctx.textAlign='center';ctx.textBaseline='middle';ctx.lineJoin='round';
    for(const k of new Set(ranked)){
      if(!k)continue;
      const rank=allowed.indexOf(k.slice(5));
      const threshold=k.startsWith('Kota')?1.38+Math.max(0,names.indexOf(k)-17)*.046:
        small&&rank>=7?1.09+(rank-7)*.036:0;
      const opacity=k===state.selected||!threshold?1:soften((view.z-threshold)/.38);
      if(opacity<.01)continue;
      let [x,y]=screen(point(k));
      const name=k.replace('Kab. ','');
      const selected=k===state.selected;
      ctx.font=`${selected?680:580} ${size+(selected?2:0)}px ${family}`;
      const half=ctx.measureText(name).width/2+4;
      if(x-half<0||x+half>w||y<10||y>h-10)continue;
      if(controls.some(([l,t,r,b])=>x+half>=l&&x-half<=r&&y+size/2>=t&&y-size/2<=b))continue;
      if(used.some(([a,b,r])=>Math.abs(a-x)<r+half&&Math.abs(b-y)<size+9))continue;
      if(selected&&x>half+10&&x<w-half-10&&y>52&&
          !controls.some(([l,t,r,b])=>x+half+12>=l&&x-half-12<=r&&y+8>=t&&y-50<=b)){
        art.location(ctx,x,y,name,small,half,flight);
        used.push([x,y-24,half+16],[x,y,half+12]);continue;
      }
      used.push([x,y,half]);
      visible.add(k);
      const col=byName[k].color;
      const bright=col[0]*.21+col[1]*.72+col[2]*.07>135;
      ctx.strokeStyle=bright?'rgba(246,254,255,.72)':'rgba(0,33,66,.48)';
      ctx.fillStyle=bright?'#103950':'#fff';ctx.lineWidth=$('showStations').checked||$('showEvents').checked?3.4:small?2.1:2.6;
      if(!visibleLabels.has(k))visibleLabels.set(k,now);
      const enter=selected||!camera?1:soften((now-visibleLabels.get(k))/155);
      const edge=soften(Math.min(x-half,w-x-half,y-10,h-y-10)/16);
      ctx.globalAlpha=alpha*(selected?1:opacity*enter*edge*(1-.29*lit));
      ctx.strokeText(name,x,y);ctx.fillText(name,x,y);ctx.globalAlpha=alpha;
    }
    for(const k of visibleLabels.keys())if(!visible.has(k))visibleLabels.delete(k);
  }
  function pin(){
    const el=$('callout');
    const k=featured;
    const show=k&&state.history&&!sim&&!state.selected&&view.z===1&&!camera&&Math.abs(view.x)<.01&&Math.abs(view.y)<.01
      &&$('showNames').checked&&!$('showEvents').checked&&!$('showStations').checked&&w>=600&&h>=390;
    el.hidden=!show;if(!show)return;
    const [x,y]=screen(point(k));
    const tx=Math.min(w-208,cx+scale*.54);
    const ty=Math.max(76,cy-scale*.97);
    const content=`<b>${k}</b><span>${num(value(k))+' kejadian'}</span>`;
    if(el.innerHTML!==content)el.innerHTML=content;
    el.style.left=tx+'px';el.style.top=ty+'px';
    const endX=tx,endY=ty+el.offsetHeight*.5;
    if(x>endX-70||y>cy||ty+el.offsetHeight>cy-scale*.59){el.hidden=true;return}
    const py=y-13;
    ctx.beginPath();ctx.moveTo(x,py);ctx.lineTo(x+(endX-x)*.68,endY);ctx.lineTo(endX,endY);
    ctx.lineWidth=2.8;ctx.strokeStyle='#ffffffbf';ctx.stroke();ctx.lineWidth=1.2;ctx.strokeStyle='#326276';ctx.stroke();
    ctx.beginPath();ctx.moveTo(x,py-5);ctx.lineTo(x+5,py);ctx.lineTo(x,py+5);ctx.lineTo(x-5,py);ctx.closePath();ctx.fillStyle='#fff';ctx.fill();ctx.stroke();
  }
  $('callout').onclick=()=>selectRegion(featured);
  function paint(t){
    if(!w||!h)return;
    const small=w<600;
    const {top,bottom}=handset.insets(w,h,small);
    cx=w*.49;cy=(h+top-bottom)*.5;
    scale=Math.max(1,Math.min(w/(small?2.78:2.94),(h-top-bottom)/1.98))*view.z;
    updateEmphasis(performance.now());
    ctx.clearRect(0,0,w,h);grid();ctx.save();
    ctx.translate(cx,cy);ctx.scale(scale,scale);ctx.translate(-view.x,-view.y);
    ctx.lineJoin='round';ctx.lineCap='round';
    art.water(ctx,view.z);
    // Samarkan batas pemotongan data latar provinsi tetangga.
    const mask=ctx.createLinearGradient(-1.65,0,1.48,0);
    const land='#f6f6f2';
    for(const [i,alpha] of [[0,'00'],[.085,'ff'],[.946,'ff'],[1,'00']])mask.addColorStop(i,land+alpha);
    ctx.fillStyle=mask;ctx.fill(adjacent,'evenodd');
    for(const s of shapes){
      s.color=t===1?s.to:mix(s.from,s.to,t);
      ctx.fillStyle='rgb('+s.color+')';ctx.fill(s.path,'evenodd');
      if(!waitingRisk()&&!state.history&&!sim?.demo&&s.k!==cimahi&&!valid(value(s.k)))hatch(s);
      // Sorotan hanya memengaruhi tampilan. Warna dan skor yang disimpan tidak berubah.
      if(lit>.001&&s.k!==state.selected&&s.k!==hover&&!sim?.demo){
        ctx.fillStyle='rgba(243,249,251,'+(.33*lit)+')';
        ctx.fill(s.path,'evenodd');
      }
    }
    art.texture(ctx,view.z);
    ctx.strokeStyle='#ffffffed';ctx.lineWidth=(small?1.05:1.45)/scale;
    for(const s of shapes)ctx.stroke(s.path);
    ctx.fillStyle='#def1f7';ctx.fill(lake);
    for(const k of new Set([state.selected,hover,sim?.demo?demoSource.kab:null])){
      if(!k)continue;
      if(k===hover&&k!==state.selected&&!sim){ctx.fillStyle='#ffffff24';ctx.fill(byName[k].path,'evenodd')}
      if(k===state.selected){
        ctx.strokeStyle='rgba(12,68,87,'+(.15*lit)+')';ctx.lineWidth=(small?6.5:8)/scale;ctx.stroke(byName[k].path);
      }
      ctx.lineWidth=(small?3.8:5.0)/scale;ctx.strokeStyle='#ffffffeb';ctx.stroke(byName[k].path);
      ctx.lineWidth=(small?1.6:2.2)/scale;
      if(k===state.selected)drawBoundary(byName[k]);
      else{ctx.strokeStyle='#35849a';ctx.stroke(byName[k].path)}
    }
    ctx.restore();
    art.overview(view,scale,w,h,cx,cy);
    if(view.z<1.18&&w>575){
      ctx.save();ctx.globalAlpha=Math.max(0,1-(view.z-1)/.18);
      ctx.fillStyle='#527b8d';ctx.font='500 11px '+family;
      ctx.letterSpacing='3px';ctx.textAlign='center';
      ctx.fillText('LAUT JAWA',cx+scale*.24,cy-.895*scale);
      ctx.fillText('SAMUDRA HINDIA',cx-.18*scale,cy+.965*scale);
      ctx.letterSpacing='0px';
      ctx.font='600 13px '+family;
      for(const [label,x,y] of [['Banten',106.25,-6.66],['Jawa Tengah',108.91,-7.26]]){
        const [a,b]=screen(project([x,y]));
        if(a>38&&a<w-83)ctx.fillText(label,a,b);
      }
      ctx.restore();
    }
    const now=performance.now();
    for(const [j,id] of ['showEvents','showStations'].entries()){
      const opacity=fade(id,now);if(!opacity)continue;
      const factor=Math.max(.50,Math.min(1,scale/360));
      const radius=2.85*factor,tri=4.1*factor;
      ctx.save();ctx.globalAlpha=opacity*(.65+.35*factor);
      ctx.fillStyle=j?'#103449':'#e45c31';ctx.lineWidth=.7+.9*factor;ctx.strokeStyle='#fff';
      ctx.beginPath();
      // Satukan simbol pada satu lintasan per lapisan, termasuk saat kamera bergerak.
      for(const p of dots[j]){
        if(!j&&state.history&&state.year>=0&&p[2]!==years[state.year])continue;
        const [x,y]=screen(p);if(x<0||x>w||y<0||y>h)continue;
        if(j){ctx.moveTo(x,y-tri);ctx.lineTo(x+tri,y+tri*.8);ctx.lineTo(x-tri,y+tri*.8);ctx.closePath()}
        else{ctx.moveTo(x,y-radius);ctx.lineTo(x+radius,y);ctx.lineTo(x,y+radius);ctx.lineTo(x-radius,y);ctx.closePath()}
      }
      ctx.stroke();ctx.fill();ctx.restore();
    }
    const nameOpacity=fade('showNames',now);
    if(nameOpacity){ctx.save();ctx.globalAlpha=nameOpacity;labels(nameOpacity);ctx.restore()}
    pin();
  }
  function schedule(){if(!frame)frame=requestAnimationFrame(tick)}
  // Gerak kamera dihitung dalam ruang peta. Skala ikut berubah saat melintasi
  // kota yang berjauhan agar posisi awal dan tujuan masih dapat dikenali.
  function routeBetween(from,to){
    const dx=to.x-from.x,dy=to.y-from.y,d=Math.hypot(dx,dy);
    // Pada mode gerak terbatas, pertahankan arah dengan lengkung zoom lebih dangkal.
    const a=2.05/from.z,b=2.05/to.z,q=(motion.matches?1.1:2)*d;
    if(d<1e-6)return t=>({x:from.x+dx*t,y:from.y+dy*t,z:from.z*Math.pow(to.z/from.z,t)});
    const r0=-Math.asinh((b*b-a*a+q*q)/(2*a*q));
    const r1=-Math.asinh((b*b-a*a-q*q)/(2*b*q));
    const initial=Math.cosh(r0);
    return t=>{
      const r=r0+(r1-r0)*t,weight=Math.cosh(r);
      const part=a*Math.sinh(r-r0)/(q*weight);
      return {x:from.x+dx*part,y:from.y+dy*part,z:Math.max(1,Math.min(6,from.z*weight/initial))};
    };
  }
  function controlPath(a,b){
    // Posisi mengikuti kebalikan skala supaya titik sorot tidak bergeser saat roda diputar.
    return t=>{
      const z=a.z*Math.pow(b.z/a.z,t);
      const u=Math.abs(b.z-a.z)<1e-7?t:(1/a.z-1/z)/(1/a.z-1/b.z);
      return {x:a.x+(b.x-a.x)*u,y:a.y+(b.y-a.y)*u,z};
    };
  }
  function tick(now){
    frame=null;
    if(camera){
      const c=camera,before={...view};
      // Waktu mulai menunggu frame pertama serta peta masuk layar pada HP.
      if(c.begin===null){
        const rect=surface.getBoundingClientRect();
        if(!c.wait||rect.top<innerHeight*.34&&rect.bottom>0||now-c.queued>630)c.begin=now;
      }
      // Abaikan jeda panjang saat tab tertutup atau satu bingkai sibuk.
      if(c.begin!==null){
        const last=c.previous??c.begin;
        c.elapsed+=Math.min(48,Math.max(0,now-last));
        c.previous=now;
      }
      const time=Math.min(1,c.elapsed/c.duration);
      // Variasi smootherstep dengan awal lembut dan ekor perlambatan panjang.
      const u=time+.15*time*(1-time);
      const phase=c.control?1-(1-time)**3:u*u*u*(u*(6*u-15)+10);
      flight=c.control?1:time;
      if(time===1){Object.assign(view,c.to);camera=null}
      else{
        Object.assign(view,c.path(phase));
        if(c.takeoff){
          const drift=Math.min(time*c.duration,165)*Math.exp(-time*c.duration/83)*(1-time)**2;
          view.x+=c.takeoff.x*drift;view.y+=c.takeoff.y*drift;
          view.z=Math.min(6,Math.max(1,view.z+c.takeoff.z*drift));
        }
      }
      const elapsed=Math.max(now-lastTick,6);
      velocity={x:(view.x-before.x)/elapsed,y:(view.y-before.y)/elapsed,z:(view.z-before.z)/elapsed};
      lastTick=now;
    }
    const t=!change?1:soften((now-change.start)/change.duration);
    if(t===1)change=null;
    paint(t);if(camera||change||liveFocus)schedule();
  }
  function refresh(){colors();change=sim?null:{start:performance.now(),duration:pointer!==null?115:motion.matches?185:405};hideTip();schedule()}
  function snapshot(current=false){return {...(current?view:camera?.to||view)}}
  function restore(position){if(camera&&['x','y','z'].every(k=>camera.to[k]===position[k]))return;fly(position)}
  function tipContent(k){
    const v=value(k);
    if(waitingRisk())return `<b>${k}</b>`;
    return `<b>${k}</b><br>${state.history?num(v)+' kejadian':valid(v)?statusOf(v)+(!sim&&chanceLabel(v)?', peluang '+chanceLabel(v):''):missingLabel(k)}`;
  }
  function immediate(){
    change=null;colors();
    if(hover&&!$('tip').hidden)$('tip').innerHTML=tipContent(hover);
    paint(1);
  }
  function resize(){
    if(!surface.clientWidth||!surface.clientHeight)return;
    const ratio=Math.min(2.25,Math.max(1.5,devicePixelRatio));
    if(w===surface.clientWidth&&h===surface.clientHeight&&dpr===ratio){schedule();return}
    w=surface.clientWidth;h=surface.clientHeight;dpr=ratio;
    for(const c of [surface,water]){
      c.width=w*dpr;c.height=h*dpr;c.getContext('2d').setTransform(dpr,0,0,dpr,0,0);
    }
    sea();if(sim?.demo)colors();schedule();
  }
  function fly(to,control=false,wait=false){
    const from={...view},end={...view,...camera?.to,...to};
    const travel=Math.hypot(from.x-end.x,from.y-end.y)*Math.min(from.z,end.z);
    const zoomDelta=Math.abs(Math.log(end.z/from.z));
    const duration=control?(motion.matches?180:250):Math.round(motion.matches
      ?Math.min(1140,580+220*zoomDelta+150*travel)
      :Math.min(1450,690+245*zoomDelta+174*travel));
    const takeoff=camera&&!control&&!motion.matches&&performance.now()-lastTick<65?velocity:null;
    if(travel+zoomDelta<1e-6){
      camera=null;flight=1;Object.assign(view,end);
    }else{
      camera={to:end,control,wait,takeoff,elapsed:0,previous:null,begin:control?(lastTick>0?Math.max(lastTick,performance.now()-17):performance.now()):null,
        queued:performance.now(),duration,path:control?controlPath(from,end):routeBetween(from,end)};
    }
    hideTip();schedule();
  }
  function focus(k){
    const [x,y]=k?point(k):[0,0];
    fly({x,y,z:k?(k===cimahi?5.4:k.startsWith('Kota')?4.25:1.9):1},false,narrow());
  }
  function zoom(by){
    const z=Math.min(6,Math.max(1,(camera?.to.z||view.z)*by));
    fly(z===1?{x:0,y:0,z}:{z},true);
  }
  function pan(x,y){
    camera=null;flight=1;
    view.x=Math.min(1.2,Math.max(-1.2,view.x-x/scale));
    view.y=Math.min(.95,Math.max(-.95,view.y-y/scale));schedule();
  }
  function at(e){
    const box=surface.getBoundingClientRect();
    const x=(e.clientX-box.left-cx)/scale+view.x,y=(e.clientY-box.top-cy)/scale+view.y;
    return shapes.findLast(s=>ctx.isPointInPath(s.path,x*dpr,y*dpr,'evenodd'))?.k;
  }
  function preview(k){
    if(camera||drag||hover===k)return;
    hover=k; $('tip').hidden=true;schedule();
  }
  function hideTip(){hover=null;$('tip').hidden=true;schedule()}
  // Pertahankan koordinat di bawah jari atau kursor selama zoom.
  const local=e=>{const r=surface.getBoundingClientRect();return {x:e.clientX-r.left,y:e.clientY-r.top}};
  const limit=(x,y,z)=>({x:Math.max(-1.2,Math.min(1.2,x)),y:Math.max(-.95,Math.min(.95,y)),z});
  let pinch=null;
  function fingers(){
    const [a,b]=pinned.values();
    return {distance:Math.max(1,Math.hypot(a.x-b.x,a.y-b.y)),x:(a.x+b.x)/2,y:(a.y+b.y)/2};
  }
  // Safari juga mengirim TouchEvent dan GestureEvent saat pengguna mencubit peta.
  // Jangan cegah sentuhan awal agar ketukan, tombol, serta gulir di luar peta tetap berfungsi.
  function reserveMapGesture(e){
    if(e.cancelable)e.preventDefault();
  }
  for(const type of ['touchmove','gesturestart','gesturechange']){
    surface.addEventListener(type,reserveMapGesture,{passive:false});
  }
  surface.onpointerdown=e=>{
    if(e.button!==0||pinned.size>=2)return;
    hideTip();surface.setPointerCapture(e.pointerId);
    const p=local(e);pinned.set(e.pointerId,p);
    if(pinned.size===2){
      const a=fingers();drag=null;camera=null;flight=1;
      pinch={...a,z:view.z,scale,x:view.x+(a.x-cx)/scale,y:view.y+(a.y-cy)/scale};
    }else drag={...p,id:e.pointerId,at:e.timeStamp,vx:0,vy:0};
  };
  surface.onpointermove=e=>{
    if(pinned.has(e.pointerId)){
      const p=local(e);pinned.set(e.pointerId,p);
      if(pinch&&pinned.size===2){
        const a=fingers(),z=Math.min(6,Math.max(1,pinch.z*a.distance/pinch.distance));
        const unit=pinch.scale*z/pinch.z;
        Object.assign(view,z===1?{x:0,y:0,z}:limit(pinch.x-(a.x-cx)/unit,pinch.y-(a.y-cy)/unit,z));
        schedule();return;
      }
      if(!drag||drag.id!==e.pointerId)return;
      const dx=p.x-drag.x,dy=p.y-drag.y,dt=Math.max(7,e.timeStamp-drag.at);
      if(!drag.moved&&Math.hypot(dx,dy)<6)return;
      drag={...p,id:e.pointerId,moved:true,at:e.timeStamp,
        vx:drag.vx*.48+.52*dx/dt,vy:drag.vy*.48+.52*dy/dt};
      surface.style.cursor='grabbing';pan(dx,dy);return;
    }
    if(e.pointerType!=='mouse'||camera||drag)return;
    const k=at(e),tip=$('tip');
    surface.style.cursor=k?'pointer':'grab';
    if(k!==hover||tip.hidden&&k){
      hover=k;tip.hidden=!k;
      if(k)tip.innerHTML=tipContent(k);
      schedule();
    }
    if(!k)return;
    tip.style.left=Math.max(6,Math.min(e.offsetX+14,w-tip.offsetWidth-5))+'px';
    tip.style.top=Math.max(6,Math.min(h-tip.offsetHeight-5,e.offsetY-tip.offsetHeight-7))+'px';
  };
  function release(e,cancel=false){
    if(!pinned.has(e.pointerId))return;
    // Pada sapuan singkat, posisi akhir bisa berubah tanpa pointermove perantara.
    const end=local(e);
    const tap=drag&&!drag.moved&&!pinch&&!cancel&&Math.hypot(end.x-drag.x,end.y-drag.y)<6;
    const hit=tap?at(e):null;
    pinned.delete(e.pointerId);
    if(drag?.moved&&!cancel&&!motion.matches&&e.timeStamp-drag.at<75){
      const momentum=Math.min(82,104/Math.max(.001,Math.hypot(drag.vx,drag.vy)));
      fly(limit(view.x-drag.vx*momentum/scale,view.y-drag.vy*momentum/scale,view.z),true);
    }
    drag=null;pinch=null;
    if(pinned.size===1){
      const [id,p]=pinned.entries().next().value;
      drag={...p,id,moved:true,at:e.timeStamp,vx:0,vy:0};
    }
    if(hit)selectRegion(hit);
    surface.style.cursor='grab';hideTip();
  }
  surface.onpointerup=e=>release(e);
  surface.onpointercancel=surface.onlostpointercapture=e=>release(e,true);
  surface.onpointerleave=hideTip;
  surface.onwheel=e=>{
    if(narrow()||e.ctrlKey||!e.deltaY)return;
    e.preventDefault();
    const p=local(e),change=Math.max(-.32,Math.min(.32,-e.deltaY*(e.deltaMode?16:1)*.002));
    const base=camera?.control?camera.to:view;
    const z=Math.min(6,Math.max(1,base.z*Math.exp(change)));
    const delta=(1/base.z-1/z)*view.z/scale;
    fly(z===1?{x:0,y:0,z}:limit(base.x+(p.x-cx)*delta,base.y+(p.y-cy)*delta,z),true);
  };

  surface.onkeydown=e=>{
    const d={ArrowUp:[0,40],ArrowDown:[0,-40],ArrowLeft:[40,0],ArrowRight:[-40,0]}[e.key];
    if(d){e.preventDefault();pan(...d)}if(e.key==='+')zoom(1.3);if(e.key==='-')zoom(1/1.3);
  };
  $('plus').onclick=()=>zoom(1.35);$('minus').onclick=()=>zoom(1/1.35);$('home').onclick=()=>selectRegion(null);
  new ResizeObserver(resize).observe(surface);document.fonts.onloadingdone=resize;
  colors();resize();
  const effects=()=>({focus:emphasis,shade:lit,outline:strokeProgress,labels:visibleLabels.size,layers:Object.fromEntries(Object.entries(layerFade).map(([id,v])=>[id,v.alpha]))});
  return {effects,refresh,preview,focus,schedule,resize,miniature,immediate,snapshot,restore};
})();
