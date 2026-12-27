'use strict';
{
const $=s=>document.querySelector(s), rnd=n=>Math.random()*n, ri=n=>Math.random()*n|0, clamp=(v,a,b)=>v<a?a:v>b?b:v, TAU=Math.PI*2;
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const rgb=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255);
const COL=CANDY.map(k=>k.c.map(rgb)), WHITE=[1,1,1], PLUM=rgb('#4b1f46');

/* ===== 存檔 ===== */
const KEY='candy-kingdom-jelly-xmas';
const save={lv:1,stars:[],coins:60,inv:Object.fromEntries(ITEMS.map(i=>[i.id,i.start])),best:0,music:.7,sfx:.8};
try{Object.assign(save,JSON.parse(localStorage.getItem(KEY)||'{}'))}catch(e){}
/* 舊版的薑餅炸彈、熱可可換成鑽石，新道具補上起始數量 */
for(const [k,v] of [['ginger',60],['cocoa',80]])if(k in save.inv){save.coins+=save.inv[k]*v;delete save.inv[k]}
ITEMS.forEach(i=>save.inv[i.id]??=i.start);
save.stars=save.stars.map(s=>s?WIN_STARS:0); /* 以前拿一、兩顆星的關卡也補滿 */
while(save.stars[save.lv-1]&&save.lv<LEVELS.length)save.lv++; /* 新增關卡後，已經全破的玩家自動解鎖下一關 */
const store=()=>{try{localStorage.setItem(KEY,JSON.stringify(save))}catch(e){}};
AU.music=save.music; AU.sfx=save.sfx; AU.load();

/* ===== 遊戲時鐘：所有動畫與等待都走同一個時鐘 ===== */
let clock=0; const timers=[];
const at=(t,fn)=>{timers.push({t:clock+t,fn})};
const wait=t=>new Promise(r=>at(t,r));

/* ===== 果凍：每顆糖果是 3x3 個彈簧質點 =====
   核心(x,y)負責移動；九個點各自慢半拍跟上，慢多少由慣性決定，
   所以移動會拖尾、落地會壓扁、停下來會抖。                       */
const KSP=[850,850,850,1200,1200,1200,1750,1750,1750], DMP=[8.5,8.5,8.5,11,11,11,15,15,15], INR=[1,1.08,1,.68,.7,.68,.26,.24,.26];
const RX=[-1,0,1,-1,0,1,-1,0,1], RY=[-1,-1,-1,0,0,0,1,1,1];
const mk=(c,r,t)=>({t,sp:'',lock:0,x:c,y:r,tx:c,ty:r,vx:0,vy:0,mode:'s',delay:0,bn:0,ox:new Float32Array(9),oy:new Float32Array(9),ux:new Float32Array(9),uy:new Float32Array(9),pull:null,sc:1,sv:0,st:1,die:-1,fl:0,z:0});
const kick=(p,x,y)=>{for(let i=0;i<9;i++){p.ux[i]+=x*INR[i];p.uy[i]+=y*INR[i]}};
const squish=(p,a)=>{for(let i=0;i<9;i++){p.uy[i]+=-RY[i]*a*(RY[i]<0?1:.25);p.ux[i]+=RX[i]*a*.35}};
const puffUp=(p,a)=>{for(let i=0;i<9;i++){p.ux[i]+=RX[i]*a;p.uy[i]+=RY[i]*a}};
const poke=(p,x,y,a)=>{for(let i=0;i<9;i++){const dx=RX[i]*.45-x,dy=RY[i]*.45-y,d=Math.hypot(dx,dy)+.12,f=a*Math.exp(-d*2.4)/d;p.ux[i]+=dx*f;p.uy[i]+=dy*f+a*.12}};
const GRAV=52;
function step(p,h,onLand){
  const ax=p.vx, ay=p.vy; let inert=1;
  if(p.mode==='f'){
    if(p.delay>0){p.delay-=h}
    else{ p.vy+=GRAV*h; p.y+=p.vy*h; inert=.55;
      if(p.vy>0&&p.y>=p.ty){ p.y=p.ty; const v=p.vy; inert=Math.min(.8,7.2/v);
        if(v>5&&p.bn<1){p.vy=-v*.16;p.bn++}else{p.vy=0;p.mode='s'}
        onLand&&onLand(p,v);
      } }
  }else{
    p.vx+=((p.tx-p.x)*820-p.vx*36)*h; p.vy+=((p.ty-p.y)*820-p.vy*36)*h; p.x+=p.vx*h; p.y+=p.vy*h; inert=.42;
    if(Math.abs(p.tx-p.x)+Math.abs(p.ty-p.y)+Math.abs(p.vx)+Math.abs(p.vy)<.002){p.x=p.tx;p.y=p.ty;p.vx=p.vy=0}
  }
  const dx=(p.vx-ax)*inert, dy=(p.vy-ay)*inert; let mx=0,my=0;
  for(let i=0;i<9;i++){mx+=p.ox[i];my+=p.oy[i]} mx/=9;my/=9;
  for(let i=0;i<9;i++){
    let fx=-KSP[i]*p.ox[i]-DMP[i]*p.ux[i]+380*(mx-p.ox[i]), fy=-KSP[i]*p.oy[i]-DMP[i]*p.uy[i]+380*(my-p.oy[i]);
    if(p.pull){const w=Math.max(0,.45+RX[i]*p.pull[0]+RY[i]*p.pull[1]);fx+=p.pull[0]*w*620;fy+=p.pull[1]*w*620}
    p.ux[i]+=fx*h-dx*INR[i]; p.uy[i]+=fy*h-dy*INR[i];
    p.ox[i]+=p.ux[i]*h; p.oy[i]+=p.uy[i]*h;
  }
  p.sv+=((p.st-p.sc)*520-p.sv*17)*h; p.sc+=p.sv*h; if(p.fl>0)p.fl=Math.max(0,p.fl-h*5);
}

/* ===== 繪圖：WebGL 一次畫完；沒有 WebGL 時退回 2D ===== */
const glc=$('#gl'); let gl=null, g2=null, W=0,H=0,DPR=1, atlas=null; const AT={};
const SUB=6, NV=(SUB+1)**2, STR=10, MAXV=60000, vb=new Float32Array(MAXV*STR), ib=new Uint16Array(MAXV*3); let nv=0, ni=0, prog,uRes,vbo,ibo;
const BW=[]; for(let b=0;b<=SUB;b++)for(let a=0;a<=SUB;a++){const u=a/SUB*2-1,v=b/SUB*2-1,L=q=>[q*(q-1)/2,1-q*q,q*(q+1)/2],lu=L(u),lv=L(v);BW.push({u,v,w:[0,1,2,3,4,5,6,7,8].map(i=>lu[i%3]*lv[i/3|0])})}
function buildAtlas(ci,ii,si){
  const c=document.createElement('canvas');c.width=c.height=2048;const x=c.getContext('2d');
  const reg=(n,X,Y,S)=>{AT[n]=[X/2048,Y/2048,(X+S)/2048,(Y+S)/2048,X,Y,S]};
  for(let i=0;i<12;i++){const X=6+(i%3)*220,Y=6+(i/3|0)*220;x.drawImage(ci,(i%3)*208,(i/3|0)*208,208,208,X,Y,208,208);reg(i,X,Y,208)}
  x.imageSmoothingEnabled=false;
  ICONS.forEach((n,i)=>{const X=680+(i%8)*160,Y=8+(i/8|0)*160;x.drawImage(ii,(i%8)*48,(i/8|0)*48,48,48,X,Y,144,144);reg(n,X,Y,144)});
  SPITEM.forEach((n,q)=>{const X=700+(q%6)*192,Y=690+(q/6|0)*192;x.drawImage(si,(q%6)*176,(q/6|0)*176,176,176,X,Y,176,176);reg(n,X,Y,176)});
  /* 特殊球的光暈：中間平、邊緣才淡出，大小剛好一格 */
  {const X=8,Y=1200;for(let a=0;a<36;a++)for(let b=0;b<36;b++){const d=Math.hypot(a-17.5,b-17.5)/18,v=d>=1?0:d<.5?1:Math.ceil((1-d)/.5*6)/6;if(v){x.fillStyle=`rgba(255,255,255,${v})`;x.fillRect(X+a*4,Y+b*4,4,4)}}reg('halo',X,Y,144)}
  /* 雪花和雪點 */
  {const X=170,Y=1200;x.fillStyle='#fff';['....#....','..#.#.#..','.#..#..#.','...###...','#########','...###...','.#..#..#.','..#.#.#..','....#....'].forEach((s,r)=>[...s].forEach((q,c)=>{if(q==='#')x.fillRect(X+c*8,Y+r*8,8,8)}));reg('flake',X,Y,72);x.fillRect(X+90,Y,48,48);reg('dot',X+98,Y+8,32)}
  atlas=c;
}
function initGL(){
  const o={alpha:true,premultipliedAlpha:true,antialias:false}; gl=glc.getContext('webgl2',o)||glc.getContext('webgl',o); if(!gl){g2=glc.getContext('2d');return}
  const sh=(t,s)=>{const q=gl.createShader(t);gl.shaderSource(q,s);gl.compileShader(q);return q};
  prog=gl.createProgram();
  gl.attachShader(prog,sh(gl.VERTEX_SHADER,'attribute vec2 p,t;attribute vec4 c;attribute vec2 e;uniform vec2 r;varying vec2 T;varying vec4 C;varying vec2 E;void main(){T=t;C=c;E=e;gl_Position=vec4(p.x/r.x*2.-1.,1.-p.y/r.y*2.,0,1);}'));
  gl.attachShader(prog,sh(gl.FRAGMENT_SHADER,'precision mediump float;uniform sampler2D s;varying vec2 T;varying vec4 C;varying vec2 E;void main(){vec4 q=texture2D(s,T);vec3 k=mix(q.rgb*C.rgb,vec3(q.a),E.x)*C.a;gl_FragColor=vec4(k,q.a*C.a*(1.-E.y));}'));
  gl.linkProgram(prog); gl.useProgram(prog); uRes=gl.getUniformLocation(prog,'r');
  vbo=gl.createBuffer();ibo=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,vb.byteLength,gl.DYNAMIC_DRAW);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ibo);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,ib.byteLength,gl.DYNAMIC_DRAW);
  [['p',2,0],['t',2,2],['c',4,4],['e',2,8]].forEach(([n,s,o])=>{const l=gl.getAttribLocation(prog,n);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,s,gl.FLOAT,false,STR*4,o*4)});
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture()); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,atlas); gl.generateMipmap(gl.TEXTURE_2D);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.enable(gl.BLEND); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
}
glc.addEventListener('webglcontextlost',e=>e.preventDefault()); glc.addEventListener('webglcontextrestored',()=>{initGL();resize()});
function flush(){
  if(!gl||!ni){nv=ni=0;return}
  gl.bufferSubData(gl.ARRAY_BUFFER,0,vb.subarray(0,nv*STR)); gl.bufferSubData(gl.ELEMENT_ARRAY_BUFFER,0,ib.subarray(0,ni)); gl.drawElements(gl.TRIANGLES,ni,gl.UNSIGNED_SHORT,0); nv=ni=0;
}
const vert=(x,y,u,v,c,a,fl,ad)=>{const o=nv++*STR;vb[o]=x;vb[o+1]=y;vb[o+2]=u;vb[o+3]=v;vb[o+4]=c[0];vb[o+5]=c[1];vb[o+6]=c[2];vb[o+7]=a;vb[o+8]=fl;vb[o+9]=ad};
function spr(tile,x,y,w,h=w,rot=0,c=WHITE,a=1,ad=0,fl=0){
  if(a<=.004||w<=0)return; const T=AT[tile];
  if(!gl){g2.save();g2.translate(x,y);g2.rotate(rot);g2.globalAlpha=clamp(a,0,1);g2.drawImage(atlas,T[4],T[5],T[6],T[6],-w/2,-h/2,w,h);g2.restore();return}
  if(nv>MAXV-8)flush(); const cs=Math.cos(rot),sn=Math.sin(rot),b=nv;
  for(let k=0;k<4;k++){const u=k&1,v=k>>1,X=(u-.5)*w,Y=(v-.5)*h;vert(x+X*cs-Y*sn,y+X*sn+Y*cs,u?T[2]:T[0],v?T[3]:T[1],c,a,fl,ad)}
  ib[ni++]=b;ib[ni++]=b+1;ib[ni++]=b+2;ib[ni++]=b+1;ib[ni++]=b+3;ib[ni++]=b+2;
}
const lim=o=>.4*Math.tanh(o*2.5);
/* 把貼圖貼到變形後的果凍上；clip = 糖果從棋盤上緣冒出來的淡入線 */
function jelly(tile,p,X,Y,u,size,a=1,fl=0,clip=-1e9){
  const T=AT[tile], O=[],Q=[]; for(let i=0;i<9;i++){O.push(lim(p.ox[i]));Q.push(lim(p.oy[i]))}
  const hr=1+((Q[6]+Q[7]+Q[8])-(Q[0]+Q[1]+Q[2]))/2.7, wr=1+((O[2]+O[5]+O[8])-(O[0]+O[3]+O[6]))/2.7;
  const sx=clamp(1+(1/Math.max(hr,.3)-1)*.6,.55,1.7), sy=clamp(1+(1/Math.max(wr,.3)-1)*.5,.6,1.5), hs=size/2;
  if(!gl){const px=(u.toFixed?1:1);g2.save();g2.globalAlpha=a*(Y+p.y*0<clip?0:1);g2.transform((wr*sx),0,((O[7]-O[1])*.6)/size,(hr*sy),X+(O[4])*u*px,Y+Q[4]*u);g2.drawImage(atlas,T[4],T[5],T[6],T[6],-hs*u,-hs*u,size*u,size*u);g2.restore();return}
  if(nv>MAXV-NV)flush(); const b=nv;
  for(let k=0;k<NV;k++){ const B=BW[k]; let ox=0,oy=0; for(let i=0;i<9;i++){const w=B.w[i];ox+=O[i]*w;oy+=Q[i]*w}
    const bulge=1+(1-hr)*.42*(1-B.v*B.v), x=X+u*(B.u*hs*sx*bulge+ox), y=Y+u*(B.v*hs*sy+oy);
    vert(x,y,T[0]+(B.u+1)/2*(T[2]-T[0]),T[1]+(B.v+1)/2*(T[3]-T[1]),WHITE,a*clamp((y-clip)/(u*.22),0,1),fl,0) }
  for(let r=0;r<SUB;r++)for(let c=0;c<SUB;c++){const q=b+r*(SUB+1)+c;ib[ni++]=q;ib[ni++]=q+1;ib[ni++]=q+SUB+1;ib[ni++]=q+1;ib[ni++]=q+SUB+2;ib[ni++]=q+SUB+1}
}

