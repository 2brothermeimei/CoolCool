// The main city's day: sky, clouds, far skyline, sun and moon, river, lamps and snow.
// The colours, clouds and skyline are those of the owner's plaza (daylight.js):
//
//   06 pink > 09 pink-violet > 12 violet > 16 blue-violet > 20 blue > 04 baby blue > 06 pink
//
// One day lasts DAY_MINUTES real minutes and follows the clock, so everybody in the city
// sees the same sky. To change the pace edit DAY_MINUTES; to change a colour edit SKY.
// `light` multiplies the whole city, `night` (0-1) turns on windows, lamps and the tree.
export const DAY_MINUTES = 24;

export const SKY = [
  { hour: 0, name: "藍色", top: "#0b1a4a", low: "#375da8", river: "#324d8d", shine: "#97beff", shade: "#23336b", light: [0.66, 0.67, 0.96], night: 1, stars: 1 },
  { hour: 4, name: "粉藍色", top: "#83c3ee", low: "#d2edfa", river: "#669bc8", shine: "#fff4fb", shade: "#88a9dd", light: [0.80, 0.87, 1], night: 0.44, stars: 0.41 },
  { hour: 6, name: "粉紅色", top: "#f08fae", low: "#ffe0d3", river: "#a3add2", shine: "#fff5e6", shade: "#d593ba", light: [1, 0.925, 0.935], night: 0.06, stars: 0.085 },
  { hour: 9, name: "粉紫色", top: "#cb8ede", low: "#ffcedf", river: "#8fa6d8", shine: "#fff1ed", shade: "#ae84d0", light: [1, 0.96, 0.985], night: 0.02, stars: 0.042 },
  { hour: 12, name: "紫色", top: "#8651cf", low: "#dfbbfa", river: "#859dd9", shine: "#fff0ff", shade: "#9068c8", light: [0.985, 0.965, 1], night: 0, stars: 0.05 },
  { hour: 16, name: "紫藍色", top: "#4e4bbe", low: "#b299f9", river: "#7789cb", shine: "#f7d9ff", shade: "#6457b0", light: [0.88, 0.865, 1], night: 0.30, stars: 0.31 },
  { hour: 20, name: "藍色", top: "#102561", low: "#527fcd", river: "#355499", shine: "#b5dbff", shade: "#263f86", light: [0.71, 0.72, 1], night: 1, stars: 1 },
];

const COLOURS = ["top", "low", "river", "shine", "shade"];
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255);
const KEYS = SKY.map(key => ({ ...key, ...Object.fromEntries(COLOURS.map(name => [name, rgb(key[name])])) }));
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, low = 0, high = 1) => Math.max(low, Math.min(high, v));
const smooth = (t) => t * t * (3 - 2 * t);
const step = (a, b, v) => smooth(clamp((v - a) / (b - a)));
const wrap = (v, n) => ((v % n) + n) % n;
const noise = (k, s = 0) => wrap(Math.sin(k * 147.41 + s * 27.63 + 921.322) * 43758.5453, 1);

/** Hour of the city's day (0-24) at a real time in milliseconds. */
export function candyHour(now = Date.now()) {
  return now / 60000 / DAY_MINUTES % 1 * 24;
}

/** Every colour at an hour; nothing ever jumps. */
export function candySkyAt(hour) {
  const h = wrap(hour, 24);
  let i = KEYS.findIndex(key => key.hour > h);
  if (i < 0) i = KEYS.length;
  const a = KEYS[i - 1], b = KEYS[i % KEYS.length], t = smooth((h - a.hour) / (wrap(b.hour - a.hour, 24) || 24));
  const blend = key => a[key].map((v, k) => mix(v, b[key][k], t));
  return { name: t < 0.5 ? a.name : b.name, ...Object.fromEntries([...COLOURS, "light"].map(key => [key, blend(key)])), night: mix(a.night, b.night, t), stars: mix(a.stars, b.stars, t) };
}

/** Where sun and moon hang: turn from the north and height, in radians; null when set. */
export function candyBody(hour, moon = false) {
  const h = wrap(hour, 24), t = moon ? wrap(h - 18.5, 24) / 10.25 : (h - 4.75) / 13.75;
  if (t < 0 || t > 1) return null;
  const glow = step(0, 0.13, t) * step(1, 0.85, t);
  return { turn: moon ? mix(0.62, -0.62, t) : mix(-0.62, 0.62, t), height: 0.13 + 0.10 * Math.sin(Math.PI * t), glow };
}

// ------------------------------------------------------------ pixel pictures
const SKY_W = 1088, HORIZON = 188, TOWN = 140, FLAKES = 420;

