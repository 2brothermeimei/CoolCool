// Draw only on whole screen pixels. Snow depth is shared between all three lighting setups.
function drawSnow(g,w,h,t,mood,power) {
 const wrap=(x,n)=>((x%n)+n)%n, d=power??(mood==='morning'?.76:1);
 const hash=(a,b)=>wrap(Math.sin(a*136.21+b*47.651)*23174.559,1);
 g.save()
 for(let i=0;i<254;i++){
  const r=hash(i,6),phase=hash(i,4)*6.28, k=i%4,period=[36,24,18,12][k],p=wrap(t/period+hash(i,2),1)
  let y=Math.floor(p*(h+18)-9);
  let x=Math.round(wrap(hash(i,3)*(w+34)+p*53+Math.sin(p*12.56637+phase)*8+Math.sin(t*Math.PI/6+phase)*4,w+34)-17);
  g.globalAlpha=(.38+.47*hash(i,7))*(.78+.22*Math.sin(t*Math.PI/3+phase))*d;
  g.fillStyle= r<.34?'#dce8ff':'#fff9ef';
  if(r>.909){g.fillRect(x-2,y,5,1);g.fillRect(x,y-2,1,5);g.fillStyle='#fff';g.fillRect(x-1,y-1,3,3)}
  else if(r>.58){g.fillRect(x,y,2,2)}
  else g.fillRect(x,y,1,1)
 }
 g.restore()
}
function drawWalker(g,w,mood,t){
 const pos=w.px(w.p);
 if(!w.seat){
  const x=Math.round(pos[0]),y=Math.round(pos[1]),d=w.depth[y*w.meta.width+x]/100-64;
  if(d<(w.p[0]-w.p[1])*Math.sqrt(.375)+w.p[2]*.5+.29){
   g.fillStyle='#50334c54';g.fillRect(x-10,y-2,21,3);g.fillRect(x-7,y-3,15,5)
  }
 }
 w.paint(g,mood);
 if(w.fraction<.48&&!w.seat){
   const x=Math.round(pos[0]),y=Math.round(pos[1]-23-2*Math.sin(t*3));
   g.fillStyle='#5d426bba';g.fillRect(x-3,y-7,7,15);g.fillRect(x-7,y-3,15,7);
   g.fillStyle='#fff0a8';g.fillRect(x-1,y-6,3,13);g.fillRect(x-6,y-1,13,3);g.fillRect(x-2,y-3,5,7);
   g.fillStyle='#fffde9';g.fillRect(x-1,y-2,3,5)
 }
}