/* ===== 特效 ===== */
const fx=[];
const P=o=>{if(fx.length<700)fx.push(Object.assign({t:0,life:.5,vx:0,vy:0,g:0,rot:0,vr:0,s:10,s1:0,c:WHITE,a:1,ad:0,delay:0},o))};
function splash(x,y,t,n=9){ const cs=COL[t], u=B.cell;
  for(let i=0;i<n;i++){const an=rnd(TAU),v=(1.6+rnd(4.2))*u;P({k:'bit',x,y,vx:Math.cos(an)*v,vy:Math.sin(an)*v-u*2.4,g:u*17,life:.45+rnd(.3),s:u*(.2+rnd(.2)),s1:u*.05,c:cs[ri(2)]})}
  P({k:'ring',x,y,life:.32,s:u*.5,s1:u*1.55,c:cs[0],a:.9,fade:1}); P({k:'glow',x,y,life:.3,s:u*2,s1:u*1.3,c:cs[0],a:.75,ad:.15,fade:1});
  for(let i=0;i<3;i++)P({k:'spark',x:x+(rnd(1)-.5)*u,y:y+(rnd(1)-.5)*u,life:.3+rnd(.35),s:u*(.18+rnd(.2)),s1:0,c:[1,1,.9],ad:.4,delay:rnd(.14)});
}
const sparkle=(x,y,n,r,c=[1,.95,.7])=>{for(let i=0;i<n;i++)P({k:'spark',x:x+(rnd(2)-1)*r,y:y+(rnd(2)-1)*r,life:.35+rnd(.4),s:B.cell*(.2+rnd(.25)),s1:0,c,ad:.4,delay:rnd(.25)})};
const petals=(x,y,n,r=0)=>{const u=B.cell;for(let i=0;i<n;i++)P({k:'petal',x:x+(rnd(2)-1)*r,y:y+(rnd(2)-1)*u*.3,vx:(rnd(2)-1)*u*2.6,vy:-rnd(2.6)*u,g:u*3.4,rot:rnd(TAU),vr:rnd(8)-4,life:.8+rnd(.6),s:u*(.18+rnd(.14)),s1:u*.12,c:Math.random()<.6?[1,.72,.83]:[1,.88,.92],fade:1})};
function drawFx(dt){
  for(let i=fx.length-1;i>=0;i--){const o=fx[i]; if(o.delay>0){o.delay-=dt;continue} o.t+=dt; const k=o.t/o.life; if(k>=1){fx.splice(i,1);o.end&&o.end();continue}
    if(o.u){o.u(o,k,dt);continue}
    o.vy+=o.g*dt;o.x+=o.vx*dt;o.y+=o.vy*dt;o.rot+=o.vr*dt; const s=o.s+(o.s1-o.s)*k; spr(o.k,o.x,o.y,s,o.h?o.h*(1-k):s,o.rot,o.c,o.a*(o.fade?1-k*k:1),o.ad);
  }
}
const popRoom=()=>Math.min(W-16,COLS*B.cell+EDGE*2);
/* 進關時先把字畫好放著，連消當下才不會頓一下 */
const warmPops=()=>['+0123456789',...PRAISE].forEach((t,i)=>t&&setTimeout(()=>Pops.make(i?'praise':'pt',t,i?popRoom():W*4,Math.max(0,i-1)),500+i*110));
/* 跳出來的字，樣子在 pops.js。lv＝第幾連消；大字一次只留一個，才不會疊在一起 */
function pop(cls,txt,x,y,lv=0){
  const big=cls==='praise',room=big?popRoom():W-16,{box,w,h}=Pops.make(cls,txt,room,lv);
  if(big)document.querySelectorAll('#pop .praise').forEach(e=>e.remove());
  box.style.left=clamp(x,w/2+4,W-w/2-4)+'px';box.style.top=clamp(y,h/2,H-h/2)+'px';box.style.zIndex=big?2:1;$('#pop').append(box);setTimeout(()=>box.remove(),big?1750:1050);
  if(big&&!calm){sparkle(x,y,8+lv*3,w*.5);if(lv>=4)petals(x,y,10+lv*4,w*.5)}
}

/* ===== 棋盤 ===== */
const B={x:0,y:0,cell:48}, idx=(c,r)=>r*COLS+c, cx=i=>B.x+(i%COLS+.5)*B.cell, cy=i=>B.y+((i/COLS|0)+.5)*B.cell;
let grid=[], frost=[], dying=[];
const S={screen:'home',mode:'lv',lv:1,moves:0,score:0,energy:0,goals:[],busy:0,over:0,aim:null,sel:-1,cur:-1,kinds:[],gift:0,idle:0,hint:null,combo:0,used:0};

/* ---- 純邏輯：找連線 ---- */
const typ=i=>{const p=grid[i];return p&&p.t<9&&!p.sp?p.t:-1};   /* 特殊球不再算任何一種糖果 */
function findGroups(pref){
  const runs=[];
  const scan=(n,m,f)=>{for(let a=0;a<n;a++){let s=0;for(let b=1;b<=m;b++){if(b<m&&typ(f(a,b))>=0&&typ(f(a,b))===typ(f(a,s)))continue;if(b-s>=3&&typ(f(a,s))>=0){const c=[];for(let q=s;q<b;q++)c.push(f(a,q));runs.push(c)}s=b}}};
  scan(ROWS,COLS,(r,c)=>idx(c,r)); const nh=runs.length; scan(COLS,ROWS,(c,r)=>idx(c,r)); const nl=runs.length;
  for(let r=0;r<ROWS-1;r++)for(let c=0;c<COLS-1;c++){const q=[idx(c,r),idx(c+1,r),idx(c,r+1),idx(c+1,r+1)],t=typ(q[0]);if(t>=0&&q.every(i=>typ(i)===t))runs.push(q)}
  const own=new Map(), par=runs.map((_,i)=>i), root=i=>par[i]===i?i:(par[i]=root(par[i]));
  runs.forEach((c,i)=>c.forEach(q=>{if(own.has(q))par[root(i)]=root(own.get(q));else own.set(q,i)}));
  const gs=new Map(); runs.forEach((c,i)=>{const k=root(i);if(!gs.has(k))gs.set(k,{t:typ(c[0]),cells:new Set(),h:0,v:0});const g=gs.get(k);c.forEach(q=>g.cells.add(q));if(i<nh)g.h=Math.max(g.h,c.length);else if(i<nl)g.v=Math.max(g.v,c.length);else g.sq=1});
  return [...gs.values()].map(g=>{
    const m=Math.max(g.h,g.v), cells=[...g.cells]; g.sp=m>=5?'w':g.h>=3&&g.v>=3?'b':g.h===4?'h':g.v===4?'v':g.sq?'p':'';
    if(g.sp){const free=cells.filter(q=>!grid[q].lock);const cross=cells.filter(q=>runs.slice(0,nl).filter(c=>c.includes(q)).length>1);g.at=pref?.find(q=>free.includes(q))??cross.find(q=>free.includes(q))??free[free.length>>1]; if(g.at==null)g.sp=''}
    return g});
}
/* ---- 純邏輯：特殊糖果的連鎖範圍，回傳每格被消除的時間 ---- */
const R=(i)=>i/COLS|0, C=i=>i%COLS;
const needs=(p,i)=>S.goals.some(g=>g.n>0&&((g.k==='c'&&g.t===p.t&&!p.sp)||(g.k==='l'&&p.lock)||(g.k==='f'&&frost[i])||(g.k==='g'&&p.t===11)));
const stuck=p=>p.lock||p.t===11;   /* 縫線糖果和禮物盒不能拖動 */
function blast(sp,i,t,X,pick){
  const {q,ev}=X;
  if(sp==='h'){for(let c=0;c<COLS;c++)q.push([idx(c,R(i)),t+.032*Math.abs(c-C(i))]);ev.push({k:'h',i,t})}
  if(sp==='v'){for(let r=0;r<ROWS;r++)q.push([idx(C(i),r),t+.032*Math.abs(r-R(i))]);ev.push({k:'v',i,t})}
  if(sp==='b'){area(i,1,t+.05,q);ev.push({k:'b',i,t,r:1})}
  if(sp==='p')fly(i,t,X,PLANE_HITS);
  if(sp==='w'){let k=pick; if(k==null){const n={};grid.forEach(p=>{if(p&&p.t<9&&!p.sp)n[p.t]=(n[p.t]||0)+1});k=+(Object.keys(n).sort((a,b)=>n[b]-n[a])[0]??-1)}
    const to=[];grid.forEach((p,j)=>{if(p&&p.t===k&&!p.sp)to.push(j)});to.sort(()=>Math.random()-.5).forEach((j,n)=>q.push([j,t+.28+n*.03]));ev.push({k:'w',i,t,to})}
}
/* 小飛機：挑任務還缺的糖果，一顆接一顆飛過去；carry = 載著線或炸彈過去放 */
function fly(i,t,X,n,carry){
  const to=[];
  for(let k=0;k<n;k++){let best=-1,bs=-1e9;grid.forEach((p,j)=>{if(!p||j===i||X.tk.has(j)||X.map.has(j)||X.q.some(z=>z[0]===j&&z[1]<t+.5))return;const s=rnd(2)+(needs(p,j)?6:0)+(p.lock?1:0)-(p.sp?3:0);if(s>bs){bs=s;best=j}});
    if(best<0)break;X.tk.add(best);const tt=t+.36+k*.2;to.push([best,tt]);if(carry)blast(carry,best,tt,X);else X.q.push([best,tt])}
  X.ev.push({k:'p',i,t,to,tp:grid[i]&&grid[i].t<7?grid[i].t:0,carry});
}
function area(i,n,t,q){for(let r=R(i)-n;r<=R(i)+n;r++)for(let c=C(i)-n;c<=C(i)+n;c++)if(r>=0&&r<ROWS&&c>=0&&c<COLS)q.push([idx(c,r),t+.02*Math.max(Math.abs(r-R(i)),Math.abs(c-C(i)))])}
const plan=()=>({q:[],ev:[],map:new Map(),tk:new Set()});
function expand(seeds,X=plan()){
  const {map,ev,q}=X; q.push(...seeds);
  while(q.length){let m=0;for(let k=1;k<q.length;k++)if(q[k][1]<q[m][1])m=k;const [i,t]=q.splice(m,1)[0];if(map.has(i))continue;map.set(i,t);const p=grid[i];if(p&&p.sp&&!p.used&&!p.lock)blast(p.sp,i,t,X,p.pick)}
  return X;
}
function combo(a,b){ /* 兩顆特殊球互換，b 是手指停下的位置 */
  const p=grid[b],q=grid[a],seeds=[],X=plan(),ev=X.ev; const line=s=>s==='h'||s==='v', has=s=>p.sp===s||q.sp===s;
  if(p.t===9&&q.t===9){p.used=q.used=1;ev.push({k:'all',i:b,t:0});grid.forEach((_,j)=>seeds.push([j,.1+.055*Math.hypot(C(j)-C(b),R(j)-R(b))]))}
  else if(p.t===9||q.t===9){const w=p.t===9?p:q,o=w===p?q:p,wi=w===p?b:a,oi=w===p?a:b;
    if(o.sp){ /* 月光 + 特殊球：隨機生出固定數量的同款，最後一起發動 */
      w.used=1;const to=grid.map((x,j)=>j).filter(j=>grid[j]&&grid[j].t<9&&!grid[j].sp&&!grid[j].lock&&j!==a&&j!==b).sort(()=>Math.random()-.5).slice(0,MOON_GEN[o.sp]),T=.7+to.length*.08;
      to.forEach((j,n)=>{const x=grid[j];x.sp=o.sp;x.hide=1;at(.3+n*.08,()=>{x.hide=0;x.fl=1;x.sc=.45;AU.fx.star(n%5);sparkle(cx(j),cy(j),4,B.cell*.5)})});
      ev.push({k:'gen',i:wi,t:0,to});seeds.push([wi,0],[oi,T]);to.forEach(j=>seeds.push([j,T]))}
    else{w.pick=o.t;seeds.push([wi,0])}}
  else{p.used=q.used=1;X.tk.add(a);X.tk.add(b);seeds.push([a,0],[b,0]);
    if(line(p.sp)&&line(q.sp)){blast('h',b,0,X);blast('v',b,0,X)}
    else if(p.sp==='p'&&q.sp==='p')for(const i of [b,a,b])fly(i,0,X,2);
    else if(has('p'))fly(b,0,X,1,p.sp==='p'?q.sp:p.sp);
    else if(p.sp==='b'&&q.sp==='b'){area(b,2,.05,seeds);ev.push({k:'b',i:b,t:0,r:2})}
    else for(let d=-1;d<=1;d++){const r=R(b)+d,c=C(b)+d;if(r>=0&&r<ROWS)blast('h',idx(C(b),r),.05*Math.abs(d),X);if(c>=0&&c<COLS)blast('v',idx(c,R(b)),.05*Math.abs(d),X)}}
  return {seeds,X};
}
const swapG=(a,b)=>{const t=grid[a];grid[a]=grid[b];grid[b]=t};
const sq22=(i,t)=>{const c=C(i),r=R(i);for(const x of[c-1,c+1])for(const y of[r-1,r+1])if(x>=0&&x<COLS&&y>=0&&y<ROWS&&typ(idx(x,r))===t&&typ(idx(c,y))===t&&typ(idx(x,y))===t)return true;return false};
function legal(a,b){const p=grid[a],q=grid[b];if(!p||!q||stuck(p)||stuck(q))return false;if(p.sp||q.sp)return true;swapG(a,b);const ok=[a,b].some(i=>{const t=typ(i),c=C(i),r=R(i);if(t<0)return false;let h=1,v=1;for(let k=c-1;k>=0&&typ(idx(k,r))===t;k--)h++;for(let k=c+1;k<COLS&&typ(idx(k,r))===t;k++)h++;for(let k=r-1;k>=0&&typ(idx(c,k))===t;k--)v++;for(let k=r+1;k<ROWS&&typ(idx(c,k))===t;k++)v++;return h>2||v>2||sq22(i,t)});swapG(a,b);return ok}
function allMoves(){const m=[];for(let i=0;i<COLS*ROWS;i++){if(C(i)<COLS-1&&legal(i,i+1))m.push([i,i+1]);if(R(i)<ROWS-1&&legal(i,i+COLS))m.push([i,i+COLS])}return m}
/* ---- 掉落與補充 ---- */
function gravity(){
  let n=0;
  for(let c=0;c<COLS;c++){let w=ROWS-1,k=0;
    for(let r=ROWS-1;r>=0;r--){const p=grid[idx(c,r)];if(!p)continue;if(r!==w){grid[idx(c,w)]=p;grid[idx(c,r)]=null;fall(p,c,w,.022*k++);n++}w--}
    let up=0;for(;w>=0;w--){const p=mk(c,-1.15-up*1.08,S.mode==='zen'&&Math.random()<ZEN_BOX?11:S.kinds[ri(S.kinds.length)]);up++;grid[idx(c,w)]=p;fall(p,c,w,.022*k++);n++}
  } return n;
}
const fall=(p,c,r,d)=>{p.tx=c;p.x=c;p.ty=r;p.mode='f';p.delay=d;p.bn=0};
function deal(){ /* 開局：沒有現成三連，而且一定有步可走 */
  do{grid=[];for(let i=0;i<COLS*ROWS;i++){let t;do{t=S.kinds[ri(S.kinds.length)]}while((C(i)>1&&typ(i-1)===t&&typ(i-2)===t)||(R(i)>1&&typ(i-COLS)===t&&typ(i-2*COLS)===t)||(C(i)>0&&R(i)>0&&typ(i-1)===t&&typ(i-COLS)===t&&typ(i-COLS-1)===t));grid[i]=mk(C(i),R(i),t)}}while(!allMoves().length);
}

