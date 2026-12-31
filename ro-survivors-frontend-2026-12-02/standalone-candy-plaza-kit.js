// 由 scripts/winter-plaza/build.mjs 產生，不要手改。原始檔在 assets-src/winter-plaza/。
/*
Dual License for nb3-pixel-scene-craft (Pixel Barista)
======================================================

1. Pictures (`samples/`, `kit/library/`, `kit/page/*.png`): CC0 1.0 Universal (Public Domain)
   https://creativecommons.org/publicdomain/zero/1.0/

   The pictures the starter scene and the tools make from this folder alone are
   CC0 as well: use them in your game, commercial or not, without asking.

2. Scripts, kit, starter scene, prompts and documentation
   (`scripts/`, `kit/` without its pictures, `starter_scene/`, `references/`,
   `tests/`, `*.md`): MIT License

Copyright (c) 2026 cayden970207

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
*/
export function createPlazaKit(fetch) {
const {Water}=(()=>{
// water.js - open water as marks: every wave, ripple and foam line is a run of level strokes, coloured by the bed below it and by the light.
//
// Two pictures hold everything (kit/pvsea.py writes them). bits: the bytes of its red, green and blue values, one after the other:
//   length of the head (4 bytes), the head as JSON, then for all strokes: rows down, x (low bytes, high bytes), length, mark; strokes per picture;
//   and for all places: x, y, picture, start, period (each low bytes, high bytes). bed: red = tone + 1 (0 = dry), green = one bit of shade for every light.

const mod = (a, n) => ((a % n) + n) % n;
const pixels = async (url) => {
  const b = await createImageBitmap(await (await fetch(url)).blob(), { colorSpaceConversion: 'none', premultiplyAlpha: 'none' });
  const c = new OffscreenCanvas(b.width, b.height), g = c.getContext('2d', { willReadFrequently: true });
  g.drawImage(b, 0, 0);
  return g.getImageData(0, 0, b.width, b.height);
};

class Water {
  static async open(bits, bed) {
    const w = new Water(), a = (await pixels(bits)).data, n = a.length / 4 * 3, raw = new Uint8Array(n);
    for (let i = 0, j = 0; j < n; i += 4) { raw[j++] = a[i]; raw[j++] = a[i + 1]; raw[j++] = a[i + 2]; }
    let p = 4 + new DataView(raw.buffer).getUint32(0, true);
    const H = w.head = JSON.parse(new TextDecoder().decode(raw.subarray(4, p)));
    const one = (k) => raw.subarray(p, p += k);
    const two = (k, T) => { const lo = one(k), hi = one(k); return T.from({ length: k }, (_, i) => lo[i] | hi[i] << 8); };
    w.down = one(H.runs); w.x = two(H.runs, Uint16Array); w.len = one(H.runs); w.mark = one(H.runs);
    const count = two(H.frames, Uint16Array);
    w.start = new Uint32Array(H.frames + 1);
    count.forEach((c, i) => { w.start[i + 1] = w.start[i] + c; });
    w.at = Array.from({ length: 5 }, () => two(H.at, Int16Array));
    // the bed: which row of colours every pixel uses, for every light
    const q = (await pixels(bed)).data, N = H.w * H.h;
    w.rows = {}; w.wet = new Uint8Array(N);
    H.looks.forEach((l, i) => {
      const r = w.rows[l] = new Uint16Array(N);
      for (let k = 0; k < N; k++) { const t = q[k * 4]; if (t) { w.wet[k] = 1; r[k] = (t - 1 + 8 * (q[k * 4 + 1] >> i & 1)) * H.marks; } }
    });
    const rgb = (h, i) => 0xff000000 | parseInt(h.substr(i + 4, 2), 16) << 16 | parseInt(h.substr(i + 2, 2), 16) << 8 | parseInt(h.substr(i, 2), 16);
    w.pal = Object.fromEntries(H.looks.map((l) => [l, Uint32Array.from({ length: 16 * H.marks }, (_, i) => rgb(H.tab[l], i * 6))]));
    w.lamp = new Map(H.lit.map(([m, c]) => [m, rgb(c, 0)]));
    w.buf = new Uint8Array(N); w.canvas = new OffscreenCanvas(H.w, H.h); w.g = w.canvas.getContext('2d');
    w.out = new ImageData(H.w, H.h); w.px = new Uint32Array(w.out.data.buffer);
    return w;
  }

  // the strokes of picture f, its corner at (X, Y)
  frame(f, X, Y, add = 0) {
    const { w, h } = this.head, b = this.buf;
    let y = Y;
    for (let i = this.start[f], e = this.start[f + 1]; i < e; i++) {
      y += this.down[i];
      if (y < 0 || y >= h) continue;
      const a = Math.max(0, X + this.x[i]), z = Math.min(w, X + this.x[i] + this.len[i]);
      if (z > a) b.fill(this.mark[i] + add, y * w + a, y * w + z);
    }
  }

  draw(g, T, look, lamps) {
    const H = this.head, tick = Math.floor(T * H.fps), key = `${tick} ${look} ${lamps}`;
    if (key !== this.key) { this.key = key; this.paint(T, tick, look, lamps); }
    g.drawImage(this.canvas, H.x, H.y);
  }

  paint(T, tick, look, lamps) {
    const H = this.head, [ax, ay, kind, from, period] = this.at;
    this.buf.fill(0);
    for (const d of H.draw) {
      if (d.f !== undefined) {                                                  // a large run that closes: foam at the shore, a mirror image, a fall
        if (d.lit && !lamps) continue;
        this.frame(d.f + mod(d.fast ? Math.floor(T * H.fps * d.fast) : Math.floor(tick / d.every), d.n), d.x, d.y, d.lit ? 128 : 0);
      } else if (d.swim) {                                                      // round and round on an ellipse, always nose first
        for (const [cx, cy, rx, ry, turn, phase, first] of d.swim) {
          const a = turn * T + phase, way = Math.atan2(2 * ry * Math.cos(a) * Math.sign(turn), -rx * Math.sin(a) * Math.sign(turn));
          const [f, , hw, hh] = H.sets[d.k][first + mod(Math.round(way / Math.PI / 2 * d.dirs), d.dirs) * d.tail + mod(Math.floor(tick / d.every), d.tail)];
          this.frame(f, Math.round(cx + rx * Math.cos(a)) - hw, Math.round(cy + ry * Math.sin(a)) - hh);
        }
      } else {                                                                  // many small runs, each at its place: it plays once, then rests until its period is over
        for (let i = d.a; i < d.a + d.n; i++) {
          const t = tick + from[i], round = Math.floor(t / period[i]), step = Math.floor((t - round * period[i]) / d.every);
          const base = kind[i] - kind[i] % d.change, [f, n, hw, hh] = H.sets[d.k][base + (kind[i] - base + round) % d.change];
          if (step >= n) continue;
          const r = mod(Math.sin(i * 12.99 + round * 78.23) * 43758.5, 1) * 2 - 1, back = Math.round(r * d.back);
          this.frame(f + step, ax[i] - hw + Math.round(d.go[0] * step) + back, ay[i] - hh + Math.round(d.go[1] * step));
        }
      }
    }
    const { buf, wet, px } = this, row = this.rows[look] ?? Object.values(this.rows)[0], pal = this.pal[look] ?? Object.values(this.pal)[0];
    for (let k = 0; k < px.length; k++) px[k] = wet[k] ? (buf[k] < 128 ? pal[row[k] + buf[k]] : this.lamp.get(buf[k] - 128) ?? 0) : 0;
    this.g.putImageData(this.out, 0, 0);
  }
}

return {Water};})();
const {Ground,unpack}=(()=>{
// paths.js - where one can stand, how one slides along a wall, and the way from here to there. Works in the browser and in node.
//
// The ground is a grid of cells on one or more floors (a bridge over a path has two). Every cell holds its height; 0 = nobody can stand there.
// One can go to a neighbouring cell when it is not more than nav.maxStepDeltaM higher or lower. That is the only rule: stairs need nothing special.

const near4 = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1]], near8 = [...near4, [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];

class Heap {                                                     // the cheapest entry comes out first
  constructor() { this.a = []; }
  get size() { return this.a.length; }
  push(c, v) {
    const a = this.a;
    let i = a.push([c, v]) - 1;
    for (let p; i && a[p = (i - 1) >> 1][0] > a[i][0]; i = p) [a[p], a[i]] = [a[i], a[p]];
  }
  pop() {
    const a = this.a, top = a[0], last = a.pop();
    if (!a.length) return top;
    a[0] = last;
    for (let i = 0; ;) {
      let k = i;
      for (const c of [2 * i + 1, 2 * i + 2]) if (c < a.length && a[c][0] < a[k][0]) k = c;
      if (k === i) return top;
      [a[k], a[i]] = [a[i], a[k]]; i = k;
    }
  }
}

class Ground {
  // nav: the part "nav" of walk_meta.json; raw: the unpacked nav.bin as Uint16Array; links: ways the grid does not know (a ladder, a door), [{a: [x, y, z], b: [x, y, z]}]
  constructor(nav, raw, links = []) {
    Object.assign(this, { nav, w: nav.gw, h: nav.gh, floors: nav.layers, n: nav.gw * nav.gh });
    this.z = Float32Array.from(raw, (v) => (v === nav.blockedValue ? NaN : v / nav.zScale - nav.zOffsetM));
    // how close the next edge is, in cells (up to 5): ways keep a little distance from walls and water
    this.room = new Uint8Array(this.z.length).fill(5);
    let rim = [];
    this.z.forEach((z, c) => { if (z === z && near4.some(([i, j]) => this.next(c, i, j) < 0)) { this.room[c] = 0; rim.push(c); } });
    for (let d = 1; d < 5; d++) {
      const more = [];
      for (const c of rim) for (const [i, j] of near4) { const q = this.next(c, i, j); if (q >= 0 && this.room[q] > d) { this.room[q] = d; more.push(q); } }
      rim = more;
    }
    this.links = new Map();
    for (const l of links) {
      const a = this.cell(l.a), b = this.cell(l.b);
      if (a >= 0 && b >= 0) { this.links.set(a, [...(this.links.get(a) ?? []), b]); this.links.set(b, [...(this.links.get(b) ?? []), a]); }
    }
  }

  pos(c) { const k = c % this.n; return [this.nav.xMin + (k % this.w) * this.nav.cellM, this.nav.yMin + Math.floor(k / this.w) * this.nav.cellM, this.z[c]]; }

  // the cell one reaches from c by one step of (i, j), or -1
  next(c, i, j) {
    const k = c % this.n, x = k % this.w + i, y = Math.floor(k / this.w) + j;
    if (x < 0 || y < 0 || x >= this.w || y >= this.h) return -1;
    let best = -1, d = this.nav.maxStepDeltaM + .015;
    for (let l = 0, q = y * this.w + x; l < this.floors; l++, q += this.n) {
      const e = Math.abs(this.z[q] - this.z[c]) + (l === Math.floor(c / this.n) ? 0 : .01);
      if (e <= d) { d = e; best = q; }
    }
    return best;
  }

  // the free cell nearest to a point, no further than reach metres; z may be left out: then the highest floor there counts
  cell([x, y, z = null], reach = .6) {
    const g = this.nav.cellM, i = (x - this.nav.xMin) / g, j = (y - this.nav.yMin) / g, r = Math.ceil(reach / g);
    let best = -1, d = 1e9;
    for (let b = Math.max(0, Math.round(j) - r); b <= Math.min(this.h - 1, Math.round(j) + r); b++) for (let a = Math.max(0, Math.round(i) - r); a <= Math.min(this.w - 1, Math.round(i) + r); a++) for (let l = 0; l < this.floors; l++) {
      const c = l * this.n + b * this.w + a, h = this.z[c];
      if (h !== h) continue;
      const e = Math.hypot(a - i, b - j) * g + (z === null ? -h * .001 : Math.abs(h - z) * 1.5);
      if (e < d && Math.hypot(a - i, b - j) * g <= reach) { d = e; best = c; }
    }
    return best;
  }

  // one small step on foot from p = [x, y, z]: straight on, else along whatever is in the way, else nothing
  step(p, dx, dy) {
    const c = this.cell(p, .15);
    for (const [a, b] of [[dx, dy], [dx, 0], [0, dy]]) {
      if (!a && !b) continue;
      const q = this.cell([p[0] + a, p[1] + b, p[2]], .08);
      if (q >= 0 && (q === c || Math.abs(this.z[q] - p[2]) <= this.nav.maxStepDeltaM + .015)) return [p[0] + a, p[1] + b, this.z[q]];
    }
    return p;
  }

  // can one walk from a to b in a straight line?
  straight(a, b) {
    const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (this.nav.cellM * .5));
    let p = a;
    for (let k = 1; k <= n; k++) {
      const q = this.cell([a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, p[2]], .08);
      if (q < 0 || Math.abs(this.z[q] - p[2]) > this.nav.maxStepDeltaM + .015 || (this.room[q] < 1 && k < n - 2 && k > 2)) return false;
      p = [0, 0, this.z[q]];
    }
    return Math.abs(p[2] - b[2]) < .4;
  }

  // corner points of the way from a to b, both included; null when there is none
  path(a, b, reach = .8) {
    const from = this.cell(a, reach), to = this.cell(b, reach);
    if (from < 0 || to < 0) return null;
    const goal = this.pos(to), g = this.nav.cellM, far = (c) => { const p = this.pos(c); return Math.hypot(p[0] - goal[0], p[1] - goal[1]) / g; };
    const cost = new Map([[from, 0]]), came = new Map(), heap = new Heap();
    heap.push(far(from), from);
    while (heap.size) {
      const [f, c] = heap.pop(), at = cost.get(c);
      if (c === to) break;
      if (f > at + far(c) + 1e-6) continue;
      const go = (q, d) => { const e = at + d * (1 + Math.max(0, 3 - this.room[q]) * .55); if (e < (cost.get(q) ?? 1e9)) { cost.set(q, e); came.set(q, c); heap.push(e + far(q), q); } };
      for (const [i, j, d] of near8) {
        const q = this.next(c, i, j);
        if (q < 0 || (i && j && (this.next(c, i, 0) < 0 || this.next(c, 0, j) < 0))) continue;        // never through a corner
        go(q, d);
      }
      for (const q of this.links.get(c) ?? []) go(q, 4);
    }
    if (!cost.has(to)) return null;
    const line = [to];
    while (line[0] !== from) line.unshift(came.get(line[0]));
    // pull the string tight: leave out every point that one does not need
    const P = line.map((c) => this.pos(c)), out = [P[0]];
    for (let i = 0; i < P.length - 1;) {
      let k = i + 1;
      for (const s of [160, 80, 40, 20, 10, 5, 3, 2]) if (i + s < P.length && this.straight(P[i], P[i + s])) { k = i + s; break; }
      out.push(P[i = k]);
    }
    return out;
  }
}

const unpack = async (buffer) => new Response(new Blob([buffer]).stream().pipeThrough(new DecompressionStream('deflate'))).arrayBuffer();

return {Ground,unpack};})();
const {Scene}=(()=>{
// scene.js - plays a living scene: one still picture for every light, and tracks of small pictures that lie over it.
//
//   const s = await Scene.load('1_heron_mill/');      reads scene.json
//   await s.light('morning');                         the pictures of one light
//   s.draw(g, T, 'morning', {lamps: 0});              paints the whole scene as it looks T seconds after the start: the same T gives the same picture
//
// A frame is a flat list [box, x, y, box, x, y, ...]; box k lies in sheet rects[5k] at rects[5k+1..2] and is rects[5k+3..4] large.
// Tracks are painted in the order of z. m = only in these lights, b = the part of the picture it can reach.


const TAU = Math.PI * 2, mod = (a, n) => ((a % n) + n) % n;
const chance = (a, b = 0) => mod(Math.sin(a * 127.1 + b * 311.7) * 43758.5453, 1);           // always the same number for the same place
const LAMPS = { morning: 0, sunset: .45, twilight: .95, night: 1 };                  // how many lamps burn: all whose order number is below this

const picture = async (url) => {
  const r = await fetch(url);
  if (!r.ok) throw new Error(url + ': ' + r.status);
  return createImageBitmap(await r.blob());
};

class Scene {
  static async load(dir) {
    const r = await fetch(dir + 'scene.json');
    if (!r.ok) throw new Error('no scene in ' + dir);
    const s = new Scene();
    Object.assign(s, { dir, meta: await r.json(), lights: {} });
    s.w = s.meta.w; s.h = s.meta.h; s.rects = s.meta.rects;
    for (const t of s.meta.tracks) if (t.t === 'sea') t.water = await Water.open(t.bits, t.bed);
    return s;
  }

  light(mood) {
    if (!this.meta.moods.includes(mood)) return Promise.reject(new Error('no such light: ' + mood));
    return this.lights[mood] ??= (async () => {
      const sheets = Array.from({ length: this.meta.sheets }, (_, i) => picture(`${this.dir}move_${mood}_${i}.webp`));
      return (this.lights[mood] = { mood, still: await picture(`${this.dir}detail_${mood}.png`), sheets: await Promise.all(sheets) });
    })();
  }

  put(f, dx = 0, dy = 0) {
    const { g, L } = this, R = this.rects;
    for (let i = 0; i < f.length; i += 3) {
      const r = f[i] * 5, w = R[r + 3], h = R[r + 4], x = f[i + 1] + dx, y = f[i + 2] + dy, v = this.view;
      if (x < v[2] && y < v[3] && x + w > v[0] && y + h > v[1]) g.drawImage(L.sheets[R[r]], R[r + 1], R[r + 2], w, h, x, y, w, h);
    }
  }

  // between: [[z, function]] things that do not belong to the scene (somebody who walks), painted at their own depth
  draw(g, T, mood, { lamps = LAMPS[mood] ?? 0, view = null, between = [] } = {}) {
    const L = this.lights[mood];
    if (!L?.still) return false;
    this.g = g; this.L = L; this.T = T; this.lamps = lamps; this.view = view ?? [0, 0, this.w, this.h];
    g.imageSmoothingEnabled = false;
    g.globalAlpha = 1;
    g.drawImage(L.still, 0, 0, this.w, this.h);
    const rest = [...between].sort((a, b) => a[0] - b[0]), v = this.view;
    for (const t of this.meta.tracks) {
      while (rest.length && rest[0][0] < t.z) rest.shift()[1](g);
      if (t.m && !t.m.includes(mood)) continue;
      if (t.b && (t.b[0] > v[2] || t.b[1] > v[3] || t.b[2] < v[0] || t.b[3] < v[1])) continue;
      KIND[t.t]?.(this, t, T);
    }
    for (const r of rest) r[1](g);
    g.globalAlpha = 1;
    return true;
  }
}

// ---------------------------------------------------------------- how every kind of track moves. s.put(frame, dx, dy) lays a frame down
const KIND = {
  // a run of pictures; q = the order in which they come, for rests and repeats; ph = seconds it is ahead
  loop(s, t, T) {
    const q = t.q ?? null, n = q ? q.length : t.f.length, i = mod(Math.floor((T + (t.ph ?? 0)) * t.fps), n);
    s.put(t.f[q ? q[i] : i]);
  },
  // everything that moves on open water, see water.js
  sea(s, t, T) { t.water.draw(s.g, T, s.L.mood, s.lamps > .5); },
  // a plant: a = leaning with the wind, c = swinging back. A gust runs over the picture every 8.5 seconds, from left to right
  leaf(s, t, T) {
    const u = mod(T - (t.x * .9 + t.y * .4) / 260 + chance(t.x, t.y) * .24, 8.5);
    const f = u < .34 ? t.a : u < .50 ? null : u < .84 ? t.c : u < 1.04 ? null : u < 1.24 ? t.a : null;
    if (f) s.put(f);
  },
  // something that floats or sways by whole pixels. a.. = a quick small swing, v.. = a slow wide one; under = its picture in the water, front = what stands before it
  move(s, t, T) {
    const p = t.p, sway = (a, n, h) => Math.round((a ?? 0) * Math.sin(TAU * (T / n + (h ?? 0))));
    const dx = sway(p.ax, p.tx ?? 9, p.px) + sway(p.vx, p.vt ?? 40, p.vp), slow = sway(p.vy, p.vt ?? 40, p.vp);
    if (t.under) s.put(t.under[Math.floor(T * 2.5) % t.under.length], dx, slow);
    s.put(t.f[mod(Math.floor(T * t.fps), t.f.length)], dx, slow + sway(p.ay, p.ty ?? 7, p.py));
    if (t.front) s.put(t.front);
  },
  // puffs that rise from (x, y), drift by (dx, -dy) in their life and grow from the first picture to the last
  smoke(s, t, T) {
    for (let k = Math.floor(T / t.every), age; (age = (T - k * t.every) / t.life) < 1; k--) {
      const f = t.f[Math.floor(age * t.f.length)], w = Math.sin(age * 5 + chance(k) * TAU) * 2 * age;
      s.put(f, Math.round(t.x + t.dx * age ** 1.4 + w), Math.round(t.y - t.dy * age));
    }
  },
  // a bird on a wide round. Pictures: dirs directions (0 = to the right, clockwise on the screen) times wings
  bird(s, t, T) {
    const a = TAU * (T / t.per + t.ph) * t.dir, x = t.cx + t.rx * Math.cos(a), y = t.cy + t.ry * Math.sin(a);
    const way = Math.atan2(t.ry * Math.cos(a) * t.dir, -t.rx * Math.sin(a) * t.dir), d = mod(Math.round(way / TAU * t.dirs), t.dirs);
    const beat = mod(T + t.ph * 7, 1.1 + t.glide), wing = beat < 1.1 ? [0, 1, 2, 1][Math.floor(beat * 9) % 4] : 1;
    s.put(t.f[d * t.wings + wing], Math.round(x), Math.round(y));
  },
  // n petals or leaves on their way down from a crown of w x h around (x, y)
  petals(s, t, T) {
    for (let i = 0; i < t.n; i++) {
      const life = 5 + 3 * chance(i, 1), k = Math.floor(T / life + chance(i, 2)), u = mod(T / life + chance(i, 2), 1), r = chance(i, k + 3);
      if (r > .72) continue;                                                                 // now and then nothing falls
      s.put(t.f[Math.floor(T * 4 + i) % t.f.length], Math.round(t.x + (chance(i, k) - .5) * t.w + 26 * u + 5 * Math.sin(u * 14 + i)), Math.round(t.y + (chance(i, k + 9) - .5) * t.h + 130 * u));
    }
  },
  // burning lamps: f = the bright glass, halo = the light around it, o = its place in the row when they are lit
  lamp(s, t) { if (s.lamps > t.o * .9 + .04) { s.put(t.f[0]); if (t.halo) s.put(t.halo); } },
  // butterflies and dragonflies: from place to place in quick bows, then a rest. fly, rest = which pictures belong to which (all, and the first two)
  flutter(s, t, T) {
    const n = t.at.length, step = t.stay ?? 4, k = Math.floor(T / step), u = Math.min(1, mod(T / step, 1) * 2.2), a = t.at[mod(k, n)], b = t.at[mod(k + 1, n)];
    const e = u * u * (3 - 2 * u), x = a[0] + (b[0] - a[0]) * e, y = a[1] + (b[1] - a[1]) * e - Math.sin(Math.PI * u) * 16 + (u < 1 ? 3 * Math.sin(T * 9) : 0);
    const q = u < 1 ? t.fly ?? t.f.map((_, i) => i) : t.rest ?? [0, 1];
    s.put(t.f[q[Math.floor(T * (u < 1 ? 11 : 1.2)) % q.length]], Math.round(x), Math.round(y));
  },
  // small lights that go on and off around their places
  firefly(s, t, T) {
    t.at.forEach(([x, y], i) => {
      const u = mod(T / (3 + 2 * chance(i)) + chance(i, 1), 1);
      if (u < .42) s.put(t.f[u < .08 || u > .34 ? 0 : 1], Math.round(x + 9 * Math.sin(T * .5 + i)), Math.round(y + 6 * Math.sin(T * .7 + i * 2)));
    });
  },
  // open fire: pictures and a light that trembles
  fire(s, t, T) { s.put(t.f[Math.floor(T * (t.fps ?? 9)) % t.f.length]); if (t.halo && s.lamps > .3) s.put(t.halo, 0, Math.floor(T * 7) % 3 === 0 ? 1 : 0); },
  // something that crosses the picture on a straight line and comes again: a leaf on a brook, a paper lantern, a cloud
  drift(s, t, T) {
    const u = mod(T / t.per + (t.ph ?? 0), 1);
    s.put(t.f[mod(Math.floor(T * (t.fps ?? 2)), t.f.length)], Math.round(t.x0 + (t.x1 - t.x0) * u), Math.round(t.y0 + (t.y1 - t.y0) * u));
  },
};

return {Scene};})();
const {Walker}=(()=>{
// walk.js - somebody walks through the scene: click or arrow keys, hidden behind whatever stands in front, sits down on benches, stands in the light of the place.
//
//   const w = await Walker.load('1_heron_mill/walk/', {walk: 'figure_walk.png', sit: 'figure_sit.png'});
//   w.go([x, y, z]) or w.go(seat);  w.step(seconds, keys);  scene.draw(g, T, mood, {between: [[w.near, (g) => w.paint(g, mood)]]});
//
// The pictures are sheets of 64 x 64: columns are the eight pictures of a step, rows the directions S SE E NE N NW W SW (towards us first). The foot stands on row 58, the hip of a seated figure
// lies on row 45, the middle is column 32.
// The one who comes with the kit is a doll of nb3-pixel-paperdoll-craft. Every walking sheet of nb3-pixel-character-craft (studio_64, iso8) fits as well.


const S38 = Math.sqrt(3 / 8), S34 = Math.sqrt(.75), FOOT = 58, HIP = 45, SPEED = 3.0, STEP = .296;      // metres per second; metres per picture of the walk
const image = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(url); return createImageBitmap(await r.blob()); };
const bytes = async (url) => { const r = await fetch(url); if (!r.ok) throw new Error(url); return unpack(await r.arrayBuffer()); };

class Walker {
  static async load(dir, figure) {
    const w = new Walker(), r = await fetch(dir + 'walk_meta.json');
    if (!r.ok) throw new Error('no walk map in ' + dir);
    const m = w.meta = await r.json(), D = await bytes(dir + m.depth.file);
    [w.sheet, w.seats] = await Promise.all([image(figure.walk), image(figure.sit)]);
    w.depth = new Uint16Array(D, 0, m.width * m.height);
    w.ground = new Ground(m.nav, new Uint16Array(await bytes(dir + m.nav.file)), m.links);
    w.light = m.light && new Uint8Array(await bytes(dir + m.light.file));
    w.p = [m.spawn.x, m.spawn.y, m.spawn.z]; w.dir = m.spawn.dirIdx; w.way = []; w.seat = null; w.gone = 0;
    w.c = new OffscreenCanvas(64, 64); w.g = w.c.getContext('2d', { willReadFrequently: true });
    return w;
  }

  // the point of the picture that belongs to a point of the world
  px([x, y, z]) { const [a, b, c] = this.meta.camera.target, m = this.meta.orthoPxPerM; return [this.meta.width / 2 + m * Math.SQRT1_2 * (x - a + y - b), this.meta.height / 2 + m * (Math.SQRT1_2 * .5 * (x - a - y + b) - (z - c) * S34)]; }

  // the ground under a pixel, or null
  under(u, v) {
    let best = null;
    for (let z = 12; z > -12; z -= .05) {                                       // down along the line of sight; the first floor it meets
      const [a, b, c] = this.meta.camera.target, m = this.meta.orthoPxPerM, s = (u - this.meta.width / 2) / (m * Math.SQRT1_2), d = ((v - this.meta.height / 2) / m + (z - c) * S34) / (Math.SQRT1_2 * .5);
      const p = [a + (s + d) / 2, b + (s - d) / 2, z], k = this.ground.cell(p, .15);
      if (k >= 0 && Math.abs(this.ground.z[k] - z) < .06) { best = [p[0], p[1], this.ground.z[k]]; break; }
    }
    return best;
  }

  seatAt(u, v) { return this.meta.sitAnchors.find((s) => Math.hypot(s.cushion_u - u, (s.cushion_v - 8 - v) * .8) < 16); }

  go(to) {
    if (!to) return false;
    if (this.seat) this.up();
    const seat = to.id ? to : null, goal = seat ? [to.approach_x, to.approach_y, to.z] : to, way = this.ground.path(this.p, goal);
    if (!way) return false;
    this.way = way.slice(1); this.then = seat;
    return true;
  }

  up() { const s = this.seat; this.seat = null; this.p = [s.approach_x, s.approach_y, this.ground.z[this.ground.cell([s.approach_x, s.approach_y, s.z])]]; }

  // dt seconds go by; keys = [right, up] on the screen, each -1, 0 or 1
  step(dt, keys = [0, 0]) {
    if (keys[0] || keys[1]) {
      if (this.seat) this.up();
      this.way = []; this.then = null;
      const l = Math.hypot(keys[0], keys[1]), r = keys[0] / l * SPEED * dt, u = keys[1] / l * SPEED * dt * 1.3;      // up the screen is a longer way on the ground
      this.move((r - u) * Math.SQRT1_2, (r + u) * Math.SQRT1_2);
      return;
    }
    let left = SPEED * dt;
    while (this.way.length && left > 0) {
      const [x, y, z] = this.way[0], dx = x - this.p[0], dy = y - this.p[1], d = Math.hypot(dx, dy);
      if (d <= left) { this.p = [x, y, z]; this.way.shift(); left -= d; this.gone += d; if (this.way.length) continue; } else { this.move(dx / d * left, dy / d * left); left = 0; }
    }
    if (!this.way.length && this.then) { this.seat = this.then; this.then = null; this.dir = this.seat.dirIdx; }
    if (!this.way.length) this.gone = 0;
  }

  move(dx, dy) {
    const q = this.ground.step(this.p, dx, dy), d = Math.hypot(q[0] - this.p[0], q[1] - this.p[1]);
    this.gone = d > 1e-4 ? this.gone + d : 0;
    this.p = q;
    const a = Math.atan2(dx + dy, dx - dy);                                     // which way that is on the screen: 0 towards us, a quarter turn right
    this.dir = Math.round(a / Math.PI * 4 + 8) % 8;
  }

  // how near we are, on the scale of the tracks of the scene
  get near() { const s = this.seat; return s?.near ?? ((s ? s.x - s.y : this.p[0] - this.p[1]) * Math.SQRT1_2 + .05); }

  paint(g, mood) {
    const s = this.seat, [u, v] = s ? [s.cushion_u, s.cushion_v] : this.px(this.p), X = Math.round(u) - 32, root = s ? HIP : FOOT, Y = Math.round(v) - root, { width: W, height: H } = this.meta;
    const step = this.gone ? 1 + Math.floor(this.gone / STEP) % 8 : 0, still = !this.gone, c = this.g;
    c.clearRect(0, 0, 64, 64);
    if (s) c.drawImage(this.seats, 0, this.dir * 64, 64, 64, 0, 0, 64, 64);
    else c.drawImage(this.sheet, (still ? 2 : step - 1) * 64, this.dir * 64, 64, 64, 0, 0, 64, 64);
    const im = c.getImageData(0, 0, 64, 64), a = im.data, [r1, g1, b1] = this.shine(u, v - 10, mood);
    const own = s ? (s.near !== undefined ? s.near * S34 : (s.x - s.y) * S38) + s.seat_z * .5 : (this.p[0] - this.p[1]) * S38 + this.p[2] * .5;
    let hidden=0,visible=0;for (let y = 0; y < 64; y++) for (let x = 0, k = y * 256; x < 64; x++, k += 4) {
      if (!a[k + 3]) continue;
      const q = X + x, r = Y + y, d = q >= 0 && r >= 0 && q < W && r < H ? this.depth[r * W + q] : 0;
      if (d && d / 100 - 64 > own + (root - y) * .5 / (32 * S34) + (s ? .22 : .14)){ a[k+3] = 0; hidden++; } else visible++;                       // something stands in front of this pixel
      a[k] *= .38+.62*r1; a[k+1] *= .38+.62*g1; a[k+2] *= .38+.62*b1;
    }
    this.fraction=visible/(visible+hidden);c.putImageData(im, 0, 0);
    g.drawImage(this.c, X, Y);
  }

  // for looking at a walk map: somebody on every seat, at every named place and at n points spread over the ground
  crowd(n = 24) {
    const { ground: G, meta: m } = this, free = [...G.z.keys()].filter((c) => G.z[c] === G.z[c]);
    const at = (p, dir, seat = null) => Object.assign(Object.create(Walker.prototype), this, { p, dir, seat, way: [], gone: 0 });
    return [...m.sitAnchors.map((s) => at([s.x, s.y, s.z], s.dirIdx, s)),
      ...Object.values(m.places).map((p) => G.cell(p, .4)).filter((c) => c >= 0).map((c, i) => at(G.pos(c), i % 8)),
      ...Array.from({ length: n }, (_, i) => at(G.pos(free[Math.floor(((i + 1) * .618034) % 1 * free.length)]), (i * 3) % 8))];
  }

  // the light at a place of the picture, 1 = as the figure is drawn
  shine(u, v, mood) {
    const l = this.meta.light, m = l?.moods.indexOf(mood) ?? -1;
    if (m < 0) return [1, 1, 1];
    const i = Math.min(l.w - 1, Math.max(0, Math.floor(u / l.cell))), j = Math.min(l.h - 1, Math.max(0, Math.floor(v / l.cell))), k = ((m * l.h + j) * l.w + i) * 3;
    return [0, 1, 2].map((c) => this.light[k + c] / 128);
  }
}

return {Walker};})();
// Draw only on whole screen pixels. Snow depth is shared between all three lighting setups.
function drawSnow(g,w,h,t,mood,power) {
 const wrap=(x,n)=>((x%n)+n)%n, d=power??(mood==='morning'?.76:1);
 const hash=(a,b)=>wrap(Math.sin(a*136.21+b*47.651)*23174.559,1);
 g.save()
 for(let i=0;i<254;i++){
  const r=hash(i,6),phase=hash(i,4)*6.28, k=i%4,period=[36,24,18,12][k],p=wrap(t/period+hash(i,2),1)
  let y=Math.floor(p*(h+18)-9);
  let x=Math.round(wrap(hash(i,3)*(w+34)+p*53+Math.sin(p*12.56637+phase)*8+Math.sin(t*Math.PI/6+phase)*4,w+34)-17);
  g.globalAlpha=(.38+.47*hash(i,7))*(.78+.22*Math.sin(t*Math.PI/3+phase))*d;
  g.fillStyle= r<.34?'#dce8ff':'#fff9ef';
  if(r>.909){g.fillRect(x-2,y,5,1);g.fillRect(x,y-2,1,5);g.fillStyle='#fff';g.fillRect(x-1,y-1,3,3)}
  else if(r>.58){g.fillRect(x,y,2,2)}
  else g.fillRect(x,y,1,1)
 }
 g.restore()
}
function drawWalker(g,w,mood,t){
 const pos=w.px(w.p);
 if(!w.seat){
  const x=Math.round(pos[0]),y=Math.round(pos[1]),d=w.depth[y*w.meta.width+x]/100-64;
  if(d<(w.p[0]-w.p[1])*Math.sqrt(.375)+w.p[2]*.5+.29){
   g.fillStyle='#50334c54';g.fillRect(x-10,y-2,21,3);g.fillRect(x-7,y-3,15,5)
  }
 }
 w.paint(g,mood);
 if(w.fraction<.48&&!w.seat){
   const x=Math.round(pos[0]),y=Math.round(pos[1]-23-2*Math.sin(t*3));
   g.fillStyle='#5d426bba';g.fillRect(x-3,y-7,7,15);g.fillRect(x-7,y-3,15,7);
   g.fillStyle='#fff0a8';g.fillRect(x-1,y-6,3,13);g.fillRect(x-6,y-1,13,3);g.fillRect(x-2,y-3,5,7);
   g.fillStyle='#fffde9';g.fillRect(x-1,y-2,3,5)
 }
}
/* A continuous game clock. Time is local to the plaza. The last stop joins to the first. */
const DETAIL=2;
const SKY_H=328, SKY_W=1088, HORIZON=188, FULL_H=SKY_H+680;
const PHASES=[
 // hour, name, upper sky, horizon, sky reflection, cloud light, cloud shade, ambient colour, strength, stars
 [6,'粉紅色','f08fae','ffe0d3','efb3cf','fff5e6','d593ba','ff9db5',.138,.085],
 [9,'粉紫色','cb8ede','ffcedf','d1afdf','fff1ed','ae84d0','e6a7e9',.104,.042],
 [12,'紫色','8651cf','dfbbfa','ad99e0','fff0ff','9068c8','a281f0',.112,.05],
 [16,'紫藍色','4e4bbe','b299f9','8184d8','f7d9ff','6457b0','7674e6',.16,.31],
 [20,'藍色','102561','527fcd','315eaa','b5dbff','263f86','375cb4',.075,1],
 [24,'藍色','0b1a4a','375da8','274780','97beff','23336b','182c70',.16,1],
 [28,'粉藍色','83c3ee','d2edfa','88c5e5','fff4fb','88a9dd','97d6ff',.16,.41],
 [30,'粉紅色','f08fae','ffe0d3','efb3cf','fff5e6','d593ba','ff9db5',.138,.085]
];
const SKY_TIMES=[6,9,12,16,20,4], SKY_NAMES=['早上','上午','中午','午後','晚上','凌晨'];
const WHEEL=['morning','sunset','night'];
const skyMod=(i,n=24)=>((i%n)+n)%n, cut=x=>Math.max(0,Math.min(1,x)), ease=t=>t*t*(3-2*t), smooth=(a,b,n)=>ease(cut((n-a)/(b-a)));
const skyHex=a=>[0,2,4].map(i=>parseInt(a.slice(i,i+2),16)), mixRGB=(a,b,t)=>a.map((v,i)=>Math.round(v+(b[i]-v)*cut(t)));
const asCSS=c=>'rgb('+c.join(',')+')',packRGB=c=>((255<<24)|(c[2]<<16)|(c[1]<<8)|c[0])>>>0;
const noise=(k,s=0)=>skyMod(Math.sin(k*147.41+s*27.63+921.322)*43758.5453,1);
const dayKey=h=>skyMod(h-6)+6;
function skyAt(hour){
 let h=dayKey(hour),i=0;
 while(i<PHASES.length-2&&h>=PHASES[i+1][0])++i;
 const a=PHASES[i],b=PHASES[i+1],t=ease((h-a[0])/(b[0]-a[0])),c=k=>mixRGB(skyHex(a[k]),skyHex(b[k]),t);
 const v=k=>a[k]+(b[k]-a[k])*t;
 const phase=i>=5?(i===5?4:5):i, after=(i===4?4:(phase+1)%6);
 const time=hour=>{
  const m=skyMod(Math.floor(hour*60+1e-6),1440);
  return String(Math.floor(m/60)).padStart(2,'0')+':'+String(m%60).padStart(2,'0');
 };
 const anchors=[[6,0],[12,0],[16,.48],[17.5,1],[20,2],[25,2],[28,2.59],[30,3]];
 let j=0;while(j<anchors.length-2&&h>=anchors[j+1][0])j++;
 const [h0,z0]=anchors[j],[h1,z1]=anchors[j+1],k=z0+(z1-z0)*smooth(h0,h1,h);
 const l=Math.floor(k);
 return {h,clock:time(h),phase,nearest:t>.50?after:phase,top:c(2),base:c(3),river:c(4),shine:c(5),shade:c(6),tint:c(7),wash:v(8),stars:v(9),a:WHEEL[l%3],b:WHEEL[(l+1)%3],f:k-l};
}
function skyCanvas(w,h){let c=new OffscreenCanvas(w,h);let g=c.getContext('2d');g.imageSmoothingEnabled=false;return {c,g}}
function glint(g,x,y,r,colour='#fff6da'){
 x=Math.round(x);y=Math.round(y);
 g.fillStyle=colour;g.fillRect(x-r,y,2*r+1,1);g.fillRect(x,y-r,1,2*r+1);
 if(r>2)g.fillRect(x-1,y-1,3,3);
 if(r>4){g.fillRect(x-1,y-2,3,5);g.fillRect(x-2,y-1,5,3)}
}
// A bank of overlapping lit puffs. Keep the same geometry and re-light the individual
// stepped volumes at each time of day, without fading the silhouettes.
class SugarClouds{
 constructor(rows,seed){
  const W=SKY_W,H=HORIZON,N=W*H,depth=new Float32Array(N).fill(-999),index=new Uint8Array(N);
  Object.assign(this,skyCanvas(W,H));this.im=this.g.createImageData(W,H);this.rgba=new Uint32Array(this.im.data.buffer);this.idx=index;
  let j=seed;const r=()=>noise(j++,9);
  function puff(x,y,rx,ry,z){
   for(let v=Math.max(0,Math.floor(y-ry));v<=Math.min(H-1,Math.ceil(y+ry));v++){
    let ny=(v-y)/ry, d2=1-ny*ny;if(d2<=0)continue;
    let sx=Math.sqrt(d2)*rx;
    for(let u=Math.ceil(x-sx);u<=x+sx;u++){
     const k=v*W+skyMod(u,W),nx=(u-x)/rx,nz=Math.sqrt(Math.max(0,d2-nx*nx)),dist=z+nz*ry;
     if(dist<=depth[k])continue;
     depth[k]=dist;
     const lum=.48+.28*nz-.48*ny-.206*nx+.04*Math.sin(.47*u+.3*v)+.07*noise(u,v);
     index[k]=1+Math.min(6,Math.floor(cut(lum-.12)*7));
    }
   }
  }
  for(const [x,y,w,h] of rows){
   let ps=[];
   for(let n=0;n<11;n++){
     const q=(n-5)/5,lift=1-q*q,rr=h*(.22+(.25+.51*r())*lift);
     const cx=x+w*.4*q,cy=y-.3*rr+r()*h*.12;
     puff(cx,cy,Math.max(rr*1.2,.11*w),rr*.76,0);ps.push([cx,cy,rr]);
   }
   for(let [cx,cy,r0] of ps){
    for(let k=0;k<5;k++){
     let a=r()*Math.PI*2,R=r0*(.2+.31*r()),u=cx+Math.cos(a)*.96*r0,v=cy+Math.sin(a)*.61*r0;
     puff(u,v,1.34*R,.86*R,.11*r0);
    }
   }
   for(let n=0;n<13;n++){
    const s=w*(r()-.5),d=h*(.14+r()*.28);
    puff(x+s,y+h*(.06+r()*.19),d*1.55,d*.94,h*.37);
   }
   for(let n=0;n<7;n++)puff(x+(r()-.5)*w,y+h*(.26+r()*.23),r()*w*.12+2,1+r()*h*.064,h*.24);
  }
  for(let i=N-1;i>=W;i--)if(index[i]&&index[i-W]===0)index[i]=8;
 }
 draw(g,sky,x,far){
   const a=far?.55:0,b=far?.42:.02, shade=mixRGB(sky.shade,sky.base,a),light=mixRGB(sky.shine,sky.base,b);
   const pal=[0,...[.045,.13,.20,.34,.48,.69,.89,1].map((v,i)=>packRGB(mixRGB(shade,light,v)))];
   if(this.last!==pal.join('/')){
    for(let i=0;i<this.rgba.length;i++)this.rgba[i]=pal[this.idx[i]];
    this.g.putImageData(this.im,0,0);this.last=pal.join('/');
   }
   const sx=skyMod(Math.round(x),SKY_W);
   g.drawImage(this.c,sx,0);if(sx)g.drawImage(this.c,sx-SKY_W,0)
 }
}
function pixelCircle(g,x,y,r,c){
 g.fillStyle=c;
 for(let j=-r;j<=r;j++){
  let w=Math.round(Math.sqrt(r*r-j*j));g.fillRect(x-w,y+j,w*2+1,1);
 }
}
function celestial(g,s) {
 const moon=s.h>=18.5&&s.h<28.75,h=moon?s.h:s.h>28?s.h-24:s.h;
 const a=moon?cut((h-18.5)/10.25):cut((h-4.75)/13.75);
 const power=smooth(0,.13,a)*smooth(1,.85,a),elev=Math.sin(Math.PI*a);
 if(power<=.001)return;
 const x=Math.round(moon?866-644*a:172+744*a),y=Math.round((moon?78:96)-(moon?32:46)*elev),r=moon?24:19;
 const glow=moon?[186,220,255]:[255,235,186];
 g.save();g.globalAlpha=power;
 let halo=g.createRadialGradient(x,y,0,x,y,100);
 for(let [v,p] of [[0,.82],[.22,.59],[.32,.26],[.58,.084],[1,0]])halo.addColorStop(v,'rgba('+glow.join(',')+','+p+')');
 g.fillStyle=halo;g.fillRect(x-100,y-95,201,190);
 if(moon){
  pixelCircle(g,x,y,r+1,'#d7eaff');pixelCircle(g,x,y,r,'#f7faff');
  pixelCircle(g,x-1,y-1,21,'#e2edff');pixelCircle(g,x+2,y-1,19,'#f3f7ff');
  const craters=[[-10,-10,4],[-12,-5,5],[-11,0,3],[-3,-10,3],[6,7,5],[2,5,4],[13,5,2],[0,14,2],[-9,10,2],[9,-11,2]];
  for(let [a,b,r] of craters)pixelCircle(g,x+a,y+b,r,'#ccdcfa8a');
  glint(g,x+13,y-14,3,'#fff');
 } else {
  pixelCircle(g,x,y,r+4,'#ffedbd41');pixelCircle(g,x,y,r+1,'#ffeab7');pixelCircle(g,x,y,r,'#fff5cd');
  pixelCircle(g,x,y,15,'#fffdea');
  for(let j=0;j<8;j++){
   const d=j*Math.PI/4;
   g.fillStyle='#fff8dfad';
   for(let k=22;k<=(j%2===0?28:24);k++)g.fillRect(Math.round(x+k*Math.cos(d)),Math.round(y+k*Math.sin(d)),1,1)
  }
 }
 g.restore();
}
// Distant sugar roofs, lit windows, layered hills. This landscape is behind the game camera.
function skyline(g,s,t){
 const W=SKY_W,h=140,F=(...a)=>asCSS(mixRGB(...a));
 g.save();g.translate(0,HORIZON-h);
 let back=F(s.base,s.shade,.32),roof=F(s.base,s.shade,.64),side=F(s.base,s.shade,.74),wall=F(s.base,s.shade,.45);
 const gl=F(s.base,s.shine,.66),snow=F(s.base,s.shine,.42),light=F(s.shine,[255,213,147],s.stars*.96);
 function box(x,y,w,b,c){g.fillStyle=c;g.fillRect(Math.round(x),Math.round(y),Math.round(w),Math.round(b))}
 for(let x=0;x<W;x+=2){
  const y=111+Math.floor(8*Math.sin(x*.02+.41)+5*Math.sin(x*.053)+5*Math.sin(x*.011+1));
  box(x,y,2,h-y,back);box(x,y,2,1,snow);
 }
 for(let j=0;j<55;j++){
  let x=Math.floor(noise(j,421)*W),w=Math.floor(10+noise(j,321)*19),y=Math.floor(106+noise(j,521)*18);
  box(x,y,w,h-y,wall);
  for(let i=0;i<w/2;i++)box(x+i,y-i,w-2*i,1,roof);
  for(let i=3;i<w-1;i+=6)box(x+i,y+4,2,4,noise(j,i)>.6?light:snow)
 }
 function tower(x,y,r,d,p){
  box(x-r,y,r*2+1,h-y,wall);box(x+Math.round(r/3),y,Math.ceil(r*.72),h-y,side);box(x-r-1,y,r*2+3,3,snow);
  box(x-r-1,y+4,r*2+3,2,roof);
  for(let j=-1;j<=1;j++)if(Math.abs(j)*6<r){
   const a=x+j*Math.round(r*.69);
   box(a-2,y+9,4,7,side);box(a-1,y+8,2,8,side);
   box(a-1,y+10,2,5,((j+p)%3===0||s.stars<.12)?gl:light);
  }
  for(let j=0;j<d;j++){
   let k=1-j/d,w=Math.floor((r+2.5)*(p%2?Math.pow(k,1.3):Math.sqrt(1-(1-k)**2)));
   let v=y-j;box(x-w,v,2*w+1,1,roof);box(x-w,v,Math.round(w*.5),1,wall);box(x+w*.52,v,Math.round(w*.5),1,side);
   box(x-w,v,((p%2)&&j<d*.57)?2:1,gl);
   if(w>4&&!((p%2)))box(x-w*.4,v,1,1,snow);
   if(j===Math.floor(.27*d))box(x-w,v,2*w+1,1,snow);
  }
  box(x-r-2,y-1,2*r+5,1,snow);box(x,y-d-8,1,9,roof);
  if(r>8){
   for(let j=0;j<11;j++)box(x+j,y-d-7+Math.sin(t*1.1+j*.5),1,j>7?3:5,roof);
   glint(g,x,y-d-9,2,light);
  }else box(x-1,y-d-9,3,3,light);
 }
 for(let [x,y,r,d,p] of [[64,99,10,17,1],[115,114,8,21,1],[298,108,8,11,0],[354,117,6,12,1],[410,115,7,19,1],[430,126,10,12,0],[449,107,7,23,1],[465,110,11,16,0],[483,120,6,13,1],[590,121,7,14,1],[609,115,8,17,0],[638,120,7,23,1],[662,115,10,15,0],[750,126,10,22,1],[828,107,8,19,0],[940,112,12,20,0],[999,103,7,22,1],[1032,111,9,14,0]]) tower(x,y,r,d,p);
 for(let x=0;x<W;x+=2){
  const y=Math.floor(129+3*Math.sin(x*.041+1)+1.4*Math.sin(x*.33)+1.5*Math.cos(x*.12)+1.6*noise(x));
  box(x,y,2,h-y,side);box(x,y,2,2,roof)
 }
 box(0,h-3,W,3,wall);box(0,h-1,W,1,snow);
 for(let j=0;j<46;j++){
  const x=Math.floor(W*noise(j,24));g.globalAlpha=.33+s.stars*.49;
  box(x,h-5+Math.sin(x),2,2,light);
 }
 g.restore();
}
const STILLS={morning:[96,159,206],sunset:[127,120,181],night:[54,80,146]};
class PlazaSky {
 static async open(scene){
  const images={};
  await Promise.all(WHEEL.map(async m=>{
   const r=await fetch('shore_'+m+'.png');images[m]=await createImageBitmap(await r.blob());
  }));
  return new PlazaSky(scene,images);
 }
 constructor(scene,images){
  this.S=scene;this.shore=images;
  this.near=new SugarClouds([[18,72,173,54],[133,97,127,24],[284,36,78,12],[395,109,85,12],[790,117,199,30],[930,55,124,22],[1048,86,166,34]],521);
  this.far=new SugarClouds([[16,135,180,34],[185,132,130,16],[315,145,252,41],[512,140,94,13],[587,151,68,17],[708,147,173,32],[861,146,164,20],[978,142,173,44]],951);
  this.band=skyCanvas(SKY_W*DETAIL,240*DETAIL);this.band.g.scale(DETAIL,DETAIL);
  this.next=skyCanvas(SKY_W*DETAIL,680*DETAIL);this.next.g.scale(DETAIL,DETAIL);
  const water=scene.meta.tracks.find(q=>q.t==='sea').water;
  this.sea=water;this.mirror=skyCanvas(water.head.w,water.head.h);
  this.stars=Array.from({length:205},(_,i)=>[Math.floor(noise(i,11)*SKY_W),4+Math.floor(noise(i,36)*157),i%27===0?5:i%15===0?3:i%9===0?2:i%4===0?1:0,noise(i,51)]);
  this.waves=Array.from({length:465},(_,i)=>[Math.round(noise(i,52)*SKY_W),noise(i,77),noise(i,71),noise(i,15)]);
 }
 atmosphere(g,s,t){
  const W=SKY_W,h=HORIZON;
  for(let y=0;y<h;y+=2){
   const a=y/h;const c=mixRGB(s.top,s.base,.84*a+.16*a*a);
   g.fillStyle=asCSS(c);g.fillRect(0,y,W,2)
  }
  for(let [x,y,r,k] of this.stars){
    let d=.5+.5*Math.cos(.8*t*(1+k)+k*19);
    g.globalAlpha=cut((s.stars+(r>1?.21:0))*(.34+.66*d));
    if(r>1){
     glint(g,x,y,Math.ceil(r*(.55+.45*d)),k>.46?'#fff6ce':'#fff4ff')
    }else {g.fillStyle='#f2faff';g.fillRect(x,y,r+1,r+1)}
  }
  g.globalAlpha=1;
  celestial(g,s);
  this.far.draw(g,s,Math.sin(t*Math.PI/72)*20,true);
  this.near.draw(g,s,Math.sin(t*Math.PI/48-.68)*35,false);
  skyline(g,s,t);
  const deep=mixRGB(STILLS[s.a],STILLS[s.b],s.f),end=mixRGB(deep,s.river,.55-.27*s.stars);
  const high=mixRGB(s.river,s.base,.70),mid=mixRGB(s.river,end,.28),span=SKY_H-h;
  for(let j=0;j<span;j+=2){
   const y=j/span;
   g.fillStyle=asCSS(y<.27?mixRGB(high,mid,y/.27):mixRGB(mid,end,(y-.27)/.73));g.fillRect(0,h+j,W,2);
  }
  const reflections=Array.from({length:16},(_,i)=>asCSS(mixRGB(s.shine,s.base,i*.025)));
  for(let [x,y,k,p] of this.waves){
   const b=Math.floor(y*span),u=x+Math.floor(Math.cos(t*1.3+k*48)*4);
   g.fillStyle=k>.19?reflections[Math.floor(p*16)]:asCSS(deep);
   g.globalAlpha=(.20+.31*(1-y))*(.6+.4*Math.sin(t*2.4+k*19+p*8));
   g.fillRect(u,h+b,Math.round(3+(6+19*y)*p),1);
  }
  for(let j=0;j<88;j++){
   const v=Math.floor(noise(j,3)*128),u=Math.round(544+(noise(j,6)-.5)*(v*.96+15)+5*Math.sin(.9*t+j*.3));
   const d=.5+.5*Math.cos(2.45*t+5.24*j);
   g.globalAlpha=(.14+.69*d)*(1-v/142);g.fillStyle='#fff6e4';
   if(j%12===0&&d>.8)glint(g,u,h+v,2);else g.fillRect(u,h+v,3+Math.floor(13*noise(j,1)),1);
  }
  g.globalAlpha=1;
  const q=this.band.g;
  q.clearRect(0,0,W,240);q.drawImage(this.shore[s.a],0,0,W,240);
  if(s.f>.0001){
   q.globalCompositeOperation='source-atop';q.globalAlpha=s.f;q.drawImage(this.shore[s.b],0,0,W,240);q.globalAlpha=1;q.globalCompositeOperation='source-over'
  }
  const veil=q.createLinearGradient(0,10,0,199);
  for(let [v,a] of [[0,.68],[.53,.34],[.83,.12],[1,0]])veil.addColorStop(v,'rgba('+s.base.join(',')+','+a+')')
  q.globalCompositeOperation='source-atop';q.fillStyle=veil;q.fillRect(0,0,W,200);q.globalCompositeOperation='source-over';
  g.drawImage(this.band.c,0,0,W*DETAIL,200*DETAIL,0,SKY_H-200,W,200);
  const mask=q.createLinearGradient(0,222,0,228);mask.addColorStop(0,"#fff");mask.addColorStop(1,"#fff0");
  q.globalCompositeOperation="destination-in";q.fillStyle=mask;q.fillRect(0,0,W,240);q.globalCompositeOperation="source-over";
 }
 paint(g,hour,t,w,snow){
  const s=skyAt(hour),S=this.S,W=SKY_W;
  g.save();g.imageSmoothingEnabled=false;
  this.atmosphere(g,s,t);
  // Join the upper bank after the river, behind the walking character.
  const a=this.sea.head,mm=this.mirror,mg=mm.g;
  let reflected=false;
  const join=f=>{
    if(!reflected){
      mg.clearRect(0,0,a.w,a.h);mg.drawImage(this.sea.canvas,0,0);
      mg.globalCompositeOperation='source-in';
      const grad=mg.createLinearGradient(0,0,0,a.h);
      const seam=mixRGB(mixRGB(STILLS[s.a],STILLS[s.b],s.f),s.river,.55-.27*s.stars);
      grad.addColorStop(0,asCSS(seam));
      for(let [v,r] of [[.046,.55-.27*s.stars],[.26,.44-.2*s.stars],[1,.30-.17*s.stars]])grad.addColorStop(v,'rgba('+s.river.join(',')+','+r+')');
      mg.fillStyle=grad;mg.fillRect(0,0,a.w,a.h);mg.globalCompositeOperation='source-over';
      reflected=true;
    }
    f.drawImage(mm.c,a.x,a.y);
    for(let x of [0,678])f.drawImage(this.band.c,x*DETAIL,200*DETAIL,410*DETAIL,28*DETAIL,x,0,410,28)
  };
  function layers(layer,k){
    const between=[[-997,join]];
    if(w)between.push([w.near,f=>drawWalker(f,w,k,t)]);
    S.draw(layer,t,k,{between})
  }
  g.save();g.translate(0,SKY_H);layers(g,s.a);
  if(s.f>.0001){
   layers(this.next.g,s.b);
   g.globalAlpha=s.f;g.drawImage(this.next.c,0,0,W,680);g.globalAlpha=1;
  }
  g.restore();
  const light=g.createLinearGradient(0,SKY_H-200,0,SKY_H-50);
  light.addColorStop(0,'rgba('+s.tint.join(',')+',0)');light.addColorStop(1,asCSS(s.tint));
  g.globalAlpha=s.wash;g.fillStyle=light;g.fillRect(0,SKY_H-200,W,880);
  g.globalAlpha=1;
  if(snow)drawSnow(g,W,FULL_H,t,'sky',.66+.34*s.stars);
  g.restore();return s;
 }
}
/* Map coordinates stay in the original 1088 × 1008 frame. The onscreen viewport
   is a moving window in that frame. One scale is used for both axes. */