/** Cotton-candy clouds as light levels 0-8 (8 is the dark lower edge), repeating sideways. */
function sugarClouds(rows, seed) {
  const W = SKY_W, H = HORIZON, depth = new Float32Array(W * H).fill(-999), level = new Uint8Array(W * H);
  let j = seed;
  const r = () => noise(j++, 9);
  const puff = (x, y, rx, ry, z) => {
    for (let v = Math.max(0, Math.floor(y - ry)); v <= Math.min(H - 1, Math.ceil(y + ry)); v++) {
      const ny = (v - y) / ry, d2 = 1 - ny * ny;
      if (d2 <= 0) continue;
      const sx = Math.sqrt(d2) * rx;
      for (let u = Math.ceil(x - sx); u <= x + sx; u++) {
        const k = v * W + wrap(u, W), nx = (u - x) / rx, nz = Math.sqrt(Math.max(0, d2 - nx * nx)), near = z + nz * ry;
        if (near <= depth[k]) continue;
        depth[k] = near;
        const lum = 0.48 + 0.28 * nz - 0.48 * ny - 0.206 * nx + 0.04 * Math.sin(0.47 * u + 0.3 * v) + 0.07 * noise(u, v);
        level[k] = 1 + Math.min(6, Math.floor(clamp(lum - 0.12) * 7));
      }
    }
  };
  for (const [x, y, w, h] of rows) {
    const heads = [];
    for (let n = 0; n < 11; n++) {
      const q = (n - 5) / 5, lift = 1 - q * q, rr = h * (0.22 + (0.25 + 0.51 * r()) * lift);
      const cx = x + w * 0.4 * q, cy = y - 0.3 * rr + r() * h * 0.12;
      puff(cx, cy, Math.max(rr * 1.2, 0.11 * w), rr * 0.76, 0); heads.push([cx, cy, rr]);
    }
    for (const [cx, cy, r0] of heads) for (let k = 0; k < 5; k++) {
      const a = r() * Math.PI * 2, R = r0 * (0.2 + 0.31 * r());
      puff(cx + Math.cos(a) * 0.96 * r0, cy + Math.sin(a) * 0.61 * r0, 1.34 * R, 0.86 * R, 0.11 * r0);
    }
    for (let n = 0; n < 13; n++) { const s = w * (r() - 0.5), d = h * (0.14 + r() * 0.28); puff(x + s, y + h * (0.06 + r() * 0.19), d * 1.55, d * 0.94, h * 0.37); }
    for (let n = 0; n < 7; n++) puff(x + (r() - 0.5) * w, y + h * (0.26 + r() * 0.23), r() * w * 0.12 + 2, 1 + r() * h * 0.064, h * 0.24);
  }
  for (let i = W * H - 1; i >= W; i--) if (level[i] && level[i - W] === 0) level[i] = 8;
  return level;
}

/** Far sugar roofs on the horizon. Levels: 1 hill, 2 wall, 3 side, 4 roof, 5 snow, 6 window. */
function skyline() {
  const W = SKY_W, h = TOWN, out = new Uint8Array(W * h);
  const box = (x, y, w, b, c) => {
    x = Math.round(x); y = Math.round(y); w = Math.round(w); b = Math.round(b);
    for (let v = Math.max(0, y); v < Math.min(h, y + b); v++) for (let u = x; u < x + w; u++) out[v * W + wrap(u, W)] = c;
  };
  for (let x = 0; x < W; x += 2) {
    const y = 111 + Math.floor(8 * Math.sin(x * 0.0202 + 0.41) + 5 * Math.sin(x * 0.0520) + 5 * Math.sin(x * 0.01155 + 1));
    box(x, y, 2, h - y, 1); box(x, y, 2, 1, 5);
  }
  for (let j = 0; j < 55; j++) {
    const x = Math.floor(noise(j, 421) * W), w = Math.floor(10 + noise(j, 321) * 19), y = Math.floor(106 + noise(j, 521) * 18);
    box(x, y, w, h - y, 2);
    for (let i = 0; i < w / 2; i++) box(x + i, y - i, w - 2 * i, 1, 4);
    for (let i = 3; i < w - 1; i += 6) box(x + i, y + 4, 2, 4, noise(j, i) > 0.6 ? 6 : 5);
  }
  for (const [x, y, r, d, p] of [[64, 99, 10, 17, 1], [115, 114, 8, 21, 1], [298, 108, 8, 11, 0], [354, 117, 6, 12, 1], [410, 115, 7, 19, 1], [430, 126, 10, 12, 0], [449, 107, 7, 23, 1], [465, 110, 11, 16, 0], [483, 120, 6, 13, 1], [590, 121, 7, 14, 1], [609, 115, 8, 17, 0], [638, 120, 7, 23, 1], [662, 115, 10, 15, 0], [750, 126, 10, 22, 1], [828, 107, 8, 19, 0], [940, 112, 12, 20, 0], [999, 103, 7, 22, 1], [1032, 111, 9, 14, 0]]) {
    box(x - r, y, r * 2 + 1, h - y, 2); box(x + r / 3, y, Math.ceil(r * 0.72), h - y, 3); box(x - r - 1, y, r * 2 + 3, 3, 5); box(x - r - 1, y + 4, r * 2 + 3, 2, 4);
    for (let j = -1; j <= 1; j++) if (Math.abs(j) * 6 < r) { const a = x + j * Math.round(r * 0.69); box(a - 2, y + 9, 4, 7, 3); box(a - 1, y + 8, 2, 8, 3); box(a - 1, y + 10, 2, 5, (j + p) % 3 === 0 ? 5 : 6); }
    for (let j = 0; j < d; j++) {
      const k = 1 - j / d, w = Math.floor((r + 2.5) * (p % 2 ? Math.pow(k, 1.3) : Math.sqrt(1 - (1 - k) ** 2))), v = y - j;
      box(x - w, v, 2 * w + 1, 1, 4); box(x - w, v, w * 0.5, 1, 2); box(x + w * 0.52, v, w * 0.5, 1, 3); box(x - w, v, p % 2 && j < d * 0.57 ? 2 : 1, 1, 5);
      if (j === Math.floor(0.27 * d)) box(x - w, v, 2 * w + 1, 1, 5);
    }
    box(x - r - 2, y - 1, 2 * r + 5, 1, 5); box(x, y - d - 8, 1, 9, 4); box(x - 1, y - d - 9, 3, 3, 6);
  }
  for (let x = 0; x < W; x += 2) { const y = Math.floor(129 + 3 * Math.sin(x * 0.0404 + 1) + 1.4 * Math.sin(x * 0.329) + 1.5 * Math.cos(x * 0.121) + 1.6 * noise(x)); box(x, y, 2, h - y, 3); box(x, y, 2, 2, 4); }
  box(0, h - 3, W, 3, 2); box(0, h - 1, W, 1, 5);
  return out;
}

