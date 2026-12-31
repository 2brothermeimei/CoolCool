import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { readFile, readdir, stat } from "node:fs/promises";
import test from "node:test";
import { inflateSync } from "node:zlib";
import { PlazaView } from "../ro-survivors-frontend-2026-12-02/standalone-candy-plaza.js";
import { createPlazaKit } from "../ro-survivors-frontend-2026-12-02/standalone-candy-plaza-kit.js";
import { PlazaGround } from "../ro-survivors-frontend-2026-12-02/standalone-candy-plaza-world.js";
import { ERDI_NPC } from "../ro-survivors-frontend-2026-12-02/standalone-erdi.js";
import { LILI_NPC } from "../ro-survivors-frontend-2026-12-02/standalone-lili.js";
import { XMAS_NPC } from "../ro-survivors-frontend-2026-12-02/standalone-xmas.js";
import { kitSource } from "../scripts/winter-plaza/build.mjs";

// The city plays the owner's painted plaza. Its picture is compared pixel by pixel in a browser
// (scripts/winter-plaza/compare.mjs and check-city.mjs); everything that needs no browser is here.
const game = new URL("../ro-survivors-frontend-2026-12-02/", import.meta.url), plaza = new URL("assets/maps/prontera_plaza/winter/", game);
const source = new URL("../assets-src/winter-plaza/", import.meta.url), MIDDLE = 2048;
const json = async (name, folder = plaza) => JSON.parse(await readFile(new URL(name, folder), "utf8"));
const sha = bytes => createHash("sha256").update(bytes).digest("hex");
const kit = createPlazaKit(() => { throw Error("no downloads in this test"); });