class ParkCamera {
 constructor(width,height){
   this.width=width;this.height=height;this.x=width/2;this.y=height/2;
   this.mode='walk';this.zoom=1;this.focus=-1;
 }
 resize(w,h){
   const starting=this.mode==='walk' && this.home;
   this.w=Math.max(1,w);this.h=Math.max(1,h);
   this.cover=Math.max(this.w/this.width,this.h/this.height);
   this.contain=Math.min(this.w/this.width,this.h/this.height);
   if(starting)this.reset();
   else if(this.focus>=0)this.look(this.focus);
   else this.clamp()
 }
 get scale(){return this.mode==='all'?this.contain:this.cover*this.zoom}
 get vw(){return this.w/this.scale}
 get vh(){return this.h/this.scale}
 clamp(){
   const border=(value,extent,field)=>extent>=field?field/2:Math.max(extent/2,Math.min(field-extent/2,value));
   this.x=border(this.x,this.vw,this.width);
   this.y=border(this.y,this.vh,this.height)
 }
 reset(){
   this.mode='walk';this.home=true;this.focus=-1;this.zoom=1;this.x=this.width/2;
   // Keep the crown, the entrance steps and the starting tile in the view together.
   this.y=Math.max(587,Math.min(648,587+(this.vh-508)*.48));
   this.clamp()
 }
 overview(){
   this.focus=-1;this.home=false;this.mode='all';this.zoom=1;this.clamp()
 }
 manual(){this.focus=-1;this.home=false}
 aim(x,y){this.x=x;this.y=y;this.clamp()}
 toMap(px,py){return [this.x+(px-this.w/2)/this.scale,this.y+(py-this.h/2)/this.scale]}
 toScreen(x,y){return [this.w/2+(x-this.x)*this.scale,this.h/2+(y-this.y)*this.scale]}
 scaleAt(n,screen,world){
   this.manual();this.mode='walk';this.zoom=Math.max(1,Math.min(5,n));
   if(screen&&world){
     this.aim(world[0]-(screen[0]-this.w/2)/this.scale,world[1]-(screen[1]-this.h/2)/this.scale)
   }else this.clamp()
 }
 pan(x,y){if(this.mode==='all')return;this.manual();this.aim(x,y)}
 follow(x,y,dt){
   if(this.mode==='all')return;
   this.manual();
   const keep=(value,max)=>Math.max(-max,Math.min(max,value));
   // Leave room for both the feet and the head of the character.
   const dx=x-this.x,dy=y-24-this.y;
   const step=1-Math.exp(-10*dt);
   const goX=(dx-keep(dx,this.vw*.214))*step;
   const goY=(dy-keep(dy,this.vh*.215))*step;
   this.aim(this.x+goX,this.y+goY)
 }
 look(index){
   const entry=SCENES[index];
   if(!entry)return;
   const [,x,y,w,h]=entry;
   this.mode='walk';this.home=false;this.focus=index;
   this.zoom=Math.max(1,Math.min(5,Math.min(this.w/w,this.h/h)/this.cover));
   this.aim(x,y)
 }
 paint(g,image){
   const scale=this.scale,ox=this.x-this.vw/2,oy=this.y-this.vh/2;
   const left=Math.max(0,ox),top=Math.max(0,oy);
   const right=Math.min(this.width,ox+this.vw),bottom=Math.min(this.height,oy+this.vh);
   const iw=image.width/this.width,ih=image.height/this.height;
   if(this.mode==='all'){
     const gl=g.createLinearGradient(0,0,0,this.h);
     gl.addColorStop(0,'#2e3152');gl.addColorStop(1,'#171e38');g.fillStyle=gl;g.fillRect(0,0,this.w,this.h)
   }
   const dx=this.mode==='all'?(left-ox)*scale:0,dy=this.mode==='all'?(top-oy)*scale:0;
   const dw=this.mode==='all'?this.width*scale:this.w,dh=this.mode==='all'?this.height*scale:this.h;
   g.imageSmoothingEnabled=scale<iw;
   if(g.imageSmoothingEnabled)g.imageSmoothingQuality='high';
   g.drawImage(image,left*iw,top*ih,(right-left)*iw,(bottom-top)*ih,dx,dy,dw,dh)
 }
}
const SCENES=[
 ['市議廳',310,490,281,321],
 ['聖誕樹',544,548,339,452],
 ['教堂',785,489,282,322],
 ['果樹',125,464,249,257],
 ['餅乾橋',829,904,243,213]
];

return { Scene, Walker, Ground, unpack, PlazaSky, ParkCamera, skyAt, drawSnow, drawWalker, SKY_W, SKY_H, FULL_H, DETAIL, WHEEL, SKY_TIMES };
}