/* ===== 目標、分數 ===== */
const goalAt=(k,t)=>S.goals.find(g=>g.k===k&&(k!=='c'||g.t===t));
function scoreGoal(k,t,i){
  const g=goalAt(k,t); if(!g||g.n<=0)return; g.n--;
  const el=g.el, r=el?.firstChild.getBoundingClientRect(); if(!r||!r.width){g.show=g.n;return}
  const x0=cx(i),y0=cy(i),x1=r.x+r.width/2,y1=r.y+r.height/2,s=B.cell*.85,sw=(rnd(2)-1)*70, tile=k==='c'?t:k==='g'?11:k==='f'?'frost1':'stitch';
  P({life:.55+rnd(.18),u:(o,q)=>{const e=q*q*(3-2*q),x=x0+(x1-x0)*e+Math.sin(q*Math.PI)*sw,y=y0+(y1-y0)*e-Math.sin(q*Math.PI)*40;spr(tile,x,y,s+(r.width-s)*e)},end:()=>{g.show--;drawGoal(g);el.classList.remove('bump');void el.offsetWidth;el.classList.add('bump');AU.fx.get();sparkle(x1,y1,2,12)}});
}
const drawGoal=g=>{if(!g.el)return;const e=g.el.lastChild;if(g.show>0)e.textContent=g.show;else e.innerHTML='<svg viewBox="0 0 9 7" shape-rendering="crispEdges"><path fill="#8ff0b8" d="M0 3h1v1h1v1h1v1h1V5h1V4h1V3h1V2h1V1h1v1h0v1H8v1H7v1H6v1H5v1H4 3 2V6H1V5H0z"/></svg>';g.el.classList.toggle('ok',g.show<=0)};
const goalsDone=()=>S.mode==='lv'&&S.goals.every(g=>g.n<=0);
/* 拆禮物：盒蓋彈開，原地變成一顆特殊球（剛拆出來的半秒內不會被波及） */
function openBox(i){
  const x=cx(i),y=cy(i),u=B.cell,sp='hvbp'[ri(4)],n=mk(C(i),R(i),S.kinds[ri(S.kinds.length)]),o=grid[i];
  n.sp=sp;n.safe=clock+.5;n.sc=.3;n.fl=1;n.x=o.x;n.y=o.y;n.vy=o.vy;n.mode=o.mode;grid[i]=n;AU.fx.poke(11);AU.fx.make();squish(n,6);S.score+=80;
  P({life:.55,u:(o,k)=>spr(11,x,y-Math.sin(k*2.2)*u*1.1,u*(1+k*.5),u*(1+k*.5)*(1+.2*Math.sin(k*20)*(1-k)),Math.sin(k*9)*.3,WHITE,1-k*k)});
  for(let k=0;k<16;k++)P({k:k%3?'bit':'spark',x,y,vx:(rnd(2)-1)*u*5,vy:-rnd(6)*u,g:u*13,life:.6+rnd(.3),s:u*(.18+rnd(.16)),s1:u*.05,c:[COL[11][0],COL[11][1],COL[0][0],WHITE][ri(4)]});
  scoreGoal('g',0,i);
}
function hit(i,casc,src){ /* 消除一格 */
  const p=grid[i]; if(!p||p.die>=0||clock<p.safe)return; const x=cx(i),y=cy(i);
  if(p.t===11){openBox(i);return}
  for(const j of [C(i)?i-1:-1,C(i)<COLS-1?i+1:-1,i-COLS,i+COLS])if(grid[j]?.t===11)openBox(j);
  if(p.lock){p.lock=0;AU.fx.rip();puffUp(p,5);p.fl=1;for(let k=0;k<8;k++)P({k:'spark',x,y,vx:(rnd(2)-1)*160,vy:(rnd(2)-1)*160,life:.5,s:B.cell*.3,c:[.72,.5,1]});scoreGoal('l',0,i);S.score+=50;return}
  grid[i]=null; p.die=0; p.mode='s'; dying.push(p); puffUp(p,6); p.fl=.8; splash(x,y,p.t);
  if(frost[i]){frost[i]--;AU.fx.ice();for(let k=0;k<7;k++)P({k:'bit',x,y,vx:(rnd(2)-1)*150,vy:-rnd(170),g:620,life:.5,s:B.cell*.17,s1:2,c:[.8,.93,1]});if(!frost[i])scoreGoal('f',0,i);S.score+=20}
  S.score+=(p.sp?40:10)*Math.max(1,casc); if(src!=='skill')charge(1); if(!p.sp)scoreGoal('c',p.t,i);
  near(x,y,3.4,1.7); hud();
}
const near=(x,y,pow,rad)=>{for(const p of grid){if(!p)continue;const dx=(p.x+.5)*B.cell+B.x-x,dy=(p.y+.5)*B.cell+B.y-y,d=Math.hypot(dx,dy)/B.cell;if(d<.3||d>rad)continue;const f=pow*(1-d/rad)/(d*B.cell);kick(p,dx*f,dy*f)}};
function showEv(e){ const x=cx(e.i),y=cy(e.i),u=B.cell, bw=COLS*u,bh=ROWS*u;
  if(e.k==='h'||e.k==='v'){AU.fx.line();const h=e.k==='h';
    P({life:.42,u:(o,k)=>{const L=Math.min(1,k*3.2),a=1-k*k,th=u*(1.15-k*.6);const w=(h?bw:bh)*L;h?spr('beam',clamp(x,B.x+w/2,B.x+bw-w/2),y,w,th,0,[1,.93,.75],a,.75):spr('beam',x,clamp(y,B.y+w/2,B.y+bh-w/2),w,th,Math.PI/2,[1,.93,.75],a,.75);
      for(const s of [-1,1]){const q=s*k*2.4*(h?bw:bh)*.6,X=h?x+q:x,Y=h?y:y+q;if(X>B.x-u&&X<B.x+bw+u&&Y>B.y-u&&Y<B.y+bh+u)spr('spark',X,Y,u*1.15,u*1.15,k*9,WHITE,a)}}});
    grid.forEach((p,i)=>{if(p&&(h?Math.abs(R(i)-R(e.i)):Math.abs(C(i)-C(e.i)))===1)kick(p,h?0:(C(i)-C(e.i))*4,h?(R(i)-R(e.i))*4:0)})}
  if(e.k==='b'){AU.fx.bomb();P({k:'glow',x,y,life:.36,s:u*(e.r*2+2),s1:u*2,c:[1,.82,.5],ad:.8,fade:1});P({k:'ring',x,y,life:.4,s:u*.6,s1:u*(e.r*2+2.4),c:[1,.95,.8],fade:1});at(.05,()=>near(x,y,12,e.r+3))}
  if(e.k==='w'){AU.fx.moon();sparkle(x,y,8,u);(e.to||[]).forEach((j,n)=>P({life:.26,delay:n*.03,u:(o,k)=>{const X=x+(cx(j)-x)*k,Y=y+(cy(j)-y)*k-Math.sin(k*Math.PI)*u*.7;spr('glow',X,Y,u*.9,u*.9,0,COL[n%6][2],.9,.8);spr('spark',X,Y,u*.6,u*.6,k*8)}}))}
  if(e.k==='gen'){AU.fx.moon();sparkle(x,y,10,u);P({k:'ring',x,y,life:.6,s:u,s1:u*7,c:COL[7][1],fade:1});e.to.forEach((j,n)=>P({life:.3,delay:n*.08,u:(o,k)=>{const X=x+(cx(j)-x)*k,Y=y+(cy(j)-y)*k-Math.sin(k*Math.PI)*u;spr('glow',X,Y,u*1.1,undefined,0,COL[7][1],.9,.7);spr('spark',X,Y,u*.7,undefined,k*8,[1,.95,.75])}}))}
  if(e.k==='p'&&e.to.length){AU.fx.plane();const pts=[[x,y,0],...e.to.map(([j,t])=>[cx(j),cy(j),t-e.t])],end=pts[pts.length-1][2],life=end+.22;let lx=x,ly=y,ang=-.5;
    P({life,u:(o,k)=>{const T=k*life;let s=1;while(s<pts.length-1&&pts[s][2]<T)s++;const A=pts[s-1],Z=pts[s],q=Math.min(1,(T-A[2])/(Z[2]-A[2])),e2=q*q*(3-2*q),h=s===1?1.5:.7;const out=Math.max(0,T-end);
      const X=A[0]+(Z[0]-A[0])*e2+out*u*7*Math.sign(Z[0]-A[0]||1),Y=A[1]+(Z[1]-A[1])*e2-Math.sin(q*Math.PI)*u*h-out*u*9;if(Math.hypot(X-lx,Y-ly)>.4)ang=Math.atan2(Y-ly,X-lx);lx=X;ly=Y;const z=u*(1.35+.35*Math.sin(Math.min(1,T/.4)*Math.PI)),a=out?Math.max(0,1-out/.22):1;
      if(Math.random()<.7)P({k:'bit',x:X-Math.cos(ang)*u*.5,y:Y-Math.sin(ang)*u*.5,life:.4,s:u*.24,s1:u*.05,c:Math.random()<.5?WHITE:COL[e.tp][0],a:.85,fade:1});
      if(e.carry)spr(e.carry,X,Y+u*.5,u*.75,undefined,0,WHITE,a);spr('p',X,Y,z,z,ang+.8,WHITE,a)}});
    grid.forEach((p,i)=>{if(p){const d=Math.hypot(cx(i)-x,cy(i)-y)/u;if(d<1.6)kick(p,(cx(i)-x)/u*4,(cy(i)-y)/u*4)}})}
  if(e.k==='all'){AU.fx.moon();AU.fx.bomb();for(let n=0;n<3;n++)P({k:'ring',x,y,delay:n*.12,life:.7,s:u,s1:u*13,c:COL[[0,1,3][n]][2],fade:1})}
}

