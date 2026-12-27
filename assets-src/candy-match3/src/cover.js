/* ===== 背景大圖：封面兩張、選關與關卡兩張，橫式和直式各一 =====
   想換圖：把 img/ 裡的圖換掉，再改下面的座標（w、h 是座標用的圖片尺寸）
   bunny：[底部中心 x, 底部 y, 半寬, 身高]，shape：兔兔的外框，只有框內會像果凍一樣彈 */
const COVERS={
  wide:{src:'img/cover-wide.webp',w:1672,h:941, bunny:[[345,895,165,450],[1310,897,200,565]],
    shape:['205,470 235,462 270,485 300,520 318,515 312,470 340,447 385,455 408,490 408,555 450,575 480,630 475,690 450,712 475,745 470,785 500,810 503,850 470,885 430,870 395,885 350,897 320,870 240,862 203,840 205,800 240,770 250,715 212,680 205,620 183,600 182,560 205,555 198,510',
      '1228,360 1265,333 1310,345 1330,400 1328,480 1345,480 1345,420 1375,350 1420,340 1456,370 1450,430 1410,505 1450,560 1455,610 1462,650 1440,680 1455,740 1505,790 1500,830 1430,865 1350,870 1340,895 1300,898 1265,880 1225,870 1190,887 1150,875 1132,835 1112,810 1130,770 1130,735 1155,710 1155,680 1180,650 1172,600 1180,550 1215,500 1230,480 1226,420']},
  tall:{src:'img/cover-tall.webp',w:941,h:1672,bunny:[[300,1157,142,388],[640,1157,168,483]],
    shape:['172,800 200,787 235,800 255,830 272,825 268,790 300,770 340,785 357,815 355,855 395,880 417,925 410,980 400,1005 417,1035 410,1068 438,1080 437,1115 405,1145 375,1130 345,1150 300,1157 275,1135 205,1125 170,1105 175,1070 205,1050 220,1010 185,975 175,915 158,885 160,860 178,850',
      '567,700 597,677 635,685 655,720 658,795 668,795 680,720 715,683 750,690 762,720 750,780 725,820 760,865 765,910 755,935 770,960 755,975 775,1030 805,1070 803,1100 750,1125 690,1130 680,1150 645,1160 605,1140 580,1130 545,1150 510,1145 492,1110 475,1085 490,1050 487,1010 510,990 525,950 540,935 525,890 535,840 570,805 570,760']},
  roomWide:{src:'img/room-wide.webp',w:2576,h:1449,bunny:[[1165,945,205,745],[1535,945,200,852]],
    shape:['970,280 1000,238 1050,240 1100,290 1120,325 1145,370 1130,270 1140,215 1185,200 1235,235 1262,310 1262,390 1320,440 1352,520 1350,580 1320,635 1345,720 1345,780 1370,825 1365,890 1330,935 1285,935 1230,920 1195,950 1145,940 1120,890 1010,850 975,810 975,770 1015,745 1045,690 1010,620 998,550 1005,500 960,455 955,400 990,390 970,330',
      '1388,180 1405,115 1455,93 1510,130 1528,200 1525,320 1545,320 1565,220 1610,140 1665,117 1715,145 1722,210 1700,290 1645,375 1685,450 1688,530 1680,570 1692,600 1670,660 1700,750 1735,800 1730,850 1660,890 1610,880 1590,930 1555,948 1510,935 1480,915 1410,935 1370,900 1372,820 1350,770 1355,710 1370,660 1355,610 1360,580 1352,500 1337,450 1350,390 1410,335 1390,260']},
  roomTall:{src:'img/room-tall.webp',w:1449,h:2576,bunny:[[560,1965,205,660],[935,1962,205,742]],
    shape:['362,1370 395,1335 440,1335 490,1375 515,1415 540,1450 530,1400 525,1345 550,1310 600,1310 640,1350 655,1410 655,1465 700,1495 740,1550 748,1610 735,1670 705,1715 735,1770 725,1810 760,1845 760,1900 735,1945 690,1955 650,1935 615,1965 565,1970 530,1945 440,1890 380,1870 375,1830 415,1790 435,1740 390,1680 378,1610 385,1575 345,1530 345,1490 375,1465 362,1420',
      '800,1260 835,1222 885,1225 925,1275 928,1420 945,1420 955,1330 990,1255 1040,1230 1090,1240 1105,1290 1090,1370 1045,1455 1085,1530 1090,1600 1080,1640 1098,1680 1075,1720 1110,1790 1145,1840 1135,1890 1050,1922 980,1910 960,1955 920,1965 880,1945 800,1945 760,1920 757,1850 735,1810 735,1760 755,1700 770,1670 748,1610 742,1540 765,1490 815,1445 798,1350']}
};
COVERS.roomPlay={...COVERS.roomWide,src:'img/room-play.webp'};
const Cover={k:'',dim:0,x:0,y:0,s:1,W:0,H:0,buns:[0,1].map(()=>({s:0,vs:0,l:0,vl:0})),tex:{}};
{
const lim=(v,m)=>m*Math.tanh(v/m),box=document.querySelector('#cover'),img=box.querySelector('img'),cv=box.querySelector('canvas');let gl=null,U={},ok=false;
const VS='attribute vec2 a;void main(){gl_Position=vec4(a,0.,1.);}';
const FS=`precision highp float;
uniform sampler2D tex,mask;uniform vec2 view,off,size;uniform float dpr,time,dim;uniform vec4 bun[2];uniform vec2 mv[2];
float hash(vec2 p){return fract(sin(dot(mod(p,97.),vec2(12.9898,78.233)))*43758.5453);}
/* 只推擠兔兔輪廓裡的畫面，輪廓外很快就不動，背景不會跟著歪 */
vec2 bounce(vec2 q,vec4 b,vec2 m,float w){
  vec2 p=vec2((q.x-b.x)/b.z,max(0.,(b.y-q.y)/b.w));
  return w*vec2((m.y*p.y*sqrt(p.y)-m.x*.5*p.x*smoothstep(0.,.15,p.y))*b.z,-m.x*p.y*b.w);
}
void main(){
  vec2 c=vec2(gl_FragCoord.x,view.y*dpr-gl_FragCoord.y)/dpr;
  vec2 q=(c-off)/size.x;
  vec2 asp=vec2(1.,size.y/size.x),src=q;
  /* 反覆逼近，找出這一點原本在圖上的位置，輪廓才不會缺角 */
  for(int i=0;i<5;i++){vec4 w=texture2D(mask,src/asp);src=q-bounce(src,bun[0],mv[0],w.r)-bounce(src,bun[1],mv[1],w.g);}
  q=src;
  vec3 col=texture2D(tex,q/asp).rgb;
  col=mix(col,vec3(.12,.09,.29),dim);  /* 關卡裡調暗，雪在這之後才畫，所以一樣亮 */
  /* 飄雪 */
  for(int i=0;i<3;i++){
    float f=float(i),cell=150.-f*34.;vec2 p=c/cell;p.y-=time*(.30-f*.05);p.x+=f*.37;
    vec2 id=floor(p);float r=hash(id+f*17.),r2=hash(id+31.+f*5.);
    vec2 at=vec2(.2+.6*r+.1*sin(time*.9+r*40.),.15+.7*r2),d=abs(floor((p-at)*cell/2.)*2.);float z=4.-f;
    if(r2>.25&&d.x<z&&d.y<z)col=mix(col,vec3(1.,.98,1.),.85-f*.2);
  }
  gl_FragColor=vec4(col,1.);
}`;
const setup=()=>{
  gl=cv.getContext('webgl',{alpha:false,antialias:false});if(!gl)return;
  const p=gl.createProgram();for(const [t,s] of [[gl.VERTEX_SHADER,VS],[gl.FRAGMENT_SHADER,FS]]){const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS)){console.warn(gl.getShaderInfoLog(o));gl=null;return}gl.attachShader(p,o)}
  gl.linkProgram(p);gl.useProgram(p);for(const n of ['tex','mask','view','off','size','dpr','time','dim','bun','mv'])U[n]=gl.getUniformLocation(p,n);
  gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.bindAttribLocation(p,0,'a');gl.vertexAttribPointer(gl.getAttribLocation(p,'a'),2,gl.FLOAT,false,0,0);
};
/* 圖片先直接顯示；貼圖準備好之後才換成會動的畫面 */
const load=Cover.load=async k=>{
  if(!gl||Cover.tex[k])return;Cover.tex[k]='wait';
  const up=src=>{const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGB,gl.RGB,gl.UNSIGNED_BYTE,src);
    for(const [a,v] of [['MIN_FILTER','LINEAR'],['MAG_FILTER','LINEAR'],['WRAP_S','CLAMP_TO_EDGE'],['WRAP_T','CLAMP_TO_EDGE']])gl.texParameteri(gl.TEXTURE_2D,gl['TEXTURE_'+a],gl[v]);return t};
  try{const c=COVERS[k],b=await createImageBitmap(await(await fetch(c.src)).blob()),m=document.createElement('canvas'),x=m.getContext('2d');
    /* 兔兔遮罩：紅色是 Iris、綠色是 Rem，邊緣 56 像素內漸漸變淡 */
    m.width=c.w>>2;m.height=c.h>>2;x.fillRect(0,0,m.width,m.height);x.scale(.25,.25);x.lineJoin='round';x.globalCompositeOperation='lighten';
    c.shape.forEach((s,i)=>{const p=new Path2D('M'+s.replace(/ /g,'L')+'Z'),col=v=>{const n=Math.round(255*v);return i?`rgb(0,${n},0)`:`rgb(${n},0,0)`};const f=Math.max(c.w,c.h)/1672;for(let e=56;e>0;e-=2){x.strokeStyle=col(1-e/58);x.lineWidth=e*2*f;x.stroke(p)}x.fillStyle=col(1);x.fill(p)});
    Cover.tex[k]=[up(b),up(m)]}
  catch(e){console.warn('封面動畫沒有載入，改用靜態圖',e)}
};
cv.addEventListener('webglcontextlost',()=>{gl=null;cv.hidden=true});
try{setup()}catch(e){gl=null}
/* 把第 k 張圖鋪滿畫面。place(iw,ih,s) 回傳想要的左上角位置，會自動修正到不露邊；dim＝整片蓋上多深的紫色 */
Cover.view=(k,W,H,place,{dim=0,dpr=2,still=0}={})=>{
  const c=COVERS[k],s=Math.max(W/c.w,H/c.h),iw=c.w*s,ih=c.h*s,[px,py]=place(iw,ih,s),x=Math.min(0,Math.max(W-iw,px)),y=Math.min(0,Math.max(H-ih,py));
  if(Cover.k!==k){Cover.k=k;img.src=c.src;load(k)}
  if(still)for(const b of Cover.buns)b.s=b.vs=b.l=b.vl=0;
  Object.assign(Cover,{x,y,s,W,H,dim,dpr:Math.min(window.devicePixelRatio||1,dpr)});Object.assign(img.style,{left:x+'px',top:y+'px',width:iw+'px',height:ih+'px'});
  cv.width=Math.round(W*Cover.dpr);cv.height=Math.round(H*Cover.dpr);box.style.setProperty('--dim',dim);Cover.draw(Cover.t||0);
  return {X:v=>x+v*s,Y:v=>y+v*s,s};
};
Cover.step=h=>{for(const b of Cover.buns){b.vs+=(-220*b.s-5.5*b.vs)*h;b.s+=b.vs*h;b.vl+=(-150*b.l-4.5*b.vl)*h;b.l+=b.vl*h}};
Cover.beat=n=>{const b=Cover.buns[n%2];b.vs-=.36;b.vl+=n%4<2?.18:-.18};
Cover.at=(px,py)=>{const c=COVERS[Cover.k],x=(px-Cover.x)/Cover.s,y=(py-Cover.y)/Cover.s;return c.bunny.findIndex(b=>Math.hypot((x-b[0])/b[2],(y-(b[1]-b[3]/2))/(b[3]/2))<1)};
Cover.poke=(i,px)=>{const b=Cover.buns[i],c=COVERS[Cover.k].bunny[i];b.vs=-1.05;b.vl+=((px-Cover.x)/Cover.s<c[0]?1:-1)*.85};
Cover.draw=t=>{
  Cover.t=t;const T=Cover.tex[Cover.k],c=COVERS[Cover.k];ok=!!gl&&Array.isArray(T);cv.hidden=!ok;box.classList.toggle('live',ok);if(!ok)return;
  gl.viewport(0,0,cv.width,cv.height);gl.uniform1i(U.mask,1);gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,T[1]);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,T[0]);gl.uniform1f(U.dpr,Cover.dpr);gl.uniform1f(U.dim,Cover.dim);gl.uniform1f(U.time,t%3000);gl.uniform2f(U.view,Cover.W,cv.height/Cover.dpr);gl.uniform2f(U.off,Cover.x,Cover.y);gl.uniform2f(U.size,c.w*Cover.s,c.h*Cover.s);
  gl.uniform4fv(U.bun,c.bunny.flat().map(v=>v/c.w));gl.uniform2fv(U.mv,Cover.buns.flatMap(b=>[lim(b.s,.06),lim(b.l,.09)]));gl.drawArrays(gl.TRIANGLES,0,3);
};
}
