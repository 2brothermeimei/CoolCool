// 阿修羅霸凰拳 asura_strike — user-approved faithful reconstruction (Candy Kingdom pixelfx v3).
// Rendering runtime adapted from pixelfx (https://github.com/patch-gg/pixelfx), Copyright (c) 2026 Patch, MIT License;
// sim code adapts Sprite Fusion pixel art VFX (https://www.spritefusion.com/pixel-art-vfx), Copyright (c) 2026 Hugo Duprez, MIT License.
// MIT permission notice: see standalone-asura-strike-vfx.LICENSE.txt
var __defProp = Object.defineProperty;
var __export = (target, all) => {
  for (var name in all)
    __defProp(target, name, { get: all[name], enumerable: true });
};

// pixelfx-core/math.js
var TAU = Math.PI * 2;
var clamp = (x, a = 0, b = 1) => x < a ? a : x > b ? b : x;
var lerp = (a, b, t) => a + (b - a) * t;
var seg = (t, t0, t1) => clamp((t - t0) / (t1 - t0));
var smooth = (e0, e1, x) => {
  const t = seg(x, e0, e1);
  return t * t * (3 - 2 * t);
};
var ease = {
  linear: (t) => t,
  inQuad: (t) => t * t,
  outQuad: (t) => 1 - (1 - t) * (1 - t),
  inOutQuad: (t) => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
  inCubic: (t) => t * t * t,
  outCubic: (t) => 1 - Math.pow(1 - t, 3),
  inOutCubic: (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2,
  inQuart: (t) => t * t * t * t,
  outQuart: (t) => 1 - Math.pow(1 - t, 4),
  inExpo: (t) => t <= 0 ? 0 : Math.pow(2, 10 * t - 10),
  outExpo: (t) => t >= 1 ? 1 : 1 - Math.pow(2, -10 * t),
  inSine: (t) => 1 - Math.cos(t * Math.PI / 2),
  outSine: (t) => Math.sin(t * Math.PI / 2),
  inOutSine: (t) => -(Math.cos(Math.PI * t) - 1) / 2,
  inBack: (t, s = 1.70158) => t <= 0 ? 0 : t >= 1 ? 1 : (s + 1) * t * t * t - s * t * t,
  outBack: (t, s = 1.70158) => t <= 0 ? 0 : t >= 1 ? 1 : 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2),
  outElastic: (t) => t <= 0 ? 0 : t >= 1 ? 1 : Math.pow(2, -10 * t) * Math.sin((t * 10 - 0.75) * (2 * Math.PI / 3)) + 1,
  outBounce: (t) => {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  }
};
function hash(...ns) {
  let h = 2654435769;
  for (const n of ns) {
    h = Math.imul(h ^ (n | 0), 2246822507);
    h ^= h >>> 13;
    h = Math.imul(h, 3266489909);
    h ^= h >>> 16;
  }
  return h >>> 0;
}
var rand = (...ns) => hash(...ns) / 4294967296;
var Rng = class {
  constructor(seed = 1) {
    this.s = seed >>> 0 || 1;
  }
  next() {
    let t = this.s = this.s + 1831565813 >>> 0;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  }
  range(a, b) {
    return a + (b - a) * this.next();
  }
  int(a, b) {
    return Math.floor(this.range(a, b + 1));
  }
  chance(p) {
    return this.next() < p;
  }
  sign() {
    return this.next() < 0.5 ? -1 : 1;
  }
  pick(list) {
    return list[Math.floor(this.next() * list.length)];
  }
  /** Roughly normal, mean 0, sd 1. */
  gauss() {
    return (this.next() + this.next() + this.next() + this.next() - 2) * 1.732;
  }
};
function noise(x, seed = 0) {
  const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f);
  return lerp(rand(i, seed), rand(i + 1, seed), u) * 2 - 1;
}
function noise2(x, y, seed = 0) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = rand(ix, iy, seed), b = rand(ix + 1, iy, seed), c = rand(ix, iy + 1, seed), d = rand(ix + 1, iy + 1, seed);
  return lerp(lerp(a, b, ux), lerp(c, d, ux), uy) * 2 - 1;
}
function fbm(x, y, seed = 0, octaves = 3) {
  let s = 0, a = 0.5, n = 0;
  for (let o = 0; o < octaves; o++) {
    s += noise2(x, y, seed + o * 101) * a;
    n += a;
    x *= 2.03;
    y *= 2.03;
    a *= 0.5;
  }
  return s / n;
}

// pixelfx-core/color.js
var rgb = (r, g, b) => 255 << 24 | (b & 255) << 16 | (g & 255) << 8 | r & 255;
var red = (c) => c & 255;
var green = (c) => c >>> 8 & 255;
var blue = (c) => c >>> 16 & 255;
function hex(h) {
  if (typeof h === "number") return h;
  let s = h.replace("#", "");
  if (s.length === 3) s = s[0] + s[0] + s[1] + s[1] + s[2] + s[2];
  const v = parseInt(s.slice(0, 6), 16);
  return rgb(v >> 16 & 255, v >> 8 & 255, v & 255);
}
var toHex = (c) => "#" + [red(c), green(c), blue(c)].map((v) => v.toString(16).padStart(2, "0")).join("");
var ramp = (list) => list.map(hex);
function fit(r, n) {
  r = r.map(hex);
  if (r.length === n) return r;
  return Array.from({ length: n }, (_, i) => r[Math.round(i * (r.length - 1) / Math.max(1, n - 1))]);
}
var WHITE = hex("#ffffff");

