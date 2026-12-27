// 朕的糖果罐
// Everything that is seen on the canvas. The jar decides what happens (sim.js) and says so
// in events; this turns them into light, crumbs and faces, and changes no rule.

import { W, H, CORNER, SIZE, TOP, HOLD, FEVER_AT } from "./standalone-candy-jar-sim.js";
import { rgb } from "./standalone-candy-jar-gfx.js";

const TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const rnd = (a, b) => a + Math.random() * (b - a);
const pick = l => l[Math.random() * l.length | 0];
const out3 = t => 1 - (1 - clamp(t)) ** 3;
const back = t => { t = clamp(t) - 1; return 1 + 2.7 * t * t * t + 1.7 * t * t; };

export const TONES = [
  ["#ffffff"], ["#ffe27a", "#fff6c4", "#ffc65c"], ["#ff7d92", "#ffd0d6", "#6cc3a0"], ["#7fe0c6", "#ffffff", "#4fbfa8"], ["#ffa54f", "#ffe2b0", "#ff8a3c"],
  ["#7cc0ff", "#d6f1ff", "#4f97ea"], ["#e6ab6c", "#7a4238", "#ffd9a6"], ["#ff9db6", "#ffd873", "#ffd3de"], ["#c3a2ff", "#9fd2ff", "#ffb8e4"],
  ["#ffb0c0", "#ffe6da", "#ff8fab"], ["#6f8ff0", "#f6f0e8", "#7fd4ff"], ["#ffc7d4", "#ffd873", "#ffffff"],
].map(l => l.map(rgb));
const RAINBOW = ["#ff8fa8", "#ffc27a", "#fff09a", "#9be8b4", "#9ad2ff", "#c9a6ff"].map(rgb);
const PINK = rgb("#ff5fa8"), CYAN = rgb("#7ad7ff"), PALE = rgb("#ffd0e6"), WHITE = [1, 1, 1], GOLD = rgb("#ffd873"), INK = rgb("#160c2c"), RED = rgb("#ff4f6e");
const COMBO_TONE = c => c >= 12 ? rgb("#8fe6ff") : c >= FEVER_AT ? rgb("#ff9be0") : c >= 5 ? rgb("#ffb36b") : c >= 3 ? rgb("#ffe27a") : WHITE;

const EARS = { 9: ["ear_noah", 24, .74, 9], 10: ["ear_lili", 38, .78, 24], 11: ["ear_erdi", 27, .74, 13] };

// ---- cutting the picture, after splitPolygon and breakScreen in standalone-enma-fx.js ----

const area = p => Math.abs(p.reduce((s, [x, y], i) => { const [u, v] = p[(i + 1) % p.length]; return s + x * v - u * y; }, 0)) / 2;
const middle = p => [p.reduce((s, q) => s + q[0], 0) / p.length, p.reduce((s, q) => s + q[1], 0) / p.length];
function split(poly, x, y, a) {
  const nx = -Math.sin(a), ny = Math.cos(a), side = p => (p[0] - x) * nx + (p[1] - y) * ny, one = [], two = [];
  poly.forEach((p, i) => {
    const q = poly[(i + 1) % poly.length], d = side(p), e = side(q);
    if (d >= 0) one.push(p);
    if (d <= 0) two.push(p);
    if (d * e < 0) { const k = d / (d - e), m = [p[0] + (q[0] - p[0]) * k, p[1] + (q[1] - p[1]) * k]; one.push(m); two.push(m); }
  });
  return [one, two].filter(p => p.length > 2 && area(p) > 1);
}
function shatter(w, h, cx, cy) {
  let list = [[[0, 0], [w, 0], [w, h], [0, h]]];
  for (let i = 0; i < 7; i++) list = list.flatMap(p => split(p, cx + rnd(-.1, .1) * w, cy + rnd(-.1, .1) * h, i / 7 * Math.PI + rnd(-.15, .15)));
  for (let k = 0; k < 4 && list.length < 80; k++) list = list.flatMap(p => {
    if (area(p) < w * h * .018 || list.length > 80) return [p];
    const [x, y] = middle(p);
    return split(p, x, y, Math.atan2(y - cy, x - cx) + Math.PI / 2 + rnd(-.4, .4));
  });
  return list;
}

export class View {
  constructor(gfx) {
    this.g = gfx;
    this.t = 0;
    this.s = 1; this.ox = 0; this.oy = 0;         // art to canvas pixels, eased
    this.want = { s: 1, ox: 0, oy: 0 };
    this.shake = 0; this.punch = 0; this.flash = 0; this.flashTone = WHITE; this.stop = 0;
    this.bits = []; this.pops = []; this.rings = []; this.beams = []; this.ghosts = []; this.halves = []; this.flying = []; this.shards = null; this.cut = null;
    this.state = new Map();
    this.noah = { x: W / 2, y: 0, vx: 0, lean: 0, act: "", until: 0, bob: 0, r: 8 };
    this.erdi = { sq: 0, v: 0, up: 0 }; this.lili = { hop: 0, v: 0 };
    this.strip = Array(TOP + 1).fill(0);
    this.flies = Array.from({ length: 16 }, () => ({ x: rnd(-1, 1), y: rnd(0, 1), p: rnd(0, 9), s: rnd(.4, 1) }));
    this.petals = [];
    this.fever = 0; this.dim = 0; this.hudFade = 1;
    this.title = this.titleTo = 1;               // 1 on the title screen, 0 in play
    this.calm = matchMedia("(prefers-reduced-motion: reduce)").matches ? .25 : 1;
    this.sway = 0;
  }

  attach(jar) {
    this.jar = jar;
    this.state.clear();
    this.bits.length = this.pops.length = this.rings.length = this.beams.length = this.ghosts.length = this.halves.length = this.flying.length = 0;
    this.shards = this.cut = null;
    this.strip.fill(0);
    this.noah.x = jar.x;
    this.comboShown = 0;
  }

  // ---- where things are ----

  // css size, canvas pixels per css pixel, css height of the bars at the top
  layout(cw, ch, dpr, hud, snap) {
    this.cw = cw; this.ch = ch; this.dpr = dpr; this.hud = hud;
    const rise = -(this.jar?.rimTo ?? 0), above = 146;
    const fit = below => Math.min(cw / 280, (ch - hud) / (above + H + below + rise), 2.6);
    // upright screens keep a strip under the ribbon for 二弟 and the buttons
    const upright = (cw / fit(77) - 264) / 2 <= 66, below = upright ? 106 : 77, tall = above + H + below, s = fit(below), free = ch - hud - (tall + rise) * s;
    this.want = { s: s * dpr, ox: (cw / 2 - W / 2 * s) * dpr, oy: (hud + (above + rise) * s + Math.max(0, free) * .38) * dpr };
    if (snap || !this.ready) { Object.assign(this, this.want); this.ready = true; }
    // the places of 二弟, 力力 and the buttons, in art pixels
    const side = (cw / s - 264) / 2, bottom = (ch * dpr - this.want.oy) / this.want.s;
    this.side = side;
    const floor = H + 33;
    this.spots = {
      erdi: side > 118 ? [-14 - Math.min(side / 2, 110), Math.min(floor + 26, bottom - 6)] : upright ? [0, bottom - 7] : [-14 - side / 2, bottom - 6],
      lili: side > 74 ? [W + 14 + Math.min(side / 2, 100), Math.min(floor + 22, bottom - 6)] : null,
      buttons: upright ? "under" : "side",
      bottom, side,
    };
    // all of him is always on the screen: as large as his place allows
    const k = this.spots.size = side > 118 ? 1 : upright ? clamp((bottom - 7 - H - 34) / 111, .5, .8) : clamp((side + 8) / 132, .5, 1);
    if (upright) this.spots.erdi[0] = -14 - side + 5 + 66 * k;
  }
  // art point to css pixels
  css(x, y) { return [(this.want.ox + x * this.want.s) / this.dpr, (this.want.oy + y * this.want.s) / this.dpr]; }
  art(cx, cy) { return [(cx * this.dpr - this.ox) / this.s, (cy * this.dpr - this.oy) / this.s]; }