/* ===== 回合流程 ===== */
async function clear(map,ev,casc,src,groups){
  let mx=0; for(const e of ev)at(e.t,()=>showEv(e));
  const goal=new Map(); (groups||[]).forEach(g=>g.sp&&g.cells.forEach(i=>goal.set(i,g.at)));
  for(const [i,t] of map){mx=Math.max(mx,t);at(t,()=>{const p=grid[i];hit(i,casc,src);if(goal.has(i)&&p&&p.die>=0){const j=goal.get(i);p.tx=C(j);p.ty=R(j)}})}
  await wait(mx+.13);
  for(const g of groups||[])if(g.sp){const i=g.at,p=mk(C(i),R(i),g.sp==='w'?9:g.t);p.sp=g.sp;p.sc=.2;p.fl=1;if(grid[i])grid[i]=null;grid[i]=p;AU.fx.make();sparkle(cx(i),cy(i),7,B.cell*.6);S.score+=60}
  if((groups||[]).some(g=>g.sp))await wait(.14);
  hud();
}
async function settle(){ gravity(); await wait(.02); while(grid.some(p=>p&&p.mode==='f'&&(p.y<p.ty-.02||p.vy>1)))await wait(.016); await wait(.06) }
async function chain(pref,start=0){
  let casc=start;
  for(;;){ const gs=findGroups(pref); if(!gs.length)break; casc++; pref=null;
    const seeds=[];gs.forEach(g=>[...g.cells].forEach((i,n)=>seeds.push([i,n*.012]))); const before=S.score,g0=[...gs[0].cells],m=g0[g0.length>>1];
    AU.fx.match(gs[0].t,casc);
    const {map,ev}=expand(seeds); await clear(map,ev,casc,'match',gs);
    pop('pt','+'+(S.score-before),cx(m),cy(m)); if(casc>1)pop('praise',PRAISE[Math.min(casc,PRAISE.length-1)],B.x+COLS*B.cell/2,B.y+ROWS*B.cell*.42,casc);
    await settle(); if(casc>60)break }
  return casc;
}
async function endTurn(){
  if(S.over)return;
  if(goalsDone())return win();
  if(S.mode==='zen'){while(S.score>=S.gift+ZEN_GIFT){S.gift+=ZEN_GIFT;giveGift()}save.best=Math.max(save.best,S.score);store()}
  if(S.mode==='lv'&&S.moves<=0)return lose();
  if(!allMoves().length){pop('praise',POP_TEXT.shuffle,B.x+COLS*B.cell/2,B.y+ROWS*B.cell/2);await shuffle()}
}
async function turn(fn){ if(S.busy||S.over)return; S.busy=1; S.idle=0; S.hint=null; AU.depth=1; hud(); try{await fn()}finally{S.busy=0;S.idle=0;hud()} }
const moveTo=(i)=>{const p=grid[i];if(p){p.tx=C(i);p.ty=R(i);p.mode='s'}};
const trySwap=(a,b)=>turn(async()=>{
  S.sel=-1; const p=grid[a],q=grid[b]; if(!p||!q)return;
  if(stuck(p)||stuck(q)){const l=stuck(p)?p:q;AU.fx.bad();kick(l,(b-a===1||b-a===-1)?6:0,(Math.abs(b-a)>1)?6:0);l.fl=.3;await wait(.12);return}
  const ok=legal(a,b); swapG(a,b); moveTo(a);moveTo(b);p.z=1;AU.fx.swap(); await wait(.17); p.z=0;
  if(!ok){swapG(a,b);moveTo(a);moveTo(b);AU.fx.bad();await wait(.2);return}
  if(S.mode==='lv')S.moves--; S.used++; hud(); let c=0;
  if(p.t===9||q.t===9||(p.sp&&q.sp)){const {seeds,X}=combo(a,b),x=expand(seeds,X);const s0=S.score;await clear(x.map,x.ev,1,'match');pop('pt','+'+(S.score-s0),cx(b),cy(b));await settle();c=1}
  else if(p.sp||q.sp){ /* 特殊球拖到哪，就在哪發動；同一步湊成的三連也一起消 */
    const i=p.sp?b:a,gs=findGroups([b,a]),seeds=[[i,0]],s0=S.score;gs.forEach(g=>g.cells.forEach(j=>seeds.push([j,0])));if(gs[0])AU.fx.match(gs[0].t,1);
    const x=expand(seeds);await clear(x.map,x.ev,1,'match',gs);pop('pt','+'+(S.score-s0),cx(i),cy(i));await settle();c=1}
  await chain([b,a],c); await endTurn();
});
/* 特殊球點兩下：原地發動，用 1 步 */
const trigger=i=>turn(async()=>{const p=grid[i];if(!p||!p.sp||p.lock)return;if(S.mode==='lv')S.moves--;S.used++;hud();const s0=S.score,x=expand([[i,0]]);await clear(x.map,x.ev,1,'match');pop('pt','+'+(S.score-s0),cx(i),cy(i));await settle();await chain(null,1);await endTurn()});
/* 最划算的一步，提示燈泡用 */
function bestMove(){let bm=null,bv=-1;for(const m of allMoves()){const [a,b]=m,p=grid[a],q=grid[b];let v=0;if(p.t===9&&q.t===9)v=60;else if(p.t===9||q.t===9)v=p.sp&&q.sp?45:16;else if(p.sp&&q.sp)v=24;else if(p.sp||q.sp)v={h:8,v:8,b:9,p:10}[p.sp||q.sp];else{swapG(a,b);for(const g of findGroups([b,a])){for(const i of g.cells){const c=grid[i];v+=.3+(needs(c,i)?2:0)+(c.sp?4:0)}v+={w:9,b:6,h:5,v:5,p:4}[g.sp]||0}swapG(a,b)}v+=rnd(.4);if(v>bv){bv=v;bm=m}}return bm}
async function shuffle(){
  AU.fx.item(); const free=[];grid.forEach((p,i)=>{if(p&&!stuck(p))free.push(i)}); let n=0;
  do{const ps=free.map(i=>grid[i]);for(let i=ps.length-1;i>0;i--){const j=ri(i+1);[ps[i],ps[j]]=[ps[j],ps[i]]}free.forEach((i,k)=>grid[i]=ps[k]); if(++n>120){free.forEach(i=>{const p=grid[i];if(!p.sp)p.t=S.kinds[ri(S.kinds.length)]})}}while((findGroups().length||!allMoves().length)&&n<600);
  for(let k=0;k<26;k++)P({k:'spark',x:B.x+rnd(COLS*B.cell),y:B.y+rnd(ROWS*B.cell),vy:60,life:.8,s:B.cell*.4,c:[.8,.93,1],delay:rnd(.3)});
  free.forEach(i=>at(rnd(.12),()=>{moveTo(i);grid[i]&&puffUp(grid[i],3)})); await wait(.6);
}