/** One picture: red holds the near clouds, green the far clouds, blue the skyline. */
function paintSky() {
  const canvas = document.createElement("canvas"), g = Object.assign(canvas, { width: SKY_W, height: HORIZON }).getContext("2d"), image = g.createImageData(SKY_W, HORIZON), town = skyline();
  const near = sugarClouds([[18, 72, 173, 54], [133, 97, 127, 24], [284, 36, 78, 12], [395, 109, 85, 12], [790, 117, 199, 30], [930, 55, 124, 22], [1048, 86, 166, 34]], 521);
  const far = sugarClouds([[16, 135, 180, 34], [185, 132, 130, 16], [315, 145, 252, 41], [512, 140, 94, 13], [587, 151, 68, 17], [708, 147, 173, 32], [861, 146, 164, 20], [978, 142, 173, 44]], 951);
  for (let i = 0; i < near.length; i++) {
    const y = Math.floor(i / SKY_W) - (HORIZON - TOWN);
    image.data[i * 4] = near[i] * 28; image.data[i * 4 + 1] = far[i] * 28; image.data[i * 4 + 2] = y >= 0 ? town[y * SKY_W + i % SKY_W] * 28 : 0; image.data[i * 4 + 3] = 255;
  }
  g.putImageData(image, 0, 0);
  return canvas;
}

/** Sun and full moon, 64 pixels each. */
function paintBodies() {
  const canvas = Object.assign(document.createElement("canvas"), { width: 128, height: 64 }), g = canvas.getContext("2d");
  const disc = (x, y, r, c) => { g.fillStyle = c; for (let j = -r; j <= r; j++) { const w = Math.round(Math.sqrt(r * r - j * j)); g.fillRect(x - w, y + j, w * 2 + 1, 1); } };
  disc(32, 32, 20, "#ffeab7"); disc(32, 32, 19, "#fff5cd"); disc(32, 32, 15, "#fffdea");
  g.fillStyle = "#fff8df";
  for (let j = 0; j < 8; j++) for (let k = 23; k <= (j % 2 ? 26 : 30); k++) g.fillRect(Math.round(32 + k * Math.cos(j * Math.PI / 4)), Math.round(32 + k * Math.sin(j * Math.PI / 4)), 1, 1);
  disc(96, 32, 25, "#d7eaff"); disc(96, 32, 24, "#f7faff"); disc(95, 31, 21, "#e2edff"); disc(98, 31, 19, "#f3f7ff");
  for (const [a, b, r] of [[-10, -10, 4], [-12, -5, 5], [-11, 0, 3], [-3, -10, 3], [6, 7, 5], [2, 5, 4], [13, 5, 2], [0, 14, 2], [-9, 10, 2], [9, -11, 2]]) disc(96 + a, 32 + b, r, "#dfe8fc");
  return canvas;
}

const DOME_VERTEX = `
  varying vec3 vDir;
  void main() {
    vDir = position;
    vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
    gl_Position = p.xyww;
  }`;

