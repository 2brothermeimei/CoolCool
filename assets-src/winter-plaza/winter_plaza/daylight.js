/* A continuous game clock. Time is local to the plaza. The last stop joins to the first. */
const DETAIL=2;
const SKY_H=328, SKY_W=1088, HORIZON=188, FULL_H=SKY_H+680;
const PHASES=[
 // hour, name, upper sky, horizon, sky reflection, cloud light, cloud shade, ambient colour, strength, stars
 [6,'粉紅色','f08fae','ffe0d3','efb3cf','fff5e6','d593ba','ff9db5',.138,.085],
 [9,'粉紫色','cb8ede','ffcedf','d1afdf','fff1ed','ae84d0','e6a7e9',.104,.042],
 [12,'紫色','8651cf','dfbbfa','ad99e0','fff0ff','9068c8','a281f0',.112,.05],
 [16,'紫藍色','4e4bbe','b299f9','8184d8','f7d9ff','6457b0','7674e6',.16,.31],
 [20,'藍色','102561','527fcd','315eaa','b5dbff','263f86','375cb4',.075,1],
 [24,'藍色','0b1a4a','375da8','274780','97beff','23336b','182c70',.16,1],
 [28,'粉藍色','83c3ee','d2edfa','88c5e5','fff4fb','88a9dd','97d6ff',.16,.41],
 [30,'粉紅色','f08fae','ffe0d3','efb3cf','fff5e6','d593ba','ff9db5',.138,.085]
];
const SKY_TIMES=[6,9,12,16,20,4], SKY_NAMES=['早上','上午','中午','午後','晚上','凌晨'];
const WHEEL=['morning','sunset','night'];
const skyMod=(i,n=24)=>((i%n)+n)%n, cut=x=>Math.max(0,Math.min(1,x)), ease=t=>t*t*(3-2*t), smooth=(a,b,n)=>ease(cut((n-a)/(b-a)));
const skyHex=a=>[0,2,4].map(i=>parseInt(a.slice(i,i+2),16)), mixRGB=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*cut(t)));
const asCSS=c=>'rgb('+c.join(',')+')',packRGB=c=>((255<<24)|(c[2]<<16)|(c[1]<<8)|c[0])>>>0;
const noise=(k,s=0)=>skyMod(Math.sin(k*147.41+s*27.63+921.322)*43758.5453,1);
const dayKey=h=>skyMod(h-6)+6;
function skyAt(hour){
 let h=dayKey(hour),i=0;
 while(i<PHASES.length-2&&h>=PHASES[i+1][0])++i;
 const a=PHASES[i],b=PHASES[i+1],t=ease((h-a[0])/(b[0]-a[0])),c=k=>mixRGB(skyHex(a[k]),skyHex(b[k]),t);
 const v=k=>a[k]+(b[k]-a[k])*t;
 const phase=i>=5?(i===5?4:5):i, after=(i===4?4:(phase+1)%6);
 const time=hour=>{
  const m=skyMod(Math.floor(hour*60+1e-6),1440);
  return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
 };
 const anchors=[[6,0],[12,0],[16,.48],[17.5,1],[20,2],[25,2],[28,2.59],[30,3]];
 let j=0;while(j<anchors.length-2&&h>=anchors[j+1][0])j++;
 const [h0,z0]=anchors[j],[h1,z1]=anchors[j+1],k=z0+(z1-z0)*smooth(h0,h1,h);
 const l=Math.floor(k);
 return {h,clock:time(h),phase,nearest:t>.50?after:phase,top:c(2),base:c(3),river:c(4),shine:c(5),shade:c(6),tint:c(7),wash:v(8),stars:v(9),a:WHEEL[l%3],b:WHEEL[(l+1)%3],f:k-l};
}
function skyCanvas(w,h){let c=new OffscreenCanvas(w,h);let g=c.getContext('2d');g.imageSmoothingEnabled=false;return {c,g}}
function glint(g,x,y,r,colour='#fff6da'){
 x=Math.round(x);y=Math.round(y);
 g.fillStyle=colour;g.fillRect(x-r,y,2*r+1,1);g.fillRect(x,y-r,1,2*r+1);
 if(r>2)g.fillRect(x-1,y-1,3,3);
 if(r>4){g.fillRect(x-1,y-2,3,5);g.fillRect(x-2,y-1,5,3)}
}
// A bank of overlapping lit puffs. Keep the same geometry and re-light the individual
// stepped volumes at each time of day, without fading the silhouettes.
class SugarClouds{
 constructor(rows,seed){
  const W=SKY_W,H=HORIZON,N=W*H,depth=new Float32Array(N).fill(-999),index=new Uint8Array(N);
  Object.assign(this,skyCanvas(W,H));this.im=this.g.createImageData(W,H);this.rgba=new Uint32Array(this.im.data.buffer);this.idx=index;
  let j=seed;const r=()=>noise(j++,9);
  function puff(x,y,rx,ry,z){
   for(let v=Math.max(0,Math.floor(y-ry));v<=Math.min(H-1,Math.ceil(y+ry));v++){
    let ny=(v-y)/ry, d2=1-ny*ny;if(d2<=0)continue;
    let sx=Math.sqrt(d2)*rx;
    for(let u=Math.ceil(x-sx);u<=x+sx;u++){
     const k=v*W+skyMod(u,W),nx=(u-x)/rx,nz=Math.sqrt(Math.max(0,d2-nx*nx)),dist=z+nz*ry;
     if(dist<=depth[k])continue;
     depth[k]=dist;
     const lum=.48+.28*nz-.48*ny-.206*nx+.04*Math.sin(.47*u+.3*v)+.07*noise(u,v);
     index[k]=1+Math.min(6,Math.floor(cut(lum-.12)*7));
    }
   }
  }
  for(const [x,y,w,h] of rows){
   let ps=[];
   for(let n=0;n<11;n++){
     const q=(n-5)/5,lift=1-q*q,rr=h*(.22+(.25+.51*r())*lift);
     const cx=x+w*.4*q,cy=y-.3*rr+r()*h*.12;
     puff(cx,cy,Math.max(rr*1.2,.11*w),rr*.76,0);ps.push([cx,cy,rr]);
   }
   for(let [cx,cy,r0] of ps){
    for(let k=0;k<5;k++){
     let a=r()*Math.PI*2,R=r0*(.2+.31*r()),u=cx+Math.cos(a)*.96*r0,v=cy+Math.sin(a)*.61*r0;
     puff(u,v,1.34*R,.86*R,.11*r0);
    }
   }
   for(let n=0;n<13;n++){
    const s=w*(r()-.5),d=h*(.14+r()*.28);
    puff(x+s,y+h*(.06+r()*.19),d*1.55,d*.94,h*.37);
   }
   for(let n=0;n<7;n++)puff(x+(r()-.5)*w,y+h*(.26+r()*.23),r()*w*.12+2,1+r()*h*.064,h*.24);
  }
  for(let i=N-1;i>=W;i--)if(index[i]&&index[i-W]===0)index[i]=8;
 }
 draw(g,sky,x,far){
   const a=far?.55:0,b=far?.42:.02, shade=mixRGB(sky.shade,sky.base,a),light=mixRGB(sky.shine,sky.base,b);
   const pal=[0,...[.045,.13,.20,.34,.48,.69,.89,1].map((v,i)=>packRGB(mixRGB(shade,light,v)))];
   if(this.last!==pal.join('/')){
    for(let i=0;i<this.rgba.length;i++)this.rgba[i]=pal[this.idx[i]];
    this.g.putImageData(this.im,0,0);this.last=pal.join('/');
   }
   const sx=skyMod(Math.round(x),SKY_W);
   g.drawImage(this.c,sx,0);if(sx)g.drawImage(this.c,sx-SKY_W,0)
 }
}
function pixelCircle(g,x,y,r,c){
 g.fillStyle=c;
 for(let j=-r;j<=r;j++){
  let w=Math.round(Math.sqrt(r*r-j*j));g.fillRect(x-w,y+j,w*2+1,1);
 }
}
function celestial(g,s) {
 const moon=s.h>=18.5&&s.h<28.75,h=moon?s.h:s.h>28?s.h-24:s.h;
 const a=moon?cut((h-18.5)/10.25):cut((h-4.75)/13.75);
 const power=smooth(0,.13,a)*smooth(1,.85,a),elev=Math.sin(Math.PI*a);
 if(power<=.001)return;
 const x=Math.round(moon?866-644*a:172+744*a),y=Math.round((moon?78:96)-(moon?32:46)*elev),r=moon?24:19;
 const glow=moon?[186,220,255]:[255,235,186];
 g.save();g.globalAlpha=power;
 let halo=g.createRadialGradient(x,y,0,x,y,100);
 for(let [v,p] of [[0,.82],[.22,.59],[.32,.26],[.58,.084],[1,0]])halo.addColorStop(v,'rgba('+glow.join(',')+','+p+')');
 g.fillStyle=halo;g.fillRect(x-100,y-95,201,190);
 if(moon){
  pixelCircle(g,x,y,r+1,'#d7eaff');pixelCircle(g,x,y,r,'#f7faff');
  pixelCircle(g,x-1,y-1,21,'#e2edff');pixelCircle(g,x+2,y-1,19,'#f3f7ff');
  const craters=[[-10,-10,4],[-12,-5,5],[-11,0,3],[-3,-10,3],[6,7,5],[2,5,4],[13,5,2],[0,14,2],[-9,10,2],[9,-11,2]];
  for(let [a,b,r] of craters)pixelCircle(g,x+a,y+b,r,'#ccdcfa8a');
  glint(g,x+13,y-14,3,'#fff');
 } else {
  pixelCircle(g,x,y,r+4,'#ffedbd41');pixelCircle(g,x,y,r+1,'#ffeab7');pixelCircle(g,x,y,r,'#fff5cd');
  pixelCircle(g,x,y,15,'#fffdea');
  for(let j=0;j<8;j++){
   const d=j*Math.PI/4;
   g.fillStyle='#fff8dfad';
   for(let k=22;k<=(j%2===0?28:24);k++)g.fillRect(Math.round(x+k*Math.cos(d)),Math.round(y+k*Math.sin(d)),1,1)
  }
 }
 g.restore();
}
// Distant sugar roofs, lit windows, layered hills. This landscape is behind the game camera.
function skyline(g,s,t){
 const W=SKY_W,h=140,F=(...a)=>asCSS(mixRGB(...a));
 g.save();g.translate(0,HORIZON-h);
 let back=F(s.base,s.shade,.32),roof=F(s.base,s.shade,.64),side=F(s.base,s.shade,.74),wall=F(s.base,s.shade,.45);
 const gl=F(s.base,s.shine,.66),snow=F(s.base,s.shine,.42),light=F(s.shine,[255,213,147],s.stars*.96);
 function box(x,y,w,b,c){g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(b))}
 for(let x=0;x<W;x+=2){
  const y=111+Math.floor(8*Math.sin(x*.02+.41)+5*Math.sin(x*.053)+5*Math.sin(x*.011+1));
  box(x,y,2,h-y,back);box(x,y,2,1,snow);
 }
 for(let j=0;j<55;j++){
  let x=Math.floor(noise(j,421)*W),w=Math.floor(10+noise(j,321)*19),y=Math.floor(106+noise(j,521)*18);
  box(x,y,w,h-y,wall);
  for(let i=0;i<w/2;i++)box(x+i,y-i,w-2*i,1,roof);
  for(let i=3;i<w-1;i+=6)box(x+i,y+4,2,4,noise(j,i)>.6?light:snow)
 }
 function tower(x,y,r,d,p){
  box(x-r,y,r*2+1,h-y,wall);box(x+Math.round(r/3),y,Math.ceil(r*.72),h-y,side);box(x-r-1,y,r*2+3,3,snow);
  box(x-r-1,y+4,r*2+3,2,roof);
  for(let j=-1;j<=1;j++)if(Math.abs(j)*6<r){
   const a=x+j*Math.round(r*.69);
   box(a-2,y+9,4,7,side);box(a-1,y+8,2,8,side);
   box(a-1,y+10,2,5,((j+p)%3===0||s.stars<.12)?gl:light);
  }
  for(let j=0;j<d;j++){
   let k=1-j/d,w=Math.floor((r+2.5)*(p%2?Math.pow(k,1.3):Math.sqrt(1-(1-k)**2)));
   let v=y-j;box(x-w,v,2*w+1,1,roof);box(x-w,v,Math.round(w*.5),1,wall);box(x+w*.52,v,Math.round(w*.5),1,side);
   box(x-w,v,((p%2)&&j<d*.57)?2:1,gl);
   if(w>4&&!((p%2)))box(x-w*.4,v,1,1,snow);
   if(j===Math.floor(.27*d))box(x-w,v,2*w+1,1,snow);
  }
  box(x-r-2,y-1,2*r+5,1,snow);box(x,y-d-8,1,9,roof);
  if(r>8){
   for(let j=0;j<11;j++)box(x+j,y-d-7+Math.sin(t*1.1+j*.5),1,j>7?3:5,roof);
   glint(g,x,y-d-9,2,light);
  }else box(x-1,y-d-9,3,3,light);
 }
 for(let [x,y,r,d,p] of [[64,99,10,17,1],[115,114,8,21,1],[298,108,8,11,0],[354,117,6,12,1],[410,115,7,19,1],[430,126,10,12,0],[449,107,7,23,1],[465,110,11,16,0],[483,120,6,13,1],[590,121,7,14,1],[609,115,8,17,0],[638,120,7,23,1],[662,115,10,15,0],[750,126,10,22,1],[828,107,8,19,0],[940,112,12,20,0],[999,103,7,22,1],[1032,111,9,14,0]]) tower(x,y,r,d,p);
 for(let x=0;x<W;x+=2){
  const y=Math.floor(129+3*Math.sin(x*.041+1)+1.4*Math.sin(x*.33)+1.5*Math.cos(x*.12)+1.6*noise(x));
  box(x,y,2,h-y,side);box(x,y,2,2,roof)
 }
 box(0,h-3,W,3,wall);box(0,h-1,W,1,snow);
 for(let j=0;j<46;j++){
  const x=Math.floor(W*noise(j,24));g.globalAlpha=.33+s.stars*.49;
  box(x,h-5+Math.sin(x),2,2,light);
 }
 g.restore();
}
const STILLS={morning:[96,159,206],sunset:[127,120,181],night:[54,80,146]};
class PlazaSky {
 static async open(scene){
  const images={};
  await Promise.all(WHEEL.map(async m=>{
   const r=await fetch('shore_'+m+'.png');images[m]=await createImageBitmap(await r.blob());
  }));
  return new PlazaSky(scene,images);
 }
 constructor(scene,images){
  this.S=scene;this.shore=images;
  this.near=new SugarClouds([[18,72,173,54],[133,97,127,24],[284,36,78,12],[395,109,85,12],[790,117,199,30],[930,55,124,22],[1048,86,166,34]],521);
  this.far=new SugarClouds([[16,135,180,34],[185,132,130,16],[315,145,252,41],[512,140,94,13],[587,151,68,17],[708,147,173,32],[861,146,164,20],[978,142,173,44]],951);
  this.band=skyCanvas(SKY_W*DETAIL,240*DETAIL);this.band.g.scale(DETAIL,DETAIL);
  this.next=skyCanvas(SKY_W*DETAIL,680*DETAIL);this.next.g.scale(DETAIL,DETAIL);
  const water=scene.meta.tracks.find(q=>q.t==='sea').water;
  this.sea=water;this.mirror=skyCanvas(water.head.w,water.head.h);
  this.stars=Array.from({length:205},(_,i)=>[Math.floor(noise(i,11)*SKY_W),4+Math.floor(noise(i,36)*157),i%27===0?5:i%15===0?3:i%9===0?2:i%4===0?1:0,noise(i,51)]);
  this.waves=Array.from({length:465},(_,i)=>[Math.round(noise(i,52)*SKY_W),noise(i,77),noise(i,71),noise(i,15)]);
 }
 atmosphere(g,s,t){
  const W=SKY_W,h=HORIZON;
  for(let y=0;y<h;y+=2){
   const a=y/h;const c=mixRGB(s.top,s.base,.84*a+.16*a*a);
   g.fillStyle=asCSS(c);g.fillRect(0,y,W,2)
  }
  for(let [x,y,r,k] of this.stars){
    let d=.5+.5*Math.cos(.8*t*(1+k)+k*19);
    g.globalAlpha=cut((s.stars+(r>1?.21:0))*(.34+.66*d));
    if(r>1){
     glint(g,x,y,Math.ceil(r*(.55+.45*d)),k>.46?'#fff6ce':'#fff4ff')
    }else {g.fillStyle='#f2faff';g.fillRect(x,y,r+1,r+1)}
  }
  g.globalAlpha=1;
  celestial(g,s);
  this.far.draw(g,s,Math.sin(t*Math.PI/72)*20,true);
  this.near.draw(g,s,Math.sin(t*Math.PI/48-.68)*35,false);
  skyline(g,s,t);
  const deep=mixRGB(STILLS[s.a],STILLS[s.b],s.f),end=mixRGB(deep,s.river,.55-.27*s.stars);
  const high=mixRGB(s.river,s.base,.70),mid=mixRGB(s.river,end,.28),span=SKY_H-h;
  for(let j=0;j<span;j+=2){
   const y=j/span;
   g.fillStyle=asCSS(y<.27?mixRGB(high,mid,y/.27):mixRGB(mid,end,(y-.27)/.73));g.fillRect(0,h+j,W,2);
  }
  const reflections=Array.from({length:16},(_,i)=>asCSS(mixRGB(s.shine,s.base,i*.025)));
  for(let [x,y,k,p] of this.waves){
   const b=Math.floor(y*span),u=x+Math.floor(Math.cos(t*1.3+k*48)*4);
   g.fillStyle=k>.19?reflections[Math.floor(p*16)]:asCSS(deep);
   g.globalAlpha=(.20+.31*(1-y))*(.6+.4*Math.sin(t*2.4+k*19+p*8));
   g.fillRect(u,h+b,Math.round(3+(6+19*y)*p),1);
  }
  for(let j=0;j<88;j++){
   const v=Math.floor(noise(j,3)*128),u=Math.round(544+(noise(j,6)-.5)*(v*.96+15)+5*Math.sin(.9*t+j*.3));
   const d=.5+.5*Math.cos(2.45*t+5.24*j);
   g.globalAlpha=(.14+.69*d)*(1-v/142);g.fillStyle='#fff6e4';
   if(j%12===0&&d>.8)glint(g,u,h+v,2);else g.fillRect(u,h+v,3+Math.floor(13*noise(j,1)),1);
  }
  g.globalAlpha=1;
  const q=this.band.g;
  q.clearRect(0,0,W,240);q.drawImage(this.shore[s.a],0,0,W,240);
  if(s.f>.0001){
   q.globalCompositeOperation='source-atop';q.globalAlpha=s.f;q.drawImage(this.shore[s.b],0,0,W,240);q.globalAlpha=1;q.globalCompositeOperation='source-over'
  }
  const veil=q.createLinearGradient(0,10,0,199);
  for(let [v,a] of [[0,.68],[.53,.34],[.83,.12],[1,0]])veil.addColorStop(v,'rgba('+s.base.join(',')+','+a+')')
  q.globalCompositeOperation='source-atop';q.fillStyle=veil;q.fillRect(0,0,W,200);q.globalCompositeOperation='source-over';
  g.drawImage(this.band.c,0,0,W*DETAIL,200*DETAIL,0,SKY_H-200,W,200);
  const mask=q.createLinearGradient(0,222,0,228);mask.addColorStop(0,"#fff");mask.addColorStop(1,"#fff0");
  q.globalCompositeOperation="destination-in";q.fillStyle=mask;q.fillRect(0,0,W,240);q.globalCompositeOperation="source-over";
 }
 paint(g,hour,t,w,snow){
  const s=skyAt(hour),S=this.S,W=SKY_W;
  g.save();g.imageSmoothingEnabled=false;
  this.atmosphere(g,s,t);
  // Join the upper bank after the river, behind the walking character.
  const a=this.sea.head,mm=this.mirror,mg=mm.g;
  let reflected=false;
  const join=f=>{
    if(!reflected){
      mg.clearRect(0,0,a.w,a.h);mg.drawImage(this.sea.canvas,0,0);
      mg.globalCompositeOperation='source-in';
      const grad=mg.createLinearGradient(0,0,0,a.h);
      const seam=mixRGB(mixRGB(STILLS[s.a],STILLS[s.b],s.f),s.river,.55-.27*s.stars);
      grad.addColorStop(0,asCSS(seam));
      for(let [v,r] of [[.046,.55-.27*s.stars],[.26,.44-.2*s.stars],[1,.30-.17*s.stars]])grad.addColorStop(v,'rgba('+s.river.join(',')+','+r+')');
      mg.fillStyle=grad;mg.fillRect(0,0,a.w,a.h);mg.globalCompositeOperation='source-over';
      reflected=true;
    }
    f.drawImage(mm.c,a.x,a.y);
    for(let x of [0,678])f.drawImage(this.band.c,x*DETAIL,200*DETAIL,410*DETAIL,28*DETAIL,x,0,410,28)
  };
  function layers(layer,k){
    const between=[[-997,join]];
    if(w)between.push([w.near,f=>drawWalker(f,w,k,t)]);
    S.draw(layer,t,k,{between})
  }
  g.save();g.translate(0,SKY_H);layers(g,s.a);
  if(s.f>.0001){
   layers(this.next.g,s.b);
   g.globalAlpha=s.f;g.drawImage(this.next.c,0,0,W,680);g.globalAlpha=1;
  }
  g.restore();
  const light=g.createLinearGradient(0,SKY_H-200,0,SKY_H-50);
  light.addColorStop(0,'rgba('+s.tint.join(',')+',0)');light.addColorStop(1,asCSS(s.tint));
  g.globalAlpha=s.wash;g.fillStyle=light;g.fillRect(0,SKY_H-200,W,880);
  g.globalAlpha=1;
  if(snow)drawSnow(g,W,FULL_H,t,'sky',.66+.34*s.stars);
  g.restore();return s;
 }
}