/* ===== 技能與道具 ===== */
const burst=async(seeds,src='skill',X)=>{const x=expand(seeds,X),s0=S.score,k=[...x.map.keys()];await clear(x.map,x.ev,1,src);if(k.length)pop('pt','+'+(S.score-s0),cx(k[k.length>>1]),cy(k[k.length>>1]));await settle();await chain(null,1);await endTurn()};
const show=(tile,life,u)=>P({life,u:(o,k)=>{const [x,y,s,r=0,a=1]=u(k);spr(tile,x,y,s,s,r,WHITE,a)}});
const plain=()=>grid.map((p,i)=>i).filter(i=>grid[i]&&grid[i].t<9&&!grid[i].sp&&!grid[i].lock);
const makeSp=(i,sp)=>{const p=grid[i];if(sp==='w'){grid[i]=Object.assign(mk(C(i),R(i),9),{sp:'w'})}else p.sp=sp;const n=grid[i];n.fl=1;n.sc=.4;squish(n,5);sparkle(cx(i),cy(i),9,B.cell*.7);P({k:'ring',x:cx(i),y:cy(i),life:.4,s:B.cell*.5,s1:B.cell*2.4,c:sp==='w'?COL[7][1]:[1,.85,.5],fade:1});AU.fx.make()};
/* 兔兔：平常蹲在棋盤旁邊，集滿能量後跳進棋盤放糖果 */
const bun=Object.fromEntries(BUNNIES.map(d=>[d.id,{d,p:mk(0,0,d.t),n:0,X:0,Y:0,S:60,away:0}]));
const charge=n=>{for(const k in bun){const b=bun[k],was=b.n;b.n=Math.min(b.d.need,b.n+n);if(was<b.d.need&&b.n>=b.d.need){AU.fx.full(k==='black');squish(b.p,-5);b.p.mode='f';b.p.vy=-5;b.p.bn=0}}};
async function bunnyJump(b){
  /* 優先跳到另一顆特殊球旁邊，方便合成 */
  let i=-1,bs=-1e9;for(const j of plain()){let s=rnd(3);for(const q of [j-1,j+1,j-COLS,j+COLS])if(grid[q]&&adj(j,q)&&grid[q].sp)s+=5;if(s>bs){bs=s;i=j}} if(i<0)return;
  const u=B.cell,x1=cx(i),y1=cy(i),x0=b.X,y0=b.Y,z=u*1.5;b.n=0;b.away=1;hud();AU.fx.item();
  const hopTo=(xa,ya,sa,xb,yb,sb)=>P({life:.46,u:(o,k)=>{const q=k<.12?k/.12:1,s=sa+(sb-sa)*k;spr(b.d.t,xa+(xb-xa)*k,ya+(yb-ya)*k-Math.sin(k*Math.PI)*u*2.4,s*(1+.18*(1-q)),s*(1-.22*(1-q)),Math.sin(k*TAU)*.22)}});
  hopTo(x0,y0,b.S,x1,y1-u*.3,z);await wait(.46);AU.fx.land(3);near(x1,y1,7,2.6);
  P({life:.42,u:(o,k)=>{const w=Math.sin(k*19)*Math.exp(-k*4)*.32;spr(b.d.t,x1,y1-u*.3+z*w*.4,z*(1+w),z*(1-w))}});await wait(.22);makeSp(i,b.d.make);await wait(.2);
  hopTo(x1,y1-u*.3,z,x0,y0,b.S);await wait(.46);b.away=0;squish(b.p,8);AU.fx.land(1);await endTurn();
}
const POWER={
  async hammer(i){const x=cx(i),y=cy(i),u=B.cell;show('mallet',.34,k=>[x+u*.7,y-u*.55,u*2.1,k<.45?.5+k*1.2:1.04-Math.min(1,(k-.45)*6)*1.9,k>.85?(1-k)/.15:1]);await wait(.2);AU.fx.item();near(x,y,9,2.6);await burst([[i,0]],'item')},
  async snow(){const u=B.cell,x=B.x+COLS*u/2,y=B.y+ROWS*u/2;show('swap',.7,k=>[x,y,u*3.4*Math.min(1,k*7),k*TAU,k>.75?(1-k)*4:1]);await shuffle();await chain(null,0);await endTurn()},
  async gift(){const u=B.cell,x=B.x+COLS*u/2,y=B.y+ROWS*u/2,r=$('#moves').getBoundingClientRect(),X=r.x+r.width/2,Y=r.y+r.height/2;AU.fx.item();
    show('gift',.8,k=>{const q=Math.max(0,(k-.5)/.5),e=q*q;return [x+(X-x)*e,y-u*2*(1-Math.min(1,k*3.4))**2+(Y-y)*e,u*2.8*(1-e*.7),Math.sin(k*26)*.1,k>.92?(1-k)/.08:1]});await wait(.78);
    S.moves+=MORE_MOVES;hud();AU.fx.star(2);sparkle(X,Y,10,34);const m=$('#moves');m.classList.remove('bump');void m.offsetWidth;m.classList.add('bump');pop('praise','+'+MORE_MOVES+POP_TEXT.steps,x,y-u);grid.forEach((p,i)=>p&&at(rnd(.25),()=>squish(p,3)));await wait(.3)},
  async bulb(){const m=bestMove(),u=B.cell,x=B.x+COLS*u/2,y=B.y+ROWS*u/2;AU.fx.make();if(!m)return;const X=(cx(m[0])+cx(m[1]))/2,Y=(cy(m[0])+cy(m[1]))/2;show('bulb',.7,k=>{const q=Math.max(0,(k-.45)/.55),e=q*q;return [x+(X-x)*e,y+(Y-y)*e,u*2.6*Math.min(1,k*6)*(1-e*.75),Math.sin(k*20)*.12*(1-q),1-e*.6]});await wait(.66);S.hint={m,t:0,keep:1}},
  /* 星星魔法棒：畫一圈再一點，整個十字一起消除 */
  async wand(i){const x=cx(i),y=cy(i),u=B.cell;AU.fx.item();
    P({life:.62,u:(o,k)=>{const q=Math.min(1,k/.72),a=q*TAU*1.1-2,d=u*1.3*(1-q),X=x+Math.cos(a)*d,Y=y+Math.sin(a)*d;spr('wand',X+u*.5,Y+u*.55,u*2,undefined,-.2+Math.sin(q*9)*.25,WHITE,k>.9?(1-k)*10:1);if(Math.random()<.8)P({k:'spark',x:X,y:Y,vx:(rnd(2)-1)*60,vy:rnd(80),life:.5,s:u*(.25+rnd(.25)),c:[1,.93,.6],ad:.4})}});
    await wait(.46);const X=plan();blast('h',i,0,X);blast('v',i,0,X);P({k:'ring',x,y,life:.4,s:u*.5,s1:u*3,c:[1,.9,.5],fade:1});await burst([[i,0]],'item',X)},
  /* 兔兔馬卡龍：分給兩隻兔兔，能量全滿 */
  async maca(){const u=B.cell,x=B.x+COLS*u/2,y=B.y+ROWS*u/2;AU.fx.item();show('maca',.6,k=>[x,y-u*2*(1-Math.min(1,k*3.4))**2,u*2.8*(1+Math.sin(k*18)*.05),Math.sin(k*20)*.08]);await wait(.56);AU.fx.poke(6);
    for(const k in bun){const b=bun[k];P({life:.42,u:(o,q)=>spr('maca',x+(b.X-x)*q,y+(b.Y-y)*q-Math.sin(q*Math.PI)*u*1.4,u*(2-1.2*q),undefined,q*5),end:()=>{charge(b.d.need);squish(b.p,9);AU.fx.poke(b.d.t);sparkle(b.X,b.Y,8,b.S*.5);hud()}})}await wait(.6)}
};
const needAim=d=>!!d.aim, prizes=ITEMS.filter(d=>!d.free);
function press(kind,d){
  if(S.busy||S.over)return; AU.fx.click(); if(S.aim?.d===d)return setAim(null);
  if(!d.free&&!save.inv[d.id]&&save.coins<d.price){kickBtn(d.id);return}
  if(needAim(d))setAim({kind,d}); else fire(kind,d,-1);
}
const kickBtn=id=>{AU.fx.bad();$('#b_'+id).animate?.([{transform:'none'},{transform:'translateX(-5px)'},{transform:'translateX(5px)'},{transform:'none'}],{duration:180})};
/* 棋盤下方的小提示：平常輪播，選了道具就變成操作指示 */
let tipN=0,tipT=0;
const setTip=t=>{const e=$('#tip span');e.textContent=t;e.style.animation='none';void e.offsetWidth;e.style.animation='';tipT=0};
function setAim(a){const was=S.aim;S.aim=a;S.sel=-1;$('#tip').classList.toggle('on',!!a);$('#aimX').hidden=!a;if(a)setTip(a.d.aim);else if(was)setTip(TIPS[tipN%TIPS.length]);hud()}
function fire(kind,d,i){setAim(null);turn(async()=>{
  if(!d.free){if(save.inv[d.id])save.inv[d.id]--;else save.coins-=d.price;store()}
  hud();await POWER[d.id](i)})}
function giveGift(){const it=prizes[ri(prizes.length)];save.inv[it.id]=(save.inv[it.id]||0)+1;store();AU.fx.item();const x=B.x+COLS*B.cell/2,y=B.y+ROWS*B.cell/2,r=$('#b_'+it.id).getBoundingClientRect();P({life:1.3,u:(o,k)=>{const q=Math.max(0,(k-.55)/.45),e=q*q,X=x+(r.x+r.width/2-x)*e,Y=y+(r.y+30-y)*e;spr('glow',X,Y,B.cell*4*(1-e),undefined,0,[1,.9,.6],.7,.8);if(k<.34)spr(11,x,y,B.cell*Math.min(1,k*9)*2.4,undefined,Math.sin(k*50)*.1);else spr(it.pic,X,Y,B.cell*(2.2*(1-e)+e*.8))},end:hud});pop('pt',POP_TEXT.get+it.name,x,y-B.cell*1.6);return it}

/* ===== 過關 / 失敗 ===== */
async function win(){
  S.over=1;S.sel=-1;const left=S.moves,stars=WIN_STARS; hud();
  pop('praise',POP_TEXT.clear,B.x+COLS*B.cell/2,B.y+ROWS*B.cell*.4,3);AU.fx.win();grid.forEach((p,i)=>p&&at(R(i)*.03+C(i)*.03,()=>{if(p.mode==='s'){p.mode='f';p.vy=-6;p.bn=0;p.delay=0}}));await wait(1.1);
  /* 剩下的步數變成特殊糖果，一次放完 */
  let n=Math.min(left,10); while(n-->0){const c=plain();if(!c.length)break;const i=c[ri(c.length)],p=grid[i];p.sp=['h','v','b','p'][ri(4)];p.fl=1;p.sc=.5;S.moves--;AU.fx.star(n%4);sparkle(cx(i),cy(i),5,B.cell*.5);hud();await wait(.1)}
  S.moves=0;hud();
  for(let g=0;g<6;g++){const c=grid.map((p,i)=>i).filter(i=>grid[i]?.sp&&!grid[i].lock);if(!c.length)break;await wait(.15);const x=expand(c.map((i,k)=>[i,k*.09]));await clear(x.map,x.ev,1,'match');await settle();await chain(null,1)}
  const first=!save.stars[S.lv-1],coins=15+stars*10+left*2; save.coins+=coins;save.stars[S.lv-1]=Math.max(save.stars[S.lv-1]||0,stars);save.lv=Math.max(save.lv,Math.min(LEVELS.length,S.lv+1));
  let gift=null;if(first){gift=prizes[ri(prizes.length)];save.inv[gift.id]=(save.inv[gift.id]||0)+1} store();
  emit('levelend',{win:true,mode:'level',level:S.lv,score:S.score,stars,coins,gift:gift?.id||null,movesLeft:left});
  await wait(.35);
  const last=S.lv>=LEVELS.length;
  dialog(`<h2>${last?'全部過關！':'第 '+S.lv+' 關完成'}</h2><div class="big3">${[1,2,3].map(k=>anyIcon('1',0,k>stars?'no':'',`animation-delay:${.15+k*.22}s`)).join('')}</div>`,
    `<div class="line">分數 ${S.score}</div><div class="line"><span>${anyIcon('gem',32)}+${coins}</span>${gift?`<span class="open">${anyIcon('11',48)}${anyIcon(gift.pic,48)}</span><span>${gift.name}</span>`:''}</div>`,
    [last?null:['下一關',()=>startLevel(S.lv+1),1],['再玩一次',()=>startLevel(S.lv)],['選擇關卡',goMap]]);
  for(let k=1;k<=stars;k++)setTimeout(()=>AU.fx.star(k),150+k*220);
}
async function lose(){
  S.over=1;AU.fx.lose();grid.forEach((p,i)=>p&&at(R(i)*.04,()=>squish(p,5)));await wait(.9);
  const buy=save.coins>=MORE_PRICE;
  const quit=()=>emit('levelend',{win:false,mode:'level',level:S.lv,score:S.score,stars:0,coins:0,gift:null,movesLeft:0});
  dialog(`<h2>步數用完了</h2><div class="line">${S.goals.filter(g=>g.n>0).map(g=>`<span>${goalIcon(g,44)}${g.n}</span>`).join('')}</div>`,`<p>還差這些就過關了。${buy?`<br>用 ${anyIcon('gem',24)} ${MORE_PRICE} 可以再加 ${MORE_MOVES} 步。`:''}</p>`,
    [buy?[`再加 ${MORE_MOVES} 步`,()=>{save.coins-=MORE_PRICE;store();S.over=0;S.moves+=MORE_MOVES;AU.fx.item();grid.forEach((p,i)=>p&&at(rnd(.3),()=>squish(p,4)));hud()},1]:null,['再試一次',()=>{quit();startLevel(S.lv)},!buy],['選擇關卡',()=>{quit();goMap()}]]);
}

/* ===== 介面 ===== */
/* 介面上的小圖：從已經載入的圖直接畫進 canvas，不靠 CSS 背景圖。
   代號：數字=糖果，'h' 'v' 'b' 'p' 等=特殊球與道具，其他=特效圖 */
const anyIcon=(k,s,cls='',st='')=>`<canvas class="pic ${cls}" data-k="${k}" width="1" height="1" style="${s?`--s:${s}px;`:''}${st}"></canvas>`;
let sheets=null;
function paintPics(){ if(!sheets)return;
  document.querySelectorAll('canvas.pic:not([data-on])').forEach(e=>{const k=e.dataset.k,sp=SPITEM.indexOf(k),ic=ICONS.indexOf(k),n=+k,[im,i,w,z]=k==='gem'?[sheets[3],0,1,176]:/^\d+$/.test(k)?[sheets[0],n,3,208]:sp>=0?[sheets[2],sp,6,176]:[sheets[1],ic,8,48];
    const fx=im===sheets[1],w0=parseFloat(getComputedStyle(e).width)||z;e.dataset.on=1;e.width=e.height=fx?144:Math.min(z,Math.round(w0*Math.max(DPR,1.5)));const x=e.getContext('2d');x.imageSmoothingEnabled=!fx;x.imageSmoothingQuality='high';x.drawImage(im,i%w*z,(i/w|0)*z,z,z,0,0,e.width,e.height)});
}
new MutationObserver(paintPics).observe(document.body,{childList:true,subtree:true});
const goalKey=g=>g.k==='c'?''+g.t:g.k==='g'?'11':g.k==='f'?'frost1':'stitch', goalName=g=>g.k==='c'?CANDY[g.t].name:g.k==='g'?'愛心禮物':g.k==='f'?'冰霜':'縫線';
const goalIcon=(g,s)=>anyIcon(goalKey(g),s).replace('<canvas ',`<canvas title="${goalName(g)}" `);
function hud(){
  if(S.screen!=='game')return; const zen=S.mode==='zen';
  $('#score').textContent=S.score; $('#moves').textContent=zen?'不限':S.moves; $('#moves').classList.toggle('zen',zen);$('#moves').classList.toggle('low',!zen&&S.moves<=3&&S.moves>0&&!S.over);
  if(zen&&$('#gift'))$('#gift .meter i').style.width=clamp((S.score-S.gift)/ZEN_GIFT*100,0,100)+'%';
  for(const k in bun){const b=bun[k],e=$('#b_'+k),full=b.n>=b.d.need;e.style.setProperty('--f',b.n/b.d.need);e.classList.toggle('full',full&&!b.away);e.querySelector('b').textContent=full?'施放':b.n+'/'+b.d.need}
  for(const d of ITEMS){const b=$('#b_'+d.id),n=save.inv[d.id]||0,e=b.querySelector('b');e.hidden=!!d.free;if(e.dataset.v!==String(n||'g'+d.price)){e.dataset.v=n||'g'+d.price;e.innerHTML=n||anyIcon('gem',14)+d.price}e.classList.toggle('buy',!n);itemJ.find(q=>q.d===d).buy=!n&&!d.free;b.disabled=(!d.free&&!n&&save.coins<d.price)||!!S.over||(zen&&d.id==='gift');b.classList.toggle('aim',S.aim?.d===d);const o=itemJ.find(q=>q.d===d);o.off=b.disabled}
}
$('#skills').innerHTML=BUNNIES.map(d=>`<button class="bun" id="b_${d.id}" aria-label="${d.name}：集滿能量，生成一顆${d.make==='w'?'月光夢境糖':'炸彈'}"><i class="face"></i><span class="nm">${d.name}</span><span class="en"><i></i></span><span class="go"><b></b>${anyIcon(d.make==='w'?'7':'b',24)}</span></button>`).join('');
BUNNIES.forEach(d=>{const e=$('#b_'+d.id);
  e.onpointerdown=ev=>{const b=bun[d.id];if(!b.away)poke(b.p,clamp((ev.clientX-b.X)/b.S,-.5,.5),clamp((ev.clientY-b.Y)/b.S,-.5,.5),5)};
  e.onclick=()=>{const b=bun[d.id];if(b.away)return;setAim(null);if(S.busy||S.over||b.n<d.need){AU.fx.poke(d.t);squish(b.p,5);return}turn(()=>bunnyJump(b))}});