// pixelfx-core/painter.js
var BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16);
var OUT = { c: 0, a: 1, l: 0, k: 0 };
var sprites = /* @__PURE__ */ new WeakMap();
var call = (v, ...args) => typeof v === "function" ? v(...args) : v;
var Painter = class {
  constructor(frame) {
    this.frame = frame;
    this.reset();
  }
  /** Re-read the frame and clear placement, fade and light strength. */
  reset() {
    const f = this.frame;
    this.w = f.w;
    this.h = f.h;
    this.ox = f.ox | 0;
    this.oy = f.oy | 0;
    this.C = f.color;
    this.L = f.light;
    this.tx = 0;
    this.ty = 0;
    this.fx = 1;
    this.cs = 1;
    this.sn = 0;
    this.fade = 1;
    this.lightK = 1;
    this.layer = "front";
    return this;
  }
  /** Put the effect's origin at (x, y) in frame space, mirrored if flip, rotated by angle (radians). */
  place(x, y, flip = false, angle = 0) {
    this.tx = x;
    this.ty = y;
    this.fx = flip ? -1 : 1;
    this.cs = Math.cos(angle);
    this.sn = Math.sin(angle);
    return this;
  }
  // ---- transforms: local (effect) space <-> screen (frame) space
  toX(x, y) {
    return this.tx + x * this.fx * this.cs - y * this.sn;
  }
  toY(x, y) {
    return this.ty + x * this.fx * this.sn + y * this.cs;
  }
  fromX(sx, sy) {
    const dx = sx - this.tx, dy = sy - this.ty;
    return (dx * this.cs + dy * this.sn) * this.fx;
  }
  fromY(sx, sy) {
    const dx = sx - this.tx, dy = sy - this.ty;
    return -dx * this.sn + dy * this.cs;
  }
  // the screen pixel of the local pixel cell holding (x, y): mirrors and rotations land on whole cells
  cellX(x, y) {
    return Math.floor(this.toX(Math.floor(x) + 0.5, Math.floor(y) + 0.5));
  }
  cellY(x, y) {
    return Math.floor(this.toY(Math.floor(x) + 0.5, Math.floor(y) + 0.5));
  }
  // ---- raw writes, screen space, whole pixels. Color 0 means "nothing": it never erases what's there.
  put(sx, sy, c, a = 1) {
    if (!c) return;
    a *= this.fade;
    if (a < 1 && a <= BAYER[(sy & 3) << 2 | sx & 3]) return;
    const x = sx - this.ox, y = sy - this.oy;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    this.C[y * this.w + x] = c;
  }
  add(sx, sy, c, k = 1) {
    k *= this.fade * this.lightK;
    if (k <= 4e-3) return;
    const x = sx - this.ox, y = sy - this.oy;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x, d = this.L[i];
    const r = Math.min(255, (d & 255) + (c & 255) * k) | 0;
    const g = Math.min(255, (d >>> 8 & 255) + (c >>> 8 & 255) * k) | 0;
    const b = Math.min(255, (d >>> 16 & 255) + (c >>> 16 & 255) * k) | 0;
    this.L[i] = 255 << 24 | b << 16 | g << 8 | r;
  }
  /**
   * Blend a color over what's there at alpha a (0..1), keeping the result's own alpha: soft smoke, vapour and
   * mist. Use dithered dot() for hard pixel fades and blend() for translucent volumes.
   */
  blendPx(sx, sy, c, a) {
    a *= this.fade;
    if (!c || a <= 4e-3) return;
    const x = sx - this.ox, y = sy - this.oy;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return;
    const i = y * this.w + x, d = this.C[i], da = (d >>> 24) / 255, oa = a + da * (1 - a), k = a / oa;
    const ch = (s) => (c >>> s & 255) * k + (d >>> s & 255) * (1 - k) & 255;
    this.C[i] = (oa * 255 & 255) << 24 | ch(16) << 16 | ch(8) << 8 | ch(0);
  }
  /** Translucent pixel at a local point. */
  blend(x, y, c, a) {
    this.blendPx(this.cellX(x, y), this.cellY(x, y), c, a);
  }
  /** A translucent disc: puffs of smoke, vapour, dust. c and a may be functions of (d: 0 center..1 rim, angle). */
  disc(cx, cy, r, c, a) {
    if (r < 0.5) return this.blend(cx, cy, call(c, 0, 0), call(a, 0, 0));
    this.each(cx - r, cy - r, cx + r, cy + r, (x, y, sx, sy) => {
      const dx = x - cx, dy = y - cy, d2 = dx * dx + dy * dy;
      if (d2 > r * r) return;
      const d = Math.sqrt(d2) / r, ang = Math.atan2(dy, dx);
      this.blendPx(sx, sy, call(c, d, ang), call(a, d, ang));
    });
  }
  /** Read back the color under a local point (0 if empty). */
  get(x, y) {
    const sx = this.cellX(x, y) - this.ox, sy = this.cellY(x, y) - this.oy;
    return sx < 0 || sy < 0 || sx >= this.w || sy >= this.h ? 0 : this.C[sy * this.w + sx];
  }
  // ---- pixels
  /** One opaque pixel. */
  px(x, y, c) {
    this.put(this.cellX(x, y), this.cellY(x, y), c, 1);
  }
  /** One pixel at alpha a (0..1), faded by ordered dither. */
  dot(x, y, c, a = 1) {
    if (a > 0) this.put(this.cellX(x, y), this.cellY(x, y), c, a);
  }
  /** Add light to one pixel. */
  light(x, y, c, k = 1) {
    this.add(this.cellX(x, y), this.cellY(x, y), c, k);
  }
  /**
   * Visit every screen pixel whose center falls in the local box [x0, x1] x [y0, y1], with that center in
   * local space: fn(lx, ly, sx, sy). The basis of every filled shape, so shapes mirror and rotate exactly.
   */
  each(x0, y0, x1, y1, fn) {
    let ax = Infinity, bx = -Infinity, ay = Infinity, by = -Infinity;
    for (let k = 0; k < 4; k++) {
      const x = k & 1 ? x1 : x0, y = k & 2 ? y1 : y0, sx = this.toX(x, y), sy = this.toY(x, y);
      if (sx < ax) ax = sx;
      if (sx > bx) bx = sx;
      if (sy < ay) ay = sy;
      if (sy > by) by = sy;
    }
    const sx0 = Math.max(Math.floor(ax), this.ox), sx1 = Math.min(Math.ceil(bx), this.ox + this.w - 1);
    const sy0 = Math.max(Math.floor(ay), this.oy), sy1 = Math.min(Math.ceil(by), this.oy + this.h - 1);
    for (let sy = sy0; sy <= sy1; sy++)
      for (let sx = sx0; sx <= sx1; sx++) {
        const cx = sx + 0.5, cy = sy + 0.5;
        fn(this.fromX(cx, cy), this.fromY(cx, cy), sx, sy);
      }
  }
  /**
   * A pixel shader over a local box. fn(x, y, out) returns a color, or sets out.c (color), out.a (alpha),
   * out.l (light color, defaults to out.c) and out.k (light amount). Return nothing to leave the pixel alone.
   */
  shade(x0, y0, x1, y1, fn) {
    const o = OUT;
    this.each(x0, y0, x1, y1, (lx, ly, sx, sy) => {
      o.c = 0;
      o.a = 1;
      o.l = 0;
      o.k = 0;
      const c = fn(lx, ly, o) || o.c;
      if (c) this.put(sx, sy, c, o.a);
      if (o.k > 0) this.add(sx, sy, o.l || c, o.k);
    });
  }
  // ---- shapes. Colors (c) and alphas (a) can be numbers or functions of the shape's own coordinates.
  /** 1 px line. c and a may be functions of u (0 at the start, 1 at the end). */
  line(x0, y0, x1, y1, c, a = 1) {
    let sx = this.cellX(x0, y0), sy = this.cellY(x0, y0);
    const ex = this.cellX(x1, y1), ey = this.cellY(x1, y1);
    const dx = Math.abs(ex - sx), dy = -Math.abs(ey - sy), stepx = sx < ex ? 1 : -1, stepy = sy < ey ? 1 : -1;
    const n = Math.max(dx, -dy) || 1, fc = typeof c === "function", fa = typeof a === "function";
    let err = dx + dy, i = 0;
    for (; ; ) {
      const u = i++ / n;
      this.put(sx, sy, fc ? c(u) : c, fa ? a(u) : a);
      if (sx === ex && sy === ey) break;
      const e2 = 2 * err;
      if (e2 >= dy) {
        err += dy;
        sx += stepx;
      }
      if (e2 <= dx) {
        err += dx;
        sy += stepy;
      }
    }
  }
  /** Lines through a list of points [[x, y], ...]. */
  polyline(pts, c, a = 1) {
    for (let i = 1; i < pts.length; i++) this.line(pts[i - 1][0], pts[i - 1][1], pts[i][0], pts[i][1], c, a);
  }
  /** Thick segment with round ends. c and a may be functions of (u along, v across: 0 center, 1 edge). */
  beam(x0, y0, x1, y1, width, c, a = 1) {
    const r = width / 2, dx = x1 - x0, dy = y1 - y0, L2 = dx * dx + dy * dy || 1e-9;
    this.shade(Math.min(x0, x1) - r, Math.min(y0, y1) - r, Math.max(x0, x1) + r, Math.max(y0, y1) + r, (x, y, o) => {
      const u = clamp(((x - x0) * dx + (y - y0) * dy) / L2), px = x0 + dx * u - x, py = y0 + dy * u - y;
      const d2 = px * px + py * py;
      if (d2 > r * r) return;
      const v = Math.sqrt(d2) / r;
      o.c = call(c, u, v);
      o.a = call(a, u, v);
    });
  }
  /** Filled disc. c and a may be functions of (d: 0 center to 1 rim, angle). */
  circle(cx, cy, r, c, a = 1) {
    if (r < 0.6) return this.dot(cx, cy, call(c, 0, 0), call(a, 0, 0));
    this.shade(cx - r, cy - r, cx + r, cy + r, (x, y, o) => {
      const dx = x - cx, dy = y - cy, d2 = dx * dx + dy * dy;
      if (d2 > r * r) return;
      const d = Math.sqrt(d2) / r, ang = Math.atan2(dy, dx);
      o.c = call(c, d, ang);
      o.a = call(a, d, ang);
    });
  }
  /** Ellipse. c and a may be functions of (d: 0 center to 1 rim, angle). */
  ellipse(cx, cy, rx, ry, c, a = 1) {
    if (rx <= 0 || ry <= 0) return;
    this.shade(cx - rx, cy - ry, cx + rx, cy + ry, (x, y, o) => {
      const dx = (x - cx) / rx, dy = (y - cy) / ry, d2 = dx * dx + dy * dy;
      if (d2 > 1) return;
      const d = Math.sqrt(d2), ang = Math.atan2(dy, dx);
      o.c = call(c, d, ang);
      o.a = call(a, d, ang);
    });
  }
  /** Ring from radius r - w to r. c and a may be functions of (v: 0 inner to 1 outer, angle). */
  ring(cx, cy, r, w, c, a = 1) {
    const r0 = Math.max(0, r - w);
    this.shade(cx - r, cy - r, cx + r, cy + r, (x, y, o) => {
      const dx = x - cx, dy = y - cy, d2 = dx * dx + dy * dy;
      if (d2 > r * r || d2 < r0 * r0) return;
      const v = w > 0 ? (Math.sqrt(d2) - r0) / (r - r0 || 1) : 1, ang = Math.atan2(dy, dx);
      o.c = call(c, v, ang);
      o.a = call(a, v, ang);
    });
  }
  /**
   * Band of a ring from angle a0 to a1 (radians, a1 > a0), radius r - w to r: the slash and smear shape.
   * c and a may be functions of (u: 0 at a0 to 1 at a1, v: 0 inner to 1 outer). w can be a function of u
   * for a crescent that tapers at both ends.
   */
  arc(cx, cy, r, w, a0, a1, c, a = 1) {
    const span = a1 - a0, wf = typeof w === "function";
    this.shade(cx - r, cy - r, cx + r, cy + r, (x, y, o) => {
      const dx = x - cx, dy = y - cy, d = Math.sqrt(dx * dx + dy * dy);
      if (d > r) return;
      let ang = Math.atan2(dy, dx) - a0;
      ang -= Math.floor(ang / (Math.PI * 2)) * Math.PI * 2;
      if (ang > span) return;
      const u = ang / span, ww = wf ? w(u) : w;
      if (ww <= 0 || d < r - ww) return;
      const v = (d - (r - ww)) / ww;
      o.c = call(c, u, v);
      o.a = call(a, u, v);
    });
  }
  /** Filled rectangle. */
  rect(x, y, w, h, c, a = 1) {
    if (this.sn === 0) {
      const X0 = Math.round(x), Y0 = Math.round(y), X1 = Math.round(x + w), Y1 = Math.round(y + h);
      for (let yy = Y0; yy < Y1; yy++) for (let xx = X0; xx < X1; xx++) this.put(this.cellX(xx, yy), this.cellY(xx, yy), c, a);
      return;
    }
    this.shade(x, y, x + w, y + h, (lx, ly, o) => {
      if (lx < x || ly < y || lx >= x + w || ly >= y + h) return;
      o.c = c;
      o.a = a;
    });
  }
  /** Filled polygon from points [[x, y], ...] (even-odd rule). */
  poly(pts, c, a = 1) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const [x, y] of pts) {
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
    }
    const n = pts.length;
    this.shade(x0, y0, x1, y1, (x, y, o) => {
      let inside = false;
      for (let i = 0, j = n - 1; i < n; j = i++) {
        const [xi, yi] = pts[i], [xj, yj] = pts[j];
        if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
      }
      if (!inside) return;
      o.c = call(c, x, y);
      o.a = call(a, x, y);
    });
  }
  tri(x0, y0, x1, y1, x2, y2, c, a = 1) {
    this.poly([[x0, y0], [x1, y1], [x2, y2]], c, a);
  }
  // ---- light
  /** Radial glow into the light buffer: k at the center, falling to 0 at radius r. */
  glow(x, y, r, c, k = 0.5) {
    if (r < 1 || k <= 4e-3) return;
    const cx = this.toX(x, y), cy = this.toY(x, y);
    const x0 = Math.floor(cx - r), x1 = Math.ceil(cx + r), y0 = Math.floor(cy - r), y1 = Math.ceil(cy + r);
    for (let sy = y0; sy <= y1; sy++) {
      const dy = (sy + 0.5 - cy) / r;
      for (let sx = x0; sx <= x1; sx++) {
        const dx = (sx + 0.5 - cx) / r, d = dx * dx + dy * dy;
        if (d >= 1) continue;
        const f = 1 - Math.sqrt(d);
        this.add(sx, sy, c, f * f * k);
      }
    }
  }
  /** Glow around a segment (a soft beam of light). */
  glowLine(x0, y0, x1, y1, r, c, k = 0.5) {
    if (r < 1 || k <= 4e-3) return;
    const ax = this.toX(x0, y0), ay = this.toY(x0, y0), bx = this.toX(x1, y1), by = this.toY(x1, y1);
    const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1e-9;
    const X0 = Math.floor(Math.min(ax, bx) - r), X1 = Math.ceil(Math.max(ax, bx) + r);
    const Y0 = Math.floor(Math.min(ay, by) - r), Y1 = Math.ceil(Math.max(ay, by) + r);
    for (let sy = Y0; sy <= Y1; sy++)
      for (let sx = X0; sx <= X1; sx++) {
        const px = sx + 0.5, py = sy + 0.5, u = clamp(((px - ax) * dx + (py - ay) * dy) / L2);
        const ex = ax + dx * u - px, ey = ay + dy * u - py, d = Math.sqrt(ex * ex + ey * ey) / r;
        if (d >= 1) continue;
        const f = 1 - d;
        this.add(sx, sy, c, f * f * k);
      }
  }
  /** Glow hugging a circle of radius R (a shockwave's light), falling off over width r. */
  glowRing(x, y, R, r, c, k = 0.5) {
    if (r < 1 || k <= 4e-3) return;
    const cx = this.toX(x, y), cy = this.toY(x, y), E = R + r;
    for (let sy = Math.floor(cy - E); sy <= Math.ceil(cy + E); sy++)
      for (let sx = Math.floor(cx - E); sx <= Math.ceil(cx + E); sx++) {
        const d = Math.abs(Math.hypot(sx + 0.5 - cx, sy + 0.5 - cy) - R) / r;
        if (d >= 1) continue;
        const f = 1 - d;
        this.add(sx, sy, c, f * f * k);
      }
  }
  // ---- sprites, text, masks
  /**
   * A little sprite from strings: rows like ["..##..", ".#oo#."], pal maps characters to colors
   * ({ "#": "#222034", o: 0xff... }); "." and " " are empty. Top-left at (x, y).
   * opts: { scale, a, flip (mirror left-right), flipY (upside down), tint (draw every pixel in one color) }.
   */
  sprite(rows, pal, x, y, opts = {}) {
    let s = sprites.get(rows);
    if (!s) sprites.set(rows, s = rows.map((r) => [...r]));
    const k = opts.scale ?? 1, a = opts.a ?? 1, W = s[0]?.length ?? 0, cache2 = {};
    for (let r = 0; r < s.length; r++)
      for (let q = 0; q < s[r].length; q++) {
        const ch = s[r][q];
        if (ch === "." || ch === " ") continue;
        let c = opts.tint;
        if (c === void 0) {
          c = cache2[ch];
          if (c === void 0) c = cache2[ch] = pal[ch] === void 0 ? 0 : hex(pal[ch]);
        }
        if (!c) continue;
        const col = opts.flip ? W - 1 - q : q, row = opts.flipY ? s.length - 1 - r : r;
        if (k === 1) this.dot(x + col, y + row, c, a);
        else this.rect(x + col * k, y + row * k, k, k, c, a);
      }
  }
  /** Fill a mask ({ w, h, data }) with its top-left at (x, y). c may be a function of (mx, my). */
  mask(m, x, y, c, a = 1) {
    for (let my = 0; my < m.h; my++)
      for (let mx = 0; mx < m.w; mx++) if (m.data[my * m.w + mx]) this.dot(x + mx, y + my, call(c, mx, my), call(a, mx, my));
  }
  /** The 1 px outline just outside a mask. */
  outline(m, x, y, c, a = 1) {
    const at = (mx, my) => mx >= 0 && my >= 0 && mx < m.w && my < m.h && m.data[my * m.w + mx];
    for (let my = -1; my <= m.h; my++)
      for (let mx = -1; mx <= m.w; mx++)
        if (!at(mx, my) && (at(mx - 1, my) || at(mx + 1, my) || at(mx, my - 1) || at(mx, my + 1)))
          this.dot(x + mx, y + my, call(c, mx, my), call(a, mx, my));
  }
};

