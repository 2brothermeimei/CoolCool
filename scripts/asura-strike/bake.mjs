// Bakes the approved asura_strike renderer into raw atlases: node bake.mjs OUTPUT_DIR
// Then: python3 pack.py OUTPUT_DIR WEBP_DIR. If the art changes, copy meta.json into ATLAS in standalone-asura-strike-vfx.js.
import {writeFileSync} from 'fs';import * as m from './renderer.mjs';
const OUT=process.argv[2]+'/';
const W=1280,H=1200,OX=640,OY=690,FPS=30;
const o={...m.meta.options,flip:false,reach:162,targetY:0};const S=m.state(o);S.ang=0;
const f=m.createFrame(W,H),p=new m.Painter(f);
const frames=[];
function grab(layer,i,t,px,py,draw){m.clearFrame(f);p.reset();p.place(OX,OY);draw(m.envelopes(t));
 for(const kind of ['color','light']){const A=f[kind];let x0=W,y0=H,x1=-1,y1=-1;for(let y=0;y<H;y++)for(let x=0;x<W;x++)if(A[y*W+x]){if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y}
  if(x1<0)continue;const w=x1-x0+1,h=y1-y0+1,d=new Uint32Array(w*h);for(let y=0;y<h;y++)d.set(A.subarray((y0+y)*W+x0,(y0+y)*W+x0+w),y*w);
  frames.push({layer,kind,i,w,h,x:x0-OX-px,y:y0-OY-py,d});}}
const N=36;
for(let i=0;i<N;i++){const t=(i+.5)/FPS;
 if(t<.2)grab('charge',i,t,S.cx,S.cy,e=>m.drawCharge(p,S,e));
 if(t>=.2&&t<.36)grab('flash',i,t,S.fx,S.fy,e=>m.drawFlash(p,S,e));
 if(t>=.3){grab('ground',i,t,0,0,e=>{m.drawFissures(p,S,e);if(e.debris>0)for(const r of S.clods)m.drawRock(p,S.ground,r,e.debris,e)});
 grab('blast',i,t,S.fx,S.fy,e=>{m.drawDebris(p,S,e,false);for(let k=0;k<6;k++)m.drawRing(p,S,k,e,false);m.drawCone(p,S,e);for(let k=0;k<6;k++)m.drawRing(p,S,k,e,true);m.drawDebris(p,S,e,true)});}}
const meta={fps:FPS,frames:N,duration:1.2,color:{},light:{}};
for(const kind of ['color','light']){const L=frames.filter(q=>q.kind==kind).sort((a,b)=>b.h-a.h);
 let best;for(let AW=1024;AW<=4096;AW+=64){let x=0,y=0,rh=0;const pos=[];let ok=1;for(const q of L){if(q.w+2>AW){ok=0;break}if(x+q.w+2>AW){x=0;y+=rh;rh=0}pos.push([x+1,y+1]);x+=q.w+2;rh=Math.max(rh,q.h+2)}const AH=y+rh;if(ok&&AH<=4096&&(!best||AW*AH<best.AW*best.AH))best={AW,AH,pos}}
 const A=new Uint32Array(best.AW*best.AH);L.forEach((q,n)=>{const [x,y]=best.pos[n];for(let r=0;r<q.h;r++)A.set(q.d.subarray(r*q.w,(r+1)*q.w),(y+r)*best.AW+x);((meta[kind][q.layer]??={})[q.i])=[x,y,q.w,q.h,q.x,q.y]});
 meta[kind].size=[best.AW,best.AH];writeFileSync(OUT+kind+'.rgba',Buffer.from(A.buffer));console.log(kind,best.AW,best.AH,(best.AW*best.AH*4/1e6).toFixed(1)+'MB',L.length)}
writeFileSync(OUT+'meta.json',JSON.stringify(meta));