  // ---- making things ----

  bit(o) { if (this.bits.length < 700) this.bits.push({ vx: 0, vy: 0, g: 0, drag: 1, r: 0, vr: 0, s: 1, s1: null, life: .6, age: 0, c: WHITE, a: 1, add: 0, ...o }); }
  burst(x, y, n, tones, { v0 = 50, v1 = 190, g = 420, kind = "sprinkle", life = .7, s = 1, up = 40, r = 0 } = {}) {
    for (let i = 0; i < n; i++) {
      const a = rnd(0, TAU), v = rnd(v0, v1);
      this.bit({ k: kind, x: x + Math.cos(a) * r, y: y + Math.sin(a) * r, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up, g, drag: .985, r: rnd(0, TAU), vr: rnd(-9, 9), s: s * rnd(.7, 1.2), s1: 0, life: life * rnd(.7, 1.2), c: pick(tones) });
    }
  }
  sparks(x, y, n, r, c = WHITE, s = 1) { for (let i = 0; i < n; i++) { const a = rnd(0, TAU), d = rnd(.3, 1) * r; this.bit({ k: pick(["spark", "spark_s", "star"]), x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, vy: -14, s: s * rnd(.6, 1.1), s1: 0, r: rnd(-.3, .3), life: rnd(.35, .8), delay: rnd(0, .15), c, add: .5 }); } }
  ring(x, y, r0, r1, life, c, a = .9, delay = 0) { this.rings.push({ x, y, r0, r1, life, c, a, age: -delay }); }
  pop(str, x, y, size, c = WHITE, o = {}) { if (this.quiet) return; this.pops.push({ str, x, y, size, c, age: 0, life: .95, vy: -34, ...o }); if (this.pops.length > 40) this.pops.shift(); }
  jolt(n) { this.shake = Math.min(9, Math.max(this.shake, n)) ; }
  blink(a, c = WHITE) { this.flash = Math.max(this.flash, a * (this.calm < 1 ? .3 : 1)); this.flashTone = c; }
  of(b) { let s = this.state.get(b.id); if (!s) this.state.set(b.id, s = { q: 0, v: 0, ax: Math.PI / 2, vx: b.vx, vy: b.vy, happy: 0, ear: 0, ev: 0, pop: 0, flash: 0, look: rnd(0, 9) }); return s; }
  petal(x, y, vx = 0, vy = 0) { this.bit({ k: pick(["petal", "petal2"]), x, y, vx: vx + rnd(-20, 20), vy: vy + rnd(-30, 10), g: 60, drag: .97, r: rnd(0, TAU), vr: rnd(-4, 4), life: rnd(1, 1.9), s: rnd(.8, 1.25), sway: rnd(12, 30) }); }

  bounceErdi(v = 5) { this.erdi.v += v; }
  noahDo(act, s) { this.noah.act = act; this.noah.until = this.t + s; }

  // ---- what happened ----

  event(e) {
    const j = this.jar, f = this[`on_${e.type.replace(/-/g, "_")}`];
    f?.call(this, e, j);
  }
  on_drop() { this.noah.bobv = -70; this.noahDo("sit_l", .16); }
  on_land(e) { if (e.v > 260 && e.r > 14) { this.burst(e.x, e.y + e.r * .8, 3, [WHITE], { kind: "puff", v0: 10, v1: 46, g: -20, life: .38, s: .45, up: 0 }); } if (e.r > 38 && e.v > 200) this.jolt(2.4); }

