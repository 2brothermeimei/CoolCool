import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import test from "node:test";
import {
  ASSASSIN_RESET_SHEETS,
  ASSASSIN_RESET_SKILLS,
  createVenomKnifeHitEffect,
  createVenomKnifeProjectileView,
  hasAssassinResetVfx,
  playGrimtooth,
  playSonicBlow,
  playVenomDust,
  preloadAllAssassinResetVfx,
  preloadAssassinResetVfx,
} from "../ro-survivors-frontend-2026-12-02/standalone-assassin-reset-vfx.js";

const PNG_SIG = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const vfxDir = new URL("../ro-survivors-frontend-2026-12-02/assets/vfx/", import.meta.url);
const iconDir = new URL("../ro-survivors-frontend-2026-12-02/assets/icons/", import.meta.url);
const customIconDir = new URL("../custom-assets/icons/", import.meta.url);

function pngSize(buf) {
  assert.deepEqual(buf.subarray(0, 8), PNG_SIG, "valid PNG signature");
  return [buf.readUInt32BE(16), buf.readUInt32BE(20)];
}

const EXPECTED_SHEETS = {
  sonic_blow: { frames: 18, fps: 30, loop: false, fw: 128, fh: 128, w: 768, h: 384 },
  grimtooth: { frames: 16, fps: 30, loop: false, fw: 264, fh: 112, w: 1056, h: 448 },
  venom_knife_proj: { frames: 8, fps: 30, loop: true, fw: 96, fh: 48, w: 384, h: 96 },
  venom_knife_hit: { frames: 10, fps: 30, loop: false, fw: 96, fh: 96, w: 480, h: 192 },
  venom_dust: { frames: 24, fps: 24, loop: true, fw: 224, fh: 128, w: 1344, h: 512 },
};

const EXPECTED_ICONS = [
  "as_sonicblow.png",
  "asc_edp.png",
  "asc_katar.png",
  "asc_cdp.png",
  "as_poisonreact.png",
  "as_grimtooth.png",
  "as_enchantpoison.png",
  "as_venomdust.png",
  "as_cloaking.png",
  "as_venomknife.png",
];

test("all 5 pre-baked assassin spritesheets and JSON metadata exist with exact dimensions", () => {
  assert.deepEqual(ASSASSIN_RESET_SKILLS, ["sonic_blow", "grimtooth", "venom_knife", "venom_dust"]);
  for (const id of ASSASSIN_RESET_SKILLS) assert.ok(hasAssassinResetVfx(id));
  assert.equal(hasAssassinResetVfx("bash"), false);

  for (const [id, exp] of Object.entries(EXPECTED_SHEETS)) {
    const cfg = ASSASSIN_RESET_SHEETS[id];
    assert.ok(cfg, `config exists for ${id}`);
    const meta = JSON.parse(readFileSync(new URL(cfg.json, vfxDir), "utf8"));
    const png = readFileSync(new URL(cfg.png, vfxDir));
    const [w, h] = pngSize(png);
    assert.equal(w, exp.w, `${id} PNG width`);
    assert.equal(h, exp.h, `${id} PNG height`);
    assert.equal(meta.frameCount, exp.frames, `${id} frameCount`);
    assert.equal(meta.fps, exp.fps, `${id} fps`);
    assert.equal(meta.loop, exp.loop, `${id} loop`);
    assert.equal(meta.frameWidth, exp.fw, `${id} frameWidth`);
    assert.equal(meta.frameHeight, exp.fh, `${id} frameHeight`);
    assert.equal(meta.frames.length, exp.frames, `${id} frames array length`);
    for (const f of meta.frames) {
      assert.ok(f.x >= 0 && f.y >= 0 && f.x + f.w <= w && f.y + f.h <= h, `${id} frame in bounds`);
    }
  }
});

test("all 10 assassin 96x96 icons exist in assets/icons and custom-assets/icons without touching Cross Assassin icons", () => {
  for (const name of EXPECTED_ICONS) {
    const mainUrl = new URL(name, iconDir);
    const customUrl = new URL(name, customIconDir);
    assert.ok(existsSync(mainUrl), `assets/icons/${name} exists`);
    assert.ok(existsSync(customUrl), `custom-assets/icons/${name} exists`);
    const mainBuf = readFileSync(mainUrl);
    const customBuf = readFileSync(customUrl);
    assert.deepEqual(pngSize(mainBuf), [96, 96], `assets/icons/${name} is 96x96`);
    assert.deepEqual(mainBuf, customBuf, `custom-assets/icons/${name} matches assets/icons/${name}`);
  }
  assert.ok(existsSync(new URL("asc_breaker.png", customIconDir)));
  assert.ok(existsSync(new URL("asc_meteorassault.png", customIconDir)));
});

