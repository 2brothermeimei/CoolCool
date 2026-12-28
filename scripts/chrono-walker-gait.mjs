// Bake a two-leg walk into the existing eight directional sequences. All
// coordinates are in the body sprite's local space (positive y points down).
// Sample the paws from idle and leave the coat, tail, grip and sword on top.
import {readFileSync} from "node:fs";
import {dirname, join} from "node:path";
import {crc32, deflateSync} from "node:zlib";
import {PNG} from "pngjs";

// Contact, loading, passing, push-off, heel up, recovery, reach, landing.
// Keep the two tracks half a cycle apart. The side view needs a longer stride
// than the foreshortened front view. The paw pivots at the ankle on takeoff.
const stride = [10, 4, -3, -9, -11, -6, 4, 11];
const roll   = [-9, 0, 5, 25, 48, 29, 1, -19];
const side   = [ 0, 0, 0,  0, -2, -4, -4, -2];
const front  = [ 0,-2,-4, -7, -7, -6, -4, -1];
const back   = [-7,-4,-2,  0, -1, -4, -7, -7];
const toeOut = [ 0, 0, 3,  8, 13, 11,  7,  3];

function pose(dir,frame,lane,sword) {
  // lane +1 is the character's left paw, on screen right when facing south.
  const angle=dir*Math.PI/4, dx=-Math.sin(angle), dy=Math.cos(angle);
  // The near arm starts forward in the west-facing bare strip and
  // backward in its sword counterpart. Plant the opposite leg.
  const leftFirst=dir===0 || dir===4 || (sword && dir===2);
  const phase=(frame+((lane>0)===leftFirst ? 0 : 4))%8;
  const depth=lane*-dx;
  const x=lane*7*dy + stride[phase]*dx;
  const y=side[phase]*(1-Math.abs(dy))+(dy>0?front:back)[phase]*Math.abs(dy);
  const pitch=roll[phase]*dx+lane*dy*toeOut[phase];
  return {x, y:y+Math.min(depth,0)*2, hip:lane*5.6*dy, depth, pitch};
}

function rig(sword,sample){
  // Texture coordinates for the cream paw on each kit's idle sheet.
  const paw=sample(sword ? 0 : 4);
  // The two existing palettes have separate indices for the same blue ramp.
  const colors=sword ? [254,245,222,191,171,161,146,133] : [254,250,242,217,189,175,170,153];
  function leg({x,y,hip,depth,pitch}){
    const rad=pitch*Math.PI/180,c=Math.cos(rad),s=Math.sin(rad);
    // Keep the bottom of the rolled toe inside the original four-pixel rim.
    const ankleY=y-Math.max(0,5*Math.abs(s)+3*c-3);
    const length=ankleY+14,run=x-hip;
    return (u,v)=>{
      const a=u-x,b=v-ankleY;
      const i=Math.floor(a*c+b*s),j=Math.floor(b*c-a*s);
      if(i>=-7 && i<7 && j>=-4 && j<4){
        const index=sword?paw(i-7,j):paw(9-i,j);
        if(index && (Math.abs(i+.5)<5.5 || Math.abs(j+.5)<2.5))return index;
      }
      // Project onto the hip-to-ankle segment. Shorten the visible trouser
      // leg on recovery and shade the far leg one palette step darker.
      if(b>0)return 0;
      const t=Math.max(0,Math.min(1,((u-hip)*run+(v+14)*length)/(run*run+length*length)));
      const r=Math.hypot(u-hip-t*run,v+14-t*length);
      const edge=6.7-.8*t-r;
      if(edge<0)return 0;
      const shade=1.35*edge-.55*t+(depth<0?-1:0);
      return colors[Math.max(0,Math.min(7,Math.round(shade)))];
    };
  }
  return (d,n)=>[-1,1].map(lane=>pose(d,n,lane,sword))
    .sort((a,b)=>b.depth-a.depth||b.y-a.y).map(leg);
}

