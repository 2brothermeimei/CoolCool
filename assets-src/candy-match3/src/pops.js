/* ===== 跳出來的字：果凍字 + 奶油糖霜邊 =====
   Q彈！、好甜！、+340 這些。每個字從裡到外是：果凍糖果色 → 深莓細邊 → 奶油糖霜 → 深莓外框，
   自己帶著底色，後面是什麼糖果都看得清楚。要換字改 data.js 的 PRAISE 和 POP_TEXT，要換顏色改這裡。 */
const Pops={};
{
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
/* 每種果凍色：亮、中、暗 */
const JELLY=[['#ffa9c8','#ff5c94','#d0306f'],['#ffe680','#ffb52e','#e07d12'],['#a9f5d2','#3fcd98','#168a68'],['#e2c4ff','#ad7cf5','#7446c9'],['#aee8ff','#48b2f6','#1f75c9']];
const LINE='#5a1f4d', ICING='#fff7ea', ICING2='#ffc4d6', EDGE='#3b1536';
const clampTo=(v,a,b)=>Math.max(a,Math.min(b,v));
const hex=h=>[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)), mem=new Map();
const face=A=>`${A}px "Chiron Jelly","Fusion Pixel",sans-serif`, ruler=document.createElement('canvas').getContext('2d');
const advance=(ch,A)=>{ruler.font=face(A);return Math.ceil(ruler.measureText(ch).width)};
/* 一個字畫成三層小圖：外框、糖霜、果凍。分層疊起來，相鄰的字才會連成一整片糖霜 */
function glyph(ch,A,ink,icing,edge,col){
  const key=[ch,A,ink,icing,edge,col].join();if(mem.has(key))return mem.get(key);
  const pad=ink+icing+edge+2,font=face(A);
  const adv=advance(ch,A),w=adv+pad*2,h=Math.ceil(A*1.12)+pad*2;
  /* 字外擴 r 像素的形狀，只留實心像素 */
  const mask=r=>{const x=Object.assign(document.createElement('canvas'),{width:w,height:h}).getContext('2d',{willReadFrequently:true});x.font=font;x.textBaseline='alphabetic';x.lineJoin=x.lineCap='round';
    if(r){x.lineWidth=r*2;x.strokeText(ch,pad,pad+A*.93)}x.fillText(ch,pad,pad+A*.93);const d=x.getImageData(0,0,w,h).data,o=new Uint8Array(w*h);for(let i=0;i<o.length;i++)o[i]=d[i*4+3]>118;return o};
  const paint=f=>{const c=Object.assign(document.createElement('canvas'),{width:w,height:h}),x=c.getContext('2d'),im=x.createImageData(w,h);
    for(let y=0;y<h;y++)for(let q=0;q<w;q++){const v=f(q,y);if(v){const i=(y*w+q)*4,[r,g,b]=hex(v);im.data[i]=r;im.data[i+1]=g;im.data[i+2]=b;im.data[i+3]=255}}x.putImageData(im,0,0);return c.toDataURL()};
  const on=(o,x,y)=>x>=0&&y>=0&&x<w&&y<h&&o[y*w+x], F=mask(0),I=mask(ink),C=mask(ink+icing),E=mask(ink+icing+edge),[hi,mid,lo]=JELLY[col],top=pad+A*.06,mdl=pad+A*.52;
  const g={w,h,adv,pad,img:[
    paint((x,y)=>on(E,x,y)||on(E,x,y-1)||on(E,x,y-2)?EDGE:''),                                     /* 往下多兩格，像厚厚的軟糖 */
    paint((x,y)=>on(C,x,y)?(on(C,x,y+2)?ICING:ICING2):''),
    paint((x,y)=>{
      if(!on(F,x,y))return on(I,x,y)?LINE:'';
      const up=on(F,x,y-1),dn=on(F,x,y+1);
      if(!dn)return lo;                                                                             /* 下緣暗邊 */
      if(!up)return y<mdl?hi:mid;
      if(!on(F,x,y-2)&&y<mdl)return '#ffffff';                                                      /* 往內縮一格的反光，邊緣才顯得圓鼓鼓 */
      if(!on(F,x,y+2)&&y>mdl)return hi;                                                             /* 光穿過果凍，底部透亮 */
      return y<mdl+((x>>1)%3===1?1:0)?hi:mid})]};
  if(document.fonts.check(font,ch))mem.set(key,g);return g;   /* 字型還沒載好時不要記住 */
}
/* 布丁的晃法：掉下來壓扁，彈高，再左右搖，越搖越小。底部黏著不動，所以晃的是上半身。
   Q：晃多大，數字越大越 Q；第 i 個字往哪邊先倒會交錯，整排像波浪 */
