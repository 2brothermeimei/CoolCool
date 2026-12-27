import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { PNG } from "pngjs";

const folder = new URL("../docs/chrono-walker-se/sword/", import.meta.url);
const read = name => readFileSync(new URL(name, folder));
const sheet = JSON.parse(read("body_chrono_walker_1_sword_m.json"));
const atlas = PNG.sync.read(read(sheet.image));
const palette = PNG.sync.read(read(sheet.palette));
const directions = ["s", "sw", "w", "nw", "n", "ne", "e", "se"];
// Search windows for the cream gripping paw, relative to body centre and ground.
// The hand is hidden by the body in the two far-side views.
const paws = [
  [-23,-12,17,30], [-22,-11,17,29], null, null,
  [12,24,16,30], [5,17,16,28], [-5,10,17,28], [-18,1,17,29],
];

function measure(id, dir) {
  const [left, top, width, height, ox] = sheet.frames[id];
  const side = dir < 4 ? -1 : 1;
  const paw = paws[dir];
  const solid = new Set();
  let gripX = 0, gripY = 0, count = 0, tip;
  for (let row = 0; row < height; row++) {
    for (let col = 0; col < width; col++) {
      const index = atlas.data[4*((top+row)*atlas.width + left+col)];
      if (!index) continue;
      // One empty pixel of padding prevents wraparound during flood fill.
      solid.add(row*(width+2) + col);
      const x = col - ox, y = height - 1 - row;
      const [r,g,b] = palette.data.subarray(index*4,index*4+3);
      if (y < 32 && x*side > 20 && b >= 150 && b-r > 50 && g-r > 12) {
        if (!tip || x*side > tip.x*side) tip = { x, y };
      }
      if (paw && x >= paw[0] && x <= paw[1] && y >= paw[2] && y <= paw[3] &&
          r > 185 && r > b-5 && b > 150 && g > 150) {
        gripX += x;
        gripY += y;
        count++;
      }
    }
  }
  assert.ok(tip && tip.y > 0, `Frame ${id} has a missing or grounded blade`);
  const queue = [solid.values().next().value];
  solid.delete(queue[0]);
  for (const pixel of queue) {
    for (const dy of [-1,0,1]) for (const dx of [-1,0,1]) {
      const next = pixel + dy*(width+2) + dx;
      if (solid.delete(next)) queue.push(next);
    }
  }
  assert.equal(solid.size, 0, `Frame ${id} has detached pixels`);
  if (!paw) return { tip };
  assert.ok(count > 4, `Frame ${id} has no visible grip`);
  return { tip, hand: gripX/count, reach: Math.hypot(tip.x-gripX/count, tip.y-gripY/count) };
}

const span = values => Math.max(...values) - Math.min(...values);
for (const [dir, name] of directions.entries()) {
  test(`持劍步行 ${name} 的劍尖隨握點擺動且首尾連續`, () => {
    const frames = sheet.actions.walk.dirs[dir].map(([id]) => measure(id, dir));
    assert.equal(frames.length, 8);
    assert.ok(span(frames.map(f => f.tip.y)) >= 4, "Blade stays still");
    if (paws[dir]) {
      assert.ok(span(frames.map(f => f.hand)) >= 1, "Grip stays still");
      assert.ok(span(frames.map(f => f.reach)) <= 5, "Blade drifts away from grip");
    }
    for (const [i, {tip}] of frames.entries()) {
      const next = frames[(i+1) % frames.length].tip;
      assert.ok(Math.hypot(next.x-tip.x, next.y-tip.y) <= 10, `Tip jumps after frame ${i+1}`);
    }
  });
}
