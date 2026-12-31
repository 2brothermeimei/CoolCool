const fs=require('node:fs'),path=require('path');
const dir='../live/winter_plaza/', file=f=>fs.readFileSync(f,'utf8');
function wrap(src,list,edits=[]){
 let code=file('../_kit/page/'+src+'.js').replace(/^import .*$/gm,'').replace(/^export /gm,'');
 for(const [a,b] of edits)code=code.replaceAll(a,b);
 return 'const {'+list+'}=(()=>{\n'+code+'\nreturn {'+list+'};})();\n';
}
const kit=wrap('water','Water')+wrap('paths','Ground,unpack')+wrap('scene','Scene', [['still_${mood}.webp','detail_${mood}.png'],['g.drawImage(L.still, 0, 0);','g.drawImage(L.still, 0, 0, this.w, this.h);']])+
 wrap('walk','Walker',[
 ['SPEED = 2.6','SPEED = 3.0'],
 ['this.way = way.slice(1);','this.way = way.slice(1);'],
 ['if (this.seat) this.up();\n    const seat = to.id','if (!to) return false;\n    if (this.seat) this.up();\n    const seat = to.id'],
 ['const im = c.getImageData','const im = c.getImageData'],
 ['a[k] *= r1; a[k + 1] *= g1; a[k + 2] *= b1;', 'a[k] *= .38+.62*r1; a[k+1] *= .38+.62*g1; a[k+2] *= .38+.62*b1;'],
 ['im.data, [r1', 'im.data, [r1'],
 ['if (d && d / 100 - 64 > own + (root - y) * .5 / (32 * S34) + (s ? .22 : .14)) a[k + 3] = 0;', 'if (d && d / 100 - 64 > own + (root - y) * .5 / (32 * S34) + (s ? .22 : .14)){ a[k+3] = 0; hidden++; } else visible++;'],
 ['for (let y = 0; y < 64;', 'let hidden=0,visible=0;for (let y = 0; y < 64;'],
 ['c.putImageData(im, 0, 0);','this.fraction=visible/(visible+hidden);c.putImageData(im, 0, 0);'],
 ['STEP = .285','STEP = .296']
 ]);
module.exports={kit}
if(require.main===module){
 const data={};
 for(const m of ['night','morning','sunset']){
   const name='shore_'+m+'.png';
   data[name]=fs.readFileSync('work/upper/'+name).toString('base64')
 }
 for(let src of ['scene.json',...['night','morning','sunset'].flatMap(m=>['detail_'+m+'.png',...fs.readdirSync(dir).filter(n=>n.startsWith('move_'+m+'_'))]), ...fs.readdirSync(dir+'walk').map(n=>'walk/'+n), 'figure_sit.png','figure_walk.png']){
   const name=src.startsWith('figure_')?'work/'+src:dir+src;
   data[src]=fs.readFileSync(name).toString('base64')
 }
 const glue=`
const ASSETS=${JSON.stringify(data)};
async function fetch(path){
 const embedded=path.startsWith('data:');
 const bytes=embedded?path.slice(path.indexOf(',')+1):ASSETS[path];
 if(!bytes)throw Error('Missing asset '+path);
 const raw=atob(bytes),a=new Uint8Array(raw.length);
 for(let i=0;i<a.length;i++)a[i]=raw.charCodeAt(i);
 return new Response(a,{headers:{'Content-Type':embedded?'image/png':path.endsWith('.webp')?'image/webp':path.endsWith('.png')?'image/png':path.endsWith('.json')?'application/json':'application/octet-stream'}});
}
`;
 const copyright='/*\n'+file('../LICENSE')+'\n*/\n'
 const body=copyright+glue+kit+file('effects.js')+file('daylight.js')+file('view.js')+file('plaza.js')
 const html=file('screen.html').replace('/*BOOT*/',()=>body)
 fs.mkdirSync('../../finished',{recursive:true})
 fs.writeFileSync('../../finished/Candy_Kingdom_Plaza_HD_20261230.html',html)
 console.log('Page',Math.round(html.length/1024),'KiB')
}