  on_merge(e) {
    const t = TONES[e.lv], b = this.jar.balls.find(x => x.id === e.id);
    if (b) { const s = this.of(b); s.happy = this.t + .9 + e.lv * .06; s.pop = 1; s.flash = 1; s.v += 5; }
    if (e.from) for (let i = 0; i < 4; i += 2) this.ghosts.push({ k: `b${e.was}`, x0: e.from[i], y0: e.from[i + 1], x1: e.x, y1: e.y, age: 0, life: e.echo && i === 0 ? .2 : .08 });
    if (e.echo) { this.beams.push({ p: [e.from[0], e.from[1], e.x, e.y], w: 5, c: rgb("#ffd1f4"), age: 0, life: .35 }); this.sparks(e.from[0], e.from[1], 8, 16, rgb("#ffd1f4")); }
    this.ring(e.x, e.y, e.r * .8, e.r * 2.1 + 6, .38, t[1]);
    this.burst(e.x, e.y, 6 + e.lv, t, { v0: 40 + e.lv * 5, v1: 130 + e.lv * 16, r: e.r * .5, life: .55 + e.lv * .03, s: .8 + e.lv * .05 });
    this.sparks(e.x, e.y, 2 + (e.lv >> 1), e.r * 1.25);
    if (e.lv >= 9) this.burst(e.x, e.y, 14, [rgb("#ff8fb0"), rgb("#ffd0dc"), GOLD], { kind: "heart", v0: 60, v1: 230, g: 120, life: 1.1, s: 1.3, up: 60 });
    if (e.lv >= 7) { this.ring(e.x, e.y, e.r, e.r * 3.6, .6, t[0], .7, .06); this.stop = Math.max(this.stop, .045 + (e.lv - 7) * .02); this.punch = Math.max(this.punch, .018 + (e.lv - 7) * .009); this.jolt(1.6 + (e.lv - 7) * 1.1); this.lili.v = -120; }
    if (e.lv >= 9) { this.blink(.22, PALE); this.bounceErdi(7); }
    const big = clamp(Math.log10(Math.max(10, e.pts)) - 1.3, 0, 3.2);
    this.pop(`+${e.pts.toLocaleString("en")}`, e.x, e.y - e.r * .35, 10 + big * 4.2, e.crit ? rgb("#ffd34f") : COMBO_TONE(e.combo), { life: .8 + big * .12 });
    if (e.crit) { this.pop("爆擊", e.x, e.y - e.r * .35 - 17 - big * 3, 15, rgb("#ff7d92"), { life: 1, spin: rnd(-.2, .2) }); this.jolt(4); this.stop = Math.max(this.stop, .06); this.burst(e.x, e.y, 10, [GOLD], { kind: "star", v0: 90, v1: 260 }); }
    if (!this.strip[e.lv]) this.strip[e.lv] = this.t;
    this.comboPulse = 1;
  }
  on_wild(e) { this.burst(e.x, e.y, 16, RAINBOW, { v1: 220 }); this.ring(e.x, e.y, 10, 46, .4, RAINBOW[3]); }
  on_gift() { this.noahDo("up_r", .5); this.sparks(this.noah.x, this.jar.rim - HOLD, 12, 26, GOLD); }
  on_fever() { this.blink(.35, rgb("#ffb3ec")); this.pop("糖分爆發", W / 2, this.jar.rim + H * .30, 34, rgb("#ff9be0"), { life: 1.5, vy: -10, slam: 1 }); this.jolt(4); this.lili.v = -170; this.bounceErdi(9); }
  on_draw() { for (const o of this.pops) o.old = 1; }                  // the blade gets an empty stage
  on_level() { this.sparks(this.noah.x, this.noah.y, 14, 34, GOLD); this.pop("升級！", Math.min(W - 56, Math.max(56, this.noah.x)), this.noah.y - 74, 24, GOLD, { life: 1.2, vy: -10, slam: 1, tag: "level" }); this.lili.v = -150; }
  on_expand() { this.ring(W / 2, this.jar.rim, 60, 190, .7, rgb("#d9c6ff")); this.sparks(W / 2, this.jar.rim, 24, 120, rgb("#d9c6ff")); }
  on_discard(e) {
    this.noahDo("cross", .7);
    const d = e.x < W / 2 ? -1 : 1;
    this.fly(typeof e.what === "number" ? `w${e.what}` : "ww", e.x, this.jar.rim - HOLD, { vx: d * 260, vy: -190, g: 700, vr: d * 9, life: 1.1 });
  }
  fly(k, x, y, o) { this.flying.push({ k, x, y, vx: 0, vy: 0, g: 0, r: 0, vr: 0, s: 1, age: 0, life: 1, ...o }); }
  on_alarm() { this.bounceErdi(6); }
  on_rogue_out(e) {
    this.fly("wr", e.x, e.y, { vx: rnd(-130, 130), vy: -330, g: 620, vr: rnd(-14, 14), life: 1.3, face: "fr_panic" });
    this.burst(e.x, e.y, 10, [rgb("#8f74ad"), rgb("#4fae9d"), rgb("#d9c6ff")], { v1: 170 });
    this.pop(`+${e.pts.toLocaleString("en")}`, e.x, e.y - 10, 13, rgb("#c9a6ff"));
    this.gem(e.x, e.y, 1);
  }
  gem(x, y, n) { for (let i = 0; i < n; i++) this.fly("gem", x + rnd(-6, 6), y, { vx: rnd(-50, 50), vy: rnd(-150, -80), g: 260, home: 1, life: 1.1, delay: i * .03 }); }
  on_strike(e) {
    let x = e.x + rnd(-26, 26), y = this.jar.rim - 30;
    const n = 6, p = [x, y];
    for (let i = 1; i <= n; i++) { const k = i / n; p.push(lerp(x, e.x, k) + (i < n ? rnd(-15, 15) : 0), lerp(y, e.y, k)); }
    this.beams.push({ p, w: 7, c: rgb("#c8a6ff"), core: rgb("#fff6c4"), age: 0, life: .28 });
    this.blink(.12, rgb("#e6d6ff")); this.sparks(e.x, e.y, 6, 16, GOLD);
  }
  on_carrots(e) { e.ids.forEach((id, i) => { const b = this.jar.balls.find(x => x.id === id); if (b) this.fly("carrot", b.x + 70, this.jar.rim - 150, { to: b, land: .35 + i * .11, life: .35 + i * .11, start: i * .11, r: .42, s: 1.15 }); }); }
  on_carrot_hit(e) { this.burst(e.x, e.y, 9, e.lv ? TONES[e.lv] : [rgb("#8f74ad")], { v1: 170 }); this.burst(e.x, e.y, 5, [rgb("#ff9a45"), rgb("#ffc48a")], { v1: 210 }); this.jolt(1.6); }
  on_nova(e) { this.ring(e.x, e.y, e.r * .4, e.r + 14, .45, GOLD, 1); for (const s of e.swept) this.burst(s.x, s.y, 7, TONES[s.lv], { kind: "star", v1: 150 }); }
  on_eat(e) { this.lunch = { list: e.list, age: 0 }; }
  on_quake() { this.jolt(6); this.bounceErdi(14); this.erdi.up = this.t + .9; for (let i = 0; i < 3; i++) this.ring(W / 2, H + 8, 40, 170 + i * 26, .5, rgb("#ffb9d6"), .5, i * .08); this.burst(W / 2, H + 26, 14, [WHITE], { kind: "puff", v0: 30, v1: 190, g: 60, life: .5, s: .8, up: 20, r: 60 }); }
  on_sneak(e) { const b = this.jar.balls.find(x => x.id === e.id); if (b) this.burst(b.x, b.y, 5, [rgb("#8f74ad")], { kind: "puff", v1: 60, g: 0, life: .4, s: .6, up: 0 }); }
  on_rescue(e) {
    this.blink(.7, rgb("#ffe6a8")); this.jolt(9); this.stop = .16;
    for (let i = 0; i < 4; i++) this.ring(W / 2, this.jar.rim + 70, 20, 190 + i * 30, .7, i % 2 ? PINK : GOLD, .9, i * .07);
    for (const c of e.out) this.fly(c.kind === "rogue" ? "wr" : `w${Math.max(1, c.lv)}`, c.x, c.y, { vx: (c.x - W / 2) * rnd(2.4, 4.2) + rnd(-50, 50), vy: rnd(-620, -380), g: 900, vr: rnd(-10, 10), life: 1.7 });
    this.hero = { k: "erdi_2", age: 0, life: 1.5 };
    this.pop("總有刁民想害朕！", W / 2, this.jar.rim + 34, 26, rgb("#ffe27a"), { life: 1.9, vy: -6, slam: 1 });
  }
  on_blade_ready() { this.bounceErdi(4); }
  on_slash(e) {
    const dx = e.x1 - e.x0, dy = e.y1 - e.y0, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, a = Math.atan2(dy, dx);
    const far = 460, cx = (e.x0 + e.x1) / 2, cy = (e.y0 + e.y1) / 2;
    this.cutline = { x0: cx - ux * far, y0: cy - uy * far, x1: cx + ux * far, y1: cy + uy * far, age: 0, life: .5 };
    for (const c of e.cut) {
      const k = c.kind === "rogue" ? "br" : `b${c.lv}`, r = c.r;
      for (const s of [1, -1]) this.halves.push({ k, x: c.x, y: c.y, r, a: c.a, cut: a - c.a, side: s, vx: -uy * s * -70 + ux * rnd(-20, 60), vy: ux * s * 70 - 70, va: rnd(1, 4) * s, age: 0, life: rnd(.7, 1) });
      this.burst(c.x, c.y, 5, TONES[c.lv] ?? [WHITE], { v1: 170 });
    }
    for (let i = 0; i < 34 * this.calm + 6; i++) { const k = rnd(-190, 190); this.petal(cx + ux * k, cy + uy * k, ux * 60, uy * 60 - 40); }
    this.blink(.55, PALE); this.stop = .10; this.jolt(6);
    if (e.cut.length) this.pop(`+${e.pts.toLocaleString("en")}`, cx, cy - 22, 24, rgb("#ff9bcb"), { life: 1.3, slam: 1 });
    this.wantCut = { a, x: cx, y: cy };
  }
  on_supernova(e) {
    this.stop = .30; this.jolt(9); this.blink(.85);
    for (let i = 0; i < 6; i++) this.ring(e.x, e.y, 20, 240 + i * 46, 1, RAINBOW[i], 1, i * .07);
    for (const c of e.swept) this.burst(c.x, c.y, 7, TONES[c.lv] ?? [WHITE], { kind: "star", v1: 200, life: 1 });
    this.burst(e.x, e.y, 60, [...RAINBOW, GOLD], { kind: "star", v0: 90, v1: 460, g: 90, life: 1.5, s: 1.4 });
    this.burst(e.x, e.y, 26, [rgb("#ff8fb0")], { kind: "heart", v0: 60, v1: 320, g: 60, life: 1.7, s: 1.6 });
    this.pop("超新星", W / 2, this.jar.rim + H * .34, 46, rgb("#ffe27a"), { life: 2.1, vy: -8, slam: 1 });
    this.pop(`+${e.pts.toLocaleString("en")}`, W / 2, this.jar.rim + H * .34 + 36, 26, WHITE, { life: 2.1, vy: -8 });
    this.gem(e.x, e.y, 14);
    this.wantShatter = [e.x, e.y];
  }
  on_dead() { this.jolt(8); this.blink(.4, RED); this.erdi.up = this.t + 2; this.noahDo("cross", 9); for (const b of this.jar.balls) this.of(b).sad = 1; }