// pixelfx-core/fx.js
function createFrame(w, h, ox = 0, oy = 0) {
  return { w, h, ox, oy, color: new Uint32Array(w * h), light: new Uint32Array(w * h) };
}
function clearFrame(f) {
  f.color.fill(0);
  f.light.fill(0);
  return f;
}
var painters = /* @__PURE__ */ new WeakMap();
function painterFor(frame) {
  let p = painters.get(frame);
  if (!p) painters.set(frame, p = new Painter(frame));
  return p.reset();
}
var FADE = 0.3;
var isRamp = (v) => Array.isArray(v) && v.length > 0 && v.every((c) => typeof c === "number" || /^#[0-9a-f]{3,8}$/i.test(c));
function resolveOptions(meta2, o = {}) {
  const opts = { ...meta2.options ?? {}, ...o };
  for (const [k, def] of Object.entries(meta2.options ?? {}))
    if (isRamp(def) && isRamp(o[k]) && o[k].length !== def.length) opts[k] = fit(o[k], def.length).map(toHex);
  return opts;
}
function createFx(mod, o = {}) {
  const meta2 = mod.meta ?? {};
  const opts = resolveOptions(meta2, o);
  const impl = mod.create ? mod.create(opts) : mod;
  const D = meta2.duration ?? 1;
  let t = 0, stopAt = Infinity;
  return {
    meta: meta2,
    options: opts,
    get t() {
      return t;
    },
    update(dt) {
      t += dt;
      if (!impl.update) return;
      const n = Math.max(1, Math.ceil(dt * 120 - 1e-9));
      for (let i = 0; i < n; i++) impl.update(dt / n, opts);
    },
    draw(frame, layer) {
      const p = painterFor(frame);
      p.place(opts.x ?? 0, opts.y ?? 0, !!opts.flip, opts.angle ?? 0);
      p.fade = stopAt === Infinity ? 1 : clamp(1 - (t - stopAt) / FADE);
      p.lightK = opts.light ?? 1;
      const tt = meta2.loop ? t % D : Math.min(t, D);
      if (layer !== "front" && impl.drawBack) {
        p.layer = "back";
        impl.drawBack(p, tt, opts);
      }
      if (layer !== "back") {
        p.layer = "front";
        impl.draw(p, tt, opts);
      }
    },
    /** Let it end: loops fade out, one-shots cut short. */
    stop() {
      if (stopAt === Infinity) stopAt = t;
    },
    done() {
      return t - stopAt >= FADE || !meta2.loop && t >= D;
    }
  };
}

// pixelfx-core/adapter.js
var VERT = `
  uniform vec3 camRight; uniform vec3 camUp; uniform vec3 center; uniform vec4 rect;
  varying vec2 vUv;
  void main() {
    vec2 c = vec2(position.x + 0.5, 0.5 - position.y);
    vUv = c;
    vec2 px = rect.xy + c * rect.zw;
    vec3 wp = center + camRight * px.x - camUp * px.y;
    gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
  }`;
var FRAG = `
  uniform sampler2D map; uniform float opacity; uniform float gain;
  varying vec2 vUv;
  void main() {
    vec4 t = texture2D(map, vUv);
    if (t.a <= 0.004) discard;
    gl_FragColor = vec4(t.rgb * gain, t.a * opacity);
  }`;
function surface(Texture, w, h) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.imageSmoothingEnabled = false;
  const img = ctx.createImageData(w, h);
  const tex = Texture.from(canvas);
  tex.source.scaleMode = "nearest";
  return { canvas, ctx, img, tex, px: new Uint32Array(img.data.buffer) };
}
function billboard(w3, s, rect, center, additive, order, gain) {
  const probe = w3.addGroundSprite(s.tex, additive, true);
  const Mesh = probe.mesh.constructor, Plane = probe.mesh.geometry.constructor;
  const map = probe.mat.map, blending = probe.mat.blending, side = probe.mat.side;
  probe.dispose();
  const Shader = w3.terrainMaterial.constructor;
  const geo = new Plane(1, 1);
  map.colorSpace = "";
  map.minFilter = 1003;
  map.magFilter = 1003;
  map.generateMipmaps = false;
  map.needsUpdate = true;
  const mat = new Shader({
    vertexShader: VERT,
    fragmentShader: FRAG,
    uniforms: {
      camRight: w3.shared.camRight,
      camUp: w3.shared.camUp,
      center: { value: center },
      rect: { value: { x: rect[0], y: rect[1], z: rect[2], w: rect[3] } },
      map: { value: map },
      opacity: { value: 1 },
      gain: { value: gain }
    },
    transparent: true,
    depthWrite: false,
    depthTest: false,
    blending,
    side
  });
  const mesh = new Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = order;
  w3.scene.add(mesh);
  w3.keep.add(mesh);
  return {
    upload(src) {
      s.px.set(src);
      s.ctx.putImageData(s.img, 0, 0);
      map.needsUpdate = true;
    },
    dispose() {
      w3.scene.remove(mesh);
      w3.keep.delete(mesh);
      geo.dispose();
      mat.dispose();
      map.dispose();
      s.tex.destroy(true);
    }
  };
}
function createCandyPixelfx(game, pixi) {
  const { Container, Texture } = pixi;
  const w3 = game.world3d;
  const live = /* @__PURE__ */ new Set();
  function play(mod, opts = {}) {
    const meta2 = mod.meta, [w, h] = meta2.size, [ox, oy] = meta2.origin;
    const k = opts.scale ?? meta2.scale ?? 1.5;
    const gain = opts.glow ?? meta2.glow ?? 1;
    const { follow, ...rest } = opts;
    const fx = createFx(mod, { ...rest, x: ox, y: oy });
    const back = createFrame(w, h), front = createFrame(w, h);
    const V3 = w3.shared.camUp.value.constructor;
    const center = new V3(opts.x, w3.heightAt(opts.x, opts.y), opts.y);
    const rect = [-ox * k, -oy * k, w * k, h * k];
    const layers = [
      [billboard(w3, surface(Texture, w, h), rect, center, false, 1.5, 1), back.color],
      [billboard(w3, surface(Texture, w, h), rect, center, true, 1.6, gain), back.light],
      [billboard(w3, surface(Texture, w, h), rect, center, false, 20, 1), front.color],
      [billboard(w3, surface(Texture, w, h), rect, center, true, 20.1, gain), front.light]
    ];
    const render = () => {
      if (follow) center.set(follow.x, w3.heightAt(follow.x, follow.y), follow.y);
      clearFrame(back);
      clearFrame(front);
      fx.draw(back, "back");
      fx.draw(front, "front");
      for (const [b, src] of layers) b.upload(src);
    };
    let gone = false;
    const inst = { fx, dispose() {
      if (gone) return;
      gone = true;
      for (const [b] of layers) b.dispose();
      live.delete(inst);
    } };
    live.add(inst);
    render();
    game.addFx({
      view: new Container(),
      upright: true,
      anchor: { x: opts.x, y: opts.y },
      candyCalibration: true,
      update(ms) {
        if (gone) return true;
        fx.update(ms / 1e3);
        if (fx.done()) {
          inst.dispose();
          return true;
        }
        render();
        return false;
      }
    }, false);
    return inst;
  }
  return { play, clear() {
    for (const i of [...live]) i.dispose();
  } };
}