test("assassin reset VFX runtime preloads, renders nearest-neighbor, scales, rotates, and loops cleanly", async () => {
  const before = {
    document: globalThis.document,
    fetch: globalThis.fetch,
    Image: globalThis.Image,
    URL: globalThis.URL,
  };
  try {
    globalThis.document = {};
    const NativeURL = globalThis.URL;
    globalThis.URL = Object.assign(function(...a) { return new NativeURL(...a); }, { createObjectURL: () => "blob:test", revokeObjectURL() {} });
    globalThis.Image = class {
      naturalWidth = 0;
      naturalHeight = 0;
      async decode() {}
    };
    globalThis.fetch = async url => {
      const file = String(url).replace(/^assets\/vfx\//, "");
      const body = readFileSync(new URL(file, vfxDir));
      return {
        ok: true,
        status: 200,
        async json() { return JSON.parse(body.toString("utf8")); },
        async blob() { return body; },
      };
    };

    await preloadAllAssassinResetVfx();
    await preloadAssassinResetVfx("venom_knife");

    class Vec { constructor(x = 0, y = 0, z = 0) { this.x = x; this.y = y; this.z = z; } set(x, y, z) { this.x = x; this.y = y; this.z = z; } }
    class Plane { dispose() { this.disposed = true; } }
    class Shader { constructor(opts) { Object.assign(this, opts); } dispose() { this.disposed = true; } }
    class Mesh { constructor(geometry, material) { Object.assign(this, { geometry, material }); } }
    class Rect { constructor(x, y, w, h) { Object.assign(this, { x, y, w, h }); } }
    class Texture {
      constructor(opts = {}) {
        this.source = opts.source ?? { scaleMode: "linear" };
        this.frame = opts.frame ?? new Rect(0, 0, 1, 1);
      }
      static from(image) { return new Texture({ source: { image, scaleMode: "linear" } }); }
    }
    class Sprite {
      constructor(tex) {
        this.texture = tex ?? new Texture();
        this.anchor = { set(x, y = x) { this.x = x; this.y = y; } };
      }
      destroy() {}
    }
    class Container {
      children = [];
      position = { set(x, y) { this.x = x; this.y = y; } };
      addChild(c) { this.children.push(c); }
      destroy() { this.destroyed = true; }
    }

    const meshes = new Set();
    const maps = [];
    const world = {
      scene: { add: m => meshes.add(m), remove: m => meshes.delete(m) },
      keep: new Set(),
      shared: { camRight: { value: new Vec() }, camUp: { value: new Vec() } },
      terrainMaterial: new Shader({}),
      heightAt: () => 5,
      addGroundSprite: () => {
        const map = { minFilter: 1006, magFilter: 1006, generateMipmaps: true, colorSpace: "srgb" };
        maps.push(map);
        return { mesh: new Mesh(new Plane()), mat: { map, blending: 1, side: 2 }, dispose() {} };
      },
    };
    const fxList = [];
    const game = { player: { x: 100, y: 100 }, world3d: world, addFx(e) { fxList.push(e); } };

    // 1. sonic_blow: 18f @ 30fps = 600ms, front renderOrder=20
    assert.ok(playSonicBlow(game, Sprite, Container, 140, 100));
    const sbFx = fxList.at(-1);
    assert.equal(sbFx.update(599), false);
    assert.equal(sbFx.update(2), true);

    // 2. grimtooth: 16f @ 30fps = 533.3ms, rotated along cone
    assert.ok(playGrimtooth(game, Sprite, Container, 100, 100, Math.PI, 250));
    const gtFx = fxList.at(-1);
    assert.equal(gtFx.update(530), false);
    assert.equal(gtFx.update(10), true);

    // 3. venom_dust: 24f @ 24fps, loops until durationMs=6000, ground renderOrder=1.5 (< 2)
    assert.ok(playVenomDust(game, Sprite, Container, 120, 130, 150, 6000));
    const vdFx = fxList.at(-1);
    const vdMesh = [...meshes].find(m => m.renderOrder === 1.5);
    assert.ok(vdMesh, "venom_dust renders below characters (renderOrder=1.5)");
    assert.equal(vdFx.update(3000), false);
    assert.equal(vdFx.update(2999), false);
    assert.equal(vdFx.update(2), true);

    // All world3d textures use THREE.NearestFilter = 1003
    for (const m of maps) {
      assert.equal(m.minFilter, 1003);
      assert.equal(m.magFilter, 1003);
      assert.equal(m.generateMipmaps, false);
    }

    // 4. venom_knife projectile + hit (PixiJS nearest-neighbor)
    const projView = createVenomKnifeProjectileView(Sprite, Container);
    assert.equal(projView.children.length, 1);
    assert.equal(projView.children[0].texture.source.scaleMode, "nearest");
    projView.update(100);
    projView.update(300); // loops seamlessly

    const hitFx = createVenomKnifeHitEffect(Sprite, Container, 200, 150);
    assert.ok(hitFx);
    assert.equal(hitFx.view.children[0].texture.source.scaleMode, "nearest");
    assert.equal(hitFx.update(330), false);
    assert.equal(hitFx.update(10), true);
  } finally {
    for (const [k, v] of Object.entries(before)) {
      if (v === undefined) delete globalThis[k]; else globalThis[k] = v;
    }
  }
});

test("standalone-skill-animations.js and soul_linker bundle wire all 4 assassin reset skills", () => {
  const animSrc = readFileSync(new URL("../ro-survivors-frontend-2026-12-02/standalone-skill-animations.js", import.meta.url), "utf8");
  for (const sym of ["hasAssassinResetVfx", "preloadAssassinResetVfx", "playSonicBlow", "playGrimtooth", "playVenomDust", "createVenomKnifeProjectileView", "createVenomKnifeHitEffect"]) {
    assert.ok(animSrc.includes(sym), `standalone-skill-animations.js uses ${sym}`);
  }
  const bundleSrc = readFileSync(new URL("../ro-survivors-frontend-2026-12-02/build/soul_linker-JI7_ZzFw.js", import.meta.url), "utf8");
  assert.ok(bundleSrc.includes('hitFx:(e,a)=>skillFX.impact("venom_knife",e,a)'), "venom_knife triggers hitFx impact");
});
