import { fetchAsset } from "./standalone-asset-timeout.js";
import { assassinCandyClips } from "./standalone-assassin-candy-frames.js";

export const hasAssassinCandy = id => Object.hasOwn(assassinCandyClips, id);
const folder = "assets/str/skills/";
const loaded = new Map(), pending = new Map();
const textureCache = new WeakMap();
const pixelsPerUnit = .64; // Authoring camera horizontal scale, not a hit radius.

async function loadImage(name) {
  const response = await fetchAsset(fetch, folder + name, {}, 15000);
  if (!response.ok) throw Error("Candy assassin FX HTTP " + response.status);
  const url = URL.createObjectURL(await response.blob());
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    loaded.set(name, image);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function preloadAssassinCandy(id) {
  if (!hasAssassinCandy(id) || globalThis.__roHeadless || typeof document === "undefined") return;
  return Promise.all(assassinCandyClips[id].tracks.map(({ image }) => {
    if (loaded.has(image)) return;
    if (!pending.has(image)) {
      pending.set(image, loadImage(image)
        .catch(error => console.warn("Cannot load candy assassin FX", image, error))
        .finally(() => pending.delete(image)));
    }
    return pending.get(image);
  }));
}

const VERT = `
  uniform vec3 camRight; uniform vec3 camUp; uniform vec3 center;
  uniform vec4 rect; uniform vec4 uvRect; uniform vec2 turn;
  varying vec2 vUv;
  void main() {
    vec2 uv = vec2(position.x + 0.5, 0.5 - position.y);
    vUv = uvRect.xy + uv * uvRect.zw;
    vec2 p = rect.xy + uv * rect.zw;
    vec2 q = vec2(p.x * turn.x - p.y * turn.y, p.x * turn.y + p.y * turn.x);
    gl_Position = projectionMatrix * viewMatrix * vec4(center + camRight*q.x - camUp*q.y, 1.0);
  }`;
const FRAG = `
  uniform sampler2D map;
  varying vec2 vUv;
  void main() {
    vec4 color = texture2D(map, vUv);
    if (color.a <= 0.004) discard;
    gl_FragColor = color;
  }`;

export function assassinCandyFrame(id, elapsed) {
  const c = assassinCandyClips[id];
  if (!c || elapsed < 0 || elapsed >= c.duration) return -1;
  return Math.min(c.tracks[0].frames.length - 1, Math.floor(elapsed * c.fps / 1000));
}

function direction(game, at) {
  const p = game.player;
  if (!p) return 0;
  const a = game.screenPos?.(p.x, p.y), b = game.screenPos?.(at.x, at.y);
  const dx = b && a ? b.x - a.x : at.x - p.x;
  const dy = b && a ? b.y - a.y : (at.y - p.y) * .75;
  return Math.hypot(dx, dy) > .001 ? Math.atan2(dy, dx)
    : Math.atan2((p.facingY || 0) * .75, p.facingX || 1);
}

function part(world, Texture, track, at, angle, scale) {
  const image = loaded.get(track.image);
  if (!textureCache.has(image)) textureCache.set(image, Texture.from(image));
  const probe = world.addGroundSprite(textureCache.get(image), false);
  const Mesh = probe.mesh.constructor, Plane = probe.mesh.geometry.constructor, Shader = world.terrainMaterial.constructor;
  const { map, side, blending } = probe.mat;
  probe.dispose();
  if (map.minFilter !== 1003 || map.magFilter !== 1003 || map.generateMipmaps) {
    map.minFilter = map.magFilter = 1003;
    map.generateMipmaps = false;
    map.needsUpdate = true;
  }
  const V3 = world.shared.camUp.value.constructor;
  const center = new V3(at.x, world.heightAt(at.x, at.y), at.y);
  const rect = { x: 0, y: 0, z: 0, w: 0 }, uvRect = { ...rect };
  const cs = Math.cos(angle), sn = Math.sin(angle);
  const mesh = new Mesh(new Plane(1, 1), new Shader({
    vertexShader: VERT, fragmentShader: FRAG,
    uniforms: { camRight: world.shared.camRight, camUp: world.shared.camUp, center: { value: center },
      rect: { value: rect }, uvRect: { value: uvRect }, turn: { value: track.turn ? { x: cs, y: sn } : { x: 1, y: 0 } },
      map: { value: map } },
    transparent: true, depthWrite: false, depthTest: false, blending, side,
  }));
  mesh.renderOrder = track.order;
  mesh.frustumCulled = false;
  world.scene.add(mesh);
  world.keep.add(mesh);
  return {
    show(frame) {
      const [x, y, w, h] = track.frames[frame];
      const u = track.offsets?.[frame] ?? 0;
      // Rotate the echo's displacement, not the silhouette. Only the blade rotates.
      Object.assign(rect, { x: (-track.pivot[0] + u * (cs - 1)) * scale,
        y: (-track.pivot[1] + u * sn) * scale, z: w * scale, w: h * scale });
      const [aw, ah] = track.size;
      Object.assign(uvRect, { x: x / aw, y: y / ah, z: w / aw, w: h / ah });
    },
    dispose() {
      world.keep.delete(mesh);
      world.scene.remove(mesh);
      mesh.geometry.dispose();
      mesh.material.dispose();
    },
  };
}

export function playAssassinCandy(game, Container, Sprite, id, at) {
  if (!hasAssassinCandy(id) || !Number.isFinite(at?.x) || !Number.isFinite(at?.y)) return false;
  const world = game?.world3d;
  if (!world?.scene || !world.keep || !world.shared?.camUp || !world.addGroundSprite || !Container || !Sprite) return false;
  const c = assassinCandyClips[id];
  const tracks = c.tracks.filter(t => !t.target || at.target?.def?.id === t.target);
  if (tracks.some(t => !loaded.has(t.image))) {
    preloadAssassinCandy(id);
    return false;
  }
  const sprite = new Sprite(), Texture = sprite.texture?.constructor;
  sprite.destroy();
  if (!Texture?.from) return false;
  const angle = id === "advanced_soul_rend" ? direction(game, at) : 0;
  const nodes = tracks.map(t => part(world, Texture, t, at, angle, 1 / pixelsPerUnit));
  const view = new Container();
  const destroy = view.destroy.bind(view);
  let closed = false;
  view.destroy = (...args) => {
    if (!closed) {
      closed = true;
      nodes.forEach(n => n.dispose());
    }
    return destroy(...args);
  };
  let elapsed = 0, shown = 0;
  nodes.forEach(n => n.show(0));
  game.addFx({
    view, upright: true, animation: id, anchor: { x: at.x, y: at.y },
    update(ms) {
      elapsed += ms;
      const i = assassinCandyFrame(id, elapsed);
      if (i < 0) return true;
      if (i !== shown) nodes.forEach(n => n.show(i));
      shown = i;
      return false;
    },
  });
  return true;
}
