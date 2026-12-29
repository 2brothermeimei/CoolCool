// 怒爆 magnum — template spritesheet playback (back + front layers, 15 frames @ 30 FPS, no loop).
// Uses assets/str/skills/magnum_template.png and magnum_template.json as-is with nearest-neighbor filtering.
import { fetchAsset } from "./standalone-asset-timeout.js";

const SHEET_JSON = "assets/vfx/magnum-template-sheet.json";
const SHEET_DIR = "assets/vfx/";

// Render order in world3d: terrain=0, water=1, back=1.5, characters/enemies=2..3, front=20.
const LAYERS = [
  ["back", 1.5],
  ["front", 20],
];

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

let asset, loading;
export function preloadMagnumBreak() {
  if (globalThis.__roHeadless || typeof document === "undefined") return;
  return loading ??= (async () => {
    const jsonRes = await fetchAsset(fetch, SHEET_JSON, {}, 15000);
    if (!jsonRes.ok) throw Error("Magnum Break JSON HTTP " + jsonRes.status);
    const meta = await jsonRes.json();
    const imgUrl = SHEET_DIR + (meta.image || "magnum-template-sheet.png");
    const imgRes = await fetchAsset(fetch, imgUrl, {}, 15000);
    if (!imgRes.ok) throw Error("Magnum Break PNG HTTP " + imgRes.status);
    const blobUrl = URL.createObjectURL(await imgRes.blob());
    const image = new Image();
    try {
      image.src = blobUrl;
      await image.decode();
    } finally {
      URL.revokeObjectURL(blobUrl);
    }
    const layers = { back: [], front: [] };
    for (const f of meta.frames || []) {
      if (f.layer === "back" || f.layer === "front") {
        layers[f.layer][f.frame] = f;
      }
    }
    asset = {
      image,
      texW: image.naturalWidth || 1290,
      texH: image.naturalHeight || 780,
      fps: meta.fps || 30,
      framesPerLayer: meta.frames_per_layer || 15,
      pixelScale: meta.pixel_scale || 2,
      baseRadius: meta.base_radius || 143.75,
      anchorX: meta.anchor?.x ?? 108,
      anchorY: meta.anchor?.y ?? 94,
      layers,
    };
  })().catch(error => {
    loading = undefined;
    console.warn("Cannot load magnum break template", error);
  });
}

// One runtime per 3D scene. Meshes are created once and reused by later casts.
let sharedTexture;
const runtimes = new WeakMap();
function runtime(w3, Texture) {
  let rt = runtimes.get(w3);
  if (rt) return rt;
  const pool = [];
  function instance() {
    const V3 = w3.shared.camUp.value.constructor;
    const Shader = w3.terrainMaterial.constructor;
    const center = { value: new V3() };
    sharedTexture ??= Texture.from(asset.image);
    const parts = LAYERS.map(([layer, order]) => {
      const probe = w3.addGroundSprite(sharedTexture, false, true);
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
      mesh.renderOrder = order;
      mesh.visible = false;
      w3.scene.add(mesh);
      w3.keep.add(mesh);
      return { layer, mesh, rect: rect.value, uv: uvRect.value };
    });
    let scale = asset.pixelScale;
    return {
      start(x, y, currentRadius) {
        center.value.set(x, w3.heightAt(x, y), y);
        const r = Number.isFinite(currentRadius) && currentRadius > 0 ? currentRadius : asset.baseRadius;
        scale = asset.pixelScale * (r / asset.baseRadius);
      },
      show(frame) {
        for (const { layer, mesh, rect, uv } of parts) {
          const f = frame >= 0 ? asset.layers[layer]?.[frame] : null;
          mesh.visible = !!f;
          if (!f) continue;
          uv.x = f.x / asset.texW;
          uv.y = f.y / asset.texH;
          uv.z = f.w / asset.texW;
          uv.w = f.h / asset.texH;
          rect.x = -asset.anchorX * scale;
          rect.y = -asset.anchorY * scale;
          rect.z = f.w * scale;
          rect.w = f.h * scale;
        }
      },
    };
  }
  rt = {
    take: () => pool.pop() ?? instance(),
    give: item => { item.show(-1); pool.push(item); },
  };
  runtimes.set(w3, rt);
  return rt;
}

// Suppress the legacy 3D yellow/bigbang cylinders spawned by g8() right before skillFX.play("magnum").
function suppressLegacyMagnumCylinders(w3, x, y) {
  if (!Array.isArray(w3.cylinders)) return;
  for (let i = w3.cylinders.length - 1; i >= 0; i--) {
    const c = w3.cylinders[i];
    if (c && c.age === 0 && c.opts?.duration === 300 && c.opts?.animation === 4
      && Math.abs(c.mesh.position.x - x) < 1e-3 && Math.abs(c.mesh.position.z - y) < 1e-3) {
      w3.scene.remove(c.mesh);
      c.mesh.geometry?.dispose?.();
      c.mat?.dispose?.();
      w3.cylinders.splice(i, 1);
    }
  }
}

// Returns false while the spritesheet is still loading.
export function playMagnumBreak(game, Sprite, Container, x, y, radius) {
  const w3 = game?.world3d;
  if (!w3?.scene || !w3.addGroundSprite || !Sprite || !Container) return false;
  suppressLegacyMagnumCylinders(w3, x, y);
  if (!asset) { preloadMagnumBreak(); return false; }
  const probe = new Sprite();
  const Texture = probe.texture?.constructor;
  probe.destroy?.();
  if (!Texture) return false;
  const rt = runtime(w3, Texture);
  const item = rt.take();
  item.start(x, y, radius);
  item.show(0);
  let elapsed = 0;
  let shown = 0;
  const fps = asset.fps;
  const totalFrames = asset.framesPerLayer;
  game.addFx({
    view: new Container(),
    upright: true,
    anchor: { x, y },
    update(ms) {
      elapsed += ms;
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