// vfx/asura_strike.js
var asura_strike_exports = {};
__export(asura_strike_exports, {
  KEY: () => KEY,
  PHASE: () => PHASE,
  create: () => create,
  envelopes: () => envelopes,
  meta: () => meta
});

// pixelfx-core/candy-palette.js
var CANDY_PAL = {
  rose: ["#5e2f4c", "#984c64", "#c46a80", "#e48d9e", "#f8b1bb", "#f9c9c8", "#fae2d7", "#ffffff"],
  moon: ["#2b2963", "#3f4793", "#525aa9", "#7a78c8", "#9394bc", "#b69ef1", "#d9c4e6", "#f3dbd5"],
  caramel: ["#5c3624", "#8a5522", "#a86a28", "#bc7f2f", "#dba54c", "#f4d073", "#fff3c4", "#ffffff"],
  mint: ["#243f66", "#2c5878", "#3f86a4", "#68b8c8", "#9adcdc", "#c8f4f0", "#eafcf8", "#ffffff"],
  berry: ["#3a2358", "#5a3478", "#7c4c9c", "#a06cc0", "#c494dc", "#e0bcee", "#f4e2f6", "#ffffff"],
  cherry: ["#5c3058", "#8a3f62", "#b5526e", "#d9707a", "#ec9470", "#f4b56e", "#f8d98a", "#fff3c4", "#ffffff"],
  honey: ["#6a4030", "#9a6440", "#c8904e", "#e6b56a", "#f6d48e", "#fde9b8", "#fff8e4", "#ffffff"],
  rosegold: ["#6e3450", "#9c4c62", "#c87078", "#e49a8c", "#f4bca4", "#fbd8c0", "#fff0e0", "#ffffff"],
  cathedral: ["#8a5a6a", "#b07e78", "#d4a48e", "#ecc6a4", "#f8dcc0", "#fdebd6", "#fff8ec", "#ffffff"],
  frost: ["#2b2963", "#3e4a92", "#4f78b0", "#68b8c8", "#a4c8ec", "#c8e4f4", "#eef6ff", "#ffffff"],
  cocoa: ["#3e2434", "#5a3444", "#7a4a52", "#9a6462", "#b98476", "#d6a690", "#f0cbb4"],
  smoke: ["#6f6794", "#8478a2", "#9d8cb2", "#bba6c4", "#d9c3d6", "#f0e2e6"],
  dust: ["#7a6070", "#9a8090", "#bba0a8", "#d8c0c0", "#f0dcd4"]
};
var CANDY_RAMP = Object.fromEntries(Object.entries(CANDY_PAL).map(([k, v]) => [k, ramp(v)]));

// pixelfx-core/cels.js
var IMPACT_CELS = {
  // a four-pronged fork of force splitting outward
  fork: {
    durations: [0.035, 0.05, 0.05, 0.07, 0.09, 0.12],
    cels: [
      [".......7.......", ".......7.......", ".......6.......", "......666......", "....6667666....", "...6...7...6...", "......676......", "77766777766777.", "......676......", "...6...7...6...", "....6667666....", "......666......", ".......6.......", ".......7.......", ".......7......."].map((s) => s),
      ["...............", "..6.........6..", "...5.......5...", "....5.....5....", ".....4...4.....", "......656......", "....6556556....", "..6555.7.5556..", "....6556556....", "......656......", ".....4...4.....", "....5.....5....", "...5.......5...", "..6.........6..", "..............."],
      ["...............", ".4...........4.", "..4.........4..", "...3.......3...", "...............", ".....4.5.4.....", "....4.....4....", "..4...5.5...4..", "....4.....4....", ".....4.5.4.....", "...............", "...3.......3...", "..4.........4..", ".4...........4.", "..............."],
      ["...............", "3.............3", "...............", "..3.........3..", "...............", "...............", ".....3...3.....", "...............", ".....3...3.....", "...............", "...............", "..3.........3..", "...............", "3.............3", "..............."],
      ["2..............", "...............", "..............2", "...............", "...............", "...............", "...............", "...............", "...............", "...............", "...............", "...............", "2..............", "...............", "..............2"],
      []
    ]
  },
  // a hollow diamond shock outline that opens and breaks into corner sparks
  diamond: {
    durations: [0.04, 0.045, 0.06, 0.08, 0.1, 0.13],
    cels: [
      ["...............", "...............", "...............", "...............", "...............", ".......6.......", "......6.6......", ".....6.7.6.....", "......6.6......", ".......6.......", "...............", "...............", "...............", "...............", "..............."],
      ["...............", "...............", "...............", ".......5.......", "......5.5......", ".....5...5.....", "....5..7..5....", "...5..777..5...", "....5..7..5....", ".....5...5.....", "......5.5......", ".......5.......", "...............", "...............", "..............."],
      ["...............", ".......4.......", "......4.4......", ".....4...4.....", "....4.....4....", "...4...6...4...", "......666......", ".4...6.7.6...4.", "......666......", "...4...6...4...", "....4.....4....", ".....4...4.....", "......4.4......", ".......4.......", "..............."],
      [".......3.......", "......3.3......", ".....3...3.....", "....3.....3....", "...3.......3...", "..3.........3..", ".3.....5.....3.", "3.....5.5.....3", ".3.....5.....3.", "..3.........3..", "...3.......3...", "....3.....3....", ".....3...3.....", "......3.3......", ".......3......."],
      ["2..............", "...............", "...............", "...............", "...............", "...............", "...............", "2.....3.3.....2", "...............", "...............", "...............", "...............", "...............", "...............", "..............2"],
      []
    ]
  },
  // a star crack: jagged spokes splitting like sugar glass
  starcrack: {
    durations: [0.03, 0.05, 0.06, 0.075, 0.1, 0.14],
    cels: [
      ["...............", "...............", "...............", ".......6.......", ".......7.......", "......676......", ".....66766.....", "....6777776....", ".....66766.....", "......676......", ".......7.......", ".......6.......", "...............", "...............", "..............."],
      [".......5.......", ".......6.......", "..5....6....5..", "...5...7...5...", "....5.676.5....", ".....66766.....", "..56667777665..", "....6777776....", "..56667777665..", ".....66766.....", "....5.676.5....", "...5...7...5...", "..5....6....5..", ".......6.......", ".......5......."],
      ["6..............", ".5.....5......6", "..4....5....4..", "...4...4...4...", "....4..5..4....", ".....4.4.4.....", "......454......", "5544.5.6.5.4455", "......454......", ".....4.4.4.....", "....4..5..4....", "...4...4...4...", "..4....5....4..", "6......5.....5.", "..............6"],
      ["3..............", "...............", "..3....3....3..", "...............", "....3.....3....", "...............", "...............", "3......4......3", "...............", "...............", "....3.....3....", "...............", "..3....3....3..", "...............", "..............3"],
      ["2..............", "...............", "...............", "...............", "...............", "...............", "...............", "...............", "...............", "...............", "...............", "...............", "...............", "...............", "..............2"],
      []
    ]
  },
  // a forward fan: a spray of shards opening toward +x
  fan: {
    durations: [0.035, 0.045, 0.06, 0.08, 0.11, 0.15],
    cels: [
      ["...............", "...............", "...............", "...............", "...............", "...............", "......67.......", ".....6776......", "......67.......", "...............", "...............", "...............", "...............", "...............", "..............."],
      ["...............", "...............", "...............", "...............", "..........5....", "........56.....", ".....6677......", "....677776.....", ".....6677......", "........56.....", "..........5....", "...............", "...............", "...............", "..............."],
      ["...............", "...............", "............4..", "..........45...", ".........5.....", ".......56...5..", "....5567.......", "...67776.......", "....5567.......", ".......56...5..", ".........5.....", "..........45...", "............4..", "...............", "..............."],
      ["...............", "..............3", "...............", "...........3...", "...............", "........4......", "......45....3..", "..3455.........", "......45....3..", "........4......", "...............", "...........3...", "...............", "..............3", "..............."],
      ["...............", "...............", "...............", "...............", "...............", "...............", "..........2....", "....2..........", "..........2....", "...............", "...............", "...............", "...............", "...............", "..............."],
      []
    ]
  }
};

// pixelfx-core/sim.js
var HOT = ["#fff6d8", "#ffe09a", "#f4b56e", "#d9846a"].map(hex);
var FIRE_RAMP = ["#ffffff", "#fff3c4", "#f8d98a", "#f4b56e", "#ec9470", "#d9707a", "#b5526e", "#8a3f62", "#5c3058"].map(hex);
var SMOKE_RAMP = ["#d9c3d6", "#bba6c4", "#9d8cb2", "#8478a2", "#6f6794"].map(hex);
var P = { SPARK: 0, MOTE: 1, STREAK: 2, FLAKE: 3, VAPOUR: 4, DUST: 5, STAR: 6, EMBER: 7, SMOKE: 8, FIRE: 9, BRAND: 10, GRIT: 11 };
var SOFT = /* @__PURE__ */ new Set([P.VAPOUR, P.DUST, P.SMOKE]);