  // ---- time ----

  update(dt, live) {
    this.t += dt;
    const j = this.jar, k = 1 - Math.exp(-dt * 7);
    for (const p of ["s", "ox", "oy"]) this[p] += (this.want[p] - this[p]) * k;
    this.shake *= Math.exp(-dt * 9); this.punch *= Math.exp(-dt * 7); this.flash = Math.max(0, this.flash - dt * 4.6);
    this.fever += ((j.fever ? 1 : 0) - this.fever) * (1 - Math.exp(-dt * 5));
    this.dim += ((j.cuts ? 1 : 0) - this.dim) * (1 - Math.exp(-dt * 12));
    this.comboPulse = Math.max(0, (this.comboPulse ?? 0) - dt * 4.5);
    if (j.combo) this.comboShown = j.combo;
    this.comboFade = lerp(this.comboFade ?? 0, j.combo > 1 && !j.cuts ? 1 : 0, 1 - Math.exp(-dt * 9));
    // 諾亞 follows the hand
    const n = this.noah, px = n.x;
    n.x += (j.x - n.x) * (1 - Math.exp(-dt * 26));
    n.lean += (clamp((n.x - px) / Math.max(dt, .001) / 900, -.35, .35) - n.lean) * (1 - Math.exp(-dt * 12));
    n.r += (j.radius(j.held) - n.r) * (1 - Math.exp(-dt * 14));
    n.bobv = (n.bobv ?? 0) + (-n.bob * 210 - (n.bobv ?? 0) * 13) * dt; n.bob += n.bobv * dt;
    n.y = j.rim - HOLD - n.r - 18 + n.bob + Math.sin(this.t * 2.1) * 1.6;
    if (n.act && this.t > n.until) n.act = "";
    // 二弟 breathes and bounces, 力力 hops
    const e = this.erdi; e.v += (-e.sq * 260 - e.v * 11) * dt; e.sq += e.v * dt;
    const l = this.lili; l.v += 620 * dt; l.hop += l.v * dt; if (l.hop > 0) { l.hop = 0; l.v = 0; }
    // the bodies: a spring that every change of speed excites
    if (live) for (const b of j.balls) {
      const s = this.of(b), dvx = b.vx - s.vx, dvy = b.vy - s.vy, d = Math.hypot(dvx, dvy);
      if (d > 45 && b.grow >= 1) { const hit = clamp(d / 900, 0, .9); s.ax = Math.atan2(dvy, dvx); s.v -= hit * 9; }
      const v = Math.hypot(b.vx, b.vy);
      if (!b.hit && v > 160) { s.ax = Math.atan2(b.vy, b.vx); s.q = lerp(s.q, Math.min(.15, v / 4200), .2); }
      s.vx = b.vx; s.vy = b.vy;
      s.press = lerp(s.press ?? 0, clamp((b.load / (b.m * .174) - 3) / 7), dt * 5);   // 1 is a sweet that bears its own weight alone
      s.ev += (-s.ear * 190 - s.ev * 9 - dvx * .5 - (b.w - (s.w ?? 0)) * 2) * dt; s.ear = clamp(s.ear + s.ev * dt, -.7, .7); s.w = b.w;
    }
    for (const s of this.state.values()) { s.v += (-s.q * 430 - s.v * 13) * dt; s.q = clamp(s.q + s.v * dt, -.24, .24); s.pop = Math.max(0, s.pop - dt * 4.2); s.flash = Math.max(0, s.flash - dt * 6); }
    if (this.state.size > j.balls.length + 40) { const live = new Set(j.balls.map(b => b.id)); for (const id of this.state.keys()) if (!live.has(id)) this.state.delete(id); }
    // the small stuff
    const step = (l, f) => { let m = 0; for (const o of l) { if (o.delay > 0) { o.delay -= dt; l[m++] = o; continue; } o.age += dt; if (o.age < o.life && f?.(o) !== false) l[m++] = o; } l.length = m; };
    step(this.bits, o => { const d = o.drag ** (dt * 60); o.vx *= d; o.vy = o.vy * d + o.g * dt; o.x += o.vx * dt + (o.sway ? Math.sin(o.age * 4 + o.r) * o.sway * dt : 0); o.y += o.vy * dt; o.r += o.vr * dt; });
    step(this.pops, o => { o.y += o.vy * dt * (1 - o.age / o.life); });
    step(this.rings); step(this.beams); step(this.ghosts);
    step(this.halves, o => { o.vy += 760 * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.a += o.va * dt; });
    step(this.flying, o => { o.vy += o.g * dt; o.x += o.vx * dt; o.y += o.vy * dt; o.r += o.vr * dt; });
    if (this.cutline && (this.cutline.age += dt) > this.cutline.life) this.cutline = null;
    if (this.cut && (this.cut.age += dt) > .34) this.cut = null;
    if (this.shards && (this.shards.age += dt) > 1.5) this.shards = null;
    if (this.lunch && (this.lunch.age += dt) > .75) this.lunch = null;
    if (this.hero && (this.hero.age += dt) > this.hero.life) this.hero = null;
    if (this.fever > .3 && Math.random() < dt * 26 * this.calm) this.bit({ k: pick(["star", "spark_s", "heart"]), x: rnd(4, W - 4), y: H - 4, vy: rnd(-130, -60), life: rnd(1, 2), s: rnd(.5, 1), s1: 0, c: pick(RAINBOW), add: .4, vr: rnd(-2, 2), behind: 1 });
    if (Math.random() < dt * .8 * this.calm) { const w = this.cw * this.dpr / this.s; this.petals.push({ x: rnd(-w / 2, w), y: -this.oy / this.s - 10, v: rnd(12, 26), r: rnd(0, TAU), p: rnd(0, 9), k: pick(["petal", "petal2"]) }); }
    this.petals = this.petals.filter(p => { p.y += p.v * dt; p.x += (14 + Math.sin(this.t + p.p) * 18) * dt; p.r += dt * 1.1; return p.y < H + 140; });
  }

  // ---- drawing ----

  draw(ui = {}) {
    const g = this.g, j = this.jar;
    if (g.lost) return;
    const s = this.s * (1 + this.punch), sh = this.shake * this.calm * this.s;
    const cx = this.ox + W / 2 * this.s, cy = this.oy + H * .55 * this.s;
    const ox = cx - (cx - this.ox) * (1 + this.punch) + rnd(-sh, sh), oy = cy - (cy - this.oy) * (1 + this.punch) + rnd(-sh, sh);
    g.view = { s, ox, oy };
    g.begin();
    this.L = -ox / s; this.T = -oy / s; this.Rt = (g.canvas.width - ox) / s; this.B = (g.canvas.height - oy) / s;
    this.backdrop(g);
    this.jarBack(g, j);
    this.bodies(g, j);
    this.jarFront(g, j);
    this.people(g, j, ui);
    this.effects(g, j, ui);
    this.broken(g, s, ox, oy);                    // the picture so far may be cut apart; words and light stay whole
    this.words(g, j, ui);
    if (this.flash > 0) g.rect(this.L, this.T, this.Rt - this.L, this.B - this.T, this.flashTone, this.flash ** 1.4 * .8, this.flashTone, this.flash ** 1.4 * .8, .5);
    g.flush();
  }

