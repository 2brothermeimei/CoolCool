// An original 8-direction teddy bear. Each position is snapped to the 64px cell before drawing.
function teddySheet(sitting){
 const sheet=document.createElement('canvas');sheet.width=sitting?64:512;sheet.height=512;
 const paint=sheet.getContext('2d'), palette={edge:'#542e42',dark:'#975353',fawn:'#cd805e',bon:'#e9a76c',caramel:'#f1b677',light:'#ffdc99',ear:'#f59183',muzzle:'#ffe4b1',ruby:'#a6254a',scarf:'#ef495e',hi:'#ff9091',eye:'#391e32',cream:'#fff7d5',gold:'#ffcb56'};
 for(let d=0;d<8;d++)for(let k=0;k<(sitting?1:8);k++){
  paint.save();paint.translate(64*k+32,64*d);
  const c=Math.cos(d*Math.PI/4),s=Math.sin(d*Math.PI/4),back=c<-.25,side=Math.abs(s)>.86,ns=Math.sign(s)||1,
    walk=sitting?0:Math.cos(k*Math.PI/4),lift=sitting?0:Math.sin(k*Math.PI/4),b=sitting?44:50-Math.round(Math.abs(walk)*1.35),h=b-22;
  function line(x,y,w,v,m){paint.fillStyle=palette[m]||m;paint.fillRect(Math.round(x),Math.round(y),w,v)}
  function oval(x,y,w,v,m){
    x=Math.round(x);y=Math.round(y);
    for(let j=-v;j<=v;j++){let a=Math.floor(Math.sqrt(1-(j/(v+.3))**2)*(w+.25));line(x-a,y+j,2*a+1,1,m)}
  }
  function puff(x,y,w,v,col='bon',lit='light',outline='edge'){
   oval(x,y,w,v,outline);oval(x,y,w-1,v-1,'dark');
   oval(x,y-1,w-1,v-2,'fawn');oval(x-1,y-1,w-2,v-2,col);if(v>4) oval(x-Math.round(w*.36),y-Math.ceil(v*.54),Math.max(1,Math.floor(w*.41)),Math.max(1,Math.floor(v*.18)),lit);
  }
  const arm=(q)=>{let x=q*(side?4:9)+(sitting?2:2.5*q*walk)*s;
   puff(x,b-4+(sitting?-1:lift*q*c),4,5);};
  const toe=(q)=>{let x=(sitting?5*s+q*6*c:q*(5*c+(side&&k===2?1.8:3.5*walk)*s)),y=(sitting?b+2+2*c:b+4+q*walk*c*1.3-Math.max(0,q*lift)*2);
   puff(x,y,4,4);if(!back&&sitting){oval(x+s,y+1,2,2,'ear');line(x+s-1,y-1,2,1,'muzzle')}};
  if(!sitting){toe(1);toe(-1)}
  arm(-ns);
  puff(0,b-5,side?8:10,10);
  if(!back)oval(s*5,b-4,side?3:6,6,'muzzle');
  if(sitting){toe(-1);toe(1)}
  arm(ns);
  if(back||side)puff(-7*s,b-1,4,4,'light','cream');
  if(!back){line(-6*ns-2,b-11,6,12,'edge');line(-6*ns-1,b-10,4,10,'ruby');line(-6*ns,b-8,3,7,'scarf');line(-6*ns-1,b-3,4,1,'gold')}
  oval(0,b-12,11,5,'edge');oval(0,b-12,10,4,'ruby');oval(0,b-13,10,4,'scarf');line(-6,b-11,7,1,'hi');
  if(!back){oval(6*ns,b-10,2,2,'gold');line(6*ns,b-11,1,1,'cream')}
  for(const q of [-1,1]){
    const x=q*(side?5:10)-s*3,y=h-(side?9:8)-q*s;
    puff(x,y,5,5,'caramel','light');
    if(!back){oval(x+s,y+1,3,3,'dark');oval(x+s,y+1,2,2,'ear')}
  }
  const w=side?12:14;
  puff(0,h,w,12,'caramel','light');
  if(!back){
   let xx=Math.round(s*9),yy=h+4;
   if(side){puff(s*10,h+4,5,4,'muzzle','cream');oval(s*14,h+2,1,1,'eye')}
   else{oval(xx,yy,5,4,'muzzle');oval(xx,yy-1,2,1,'eye');line(xx,yy,1,2,'edge');line(xx-2,yy+2,2,1,'dark');line(xx+1,yy+2,2,1,'dark')}
   for(const q of [-1,1]){
    if(side && q!=ns)continue;
    const x=side?s*6:s*8+q*(Math.abs(s)>.5?5:7);
    oval(x,h+1,2,2,'eye');line(x-1,h,2,1,'cream');line(x,h+2,1,1,'dark');
    oval(x-(side?s*4:q),h+4,2,1,'ear');
   }
  }
  // Woolly cap with a soft white brim and a pompom
  let u=-4*ns;
  oval(u,h-11,8,5,'edge');oval(u,h-11,7,4,'ruby');oval(u-1,h-12,5,3,'scarf');
  oval(-1,h-9,10,3,'dark');oval(-1,h-9,9,2,'muzzle');line(-7,h-10,8,1,'cream');
  oval(u-6*ns,h-14,3,3,'edge');oval(u-6*ns,h-14,2,2,'cream');
  paint.restore();
 }
 return sheet;
}
