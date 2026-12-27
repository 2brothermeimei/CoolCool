// Bake the right arm and the sword together before atlas quantisation.
// Landmarks are in the 4x review view: feet at (200,160), y positive down.
// All rotations are rigid. Use the original sheets for the other limbs.
import { readFileSync } from "node:fs";
import { PNG } from "pngjs";

const pixels = 4;
const rad = Math.PI / 180;
const mid = [200,160];

// Shoulder, grip, hand/weapon silhouette and jacket edge behind the sleeve.
// One local drawing per direction keeps the blade length fixed through a step.
// The grip moves about the shoulder, with a smaller independent wrist pitch.
const arms = {
  s: {
    shoulder: [151,32], grip: [133,66], swing: 15, pitch: 15, phase: 0, cloth: [169,56],
    cut: [0,38,126,38,136,32,146,30,162,39,163,48,150,71,143,84,144,103,72,160,0,160],
    coat: [161,34,149,45,145,61,144,84,151,93,164,94],
  },
  sw: {
    shoulder: [153,37], grip: [137,77], swing: 18, pitch: 12, phase: 4, cloth: [170,56],
    cut: [0,40,131,40,149,33,162,38,155,71,148,89,141,116,109,121,74,160,0,160],
    coat: [161,37,153,51,150,80,152,91,157,95],
  },
  n: {
    shoulder: [247,33], grip: [268,74], swing: -15, pitch: -10, phase: 0, cloth: [233,56],
    cut: [235,32,278,17,400,17,400,160,330,160,270,109,254,95,241,81,241,65,246,60],
    coat: [232,32,252,42,259,57,260,79,252,89,243,93,235,93],
  },
  ne: {
    shoulder: [224,39], grip: [236,78], swing: -20, pitch: -13, phase: 4, cloth: [207,56],
    cut: [197,62,211,62,206,44,222,36,248,23,262,20,400,20,400,160,330,160,240,119,232,98,217,89,197,82],
    coat: [198,35,233,34,240,62,235,90,225,94,197,94],
  },
};

// Inverse sampling leaves no holes in the rotated blade.
function rotation([a,b], degrees, [u,v] = [a,b]) {
  const cos = Math.cos(degrees*rad), sin = Math.sin(degrees*rad);
  return (x,y) => [u+(x-a)*cos-(y-b)*sin, v+(x-a)*sin+(y-b)*cos];
}
function inside(poly,x,y) {
  let hit = false;
  for (let a = 0,b=poly.length-2;a<poly.length;b=a,a+=2) {
    const ya = poly[a+1], yb=poly[b+1];
    if ((ya>y)!==(yb>y) && x<(poly[b]-poly[a])*(y-ya)/(yb-ya)+poly[a]) hit=!hit;
  }
  return hit;
}
function cycle(frame,peak) {
  return (1+Math.cos((frame-peak)*Math.PI/4))/2;
}
function armMotion(key,n,ref) {
  const {shoulder,grip,pitch,swing,phase,cut,coat,cloth}=arms[key];
  const lining = ref(...cloth);
  const step = cycle(n,phase);
  const angle = step*swing;
  const target = rotation(shoulder,angle)(...grip);
  const turn = pitch*(0.8*step+0.2*cycle(n,phase+1));
  const local = rotation(target,-turn,grip);
  return (x,y,old) => {
    // Full weapon, pommel and gripping paw share the same local coordinates.
    const [u,v]=local(x,y);
    // On the SW reference the raised foot passes just below the guard.
    const boot = key === "sw" && u > 120 && v > 111 - 0.9*(u-130);
    if (!boot && inside(cut,u,v)) {
      const ink = ref(u,v);
      if (ink) return ink;
    }
    if (!inside(cut,x,y)) return old;
    if (!inside(coat,x,y)) return 0;
    return lining;
  };
}

// The far hand is hidden. Both exposed parts rotate about the same pivot,
// then the near leg, the watch and the free arm occlude them.
function farSide(key, n, ref) {
  const back = key === "nw";
  const step = cycle(n, 4);
  const turn = (back ? 10 : 16) * (0.8 * step + 0.2 * cycle(n, 5));
  const pivot = back ? [200,76] : [162,77];
  const mount = back ? [200 - 6*step,76 - 5*step] : [162 - 15*step,77 + 4*step];
  const blade = back ? [84,113,146,82,146,101,117,116,84,119]
                     : [36,117,119,76,131,56,145,54,150,99,106,116,51,140,36,140];
  const local = rotation(mount,-turn,pivot);
  const star = [271,36,300,36,300,61,276,61,271,54];
  return (x,y,old) => {
    if (y < 24 || (!back && x > 170)) return old;
    const exposed = back ? x < 150 && y > 76 && y < 124 && y < 178 - 0.48*x
                         : x < (y < 68 ? 143 : 150) && y > 54 && y < 140 && y < 173 - 0.48*x;
    if (old && !exposed && !(back && inside(star,x,y))) return old;
    const [u,v] = local(x,y);
    // Continue the obscured end underneath the coat when the arm reaches forward.
    if (back && u >= 135 && u < 179 && Math.abs(v - 99 + (u - 135)*0.44) < 8) {
      const offset = (u-135)%12;
      return ref(123 + offset, v + (u-123-offset)*0.44);
    }
    if (inside(blade,u,v) || (back && inside(star,u,v))) return ref(u,v);
    if (!back && u >= 146 && u < 176 && Math.abs(v-84+(u-144)*0.4) < 4) return ref(137,87);
    return 0;
  };
}