$('#items').innerHTML=ITEMS.map(d=>`<button class="itm" id="b_${d.id}" aria-label="${d.name}"><span class="slot"></span><span class="lb">${d.name}</span><b></b></button>`).join('');
/* 道具圖跟棋盤糖果畫在同一層，摸到也會Q彈 */
const itemJ=ITEMS.map(d=>({d,p:mk(0,0,0),X:0,Y:0,S:0,off:0}));
itemJ.forEach(o=>{const e=$('#b_'+o.d.id);e.addEventListener('pointerdown',ev=>{poke(o.p,clamp((ev.clientX-o.X)/o.S,-.5,.5),clamp((ev.clientY-o.Y)/o.S,-.5,.5),5);squish(o.p,3)});e.addEventListener('pointerenter',()=>squish(o.p,2.4))});
ITEMS.forEach(d=>$('#b_'+d.id).onclick=()=>press('item',d)); $('#aimX').onclick=()=>setAim(null);
/* 音樂開關 */
const musicBtn=()=>document.querySelectorAll('.mus').forEach(b=>{b.classList.toggle('off',!AU.music);b.setAttribute('aria-pressed',!!AU.music)});
document.querySelectorAll('.mus').forEach(b=>b.onclick=()=>{AU.start();if(AU.music){save.was=AU.music;AU.music=save.music=0}else AU.music=save.music=save.was||.7;AU.level();store();musicBtn();AU.fx.click()});musicBtn();
let dlgBack=null;
function dialog(top,body,btns,back){const d=$('#dlg'),m=/^<h2>(.*?)<\/h2>/.exec(top);d.querySelector('.rib b').innerHTML=m[1];const t=d.querySelector('.dt'),x=d.querySelector('.dx');t.innerHTML=top.slice(m[0].length);t.hidden=!t.innerHTML;x.innerHTML=body||'';x.hidden=!body;const w=d.querySelector('.btns');w.textContent='';btns.filter(Boolean).forEach(([t,fn,main])=>{const e=document.createElement('button');e.textContent=t;e.className=main?'btn main':'btn';e.onclick=()=>{AU.start();AU.fx.click();closeDlg();fn&&fn()};w.append(e)});dlgBack=back||null;d.hidden=false;x.scrollTop=0;w.firstElementChild?.focus({preventScroll:true})}
const closeDlg=()=>{$('#dlg').hidden=true};
$('#dlg').addEventListener('click',e=>{if(e.target.id==='dlg'&&dlgBack){closeDlg();dlgBack()}});
function settings(){
  const game=S.screen==='game';
  dialog(`<h2>${game?'暫停':'設定'}</h2>`,`<div class="set"><span>音樂</span><input type="range" id="vm" aria-label="音樂音量" min="0" max="1" step=".05" value="${AU.music}"><span>音效</span><input type="range" id="vs" aria-label="音效音量" min="0" max="1" step=".05" value="${AU.sfx}"></div>`,
    [[game?'繼續':'好了',null,1],['玩法說明',()=>help(settings)],game?[S.mode==='zen'?'重新開始':'重來這關',()=>S.mode==='zen'?startZen():startLevel(S.lv)]:null,game?['選擇關卡',()=>{abandon();goMap()}]:null,game&&host?['返回廣場',leave]:null],()=>{});
  $('#vm').oninput=e=>{AU.music=save.music=+e.target.value;AU.level();store();musicBtn()}; $('#vs').oninput=e=>{AU.sfx=save.sfx=+e.target.value;AU.level();store()}; $('#vs').onchange=()=>AU.fx.match(ri(7),2+ri(3));
}
const help=back=>dialog('<h2>玩法說明</h2>',`<ul class="help">${HELP.map(([ic,t])=>`<li><span class="hi">${ic.map(k=>anyIcon(k,ic.length>1?34:44)).join('')}</span><span>${t}</span></li>`).join('')}</ul><p>特殊球往旁邊拖一下就會發動，原地點兩下也可以，都用 1 步。</p>`,[['知道了',back,1]],back);
$('#setA').onclick=$('#setB').onclick=$('#setC').onclick=()=>{AU.start();AU.fx.click();settings()}; $('#helpA').onclick=$('#helpB').onclick=$('#helpC').onclick=()=>{AU.start();AU.fx.click();help()};

const screens={home:'#home',map:'#map',game:'#game'};
const openScreen=k=>{closeDlg();timers.length=0;S.screen=k;for(const q in screens)$(screens[q]).hidden=q!==k;if(k!=='game'){S.over=1;S.aim=null;musicBtn()}fx.length=0};
/* 封面 → 選擇關卡與療癒模式 → 關卡 */
function goHome(){openScreen('home');resize();emit('home',{})}
/* 選關頁一頁 9 關，左右箭頭或滑動換頁 */
const PER=9,PAGES=Math.ceil(LEVELS.length/PER);let page=0,played=0;
function drawPage(){
  $('#levels').innerHTML=Array.from({length:PER},(_,k)=>page*PER+k).map(i=>{if(!LEVELS[i])return '<li></li>';const s=save.stars[i]||0,open=i<save.lv;return `<li><button data-l="${i+1}" ${open?'':'disabled'} class="${i+1===save.lv?'on':''}" aria-label="第 ${i+1} 關${open?'，'+s+' 顆星':'，未解鎖'}">${i+1}<span class="st">${open?[1,2,3].map(k=>anyIcon('1',0,k>s?'no':'')).join(''):''}</span></button></li>`}).join('');
  document.querySelectorAll('[data-l]').forEach(b=>b.onclick=()=>{AU.start();AU.fx.click();startLevel(+b.dataset.l)});
  $('#pageN').textContent=(page+1)+'/'+PAGES;$('#prev').classList.toggle('off',page<1);$('#next').classList.toggle('off',page>=PAGES-1);
}
const flip=d=>{const p=clamp(page+d,0,PAGES-1);if(p===page)return;page=p;AU.start();AU.fx.swap();drawPage();for(const b of Cover.buns)b.vl-=d*.5};
function goMap(p){
  openScreen('map');$('#coinN').textContent=save.coins;$('#best').textContent=save.best||0;
  /* 停在剛玩過的那一頁；過了新的一關就跳到下一關所在的頁 */
  page=clamp(typeof p==='number'?p:Math.floor(((played&&played<save.lv-1?played:save.lv)-1)/PER),0,PAGES-1);
  drawPage();resize();emit('map',{});
}
$('#prev').onclick=()=>flip(-1);$('#next').onclick=()=>flip(1);
{let x0=null,moved=0;const e=$('#mapPan');
 e.addEventListener('pointerdown',v=>{x0=v.clientX;moved=0});
 addEventListener('pointerup',v=>{if(x0===null)return;const d=v.clientX-x0;x0=null;if(Math.abs(d)>45){moved=1;flip(d<0?1:-1);setTimeout(()=>moved=0,60)}});
 e.addEventListener('click',v=>{if(moved){moved=0;v.stopPropagation();v.preventDefault()}},true);
 addEventListener('keydown',v=>{if(S.screen==='map'&&$('#dlg').hidden&&(v.key==='ArrowLeft'||v.key==='ArrowRight'))flip(v.key==='ArrowLeft'?-1:1)})}
$('#play').onclick=()=>{AU.start();AU.fx.click();goMap()}; $('#back').onclick=()=>{AU.fx.click();goHome()}; $('#zen').onclick=()=>{AU.start();AU.fx.click();startZen()};
function enter(title){
  closeDlg();
  S.screen='game';S.over=0;S.busy=0;S.sel=-1;S.cur=-1;S.score=0;S.gift=0;S.used=0;S.idle=0;S.hint=null;for(const k in bun){bun[k].n=0;bun[k].away=0}fx.length=0;dying=[];timers.length=0;$('#pop').textContent='';setAim(null);
  $('#home').hidden=$('#map').hidden=true;$('#game').hidden=false;$('#name').textContent=title;setTip(TIPS[tipN=ri(TIPS.length)]);
  const g=$('#goals');g.className=S.goals.length>2?'many':'';g.innerHTML=S.mode==='zen'?`<div id="gift">${anyIcon('11',52)}<div class="meter"><i></i></div></div>`:'';$('#goalT').textContent=S.mode==='zen'?'下一份禮物':'收集目標';
  S.goals.forEach(q=>{const e=document.createElement('div');e.className='goal';e.innerHTML=goalIcon(q)+'<span></span>';g.append(e);q.el=e;q.show=q.n;drawGoal(q)});
  resize();hud();warmPops();
  grid.forEach((p,i)=>{if(p){p.y=R(i)-ROWS-1.4;fall(p,C(i),R(i),(ROWS-1-R(i))*.035+C(i)*.025)}});
}
function setup(lv){ /* 只做資料，畫面由 enter() 處理 */
  const L=LEVELS[lv-1]; S.mode='lv';S.lv=lv;S.kinds=L.kinds;S.moves=L.moves;frost=Array(COLS*ROWS).fill(0);
  do deal(); while(false);
  if(L.frost)L.frost.forEach((s,r)=>[...s].forEach((q,c)=>{if(+q)frost[idx(c,r)]=+q}));
  if(L.lock)L.lock.forEach((s,r)=>[...s].forEach((q,c)=>{if(q==='x')grid[idx(c,r)].lock=1}));
  const boxes=()=>L.box&&L.box.forEach((s,r)=>[...s].forEach((q,c)=>{if(q==='x')grid[idx(c,r)].t=11}));boxes();
  while(!allMoves().length){const lk=grid.map(p=>p.lock);deal();lk.forEach((q,i)=>grid[i].lock=q);boxes()}
  S.goals=L.goals.map(([k,t,n])=>({k,t,n:k==='c'?n:k==='f'?frost.filter(Boolean).length:grid.filter(p=>k==='g'?p.t===11:p.lock).length}));
}
function startLevel(lv,quiet){
  lv=clamp(lv|0,1,LEVELS.length); played=lv; setup(lv); const L=LEVELS[lv-1]; enter('第 '+lv+' 關'); emit('levelstart',{mode:'level',level:lv}); if(quiet)return;
  S.busy=1; const [ic,tx]=L.tip;
  dialog(`<h2>第 ${lv} 關</h2><div class="line">${S.goals.map(g=>`<span>${goalIcon(g,54)}${g.n}</span>`).join('')}</div>`,`<p>${L.moves} 步以內完成</p><div class="how">${ic==='10'?anyIcon('10',48)+anyIcon('8',48):anyIcon(ic,60)}<span>${tx}</span></div>`,[['開始',()=>{S.busy=0},1]],()=>{S.busy=0});
}
function startZen(){S.mode='zen';S.lv=0;S.kinds=ZEN_KINDS[ri(ZEN_KINDS.length)];S.moves=0;S.goals=[];frost=Array(COLS*ROWS).fill(0);deal();enter('療癒');emit('levelstart',{mode:'zen',level:0})}

