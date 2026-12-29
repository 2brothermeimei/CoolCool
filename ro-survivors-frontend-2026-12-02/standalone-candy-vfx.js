// Candy Kingdom pre-baked spritesheet VFX playback for bash, coldbolt, and heal.
// Preloaded transparent PNG + JSON spritesheets, nearest-neighbor GPU scaling, pooled billboards.
import { fetchAsset } from "./standalone-asset-timeout.js";

const SHEET_DIR = "assets/vfx/";

const CONFIGS = {
  bash: {
    json: "candy-bash-v2.json",
    png: "candy-bash-v2.png",
    renderOrder: 20,
    baseScale: 1.0,
    defaultFrames: 16, // frames 0..15 non-empty, frame 16 empty
  },
  coldbolt: {
    json: "candy-coldbolt-v5.json",
    png: "candy-coldbolt-v5.png",
    renderOrder: 20,
    baseScale: 1.15,
    defaultFrames: 13, // frames 0..12 non-empty, frame 13 empty
  },
  heal: {
    json: "candy-heal-v2a.json",
    png: "candy-heal-v2a.png",
    renderOrder: 20,
    baseScale: 1.9,
    baseRadius: 140,
    defaultFrames: 13, // frames 0..12 non-empty, frames 13..17 empty
  },
};

const VERT = `
  uniform vec3 camRight;
  uniform vec3 camUp;
  uniform vec3 center;
  uniform vec4 rect;
  uniform vec4 uvRect;
  varying vec2 vUv;
  void main() {
    vec2 c = vec2(position.x + 0.5, 0.5 - position.y);
    vUv = uvRect.xy + c * uvRect.zw;
    vec2 p = rect.xy + c * rect.zw;
    vec3 wp = center + camRight * p.x - camUp * p.y;
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  }`;

const FRAG = `
  uniform sampler2D map;
  varying vec2 vUv;
  void main() {
    vec4 t = texture2D(map, vUv);
    if (t.a <= 0.004) discard;
    gl_FragColor = t;
  }`;

const assets = Object.create(null);
const loadings = Object.create(null);
const sharedTextures = Object.create(null);
const runtimes = new WeakMap();

export function preloadCandyVfx(id) {
  const cfg = CONFIGS[id];
  if (!cfg || globalThis.__roHeadless || typeof document === "undefined") return;
  return loadings[id] ??= (async () => {
    const jsonRes = await fetchAsset(fetch, SHEET_DIR + cfg.json, {}, 15000);
    if (!jsonRes.ok) throw Error(`Candy VFX ${id} JSON HTTP ${jsonRes.status}`);
    const meta = await jsonRes.json();
    const imgUrl = SHEET_DIR + (meta.meta?.image || cfg.png);
    const imgRes = await fetchAsset(fetch, imgUrl, {}, 15000);
    if (!imgRes.ok) throw Error(`Candy VFX ${id} PNG HTTP ${imgRes.status}`);
    const blobUrl = URL.createObjectURL(await imgRes.blob());
    const image = new Image();
    try {
      image.src = blobUrl;
      await image.decode();
    } finally {
      URL.revokeObjectURL(blobUrl);
    }
    const rawFrames = Array.isArray(meta.frames) ? meta.frames : Object.values(meta.frames || {});
    const frames = rawFrames.map(entry => entry.frame || entry);
    const pfx = meta.meta?.pixelfx || {};
    const frameW = pfx.frameSize?.[0] ?? frames[0]?.w ?? 128;
    const frameH = pfx.frameSize?.[1] ?? frames[0]?.h ?? 128;
    const pivotX = pfx.pivot?.[0] ?? frameW / 2;
    const pivotY = pfx.pivot?.[1] ?? frameH / 2;
    const totalFrames = Math.min(frames.length, cfg.defaultFrames || frames.length);
    assets[id] = {
      image,
      texW: image.naturalWidth || meta.meta?.size?.w || frameW,
      texH: image.naturalHeight || meta.meta?.size?.h || frameH,
      fps: pfx.fps || 30,
      totalFrames,
      pivotX,
      pivotY,
      frames,
      renderOrder: cfg.renderOrder,
      baseScale: cfg.baseScale,
      baseRadius: cfg.baseRadius || 0,
    };
  })().catch(error => {
    loadings[id] = undefined;
    console.warn(`Cannot load candy VFX ${id}`, error);
  });
}