const DOME_FRAGMENT = `
  uniform vec3 top;
  uniform vec3 low;
  uniform vec3 shine;
  uniform vec3 shade;
  uniform float stars;
  uniform float time;
  uniform float pixel;
  uniform vec4 sun;   // turn, height, glow
  uniform vec4 moon;
  uniform sampler2D paint;
  uniform sampler2D bodies;
  varying vec3 vDir;
  const float TURN = 6.2831853;
  const float ROW = 0.00192;   // height of one painted pixel in radians
  float hash(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
  vec4 body(vec2 at, vec4 b, float slot) {
    vec2 p = floor(vec2((at.x - b.x) * cos(b.y), b.y - at.y) / ROW / 1.35 + 32.0);
    if (b.z <= 0.0 || min(p.x, p.y) < 0.0 || max(p.x, p.y) > 63.0) return vec4(0.0);
    vec4 c = texture2D(bodies, vec2((p.x + 0.5 + slot * 64.0) / 128.0, (p.y + 0.5) / 64.0));
    return vec4(c.rgb, step(0.5, c.a) * b.z);
  }
  float level(vec2 at, float drift, int k) {
    float row = floor(at.y / ROW);
    if (row < 0.0 || row > ${HORIZON - 1}.0) return 0.0;
    float u = (floor(fract(at.x / TURN * 3.0 + drift) * ${SKY_W}.0) + 0.5) / ${SKY_W}.0;
    vec3 c = texture2D(paint, vec2(u, 1.0 - (row + 0.5) / ${HORIZON}.0)).rgb;
    return floor((k == 0 ? c.r : k == 1 ? c.g : c.b) * 255.0 / 28.0 + 0.5);
  }
  float lit(float n) { return n < 1.5 ? 0.045 : n < 2.5 ? 0.13 : n < 3.5 ? 0.20 : n < 4.5 ? 0.34 : n < 5.5 ? 0.48 : n < 6.5 ? 0.69 : n < 7.5 ? 0.89 : 1.0; }
  void main() {
    vec3 d = normalize(vDir);
    vec2 at = vec2(atan(d.x, -d.z), asin(clamp(d.y, -1.0, 1.0)));   // turn from the north, height
    vec2 s = floor(gl_FragCoord.xy / pixel), b2 = mod(s, 2.0), b4 = floor(mod(s, 4.0) * 0.5);
    float dither = (mod(b2.x * 2.0 + b2.y * 3.0, 4.0) * 4.0 + mod(b4.x * 2.0 + b4.y * 3.0, 4.0) + 0.5) / 16.0 - 0.5;
    float h = clamp(1.0 - at.y / (ROW * ${HORIZON}.0), 0.0, 1.0);
    h = floor((0.84 * h + 0.16 * h * h) * 40.0 + dither * 0.6) / 40.0;
    vec3 c = mix(top, low, clamp(h, 0.0, 1.0));
    if (at.y > 0.02) {                                              // stars on the pixel grid
      vec2 grid = floor(vec2(at.x, at.y) / ROW), cell = floor(grid / 24.0), f = mod(grid, 24.0);
      float n = hash(cell), k = 0.34 + 0.66 * (0.5 + 0.5 * cos(0.8 * time * (1.0 + n) + n * 19.0));
      vec2 q = abs(f - floor(6.0 + 12.0 * vec2(hash(cell + 3.0), hash(cell + 5.0))));
      float r = n > 0.93 ? 4.0 : n > 0.80 ? 2.0 : 0.0;
      float on = n > 0.35 && ((q.x < 0.5 && q.y <= r) || (q.y < 0.5 && q.x <= r)) ? 1.0 : 0.0;
      c = mix(c, n > 0.86 ? vec3(1.0, 0.965, 0.81) : vec3(0.95, 0.98, 1.0), on * k * clamp(stars + (r > 0.0 ? 0.21 : 0.0), 0.0, 1.0));
    }
    float ds = distance(vec2((at.x - sun.x) * cos(at.y), at.y), vec2(0.0, sun.y)), dm = distance(vec2((at.x - moon.x) * cos(at.y), at.y), vec2(0.0, moon.y));
    c = mix(c, vec3(1.0, 0.92, 0.73), sun.z * 0.55 * floor(pow(max(0.0, 1.0 - ds / 0.24), 2.0) * 12.0 + dither * 0.6) / 12.0);
    c = mix(c, vec3(0.73, 0.86, 1.0), moon.z * 0.55 * max(0.0, floor(pow(max(0.0, 1.0 - dm / 0.24), 2.0) * 12.0 + dither * 0.6) / 12.0));
    vec4 b = body(at, sun, 0.0);
    c = mix(c, b.rgb, b.a);
    b = body(at, moon, 1.0);
    c = mix(c, b.rgb, b.a);
    float n = level(at, sin(time * 0.0436) * 0.018, 1);
    if (n > 0.5) c = mix(mix(shade, low, 0.55), mix(shine, low, 0.42), lit(n));
    n = level(at, sin(time * 0.0654 - 0.68) * 0.032 + time * 0.0002, 0);
    if (n > 0.5) c = mix(shade, mix(shine, low, 0.02), lit(n));
    n = level(at, 0.0, 2);
    if (n > 0.5) c = n < 1.5 ? mix(low, shade, 0.32) : n < 2.5 ? mix(low, shade, 0.45) : n < 3.5 ? mix(low, shade, 0.74) : n < 4.5 ? mix(low, shade, 0.64) : n < 5.5 ? mix(low, shine, 0.42) : mix(mix(low, shine, 0.66), vec3(1.0, 0.835, 0.576), stars * 0.96);
    c = mix(low, c, step(0.0, at.y));                               // below the horizon lies the far mist
    gl_FragColor = vec4(c, 1.0);
  }`;

const HALO_VERTEX = `
  attribute vec3 corner;   // x, y of the corner, size
  attribute float seed;
  uniform float night;
  uniform float time;
  varying vec2 vAt;
  varying float vGlow;
  void main() {
    vAt = corner.xy;
    vGlow = night * (0.90 + 0.10 * sin(time * 1.7 + seed * 5.1));
    vec4 p = modelViewMatrix * vec4(position, 1.0);
    p.xy += corner.xy * corner.z;
    p.z += corner.z * 0.5;
    gl_Position = projectionMatrix * p;
  }`;

const HALO_FRAGMENT = `
  varying vec2 vAt;
  varying float vGlow;
  void main() {
    float k = max(0.0, 1.0 - length(vAt));
    k = floor(k * k * 14.0 + 0.5) / 14.0;
    gl_FragColor = vec4(vec3(1.0, 0.76, 0.46) * k * vGlow * 0.42, 1.0);
  }`;

