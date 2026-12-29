import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { DAY_MINUTES, SKY, candyBody, candyHour, candySkyAt } from "../ro-survivors-frontend-2026-12-02/standalone-candy-sky.js";

const dir = new URL("../ro-survivors-frontend-2026-12-02/assets/maps/prontera_plaza/", import.meta.url);
const game = new URL("../ro-survivors-frontend-2026-12-02/", import.meta.url);
const json = async name => JSON.parse(await readFile(new URL(name, dir), "utf8"));

const NPCS = {
  vendor: [475, 584], armory: [362, 720], smith: [652, 408], jeweler: [560, 496], captain: [141, 378],
  chronicle: [-153, 384], petkeeper: [-250, 352], festival: [377, 135], xmas: [517, 150], presets: [-362, 720],
  stylist: [-475, 584], librarian: [-211, 910], tower: [-652, 408], lili: [0, 275], erdi: [280, 45],
  skilltest: [320, 440], event: [259, 257],
};

const polar = (degrees, r) => [r * Math.sin(degrees * Math.PI / 180) * 6.4, r * Math.cos(degrees * Math.PI / 180) * 6.4];

async function walking() {
  const map = await json("map.json"), walk = await readFile(new URL("walk.bin", dir));
  const { w, h } = map.collision, cell = map.width * 64 / w, middle = map.width * 32;
  assert.deepEqual([map.width, map.height, walk.length], [64, 64, w * h]);
  const at = (x, y) => Math.floor((middle + y) / cell) * w + Math.floor((middle + x) / cell);
  const queue = [at(0, 330)], seen = new Set(queue);
  assert.equal(walk[queue[0]], 1);
  while (queue.length) {
    const i = queue.pop();
    for (const next of [i + 1, i - 1, i + w, i - w]) if (walk[next] === 1 && !seen.has(next)) { seen.add(next); queue.push(next); }
  }
  return { walk, has: (x, y) => seen.has(at(x, y)), count: seen.size };
}

test("every NPC, both doors and all five bridges can be reached from the arrival point", async () => {
  const { has, walk, count } = await walking();
  const places = {
    ...NPCS, hall: [-440, -426], church: [451, -400],
    west: polar(-110, 285), northWest: polar(-166, 275), northEast: polar(166, 275), southEast: polar(37, 325), southWest: polar(-37, 325),
  };
  for (const [name, [x, y]] of Object.entries(places)) assert.ok(has(x, y), name);
  assert.equal(walk.reduce((sum, v) => sum + v, 0), count, "no walkable cell is cut off from the rest");
  for (const [name, [x, y]] of Object.entries({ river: [0, 1400], tree: [0, 0], insideHall: [-659, -659], insideChurch: [672, -621] })) assert.ok(!has(x, y), name);
});

test("players may walk as far as the bridges go and the shipped game uses that limit", async () => {
  const { reach } = await json("models.json"), html = await readFile(new URL("index.html", game), "utf8");
  assert.ok(reach >= 326 && reach < 400);
  const main = await readFile(new URL(html.match(/build\/main-[^"]+\.js/)[0], game), "utf8");
  assert.match(main, /inPlaza\(e,t\)\{const a=\(this\.map\.models\?\.reach\?\?0\)/);
  assert.equal(main.split('import("../standalone-candy-sky.js")').length - 1, 1);
  assert.equal(main.split("this.candySky?.update(this.player,ut.zoom)").length - 1, 1);
});

test("nothing up to head height stands within 10 map units of an NPC", async () => {
  const info = await json("models.json"), bin = await readFile(new URL("models.bin", dir));
  const floats = new Float32Array(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength)), close = [];
  for (const { m, pos, rot, scale } of info.instances) {
    const a = -rot[1] * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    for (const mesh of info.models[m].meshes) for (let k = mesh.offset; k < mesh.offset + mesh.count * 5; k += 5) {
      const x = floats[k] * scale[0], y = -floats[k + 1] * scale[0] - pos[1], z = -floats[k + 2] * scale[0];
      if (y < 1.5 || y > 15) continue;                       // floors below, branches above
      const X = x * c + z * s + pos[0], Z = -x * s + z * c - pos[2];
      for (const [name, [u, v]] of Object.entries(NPCS)) if (Math.hypot(X - u / 6.4, Z - v / 6.4) < 10) close.push(`${info.models[m].file} -> ${name}`);
    }
  }
  assert.deepEqual([...new Set(close)], []);
});

test("the plaza has no RO models or textures and stays light", async () => {
  const map = await json("map.json"), info = await json("models.json");
  assert.equal(map.source, "scripts/candy-plaza/build.py");
  assert.equal(map.textures, undefined);
  assert.ok(info.models.every(model => model.file.startsWith("candy/")));
  assert.equal(info.textures.length, 3);
  const size = info.models.map(model => model.meshes.reduce((sum, mesh) => sum + mesh.count / 3, 0));
  assert.ok(info.instances.reduce((sum, item) => sum + size[item.m], 0) < 40000);
});

test("the day runs pink, pink-violet, violet, blue-violet, blue, baby blue and never jumps", () => {
  const at = hour => candySkyAt(hour).name;
  assert.deepEqual([6, 9, 12, 16, 20, 0, 4].map(at), ["粉紅色", "粉紫色", "紫色", "紫藍色", "藍色", "藍色", "粉藍色"]);
  assert.deepEqual(SKY.map(key => key.hour), SKY.map(key => key.hour).toSorted((a, b) => a - b));
  const flat = hour => { const { top, low, river, light, night } = candySkyAt(hour); return [...top, ...low, ...river, ...light, night]; };
  for (let m = 0; m < 24 * 60; m++) {
    const a = flat(m / 60), b = flat((m + 1) / 60);
    a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 0.012, `${m} minutes`));
  }
  assert.ok(candySkyAt(12).night === 0 && candySkyAt(22).night === 1);
  assert.ok(candyBody(12).glow === 1 && candyBody(12, true) === null && candyBody(0) === null && candyBody(0, true).glow === 1);
  assert.equal(candyHour(DAY_MINUTES * 60000 * 7.25), 6);
});

test("only the plaza plays its own theme; story scenes keep the Prontera track", async () => {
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