  backdrop(g) {
    const half = Math.max(W / 2 - this.L, this.Rt - W / 2) + 6, k = this.k = Math.max(1, half / 520, (H - this.T + 6) / 490, (this.B - H + 6) / 150);
    const px = W / 2 - (this.noah.x - W / 2) * .018, dark = 1 - this.dim * .55;
    g.scene(px, H, 520, 490, k, dark);
    const at = (x, y) => [(x - 520) * k + px, (y - 490) * k + H];
    const [mx, my] = at(448, 96), [lx, ly] = at(731, 398);
    g.sprite("glow", mx, my, { s: 5.4 * k * (1 + .03 * Math.sin(this.t * .7)), a: .09 * dark, c: rgb("#ffe3b8"), add: 1, soft: 1 });
    g.sprite("glow", lx, ly, { s: 3.2 * k * (1 + .04 * Math.sin(this.t * 5.1) * Math.sin(this.t * 2.3)), a: .42 * dark, c: rgb("#ffa860"), add: 1, soft: 1 });
    for (let i = 0; i < 9; i++) { const [x, y] = at(60 + i * 117 + (i * 53) % 60, 16 + (i * 37) % 96), a = .5 + .5 * Math.sin(this.t * (1 + i % 3 * .4) + i * 2); g.sprite("spark_s", x, y, { a: a * .8 * dark, s: .5 + a * .4, add: 1 }); }
    const w = this.Rt - this.L;
    for (const f of this.flies) {
      const x = W / 2 + f.x * w / 2 + Math.sin(this.t * .35 * f.s + f.p) * 34, y = H * .15 + f.y * (this.B - H * .2) + Math.sin(this.t * .6 * f.s + f.p * 2) * 16, a = clamp(Math.sin(this.t * (1 + f.s) + f.p * 3) * .8 + .3) * dark;
      if (a > 0) { g.sprite("glow", x, y, { s: .34 * f.s + .1, a: a * .7, c: rgb("#ffe9a0"), add: 1, soft: 1 }); g.sprite("dot", x, y, { s: .16, a, c: rgb("#fffbe0") }); }
    }
    for (const p of this.petals) g.sprite(p.k, p.x, p.y, { r: p.r, a: .8 * dark });
    if (this.dim > .01) g.rect(this.L, this.T, w, this.B - this.T, INK, this.dim * .35);
  }

