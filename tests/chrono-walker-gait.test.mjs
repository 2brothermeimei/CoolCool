import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { PNG } from "pngjs";

const root = new URL("../docs/chrono-walker-se/", import.meta.url);
const rig = fileURLToPath(new URL("../scripts/chrono-walker-gait.mjs", import.meta.url));
for (const sword of [false, true]) {
  const kit = sword ? "持劍" : "空手";
  const dir = sword ? new URL("sword/", root) : root;
  const json = new URL("body_chrono_walker_1" + (sword ? "_sword" : "") + "_m.json", dir);
  const sheet = JSON.parse(readFileSync(json));
  const read = name => PNG.sync.read(readFileSync(new URL(name, dir)));
  const atlas = read(sheet.image), palette = read(sheet.palette);
  const walk = sheet.actions.walk;
  function pixels(d, n) {
    const [id] = walk.dirs[d][n];
    const [x, y, w, h, ox, oy] = sheet.frames[id];
    const feet = [], solid = new Set();
    for (let row = 0; row < h; row++) for (let col = 0; col < w; col++) {
      const idx = atlas.data[4*((y+row)*atlas.width+x+col)];
      if (!idx) continue;
      solid.add(row*(w+2)+col);
      if (row < oy-8 || Math.abs(col-ox) > 17) continue;
      const [r,g,b] = palette.data.subarray(idx*4,idx*4+3);
      if (r>174 && g>142 && b>136 && r+7>b) feet.push({x:col-ox,y:row-oy});
    }
    return {feet,solid,w,id};
  }

  test(kit + "八方向的腳掌與身體相連，重跑步態程式不會累積偏移", () => {
    const data = execFileSync(process.execPath, [rig,fileURLToPath(json)], {maxBuffer: 4*1024*1024});
    assert.ok(PNG.sync.read(data).data.equals(atlas.data), "The baked gait must be reproducible");
    assert.equal(walk.delay,95);
    assert.equal(walk.dirs.length,8);
    for (const [d,seq] of walk.dirs.entries()) {
      assert.equal(seq.length,8);
      for (const n of seq.keys()) {
        const {solid,w,feet,id} = pixels(d,n);
        assert.ok(feet.length, "Missing paw in " + id);
        const queue = [solid.values().next().value];
        solid.delete(queue[0]);
        for (const v of queue) for (let i=-1;i<=1;i++) for (let j=-1;j<=1;j++) {
          const next = v+i+(w+2)*j;
          if (solid.delete(next)) queue.push(next);
        }
        assert.equal(solid.size,0,"Detached pixels in " + id);
      }
    }
  });

  test(kit + "正背面雙腳輪替支撐，兩腳各自留在身體一邊", () => {
    for (const d of [0,4]) {
      const frames = walk.dirs[d].map((_,i)=>pixels(d,i).feet);
      for (const side of [-1,1]) {
        const contact = frames.map(pts=>{
          const paw = pts.filter(p=>p.x*side>0);
          assert.ok(paw.length >= 4, "Both lanes need a visible paw");
          return Math.max(...paw.map(p=>p.y));
        });
        const first = (side === 1) === (d === 0) ? 0 : 4;
        const stance = contact.slice(first,first+4);
        const sign = d === 0 ? -1 : 1;
        assert.ok(stance.slice(1).every((y,i)=>sign*(y-stance[i])>0), "Support foot reversed");
        assert.ok(sign*(stance[3]-stance[0])>=6, "Support foot stalled");
      }
    }
  });

  test(kit + "側面支撐腳由前往後推，向東與向西的方向相反", () => {
    for (const d of [2,6]) {
      const start = d===2 && !sword ? 4 : 0;
      const track = Array.from({length:4},(_,i)=>{
        const sole = pixels(d,start+i).feet.filter(p=>p.y>=0);
        assert.ok(sole.length, "Missing ground contact");
        return sole.reduce((sum,p)=>sum+p.x,0)/sole.length;
      });
      const sign = d===2 ? 1 : -1;
      assert.ok(track.slice(1).every((x,i)=>sign*(x-track[i])>0), "Toe moved forward");
      assert.ok(sign*(track[3]-track[0])>=14, "Short stride");
    }
  });
}
