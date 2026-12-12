// Dekorasi pantai dan peta orientasi memakai poligon yang sama dengan peta utama.
function mapArtwork(shapes,byName){
  const makeCanvas=(width,height)=>Object.assign(document.createElement('canvas'),{width,height});
  const coast=makeCanvas(1890,1380),sea=coast.getContext('2d');
  const shore=new Path2D();
  for(const region of shapes)shore.addPath(region.path);
  // Seluruh garis pantai dihitung sekali. Jangan mengulang stroke tebal pada setiap frame.
  sea.translate(945,690);sea.scale(600,600);
  sea.lineJoin='round';sea.lineCap='round';sea.filter='blur(0.85px)';
  for(const [radius,color] of [[.096,'#d0e9f2'],[.093,'#e4f4f9'],[.061,'#c5e4ef'],[.058,'#def2f7'],[.031,'#b5dfe9'],[.028,'#d1edf4'],[.010,'#b5deea'],[.007,'#ffffff']]){
    sea.strokeStyle=color;sea.lineWidth=2*radius;sea.stroke(shore);
  }
  // Tekstur dekoratif seperti goresan peta cetak. Tidak menunjukkan elevasi.
  // Potong sekali dengan batas darat yang sama, lalu pakai kembali di setiap zoom.
  const relief=makeCanvas(1890,1380),ink=relief.getContext('2d');
  ink.translate(945,690);ink.scale(600,600);ink.clip(shore,'evenodd');
  const contour=new Path2D(),cols=236,rows=173,step=.0135;
  const field=Array.from({length:rows+1},(_,j)=>Float32Array.from({length:cols+1},(_,i)=>{
    const x=i*step,y=j*step;
    const u=x+.055*Math.sin(12*y+2*x)+.015*Math.sin(31*x-23*y);
    const v=y+.044*Math.cos(15*x-3*y)+.013*Math.sin(21*x+31*y);
    return 1.1*Math.sin(8*u+4*v)+1.45*Math.cos(12*v-4*u)+.49*Math.sin(16*u-11*v)+.26*Math.cos(28*v+19*u);
  }));
  // Kurva halus mengikuti pola organik yang menyambung antarsel.
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const a=field[j][i],b=field[j][i+1],c=field[j+1][i+1],d=field[j+1][i];
    const x=i*step-1.575,y=j*step-1.15;
    const max=Math.max(a,b,c,d);
    for(let h=Math.ceil(Math.min(a,b,c,d)/.435)*.435;h<max;h+=.435){
      const hits=[];
      if((a>h)!==(b>h))hits.push([x+step*(h-a)/(b-a),y]);
      if((b>h)!==(c>h))hits.push([x+step,y+step*(h-b)/(c-b)]);
      if((c>h)!==(d>h))hits.push([x+step*(h-d)/(c-d),y+step]);
      if((d>h)!==(a>h))hits.push([x,y+step*(h-a)/(d-a)]);
      if(hits.length===4&&((a+b+c+d)/4>h)!==(a>h))hits.push(hits.shift());
      for(let n=0;n<hits.length;n+=2){contour.moveTo(...hits[n]);contour.lineTo(...hits[n+1])}
    }
  }
  ink.lineCap='round';ink.lineWidth=.00165;ink.strokeStyle='#fff';ink.stroke(contour);
  function texture(ctx,z){
    if(sim?.demo)return;
    ctx.save();ctx.globalAlpha=Math.min(.11,.069+.016*(z-1));
    ctx.drawImage(relief,-1.575,-1.15,3.15,2.30);ctx.restore();
  }
  const button=$('overview'),locator=button.querySelector('canvas').getContext('2d');
  const base=makeCanvas(264,164),bg=base.getContext('2d');
  function locatorSpace(c){c.setTransform(83,0,0,83,132,82)}
  locatorSpace(bg);
  bg.lineJoin='round';
  for(const s of shapes){
    bg.fillStyle='#99c2cb';bg.strokeStyle='#f5fbfc';bg.lineWidth=.009;
    bg.fill(s.path,'evenodd');bg.stroke(s.path);
  }
  function overview(view,scale,w,h,cx,cy){
    const show=view.z>1.22&&w>=345&&h>=288;
    if(button.hidden===show)button.hidden=!show;
    if(!show)return;
    const c=locator;
    c.resetTransform();c.clearRect(0,0,264,164);c.drawImage(base,0,0);
    locatorSpace(c);
    const selected=byName[state.selected];
    if(selected){c.fillStyle='#066784';c.fill(selected.path,'evenodd')}
    const x=view.x-cx/scale,y=view.y-cy/scale;
    c.strokeStyle='#08738e';c.lineWidth=.019;c.fillStyle='#ffffff42';
    c.beginPath();c.roundRect(x,y,w/scale,h/scale,.035);c.fill();c.stroke();
    c.beginPath();c.moveTo(view.x,view.y-.07);c.lineTo(view.x+.06,view.y);
    c.lineTo(view.x,view.y+.07);c.lineTo(view.x-.06,view.y);c.closePath();
    c.fillStyle='#064863';c.fill();c.lineWidth=.022;c.strokeStyle='#fff';c.stroke();
  }
  button.onclick=()=>selectRegion(null);
  function water(ctx,z){
    if(z>=3.8)return;
    ctx.save();
    ctx.globalAlpha=.89*Math.min(1,(3.8-z)/1.55);
    ctx.drawImage(coast,-1.575,-1.15,3.15,2.30);
    ctx.restore();
  }
  function location(ctx,x,y,name,small,half,progress){
    const lift=small?24:30;
    const opening=motion.matches?1:Math.min(1,progress*2.3);
    const dy=lift-7*(1-opening)**3;
    const py=y-dy;
    ctx.save();
    ctx.translate(x,py);
    const size=.93+.07*opening;
    ctx.scale(size,size);
    const height=small?27:33,width=half*2+(small?12:18);
    ctx.lineJoin='round';
    ctx.beginPath();ctx.roundRect(-width/2,-height/2,width,height,9);
    ctx.shadowColor='rgba(20,62,76,.24)';ctx.shadowBlur=11;ctx.shadowOffsetY=4;
    ctx.fillStyle='#ffffff';ctx.fill();ctx.shadowColor='transparent';
    ctx.beginPath();ctx.moveTo(-6,height/2-1);ctx.lineTo(0,dy);ctx.lineTo(6,height/2-1);ctx.closePath();ctx.fill();
    ctx.fillStyle='#103e50';ctx.fillText(name,0,.5);
    ctx.restore();
    if(!motion.matches&&progress>0&&progress<1){
      const t=Math.max(0,(progress-.52)/.48);
      ctx.save();ctx.strokeStyle='rgba(255,255,255,'+(.95*(1-t))+')';
      ctx.lineWidth=2;ctx.beginPath();ctx.arc(x,y,5+28*t,0,Math.PI*2);ctx.stroke();ctx.restore();
    }

  }
  return {overview,water,location,texture};
}
