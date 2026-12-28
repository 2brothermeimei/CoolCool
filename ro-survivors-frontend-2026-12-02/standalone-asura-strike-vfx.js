// 阿修羅霸凰拳 asura_strike — approved reconstruction, played back from pre-rendered frames.
// The frames are baked by scripts/asura-strike/bake.mjs. Nothing is drawn per pixel at run time:
// each frame only changes shader uniforms, and direction is a GPU rotation.
import { fetchAsset } from "./standalone-asset-timeout.js";

const FPS = 30, FRAMES = 36, SCALE = .617, SQUASH = .72;
// Frame number: [atlas x, atlas y, width, height, offset x, offset y from the layer's pivot].
const ATLAS = {
  color: {
    size: [1600, 3731],
    charge: {0: [1, 3556, 172, 115, -93, -57], 1: [713, 3381, 184, 142, -90, -76], 2: [899, 3381, 186, 142, -93, -72], 3: [1087, 3381, 170, 128, -86, -61], 4: [175, 3556, 138, 110, -70, -53], 5: [1311, 3556, 92, 77, -46, -38]},
    flash: {6: [779, 3556, 105, 92, -26, -46], 7: [886, 3556, 105, 92, -26, -46], 8: [993, 3556, 105, 92, -26, -46], 9: [1100, 3556, 105, 92, -26, -46], 10: [1207, 3556, 102, 88, -25, -44]},
    ground: {9: [465, 3673, 188, 54, 20, -15], 10: [1259, 3381, 303, 123, 17, -19], 11: [360, 3381, 351, 158, 15, -20], 12: [1, 3381, 357, 173, 14, -21], 13: [486, 2228, 362, 174, 14, -21], 14: [850, 2228, 362, 174, 14, -21], 15: [1214, 2228, 362, 174, 14, -21], 16: [1, 2501, 362, 174, 14, -21], 17: [365, 2501, 362, 174, 14, -21], 18: [729, 2501, 362, 174, 14, -21], 19: [1093, 2501, 362, 174, 14, -21], 20: [1, 2677, 362, 174, 14, -21], 21: [365, 2677, 362, 174, 14, -21], 22: [729, 2677, 362, 174, 14, -21], 23: [1093, 2677, 362, 174, 14, -21], 24: [1, 2853, 362, 174, 14, -21], 25: [365, 2853, 362, 174, 14, -21], 26: [729, 2853, 362, 174, 14, -21], 27: [1093, 2853, 362, 174, 14, -21], 28: [1, 3029, 362, 174, 14, -21], 29: [365, 3029, 362, 174, 14, -21], 30: [729, 3029, 362, 174, 14, -21], 31: [1093, 3029, 362, 174, 14, -21], 32: [1, 3205, 362, 174, 14, -21], 33: [365, 3205, 362, 174, 14, -21], 34: [729, 3205, 362, 174, 14, -21], 35: [1093, 3205, 362, 174, 14, -21]},
    blast: {9: [1, 2228, 483, 271, -3, -149], 10: [1, 673, 507, 309, -3, -157], 11: [510, 673, 524, 309, -3, -157], 12: [1036, 673, 527, 309, -3, -157], 13: [1, 984, 528, 309, -3, -157], 14: [531, 984, 528, 309, -3, -157], 15: [1061, 984, 528, 309, -3, -157], 16: [1, 1295, 528, 309, -3, -157], 17: [531, 1295, 528, 309, -3, -157], 18: [1061, 1295, 528, 309, -3, -157], 19: [1, 1606, 528, 309, -3, -157], 20: [531, 1606, 528, 309, -3, -157], 21: [1061, 1606, 528, 309, -3, -157], 22: [1, 1917, 528, 309, -3, -157], 23: [531, 1917, 520, 305, 5, -155], 24: [1053, 1917, 511, 305, 14, -154], 25: [1015, 342, 507, 314, 22, -158], 26: [508, 342, 505, 322, 31, -162], 27: [1, 342, 505, 329, 37, -165], 28: [1016, 1, 505, 333, 41, -167], 29: [508, 1, 506, 337, 44, -169], 30: [1, 1, 505, 339, 45, -170], 31: [315, 3556, 462, 104, 88, 54], 32: [1, 3673, 462, 57, 88, 101]}
  },
  light: {
    size: [1664, 2477],
    charge: {0: [1110, 2334, 172, 115, -93, -57], 1: [1, 2334, 184, 142, -90, -76], 2: [187, 2334, 186, 142, -93, -72], 3: [375, 2334, 170, 128, -86, -61], 4: [1284, 2334, 138, 110, -70, -53], 5: [1546, 2334, 92, 77, -46, -38]},
    flash: {6: [547, 2334, 139, 120, -60, -60], 7: [688, 2334, 139, 120, -60, -60], 8: [829, 2334, 139, 120, -60, -60], 9: [970, 2334, 138, 118, -59, -59], 10: [1424, 2334, 120, 94, -47, -47]},
    blast: {9: [1373, 2004, 266, 256, -27, -142], 10: [372, 2004, 468, 306, -27, -155], 11: [842, 2004, 529, 306, -27, -155], 12: [1090, 1672, 531, 328, -27, -164], 13: [933, 340, 531, 330, -27, -165], 14: [1, 676, 531, 330, -27, -165], 15: [534, 676, 531, 330, -27, -165], 16: [1067, 676, 531, 330, -27, -165], 17: [1, 1008, 531, 330, -27, -165], 18: [534, 1008, 531, 330, -27, -165], 19: [1067, 1008, 531, 330, -27, -165], 20: [1, 1340, 531, 330, -27, -165], 21: [534, 1340, 531, 330, -27, -165], 22: [1067, 1340, 531, 330, -27, -165], 23: [1, 1672, 538, 330, -26, -165], 24: [541, 1672, 547, 330, -26, -165], 25: [384, 340, 547, 332, -25, -166], 26: [381, 1, 534, 334, -22, -167], 27: [917, 1, 455, 334, -13, -167], 28: [1, 340, 381, 334, 63, -167], 29: [1, 1, 378, 337, 66, -169], 30: [1, 2004, 369, 328, 73, -164]}
  }
};
// Fist and wind-up points of the four body poses, in effect pixels.
const FIST = { frontR: [54, -72], frontL: [-56, -72], backR: [45, -107], backL: [-47, -107] };
const WIND = { frontR: [-32, -80], frontL: [32, -80], backR: [38, -66], backL: [-38, -66] };
// Bottom to top. Light is additive.
const LAYERS = [
  ["ground", "color", 1.5], ["blast", "color", 1.51], ["blast", "light", 1.6],
  ["charge", "color", 20], ["flash", "color", 20.01], ["charge", "light", 20.1], ["flash", "light", 20.11]
];