// Snow falls in a box that travels with the player.
const SNOW_VERTEX = `
  attribute vec4 flake;    // x, y, z in the box (0-1) and size
  attribute vec2 corner;
  uniform float time;
  uniform vec3 middle;
  uniform vec3 room;
  varying float vFade;
  varying vec2 vAt;
  void main() {
    vec3 q = flake.xyz;
    q.y = fract(q.y - time * (0.020 + 0.022 * fract(flake.x * 7.3)));
    q.x += sin(time * 0.5 + flake.z * 40.0) * 0.012;
    q.xz = fract(q.xz - middle.xz / room.xz) - 0.5;
    vec3 p = vec3(middle.x + q.x * room.x, middle.y + q.y * room.y, middle.z + q.z * room.z);
    vFade = smoothstep(0.0, 0.10, q.y) * smoothstep(1.0, 0.85, q.y) * smoothstep(0.5, 0.42, max(abs(q.x), abs(q.z)));
    vAt = corner;
    vec4 v = viewMatrix * vec4(p, 1.0);
    vFade *= smoothstep(180.0, 420.0, -v.z);                     // none right in front of the eyes
    v.xy += corner * flake.w * clamp(-v.z / 900.0, 0.35, 1.6);
    gl_Position = projectionMatrix * v;
  }`;

const SNOW_FRAGMENT = `
  uniform float power;
  varying float vFade;
  varying vec2 vAt;
  void main() {
    vec2 q = floor((vAt * 0.5 + 0.5) * 5.0) - 2.0;                // a five-pixel flake
    if (abs(q.x) + abs(q.y) > 2.5) discard;
    gl_FragColor = vec4(1.0, 0.99, 0.97, vFade * power * (abs(q.x) + abs(q.y) > 1.5 ? 0.55 : 0.95));
  }`;

// Lamps, trees and flowers are pictures that always face the player, like the characters.
const CARD_VERTEX = `
  attribute vec3 foot;
  attribute vec2 corner;
  uniform vec3 camRight;
  uniform vec3 camUp;
  varying vec2 vUv;
  varying vec3 vN;
  varying vec3 vWorld;
  void main() {
    vUv = uv;
    vN = vec3(0.0, 1.0, 0.0);
    vWorld = foot;
    gl_Position = projectionMatrix * viewMatrix * vec4(foot + camRight * corner.x + camUp * corner.y, 1.0);
  }`;

// Pixel art stays sharp when it is large and calm when it is small: the border between two pixels is
// exactly one screen pixel wide, and far away the graphics card's smaller copies take over.
const CRISP = `
  vec4 crisp(sampler2D sheet, vec2 at) {
    vec2 size = vec2(textureSize(sheet, 0)), p = at * size, dx = dFdx(at), dy = dFdy(at);
    vec2 wide = clamp((abs(dx) + abs(dy)) * size, 0.0001, 1.0), seam = floor(p + 0.5);
    return textureGrad(sheet, (seam + clamp((p - seam) / wide, -0.5, 0.5)) / size, dx * 0.8, dy * 0.8);
  }
`;

// Behind a house or the tree the player shows through a soft round gap in whatever stands in front.
// When the camera itself comes close to one of them, that one fades away as a whole.
const number = v => v.toFixed(3);
const within = s => {
  if (!s.box) return `vWorld.y > ${number(s.base)} && distance(vWorld.xz, vec2(${number(s.x)}, ${number(s.y)})) < ${number(s.r)}`;
  const { half, back, front, rail, turn } = s.box, c = Math.cos(turn), n = Math.sin(turn);        // the railing right behind a house stays
  return `vWorld.y > ${number(s.floor)} && abs(dot(vWorld.xz - vec2(${number(s.x)}, ${number(s.y)}), vec2(${number(c)}, ${number(-n)}))) < ${number(half)}
      && abs(dot(vWorld.xz - vec2(${number(s.x)}, ${number(s.y)}), vec2(${number(n)}, ${number(c)})) - ${number((front - back) / 2)} - (vWorld.y > ${number(s.base)} ? 0.0 : ${number(rail / 2)})) < ${number((front + back) / 2)} - (vWorld.y > ${number(s.base)} ? 0.0 : ${number(rail / 2)})`;
};
const MESH = "fract(mod(floor(gl_FragCoord.x / 2.0), 4.0) * 0.5 + mod(floor(gl_FragCoord.y / 2.0), 4.0) * 0.25 + mod(floor(gl_FragCoord.x / 2.0) + floor(gl_FragCoord.y / 2.0), 2.0) * 0.375)";
const peekShader = solids => `${solids.map((s, i) => `
    if (gone[${i}] > 0.0 && ${within(s)} && gone[${i}] > ${MESH}) discard;`).join("")}
    vec3 way = peek.xyz - cameraPosition;
    float along = dot(vWorld - cameraPosition, way) / dot(way, way);
    if ((1.0 - along) * length(way) > 46.0 && vWorld.y > peek.y + 50.0) {     // stairs and railings never open
      if (distance(vWorld, cameraPosition + way * along) < peek.w * (0.72 + 0.28 * ${MESH})) discard;
    }`;