/* ===== 操作：拖曳、點兩下、鍵盤 ===== */
const hitEl=$('#hit'); let drag=null,lastHover=null;
const cellAt=e=>{const r=hitEl.getBoundingClientRect(),c=Math.floor((e.clientX-r.x)/B.cell),q=Math.floor((e.clientY-r.y)/B.cell);return c>=0&&c<COLS&&q>=0&&q<ROWS?idx(c,q):-1};
const adj=(a,b)=>Math.abs(C(a)-C(b))+Math.abs(R(a)-R(b))===1;
hitEl.addEventListener('pointerdown',e=>{AU.start();if(S.over)return;const i=cellAt(e);if(i<0)return;S.idle=0;if(!S.hint?.keep)S.hint=null;S.cur=-1;
  if(S.aim){if(!S.busy){const a=S.aim;fire(a.kind,a.d,i)}return}
  const p=grid[i];if(!p)return;poke(p,(e.clientX-B.x)/B.cell-C(i)-.5,(e.clientY-B.y)/B.cell-R(i)-.5,3.2);AU.fx.touch();if(S.busy)return;
  if(S.sel>=0&&adj(S.sel,i)){const s=S.sel;S.sel=-1;trySwap(s,i);return}
  drag={i,x:e.clientX,y:e.clientY,p,was:S.sel===i};S.sel=i;try{hitEl.setPointerCapture(e.pointerId)}catch(_){} });
hitEl.addEventListener('pointermove',e=>{
  if(!drag){if(e.pointerType==='mouse'&&!S.busy&&S.screen==='game'){const i=cellAt(e);if(i>=0&&lastHover){const k=3.2/B.cell;grid[i]&&kick(grid[i],clamp(e.movementX*k,-1.4,1.4),clamp(e.movementY*k,-1.4,1.4))}lastHover=i>=0}return}
  const dx=(e.clientX-drag.x)/B.cell,dy=(e.clientY-drag.y)/B.cell;drag.p.pull=[clamp(dx,-.7,.7),clamp(dy,-.7,.7)];
  if(Math.max(Math.abs(dx),Math.abs(dy))>.42){const i=drag.i,h=Math.abs(dx)>Math.abs(dy),c=C(i)+(h?Math.sign(dx):0),r=R(i)+(h?0:Math.sign(dy));drag.p.pull=null;drag=null;S.sel=-1;if(c>=0&&c<COLS&&r>=0&&r<ROWS)trySwap(i,idx(c,r))}});
const drop=()=>{if(!drag)return;drag.p.pull=null;if(drag.was)S.sel=-1;drag=null};
hitEl.addEventListener('pointerup',()=>{const d=drag;drop();if(d&&d.was&&d.p.sp&&grid[d.i]===d.p)trigger(d.i)});hitEl.addEventListener('pointercancel',drop);
hitEl.addEventListener('keydown',e=>{const d={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key];if(S.over)return;
  if(d){e.preventDefault();if(S.cur<0){S.cur=idx(3,4);return}const c=C(S.cur)+d[0],r=R(S.cur)+d[1];if(c<0||c>=COLS||r<0||r>=ROWS)return;const n=idx(c,r);if(S.sel===S.cur&&!S.busy){S.sel=-1;trySwap(S.cur,n);S.cur=n}else S.cur=n;S.idle=0}
  else if((e.key===' '||e.key==='Enter')&&S.cur>=0){e.preventDefault();AU.start();if(S.aim&&!S.busy){const a=S.aim;fire(a.kind,a.d,S.cur)}else{const on=S.sel===S.cur;S.sel=on?-1:S.cur;AU.fx.touch();if(on&&grid[S.cur]?.sp&&!S.busy)trigger(S.cur)}}});
addEventListener('keydown',e=>{if(e.key==='Escape'){if(S.aim)setAim(null);else if(!$('#dlg').hidden&&dlgBack){const b=dlgBack;closeDlg();b()}else if($('#dlg').hidden){if(S.screen==='home'&&host)leave();else settings()}}});
for(const n of ['pointerdown','pointerup','touchend'])addEventListener(n,()=>AU.start(),true); /* iOS 要在手指放開時才准出聲 */
document.addEventListener('visibilitychange',()=>{const c=AU.ctx;if(c)document.hidden?c.suspend():c.resume()});

/* ===== 背景：戳一下 Iris 或 Rem，會像果凍一樣彈 ===== */
for(const q of ['#home','#map']){
  const at=e=>e.target.closest('button,.pan,.rib')?-1:Cover.at(e.clientX,e.clientY);
  $(q).addEventListener('pointerdown',e=>{AU.start();const i=at(e);if(i<0)return;Cover.poke(i,e.clientX);AU.fx.poke();sparkle(e.clientX,e.clientY,5,22)});
  $(q).addEventListener('pointermove',e=>{const i=at(e);$(q).style.cursor=i<0?'':'grab';if(i>=0&&!calm)Cover.buns[i].vl+=clamp(e.movementX*.012,-.25,.25)});
}
/* 玩遊戲時的下雪：飄在棋盤前面、糖果和面板後面，不會擋到糖果 */
const SNOW=Array.from({length:150},(_,k)=>({x:Math.random(),y:Math.random(),p:rnd(TAU),z:k%5>3?0:1+k%3}));
let shade=[];  /* 面板、按鈕、提示列的範圍：雪從它們後面飄過，數字才不會看錯 */
function drawSnow(){
  if(calm)return;const n=clamp(W*H/6000|0,55,150);
  for(let k=0;k<n;k++){const f=SNOW[k],q=f.z,v=[34,26,20,29][q]*(1+H/2200),x=Math.round(((f.x*W+clock*7+Math.sin(clock*.7+f.p)*16)%(W+30)+W+30)%(W+30)-15),y=Math.round((f.y*(H+40)+clock*v)%(H+40)-20);
    if(shade.some(r=>x>r.left-3&&x<r.right+3&&y>r.top-3&&y<r.bottom+3))continue;
    q?spr('dot',x,y,[0,5,3,4][q],undefined,0,WHITE,[0,.85,.65,.8][q]):spr('flake',x,y,18,18,0,WHITE,.85)}
}
/* 關卡裡的背景只有飄雪，一秒畫 20 次就夠，把效能留給糖果 */
const drawBg=()=>{if(S.screen==='game')Cover.draw(calm?0:clock)};

/* ===== 棋盤底格：紫色糖果磚，邊角切掉一點 ===== */
const EDGE=13;
function paintBoard(){
  const u=B.cell,c=$('#cells'),q=DPR;c.width=u*COLS*q;c.height=u*ROWS*q;c.style.width=u*COLS+'px';c.style.height=u*ROWS+'px';const x=c.getContext('2d');x.scale(q,q);x.fillStyle='#4a4075';x.fillRect(0,0,u*COLS,u*ROWS);
  const n=Math.max(2,Math.round(u/24)),oct=(col,X,Y,w,h)=>{x.fillStyle=col;for(let k=0;k<3;k++)x.fillRect(X+(2-k)*n,Y+k*n,w-(2-k)*n*2,h-k*n*2)};
  for(let r=0;r<ROWS;r++)for(let k=0;k<COLS;k++){const X=k*u+1,Y=r*u+1,g=u-2,o=(k+r)%2;oct(o?'#6f609c':'#7f70ad',X,Y,g,g);oct(o?'#a295cb':'#bfb0e2',X,Y,g,g-n);oct(o?'#8a7ab5':'#a191c9',X+1,Y+n,g-2,g-n*2);x.fillStyle=o?'#9a8bc4':'#b3a4d9';x.fillRect(X+n*3,Y+n*2,n*2,n);x.fillRect(X+n*2,Y+n*3,n,n)}
}

/* ===== 版面 ===== */
function resize(){
  W=innerWidth;H=innerHeight;DPR=Math.min(devicePixelRatio||1,2);glc.width=W*DPR|0;glc.height=H*DPR|0;if(gl){gl.viewport(0,0,glc.width,glc.height);gl.uniform2f(uRes,W,H)}else if(g2)g2.setTransform(DPR,0,0,DPR,0,0);
  if(S.screen==='home')return layoutHome();
  if(S.screen==='map')return layoutMap();
  const wide=W>=820&&W>H*1.1,g=$('#game'),root=document.documentElement.style,off=s=>{const e=$(s);return getComputedStyle(e).position==='absolute'?0:e.offsetHeight}; let cell=0;
  /* 直式畫面依序試：完整 → 收起提示列 → 精簡，直到棋盤不會被高度壓小 */
  for(const mode of wide?(H<600?['low']:['wide']):['tall','flat','tiny']){
    g.className='screen '+(wide?'wide '+(mode==='low'?'low':''):mode); const side=wide?(mode==='low'?200:H>820?262:236):0; root.setProperty('--side',side+'px'); root.setProperty('--bw',Math.min(W-20,520)+'px');
    const cw=((wide?W-side*2-96:Math.min(W-22,900))-EDGE*2)/COLS, used=wide?off('#head')+off('#tip')+(mode==='low'?28:44):off('#head')+off('#info')+off('#side')+off('#tip')+(mode==='tiny'?50:66), ch=(H-used-EDGE*2)/ROWS; cell=clamp(Math.floor(Math.min(cw,ch)),24,104); if(wide||ch>=Math.min(cw,54)-1.5)break;
  }
  B.cell=cell; if(!wide)root.setProperty('--bw',Math.min(W-20,Math.max(cell*COLS+EDGE*2,Math.min(W-20,370)))+'px'); paintBoard();
  root.setProperty('--it',$('#info').offsetTop+2+'px'); const r=$('#hit').getBoundingClientRect();B.x=r.x;B.y=r.y; for(const k in bun){const q=$('#b_'+k+' .face').getBoundingClientRect(),b=bun[k];b.X=q.x+q.width/2;b.Y=q.y+q.height/2;b.S=Math.min(q.width,q.height)}
  for(const o of itemJ){const q=$('#b_'+o.d.id+' .slot').getBoundingClientRect();o.X=q.x+q.width/2;o.Y=q.y+q.height/2;o.S=q.width;o.tight=!wide||H<600}
  shade=[...document.querySelectorAll('#game .pan,#game .rib,#game .sq,#tip')].map(e=>e.getBoundingClientRect()).filter(q=>q.width);
  /* 橫式：棋盤會整個蓋住兔兔，用耳朵修掉的版本，才不會從標題後面冒出來；蓋不住的比例就用原圖 */
  const s=Math.max(W/2576,H/1449),ox=(W-2576*s)/2,oy=(H-1449*s)/2,hide=wide&&B.y<oy+440*s&&B.y+cell*ROWS>oy+950*s&&B.x-EDGE<ox+950*s&&B.x+cell*COLS+EDGE>ox+1695*s;
  Cover.view(hide?'roomPlay':wide?'roomWide':'roomTall',W,H,(iw,ih)=>[(W-iw)/2,(H-ih)/2],{dim:.52,dpr:1,still:1});
}
/* 封面：標題、按鈕都依圖片的位置擺，保證不會擋到兔兔 */
function layoutHome(){
  const wide=W/H>=1.25,{X,Y,s}=Cover.view(wide?'wide':'tall',W,H,(iw,ih,s)=>[W/2-.505*iw,wide?H-.985*ih:H-(1157*s+150)]),head=$('#hhead'),b=$('#play'),low=H<520;$('#home').className='screen'+(low?' low':'');
  /* 標題放在天空裡，字級用 12 的倍數，像素才會整齊 */
  const sky=wide?Y(330):Y(460),ears=wide?1e9:Y(680),lgOf=t=>Math.max(48,Math.floor(Math.min(W*(wide?.08:.205),H*(wide?.165:.125),(ears-t-50)*.9)/12)*12);
  let t0=low?12:18,lg=lgOf(t0);if(W/2+lg*2.15>W-196&&!low){t0=68;lg=lgOf(t0)}
  head.style.setProperty('--lg',lg+'px');const hh=head.offsetHeight;
  head.style.top=Math.round(wide?Math.max(t0,Y(235)-hh/2):t0+Math.max(4,(sky-t0-hh)*.5))+'px';
  /* 按鈕放在兩隻兔兔中間（橫式）或前面的雪地（直式） */
  const bh=low?56:H<700||W<700?70:80,bw=Math.round(wide?Math.min(320,610*s*.82):Math.min(W*.76,320)),bx=wide?X(810):W/2,by=wide?Math.min(Y(752),H-bh/2-22):Math.min(Y(1157)+75,H-bh/2-24);
  Object.assign(b.style,{width:bw+'px',height:bh+'px',fontSize:bh<80?'36px':'48px',left:Math.round(bx-bw/2)+'px',top:Math.round(by-bh/2)+'px'});
}
/* 選關頁：橫式面板放左邊、直式放上下兩端，把蛋糕捲上的 Iris 和 Rem 留出來 */
const DESK=.088;   /* 電腦版關卡磚的大小，佔畫面高度的比例；想再大或再小改這裡 */
function layoutMap(){
  const e=$('#map'),zen=$('#mzen'),wide=W>=H&&W>=560,desk=wide&&H>=500,top=62,small=W<480||H<600,g=desk?10:small?9:12,pad=34,extra=14+2*pad+2*g,v=(k,x)=>e.style.setProperty('--'+k,x+'px');let view,t=60,pw=300,out=20,zw=desk?300:wide?460:Math.min(W-14,480);
  for(let n=0;n<2;n++){ /* 第二次用算好的寬度再量一次 */
    e.className='screen '+(wide?'side':'stack')+(zw<375?' slim':'')+(zw<430?' nowo':'');v('zw',zw);
    view=Cover.view(wide?'roomWide':'roomTall',W,H,(iw,ih,s)=>wide?[W-12-.674*iw,desk?14-93*s:0]:[W/2-.515*iw,H-14-zen.offsetHeight-14-1971*s]);
    if(desk){ /* 電腦：整組面板放在蛋糕捲上方的左邊，蛋糕捲完整露出來 */
      const low=Math.min(view.Y(925),H-14);t=clamp(Math.min(H*DESK,(low-top-zen.offsetHeight-102-2*g)/3)|0,46,100);pw=Math.max(3*t+extra,294);out=57-(pw-14-3*t-2*g)/2;zw=pw;v('ml',Math.max(out+6,(view.X(790)-pw)/2));v('pb',H-low);
    }else{ /* 手機：正方形關卡磚用寬和高都放得下的最大尺寸 */
      const room=wide?view.X(955)-14:W,free=wide?H-top-14-zen.offsetHeight-(small?18:22):view.Y(1218)-top-20;
      t=clamp(Math.floor(Math.min((room-56-extra)/3,(free-72-2*g)/3)),42,clamp(H*.16,84,150)|0);pw=Math.max(3*t+extra,wide?272:0);out=57-(pw-14-3*t-2*g)/2;v('pb',14);if(wide){zw=pw;v('ml',Math.max(out+6,(room-pw)/2))}
    }
  }
  v('zw',zw);v('pw',pw);v('t',t);v('g',g);v('ao',7-out);v('fs',t>=92?48:t>=62?36:24);v('ss',t>=92?26:t>=62?19:13);
}
let rz;addEventListener('resize',()=>{clearTimeout(rz);rz=setTimeout(resize,60)});