  jarBack(g, j) {
    const top = j.rim, f = this.fever, warm = 1 - this.dim * .25;
    g.sprite("doily", W / 2, H + 28);
    if (f > .02) g.sprite("glow", W / 2, (top + H) / 2, { s: 8.2 + Math.sin(this.t * 9) * .15, a: f * .5, c: rgb("#ff7fd0"), add: 1, soft: 1 });
    g.sprite("jar_back", 0, top);
    let a = rgb("#2a1b4c"), b = rgb("#43256b");
    if (f > .02) {                                               // violet, rose and blue by turns
      const c = [["#5a2190", "#c2479f"], ["#8a2a86", "#e0669a"], ["#3a35a4", "#9a55d0"]], u = this.t * 1.1 % 3, i = Math.floor(u), k = u - i, n = c[(i + 1) % 3];
      a = a.map((v, j) => lerp(v, lerp(rgb(c[i][0])[j], rgb(n[0])[j], k), f * .85)); b = b.map((v, j) => lerp(v, lerp(rgb(c[i][1])[j], rgb(n[1])[j], k), f * .7));
    }
    a = a.map(v => v * warm); b = b.map(v => v * warm);
    const shape = [W / 2, (top + H) / 2, 0, top, W, top];
    for (let i = 0; i <= 8; i++) { const q = i / 8 * Math.PI / 2; shape.push(W - CORNER + Math.cos(q) * CORNER, H - CORNER + Math.sin(q) * CORNER); }
    for (let i = 0; i <= 8; i++) { const q = i / 8 * Math.PI / 2; shape.push(CORNER - Math.sin(q) * CORNER, H - CORNER + Math.cos(q) * CORNER); }
    shape.push(0, top);
    g.shade(shape, (x, y) => { const k = clamp((y - top) / (H - top)); return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k), lerp(.70, .82, k)]; });
    // light that comes up from the sweets
    g.sprite("glow", W / 2, H - 10, { s: 3.6, sx: 1.25, a: .20 + f * .2, c: rgb("#ff9fd2"), add: 1, soft: 1 });
    for (const [x, w, al] of [[10, 8, .10], [22, 3, .07], [W - 15, 4, .07]]) { const m = top + (H - top) * .32; g.rect(x, top + 12, w, m - top - 12, WHITE, 0, WHITE, al, .6); g.rect(x, m, w, H - CORNER - 8 - m, WHITE, al, WHITE, 0, .6); }
    // the chain, large, behind everything
    if (this.comboFade > .02 && this.title < .5) {
      const c = this.comboShown, y = top + (H - top) * .30, p = this.comboPulse ?? 0, tone = COMBO_TONE(c), size = Math.min(92, 58 + c * 2.4) * (1 + p * p * .22);
      g.text(`${c}`, W / 2, y, size, { a: this.comboFade * (.44 + p * .36), c: tone, bare: 1 });
      g.text("連鎖", W / 2, y - size * .60, 17, { a: this.comboFade * .6, c: tone });
      // hearts: how many sweets may still miss
      const n = j.maxTries, left = j.combo ? j.tries : 0;
      for (let i = 0; i < n; i++) { const hx = W / 2 + (i - (n - 1) / 2) * 17, hy = y + size * .60, k = clamp(left - i); g.sprite("heart_l", hx, hy, { c: INK, a: this.comboFade * .55 }); if (k > 0) g.sprite("heart_l", hx, hy, { s: .62 + .38 * k, c: tone, a: this.comboFade * (.55 + .45 * k) }); }
    }
    for (const o of this.bits) if (o.behind) this.crumb(g, o);
    // where the sweet will land
    if (!this.title && !j.dead && !j.cuts && !j.pendingCards) {
      const r = j.radius(j.held), x = this.noah.x, y0 = j.rim - HOLD + r + 5, y1 = this.landing(j, x, r) - r * .4;
      const a = j.cool > 0 ? .25 : .6, twin = this.under, match = twin && (j.held === "wild" ? twin.kind === "candy" && twin.lv < TOP : twin.lv === j.held && twin.kind === "candy"), c = match ? GOLD : WHITE;
      if (match) g.sprite("glow", twin.x, twin.y, { s: twin.r / 15 + .1 * Math.sin(this.t * 9), a: a * 1.1, c: GOLD, add: 1, soft: 1 });   // it will meet its twin
      for (let y = y0 + (this.t * 26) % 11, i = 0; y < y1; y += 11, i++) g.sprite("dot", x, y, { s: .3, a: a * clamp((y1 - y) / 40, .2, 1) * clamp((y - y0) / 14), c });
    }
  }
  landing(j, x, r) {
    let y = H - r;
    this.under = null;
    for (const b of j.balls) { const dx = Math.abs(b.x - x), rr = b.r + r; if (dx < rr && b.hit) { const t = b.y - Math.sqrt(rr * rr - dx * dx); if (t < y) { y = t; this.under = b; } } }
    return y;
  }

  mood(b, s, j) {
    if (this.t < s.happy) return "happy";
    if (s.sad) return "squeeze";
    if (!b.hit) return "shock";
    if (b.id === j.overBall && j.over > .2) return "squeeze";
    if ((s.press ?? 0) > .72 && b.lv < 9) return "squeeze";
    if (j.over > .7) return "shock";
    if (this.fever > .5 && (this.t * 1.3 + s.look) % 2 < 1.2) return "happy";
    if ((this.t + s.look * 3) % 17 < 1.1) return "happy";
    return b.lv === 10 && (this.t + s.look) % 3.4 < .13 ? "blink" : "calm";
  }

  // What every body leans on this moment: [nx, ny, distance] each.
  contacts(j) {
    const B = j.balls, P = new Map(B.map(b => [b, []]));
    for (let i = 0; i < B.length; i++) {
      const a = B[i], pa = P.get(a);
      for (let k = i + 1; k < B.length; k++) {
        const b = B[k], dx = b.x - a.x, dy = b.y - a.y, rr = (a.r + b.r) * 1.09 + 1;
        if (dx > rr || dx < -rr || dy > rr || dy < -rr) continue;
        const d = Math.hypot(dx, dy);
        if (d > rr || d < 1) continue;
        const p = (d * d + a.r * a.r - b.r * b.r) / (2 * d);
        pa.push(dx / d, dy / d, p); P.get(b).push(-dx / d, -dy / d, d - p);
      }
      const m = a.r * 1.1 + 1;
      if (a.x < m) pa.push(-1, 0, a.x);
      if (W - a.x < m) pa.push(1, 0, W - a.x);
      if (H - a.y < m) pa.push(0, 1, H - a.y);
      if (a.y > H - CORNER && (a.x < CORNER || a.x > W - CORNER)) {
        const cx = a.x < CORNER ? CORNER : W - CORNER, dx = a.x - cx, dy = a.y - H + CORNER, d = Math.hypot(dx, dy);
        if (d > 1 && CORNER - d < m && a.r < CORNER) pa.push(dx / d, dy / d, CORNER - d);
      }
    }
    return P;
  }

  bodies(g, j) {
    const P = this.contacts(j), cutting = j.cuts && this.aimLine ? new Set(j.hitBy(...this.aimLine).map(b => b.id)) : null;
    // ears first, so that no sweet is ever hidden by one
    for (const b of j.balls) if (b.lv >= 9) this.ears(g, b.x, b.y, b.r, b.a, b.lv, this.of(b));
    for (const b of j.balls) {
      const s = this.of(b), pulse = s.pop > 0 ? 1 + Math.sin(s.pop * Math.PI) * .10 : 1, over = b.id === j.overBall && j.over > .15;
      let flash = s.flash * .75, tint = WHITE;
      if (over) { const k = .5 + .5 * Math.sin(this.t * 22); flash = Math.max(flash, k * .35); tint = [1, 1 - k * .35, 1 - k * .3]; }
      if (cutting?.has(b.id)) { flash = .35 + .25 * Math.sin(this.t * 24); g.sprite("glow", b.x, b.y, { s: b.r / 17, a: .75, c: PINK, add: 1, soft: 1 }); }
      else if (cutting && b.lv < 9) tint = [.72, .68, .8];
      this.body(g, b.kind === "wild" ? "w" : b.kind === "rogue" ? "r" : b.lv, b.x, b.y, b.r * pulse, b.a, P.get(b), s, b.kind === "rogue" ? (s.press > .8 ? "panic" : "sly") : this.mood(b, s, j), flash, 1, tint);
    }
  }
  ears(g, x, y, r, a, lv, s, alpha = 1, inside = true) {
    const [name, spread, dist, tilt] = EARS[lv], k = r / (SIZE[lv] / 2);
    for (const side of [-1, 1]) {
      const t = a - Math.PI / 2 + side * spread * Math.PI / 180, bx = x + Math.cos(t) * r * dist, by = y + Math.sin(t) * r * dist, long = this.g.meta[name][3] * k * .94;
      let turn = a + side * tilt * Math.PI / 180 + s.ear * (side < 0 ? 1.1 : .9), sy = 1 + s.q * .3;
      // an ear folds at the glass
      const fits = q => { const ex = bx + Math.sin(q) * long, ey = by - Math.cos(q) * long; return ex > 4 && ex < W - 4 && ey < H - 3; };
      if (inside && !fits(turn)) { let i = 1; for (; i < 13; i++) { if (fits(turn + i * .14)) { turn += i * .14; break; } if (fits(turn - i * .14)) { turn -= i * .14; break; } } if (i === 13) sy *= .4; }
      g.sprite(name, bx, by, { r: turn, s: k, sx: side, sy, a: alpha });
    }
  }
  body(g, lv, x, y, r, a, planes, s, mood, flash = 0, alpha = 1, tint) {
    const R = lv === "w" ? 14 : lv === "r" ? 16 : SIZE[lv] / 2, layers = [`b${lv}`, 1, `l${lv}`, 0];
    layers.R = R;
    const m = g.blob(x, y, r, a, planes, s.q, s.ax, layers, flash, alpha, tint);
    const k = r / R, c = Math.cos(a) * k, d = Math.sin(a) * k;
    // the face rides on the squashed body
    const f = lv === "w" ? "fw" : lv === "r" ? `fr_${mood}` : `f${lv}_${mood}`;
    g.xf(f, m[0] * c + m[1] * d, m[1] * c + m[2] * d, -m[0] * d + m[1] * c, -m[1] * d + m[2] * c, x, y, packed(WHITE, alpha), 0);
    if (lv === 11) {                                             // the crown is pushed down where there is no room for it
      const t = a - Math.PI / 2, ux = Math.cos(t), uy = Math.sin(t), bx = x + ux * r * .97, by = y + uy * r * .97, room = Math.min(ux < 0 ? (bx - 2) / -ux : ux > 0 ? (W - 2 - bx) / ux : 99, uy > 0 ? (H - 2 - by) / uy : 99);
      g.sprite("crown", bx - ux * Math.max(0, 7 - room) * .6, by - uy * Math.max(0, 7 - room) * .6, { r: a + s.ear * .25, s: k * 1.1, sy: clamp(room / 27, .34, 1), a: alpha });
    }
  }

  jarFront(g, j) {
    const top = j.rim, over = clamp(j.over / 2.2);
    if (over > .03) { const k = .6 + .4 * Math.sin(this.t * (8 + over * 14)); g.rect(0, top, W, 74, RED, over * .55 * k, RED, 0); }
    const y0 = top + 16, y1 = H - CORNER;
    g.xf("jar_mid", 1, 0, 0, (y1 - y0) / 8, 0, y0, 0xffffffff, 0);
    g.sprite("jar_bot", 0, H);
    g.sprite("jar_top", 0, top, over > .03 ? { c: [1, 1 - over * .5, 1 - over * .4] } : undefined);
    // the order of the sweets, on the ribbon; the ones made in this jar are lit
    for (let i = 1; i <= TOP; i++) {
      const x = W / 2 + (i - 6) * 21.8, born = this.strip[i] || (i === 1 ? -9 : 0) || (i <= 5 && j.drops && this.seen?.[i] ? -9 : 0), t = born ? clamp((this.t - born) / .5) : 0, lit = !!born;
      g.sprite("plate_s", x, H + 21, { a: lit ? 1 : .5, c: lit ? WHITE : rgb("#e58fb4") });
      g.sprite(`m${i}`, x, H + 21, { s: lit ? .7 + .3 * back(t) + (t < 1 ? (1 - t) * .5 : 0) : .92, c: lit ? WHITE : rgb("#6d2f5e"), a: lit ? 1 : .55, flash: lit ? (1 - t) * .8 : 0 });
    }
  }

  people(g, j, ui) {
    const spot = this.spots.erdi, seat = this.seat && this.title > .5 ? this.seat : spot, [ex, ey] = seat, z = seat === spot ? this.spots.size : 1, e = this.erdi, bre = Math.sin(this.t * 1.7) * .012, dark = 1 - this.dim * .45, c = [dark, dark, dark];
    if (seat === spot) g.sprite("shadow", ex, ey - 2, { s: 2 * z, sx: 1.05 });
    const up = this.t < e.up && this.side > 100;
    g.sprite(up ? `erdi_${[1, 2][Math.floor(this.t * 9) % 2]}` : "erdi_lie", ex, ey, { s: z, sx: 1 - e.sq * .5 - bre, sy: 1 + e.sq + bre, c });
    if (!up && !ui.talking && (seat !== spot || !this.title && this.side > 118) && (this.t % 5) < 3) for (let i = 0; i < 3; i++) { const k = ((this.t * .5 + i * .33) % 1); g.sprite(`z${i}`, ex - 34 + Math.sin(k * 5 + i) * 5 - k * 16, ey - 92 - k * 34, { a: Math.sin(k * Math.PI) * .8 * dark, r: -.15 }); }
    if (this.spots.lili) {
      const [lx, ly] = this.spots.lili, l = this.lili, air = clamp(-l.hop / 30);
      g.sprite("shadow", lx, ly - 2, { s: 1.15 - air * .3, a: 1 - air * .5 });
      g.sprite(`lili_${Math.floor(this.t * 6) % 6}`, lx, ly + l.hop, { sy: 1 + clamp(-l.v / 900, -.06, .06), c });
    }
    if (this.title > .98) return;
    // 諾亞 on his cloud, the next sweet hanging under it
    const n = this.noah, y = n.y - this.title * 190, pose = n.act || (Math.abs(n.lean) > .14 ? (n.lean < 0 ? "sit_l" : "sit_r") : "sit");
    const held = j.held, hr = j.radius(held);
    if (!j.dead && !this.lifting) {
      const k = j.cool > 0 ? out3(1 - j.cool / .46) : 1, hy = j.rim - HOLD - this.title * 190 + n.bob * .6 - (1 - k) * 16;
      g.beam(n.x - n.lean * 14, y + 14, n.x, hy - hr * k + 2, .9, .9, rgb("#fff0f6"), .9, 0);
      const s = this.heldState ??= { q: 0, v: 0, ax: Math.PI / 2, ear: 0 };
      s.q = -n.bobv * .0011;
      this.body(g, held === "wild" ? "w" : held, n.x, hy, hr * k, -n.lean * .8 + Math.sin(this.t * 2.6) * .05, [], s, held === "wild" ? "happy" : j.over > .7 ? "shock" : "calm", 0, 1);
    }
    g.sprite("cloud", n.x, y, { r: n.lean * .32, sy: 1 - n.bob * .008 });
    g.sprite(`noah_${pose}`, n.x + n.lean * 4, y + 3 + Math.sin(this.t * 2.1 + .5) * .6, { r: n.lean * .5, sy: 1 - n.bob * .006 });
  }

  crumb(g, o) {
    const t = o.age / o.life, s = o.s1 == null ? o.s : lerp(o.s, o.s1, t * t);
    g.sprite(o.k, o.x, o.y, { r: o.r, s, a: o.a * clamp((1 - t) * 3), c: o.c, add: o.add });
  }

  effects(g, j, ui) {
    for (const o of this.ghosts) { const t = o.age / o.life; g.sprite(o.k, lerp(o.x0, o.x1, t), lerp(o.y0, o.y1, t), { s: 1 - t * .35, flash: .3 + t * .5, a: 1 - t * .3 }); }
    for (const o of this.halves) g.half(o.k, o.x, o.y, o.r, o.a, o.cut, o.side, clamp((1 - o.age / o.life) * 3));
    for (const o of this.rings) if (o.age > 0) { const t = o.age / o.life, r = lerp(o.r0, o.r1, out3(t)); g.sprite("ring", o.x, o.y, { s: r / 30, a: o.a * (1 - t), c: o.c, add: .7, soft: 1 }); }
    for (const o of this.bits) if (!o.behind && !(o.delay > 0)) this.crumb(g, o);
    for (const o of this.beams) {
      const t = o.age / o.life, a = (1 - t) ** .7;
      for (let i = 0; i + 3 < o.p.length; i += 2) {
        const [x0, y0, x1, y1] = o.p.slice(i, i + 4);
        g.beam(x0, y0, x1, y1, o.w * 1.6 * a, o.w * 1.6 * a, o.c, a * .8); g.beam(x0, y0, x1, y1, o.w * .5 * a, o.w * .5 * a, o.core ?? WHITE, a);
      }
    }
    for (const o of this.flying) {
      if (o.delay > 0) continue;
      let { x, y, r } = o, a = clamp((1 - o.age / o.life) * 4);
      if (o.to) {                                               // a carrot on its way to a sweet
        const t = clamp((o.age - o.start) / (o.life - o.start));
        if (o.age < o.start) continue;
        x = lerp(o.x, o.to.x, t * t * .5 + t * .5); y = lerp(o.y, o.to.y, t * t); a = 1;
        g.beam(x + 26, y - 58, x + 4, y - 8, 0, 7, rgb("#ffd36a"), .5);
      }
      if (o.home) {                                             // 糖晶 fly to the counter
        const t = clamp((o.age - .35) / .7), [hx, hy] = this.gemSpot ?? [0, this.T];
        x = lerp(x, hx, t * t); y = lerp(y, hy, t * t); a = 1;
      }
      g.sprite(o.k, x, y, { r, s: o.s, a });
    }
    // 力力 comes by for a bite
    if (this.lunch) {
      const { list, age } = this.lunch, n = list.length, from = [this.Rt + 60, H * .5], i = Math.min(n - 1, Math.floor(age / .16) - 1), at = k => k < 0 ? from : k >= n ? from : [list[k].x, list[k].y];
      const seg = age / .16, a = at(Math.floor(seg) - 1), b = at(seg < n + 1 ? Math.min(n - 1, Math.floor(seg)) : n), t = out3(seg % 1), leave = clamp((age - .16 * (n + .6)) / .28);
      const x = leave > 0 ? lerp(at(n - 1)[0], from[0], leave * leave) : lerp(a[0], b[0], t), y = leave > 0 ? lerp(at(n - 1)[1], from[1], leave * leave) : lerp(a[1], b[1], t);
      list.forEach((c, k) => { if (k > i) g.sprite(c.kind === "rogue" ? "wr" : `w${Math.max(1, c.lv)}`, c.x, c.y); });
      if (i !== this.lunch.i && i >= 0) { this.lunch.i = i; this.burst(list[i].x, list[i].y, 9, TONES[list[i].lv], { v1: 170 }); this.pop(`+${list[i].pts.toLocaleString("en")}`, list[i].x, list[i].y - 20, 13, rgb("#9fd2ff")); }
      const chomp = 1 + .16 * Math.sin(age * 38);
      g.sprite("w10", x, y, { s: .62, sy: chomp, sx: 2 - chomp });
    }
    if (this.hero) {
      const { k, age, life } = this.hero, t = age / life, s = back(age / .22) * 1.5;
      g.sprite("glow", W / 2, j.rim + 120, { s: 5 * s / 1.5, a: (1 - t) * .9, c: GOLD, add: 1, soft: 1 });
      g.sprite(k, W / 2, j.rim + 214 - Math.sin(clamp(age / .5) * Math.PI) * 26, { s, a: clamp((1 - t) * 5) });
    }
    // how long until the jar is lost
    if (j.over > .25 && j.overBall && !j.dead) {
      const b = j.balls.find(o => o.id === j.overBall);
      if (b) for (let i = 0; i < 16; i++) { const a = i / 16 * TAU - Math.PI / 2, on = i / 16 < j.over / 2.2; g.sprite("dot", b.x + Math.cos(a) * (b.r + 9), b.y + Math.sin(a) * (b.r + 9), { s: on ? .46 : .28, c: on ? RED : WHITE, a: on ? 1 : .6 }); }
    }
    this.blade(g, j, ui);
    if (this.fever > .02) { const w = this.Rt - this.L, h = this.B - this.T, a = this.fever * (.22 + .05 * Math.sin(this.t * 8)), c = rgb("#ff7fd0"); g.rect(this.L, this.T, w, h * .16, c, a, c, 0, .6); g.rect(this.L, this.B - h * .16, w, h * .16, c, 0, c, a, .6); }
    if (j.over > .3) { const w = this.Rt - this.L, h = this.B - this.T, a = clamp(j.over / 2.2) * (.4 + .2 * Math.sin(this.t * 12)); g.rect(this.L, this.T, w, h * .12, RED, a, RED, 0); g.rect(this.L, this.B - h * .12, w, h * .12, RED, 0, RED, a); }
  }

  blade(g, j, ui) {
    if (j.cuts && this.dim > .2) {
      const l = this.aimLine;
      if (l) {
        const dx = l[2] - l[0], dy = l[3] - l[1], d = Math.hypot(dx, dy) || 1, ux = dx / d, uy = dy / d, f = 420, a = .8 + .2 * Math.sin(this.t * 30);
        g.beam(l[0] - ux * f, l[1] - uy * f, l[2] + ux * f, l[3] + uy * f, 9, 9, PINK, .5 * a);
        g.beam(l[0] - ux * f, l[1] - uy * f, l[2] + ux * f, l[3] + uy * f, 2, 2, WHITE, a);
        g.sprite("katana", l[2], l[3], { r: Math.atan2(dy, dx) + .87, s: .9 });
      } else {                                                   // show the gesture
        const t = (this.t * .75) % 1.3, k = out3(t / .55), y = j.rim + (H - j.rim) * .5, x0 = 18, x1 = lerp(18, W - 18, k), y0 = y + 44, y1 = lerp(y0, y - 44, k), a = this.dim * clamp((1.15 - t) * 5);
        g.beam(x0, y0, x1, y1, 1, 7, PINK, a * .8); g.beam(x0, y0, x1, y1, .4, 2, WHITE, a);
        g.sprite("katana", x1, y1, { r: Math.atan2(y1 - y0, x1 - x0 || 1) + .87, a });
      }
    }
    const c = this.cutline;
    if (c) {
      const t = c.age / c.life, k = out3(c.age / .07), w = (1 - t) ** 2, x = lerp(c.x0, c.x1, k), y = lerp(c.y0, c.y1, k), o = 6 * (1 + t * 2), nx = -(c.y1 - c.y0) / 920 * o, ny = (c.x1 - c.x0) / 920 * o;
      g.beam(c.x0 + nx, c.y0 + ny, x + nx, y + ny, 3 * w, 3 * w, CYAN, .9 * w);
      g.beam(c.x0, c.y0, x, y, 20 * w, 20 * w, PINK, .8 * w); g.beam(c.x0, c.y0, x, y, 7 * w, 7 * w, PALE, w); g.beam(c.x0, c.y0, x, y, 2.6 * w, 2.6 * w, WHITE, 1);
    }
  }

  words(g, j, ui) {
    // what comes next, in the bubble at the top
    if (this.title < .5 && this.nextSpot && ui.hud) {
      const [x, y, r] = this.nextSpot, n = j.preview;
      for (let i = n; i >= 1; i--) {
        const what = j.queue[i], q = i === 1 ? 1 : .62, px = x - (i > 1 ? r + 9 + (i - 2) * (r * .95 + 5) : 0), rr = i === 1 ? r : r * .56, fit = Math.min(1, rr * .74 / j.radius(what));
        g.sprite(i === 1 ? "plate" : "plate_s", px, y, { s: rr / (i === 1 ? 16.5 : 10) });
        g.sprite(what === "wild" ? "ww" : `w${what}`, px, y, { s: fit, a: q < 1 ? .95 : 1 });
      }
    }
    for (const o of this.pops) {
      const t = o.age / o.life, s = o.slam ? lerp(2.1, 1, out3(o.age / .16)) : back(o.age / .18), size = o.size * s, w = g.width(o.str, size) / 2, room = (this.Rt - this.L) / 2 - 4;
      const k = w > room ? room / w : 1, x = clamp(o.x, this.L + w * k + 3, this.Rt - w * k - 3);
      g.text(o.str, x, o.y, size * k, { c: o.c, a: clamp((1 - t) * 4) * (o.old ? 1 - this.dim : 1), r: o.spin ?? 0, flash: o.age < .06 ? .8 : 0 });
    }
    if (this.title > .01) this.logo(g);
  }
  logo(g) {
    const k = this.title, w = this.Rt - this.L, h = (H - this.T), wide = w > 470;
    const s = wide ? Math.min(w * .62 / 414, 1.15) : Math.min(w * .86 / 246, 1.05), y = this.T + (wide ? 62 * s : 98 * s) + (this.hud / (this.s / this.dpr)) * .12 + h * .035;
    g.sprite(wide ? "logo1" : "logo2", W / 2, y + Math.sin(this.t * 1.5) * 2 - (1 - k) * 220, { s: s * (1 + (1 - k) * .1), r: Math.sin(this.t * .9) * .012, a: clamp(k * 3) });
    this.logoBottom = y + (wide ? 62 : 98) * s;
  }

  // The picture that a cut slides apart, or that falls to pieces.
  broken(g, s, ox, oy) {
    const w = g.canvas.width, h = g.canvas.height;
    if (this.wantCut) { const c = this.wantCut; this.wantCut = null; g.snap(); this.cut = { age: 0, a: c.a, parts: split([[0, 0], [w, 0], [w, h], [0, h]], ox + c.x * s, oy + c.y * s, c.a) }; }
    if (this.wantShatter) { const [x, y] = this.wantShatter; this.wantShatter = null; g.snap(); const cx = ox + x * s, cy = oy + y * s; this.shards = { age: 0, list: shatter(w, h, cx, cy).map(p => { const [mx, my] = middle(p), d = Math.hypot(mx - cx, my - cy) / Math.hypot(w, h); return { p, mx, my, vx: (mx - cx) * rnd(.4, 1.1), vy: (my - cy) * .5 - rnd(.05, .3) * h, vr: rnd(-3, 3), wait: .16 + d * .5, tilt: rnd(2, 7) }; }) }; }
    if (!this.cut && !this.shards) return;
    g.look(1, 0, 0);
    if (this.cut) {
      const { age, a, parts } = this.cut, k = (1 - clamp(age / .34)) ** 2 * 15 * s * this.calm, dx = Math.cos(a) * k, dy = Math.sin(a) * k;
      if (k > .4) parts.forEach((p, i) => { const q = i ? -1 : 1; g.shard(p, 0, 0, 1, 0, 1, dx * q - dy * q * .16, dy * q + dx * q * .16, 1, clamp((.34 - age) * 9)); });
    }
    if (this.shards) for (const o of this.shards.list) {
      const t = this.shards.age - o.wait, u = Math.max(0, t), a = o.vr * u, jit = t < 0 ? this.shards.age * 14 : 0;
      g.shard(o.p, o.mx, o.my, Math.cos(a), Math.sin(a), Math.cos(u * o.tilt), o.vx * u + (o.mx - w / 2) / w * jit, o.vy * u + 1.5 * h * u * u + (o.my - h / 2) / h * jit, 1 + .25 * Math.sin(u * o.tilt * 2), clamp((1.15 - u) * 3));
    }
    g.look(s, ox, oy);
  }
}

const packed = (c, a) => ((a * 255 & 255) << 24 | (c[2] * a * 255 & 255) << 16 | (c[1] * a * 255 & 255) << 8 | (c[0] * a * 255 & 255)) >>> 0;