// vfx/asura_strike.js
var meta = {
  name: "\u963F\u4FEE\u7F85\u9738\u51F0\u62F3",
  desc: "A white-gold cone of rays bursts from the fist through six perspective air rings; earth splits and debris flies forward.",
  tags: ["melee", "punch", "cone", "directional", "one-shot"],
  size: [1280, 1200],
  origin: [640, 690],
  duration: 1.2,
  loop: false,
  fps: 30,
  scale: 0.617,
  anchor: "caster",
  options: {
    palette: ["#c8a06a", "#dcb983", "#ecd2a0", "#f6e5c0", "#fcf2da", "#fffaf0", "#ffffff"],
    lavender: ["#9d8cc4", "#b3a3d2", "#c8bbe0", "#dcd3ee", "#ebe5f6", "#f7f4fc", "#ffffff"],
    earth: ["#3d2a19", "#4f3721", "#63462b", "#775637", "#8c6a47", "#a3825e", "#b89a78", "#cdb596"],
    height: 144,
    reach: 100,
    targetY: 0,
    aim: null,
    behind: true,
    seed: 7
  }
};
var PHASE = { charge: [0, 0.2], strike: [0.2, 0.3], burst: [0.3, 0.45], hold: [0.45, 0.75], decay: [0.75, 1.2] };
var KEY = 0.55;
function envelopes(t) {
  const on = t >= PHASE.burst[0] && t < PHASE.decay[1];
  const b = seg(t, 0.3, 0.45);
  const coneOut = seg(t, 0.75, 0.95);
  const ringOut = seg(t, 0.8, 1.05);
  const fall = seg(t, 0.8, 1.08);
  const crackOut = seg(t, 0.95, 1.2);
  const hold = t > 0.45 && t < 0.75 ? Math.sin((t - KEY) / 0.2 * Math.PI) * (t < KEY ? smooth(0.45, 0.5, t) : 1 - smooth(0.7, 0.75, t)) : 0;
  const ringIn = (i) => seg(t, 0.3 + i * 0.013, 0.3 + i * 0.013 + 0.07);
  return {
    t,
    on,
    b,
    hold,
    charge: t < 0.2 ? seg(t, 0, 0.2) : 0,
    flash: t >= 0.2 && t < 0.36 ? 1 - smooth(0.3, 0.36, t) : 0,
    coneReach: ease.outCubic(seg(t, 0.3, 0.4)),
    cone: on ? 1 - smooth(0, 1, coneOut) : 0,
    coneOut,
    ring: (i) => on ? smooth(0, 0.5, ringIn(i)) * (1 - smooth(0.15, 1, ringOut)) : 0,
    ringGrow: (i) => ease.outCubic(ringIn(i)),
    ringOut,
    crackReach: ease.outCubic(b),
    crack: on ? 1 - ease.inQuad(crackOut) : 0,
    debris: on ? smooth(0, 0.25, b) * (1 - smooth(1, 1.1, t)) : 0,
    fall
  };
}
var RINGS = [
  { x: 0.26, h: 0.7, w: 0.38, s: 0.07, lav: true },
  { x: 0.63, h: 1.02, w: 0.34, s: 0.075, lav: true },
  { x: 1.05, h: 1.46, w: 0.33, s: 0.13, lav: false },
  { x: 1.5, h: 1.3, w: 0.28, s: 0.075, lav: false },
  { x: 1.9, h: 1.72, w: 0.34, s: 0.13, lav: true },
  { x: 2.45, h: 1.98, w: 0.34, s: 0.15, lav: false }
];
var CONE_LEN = 3.5;
var FISSURES = [
  { w: 0.25, pts: [[0.24, 0.03], [0.48, 0.02], [0.7, 0.06], [0.88, 0.13], [1.02, 0.27], [1.18, 0.37], [1.33, 0.5], [1.5, 0.6], [1.62, 0.76], [1.76, 0.9], [1.96, 1.06]] },
  { w: 0.24, pts: [[0.8, 0.03], [1.25, 0.05], [1.62, 0.15], [1.84, 0.27], [1.97, 0.42], [2.08, 0.58], [2.2, 0.74], [2.38, 0.86], [2.55, 1.06]] }
];
function soft(p, x, y, c, a) {
  if (a > 0.01) p.blendPx(p.cellX(x, y), p.cellY(x, y), c, Math.min(1, a));
}
function ray(p, x0, y0, x1, y1, w0, w1, col, alpha, glowK = 0) {
  const dx = x1 - x0, dy = y1 - y0, L = Math.hypot(dx, dy);
  if (L < 1) return;
  const W = Math.max(w0, w1) * 0.5 + 1;
  const ax = p.toX(x0, y0), ay = p.toY(x0, y0), bx = p.toX(x1, y1), by = p.toY(x1, y1);
  const sxv = bx - ax, syv = by - ay, ux = sxv / L, uy = syv / L;
  const horiz = Math.abs(sxv) >= Math.abs(syv);
  const a0 = horiz ? ax : ay, b0 = horiz ? bx : by, c0 = horiz ? ay : ax, d0 = horiz ? by : bx;
  const lo = Math.floor(Math.min(a0, b0) - W), hi = Math.ceil(Math.max(a0, b0) + W);
  const slope = (d0 - c0) / (b0 - a0), span = W * Math.sqrt(1 + slope * slope) + 1;
  for (let i = lo; i <= hi; i++) {
    const mid = c0 + (i + 0.5 - a0) * slope;
    const j0 = Math.floor(mid - span), j1 = Math.ceil(mid + span);
    for (let j = j0; j <= j1; j++) {
      const sx = horiz ? i : j, sy = horiz ? j : i;
      const px = sx + 0.5 - ax, py = sy + 0.5 - ay, u = (px * ux + py * uy) / L;
      if (u < 0 || u > 1) continue;
      const off = Math.abs(-px * uy + py * ux), hw = lerp(w0, w1, u) * 0.5;
      const cover = clamp(hw + 0.5 - off);
      if (cover <= 0) continue;
      const a = alpha(u) * cover;
      if (a <= 0.01) continue;
      const c = col(u);
      p.blendPx(sx, sy, c, Math.min(1, a));
      if (glowK > 0) p.add(sx, sy, c, glowK * a);
    }
  }
}
function jag(R, pts, amp, step) {
  const out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, ay] = pts[i], [bx, by] = pts[i + 1];
    const L = Math.hypot(bx - ax, by - ay), n = Math.max(1, Math.round(L / step));
    const nx = -(by - ay) / L, ny = (bx - ax) / L;
    for (let k = 0; k < n; k++) {
      const u = k / n, j = k === 0 ? 0 : R.range(-amp, amp);
      out.push([lerp(ax, bx, u) + nx * j, lerp(ay, by, u) + ny * j]);
    }
  }
  out.push(pts[pts.length - 1]);
  return out;
}
function coneHalf(x) {
  return 0.38 * (1 - Math.exp(-x * 5)) + 0.17 * x;
}
function build(o) {
  const H = o.height, R = new Rng(o.seed);
  const C = fit(o.palette, 7), V = fit(o.lavender, 7), E = fit(o.earth, 8);
  const fx = o.fistX, fy = o.fistY;
  const rays = [];
  const bundles = [];
  for (let b = 0; b < 40; b++) bundles.push(clamp(b < 12 ? R.gauss() * 0.25 : R.range(-1, 1), -1, 1));
  for (let i = 0; i < 260; i++) {
    const e = clamp(bundles[i % bundles.length] + R.gauss() * 0.035, -1.08, 1.08);
    const ae = Math.abs(e);
    const start = i < 150 ? R.range(0, 0.04) : R.range(0.15, 1.9);
    const reach = CONE_LEN * (1 - 0.22 * ae * ae) * R.range(0.7, 1);
    const end = Math.min(CONE_LEN, Math.max(start + 0.4, reach));
    const broad = R.chance(0.18);
    rays.push({ e, start, end, w: (broad ? R.range(0.025, 0.05) : R.range(6e-3, 0.018)) * (1.15 - ae * 0.4), a: broad ? R.range(0.5, 0.8) : R.range(0.45, 0.95), tone: R.range(0, 1) });
  }
  const flares = [];
  for (let i = 0; i < 32; i++) {
    const s = i % 2 ? 1 : -1;
    flares.push({ e: s * R.range(1, s > 0 ? 1.55 : 1.95), end: R.range(0.5, s > 0 ? 1.1 : 1.35), w: R.range(0.02, 0.06), a: R.range(0.75, 1) });
  }
  const strays = [];
  for (let i = 0; i < 12; i++) {
    const s = i % 3 === 2 ? 1 : -1;
    const x0 = R.range(0.9, 2.2);
    strays.push({ x0, x1: x0 + R.range(0.45, 0.9), e: s * R.range(1.05, 1.4), w: R.range(0.015, 0.04), a: R.range(0.7, 1) });
  }
  const cracks = [];
  for (const f of FISSURES) {
    const spine = jag(R, f.pts.map(([x, y]) => [x * H, y * H]), 0.045 * H, 0.08 * H);
    cracks.push({ pts: spine, w: f.w * H, main: true });
    for (let k = 0; k < 9; k++) {
      const idx = R.int(3, spine.length - 3), [bx, by] = spine[idx];
      const [cx, cy] = spine[idx + 1];
      const dir = Math.atan2(cy - by, cx - bx) + (k % 2 ? 1 : -1) * R.range(0.6, 1.3);
      const L = R.range(0.12, 0.28) * H, d2 = dir + R.range(-0.6, 0.6);
      const mx = bx + Math.cos(dir) * L * 0.5, my = by + Math.sin(dir) * L * 0.5;
      const br = jag(R, [[bx, by], [mx, my], [mx + Math.cos(d2) * L * 0.5, my + Math.sin(d2) * L * 0.5]], 0.02 * H, 0.04 * H);
      cracks.push({ pts: br, w: R.range(0.035, 0.06) * H, main: false, at: idx / spine.length * 0.8 });
    }
  }
  const rocks = [];
  const addRock = (x, y, r, front = true, tilt = null) => {
    const n = R.int(4, 6), rot = R.range(0, TAU), pts = [];
    const tl = tilt ?? R.range(-0.9, -0.2);
    const sx = R.range(1, 1.3), sy = R.range(0.75, 0.95);
    for (let k = 0; k < n; k++) {
      const a = rot + k / n * TAU + R.range(-0.3, 0.3), rr = r * R.range(0.8, 1.2);
      const px = Math.cos(a) * rr * sx, py = Math.sin(a) * rr * sy;
      pts.push([px * Math.cos(tl) - py * Math.sin(tl), px * Math.sin(tl) + py * Math.cos(tl)]);
    }
    rocks.push({ x, y, r, pts, tl, tone: R.range(0, 1), front, vx: R.range(0.4, 1.2), vy: R.range(-0.8, -0.1) });
  };
  for (let i = 0; i < 85; i++) {
    const x = 0.5 + Math.pow(R.next(), 0.8) * 3;
    const y = R.range(0.42, 0.8) - (x > 2.5 ? R.range(0, 0.4) : 0);
    addRock(x, y, (0.02 + Math.pow(R.next(), 1.7) * 0.06) * (x > 2.3 ? 1.4 : 1), R.chance(0.6));
  }
  const big = [[3.1, 0.15, 0.1, -0.8], [3.35, 0.48, 0.12, -0.7], [3, 0.58, 0.11, -0.6], [2.8, 0.4, 0.08, -0.5], [3.2, 0.78, 0.09, -0.4], [2.65, 0.68, 0.075, -0.3], [2.9, 0.85, 0.06, -0.2], [2.52, -0.4, 0.05, -0.4], [2.5, -0.05, 0.04, 0], [2.5, 0.22, 0.045, -0.3], [2.3, 0.32, 0.04, -0.2], [2.9, -0.1, 0.03, 0], [3.5, 0.65, 0.05, -0.4], [3.4, 0.88, 0.04, -0.2], [2.1, 0.58, 0.055, -0.2], [1.8, 0.62, 0.045, -0.2], [1.4, 0.62, 0.045, 0]];
  for (const [x, y, r, t] of big) addRock(x, y, r * 1.15, true, t);
  for (const c of cracks) {
    if (!c.main) continue;
    for (let k = 0; k < 8; k++) {
      const [px, py] = c.pts[R.int(1, Math.floor(c.pts.length * 0.6))];
      addRock((px - fx) / H + R.range(-0.05, 0.05), (py - fy) / H + (R.chance(0.5) ? -1 : 1) * R.range(0.1, 0.16), R.range(0.015, 0.035), false);
      rocks[rocks.length - 1].clod = true;
    }
  }
  for (let i = 0; i < 12; i++) {
    const x = R.range(0.8, 2.6), s = R.chance(0.6) ? -1 : 1;
    addRock(x, s * coneHalf(x) * R.range(0.9, 1.25), R.range(0.014, 0.028), true);
  }
  const grit = [];
  for (let i = 0; i < 360; i++) {
    const x = 0.8 + Math.pow(R.next(), 0.7) * 2.8, y = R.range(0.3, 0.95);
    grit.push({ x, y, s: R.chance(0.3) ? 2 : 1, tone: R.range(0, 1) });
  }
  const specks = [];
  for (let i = 0; i < 16; i++) {
    const x = R.range(0.5, 3);
    specks.push({ x, y: R.gauss() * coneHalf(x) * 0.55, l: R.int(1, 3) });
  }
  const M = new Rng(o.seed + 101);
  const motes = [];
  for (let i = 0; i < 40; i++) {
    motes.push({ a: M.range(0, TAU), r: M.range(0.3, 0.62), d: M.range(0, 0.25), s: M.range(0.02, 0.036), tone: M.range(0, 1) });
  }
  const HW = Math.ceil(2.3 * H) + 2, HH = Math.ceil(0.95 * H) + 2, hz = new Float32Array(HW * HH);
  for (let j = 0; j < HH; j++) for (let i = 0; i < HW; i++) hz[j * HW + i] = fbm((1.4 + i / H) * 2.5, (0.1 + j / H) * 16, o.seed + 31, 3);
  const haze = (u, w) => hz[clamp(Math.round((w - 0.1) * H), 0, HH - 1) * HW + clamp(Math.round((u - 1.4) * H), 0, HW - 1)];
  const S = { H, C, V, E, fx, fy, rays, flares, strays, cracks, rocks, grit, specks, motes, haze, cx: o.chargeX, cy: o.chargeY, seed: o.seed };
  bakeFissures(S);
  return S;
}
function bakeFissures(S) {
  const { E, H, seed } = S;
  for (const c of S.cracks) {
    const pts = c.pts;
    let total = 0;
    const acc = [0];
    for (let i = 1; i < pts.length; i++) {
      total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      acc.push(total);
    }
    c.total = total;
    c.px = [];
    let x02 = Infinity, y02 = Infinity, x12 = -Infinity, y12 = -Infinity;
    for (const [x, y] of pts) {
      x02 = Math.min(x02, x);
      y02 = Math.min(y02, y);
      x12 = Math.max(x12, x);
      y12 = Math.max(y12, y);
    }
    const m = c.w + 4;
    const visit = (x, y) => {
      let best = 1e9, along = 0, nx = 0, ny = 0, ox = 0, oy = 0;
      for (let i = 1; i < pts.length; i++) {
        const [ax, ay] = pts[i - 1], [bx, by] = pts[i];
        const dx = bx - ax, dy = by - ay, L2 = dx * dx + dy * dy || 1;
        const t = clamp(((x - ax) * dx + (y - ay) * dy) / L2);
        const qx = ax + dx * t, qy = ay + dy * t, d = Math.hypot(x - qx, y - qy);
        if (d < best) {
          best = d;
          along = acc[i - 1] + t * Math.sqrt(L2);
          const L = Math.sqrt(L2);
          nx = dy / L;
          ny = -dx / L;
          ox = x - qx;
          oy = y - qy;
        }
      }
      const bu = along / total;
      const taper = c.main ? (1 - 0.62 * bu) * (1 - smooth(0.8, 1, bu)) : 1 - bu;
      const side = ox * nx + oy * ny;
      const up = side > 0;
      const tooth = (s, f) => {
        const q = along / H * f + s * 11;
        const i = Math.floor(q), fr = q - i;
        return lerp(rand(i, seed + s), rand(i + 1, seed + s), fr) - 0.5;
      };
      const s0 = up ? 1 : 2;
      const hw = Math.max(0.6, c.w * 0.5 * taper * (1 + 0.6 * tooth(s0, 12) + 0.25 * tooth(s0 + 5, 30)));
      if (best > hw) return;
      const v = (up ? best : -best) / hw;
      let col;
      if (!c.main) col = v > 0.2 ? E[2] : E[1];
      else if (v > -0.35) {
        const st = noise2(x / H * 60, y / H * 4, seed + 9);
        const st2 = noise2(x / H * 130, y / H * 10, seed + 10);
        const depth = (v + 0.35) / 1.35;
        const k = clamp(0.15 + depth * 0.65 + st * 0.5 + st2 * 0.25);
        col = E[Math.round(lerp(1, 5, k))];
        if (v > 0.9) col = E[3];
      } else {
        col = v < -0.85 ? E[2] : v < -0.6 ? E[1] : E[0];
      }
      c.px.push(x, y, along, best / hw, col);
    };
    for (let y = Math.floor(y02 - m) + 0.5; y < y12 + m; y++) for (let x = Math.floor(x02 - m) + 0.5; x < x12 + m; x++) visit(x, y);
  }
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const c of S.cracks) for (let i = 0; i < c.px.length; i += 5) {
    x0 = Math.min(x0, c.px[i]);
    x1 = Math.max(x1, c.px[i]);
    y0 = Math.min(y0, c.px[i + 1]);
    y1 = Math.max(y1, c.px[i + 1]);
  }
  x0 = Math.floor(x0);
  y0 = Math.floor(y0);
  const w = Math.ceil(x1) - x0, h = Math.ceil(y1) - y0, n = w * h;
  const G = { x0, y0, w, h, c: new Uint32Array(n), a: new Float32Array(n), e: new Float32Array(n), id: new Uint8Array(n) };
  S.cracks.forEach((c, ci) => {
    for (let i = 0; i < c.px.length; i += 5) {
      const k = (Math.floor(c.px[i + 1]) - y0) * w + Math.floor(c.px[i]) - x0;
      G.c[k] = c.px[i + 4];
      G.a[k] = c.px[i + 2];
      G.e[k] = c.px[i + 3];
      G.id[k] = ci;
    }
  });
  S.fmap = G;
}
function drawFissures(p, S, env) {
  if (env.crack <= 0) return;
  const { H } = S;
  if (S.ang !== 0) {
    const G = S.fmap;
    p.each(G.x0, G.y0, G.x0 + G.w, G.y0 + G.h, (x, y, sx, sy) => {
      const i = Math.floor(x - G.x0), j = Math.floor(y - G.y0);
      if (i < 0 || j < 0 || i >= G.w || j >= G.h) return;
      const k = j * G.w + i, col = G.c[k];
      if (!col) return;
      const c = S.cracks[G.id[k]], along = G.a[k];
      const reach = c.total * (c.main || env.crackReach >= 1 ? env.crackReach : clamp((env.crackReach - c.at) / (1 - c.at)));
      if (along > reach) return;
      if (reach < c.total && G.e[k] > (0.35 + 0.65 * smooth(0, 0.25 * H, reach - along)) * (0.6 + 0.4 * env.crackReach)) return;
      p.blendPx(sx, sy, col, env.crack);
    });
    return;
  }
  for (const c of S.cracks) {
    const total = c.total;
    const reach = total * (c.main || env.crackReach >= 1 ? env.crackReach : clamp((env.crackReach - c.at) / (1 - c.at)));
    if (reach <= 0) continue;
    const px = c.px, open = reach < total;
    for (let i = 0; i < px.length; i += 5) {
      const along = px[i + 2];
      if (along > reach) continue;
      if (open && px[i + 3] > (0.35 + 0.65 * smooth(0, 0.25 * H, reach - along)) * (0.6 + 0.4 * env.crackReach)) continue;
      const x = px[i], y = px[i + 1];
      p.blendPx(p.cellX(x, y), p.cellY(x, y), px[i + 4], env.crack);
    }
  }
}
function flight(r, env) {
  let dx = 0, dy = 0, rot = 0;
  if (env.b < 1) {
    const k = ease.outCubic(env.b), q = 1 - k;
    dx -= q * (0.35 + 0.25 * r.x);
    dy += q * (0.75 - r.y) - Math.sin(Math.PI * k) * 0.12;
    rot -= q * 2.2;
  }
  dx += env.hold * 0.025 * r.vx;
  if (env.fall > 0) {
    const f = env.fall, g = seg(f, 0, 0.75);
    const land = Math.max(r.y + 0.12, 0.82 + r.tone * 0.16);
    dx += 0.25 * r.vx * ease.outQuad(g);
    dy += (land - r.y) * (g * g * 0.6 + g * 0.4) - Math.sin(Math.PI * g) * 0.06;
    rot += g * 1.6 * r.vx;
  }
  return [dx, dy, rot];
}
function drawRock(p, S, r, a, env) {
  const { E, H, fx, fy } = S;
  const [ox, oy, rot] = flight(r, env);
  const cx = fx + (r.x + ox) * H, cy = fy + (r.y + oy) * H, R0 = r.r * H;
  const cr = Math.cos(rot), sr = Math.sin(rot);
  const pts = rot === 0 ? r.pts.map(([x, y]) => [cx + x * H, cy + y * H]) : r.pts.map(([x, y]) => [cx + (x * cr - y * sr) * H, cy + (x * sr + y * cr) * H]);
  const base = 4 + Math.floor(r.tone * 1.9);
  const ct = Math.cos(r.tl + rot), st = Math.sin(r.tl + rot);
  let bx0 = 1e9, by0 = 1e9, bx1 = -1e9, by1 = -1e9;
  for (const [x, y] of pts) {
    bx0 = Math.min(bx0, x);
    bx1 = Math.max(bx1, x);
    by0 = Math.min(by0, y);
    by1 = Math.max(by1, y);
  }
  p.each(bx0, by0, bx1, by1, (x, y, sx, sy) => {
    let inside = false, edge = 1e9;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const [xi, yi] = pts[i], [xj, yj] = pts[j];
      if (yi > y !== yj > y && x < (xj - xi) * (y - yi) / (yj - yi) + xi) inside = !inside;
      const dx = xj - xi, dy = yj - yi, t = clamp(((x - xi) * dx + (y - yi) * dy) / (dx * dx + dy * dy || 1));
      edge = Math.min(edge, Math.hypot(x - xi - dx * t, y - yi - dy * t));
    }
    if (!inside) return;
    const lx = (x - cx) / R0, ly = (y - cy) / R0;
    const across = -lx * st + ly * ct;
    const grain = noise2(x * 0.35, y * 0.35, S.seed + 50) * 0.3;
    const lit = -across * 1.2 - lx * 0.3 + grain;
    let k = lit > 0.25 ? base + 2 : lit > -0.15 ? base + 1 : base - 1;
    if (edge < Math.max(1, R0 * 0.1)) k = lit > 0.4 ? base + 1 : 2;
    p.blendPx(sx, sy, E[clamp(k, 0, 7)], a);
  });
}
function drawDebris(p, S, env, front) {
  if (env.debris <= 0) return;
  const { E, H, fx, fy } = S;
  if (!front) {
    p.each(fx + 1.4 * H, fy + 0.1 * H, fx + 3.7 * H, fy + 1.05 * H, (x, y, sx, sy) => {
      const u = (x - fx) / H, w = (y - fy) / H;
      const env2 = smooth(1.4, 2.2, u) * (1 - smooth(3.2, 3.7, u)) * Math.exp(-((w - 0.62) ** 2) / 0.045);
      if (env2 < 0.02) return;
      const n = S.haze(u, w);
      const a = clamp(env2 * (0.6 + n * 1.4)) * 0.75 * env.debris * (env.b < 1 ? smooth(0.2, 1, env.b) : 1) * (1 - 0.6 * env.fall);
      if (a > 0.03) p.blendPx(sx, sy, n > 0.15 ? E[7] : n > -0.1 ? E[6] : E[5], a);
    });
    for (const g of S.grit) {
      let gx = g.x, gy = g.y;
      if (env.b < 1) {
        const q = 1 - ease.outCubic(env.b);
        gx -= q * 0.4;
        gy += q * (0.8 - g.y);
      }
      if (env.fall > 0) {
        gx += 0.15 * env.fall;
        gy += (Math.max(g.y, 0.85) - g.y) * env.fall;
      }
      const x = fx + gx * H, y = fy + gy * H, c = E[2 + Math.floor(g.tone * 5.5)];
      const n = g.s + 1;
      for (let q = 0; q < n; q++) {
        soft(p, x + q, y, c, 0.85 * env.debris);
        if (g.s > 1) soft(p, x + q, y + 1, c, 0.7 * env.debris);
      }
    }
  }
  for (const r of S.rocks) if (r.front === front) drawRock(p, S, r, env.debris, env);
  if (front) for (const s of S.specks) {
    if (s.x > CONE_LEN * env.coneReach) continue;
    const sa = env.debris * env.cone;
    const sx = fx + (s.x + env.hold * 0.06 + env.coneOut * 0.3) * H, sy = fy + s.y * H;
    for (let k = 0; k < s.l * 2; k++) {
      soft(p, sx + k, sy, E[1], 0.9 * sa);
      soft(p, sx + k, sy + 1, E[1], 0.8 * sa);
    }
  }
}
function drawRing(p, S, i, env, near) {
  const k = env.ring(i);
  if (k <= 0) return;
  const r = RINGS[i], { H, fx, fy } = S;
  const P2 = r.lav ? S.V : S.C;
  const g = env.ringGrow(i), o = env.ringOut;
  const sc = g >= 1 && o <= 0 ? 1 : (0.55 + 0.45 * g) * (1 + 0.18 * ease.outQuad(o));
  const rx0 = g >= 1 && o <= 0 ? r.x : r.x - (1 - g) * 0.12 + 0.22 * ease.outQuad(o);
  const cx = fx + rx0 * H, cy = fy, ry = r.h * H * sc / 2, rx = ry * r.w;
  const S0 = o > 0 ? r.s * H * (1 - 0.8 * ease.outQuad(o)) : r.s * H;
  const m = S0 + 2;
  p.each(cx - rx - m, cy - ry - m, cx + rx + m, cy + ry + m, (x, y, sx, sy) => {
    const dx = x - cx, dy = y - cy;
    if (near ? dx < 0 : dx >= 0) return;
    const nx = dx / rx, ny = dy / ry, q = Math.hypot(nx, ny);
    if (q < 0.3 || q > 1.8) return;
    const gx = nx / rx, gy = ny / ry, gl = Math.hypot(gx, gy) / q;
    const ang = Math.atan2(ny, nx), c = Math.cos(ang);
    const wob = noise(ang * 3, i + 40) * S0 * 0.12;
    const d = (q - 1) / gl - wob;
    const front = smooth(-0.8, 0.7, c);
    const th = S0 * (0.4 + 0.6 * front) * (1 + 0.25 * noise(ang * 2.2, i + 20));
    const hw = th / 2;
    if (Math.abs(d) > hw + 0.5) return;
    const cover = clamp(hw + 0.5 - Math.abs(d));
    const v = d / hw;
    const band2 = noise(ang * 6 + v * 2, i + 60);
    let idx;
    if (v < -0.6) idx = 1 + front * 0.6;
    else if (v < -0.25) idx = 2.2 + front * 1;
    else if (v < 0.45) idx = 3.6 + front * 2.4;
    else idx = 2.6 + front * 1.8;
    idx = clamp(Math.round(idx + band2 * 0.8), 0, 6);
    let a = cover * k * (0.8 + 0.2 * front);
    if (o > 0) a *= 1 - smooth(0.3, 1, o + 0.35 * noise(ang * 4, i + 80));
    p.blendPx(sx, sy, P2[idx], a);
    if (front > 0.6 && v > -0.1 && v < 0.15) p.blendPx(sx, sy, P2[6], 0.5 * a);
    if (front > 0.5) p.add(sx, sy, P2[3], 0.12 * a * front);
  });
  if (near) {
    for (let j = 0; j < 10; j++) {
      const a = lerp(-1.3, 1.3, j / 9);
      p.glow(cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, S0 * 1.5 + 2, P2[3], 0.1 * k);
    }
  }
}
function drawCone(p, S, env) {
  if (env.cone <= 0) return;
  const { C, H, fx, fy, seed } = S;
  const L = CONE_LEN * env.coneReach;
  const co = env.coneOut;
  const thin = co > 0 ? 1 - 0.55 * ease.inQuad(co) : 1;
  const drift = co * 0.35;
  const at = (x, e) => [fx + (x + drift) * H, fy + e * coneHalf(x) * thin * H];
  const body = (x, y, sx, sy) => {
    const u = (x - fx) / H - drift;
    if (u <= 0) return;
    const hh = coneHalf(u) * thin * H, v = (y - fy) / hh;
    const av = Math.abs(v);
    if (av > 1) return;
    const s1 = noise(v * 26, seed + 1), s2 = noise(v * 75 + u * 0.12, seed + 2);
    const streak = s1 * 0.6 + s2 * 0.4;
    const tip = L * (1 - 0.28 * av * av) + s1 * 0.3;
    const fade = 1 - smooth(tip * 0.75, tip, u);
    const core = Math.exp(-av * av * (11 + u * 3));
    const sheath = clamp((streak - 0.05 + (1 - av) * 0.45) * 1.8) * (1 - av * 0.35) * 0.85;
    let a = clamp(Math.max(core * 0.95, sheath) * fade * (u < 0.03 ? u / 0.03 : 1)) * env.cone;
    if (co > 0) a *= smooth(co * 1.2 - 0.3, co * 1.2 + 0.3, u);
    if (env.hold !== 0) a *= 1 - 0.12 * Math.abs(env.hold) * (0.5 + 0.5 * noise(v * 20 + env.t * 30, seed + 7));
    if (a < 0.04) return;
    const col = core > 0.4 ? C[6] : core > 0.12 || streak > 0.35 ? C[5] : streak > 0.1 ? C[4] : C[3];
    p.blendPx(sx, sy, col, a * 0.9);
    p.add(sx, sy, C[4], 0.05 * a);
  };
  for (let s = 0; s < L; s += 0.25) {
    const e = Math.min(L, s + 0.25), hh = coneHalf(e) * thin * H + 1;
    p.each(fx + (s + drift) * H, fy - hh, fx + (e + drift) * H, fy + hh, (x, y, sx, sy) => {
      const u = (x - fx) / H - drift;
      if (u < s || u >= e) return;
      body(x, y, sx, sy);
    });
  }
  for (const r of S.rays) {
    const end = Math.min(r.end, L);
    if (end <= r.start) continue;
    const [x0, y0] = at(r.start, r.e), [x1, y1] = at(end, r.e);
    const hot = 1 - Math.abs(r.e);
    const sh = env.hold !== 0 ? 1 - 0.25 * Math.abs(env.hold) * (0.5 + 0.5 * Math.sin(env.t * 40 + r.tone * 30)) : 1;
    ray(
      p,
      x0,
      y0,
      x1,
      y1,
      r.w * H * thin,
      0.2,
      (u) => hot > 0.7 && u < 0.8 ? C[6] : r.tone > 0.55 ? C[5] : r.tone > 0.25 ? C[4] : C[2],
      (u) => r.a * env.cone * sh * (r.start > 0.1 ? smooth(0, 0.15, u) : 1) * (1 - smooth(0.6, 1, u)) * (co > 0 ? smooth(co * 0.8 - 0.2, co * 0.8 + 0.2, u) : 1),
      0.04
    );
  }
  for (const f of S.flares) {
    const end = Math.min(f.end, L);
    const [x1, y1] = at(end, f.e);
    ray(p, fx + drift * H, fy, x1, y1, f.w * H * thin, 0.3, (u) => u < 0.6 ? C[6] : C[5], (u) => f.a * env.cone * (1 - co) * (1 - smooth(0.55, 1, u)), 0.06);
  }
  for (const s of S.strays) {
    if (s.x0 >= L) continue;
    const [x0, y0] = at(s.x0, s.e), [x1, y1] = at(Math.min(s.x1, L), s.e);
    ray(p, x0, y0, x1, y1, s.w * H, 0.3, () => C[5], (u) => s.a * env.cone * smooth(0, 0.2, u) * (1 - smooth(0.5, 1, u)), 0.05);
  }
  p.glow(fx + 0.08 * H, fy, 0.3 * H, C[4], 0.3 * env.cone);
  p.glowLine(fx, fy, fx + Math.min(2.6, L) * H, fy, 0.25 * H, C[3], 0.06 * env.cone);
}
function drawCharge(p, S, env) {
  const c = env.charge;
  if (c <= 0) return;
  const { C, H, cx, cy } = S;
  for (const m of S.motes) {
    const u = clamp((c - m.d) / (1 - m.d));
    if (u <= 0) continue;
    const e = ease.inQuad(u);
    const r = m.r * (1 - e) * H;
    const a = m.a + u * 0.8;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r * 0.8;
    const tail = 0.16 * H * (0.5 + u);
    const tx = cx + Math.cos(a - 0.1) * (r + tail), ty = cy + Math.sin(a - 0.1) * (r + tail) * 0.8;
    const al = smooth(0, 0.2, u) * (1 - smooth(0.85, 1, u));
    ray(p, x, y, tx, ty, m.s * H, 0.6, (q) => q < 0.4 ? C[6] : m.tone > 0.5 ? C[4] : C[2], (q) => al * (1 - q * 0.7), 0.3);
  }
  const k = c;
  p.glow(cx, cy, (0.1 + 0.18 * k) * H, C[4], 0.8 * k);
  const rr = (0.02 + 0.05 * k) * H;
  p.each(cx - rr - 1, cy - rr - 1, cx + rr + 1, cy + rr + 1, (x, y, sx, sy) => {
    const d = Math.hypot(x - cx, y - cy);
    if (d < rr) p.blendPx(sx, sy, d < rr * 0.6 ? C[6] : C[4], clamp(rr - d + 0.5) * smooth(0, 0.3, c));
  });
}
function drawFlash(p, S, env) {
  const k = env.flash;
  if (k <= 0) return;
  const { C, H, fx, fy } = S;
  const spikes = [[0, 0.55, 0.09], [Math.PI, 0.18, 0.05], [-Math.PI / 2, 0.32, 0.06], [Math.PI / 2, 0.32, 0.06], [-0.6, 0.3, 0.045], [0.6, 0.3, 0.045], [-2.4, 0.16, 0.035], [2.4, 0.16, 0.035]];
  for (const [a, l, w] of spikes) {
    ray(p, fx, fy, fx + Math.cos(a) * l * H, fy + Math.sin(a) * l * H, w * H, 0.3, (u) => u < 0.7 ? C[6] : C[5], (u) => k * (1 - u * 0.6), 0.2);
  }
  const rr = 0.08 * H;
  p.each(fx - rr - 1, fy - rr - 1, fx + rr + 1, fy + rr + 1, (x, y, sx, sy) => {
    const d = Math.hypot(x - fx, y - fy);
    if (d < rr) p.blendPx(sx, sy, C[6], clamp(rr - d + 0.5) * k);
  });
  p.glow(fx, fy, 0.45 * H, C[5], 0.7 * k);
}
var SQUASH = 0.72;
var FIST = { frontR: [54, -72], frontL: [-56, -72], backR: [45, -107], backL: [-47, -107] };
var WIND = { frontR: [-32, -80], frontL: [32, -80], backR: [38, -66], backL: [-38, -66] };
function facingOf(dx, dy) {
  const dir = ((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) + 6) % 8 + 8) % 8;
  return dir <= 1 ? "frontL" : dir <= 3 ? "backL" : dir <= 5 ? "backR" : "frontR";
}
function aimOf(o) {
  const flip = !!o.flip;
  const wx = (flip ? -1 : 1) * Math.max(0, o.reach ?? 100), wy = o.targetY ?? 0;
  const ang = o.aim != null ? o.aim : Math.atan2(wy * SQUASH, Math.abs(wx));
  const face = facingOf(wx, wy);
  const k = o.height / 144, sg = flip ? -1 : 1;
  const [fx, fy] = FIST[face], [cx, cy] = WIND[face];
  return { ang, fx: fx * k * sg, fy: fy * k, cx: cx * k * sg, cy: cy * k };
}
function rotated(p, px, py, ang, fn) {
  if (ang === 0) return fn();
  const tx = p.tx, ty = p.ty, cs = p.cs, sn = p.sn, fl = p.fx;
  const sx = p.toX(px, py), sy = p.toY(px, py);
  const base = Math.atan2(sn, cs), a = base + ang * fl;
  p.cs = Math.cos(a);
  p.sn = Math.sin(a);
  p.tx = 0;
  p.ty = 0;
  p.tx = sx - p.toX(px, py);
  p.ty = sy - p.toY(px, py);
  fn();
  p.tx = tx;
  p.ty = ty;
  p.cs = cs;
  p.sn = sn;
}
var cache = /* @__PURE__ */ new Map();
function state(o) {
  const key = [o.seed, o.height, o.palette, o.lavender, o.earth].join("|");
  let base = cache.get(key);
  if (!base) {
    base = build({ ...o, fistX: 54 * o.height / 144, fistY: -72 * o.height / 144 });
    base.clods = base.rocks.filter((r) => r.clod);
    base.rocks = base.rocks.filter((r) => !r.clod);
    cache.set(key, base);
  }
  const A = aimOf(o);
  return { ...base, ...A, ground: base };
}
function create(o) {
  const S = state(o);
  let t = 0;
  const blast = (p, env) => rotated(p, S.fx, S.fy, S.ang, () => {
    for (let i = 0; i < RINGS.length; i++) drawRing(p, S, i, env, false);
    drawCone(p, S, env);
    for (let i = 0; i < RINGS.length; i++) drawRing(p, S, i, env, true);
    drawDebris(p, S, env, true);
  });
  return {
    update(dt) {
      t += dt;
    },
    drawBack(p) {
      if (t >= PHASE.decay[1] - 1e-6) return;
      const env = envelopes(t);
      rotated(p, 0, 0, S.ang, () => {
        drawFissures(p, S, env);
        if (env.debris > 0) for (const r of S.clods) drawRock(p, S.ground, r, env.debris, env);
      });
      rotated(p, S.fx, S.fy, S.ang, () => drawDebris(p, S, env, false));
      if (o.behind) blast(p, env);
    },
    draw(p) {
      if (t >= PHASE.decay[1] - 1e-6) return;
      const env = envelopes(t);
      drawCharge(p, S, env);
      if (!o.behind) blast(p, env);
      rotated(p, S.fx, S.fy, S.ang, () => drawFlash(p, S, env));
    }
  };
}