const VERT = `
  uniform vec3 camRight; uniform vec3 camUp; uniform vec3 center;
  uniform vec4 rect; uniform vec4 uvRect; uniform vec2 pivot; uniform vec2 turn; uniform float flip;
  varying vec2 vUv;
  void main() {
    vec2 c = vec2(position.x + 0.5, 0.5 - position.y);
    vUv = uvRect.xy + c * uvRect.zw;
    vec2 p = rect.xy + c * rect.zw;
    p.x *= flip;
    p = pivot + vec2(p.x * turn.x - p.y * turn.y, p.x * turn.y + p.y * turn.x);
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

let images, loading;
export function preloadAsuraStrike() {
  if (globalThis.__roHeadless || typeof document === "undefined") return;
  return loading ??= Promise.all(["color", "light"].map(async kind => {
    const response = await fetchAsset(fetch, `assets/str/skills/asura_strike_${kind}.webp`, {}, 15000);
    if (!response.ok) throw Error("Asura strike HTTP " + response.status);
    const url = URL.createObjectURL(await response.blob());
    const image = new Image();
    try {
      image.src = url;
      await image.decode();
    } finally {
      URL.revokeObjectURL(url);
    }
    return [kind, image];
  })).then(list => { images = Object.fromEntries(list); })
    .catch(error => { loading = undefined; console.warn("Cannot load asura strike", error); });
}

function facing(dx, dy) {
  const dir = (Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 14) % 8;
  return dir <= 1 ? "frontL" : dir <= 3 ? "backL" : dir <= 5 ? "backR" : "frontR";
}

// One runtime per 3D scene. Meshes are created once and reused by later casts.
const textures = {};
const runtimes = new WeakMap();
function runtime(w3, Texture) {
  let rt = runtimes.get(w3);
  if (rt) return rt;
  const pool = [];
  function instance() {
    const V3 = w3.shared.camUp.value.constructor, Shader = w3.terrainMaterial.constructor;
    const center = { value: new V3() }, turn = { value: { x: 1, y: 0 } }, flip = { value: 1 };
    const fist = { value: { x: 0, y: 0 } }, wind = { value: { x: 0, y: 0 } };
    const none = { value: { x: 0, y: 0 } }, level = { value: { x: 1, y: 0 } };
    const parts = LAYERS.map(([layer, kind, order]) => {
      textures[kind] ??= Texture.from(images[kind]);
      const probe = w3.addGroundSprite(textures[kind], kind === "light", true);
      const Mesh = probe.mesh.constructor, Plane = probe.mesh.geometry.constructor;
      const { map, blending, side } = probe.mat;
      probe.dispose();
      if (map.minFilter !== 1003 || map.colorSpace !== "") {
        map.colorSpace = "";
        map.minFilter = map.magFilter = 1003;
        map.generateMipmaps = false;
        map.needsUpdate = true;
      }
      const rect = { value: { x: 0, y: 0, z: 0, w: 0 } }, uvRect = { value: { x: 0, y: 0, z: 0, w: 0 } };
      const mesh = new Mesh(new Plane(1, 1), new Shader({
        vertexShader: VERT, fragmentShader: FRAG,
        uniforms: { camRight: w3.shared.camRight, camUp: w3.shared.camUp, center, rect, uvRect, flip,
          pivot: layer === "ground" ? none : layer === "charge" ? wind : fist,
          turn: layer === "charge" ? level : turn, map: { value: map } },
        transparent: true, depthWrite: false, depthTest: false, blending, side
      }));
      mesh.frustumCulled = false;
      mesh.renderOrder = order;
      mesh.visible = false;
      w3.scene.add(mesh);
      w3.keep.add(mesh);
      return { mesh, rect: rect.value, uv: uvRect.value, frames: ATLAS[kind][layer], size: ATLAS[kind].size };
    });
    return {
      start(x, y, mirrored, angle, pose) {
        center.value.set(x, w3.heightAt(x, y), y);
        flip.value = mirrored ? -1 : 1;
        turn.value.x = Math.cos(angle);
        turn.value.y = Math.sin(angle);
        [fist.value.x, fist.value.y] = FIST[pose].map(v => v * SCALE);
        [wind.value.x, wind.value.y] = WIND[pose].map(v => v * SCALE);
      },
      show(frame) {
        for (const { mesh, rect, uv, frames, size } of parts) {
          const f = frames[frame];
          mesh.visible = !!f;
          if (!f) continue;
          uv.x = f[0] / size[0]; uv.y = f[1] / size[1]; uv.z = f[2] / size[0]; uv.w = f[3] / size[1];
          rect.x = f[4] * SCALE; rect.y = f[5] * SCALE; rect.z = f[2] * SCALE; rect.w = f[3] * SCALE;
        }
      }
    };
  }
  rt = { take: () => pool.pop() ?? instance(), give: item => { item.show(-1); pool.push(item); } };
  runtimes.set(w3, rt);
  return rt;
}

// Returns false while the art is still loading, so the caller can decide what to do.
export function playAsuraStrike(game, Sprite, Container, dx, dy) {
  const w3 = game?.world3d;
  if (!w3?.scene || !w3.addGroundSprite || !Sprite || !Container) return false;
  if (!images) { preloadAsuraStrike(); return false; }
  const probe = new Sprite(), Texture = probe.texture?.constructor;
  probe.destroy?.();
  if (!Texture) return false;
  const p = game.player;
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || Math.hypot(dx, dy) < 1e-6) {
    dx = p.facingX;
    dy = p.facingY;
  }
  const mirrored = dx < 0;
  const angle = Math.atan2(dy * SQUASH, Math.abs(dx)) * (mirrored ? -1 : 1);
  const rt = runtime(w3, Texture), item = rt.take();
  item.start(p.x, p.y, mirrored, angle, facing(dx, dy));
  item.show(0);
  let elapsed = 0, shown = 0;
  game.addFx({
    view: new Container(), upright: true, anchor: { x: p.x, y: p.y },
    update(ms) {
      elapsed += ms;
      const frame = Math.floor(elapsed * FPS / 1000);
      if (frame >= FRAMES) { rt.give(item); return true; }
      if (frame !== shown) item.show(shown = frame);
      return false;
    }
  }, false);
  return true;
}
