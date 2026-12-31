'use strict';
const { init,skyAt,SKY_TIMES }=require('./cycle.cjs'), assert=require('node:assert/strict');
(async()=>{
 const {w,ctx,sky}=await init(),spawn=[...w.p];
 let visits=0;
 function visit(dst,dt,tag){
   assert(w.go(dst),'Unreachable '+tag);
   let frames=0,far=0;
   while((w.way.length||w.then)&&frames++<Math.ceil(65/dt)){
     const prev=w.p;
     w.step(dt);
     far=Math.max(far,Math.abs(w.p[2]-prev[2]));
     assert(w.p.every(Number.isFinite),'Invalid coordinates');
   }
   assert(!w.way.length&&!w.then,'Motion stalled near '+tag+' '+JSON.stringify(w.p));
   if(dst.id)assert.equal(w.seat,dst);
   else{
     const q=w.ground.pos(w.ground.cell(dst,.8));
     assert(Math.hypot(q[0]-w.p[0],q[1]-w.p[1])<.14,'Missed '+tag)
   }
   assert(far<=w.meta.nav.maxStepDeltaM+.02,'Vertical discontinuity '+tag+' '+far);
   visits++;
 }
 for(const dt of [1/30,.048,1/60]){
  for(let [n,p] of Object.entries(w.meta.places)){
   visit(p,dt,n);
   if(dt===1/30){
    sky.paint(ctx,9,12,w,false);
    console.log(n,Math.round(w.fraction*100)+'% visible');
    assert(Number.isFinite(w.fraction));
   }
   visit(spawn,dt,'home from '+n)
  }
  assert.equal(w.meta.sitAnchors.length,6);
  for(const s of w.meta.sitAnchors){
   visit(s,dt,s.id);
   if(dt===1/30){
    sky.paint(ctx,20,12,w,false);
    console.log(s.id,Math.round(w.fraction*100)+'% visible');
    assert(w.fraction>.45)
   }
   w.up();assert.equal(w.seat,null);visit(spawn,dt,'home from '+s.id)
  }
 }
 let prev=skyAt(6);
 for(let n=0;n<=1440;n++){
  const s=skyAt(6+n/60);
  assert.equal(s.clock,[Math.floor((n+360)/60)%24,n%60].map(v=>String(v).padStart(2,'0')).join(':'));
  for(const field of ['top','base','river','tint'])s[field].forEach((a,i)=>assert(Math.abs(a-prev[field][i])<=3));
  assert(s.f>=0&&s.f<=1);prev=s
 }
 assert.deepEqual(prev,skyAt(6));
 assert.deepEqual(SKY_TIMES.map(h=>skyAt(h).nearest),[0,1,2,3,4,5]);
 console.log(visits,'walks and seat visits. 1440 clock intervals OK.')
})().catch(e=>{console.error(e.stack.slice(-720));process.exit(1)});
