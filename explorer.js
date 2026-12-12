// Koordinat pengguna hanya dicocokkan dengan batas daerah di perangkat ini.
function insideRing(x,y,ring){
  let inside=false;
  for(let i=0,j=ring.length-1;i<ring.length;j=i++){
    const [a,b]=ring[i],[c,d]=ring[j];
    if((b>y)!==(d>y)&&x<(c-a)*(y-b)/(d-b)+a)inside=!inside;
  }
  return inside;
}
function regionAt(x,y){
  if(!valid(x)||!valid(y)||x<106||x>109.5||y< -8.3||y> -5.5)return null;
  const matches=G.geo.jabar.features.filter(({geometry:g})=>{
    const polys=g.type==='Polygon'?[g.coordinates]:g.coordinates;
    return polys.some(([outer,...holes])=>insideRing(x,y,outer)&&!holes.some(ring=>insideRing(x,y,ring)));
  });
  return matches.length===1?matches[0].properties.kab:null;
}
// Pencarian atas 27 nama lokal. Awalan administratif didahulukan saat disebut.
const foldName=s=>s.toLocaleLowerCase('id-ID').replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const gazetteer=names.map(k=>({k,type:k.startsWith('Kota')?'kota':'kab',label:foldName(k.slice(5))}));
function editDistance(a,b){
  const d=Array.from({length:a.length+1},(_,i)=>Array.from({length:b.length+1},(_,j)=>i?j?0:i:j));
  for(let i=1;i<=a.length;i++)for(let j=1;j<=b.length;j++){
    d[i][j]=Math.min(d[i-1][j]+1,d[i][j-1]+1,d[i-1][j-1]+Number(a[i-1]!==b[j-1]));
    if(i>1&&j>1&&a[i-1]===b[j-2]&&a[i-2]===b[j-1])d[i][j]=Math.min(d[i][j],d[i-2][j-2]+1);
  }
  return d[a.length][b.length];
}
function findRegions(input){
  const q=foldName(input);
  if(!q)return names;
  const words=q.split(' ');
  if(words.length>1){
    for(const i of [0,words.length-1]){
      if(words[i].length===4&&editDistance(words[i],'kota')===1)words[i]='kota';
      if(words[i].length>=8&&words[i].length<=10&&editDistance(words[i],'kabupaten')===1)words[i]='kabupaten';
    }
  }
  const qualifier=words.find(s=>/^(kabupaten|kab|kota)$/.test(s));
  const type=qualifier?.startsWith('kab')?'kab':qualifier;
  const term=words.filter(w=>w!==qualifier).join('');
  if(term.length>32)return [];
  const max=term.length<4?0:term.length>=8?2:1;
  const records=[];
  for(const row of gazetteer){
    if(type&&row.type!==type)continue;
    const label=row.label.replaceAll(' ','');
    let rank=label===term?0:label.startsWith(term)?1:label.includes(term)?2:Infinity;
    if(max&&rank===Infinity){
      const candidates=[label,...row.label.split(' ')];
      const cost=Math.min(...candidates.map(v=>editDistance(term,v)));
      if(cost<=max)rank=3+cost+(label.length>term.length+max?1:0);
    }
    if(isFinite(rank))records.push({rank,k:row.k});
  }
  return records.sort((a,b)=>a.rank-b.rank).map(r=>r.k);
}

// Kamera dan pilihan wilayah disimpan hanya dalam memori tab, terpisah per simulasi.
const cameraTrails=new WeakMap();
function viewTrail(){
  const key=sim||state;
  if(!cameraTrails.has(key))cameraTrails.set(key,[]);
  return cameraTrails.get(key);
}
function rememberView(k){
  const trail=viewTrail();
  if(!k){trail.length=0;return}
  // Saat berpindah cepat, simpan tujuan terakhir alih-alih bingkai di tengah jalan.
  const camera=atlas.snapshot();
  const last=trail.at(-1);
  if(last?.k===state.selected&&['x','y','z'].every(n=>last.camera[n]===camera[n]))return;
  trail.push({camera,k:state.selected});
  if(trail.length>15)trail.shift();
}
function updateBackView(){
  const b=$('backView'),entry=viewTrail().at(-1);
  b.hidden=!entry;
  const label=entry?.k?'Kembali ke '+entry.k:'Kembali ke tampilan sebelumnya';
  b.title=label;b.ariaLabel=label;
}
$('backView').onclick=()=>{
  const last=viewTrail().pop();
  if(!last)return;
  selectRegion(last.k,last);
  if(!last.k){
    $('surface').focus({preventScroll:true});
    handset.reveal();
  }
};

// Hanya gunakan koordinat sekali untuk memilih poligon. Tidak ada layanan geocoding.
let locationRequest=0,locationTimer;
function clearLocation(){
  ++locationRequest;clearTimeout(locationTimer);
  $('locate').removeAttribute('aria-busy');
  $('locateStatus').hidden=true;
  $('locateStatus').textContent='';
}
function positionMessage(label,pending=false){
  const status=$('locateStatus');
  status.textContent=label;status.hidden=false;
  $('locate').setAttribute('aria-busy',String(pending));
  clearTimeout(locationTimer);
  locationTimer=setTimeout(()=>pending?positionMessage('Pencarian terlalu lama. Coba lagi atau cari wilayah.'):clearLocation(),pending?20000:6500);
  if(!pending)++locationRequest;
}
$('locate').onclick=()=>{
  const waiting=$('locate').getAttribute('aria-busy')==='true';
  clearLocation();
  if(waiting)return;
  $('suggestions').hidden=true;layers(false);
  if(!window.isSecureContext||!navigator.geolocation){
    positionMessage('Lokasi tidak tersedia. Buka situs melalui HTTPS atau cari wilayah.');return;
  }
  const request=locationRequest;
  positionMessage('Mencari wilayah Anda',true);
  const fail=error=>{
    if(request!==locationRequest)return;
    positionMessage(error?.code===1?'Izin lokasi ditolak. Cari wilayah atau ubah izin di browser.':
      error?.code===3?'Lokasi belum ditemukan. Coba lagi atau cari wilayah.':'Lokasi tidak tersedia. Cari wilayah lewat nama.');
  };
  try{
    navigator.geolocation.getCurrentPosition(({coords})=>{
      if(request!==locationRequest)return;
      const k=regionAt(coords.longitude,coords.latitude);
      if(!k){positionMessage('Lokasi tidak cocok dengan wilayah di Jawa Barat. Cari lewat nama.');return}
      if(coords.accuracy>10000){positionMessage('Lokasi kurang akurat. Cari wilayah lewat nama.');return}
      selectRegion(k);
    },fail,{enableHighAccuracy:false,maximumAge:0,timeout:11000});
  }catch(error){fail(error)}
};
document.addEventListener('click',e=>{
  if(!e.composedPath().includes($('lookup'))&&!$('locateStatus').hidden)clearLocation();
});