const Q={big:1,small:.6}, SEC=1.35;
const wobble=(i,q,drop)=>Array.from({length:31},(_,n)=>{
  const t=n/30*SEC,hit=.13;let y=0,s,k=0,o=1;
  if(t<hit){const e=t/hit;y=-drop*(1-e*e);s=.22*e;o=Math.min(1,e*3)}
  else{const u=t-hit;s=-.46*q*Math.exp(-4.2*u)*Math.cos(u*21);k=13*q*Math.exp(-2.9*u)*Math.sin(u*15)*(i%2?-1:1);y=-Math.max(0,Math.sin(u*21-1.2))*Math.exp(-6*u)*drop*.16}
  return {offset:n/30,opacity:o,transform:`translateY(${y.toFixed(1)}px) skewX(${k.toFixed(2)}deg) scale(${(1-s*.72).toFixed(3)},${(1+s).toFixed(3)})`}});
/* kind：praise 大字、pt 分數。cx、cy 是中心；room 是最寬可以多寬；lv 是第幾連消，越高字越大 */
Pops.make=(kind,text,room,lv=0)=>{
  const big=kind==='praise',cjk=/[^\x00-\x7f]/.test(text),ink=big?2:1,icing=big?3:2,edge=2,gap=big?2:1,dpr=window.devicePixelRatio||1,rim=(ink+icing+edge)*2;
  const col=i=>big?(i+lv)%JELLY.length:0, lay=A=>[...text].map((c,i)=>c===' '?{adv:A*.3|0,sp:1}:glyph(c,A,ink,icing,edge,col(i)));
  /* want：字高（畫面像素）。k：一個圖上的像素放大幾倍，對齊螢幕的實際像素，邊緣才會俐落；太寬就把字縮小 */
  const want=big?clampTo(room*.17,44,80)*(1+Math.min(lv,6)*.045):cjk?36:30,base=big?34:cjk?24:18,k=Math.max(1,Math.round(want*dpr/base))/dpr;
  const span=A=>[...text].reduce((s,c)=>s+gap+(c===' '?A*.3|0:advance(c,A)),-gap)+rim;
  let A=Math.round(want/k);while(span(A)*k>room&&A>16)A--;
  const gs=lay(A),wide=span(A);
  const box=document.createElement('div');box.className='jp '+kind;box.setAttribute('aria-label',text);box.style.width=wide*k+'px';
  if(big){const s=document.createElement('i');s.className='shade';box.append(s)}
  let x=ink+icing+edge,n=0;const rows=[0,1,2].map(()=>[]);
  for(const g of gs){if(!g.sp){const moves=still?null:wobble(n,big?Q.big:Q.small,A*k*(big?.9:.45));g.img.forEach((src,r)=>{const e=new Image();e.src=src;e.alt='';e.style.cssText=`left:${(x-g.pad)*k}px;width:${g.w*k}px;height:${g.h*k}px;margin-top:${-g.h*k/2}px;`;if(moves)e.animate(moves,{duration:SEC*1000,delay:n*50,fill:'backwards'});rows[r].push(e)});n++}x+=g.adv+gap}
  rows.forEach(r=>box.append(...r));return {box,w:wide*k,h:A*1.3*k};
};
}
