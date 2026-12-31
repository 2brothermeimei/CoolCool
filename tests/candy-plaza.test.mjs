import assert from "node:assert/strict";
import { readFile, readdir } from "node:fs/promises";
import test from "node:test";
import { ERDI_NPC } from "../ro-survivors-frontend-2026-12-02/standalone-erdi.js";
import { LILI_NPC } from "../ro-survivors-frontend-2026-12-02/standalone-lili.js";
import { XMAS_NPC } from "../ro-survivors-frontend-2026-12-02/standalone-xmas.js";
import { CandySky, DAY_MINUTES, SKY, candyBody, candyHour, candySkyAt } from "../ro-survivors-frontend-2026-12-02/standalone-candy-sky.js";

const dir = new URL("../ro-survivors-frontend-2026-12-02/assets/maps/prontera_plaza/", import.meta.url);
const game = new URL("../ro-survivors-frontend-2026-12-02/", import.meta.url);
const json = async name => JSON.parse(await readFile(new URL(name, dir), "utf8"));

// Where the game really puts everybody (game pixels, the tree at 0,0).
async function npcSpots() {
  const html = await readFile(new URL("index.html", game), "utf8"), main = await readFile(new URL(html.match(/build\/main-[^"]+\.js/)[0], game), "utf8");
  const spots = Object.fromEntries([...main.matchAll(/\bce\.addNpc\("(\w+)",.*?\), ?(-?\d+), ?(-?\d+), ?\d, ?\(/g)].map(([, id, x, y]) => [id, [Number(x), Number(y)]]));
  for (const { id, x, y } of [LILI_NPC, ERDI_NPC, XMAS_NPC]) spots[id] = [x, y];
  return { spots, arrival: [0, Number(/\[this\.player\.x,this\.player\.y\]=this\.spot\(0,(\d+)\)/.exec(main)[1])] };
}

const polar = (degrees, r) => [r * Math.sin(degrees * Math.PI / 180) * 6.4, r * Math.cos(degrees * Math.PI / 180) * 6.4];

async function walking() {
  const map = await json("map.json"), walk = await readFile(new URL("walk.bin", dir));
  const { w, h } = map.collision, cell = map.width * 64 / w, middle = map.width * 32;
  assert.deepEqual([map.width, map.height, walk.length], [64, 64, w * h]);
  const at = (x, y) => Math.floor((middle + y) / cell) * w + Math.floor((middle + x) / cell);
  const queue = [at(...(await npcSpots()).arrival)], seen = new Set(queue);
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
    ...(await npcSpots()).spots, hall: [-265, -256], church: [260, -227],
    west: polar(-110, 184), northWest: polar(-166, 180), northEast: polar(166, 180), southEast: polar(37, 194), southWest: polar(-37, 194),
  };
  for (const [name, [x, y]] of Object.entries(places)) assert.ok(has(x, y), name);
  assert.equal(walk.reduce((sum, v) => sum + v, 0), count, "no walkable cell is cut off from the rest");
  for (const [name, [x, y]] of Object.entries({ river: [0, 900], tree: [0, 0], insideHall: [-393, -398], insideChurch: [405, -371] })) assert.ok(!has(x, y), name);
});

test("players may walk as far as the bridges go and the shipped game uses that limit", async () => {
  const { reach } = await json("models.json"), html = await readFile(new URL("index.html", game), "utf8");
  assert.ok(reach >= 195 && reach < 215);
  const main = await readFile(new URL(html.match(/build\/main-[^"]+\.js/)[0], game), "utf8");
  assert.match(main, /inPlaza\(e,t\)\{const a=\(this\.map\.models\?\.reach\?\?0\)/);
  assert.equal(main.split('import("../standalone-candy-sky.js")').length - 1, 1);
  assert.equal(main.split("this.candySky?.update(this.player,ut.zoom)").length - 1, 1);
});

/** Every point of the placed models in map units: file, x, y, z. */
async function points() {
  const info = await json("models.json"), bin = await readFile(new URL("models.bin", dir)), out = [];
  const floats = new Float32Array(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength));
  for (const { m, pos, rot, scale } of info.instances) {
    const a = -rot[1] * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    for (const mesh of info.models[m].meshes) for (let k = mesh.offset; k < mesh.offset + mesh.count * 5; k += 5) {
      const x = floats[k] * scale[0], z = -floats[k + 2] * scale[0];
      out.push([info.models[m].file, x * c + z * s + pos[0], -floats[k + 1] * scale[0] - pos[1], -x * s + z * c - pos[2]]);
    }
  }
  return out;
}

test("the city is built for plush toys of 10 to 24 inches (one map unit is one inch)", async () => {
  const all = await points(), of = name => all.filter(([file]) => file === `candy/${name}`);
  const high = name => Math.max(...of(name).map(([, , y]) => y)), wide = name => Math.max(...of(name).map(([, x, , z]) => Math.hypot(x, z)));
  const between = (value, low, top, what) => assert.ok(value >= low && value <= top, `${what}: ${value.toFixed(1)}`);
  between(wide("rim"), 105, 115, "edge of the plaza");           // about 15 average toys across, like the teddy in the owner's page
  between(high("tree"), 88, 102, "Christmas tree without its star");
  between(high("hall"), 55, 70, "city hall");
  between(high("church"), 55, 70, "church");
  // The doorway stands out furthest from the front wall. A 20 inch toy walks in upright.
  const { instances, models } = await json("models.json"), hall = instances.find(item => models[item.m].file === "candy/hall"), turn = -hall.rot[1] * Math.PI / 180;
  const door = of("hall").map(([, x, y, z]) => [(x - hall.pos[0]) * Math.sin(turn) + (z + hall.pos[2]) * Math.cos(turn), y]).filter(([out, y]) => out > 17.2 && out < 17.5 && y > 5).map(([, y]) => y);
  between(Math.max(...door), 24, 30, "top of the doorway");
});

test("nobody stands in anything, and no two NPCs are too close to click", async () => {
  const { spots, arrival } = await npcSpots(), close = [], list = Object.entries(spots);
  assert.equal(list.length, 17);
  for (const [file, x, y, z] of await points()) {
    if (y < 1.5 || y > 15) continue;                         // floors below, branches above
    for (const [name, [u, v]] of list) if (Math.hypot(x - u / 6.4, z - v / 6.4) < 10) close.push(`${file} -> ${name}`);
  }
  assert.deepEqual([...new Set(close)], []);
  for (const [a, p] of [...list, ["arrival", arrival]]) for (const [b, q] of list) if (a !== b) assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) >= 125, `${a} and ${b}`);
});

test("the plaza has no RO models or textures and stays light", async () => {
  const map = await json("map.json"), info = await json("models.json");
  assert.equal(map.source, "scripts/candy-plaza/build.py");
  assert.equal(map.textures, undefined);
  assert.ok(info.models.every(model => model.file.startsWith("candy/")));
  assert.equal(info.textures.length, 6);
  const size = info.models.map(model => model.meshes.reduce((sum, mesh) => sum + mesh.count / 3, 0));
  assert.ok(info.instances.reduce((sum, item) => sum + size[item.m], 0) < 40000);
});

test("every step of the stairs is a row of whole cookies, not a picture laid across them", async () => {
  const info = await json("models.json"), bin = await readFile(new URL("models.bin", dir)), floats = new Float32Array(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength));
  const { meshes } = info.models.find(model => model.file === "candy/stairs"), levels = new Map();
  for (const mesh of meshes.filter(mesh => !info.outline.includes(mesh.tex))) for (let k = mesh.offset; k < mesh.offset + mesh.count * 5; k += 15) {
    const [y, b, c] = [1, 6, 11].map(i => -floats[k + i]);
    if (Math.max(Math.abs(y - b), Math.abs(y - c)) > 1e-4) continue;                 // only what lies flat
    const x = [0, 5, 10].map(i => floats[k + i]), key = y.toFixed(1);
    levels.set(key, [...(levels.get(key) ?? []), Math.min(...x), Math.max(...x)]);
  }
  // Cookies stick out on both sides, past the core of the stairs (18.5 layout units).
  const rows = [...levels].filter(([, x]) => Math.min(...x) < -19.5 && Math.max(...x) > 19.5 && x.length > 20);
  assert.equal(rows.length, 8, [...levels.keys()].join(" "));
});

test("outlines never lie in the same plane as a wall or the floor, where both would flash", async () => {
  const info = await json("models.json"), bin = await readFile(new URL("models.bin", dir)), floats = new Float32Array(bin.buffer.slice(bin.byteOffset, bin.byteOffset + bin.byteLength));
  const planes = (meshes, axis) => {                         // where a flat triangle faces along the axis
    const out = new Set();
    for (const mesh of meshes) for (let k = mesh.offset; k < mesh.offset + mesh.count * 5; k += 15) {
      const at = [0, 5, 10].map(i => Math.abs(floats[k + i + axis]));
      if (Math.max(...at) - Math.min(...at) < 1e-4) out.add(at[0].toFixed(2));
    }
    return out;
  };
  for (const name of ["hall", "church"]) {
    const { meshes } = info.models.find(model => model.file === `candy/${name}`), ink = meshes.filter(mesh => info.outline.includes(mesh.tex)), solid = meshes.filter(mesh => !info.outline.includes(mesh.tex));
    assert.ok(!planes(ink, 1).has("0.00"), `${name}: outline on the floor`);
    for (const axis of [0, 2]) { const walls = planes(solid, axis); assert.deepEqual([...planes(ink, axis)].filter(v => walls.has(v)), [], `${name}, axis ${axis}`); }
  }
});

test("the city draws smooth edges and calm textures, and only the city does", async () => {
  const name = (await readdir(new URL("build/", game))).find(file => /^soul_linker-.*\.js$/.test(file)), world = await readFile(new URL(`build/${name}`, game), "utf8");
  for (const piece of ['antialias:!!e.models?.lights&&sa.resolution!=="low"', "hn(e.atlas.source,!0,!!e.models?.lights)", "hn(e.textures[g].source,!0,!!e.lights)"]) assert.equal(world.split(piece).length - 1, 1, piece);
  for (const other of ["prt_fild08", "mooncake_grove"]) {
    const models = JSON.parse(await readFile(new URL(`../${other}/models.json`, dir), "utf8").catch(() => "{}"));
    assert.equal(models.lights, undefined, other);
  }
});

test("a phone that stays slow draws fewer pixels, a fast one or a chosen frame limit changes nothing", () => {
  globalThis.document ??= { hidden: false };
  const ratioAfter = (fps, wanted = 60) => {
    let ratio = 2;
    const sky = Object.assign(Object.create(CandySky.prototype), { pace: { wanted, last: 0, start: 0, frames: 0, slow: 0, steps: 0 }, world: { renderer: { getPixelRatio: () => ratio, setPixelRatio: value => { ratio = value; } } } });
    for (let t = 1; t < 40; t += 1 / fps) sky.keepPace(t);
    return ratio;
  };
  assert.equal(ratioAfter(60), 2); assert.equal(ratioAfter(40), 2); assert.equal(ratioAfter(30, 30), 2);
  assert.ok(ratioAfter(20) < 1.3 && ratioAfter(20) >= 0.75);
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