function getRuntime(w3, id, Texture) {
  let byId = runtimes.get(w3);
  if (!byId) {
    byId = Object.create(null);
    runtimes.set(w3, byId);
  }
  if (byId[id]) return byId[id];
  const asset = assets[id];
  const pool = [];
  function instance() {
    const V3 = w3.shared.camUp.value.constructor;
    const Shader = w3.terrainMaterial.constructor;
    const center = { value: new V3() };
    sharedTextures[id] ??= Texture.from(asset.image);
    const probe = w3.addGroundSprite(sharedTextures[id], false, true);
    const Mesh = probe.mesh.constructor;
    const Plane = probe.mesh.geometry.constructor;
    const { map, blending, side } = probe.mat;
    probe.dispose();
    // Nearest-neighbor scaling (THREE.NearestFilter = 1003), no mipmaps, raw sRGB.
    if (map.minFilter !== 1003 || map.magFilter !== 1003 || map.colorSpace !== "") {
      map.colorSpace = "";
      map.minFilter = map.magFilter = 1003;
      map.generateMipmaps = false;
      map.needsUpdate = true;
    }
    const rect = { value: { x: 0, y: 0, z: 0, w: 0 } };
    const uvRect = { value: { x: 0, y: 0, z: 0, w: 0 } };
    const mesh = new Mesh(new Plane(1, 1), new Shader({
      vertexShader: VERT,
      fragmentShader: FRAG,
      uniforms: {
        camRight: w3.shared.camRight,
        camUp: w3.shared.camUp,
        center,
        rect,
        uvRect,
        map: { value: map },
      },
      transparent: true,
      depthWrite: false,
      depthTest: false,
      blending,
      side,
    }));
    mesh.frustumCulled = false;
    mesh.renderOrder = asset.renderOrder;
    mesh.visible = false;
    w3.scene.add(mesh);
    w3.keep.add(mesh);

    let scale = asset.baseScale;
    let flipX = false;
    return {
      start(x, y, s, flip) {
        center.value.set(x, w3.heightAt(x, y), y);
        scale = s;
        flipX = !!flip;
      },
      move(x, y) {
        center.value.set(x, w3.heightAt(x, y), y);
      },
      show(frame) {
        const f = frame >= 0 ? asset.frames[frame] : null;
        mesh.visible = !!f;
        if (!f) return;
        const uv = uvRect.value;
        const r = rect.value;
        if (flipX) {
          uv.x = (f.x + f.w) / asset.texW;
          uv.z = -f.w / asset.texW;
          r.x = -(f.w - asset.pivotX) * scale;
        } else {
          uv.x = f.x / asset.texW;
          uv.z = f.w / asset.texW;
          r.x = -asset.pivotX * scale;
        }
        uv.y = f.y / asset.texH;
        uv.w = f.h / asset.texH;
        r.y = -asset.pivotY * scale;
        r.z = f.w * scale;
        r.w = f.h * scale;
      },
    };
  }
  const rt = {
    take: () => pool.pop() ?? instance(),
    give: item => { item.show(-1); pool.push(item); },
  };
  byId[id] = rt;
  return rt;
}

function playSheet(game, Sprite, Container, id, x, y, scale, flipX = false, anchorActor = null) {
  const w3 = game?.world3d;
  if (!w3?.scene || !w3.addGroundSprite || !Sprite || !Container) return false;
  const asset = assets[id];
  if (!asset) {
    preloadCandyVfx(id);
    return false;
  }
  const probe = new Sprite();
  const Texture = probe.texture?.constructor;
  probe.destroy?.();
  if (!Texture) return false;
  const rt = getRuntime(w3, id, Texture);
  const item = rt.take();
  item.start(x, y, scale, flipX);
  item.show(0);
  let elapsed = 0;
  let shown = 0;
  const fps = asset.fps;
  const totalFrames = asset.totalFrames;
  game.addFx({
    view: new Container(),
    upright: true,
    anchor: anchorActor || { x, y },
    update(ms) {
      elapsed += ms;
      if (anchorActor && !anchorActor.dead) {
        item.move(anchorActor.x, anchorActor.y);
      }
      const frame = Math.floor(elapsed * fps / 1000);
      if (frame >= totalFrames) {
        rt.give(item);
        return true;
      }
      if (frame !== shown) item.show(shown = frame);
      return false;
    },
  }, false);
  return true;
}

export function playBash(game, Sprite, Container, x, y) {
  const p = game?.player;
  let flipX = false;
  if (p) {
    const dx = x - p.x;
    if (Math.abs(dx) >= 1) {
      flipX = dx < 0;
    } else if (typeof p.facing === "number") {
      flipX = p.facing < 0;
    } else if (typeof p.dir === "number") {
      flipX = p.dir < 0;
    }
  }
  return playSheet(game, Sprite, Container, "bash", x, y, CONFIGS.bash.baseScale, flipX, null);
}

export function playColdBolt(game, Sprite, Container, x, y) {
  return playSheet(game, Sprite, Container, "coldbolt", x, y, CONFIGS.coldbolt.baseScale, false, null);
}

export function playHeal(game, Sprite, Container, x, y, radius, anchorActor) {
  const r = Number.isFinite(radius) && radius > 0 ? radius : CONFIGS.heal.baseRadius;
  const scale = CONFIGS.heal.baseScale * (r / CONFIGS.heal.baseRadius);
  return playSheet(game, Sprite, Container, "heal", x, y, scale, false, anchorActor || null);
}