/* ===== 主迴圈 ===== */
let acc=0,bgT=0,lastBeat=-1,wig=0;
const onLand=(p,v)=>{if(v>4)AU.fx.land(p.tx);squish(p,Math.min(v,10)*.05);const i=idx(p.tx,Math.min(ROWS-1,p.ty+1));const q=p.ty<ROWS-1&&grid[i];if(q&&q!==p)squish(q,Math.min(v,12)*.11)};
function drawCandy(p,x,y,u,clip){
  const a=p.die>=0?1-p.die:1,s=p.sc*(p.die>=0?1+p.die*.25-p.die*p.die*.9:1);if(s<=.02)return;const sp=p.hide?'':p.sp,T=sp&&p.t!==9?sp:p.t,pulse=sp?Math.sin(clock*5+p.x+p.y)*.5+.5:0;
  if(sp)spr('halo',x,y,u*(1.06+pulse*.08),undefined,0,[1,.86,.36],(.8+pulse*.2)*a,.2);
  jelly(T,p,x,y,u,(sp?(p.t===9?.88:.96)+pulse*.05:.86)*s,a,p.fl,clip);
  if(p.lock)jelly('stitch',p,x,y,u,1.02*s,a,p.fl,clip);
}
function tick(dt){
  clock+=dt; for(let k=0;k<timers.length;)if(timers[k].t<=clock){const f=timers.splice(k,1)[0].fn;f()}else k++;
  const paused=!$('#dlg').hidden&&S.screen==='game'&&!S.busy&&!S.over;
  acc=Math.min(acc+dt,.05);const h=1/120;
  while(acc>=h){acc-=h; if(S.screen!=='game')Cover.step(h); else{for(const k in bun)step(bun[k].p,h,(p,v)=>squish(p,v*.2));for(const o of itemJ)step(o.p,h);for(const p of grid)if(p)step(p,h,onLand);for(let k=dying.length-1;k>=0;k--){const p=dying[k];p.die+=h*5.2;step(p,h);if(p.die>=1)dying.splice(k,1)}}}
  AU.pump();
  /* 跟著拍子輕輕晃 */
  const bt=AU.beat()??Math.floor(clock/.65);
  if(bt!==lastBeat){lastBeat=bt;if(!calm){if(S.screen!=='game')Cover.beat(bt);else if(!S.busy)grid.forEach((p,i)=>{if(p&&(C(i)+R(i)+bt)%2===0)squish(p,.75)});if(S.screen==='game')for(const k in bun){const b=bun[k];if(!b.away&&b.p.mode==='s'){if(b.n>=b.d.need){b.p.mode='f';b.p.vy=-4.2;b.p.bn=0}else if((bt+(k==='black'))%2)squish(b.p,1.6)}}}}
  if(S.screen==='game'&&!S.busy&&!S.over&&!paused){S.idle+=dt;wig-=dt;if(wig<0&&!calm){wig=.7+rnd(.9);const p=grid[ri(grid.length)];p&&kick(p,(rnd(2)-1)*3.4,-1.5)}
    if(S.idle>8&&!S.hint&&!S.aim){const m=allMoves();if(m.length)S.hint={m:m[ri(m.length)],t:0}}
    if(S.hint){S.hint.t-=dt;if(S.hint.t<=0){S.hint.t=1.3;const [a,b]=S.hint.m;for(const i of [a,b]){const p=grid[i];if(p&&p.mode==='s'){p.mode='f';p.vy=-4.6;p.bn=1;p.fl=.35}}}}}
  tipT+=dt;if(tipT>8&&S.screen==='game'&&!S.aim)setTip(TIPS[++tipN%TIPS.length]);
  bgT+=dt;if(bgT>.05){bgT=0;drawBg()}
  /* 畫糖果 */
  if(gl){gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT)}else g2.clearRect(0,0,W,H);
  if(S.screen!=='game')Cover.draw(calm?0:clock);
  else{const u=B.cell,clip=B.y-u*.16;
    drawSnow();
    for(let i=0;i<frost.length;i++)if(frost[i])spr(frost[i]>1?'frost2':'frost1',cx(i),cy(i),u*.98);
    if(S.aim)for(let i=0;i<grid.length;i++)spr('ring',cx(i),cy(i),u*(.92+Math.sin(clock*6+i)*.05),undefined,0,[1,.85,.45],.55);
    const pos=p=>[B.x+(p.x+.5)*u,B.y+(p.y+.5)*u];
    for(const p of grid)if(p){const [x,y]=pos(p);if(y>clip-u*.4)spr('glow',x,y+u*.4,u*.95,u*.26,0,PLUM,.34)}
    for(const p of dying){const [x,y]=pos(p);drawCandy(p,x,y,u,clip)}
    let sel=null;grid.forEach((p,i)=>{if(!p)return;if(i===S.sel||p.z){sel=[p,i];return}const [x,y]=pos(p);if(y>clip-u)drawCandy(p,x,y,u,clip)});
    if(sel){const [x,y]=pos(sel[0]);if(sel[1]===S.sel)spr('ring',x,y,u*(1.22+Math.sin(clock*8)*.05),undefined,0,[1,.98,.85],.95);sel[0].st=1.12;drawCandy(sel[0],x,y,u,clip);sel[0].st=1}
    if(S.hint?.keep)for(const i of S.hint.m)spr('ring',cx(i),cy(i),u*(1.2+Math.sin(clock*7)*.07),undefined,0,[1,.72,.2],1);
    for(const k in bun){const b=bun[k];if(b.away)continue;const full=b.n>=b.d.need;if(full&&Math.random()<.05)P({k:'spark',x:b.X+(rnd(1)-.5)*b.S,y:b.Y+(rnd(1)-.5)*b.S,vy:-20,life:.6,s:b.S*.3,c:[1,.93,.6]});jelly(b.d.t,b.p,b.X,b.Y+b.p.y*b.S,b.S,.98,1,b.p.fl)}
    for(const o of itemJ)jelly(o.d.pic,o.p,o.X,o.Y+(o.tight&&o.buy?4:0),o.S*(o.tight&&o.buy?.82:1),S.aim?.d===o.d?1.12+Math.sin(clock*7)*.05:1.04,o.off?.45:1);
    if(S.cur>=0){spr('ring',cx(S.cur),cy(S.cur),u*1.2,undefined,0,[.93,.42,.6],1)}
  }
  drawFx(dt); flush();
}
let last=0;function frame(t){const dt=Math.min(.05,(t-last)/1000||0);last=t;if(!document.hidden)tick(dt);requestAnimationFrame(frame)}

/* ===== 給主遊戲用的接口 =====
   CandyMatch3.on('levelend', r => 主遊戲發獎勵)   r = {win, mode, level, score, stars, coins, gift, movesLeft}
   放在 iframe 時，網址加 ?host=https://主遊戲網域 ，同樣的資料會用 postMessage 傳給外層；
   外層也可以傳 {target:'candy-match3', cmd:'start', args:[3]} 進來呼叫下面的函式。                */
const subs={};
const emit=(name,data)=>{(subs[name]||[]).forEach(f=>{try{f(data)}catch(e){console.error(e)}});if(API.hostOrigin&&parent!==window)parent.postMessage({source:'candy-match3',event:name,data},API.hostOrigin)};
/* 從糖果王國倖存者的廣場打開時，外層頁面會準備好 __candyMatchHost：ready() 告訴它載入好了，leave() 回廣場 */
const host=(()=>{try{return parent!==window&&parent.__candyMatchHost||null}catch(e){return null}})();
/* 關卡玩到一半離開，也要讓主遊戲知道這一局結束了 */
const abandon=()=>{if(S.screen==='game'&&!S.over)emit('levelend',{win:false,quit:true,mode:S.mode==='zen'?'zen':'level',level:S.lv,score:S.score,stars:0,coins:0,gift:null,movesLeft:S.moves})};
const leave=()=>{if(!host)return;abandon();store();AU.ctx?.suspend();host.leave()};
if(host){$('#plaza').hidden=false;$('#plaza').onclick=leave}
const API=window.CandyMatch3={hostOrigin:null,on:(n,f)=>{(subs[n]??=[]).push(f);return API},start:(lv=1)=>startLevel(lv),startZen,home:goHome,map:goMap,
  grant:(o)=>{for(const k in o)k==='coins'?save.coins+=o[k]:save.inv[k]=(save.inv[k]||0)+o[k];store();S.screen==='map'?goMap(page):hud()},volume:(m,s)=>{AU.music=save.music=m;AU.sfx=save.sfx=s;AU.level();store()},state:()=>({screen:S.screen,mode:S.mode,level:S.lv,score:S.score,moves:S.moves,save:JSON.parse(JSON.stringify(save))})};

try{API.hostOrigin=new URLSearchParams(location.search).get('host')}catch(e){}
addEventListener('message',e=>{const m=e.data;if(API.hostOrigin&&e.origin===API.hostOrigin&&m?.target==='candy-match3'&&['start','startZen','home','map','grant','volume'].includes(m.cmd))API[m.cmd](...(m.args||[]))});

/* ===== 啟動 ===== */
const load=src=>new Promise((r,j)=>{const i=new Image();i.onload=()=>r(i);i.onerror=j;i.src=src});
const snap=()=>S.screen==='game'&&!S.over?{lv:S.lv,mode:S.mode,moves:S.moves,score:S.score,en:[bun.white.n,bun.black.n],gift:S.gift,kinds:S.kinds,g:grid.map(p=>p?[p.t,p.sp,p.lock]:[S.kinds[0],'',0]),f:frost,goals:S.goals.map(({k,t,n})=>({k,t,n}))}:{};
async function boot(d){
  const [c,i,s,g]=await Promise.all([load(IMG.CANDIES),load(IMG.ICONS),load(IMG.SPECIAL),load(IMG.GEM)]);sheets=[c,i,s,g];paintPics();buildAtlas(c,i,s);initGL();
  if(d&&d.g&&d.f&&d.en&&d.g.length===COLS*ROWS&&d.g.every(q=>q[0]<7||q[0]===9||q[0]===11)){S.mode=d.mode;S.lv=d.lv;S.kinds=d.kinds;S.goals=d.goals;frost=d.f;grid=d.g.map(([t,sp,lock],i)=>Object.assign(mk(C(i),R(i),t),{sp,lock}));enter(d.mode==='zen'?'療癒':'第 '+d.lv+' 關');Object.assign(S,{moves:d.moves,score:d.score,gift:d.gift});bun.white.n=d.en[0];bun.black.n=d.en[1];hud()}
  else goHome();
  requestAnimationFrame(frame); document.fonts?.load('30px "Chiron Jelly"','糖');document.fonts?.ready.then(()=>S.screen!=='game'&&resize()); emit('ready',{});host?.ready();
}
const hot=window.claude?.hot; hot?.snapshot?.(snap); hot?.ready?hot.ready(boot):boot(hot?.data);
/*TEST*/
}
