import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";

const dir = new URL("../ro-survivors-frontend-2026-12-02/assets/maps/prontera_plaza/", import.meta.url);
const json = async name => JSON.parse(await readFile(new URL(name, dir), "utf8"));

const NPCS = {
  vendor: [475, 584], armory: [362, 720], smith: [652, 408], jeweler: [560, 496], captain: [141, 378],
  chronicle: [-153, 384], petkeeper: [-250, 352], festival: [377, 135], xmas: [517, 150], presets: [-362, 720],
  stylist: [-475, 584], librarian: [-211, 910], tower: [-652, 408], lili: [0, 275], erdi: [280, 45],
  skilltest: [320, 440], event: [259, 257],
};

test("the Candy Kingdom plaza keeps every place and NPC reachable from the arrival point", async () => {
  const map = await json("map.json"), walk = await readFile(new URL("walk.bin", dir));
  const { w, h } = map.collision, cell = map.width * 64 / w, middle = map.width * 32;
  assert.deepEqual([map.width, map.height, walk.length], [64, 64, w * h]);
  const at = (x, y) => Math.floor((middle + y) / cell) * w + Math.floor((middle + x) / cell);
  const queue = [at(0, 330)], seen = new Set(queue);
  assert.equal(walk[queue[0]], 1);
  while (queue.length) {
    const i = queue.pop();
    for (const next of [i + 1, i - 1, i + w, i - w]) {
      if (walk[next] === 1 && !seen.has(next)) { seen.add(next); queue.push(next); }
    }
  }
  const places = {
    ...NPCS,
    castle: [0, -1000], bridge: [-1000, 0], tea: [830, 0], gate: [0, 1000],
  };
  for (const [name, [x, y]] of Object.entries(places)) assert.ok(seen.has(at(x, y)), name);
});

test("every collision cell on the planned roads within player bounds is walkable (excluding fountain)", async () => {
  const map = await json("map.json"), walk = await readFile(new URL("walk.bin", dir));
  const { w, h } = map.collision;
  const half = map.width * 5;
  const step = (half * 2) / w;
  const blocked = [];
  for (let j = 0; j < h; j++) {
    const z = (j + 0.5) * step - half;
    for (let i = 0; i < w; i++) {
      const x = (i + 0.5) * step - half;
      if (Math.abs(x) > 160 || Math.abs(z) > 160 || Math.abs(x) + Math.abs(z) > 180) continue;
      const r = Math.hypot(x, z);
      if (r < 31) continue; // fountain body
      const onNS = Math.abs(x) <= 13 && z >= -165;
      const onEW = Math.abs(z) <= 12;
      const onRing = r >= 31 && r <= 57;
      if ((onNS || onEW || onRing) && walk[j * w + i] !== 1) {
        blocked.push(`(${x},${z})`);
      }
    }
  }
  assert.deepEqual(blocked, [], `Blocked road cells: ${blocked.join(", ")}`);
});

test("lamps are symmetric pairs with at least 40 units between same-side lamps", async () => {
  const info = await json("models.json");
  const lampIdx = info.models.findIndex(m => m.file === "candy/lamp");
  assert.ok(lampIdx >= 0, "candy/lamp model exists");
  const lamps = info.instances
    .filter(inst => inst.m === lampIdx)
    .map(inst => ({ x: inst.pos[0], z: -inst.pos[2] }));
  assert.equal(lamps.length, 10, "expected 10 lamps");
  for (let i = 0; i < lamps.length; i++) {
    const a = lamps[i];
    const partnerIdx = lamps.findIndex((b, j) => j !== i && (
      (Math.abs(a.x + b.x) < 0.5 && Math.abs(a.z - b.z) < 0.5) ||
      (Math.abs(a.x - b.x) < 0.5 && Math.abs(a.z + b.z) < 0.5)
    ));
    assert.ok(partnerIdx >= 0, `Lamp at (${a.x}, ${a.z}) has no symmetric partner`);
    for (let j = i + 1; j < lamps.length; j++) {
      if (j === partnerIdx) continue;
      const b = lamps[j];
      const sameRoadSide =
        (Math.abs(a.x) < 40 && Math.abs(b.x) < 40 && Math.sign(a.x) === Math.sign(b.x)) ||
        (Math.abs(a.z) < 40 && Math.abs(b.z) < 40 && Math.sign(a.z) === Math.sign(b.z));
      if (sameRoadSide) {
        const d = Math.hypot(a.x - b.x, a.z - b.z);
        assert.ok(d >= 40, `Same-side lamps (${a.x},${a.z}) and (${b.x},${b.z}) are only ${d.toFixed(1)} apart`);
      }
    }
  }
});