// Lower edge of the coat, watch, tail and wrist in each view. Each pair
// [startX, y] sets a new hem height to the right of startX. The raised foot
// may pass behind these details but must never paint over them.
function hems(sword) {
  return [
    [[-16,-11],[4,sword?-9:-8],[14,-11]],
    [[-Infinity,-8],[-17,-11],[2,-8],[13,-9]],
    [[-Infinity,-10],[-12,-7],[-5,-10],[10,-8]],
    [[-Infinity,-9],[-12,sword?-7:-9],[-2,-10],[5,-6],[16,-8]],
    [[-Infinity,-12],[-6,-7],[6,-12]],
    [[-Infinity,-7],[-5,-11],[10,-9]],
    [[-Infinity,-9],[-11,-10],[5,sword?-8:-10]],
    [[-Infinity,-11],[-14,sword?-9:-11],[1,-11],[10,sword?-11:-10]],
  ];
}

function bake(sheet,atlas,sword,palette){
  const directions = sheet.actions.walk.dirs;
  if(directions.length!==8 || directions.some(seq=>seq.length!==8)){
    throw Error("Expected eight walking directions with eight poses each");
  }
  const sample=dir=>{
    const [[id]]=sheet.actions.idle.dirs[dir];
    const [x,y,,,ox,oy]=sheet.frames[id];
    return (u,v)=>atlas.data[((y+oy+v)*atlas.width+x+ox+u)*4];
  };
  const walk=rig(sword,sample), edges=hems(sword);
  for(const [d,seq] of directions.entries()){
    for(const [n,[id]] of seq.entries()){
      const [x,y,w,h,ox,oy]=sheet.frames[id];
      if(h-oy!==4 || ox<18 || w-ox<18)throw Error("Unexpected walk bounds at frame "+id);
      const [near,far]=walk(d,n);
      for(let v=-12;v<h-oy;v++)for(let u=-ox;u<w-ox;u++){
        const at=((y+oy+v)*atlas.width+x+ox+u)*4;
        // At the peak of the front swing, use the authored upturned sole.
        if(d===0 && ((n===2 && u<0) || (n===6 && u>0)))continue;
        const index=atlas.data[at];
        const edge=edges[d].findLast(([start])=>u>=start);
        if(index && (!edge || v<edge[1]))continue;
        // The tip can pass below the hem. Preserve the blue steel in place.
        if(sword && index){
          const [r,g,b]=palette.data.subarray(index*4,index*4+3);
          if(b>134 && b-r>48 && g>r+15)continue;
        }
        const ink=near(u+.5,v+.5)||far(u+.5,v+.5);
        atlas.data[at]=ink;
        atlas.data[at+3]=ink?255:0;
      }
    }
  }
  return atlas;
}

// pngjs writes RGBA by default. Keep the packed sheet indexed, just like the
// original build, without quantising any of the palette lookup values.
function indexedPNG({width,height,data}){
  function chunk(type, bytes){
    const out=Buffer.alloc(12+bytes.length);
    out.writeUInt32BE(bytes.length);
    out.write(type,4);
    bytes.copy(out,8);
    out.writeUInt32BE(crc32(out.subarray(4,-4)),out.length-4);
    return out;
  }
  const header=Buffer.alloc(13), colors=Buffer.alloc(256*3);
  header.writeUInt32BE(width);
  header.writeUInt32BE(height,4);
  header[8]=8; header[9]=3;
  for(let i=0;i<256;i++)colors[i*3]=i;
  const scan=Buffer.alloc(height*(width+1));
  for(let i=0;i<width*height;i++)scan[i+1+Math.floor(i/width)]=data[i*4];
  return Buffer.concat([
    Buffer.from("89504e470d0a1a0a","hex"),chunk("IHDR",header),chunk("PLTE",colors),
    chunk("tRNS",Buffer.from([0])),chunk("IDAT",deflateSync(scan,{level:9})),chunk("IEND",Buffer.alloc(0))
  ]);
}

const path=process.argv[2], sheet=JSON.parse(readFileSync(path));
const read=name=>PNG.sync.read(readFileSync(join(dirname(path),name)));
const posed=bake(sheet,read(sheet.image),!!sheet.actions.chrono_moon_cast,read(sheet.palette));
process.stdout.write(indexedPNG(posed));
