/* Map coordinates stay in the original 1088 × 1008 frame. The onscreen viewport
   is a moving window in that frame. One scale is used for both axes. */
class ParkCamera {
 constructor(width,height){
   this.width=width;this.height=height;this.x=width/2;this.y=height/2;
   this.mode='walk';this.zoom=1;this.focus=-1;
 }
 resize(w,h){
   const starting=this.mode==='walk' && this.home;
   this.w=Math.max(1,w);this.h=Math.max(1,h);
   this.cover=Math.max(this.w/this.width,this.h/this.height);
   this.contain=Math.min(this.w/this.width,this.h/this.height);
   if(starting)this.reset();
   else if(this.focus>=0)this.look(this.focus);
   else this.clamp()
 }
 get scale(){return this.mode==='all'?this.contain:this.cover*this.zoom}
 get vw(){return this.w/this.scale}
 get vh(){return this.h/this.scale}
 clamp(){
   const border=(value,extent,field)=>extent>=field?field/2:Math.max(extent/2,Math.min(field-extent/2,value));
   this.x=border(this.x,this.vw,this.width);
   this.y=border(this.y,this.vh,this.height)
 }
 reset(){
   this.mode='walk';this.home=true;this.focus=-1;this.zoom=1;this.x=this.width/2;
   // Keep the crown, the entrance steps and the starting tile in the view together.
   this.y=Math.max(587,Math.min(648,587+(this.vh-508)*.48));
   this.clamp()
 }
 overview(){
   this.focus=-1;this.home=false;this.mode='all';this.zoom=1;this.clamp()
 }
 manual(){this.focus=-1;this.home=false}
 aim(x,y){this.x=x;this.y=y;this.clamp()}
 toMap(px,py){return [this.x+(px-this.w/2)/this.scale,this.y+(py-this.h/2)/this.scale]}
 toScreen(x,y){return [this.w/2+(x-this.x)*this.scale,this.h/2+(y-this.y)*this.scale]}
 scaleAt(n,screen,world){
   this.manual();this.mode='walk';this.zoom=Math.max(1,Math.min(5,n));
   if(screen&&world){
     this.aim(world[0]-(screen[0]-this.w/2)/this.scale,world[1]-(screen[1]-this.h/2)/this.scale)
   }else this.clamp()
 }
 pan(x,y){if(this.mode==='all')return;this.manual();this.aim(x,y)}
 follow(x,y,dt){
   if(this.mode==='all')return;
   this.manual();
   const keep=(value,max)=>Math.max(-max,Math.min(max,value));
   // Leave room for both the feet and the head of the character.
   const dx=x-this.x,dy=y-24-this.y;
   const step=1-Math.exp(-10*dt);
   const goX=(dx-keep(dx,this.vw*.214))*step;
   const goY=(dy-keep(dy,this.vh*.215))*step;
   this.aim(this.x+goX,this.y+goY)
 }
 look(index){
   const entry=SCENES[index];
   if(!entry)return;
   const [,x,y,w,h]=entry;
   this.mode='walk';this.home=false;this.focus=index;
   this.zoom=Math.max(1,Math.min(5,Math.min(this.w/w,this.h/h)/this.cover));
   this.aim(x,y)
 }
 paint(g,image){
   const scale=this.scale,ox=this.x-this.vw/2,oy=this.y-this.vh/2;
   const left=Math.max(0,ox),top=Math.max(0,oy);
   const right=Math.min(this.width,ox+this.vw),bottom=Math.min(this.height,oy+this.vh);
   const iw=image.width/this.width,ih=image.height/this.height;
   if(this.mode==='all'){
     const gl=g.createLinearGradient(0,0,0,this.h);
     gl.addColorStop(0,'#2e3152');gl.addColorStop(1,'#171e38');g.fillStyle=gl;g.fillRect(0,0,this.w,this.h)
   }
   const dx=this.mode==='all'?(left-ox)*scale:0,dy=this.mode==='all'?(top-oy)*scale:0;
   const dw=this.mode==='all'?this.width*scale:this.w,dh=this.mode==='all'?this.height*scale:this.h;
   g.imageSmoothingEnabled=scale<iw;
   if(g.imageSmoothingEnabled)g.imageSmoothingQuality='high';
   g.drawImage(image,left*iw,top*ih,(right-left)*iw,(bottom-top)*ih,dx,dy,dw,dh)
 }
}
const SCENES=[
 ['市議廳',310,490,281,321],
 ['聖誕樹',544,548,339,452],
 ['教堂',785,489,282,322],
 ['果樹',125,464,249,257],
 ['餅乾橋',829,904,243,213]
];