test("every prop outer edge stays at least 10 map units clear of every NPC", async () => {
  const info = await json("models.json");
  const bin = await readFile(new URL("models.bin", dir));
  const floats = new Float32Array(bin.buffer, bin.byteOffset, bin.byteLength / 4);
  // Precompute local 2D vertices for each model
  const modelVerts = info.models.map(model => {
    const pts = [];
    for (const mesh of model.meshes) {
      const start = mesh.offset;
      const end = mesh.offset + mesh.count * 5;
      for (let k = start; k < end; k += 5) {
        // models.bin stores (x, -y, -z) in game coords; convert back to map (x, z)
        pts.push([floats[k], -floats[k + 2]]);
      }
    }
    return pts;
  });
  const npcMap = Object.entries(NPCS).map(([name, [px, py]]) => [name, px / 6.4, py / 6.4]);
  const violations = [];
  for (const inst of info.instances) {
    const file = info.models[inst.m].file;
    if (file === "candy/cookie") continue; // flat walkable stepping stones
    const cx = inst.pos[0], cz = -inst.pos[2];
    const s = inst.scale[0];
    const a = (-inst.rot[1] * Math.PI) / 180;
    const ca = Math.cos(a), sa = Math.sin(a);
    const verts = modelVerts[inst.m];
    for (const [name, nx, nz] of npcMap) {
      // Quick bounding reject
      if (Math.hypot(cx - nx, cz - nz) > 120) continue;
      let minD = Infinity;
      for (let i = 0; i < verts.length; i++) {
        const vx = verts[i][0] * s, vz = verts[i][1] * s;
        const wx = vx * ca + vz * sa + cx;
        const wz = -vx * sa + vz * ca + cz;
        const d = Math.hypot(wx - nx, wz - nz);
        if (d < minD) minD = d;
      }
      if (minD < 10) {
        violations.push(`${file}@(${cx.toFixed(1)},${cz.toFixed(1)}) -> ${name}: ${minD.toFixed(2)}`);
      }
    }
  }
  assert.deepEqual(violations, [], `Props too close to NPCs: ${violations.join("; ")}`);
});

test("the plaza has no RO models or textures and stays within the size of the other maps", async () => {
  const map = await json("map.json"), info = await json("models.json");
  assert.equal(map.source, "scripts/candy-plaza/build.py");
  assert.equal(map.textures, undefined);
  assert.ok(info.models.every(model => model.file.startsWith("candy/")));
  const size = info.models.map(model => model.meshes.reduce((sum, mesh) => sum + mesh.count / 3, 0));
  assert.ok(info.instances.reduce((sum, item) => sum + size[item.m], 0) < 85000);
});

test("only the plaza plays its own theme; story scenes keep the Prontera track", async () => {
  const game = new URL("../ro-survivors-frontend-2026-12-02/", import.meta.url);
  const manifest = JSON.parse(await readFile(new URL("assets/manifest.json", game), "utf8"));
  assert.equal(manifest.bgm.candy_plaza, "bgm/candy_plaza_morning.mp3");
  // The first theme stays in the game files so the owner can switch back.
  assert.equal(manifest.bgm.candy_plaza_afternoon, "bgm/candy_plaza.mp3");
  assert.equal(manifest.bgm.prontera, "bgm/prontera.mp3");
  for (const key of ["candy_plaza", "candy_plaza_afternoon"]) {
    assert.ok((await readFile(new URL("assets/" + manifest.bgm[key], game))).length > 1e6);
  }
  const html = await readFile(new URL("index.html", game), "utf8");
  const main = await readFile(new URL(html.match(/build\/main-[^"]+\.js/)[0], game), "utf8");
  // Entering the plaza, and the first tap after reloading straight into it.
  assert.equal(main.split('.name===Hf?"candy_plaza":"prontera")').length - 1, 2);
  assert.equal(main.split('H.music("prontera")').length - 1, 4);
});