// entry.js
var runtimes = /* @__PURE__ */ new WeakMap();
function playAsuraStrike(game, Sprite, Container, dx, dy) {
  const w3 = game?.world3d;
  if (!w3?.scene || !w3.addGroundSprite || !Sprite || !Container) return false;
  let rt = runtimes.get(w3);
  if (!rt) {
    const probe = new Sprite();
    const Texture = probe.texture?.constructor;
    probe.destroy?.();
    if (!Texture) return false;
    rt = createCandyPixelfx(game, { Texture, Container });
    runtimes.set(w3, rt);
  }
  const p = game.player;
  if (!Number.isFinite(dx) || !Number.isFinite(dy) || Math.hypot(dx, dy) < 1e-6) {
    dx = p.facingX;
    dy = p.facingY;
  }
  const k = meta.scale ?? 1;
  rt.play(asura_strike_exports, {
    x: p.x,
    y: p.y,
    flip: dx < 0,
    reach: Math.abs(dx) / k,
    targetY: dy / k
  });
  return true;
}
export {playAsuraStrike,createFx,createFrame,clearFrame,asura_strike_exports as mod,build,meta,envelopes,drawFissures,drawRock,drawDebris,drawRing,drawCone,drawCharge,drawFlash,rotated,RINGS,state,Painter};
