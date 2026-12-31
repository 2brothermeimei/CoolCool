'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{createCanvas,loadImage,ImageData}=require('@napi-rs/canvas'),{kit}=require('./bundle.cjs');
const dir='../live/winter_plaza/';
function OffscreenCanvas(w,h){return createCanvas(w,h)}
async function createImageBitmap(obj){return loadImage(Buffer.from(await obj.arrayBuffer()))}
async function fetch(name){
 if(name.startsWith('data:'))return new Response(Buffer.from(name.split(',')[1],'base64'));
 return new Response(fs.readFileSync(name.startsWith('figure_')?'work/'+name:name.startsWith('shore_')?'work/upper/'+name:dir+name));
}
const src=kit+'\n'+['effects.js','daylight.js'].map(f=>fs.readFileSync(f,'utf8')).join('\n')+'\n;({Scene,Walker,skyAt,PlazaSky,SKY_H,SKY_W,FULL_H,SKY_TIMES})';
const game=eval(src);
const {Scene,Walker,skyAt,PlazaSky,SKY_H,SKY_W,FULL_H,SKY_TIMES}=game;
async function init(){
 const S=await Scene.load('');
 await Promise.all(['night','sunset','morning'].map(m=>S.light(m)));
 const sky=await PlazaSky.open(S);
 const cn=createCanvas(SKY_W*2,FULL_H*2),ctx=cn.getContext('2d');ctx.scale(2,2);
 const w=await Walker.load('walk/',{walk:'figure_walk.png',sit:'figure_sit.png'});
 return {S,sky,cn,ctx,w}
}
async function render(){
 const {S,sky,cn,ctx,w}=await init();
 let t0=performance.now();
 fs.mkdirSync('work/cycle',{recursive:true});
 for(let [i,h] of SKY_TIMES.entries()){
   const s=sky.paint(ctx,h,12+i*2.1,null,true)
   const time=s.clock.replace(':','');
   fs.writeFileSync('work/cycle/Candy_Kingdom_Plaza_HD_'+time+'_20261230.png',cn.toBuffer('image/png'));
   console.log(time,s.top,s.a,s.b,s.f.toFixed(2))
 }
 console.log('full map with',sky.sea.head.w,sky.sea.head.h,'water. time',performance.now()-t0);
 for(let h of [0,6,9,12,16,20,24,28,30]){
    const a=skyAt(h-.00001),b=skyAt(h+.00001);
    assert.deepEqual(a.top,b.top);
    assert.deepEqual(a.river,b.river)
 }
 sky.paint(ctx,6,13,w,true);
 let morning=cn.toBuffer('image/png');
 sky.paint(ctx,30,13,w,true);
 assert(morning.equals(cn.toBuffer('image/png')));
 console.log('06:00 equals next 06:00 at the same motion offset.');
}
if(require.main===module)render().catch(e=>{console.error(e);process.exit(1)})
module.exports={...game,init};