// The two near-side drawings already include a wrist swing. Bind one blade
// per view to the blue guard gem in each pose, keeping the original grip.
const guards = {
  e:  [[229,91],[233,86],[234,87],[246,83],[249,81],[233,84],[230,86],[226,91]],
  se: [[162,86],[182,94],[190,90],[196,82],[225,70],[203,86],[179,85],[158,81]]
};

function bladeSpan(sample, gx, gy, slope) {
  const rows = [];
  for (let x = gx+10; x < 400; x++) {
    const axis = gy + 4 + (x-gx)*slope;
    let top = Infinity, bottom = -Infinity;
    for (let y = Math.floor(axis)-24; y < axis+23; y++) {
      const ink = sample(x,y);
      const r = ink & 255, g = (ink >>> 8) & 255, b = (ink >>> 16) & 255;
      if (b > r+48 && g > r+15 && b > 134) {
        top = Math.min(top,y);
        bottom = y;
      }
    }
    rows[x] = [top-2,bottom+2];
  }
  return rows;
}

function nearSide(key,n,ref,sample) {
  const [ax,ay] = guards[key][0], [gx,gy] = guards[key][n];
  const side = key === "e";
  const degrees = (side ? -10 : -4) * cycle(n,4);
  const slope = side ? 0.53 : 0.28;
  const blade = bladeSpan(ref,ax,ay,slope);
  const local = rotation([gx,gy],-degrees,[ax,ay]);
  const previous = bladeSpan(sample,gx,gy,slope);
  return (x,y,old) => {
    if (x < gx+17 || y < gy-10) return old;
    const [u,v] = local(x,y);
    const edge = blade[Math.round(u)];
    if (edge && edge[0] <= v && v <= edge[1]) {
      const ink = ref(u,v);
      if (ink) return ink;
    }
    if (!old) return 0;
    if (x > (side ? 260 : 300)) return 0;
    const span = previous[Math.round(x)];
    if (!span || y < span[0] || y > span[1]) return old;
    // Only a narrow strip of the original trousers is uncovered at the guard.
    return sample(x,span[1]+1);
  };
}

// Input is an artist's 4x2 strip. Recenter every cell on its measured body
// anchor before posing so an extended blade cannot spill into the next cell.
function bake(file,key,pitch,centers) {
  const {width,height,data}=PNG.sync.read(readFileSync(file));
  if (centers.length !== 8 || ![...Object.keys(arms), ...Object.keys(guards), "w", "nw"].includes(key)) {
    throw Error("Unexpected sword walk strip " + key);
  }
  const raw = new Uint32Array(data.buffer,data.byteOffset,data.byteLength/4);
  const scale = pitch/(74*pixels), size=pitch*2;
  const sheet = new PNG({width:size*4,height:size*2});
  const out = new Uint32Array(sheet.data.buffer,sheet.data.byteOffset,sheet.data.byteLength/4);
  const pose = centers.map((center,n) => {
    const col = n%4, row=n>>2;
    const x0=Math.floor(col*width/4), x1=Math.floor((col+1)*width/4);
    const y0=Math.floor(row*height/2), y1=Math.floor((row+1)*height/2);
    let foot = 0, top=y1, left=x1, right=0;
    for (let y = y0; y<y1; y++) {
      for (let x = x0; x<x1; x++) {
        if (data[(y*width+x)*4+3] < 128) continue;
        top = Math.min(top,y);
        foot = y+1;
        left = Math.min(left,x);
        right = Math.max(right,x+1);
      }
    }
    if (!foot || Math.min(left-x0,top-y0,x1-right,y1-foot) < 2 || foot-top > pitch+60) {
      throw Error("Missing or clipped sword walk pose " + key + " " + (n+1));
    }
    return (x,y) => {
      const i = x0+center+Math.floor((x-mid[0])*scale), j=foot+Math.floor((y-mid[1])*scale);
      if (i<x0||i>=x1||j<y0||j>=y1||data[(j*width+i)*4+3]<110) return 0;
      return raw[j*width+i];
    };
  });
  const bind = arms[key] ? armMotion : guards[key] ? nearSide : farSide;
  for (let n = 0;n<8;n++) {
    const sample = pose[n];
    const move = bind(key,n,pose[0],sample);
    for (let j = -pitch-60;j<10;j++) {
      for (let i = -pitch;i<pitch;i++) {
        const x = mid[0]+(i+.5)/scale, y=mid[1]+(j+.5)/scale;
        const current = sample(x,y);
        const ink = y>0 ? move(x,y,current) : current;
        if (!ink) continue;
        const col = (n%4)*size+pitch+i, row=(n>>2)*size+pitch+80+j;
        out[row*sheet.width+col]=ink;
      }
    }
  }
  return PNG.sync.write(sheet,{deflateLevel:2,filterType:0});
}
const [, , file, key, pitch, centers] = process.argv;
process.stdout.write(bake(file,key,Number(pitch),JSON.parse(centers)));