async function mainScript() {
  const html = await readFile(new URL("index.html", game), "utf8");
  return readFile(new URL(html.match(/build\/main-[^"]+\.js/)[0], game), "utf8");
}

// Where the game really puts everybody (game units from the middle of the plaza).
async function npcSpots() {
  const main = await mainScript();
  const spots = Object.fromEntries([...main.matchAll(/\bce\.addNpc\("(\w+)",.*?\), ?(-?\d+), ?(-?\d+), ?\d, ?\(/g)].map(([, id, x, y]) => [id, [Number(x), Number(y)]]));
  for (const { id, x, y } of [LILI_NPC, ERDI_NPC, XMAS_NPC]) spots[id] = [x, y];
  return { spots, arrival: [0, Number(/\[this\.player\.x,this\.player\.y\]=this\.spot\(0,(\d+)\)/.exec(main)[1])] };
}

async function city() {
  const meta = await json("walk/walk_meta.json"), unpack = async file => { const b = inflateSync(await readFile(new URL("walk/" + file, plaza))); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
  const walker = Object.assign(Object.create(kit.Walker.prototype), { meta, depth: new Uint16Array(await unpack(meta.depth.file), 0, meta.width * meta.height),
    ground: new kit.Ground(meta.nav, new Uint16Array(await unpack(meta.nav.file)), meta.links) });
  return { meta, walker, ground: new PlazaGround(walker, MIDDLE, MIDDLE) };
}

test("every NPC, both doors and all five bridges can be reached from the arrival point", async () => {
  const { meta, walker, ground } = await city(), { spots, arrival } = await npcSpots(), start = arrival.map(v => v + MIDDLE);
  const goals = Object.entries(spots).map(([id, [x, y]]) => [id, [x + MIDDLE, y + MIDDLE]]);
  for (const place of ["School", "West lane", "East lane", "Guild", "Market", "Townhall", "Chapel"]) goals.push([place, ground.toGame(meta.places[place])]);
  assert.equal(goals.length, 24);
  for (const [name, [x, y]] of goals) {
    const way = ground.pathTo(...start, x, y);
    assert.ok(way?.length, name);
    let at = start;                                          // walk it in steps of a slow phone: 20 pictures a second
    for (const next of way) for (let n = 0; Math.hypot(next.x - at[0], next.y - at[1]) >= 6 && n < 2000; n++) {
      const d = Math.hypot(next.x - at[0], next.y - at[1]), step = Math.min(10, d);
      at = ground.resolve(...at, at[0] + (next.x - at[0]) / d * step, at[1] + (next.y - at[1]) / d * step);
    }
    assert.ok(Math.hypot(at[0] - x, at[1] - y) < 14, `${name}: stopped at ${at.map(v => Math.round(v - MIDDLE))}`);
  }
  // no floor is cut off from the rest, and nobody walks on water, through the tree or into the houses
  const { z } = walker.ground, first = ground.nearest(...start), seen = new Set([first]), queue = [first];
  while (queue.length) { const c = queue.pop(); for (const [i, j] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const q = walker.ground.next(c, i, j); if (q >= 0 && !seen.has(q)) { seen.add(q); queue.push(q); } } }
  assert.equal(seen.size, z.reduce((sum, v) => sum + (v === v), 0));
  for (const [name, x, y] of [["river", 0, 1000], ["tree", 0, 0], ["city hall", -480, -480], ["church", 480, -480]]) {
    assert.ok(!ground.walkable(MIDDLE + x, MIDDLE + y), name);
    assert.ok(ground.walkable(...ground.nearestWalkable(MIDDLE + x, MIDDLE + y)), name);
  }
});

test("the walking grid alone decides how far players go, and only the city uses any of this", async () => {
  const main = await mainScript(), once = piece => assert.equal(main.split(piece).length - 1, 1, piece);
  once('import("../standalone-candy-plaza.js").then(p=>p.loadPlazaMap(Hf,Mn))');
  once('this.world3d=new(e.world?.(UE,this,ut)??UE)(e,document.getElementById("stage"))');
  once("this.walk=e.walk?.pathTo?e.walk:e.walk?new IT(e.walk.w,e.walk.h,e.walk.mask):null");
  assert.ok(!main.includes("re.loadMap(Hf)"), "the 3D plaza is not loaded any more");
  const [player, world] = await Promise.all(["standalone-candy-plaza.js", "standalone-candy-plaza-world.js"].map(file => readFile(new URL(file, game), "utf8")));
  assert.match(world, /lobby\.inPlaza = \(x, y\) => \[x, y\]/);
  assert.match(player, /models: null/);                      // so the old sky, river and snow never start
  // A step can not leave the floor, however long it is.
  const { ground } = await city();
  for (const [dx, dy] of [[900, 0], [-900, 0], [0, 900], [0, -900], [700, 700], [-700, 700]]) assert.ok(ground.walkable(...ground.resolve(MIDDLE, MIDDLE + 512, MIDDLE + dx, MIDDLE + 512 + dy)));
});

test("one metre is 64 game units: places of the game and of the owner's picture agree", async () => {
  const { walker, ground } = await city();
  for (const [gx, gy] of [[0, 512], [614, -64], [-563, 64], [-600, 900], [700, 1000]]) {
    const h = ground.height(MIDDLE + gx, MIDDLE + gy) / 64, [u, v] = walker.px([...ground.toNav(MIDDLE + gx, MIDDLE + gy), h]);
    assert.ok(Math.abs(u - (544 + gx / 2)) < .01 && Math.abs(v - (376 + gy / 4 - 27.7128 * h)) < .01, `${gx}, ${gy}`);
    const back = ground.toGame(ground.toNav(MIDDLE + gx, MIDDLE + gy));
    assert.ok(Math.hypot(back[0] - MIDDLE - gx, back[1] - MIDDLE - gy) < 1e-6);
  }
  const [x, y] = walker.px([...ground.toNav(MIDDLE, MIDDLE + 512), 0]);
  assert.deepEqual([Math.round(x), Math.round(y + kit.SKY_H)], [544, 832]);
});

test("17 NPCs stand where the owner put them, in plain sight and not too close to click", async () => {
  const { spots, arrival } = await npcSpots(), placement = await json("npc-placement.json", source), { ground, walker: { depth, meta } } = await city();
  assert.deepEqual(spots, placement.npcs);
  assert.deepEqual(arrival, placement.spawn);
  const list = Object.entries(spots);
  assert.equal(list.length, 17);
  for (const [id, [x, y]] of list) {
    assert.deepEqual(ground.nearestWalkable(MIDDLE + x, MIDDLE + y), [MIDDLE + x, MIDDLE + y], id);
    // the owner's rule for what hides a pixel (Walker.paint), on a body of 16 x 40 pixels
    const own = (y * Math.sqrt(.75) + ground.height(MIDDLE + x, MIDDLE + y) * .5) / 64, u = Math.round(544 + x / 2), v = Math.round(376 + y / 4);
    let seen = 0, all = 0;
    for (let up = 1; up <= 40; up++) for (let side = -8; side < 8; side++, all++) if (depth[(v - up) * meta.width + u + side] / 100 - 64 <= own + up * .5 / (32 * Math.sqrt(.75)) + .14) seen++;
    assert.ok(seen / all > .75, `${id}: ${Math.round(seen / all * 100)}% to be seen`);
  }
  for (const [a, p] of [...list, ["arrival", arrival]]) for (const [b, q] of list) if (a !== b) assert.ok(Math.hypot(p[0] - q[0], p[1] - q[1]) >= 125, `${a} and ${b}`);
});

test("the pictures and the player are the owner's own, unchanged", async () => {
  const shipped = await json("shipped.json", source), sums = new Map((await readFile(new URL("SHA256SUMS", source), "utf8")).trim().split("\n").map(line => line.split(/\s+\.\//).reverse()));
  const files = (await readdir(plaza, { recursive: true, withFileTypes: true })).filter(item => item.isFile()).map(item => (item.parentPath + "/" + item.name).split("/winter/")[1].replace(/^\/+/, ""));
  assert.deepEqual(files.filter(file => file !== "minimap.png").sort(), Object.keys(shipped).sort());
  let size = 0;
  for (const [file, { sha256, from, original }] of Object.entries(shipped)) {
    assert.equal(sha(await readFile(new URL(file, plaza))), sha256, file);
    assert.equal(sums.get(from), original, `${file} comes from ${from}`);
    if (!from.endsWith(".png")) assert.equal(sha256, original, `${file} is a plain copy`);          // the PNGs became lossless WebP, webp.py compares every pixel
    size += (await stat(new URL(file, plaza))).size;
  }
  assert.ok(size < 8.5e6, `${size} bytes to download`);
  assert.equal(await readFile(new URL("standalone-candy-plaza-kit.js", game), "utf8"), kitSource());
  assert.match(await readFile(new URL("standalone-candy-plaza-kit.js", game), "utf8"), /MIT License[\s\S]*Permission is hereby granted/);
});

/** A PlazaView without a browser: a window of w x h, and pictures that take `cost` ms each. */
function view(t, w, h, cost = 0) {
  const clock = { now: 1000 }, saved = globalThis.performance, painted = [];
  Object.defineProperty(globalThis, "performance", { value: { now: () => clock.now }, configurable: true, writable: true });
  Object.assign(globalThis, { innerWidth: w, innerHeight: h, devicePixelRatio: 1 });
  t.after(() => { Object.defineProperty(globalThis, "performance", { value: saved, configurable: true, writable: true }); for (const key of ["innerWidth", "innerHeight", "devicePixelRatio"]) delete globalThis[key]; });
  const made = Object.assign(Object.create(PlazaView.prototype), { canvas: { width: 1, height: 1 }, g: { setTransform() {} }, camera: new kit.ParkCamera(kit.SKY_W, kit.FULL_H),
    calm: { matches: false }, fixed: null, time: 12, last: 0, painted: 0, cost: 0, spot: null, picture: { paint(hour, time) { clock.now += cost; painted.push(time); } } });
  made.camera.home = true; made.fit();
  return { made, clock, painted };
}

test("a slow device gets fewer pictures of the plaza a second, never a poorer one", t => {
  const rate = cost => {
    const { made, clock, painted } = view(t, 1280, 800, cost), end = clock.now + 10000;
    while (clock.now < end) { clock.now += 1000 / 60; made.tick(); }
    assert.ok(painted.at(-1) > 21 && painted.at(-1) < 22.5, "the plaza moves at the owner's pace");
    return painted.length / 10;
  };
  assert.ok(rate(3) > 24);
  const slow = rate(45);
  assert.ok(slow > 5 && slow < 11, `${slow}`);
});

test("the city opens with the owner's camera; on a phone lying down the buttons leave the player free", t => {
  for (const [w, h] of [[1920, 1080], [1280, 800], [390, 844]]) {
    const { made: { camera } } = view(t, w, h), own = new kit.ParkCamera(kit.SKY_W, kit.FULL_H);
    own.home = true; own.resize(w, h);
    assert.deepEqual([camera.x, camera.y, camera.scale], [own.x, own.y, own.scale], `${w} x ${h}`);
  }
  for (const [w, h] of [[844, 390], [667, 375], [932, 430]]) {
    const { made: { camera } } = view(t, w, h), [, foot] = camera.toScreen(544, 832);
    assert.ok(foot < h * .72 && foot > h * .4, `${w} x ${h}: feet at ${Math.round(foot)}`);
  }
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
