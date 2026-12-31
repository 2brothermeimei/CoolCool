const $=id=>document.getElementById(id);
const park=$('park'),cn=$('scene'),ctx=cn.getContext('2d',{alpha:false});
const W=SKY_W,H=FULL_H,base=new OffscreenCanvas(W*DETAIL,H*DETAIL),bg=base.getContext('2d',{alpha:false});
bg.scale(DETAIL,DETAIL);
const camera=new ParkCamera(W,H),media=matchMedia('(prefers-reduced-motion: reduce)');
const S=await Scene.load('');
const [w,sky]=await Promise.all([Walker.load('walk/',{walk:'figure_walk.png',sit:'figure_sit.png'}),PlazaSky.open(S),...WHEEL.map(m=>S.light(m))]);
let hasBear=true,drift=!media.matches,playing=!media.matches,minutes=0,now=12,previous=0,stamp='0600';
let flow=null,tracking=true,timer,quietTimer,pinned=false,quiet=false;
const keys=new Set(),dock=$('dock'),tools=$('tools'),buttons=[];
const contacts=new Map();
const pos=()=>w.seat?[w.seat.cushion_u,w.seat.cushion_v+SKY_H]:[w.px(w.p)[0],w.px(w.p)[1]+SKY_H];
const cap=(t,a,b)=>Math.max(a,Math.min(t,b));
const pressed=(e,b)=>e.setAttribute('aria-pressed',String(!!b));
function flash(value){
 clearTimeout(timer);$('toast').textContent=value;$('toast').classList.add('show');
 timer=setTimeout(()=>$('toast').classList.remove('show'),1300)
}
function fade(){
 clearTimeout(quietTimer);
 if(tools.hidden){quiet=true;dock.classList.add('quiet')}
}
function show(){
 if(pinned)return;
 clearTimeout(quietTimer);quiet=false;dock.classList.remove('quiet');
 if(tools.hidden)quietTimer=setTimeout(fade,2800)
}
function menu(flag){
 tools.hidden=!flag;$('more').setAttribute('aria-expanded',String(flag));
 if(!flag)cn.focus({preventScroll:true});
 show()
}
function hideOnMove(){
 if(!tools.hidden||dock.contains(document.activeElement))menu(false);
 if(!quiet)fade()
}
function controls(){
 const all=camera.mode==='all';
 $('minus').disabled=all||camera.zoom<=1.001;
 $('plus').disabled=!all&&camera.zoom>=4.999;
 $('reset').textContent=all?'全景':(+camera.zoom.toFixed(1))+'×';
 pressed($('all'),all);pressed($('walk'),hasBear);pressed($('snow'),drift);
 buttons.forEach((b,i)=>pressed(b,camera.focus===i))
}
function revealBear(center=false){
 const [x,y]=pos(),v=y-22;
 if(camera.mode==='all')return;
 if(center || Math.abs(camera.x-x)>camera.vw*.47||Math.abs(camera.y-v)>camera.vh*.45){
   camera.manual();camera.aim(x,v)
 }
}
function resize(){
 const rect=cn.getBoundingClientRect(),cw=rect.width||innerWidth,ch=rect.height||innerHeight;
 // A single scale avoids stretching both the isometric grid and the character.
 const density=Math.min(devicePixelRatio||1,2.5,Math.sqrt(8294400/(cw*ch)));
 const bw=Math.max(1,Math.round(cw*density)),bh=Math.max(1,Math.round(ch*density));
 if(cn.width!==bw)cn.width=bw;
 if(cn.height!==bh)cn.height=bh;
 camera.resize(cw,ch);
 ctx.setTransform(bw/cw,0,0,bh/ch,0,0);
 if(camera.home&&camera.vh<500)camera.aim(camera.x,845-camera.vh/2);
 if(hasBear&&tracking&&!camera.home)revealBear();
 controls();renderMap(performance.now())
}
function home(){
 camera.reset();tracking=true;
 if(camera.vh<500)camera.aim(camera.x,845-camera.vh/2);
 if(hasBear)revealBear();controls()
}
function overview(){
 if(camera.mode==='all')home();
 else{camera.overview();tracking=false;controls()}
}
function bear(value){
 hasBear=value;
 if(value){tracking=true;revealBear(true)}
 else{w.way=[];w.then=null;w.gone=0;flow=null}
 controls()
}
function setFocus(i){
 if(camera.focus===i){home();return}
 camera.look(i);tracking=false;flow=null;controls()
}
function zoom(factor,screen){
 if(camera.mode==='all'&&factor<=1)return;
 const followBear=!screen&&hasBear&&(tracking||camera.mode==='all');
 if(!screen){
   screen=[camera.w/2,camera.h/2];
 }
 const world=camera.toMap(...screen);
 camera.scaleAt(camera.mode==='all'?1:camera.zoom*factor,screen,world);
 tracking=followBear;
 if(followBear){
   const [x,y]=pos(),ax=camera.vw*.24,ay=camera.vh*.19;
   camera.aim(cap(camera.x,x-ax,x+ax),cap(camera.y,y-23-ay,y-23+ay));
 }
 controls()
}
function local(e){
 const rc=cn.getBoundingClientRect();
 return [(e.clientX-rc.left)*camera.w/rc.width,(e.clientY-rc.top)*camera.h/rc.height]
}
function seatAt(u,v){
 v-=SKY_H;let s=null,d=24;
 for(const candidate of w.meta.sitAnchors){
  const r=Math.hypot(candidate.cushion_u-u,(candidate.cushion_v-6-v)*.92);
  if(r<d){d=r;s=candidate}
 }
 return s
}
function walk(u,v,time){
 if(u<0||v<0||u>W||v>H)return;
 const seat=seatAt(u,v);
 if(seat&&w.seat===seat&&hasBear){w.up();tracking=true;flow=null;return}
 const dst=seat||(v>=SKY_H?w.under(u,v-SKY_H):null);
 if(!dst||!w.go(dst)){show();return}
 hasBear=true;camera.manual();
 if(!tracking)revealBear();
 tracking=true;
 flow={x:seat?seat.cushion_u:u,y:seat?seat.cushion_v+SKY_H:v,born:time};
 hideOnMove();controls()
}
function renderMap(d){
 const color=sky.paint(bg,6+minutes/60,now,hasBear?w:null,drift);
 stamp=color.clock.replace(':','');
 camera.paint(ctx,base);
 if(flow){
  const age=(d-flow.born)/620;
  if(age>=1){flow=null;return}
  const [x,y]=camera.toScreen(flow.x,flow.y);
  const radius=camera.scale*(8+age*8);
  ctx.save();ctx.globalAlpha=cap(1-age,0,1);
  ctx.beginPath();ctx.ellipse(x,y,radius,radius/2,0,0,Math.PI*2);
  ctx.lineWidth=4;ctx.strokeStyle='#6043616b';ctx.stroke();ctx.lineWidth=2;ctx.strokeStyle='#fff6ce';ctx.stroke();ctx.restore()
 }
}
function draw(d){
 const elapsed=previous===0?0:cap((d-previous)*.001,0,.2);previous=d;
 if(playing)minutes=(minutes+elapsed*15)%1440;
 if(!media.matches)now+=elapsed;
 const key=(a,b)=>+(keys.has(a)||keys.has(b));
 const dx=key('ArrowRight','KeyD')-key('ArrowLeft','KeyA'),dy=key('ArrowUp','KeyW')-key('ArrowDown','KeyS');
 const active=dx||dy||w.way.length||w.then;
 if(hasBear&&active){
  // Substeps keep the walker on a tread even on a slower display.
  const n=Math.max(1,Math.ceil(elapsed*30));
  for(let i=0;i<n;i++)w.step(elapsed/n,[dx,dy]);
  if(tracking&&contacts.size===0){
   if(camera.focus!==-1){camera.manual();controls()}
   const [x,y]=pos();
   camera.follow(x,y,elapsed)
  }
 }
 renderMap(d)
}
function tick(d){if(!previous||d-previous>=1000/34)draw(d);requestAnimationFrame(tick)}
function exportPNG(){
 const snapshot=document.createElement('canvas'),g=snapshot.getContext('2d');
 if(camera.mode==='all'){
   snapshot.width=base.width;snapshot.height=base.height;g.drawImage(base,0,0)
 }else{
   const k=Math.min(1.8,3840/Math.max(camera.w,camera.h));
   snapshot.width=Math.round(camera.w*k);snapshot.height=Math.round(camera.h*k);
   g.setTransform(snapshot.width/camera.w,0,0,snapshot.height/camera.h,0,0);
   camera.paint(g,base)
 }
 const name='Candy_Kingdom_Plaza_HD_'+stamp+'_20261230.png';
 snapshot.toBlob(b=>{
   if(!b){flash('無法儲存圖片');return}
   const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;a.click();
   setTimeout(()=>URL.revokeObjectURL(a.href),6000)
 },'image/png')
}
const isFull=()=>!!(document.fullscreenElement||document.webkitFullscreenElement);
function syncFull(){
 const inFull=isFull(),label=inFull?'離開全螢幕':'全螢幕';
 $('full').setAttribute('aria-label',label);$('full').title=label+'（F）';
 $('corners').setAttribute('d',inFull?'M3 9h6V3m6 0v6h6M3 15h6v6m6 0v-6h6':'M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6');
 resize()
}
async function fullscreen(){
 menu(false);
 try{
   if(isFull())await (document.exitFullscreen||document.webkitExitFullscreen).call(document);
   else await (park.requestFullscreen||park.webkitRequestFullscreen).call(park);
   syncFull()
 }catch(e){flash('可使用瀏覽器的全螢幕功能，電腦版可按 F11')}
}
document.addEventListener('fullscreenchange',syncFull);
document.addEventListener('webkitfullscreenchange',syncFull);
$('full').onclick=fullscreen;
$('more').onclick=()=>menu(tools.hidden);
$('walkIcon').getContext('2d').drawImage(w.sheet,64*2+16,8,32,32,0,0,32,32);
$('walk').onclick=()=>bear(!hasBear);
$('snow').onclick=()=>{drift=!drift;controls()};
$('plus').onclick=()=>zoom(1.25);$('minus').onclick=()=>zoom(.8);
$('reset').onclick=()=>{home();menu(false)};
$('all').onclick=()=>{overview();menu(false)};
$('save').onclick=()=>{exportPNG();menu(false)};
for(const [i,[name,x,y,width,height]] of SCENES.entries()){
 const b=document.createElement('button'),pic=document.createElement('canvas'),label=document.createElement('span');
 b.type='button';b.title=name+'（'+(i+1)+'）';b.setAttribute('aria-label','近看'+name);label.textContent=name;
 pic.width=pic.height=104;
 const g=pic.getContext('2d'),r=Math.min(width,height)*.82;
 g.imageSmoothingQuality='high';
 g.drawImage(S.lights.morning.still,(x-r/2)*DETAIL,(y-SKY_H-r/2)*DETAIL,r*DETAIL,r*DETAIL,0,0,104,104);
 b.append(pic,label);$('views').append(b);buttons.push(b);
 b.onclick=()=>{setFocus(i);menu(false)}
}
dock.addEventListener('pointermove',show);
dock.addEventListener('focusin',()=>{pinned=false;show()});
dock.addEventListener('focusout',()=>{if(tools.hidden)show()});
cn.addEventListener('contextmenu',e=>e.preventDefault());
let pinch=null;
function gesture(){
 const [a,b]=[...contacts.values()];
 const center=[(a.p[0]+b.p[0])/2,(a.p[1]+b.p[1])/2];
 return {center,r:Math.max(1,Math.hypot(a.p[0]-b.p[0],a.p[1]-b.p[1]))}
}
cn.addEventListener('pointerdown',e=>{
 if(e.button!==0||contacts.size>=2)return;
 cn.focus({preventScroll:true});
 if(!tools.hidden){menu(false);return}
 const p=local(e);
 if(e.pointerType==='touch'&&quiet&&p[0]>camera.w-111&&p[1]<67){pinned=false;show();return}
 if(e.pointerType==='touch'){pinned=false;show()}
 cn.setPointerCapture(e.pointerId);
 contacts.set(e.pointerId,{p,start:p,cx:camera.x,cy:camera.y,drag:false});
 if(contacts.size===2){
   const t=gesture();pinch={r:t.r,anchor:camera.toMap(...t.center),zoom:camera.zoom};
   for(let touch of contacts.values())touch.drag=true;
 }
});
cn.addEventListener('pointermove',e=>{
 const t=contacts.get(e.pointerId),p=local(e);
 if(!t){
  if(!contacts.size&&e.pointerType!=='touch'){
   if(p[0]>camera.w-125&&p[1]<81)pinned=false;
   if(!keys.size||p[0]>camera.w-125)show();
   cn.style.cursor=seatAt(...camera.toMap(...p))?'pointer':'grab'
  }
  return
 }
 t.p=p;
 if(pinch&&contacts.size===2){
  const q=gesture();tracking=false;
  camera.scaleAt(pinch.zoom*q.r/pinch.r,q.center,pinch.anchor);controls();fade();return
 }
 const dx=p[0]-t.start[0],dy=p[1]-t.start[1];
 if(Math.hypot(dx,dy)>5)t.drag=true;
 if(t.drag&&camera.mode!=='all'){
   cn.style.cursor='grabbing';tracking=false;fade();
   camera.pan(t.cx-dx/camera.scale,t.cy-dy/camera.scale);controls()
 }
});
function release(e,complete){
 const t=contacts.get(e.pointerId);if(!t)return;
 contacts.delete(e.pointerId);cn.style.cursor='grab';
 if(pinch){
  pinch=null;
  for(const q of contacts.values()){q.start=q.p;q.cx=camera.x;q.cy=camera.y;q.drag=true}
 }
 if(complete&&!t.drag)walk(...camera.toMap(...local(e)),performance.now())
}
cn.addEventListener('pointerup',e=>release(e,true));
cn.addEventListener('lostpointercapture',e=>release(e,false));
cn.addEventListener('pointercancel',e=>release(e,false));
cn.addEventListener('wheel',e=>{
 e.preventDefault();const delta=e.deltaY*(e.deltaMode===1?15:e.deltaMode===2?camera.h:1);
 zoom(Math.exp(cap(-delta*.0022,-.34,.34)),local(e));show()
},{passive:false});
const movement=['ArrowRight','ArrowLeft','ArrowUp','ArrowDown','KeyW','KeyA','KeyS','KeyD'];
addEventListener('keydown',e=>{
 if(e.ctrlKey||e.altKey||e.metaKey)return;
 const k=e.code;
 if(movement.includes(k)){
   e.preventDefault();keys.add(k);
   if(!hasBear)hasBear=true;
   if(!tracking)revealBear();
   tracking=true;hideOnMove();controls();return
 }
 if(e.repeat)return;
 if(k==='Space'&&e.target?.tagName==='BUTTON')return;
 if(k==='KeyF')fullscreen();
 else if(k==='KeyH'){
    menu(false);pinned=!pinned;
    if(pinned)fade();else show()
 }
 else if(k==='Escape'){if(!tools.hidden)menu(false);else home()}
 else if(k==='Home')home();
 else if(k==='Digit0'||k==='KeyO')overview();
 else if(/^Digit[1-5]$/.test(k))setFocus(Number(k.at(-1))-1);
 else if(k==='Equal'||k==='NumpadAdd')zoom(1.25);
 else if(k==='Minus'||k==='NumpadSubtract')zoom(.8);
 else if(k==='KeyB')bear(!hasBear);
 else if(k==='KeyN'){drift=!drift;controls()}
 else if(k==='KeyP')exportPNG();
 else if(k==='Space'){playing=!playing;flash(playing?'天色繼續變化':'天色已暫停')}
 else if(k==='KeyT'){
   const next=SKY_TIMES.map(h=>(dayKey(h)-6)*60).find(v=>v>minutes+.001)??0;
   minutes=next;playing=false;flash(SKY_NAMES[skyAt(6+minutes/60).phase]);
 }
 else return;
 e.preventDefault()
});
addEventListener('keyup',e=>keys.delete(e.code));
function clearKeys(){keys.clear();contacts.clear();pinch=null;previous=0}
addEventListener('blur',clearKeys);
document.addEventListener('visibilitychange',clearKeys);
addEventListener('resize',resize);
if(window.visualViewport)window.visualViewport.addEventListener('resize',resize);
if(typeof ResizeObserver!=='undefined')new ResizeObserver(resize).observe(park);
camera.home=true;resize();
$('loading').hidden=true;show();requestAnimationFrame(tick);
