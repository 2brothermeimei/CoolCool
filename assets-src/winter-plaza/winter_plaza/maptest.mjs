import {readFileSync} from 'node:fs'
import {inflateSync} from 'node:zlib'
import {Ground} from '../_kit/page/paths.js'
const w='../live/winter_plaza/walk/', M=JSON.parse(readFileSync(w+'walk_meta.json')),B=inflateSync(readFileSync(w+'nav.bin')),G=new Ground(M.nav,new Uint16Array(B.buffer,B.byteOffset,B.byteLength/2),M.links)
const start=[M.spawn.x,M.spawn.y,M.spawn.z];
let good=0
for(let [name,p] of Object.entries(M.places)){
 const t=G.cell(p,.4),a=G.path(start,p),b=G.path(p,start); console.log(name,t,a?.length,b?.length);
 if(t<0||!a?.length||!b?.length)throw Error(name);good+=2;
}
for(let s of M.sitAnchors){
 const p=[s.approach_x,s.approach_y,s.z];
 let cells=[]
 for (let lr of [0,1,-1]){
   let A=(s.look+lr*70)*Math.PI/180,v=G.cell([s.x+Math.cos(A)*.81,s.y+Math.sin(A)*.81,s.z],.43);
   if(v>=0&&G.path(p,G.pos(v))&&G.path(G.pos(v),p))cells.push(lr);
 }
 console.log(s.id,s.dirIdx,Math.round(s.cushion_u),Math.round(s.cushion_v),cells);
 if(!G.path(start,p)||!G.path(p,start)||!cells.includes(0)) throw Error(s.id);
 good+=2;
}
console.log('round trips',good/2)
