import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { assassinCandyClips as clips } from "../ro-survivors-frontend-2026-12-02/standalone-assassin-candy-frames.js";
import { assassinCandyFrame as frame } from "../ro-survivors-frontend-2026-12-02/standalone-assassin-candy-vfx.js";
import { registerAdvancedSkills } from "../ro-survivors-frontend-2026-12-02/standalone-advanced-skills.js";

const soul = "advanced_soul_rend";
const dark = "advanced_meteor_assault";
const root = new URL("../ro-survivors-frontend-2026-12-02/assets/str/skills/", import.meta.url);
for (const [id, spec] of Object.entries(clips)) {
  test(id + ": frame 0 starts on the hit, atlas rectangles fit, last frame expires", () => {
    assert.equal(frame(id, 0), 0);
    assert.equal(frame(id, spec.duration - .1), spec.duration / 1000 * spec.fps - 1);
    assert.equal(frame(id, spec.duration), -1);
    for (const track of spec.tracks) {
      const file = readFileSync(new URL(track.image, root));
      assert.equal(file.toString("ascii", 8, 12), "WEBP");
      assert.equal(track.frames.length, spec.duration / 1000 * spec.fps);
      for (const [x, y, w, h] of track.frames) {
        assert.ok(x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= track.size[0] && y + h <= track.size[1]);
      }
    }
  });
}

test("Candy effects preserve the original damage radius, modifier, cast timing and stun", () => {
  const calls = [], reg = {};
  const foes = [90, 100, 145, 180].map(x => ({x, y: 0, hiddenUntil: 0, def: {id: "poring"}}));
  class Weapon {
    constructor(id) { this.id = id; this.level = 1; }
    mod() { return { area: 0, dmg: 0, hit: {} }; }
  }
  registerAdvancedSkills(reg, Weapon, {text: (...s) => s[0], random: () => 0, sound() {},
    ring() {}, decal() {},
    animation(g, id, at, radius) { calls.push(["visual", id, at, radius]); return true; },
  });
  const game = { time: 1, stats: { areaMult: 1 },
    player: {x: 0, y: 0, cast() { calls.push(["cast"]); }, attackAction: "attack2", pose(v) { calls.push(["pose", v]); }},
    enemiesInRadius(x, y, r) { return foes.filter(e => Math.hypot(x-e.x,y-e.y) <= r); },
    damageEnemy(e, damage, flags) { calls.push(["hit", e, damage, flags]); },
  };
  const sw = reg[soul].create(), dw = reg[dark].create();
  assert.equal(sw.castTime, .3);
  assert.equal(dw.castTime, 0);
  sw.fire(game, {kind: "enemy", e: foes[1]});
  assert.equal(calls[1][2].target, foes[1]);
  assert.equal(calls[1][3], 95);
  assert.deepEqual(calls.filter(x=>x[0]==="hit").map(x=>Number(x[2].toFixed(6))), [40.8, 102, 40.8, 40.8]);
  calls.length = 0;
  dw.fire(game, {kind: "self"});
  assert.deepEqual(calls[0], ["pose", "attack2"]);
  assert.equal(calls[1][3], 155);
  assert.deepEqual(calls.filter(x=>x[0]==="hit").map(x=>[x[1].x,x[2],x[3].stun]), [[90,73,.8],[100,73,.8],[145,73,.8]]);
  calls.length=0;
  dw.fire(game, {kind:"self"}, true);
  assert.equal(calls.filter(x=>x[0]==="hit").length, 0);
});

test("Preloaded clips attach at the fixed hit point and release their meshes", async () => {
  const { preloadAssassinCandy, playAssassinCandy } = await import("../ro-survivors-frontend-2026-12-02/standalone-assassin-candy-vfx.js");
  const before = { document: globalThis.document, Image: globalThis.Image, fetch: globalThis.fetch };
  const seen = [];
  globalThis.document = {};
  globalThis.Image = class { async decode() {} };
  globalThis.fetch = async url => { seen.push(url); return new Response(new Blob(["atlas"])); };
  try {
    await preloadAssassinCandy(soul);
    await preloadAssassinCandy(dark);
    await preloadAssassinCandy(dark);
    assert.equal(seen.length, 3, "only the three atlas files were preloaded, no duplicate fetch");
    class Vec { constructor(...xyz) { this.xyz = xyz; } }
    class Plane { dispose() { this.disposed = true; } }
    class Shader { constructor(options) { Object.assign(this, options); } dispose() { this.disposed = true; } }
    class Mesh { constructor(geometry, material) { Object.assign(this, { geometry, material }); } }
    class Sprite { texture = { constructor: { from: image => image } }; destroy() {} }
    class Container { destroy() { this.destroyed = true; } }
    const items = new Set();
    const world = { scene: { add: x => items.add(x), remove: x => items.delete(x) }, keep: new Set(),
      shared: { camRight: {value: new Vec()}, camUp: {value: new Vec()} }, terrainMaterial: new Shader(),
      heightAt: () => 12, addGroundSprite: () => ({mesh:new Mesh(new Plane()),mat:{map:{}},dispose(){}}) };
    const g = { player:{x: 0, y: 0}, world3d: world, addFx(e){ this.effect = e; } };
    assert.ok(playAssassinCandy(g,Container,Sprite,soul,{x:10,y:30,target:{def:{id:"poring"}}}));
    assert.equal(items.size, 2);
    assert.deepEqual(g.effect.anchor,{x:10,y:30});
    const [back,front]=items;
    assert.ok(back.renderOrder<2 && front.renderOrder>2);
    assert.deepEqual(front.material.uniforms.center.value.xyz,[10,12,30]);
    assert.deepEqual(front.material.uniforms.turn.value,{x:Math.cos(Math.atan2(22.5,10)),y:Math.sin(Math.atan2(22.5,10))});
    assert.equal(g.effect.update(399),false);
    assert.equal(g.effect.update(1),true);
    g.effect.view.destroy();
    assert.ok(front.geometry.disposed && back.material.disposed);
    assert.equal(items.size, 0);assert.equal(world.keep.size, 0);
    assert.ok(playAssassinCandy(g,Container,Sprite,dark,{x:2,y:4}));
    assert.equal(items.size,1);assert.ok([...items][0].renderOrder<2);
    g.effect.view.destroy();
    assert.equal(items.size,0);
  } finally {
    for (const [key, value] of Object.entries(before)) {
      if (value === undefined) delete globalThis[key]; else globalThis[key] = value;
    }
  }
});