// ------------------------------------------------------------ in the game ---
/** The 3D world does not hand out its library, so take the classes from what it already made. */
function classes(world) {
  const { waterMesh, waterMaterial, waterFrames } = world, position = waterMesh.geometry.getAttribute("position");
  return { Mesh: waterMesh.constructor, Shader: waterMaterial.constructor, Geometry: waterMesh.geometry.constructor, Floats: position.constructor, Texture: waterFrames[0].constructor };
}

/** Frames per second the player asked for in the settings, 60 at most. */
function wantedSpeed() {
  try {
    const { fpsCap, fpsLimit } = JSON.parse(localStorage.getItem("ro-survivors:settings")) ?? {};
    return fpsCap ? Math.min(60, fpsLimit || 60) : 60;
  } catch { return 60; }
}

export class CandySky {
  /** @param world the game's 3D world, already holding the city map */
  constructor(world) {
    this.world = world;
    this.fixedHour = null;          // tests and previews can stop the clock here
    this.snow = true;
    this.pace = { wanted: wantedSpeed(), last: 0, start: 0, frames: 0, slow: 0, steps: 0 };      // null keeps every pixel, for pictures
    const h = world.hScale, { width, height, zoom } = world.map, px = (v, side) => (v + side * zoom / 2) * h;
    this.lights = (world.map.models.lights ?? []).map(([x, z, r, k, y, size]) => ({ x: px(x, width), y: px(z, height), r: r * h, k, h: y * h, size: size * h }));
    this.solids = (world.map.models.solids ?? []).map(({ at: [x, z], r, floor = 0, base, top, near, box }) => ({
      x: px(x, width), y: px(z, height), r: r * h, floor: floor * h, base: base * h, top: top * h, near: near * h,
      box: box && { half: box[0] * h, back: box[1] * h, front: box[2] * h, rail: box[3] * h, turn: box[4] * Math.PI / 180 },
    }));
    this.gone = { value: this.solids.map(() => 0) };                 // how far each of them has faded, 0-1
    this.meshes = [];
    this.saved = null;
    this.nearest = [];
    this.peek = { value: world.atmos.fireLights.value[0].clone().set(0, 0, 0, 0) };
    this.build();
  }

  build() {
    const { world } = this, { models } = world.map, { Mesh, Shader, Geometry, Floats, Texture } = classes(world), V = world.target;
    const vec = (...v) => ({ value: V.clone().set(...v) }), four = () => ({ value: world.atmos.fireLights.value[0].clone().set(0, 0, 0, 0) });
    const picture = (canvas, repeat) => Object.assign(new Texture(canvas), { magFilter: 1003, minFilter: 1003, generateMipmaps: false, flipY: false, wrapS: repeat ? 1000 : 1001, needsUpdate: true });
    const add = (geometry, material, order) => {
      const mesh = new Mesh(geometry, material);
      mesh.frustumCulled = false; mesh.renderOrder = order;
      world.scene.add(mesh); world.keep.add(mesh); this.meshes.push(mesh);
      return mesh;
    };
    const quad = [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]];
    this.pictures = [picture(paintSky(), true), picture(paintBodies(), false)];
    // sky: a ball around the camera at the greatest depth, painted only where nothing stands in front
    const points = [], n = 24, m = 12;
    for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
      const at = (a, b) => { const u = a / n * 2 * Math.PI, v = (b / m - 0.5) * Math.PI; return [Math.cos(v) * Math.sin(u), Math.sin(v), Math.cos(v) * Math.cos(u)]; };
      points.push(...at(i, j), ...at(i + 1, j), ...at(i + 1, j + 1), ...at(i, j), ...at(i + 1, j + 1), ...at(i, j + 1));
    }
    const ball = new Geometry();
    ball.setAttribute("position", new Floats(points, 3));
    this.sky = { top: vec(0, 0, 0), low: vec(0, 0, 0), river: vec(0, 0, 0), shine: vec(0, 0, 0), shade: vec(0, 0, 0), stars: { value: 0 }, night: { value: 0 }, time: { value: 0 }, pixel: { value: 2 }, sun: four(), moon: four(), paint: { value: this.pictures[0] }, bodies: { value: this.pictures[1] } };
    add(ball, new Shader({ vertexShader: DOME_VERTEX, fragmentShader: DOME_FRAGMENT, uniforms: this.sky, side: 2, depthWrite: false }), 0.5);
    // soft light around lamps and the star on the tree
    const place = [], corner = [], seed = [];
    this.lights.forEach((light, i) => { if (light.size) for (const [x, y] of quad) { place.push(light.x, light.h, light.y); corner.push(x, y, light.size); seed.push(i); } });
    if (place.length) {
      const halo = new Geometry();
      halo.setAttribute("position", new Floats(place, 3)); halo.setAttribute("corner", new Floats(corner, 3)); halo.setAttribute("seed", new Floats(seed, 1));
      this.halos = add(halo, new Shader({ vertexShader: HALO_VERTEX, fragmentShader: HALO_FRAGMENT, uniforms: { night: this.sky.night, time: this.sky.time }, transparent: true, depthWrite: false, blending: 2, side: 2 }), 3);
    }
    const flake = [], edge = [];
    for (let i = 0; i < FLAKES; i++) for (const [x, y] of quad) { flake.push(noise(i, 1), noise(i, 2), noise(i, 3), 2.6 + 3.2 * noise(i, 4) ** 3); edge.push(x, y); }
    const snow = new Geometry();
    snow.setAttribute("position", new Floats(new Array(FLAKES * 18).fill(0), 3)); snow.setAttribute("flake", new Floats(flake, 4)); snow.setAttribute("corner", new Floats(edge, 2));
    this.fall = { time: this.sky.time, middle: vec(0, 0, 0), room: vec(270 * world.hScale, 66 * world.hScale, 270 * world.hScale), power: { value: 0.8 } };
    this.flakes = add(snow, new Shader({ vertexShader: SNOW_VERTEX, fragmentShader: SNOW_FRAGMENT, uniforms: this.fall, transparent: true, depthWrite: false, side: 2 }), 4);
    // Cut-out pictures arrive multiplied by their alpha, so divide it out again. An alpha of 0 is empty,
    // 204 is solid and 255 are windows, lamps and bulbs, which keep shining in the dark.
    const warm = shader => shader.replace("vec3(1.0, 0.6, 0.28) * fire", "vec3(1.05, 0.70, 0.22) * fire");
    const peek = peekShader(this.solids), cards = new Set(models.cards ?? []), lit = new Set(models.lit ?? []), outline = new Set(models.outline ?? []);
    const smooth_ = world.renderer.getContext().getContextAttributes()?.antialias === true;
    for (const material of world.modelMaterials) {
      const sheet = material.userData.tex;
      let shader = warm(material.fragmentShader).replace("vec4 t = texture2D(map, vUv);", outline.has(sheet) ? "vec4 t = texture2D(map, vUv);" : "vec4 t = crisp(map, vUv);")
        .replace("if (t.a < 0.5) discard;", "float solid = t.a / 0.8;\n    if (solid < " + (smooth_ ? "0.06" : "0.5") + ") discard;\n    t.rgb /= t.a;\n" + peek)
        .replace("void main() {", CRISP + "  uniform vec4 peek;\n" + (this.solids.length ? `  uniform float gone[${this.solids.length}];\n` : "") + "  uniform float night;\n  void main() {");
      material.uniforms.peek = this.peek; material.uniforms.gone = this.gone; material.uniforms.night = this.sky.night;
      const edge = smooth_ ? "clamp((solid - 0.5) / max(fwidth(solid), 0.001) + 0.5, 0.0, 1.0)" : "1.0";
      shader = shader.replace("gl_FragColor = vec4(atmos(c), 1.0);", lit.has(sheet)
        ? `float on = smoothstep(0.86, 0.97, t.a) * smoothstep(0.0, 0.75, night);\n    gl_FragColor = vec4(mix(atmos(c), t.rgb * vec3(1.08, 0.99, 0.86), on), ${edge});`
        : `gl_FragColor = vec4(atmos(c), ${edge});`);
      material.alphaToCoverage = smooth_ && !outline.has(sheet);
      if (outline.has(sheet)) material.side = 0;                    // only the far side of the shell shows, as a line around the model
      else if (!cards.has(sheet)) material.side = 1;                // build.py turns every face outwards, so the inside need not be drawn
      material.fragmentShader = shader; material.needsUpdate = true;
    }
    // houses and tree first: the ground and the river then skip every pixel behind them
    world.scene.traverse(mesh => { if (world.modelMaterials.includes(mesh.material)) mesh.renderOrder = -1; });
    this.turnCards(cards, Floats);
    const ground = world.terrainMaterial;
    ground.fragmentShader = warm(ground.fragmentShader).replaceAll("texture2D(atlas,", "crisp(atlas,").replace("void main() {", CRISP + "  void main() {"); ground.needsUpdate = true;
    // the soda river mirrors the sky
    const water = world.waterMaterial;
    Object.assign(water.uniforms, { river: this.sky.river, shine: this.sky.shine, night: this.sky.night });
    water.fragmentShader = warm(water.fragmentShader).replace("uniform float alpha;", "uniform float alpha;\n  uniform vec3 river;\n  uniform vec3 shine;\n  uniform float night;")
      .replace("gl_FragColor = vec4(atmos(c)", "float streak = clamp((dot(c, vec3(0.30, 0.55, 0.15)) - 0.60) / 0.30, 0.0, 1.0);\n    c = mix(c, mix(river * mix(0.94, 1.0, streak), shine, 0.36 * streak), 0.80);\n    gl_FragColor = vec4(mix(atmos(c), c, 0.35 * night * streak)");
    water.needsUpdate = true;
  }

  turnCards(wanted, Floats) {
    this.world.scene.traverse(mesh => {
      if (!wanted.has(mesh.material?.userData?.tex)) return;
      const { geometry, material } = mesh, p = geometry.getAttribute("position").array, foot = [], corner = [];
      for (let i = 0; i < p.length; i += 18) {                 // six points make one picture
        let x0 = 1e9, x1 = -1e9, y0 = 1e9;
        for (let k = i; k < i + 18; k += 3) { x0 = Math.min(x0, p[k]); x1 = Math.max(x1, p[k]); y0 = Math.min(y0, p[k + 1]); }
        for (let k = i; k < i + 18; k += 3) { foot.push((x0 + x1) / 2, y0, p[i + 2]); corner.push(p[k] - (x0 + x1) / 2, p[k + 1] - y0); }
      }
      geometry.setAttribute("foot", new Floats(foot, 3)); geometry.setAttribute("corner", new Floats(corner, 2));
      material.uniforms.camRight = this.world.shared.camRight; material.uniforms.camUp = this.lift = { value: this.world.target.clone().set(0, 1, 0) };
      material.vertexShader = CARD_VERTEX; material.needsUpdate = true; mesh.frustumCulled = false;
    });
  }

  /** Every frame, after the camera has moved. */
  update(player, zoom = 0, seconds = performance.now() / 1000) {
    const { world, sky } = this, { atmos } = world, hour = this.hour = this.fixedHour ?? candyHour(), now = this.now = candySkyAt(hour);
    if (!this.saved) this.saved = { tint: atmos.envTint.value.clone(), fog: atmos.fogColor.value.clone(), light: atmos.playerLight.value, boost: atmos.lightBoost.value, radius: atmos.lightRadius.value };
    atmos.envTint.value.set(...now.light); atmos.fogColor.value.set(...now.low);
    atmos.playerLight.value = 0.18 * now.night; atmos.lightRadius.value = 260; atmos.lightBoost.value = 1;
    const hex = now.low.reduce((v, c) => v * 256 + Math.round(c * 255), 0);
    if (hex !== this.clear) world.renderer.setClearColor(this.clear = hex);
    for (const name of COLOURS) sky[name].value.set(...now[name]);
    sky.night.value = now.night; sky.stars.value = now.stars; sky.time.value = seconds % 100000;
    sky.pixel.value = Math.max(2, Math.round(2 * world.renderer.getPixelRatio()));
    for (const [key, moon] of [["sun", false], ["moon", true]]) { const at = candyBody(hour, moon); sky[key].value.set(at?.turn ?? 0, at?.height ?? 0, at?.glow ?? 0, 0); }
    // the game draws at most twelve warm lights: use those closest to the player
    const fires = atmos.fireLights.value;
    if (now.night > 0.01) this.nearest = this.lights.slice().sort((a, b) => Math.hypot(a.x - player.x, a.y - player.y) - Math.hypot(b.x - player.x, b.y - player.y));
    fires.forEach((fire, i) => { const light = this.nearest[i]; light && now.night > 0.01 ? fire.set(light.x, light.y, light.r, light.k * now.night) : fire.set(0, 0, 1, 0); });
    if (this.halos) this.halos.visible = now.night > 0.02;
    // clear air: the whole plaza stays readable, only the far shore melts into the sky
    if (atmos.farFog.value.y > 0) atmos.farFog.value.set(Math.max(1500, atmos.farFog.value.x), Math.max(3900, atmos.farFog.value.y));
    const y = world.heightAt(player.x, player.y);
    this.peek.value.set(player.x, y + 46, player.y, 92);
    const eye = world.perspective.position;
    this.solids.forEach((s, i) => { this.gone.value[i] = (1 - step(s.r + s.near, s.r + s.near * 2, Math.hypot(eye.x - s.x, eye.z - s.y))) * (1 - step(s.top, s.top * 1.25, eye.y)); });
    this.flakes.visible = this.snow; this.fall.middle.value.set(player.x, y - 20, player.y); this.fall.power.value = 0.62 + 0.30 * now.stars;
    // pictures keep their height when the camera looks down, but less than the characters do
    if (this.lift) this.lift.value.set(0, mix(1, world.shared.camUp.value.y, 0.72), 0);
    this.lookUp(zoom);
    this.keepPace(seconds);
  }

  /** A device that stays slow for four seconds draws fewer pixels, one small step at a time. */
  keepPace(seconds) {
    const p = this.pace;
    if (!p) return;
    if (!(seconds - p.last < 0.5) || document.hidden) { p.start = seconds; p.frames = p.slow = 0; }
    p.last = seconds; p.frames++;
    if (seconds - p.start < 1) return;
    const speed = p.frames / (seconds - p.start), { renderer } = this.world, ratio = renderer.getPixelRatio();
    p.slow = speed < p.wanted * 0.55 ? p.slow + 1 : 0; p.start = seconds; p.frames = 0;
    if (p.slow < 4 || p.steps >= 3 || ratio <= 0.75) return;
    renderer.setPixelRatio(Math.max(0.75, ratio * 0.8)); p.steps++; p.slow = 0;
  }

  /** Close to the ground the camera lifts its eyes a little, so the sky can be seen. */
  lookUp(zoom) {
    const k = smooth(clamp((zoom - 0.66) / 0.34));
    if (k <= 0) return;
    const camera = this.world.perspective;
    camera.rotateX(k * 0.17); camera.updateMatrixWorld();
  }

  dispose() {
    const { world, saved } = this, { atmos } = world;
    for (const mesh of this.meshes) { world.scene.remove(mesh); mesh.geometry.dispose(); mesh.material.dispose(); }
    for (const picture of this.pictures) picture.dispose();
    if (!saved) return;
    atmos.envTint.value.copy(saved.tint); atmos.fogColor.value.copy(saved.fog);
    atmos.playerLight.value = saved.light; atmos.lightBoost.value = saved.boost; atmos.lightRadius.value = saved.radius;
    atmos.fireLights.value.forEach(fire => fire.set(0, 0, 1, 0));
  }
}
