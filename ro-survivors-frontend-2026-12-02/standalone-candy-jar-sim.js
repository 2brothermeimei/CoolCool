// 朕的糖果罐
// 朕的糖果罐: the rules. No screen, no sound, no clock of its own, so a test can
// play a thousand jars a minute. Lengths are art pixels; the jar's inner left wall
// is x = 0, its rim is y = 0 before any 次元擴張, y grows downwards.

export const W = 236;                 // inner width
export const H = 280;                 // rim to floor
export const CORNER = 30;             // the floor's round corners
export const SIZE = [0, 16, 22, 28, 35, 43, 52, 62, 72, 84, 98, 114];   // diameter by level
export const TOP = 11;
export const HOLD = 36;               // the sweet in 諾亞's hands hangs this far above the rim
export const ROGUE_R = 16, WILD_R = 14;

export const NAMES = ["", "星星糖", "草莓軟糖", "薄荷糖", "蜜柑軟糖", "汽水果凍", "巧克力餅乾", "愛心籃球", "彩虹棒棒糖", "諾亞", "力力", "兔二弟"];

const BASE = [0, 0, 20, 50, 100, 160, 260, 400, 700, 1200, 2200, 4000];   // points for making a level
const NOVA_POINTS = 12000;            // two 二弟 meet
// How often each sweet is dealt. Bigger ones join in as the level rises: more kinds, less room.
const SPAWN = [[0, [0, 19, 21, 22, 21, 17]], [6, [0, 16, 18, 20, 19, 17, 10]], [11, [0, 13, 16, 17, 17, 16, 12, 9]], [16, [0, 10, 13, 15, 16, 17, 16, 13]]];
const G = 1500, STEP = 1 / 120, SUB = 3;
const MU = .22, MU_WALL = .12, BOUNCE = .16, PUSH = 260;
const OVER_LIMIT = 2.2;               // seconds above the rim before the jar is lost
export const FEVER_AT = 8;            // links of a chain that start 糖分爆發

// ---- skill cards. Names are the skills of 諾亞, 二弟 and 力力 in the main game. ----

export const RARITY = {
  common: { name: "普通", weight: 58 },
  rare: { name: "稀有", weight: 30 },
  epic: { name: "史詩", weight: 10 },
  legend: { name: "傳說", weight: 3 },
};

const pick3 = list => n => list[Math.max(0, Math.min(list.length, n) - 1)];
const BELLY = pick3([20, 16, 12]), QUAKE = pick3([22, 17, 12]), GIFT = pick3([18, 14, 11]);
const ECHO = pick3([.12, .2, .28]), CRIT = pick3([.08, .14, .2]);

// text(n): what the card says when it takes you to level n
export const CARDS = {
  power: { name: "兔兔全能之力", by: "諾亞", rarity: "common", max: 5, text: n => `所有得分 +${n * 20}%` },
  syrup: { name: "黏黏糖漿", by: "諾亞", rarity: "common", max: 2, text: n => `連鎖更黏：可以多 ${n} 顆糖沒合成也不會斷` },
  swift: { name: "星光迅捷", by: "諾亞", rarity: "common", max: 3, text: n => `升級速度 +${n * 15}%，更快拿到下一張卡` },
  expand: { name: "次元擴張", by: "諾亞", rarity: "common", max: 3, text: n => `罐子長高${["一", "兩", "三"][n - 1]}截，能裝更多` },
  hayaku: { name: "哈亞酷", by: "諾亞", rarity: "common", max: 3, text: n => `閻魔刀充能 +${n * 35}%` },
  foresee: { name: "精準直覺", by: "諾亞", rarity: "common", max: 2, text: n => `能預先看到接下來 ${n + 1} 顆糖` },
  dislike: { name: "諾亞不喜歡這個", by: "諾亞", rarity: "common", max: 99, once: true, text: () => "多 3 次丟掉手上糖果的機會" },
  belly: { name: "力力的大胃王", by: "力力", rarity: "common", max: 3, text: n => `每丟 ${BELLY(n)} 顆，力力吃掉最小的 2 顆糖` },
  quake: { name: "兔兔震地波", by: "二弟", rarity: "common", max: 3, text: n => `每丟 ${QUAKE(n)} 顆，二弟震一下罐子，一樣的糖會滾到一起` },
  chain: { name: "連環兔踢", by: "諾亞", rarity: "rare", max: 3, text: n => `連鎖每多一層，倍率多加 ${(n * .05).toFixed(2)}` },
  bolt: { name: "雷霆追擊", by: "二弟", rarity: "rare", max: 3, text: n => `合成出籃球以上的糖，落雷讓 ${n} 顆小糖升級` },
  magnet: { name: "月兔靈契", by: "諾亞", rarity: "rare", max: 3, text: n => n > 1 ? `一樣的糖互相吸得更遠、更用力` : "靠近的一樣的糖會互相吸過去" },
  crit: { name: "決鬥!!", by: "力力", rarity: "rare", max: 3, text: n => `合成有 ${Math.round(CRIT(n) * 100)}% 機率爆擊，得分 ×5` },
  rainbow: { name: "力力的禮物", by: "力力", rarity: "rare", max: 3, text: n => `每丟 ${GIFT(n)} 顆送一顆彩虹糖，碰到誰就讓誰升級，得分 ×3` },
  blade: { name: "次元斬", by: "二弟", rarity: "rare", max: 2, text: n => `閻魔刀一次可以斬 ${n + 1} 刀，斬擊得分 ×${n + 1}` },
  royal: { name: "二弟認可的BRO", by: "二弟", rarity: "rare", max: 2, text: n => `合成出諾亞、力力、二弟時得分 ×${n + 1}，再多 1 次丟糖機會` },
  echo: { name: "星兔共鳴", by: "諾亞", rarity: "epic", max: 3, text: n => `合成有 ${Math.round(ECHO(n) * 100)}% 機率共鳴：罐裡另一對一樣的糖隔空合體` },
  nova: { name: "超新星體質", by: "諾亞", rarity: "epic", max: 2, text: n => `合成出籃球以上時爆開星環，清掉旁邊的${n > 1 ? "三" : "兩"}種小糖` },
  carrot: { name: "胡蘿蔔流星雨", by: "二弟", rarity: "epic", max: 99, once: true, text: () => "胡蘿蔔從天而降，清掉最小的 8 顆糖和所有刁民" },
  revive: { name: "總有刁民想害朕！", by: "二弟", rarity: "legend", max: 2, text: () => "糖果溢出時，二弟震飛上層的糖，救你一次" },
};

// ---- small tools -----------------------------------------------------------------

// Seeded, and its whole state is one number, so a jar can be stored and the daily jar is the same for all.
export function rng(seed) {
  const f = () => {
    f.s = (f.s + 0x6D2B79F5) | 0;
    let t = Math.imul(f.s ^ (f.s >>> 15), 1 | f.s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  f.s = seed | 0;
  return f;
}

const clamp = (v, a, b) => v < a ? a : v > b ? b : v;

// ---- one jar -----------------------------------------------------------------------

export class Jar {
  // mods: what the shop has added for good. deal: false for a jar that is only decoration.
  constructor({ seed = Date.now(), mods = {}, daily = false } = {}) {
    this.seed = seed | 0;
    this.daily = daily;
    this.mods = mods;
    this.bag = rng(seed ^ 0x51ab);        // which sweets come
    this.cardRng = rng(seed ^ 0x9e37);    // which cards come
    this.luck = rng(seed ^ 0x3c6e);       // everything else
    this.balls = [];
    this.pairs = [];
    this.events = [];
    this.nextId = 1;
    this.t = 0;
    this.rest = 0;                        // time not yet simulated
    this.x = W / 2;                       // where 諾亞 aims
    this.cool = 0;
    this.score = 0;
    this.drops = 0;
    this.merges = 0;
    this.made = Array(TOP + 2).fill(0);   // how many of each level were made; [12] supernovas
    this.combo = 0;
    this.tries = 0;                       // sweets that may still land without a merge before the chain breaks
    this.landed = 0;                      // when the last one came down
    this.bestCombo = 0;
    this.feverTime = 0;
    this.fevers = 0;
    this.bestCut = 0;                     // most sweets in one cut
    this.level = 0;
    this.xp = 0;
    this.pendingCards = 0;                // level-ups waiting for a choice
    this.cards = {};
    this.dry = 0;                         // level-ups in a row without a rare card
    this.charge = mods.charge ?? 0;       // of 閻魔刀, 0..100
    this.cuts = 0;                        // cuts left in the current draw
    this.draws = 0;                       // each draw makes the next one take longer
    this.sliced = 0;
    this.discards = 2 + (mods.discards ?? 0);
    this.lives = 0;
    this.popped = 0;                      // 刁民 thrown out
    this.gems = 0;
    this.over = 0;
    this.overBall = 0;
    this.dead = false;
    this.toRogue = 0;
    this.toBelly = this.toQuake = this.toGift = 0;
    this.rim = 0;                         // current height of the rim: 0 or less
    this.rimTo = -(mods.rim ?? 0);
    this.rim = this.rimTo;
    this.queue = [];
    while (this.queue.length < 4) this.queue.push(this.deal());
    for (let i = 0; i < (mods.firstCards ?? 0); i++) this.pendingCards++;
    this.rerolls = mods.rerolls ?? 0;
  }

  has(id) { return this.cards[id] ?? 0; }
  emit(type, data = {}) { this.events.push({ type, ...data }); }

  // ---- dealing ----

  deal() {
    const odds = SPAWN.findLast(s => this.level >= s[0])[1];
    let k = this.bag() * odds.reduce((a, b) => a + b);
    for (let i = 1; i < odds.length; i++) if ((k -= odds[i]) < 0) return i;
    return 1;
  }
  get held() { return this.queue[0]; }                      // 1..7, or "wild"
  radius(what) { return what === "wild" ? WILD_R : what === "rogue" ? ROGUE_R : SIZE[what] / 2; }
  get preview() { return 1 + this.has("foresee"); }
  aim(x) { const r = this.radius(this.held); this.x = clamp(x, r + .5, W - r - .5); }

  canDrop() { return !this.dead && this.cool <= 0 && !this.pendingCards && !this.cuts; }

  drop() {
    if (!this.canDrop()) return null;
    this.aim(this.x);
    if (this.combo && this.tries < 1) this.endCombo();
    this.tries--;
    const what = this.queue.shift();
    this.queue.push(this.deal());
    const b = what === "wild" ? this.add("wild", 0, this.x, this.rim - HOLD) : this.add("candy", what, this.x, this.rim - HOLD);
    b.vy = 160;
    b.fresh = true;
    this.drops++;
    this.cool = .46;
    this.emit("drop", { id: b.id });
    this.afterDrop();
    this.aim(this.x);
    return b;
  }

  afterDrop() {
    const every = (key, card, n) => {
      if (!this.has(card)) return false;
      if (++this[key] < n(this.has(card))) return false;
      this[key] = 0;
      return true;
    };
    if (every("toBelly", "belly", BELLY)) this.later(.55, "eat");
    if (every("toQuake", "quake", QUAKE)) this.later(.75, "shake");
    if (every("toGift", "rainbow", GIFT)) { this.queue[0] = "wild"; this.emit("gift"); }
    // 刁民 begin to sneak in at level 2, more often as the jar goes on
    if (this.level >= 2) {
      if (!this.toRogue) this.toRogue = this.rogueGap();
      if (--this.toRogue === 0) {
        this.toRogue = this.rogueGap();
        const n = 1 + Math.floor(this.level / 7);
        for (let i = 0; i < n; i++) this.later(.35 + i * .28, "sneak");
        this.emit("alarm", { n });
      }
    }
  }
  rogueGap() { return Math.max(4, Math.round(11 - this.level * .45 + this.luck() * 4)); }

  // small delays, kept as data so that a stored jar has them too
  later(s, what, arg) { (this.todo ??= []).push([this.t + s, what, arg]); }

  discard() {
    if (this.dead || this.discards < 1 || this.pendingCards || this.cuts || this.cool > .3) return false;
    const what = this.queue.shift();
    this.queue.push(this.deal());
    this.discards--;
    this.cool = .3;
    this.emit("discard", { what, x: this.x });
    this.aim(this.x);
    return true;
  }

  // ---- bodies ----

  add(kind, lv, x, y, r0) {
    const R = kind === "wild" ? WILD_R : kind === "rogue" ? ROGUE_R : SIZE[lv] / 2;
    const b = { id: this.nextId++, kind, lv, x, y, px: x, py: y, vx: 0, vy: 0, a: 0, pa: 0, w: 0,
      r: r0 ?? R, R, r0: r0 ?? R, grow: r0 ? 0 : 1, m: 0, im: 0, born: this.t, lock: 0, hit: false, load: 0, fresh: false, dead: false };
    this.weigh(b);
    this.balls.push(b);
    return b;
  }
  weigh(b) { b.m = b.R ** 1.8 / 60; b.im = 1 / b.m; }

  remove(b) { b.dead = true; }
  sweep() { if (this.balls.some(b => b.dead)) { this.balls = this.balls.filter(b => !b.dead); this.findPairs(); } }

  findPairs() {
    const B = this.balls, P = this.pairs;
    P.length = 0;
    for (let i = 0; i < B.length; i++) for (let j = i + 1; j < B.length; j++) {
      const a = B[i], b = B[j], rr = a.r + b.r + 7, dx = b.x - a.x, dy = b.y - a.y;
      if (dx < rr && dx > -rr && dy < rr && dy > -rr && dx * dx + dy * dy < rr * rr) P.push(a, b);
    }
  }

  solvePair(a, b, h) {
    const dx = b.x - a.x, dy = b.y - a.y, rr = a.r + b.r, d2 = dx * dx + dy * dy;
    if (d2 >= rr * rr) return;
    const d = Math.sqrt(d2), nx = d > 1e-6 ? dx / d : 0, ny = d > 1e-6 ? dy / d : 1;
    const wa = a.im, wb = b.im, ws = wa + wb;
    const l = Math.min(rr - d, PUSH * h) / ws;      // an overlap that is suddenly there opens slowly
    a.x -= nx * l * wa; a.y -= ny * l * wa;
    b.x += nx * l * wb; b.y += ny * l * wb;
    // friction at the point where they touch
    const tx = -ny, ty = nx;
    const slip = ((b.x - b.px) - (a.x - a.px)) * tx + ((b.y - b.py) - (a.y - a.py)) * ty - (b.a - b.pa) * b.r - (a.a - a.pa) * a.r;
    const f = clamp(slip / (3 * ws), -MU * l, MU * l);
    a.x += tx * f * wa; a.y += ty * f * wa; a.a += f * wa * 2 / a.r;
    b.x -= tx * f * wb; b.y -= ty * f * wb; b.a += f * wb * 2 / b.r;
    a.load += l; b.load += l;
    if (!a.hit || !b.hit) this.touch(a, b);
  }

  // The first time a sweet lands on something.
  touch(a, b) {
    for (const s of [a, b]) if (!s.hit) {
      s.hit = true;
      if (s.fresh) this.landed = this.t;
      this.emit("land", { id: s.id, v: Math.abs(s.vy), x: s.x, y: s.y, r: s.R });
    }
  }

  solveWall(b, nx, ny, pen, h, mu) {
    if (pen <= 0) return;
    const l = Math.min(pen, PUSH * 2 * h) * b.m;
    b.x -= nx * l * b.im; b.y -= ny * l * b.im;
    const tx = -ny, ty = nx;
    const slip = -((b.x - b.px) * tx + (b.y - b.py) * ty) - (b.a - b.pa) * b.r;
    const f = clamp(slip / (3 * b.im), -mu * l, mu * l);
    b.x += tx * f * b.im; b.y += ty * f * b.im; b.a += f * b.im * 2 / b.r;
    b.load += l;
  }

  walls(b, h) {
    const r = b.r;
    if (r < CORNER && b.y > H - CORNER && (b.x < CORNER || b.x > W - CORNER)) {
      const cx = b.x < CORNER ? CORNER : W - CORNER, dx = b.x - cx, dy = b.y - (H - CORNER), d = Math.hypot(dx, dy);
      if (d > 1e-6) this.solveWall(b, dx / d, dy / d, d + r - CORNER, h, MU);
    }
    this.solveWall(b, -1, 0, r - b.x, h, MU_WALL);
    this.solveWall(b, 1, 0, b.x + r - W, h, MU_WALL);
    if (b.y + r > H) { this.solveWall(b, 0, 1, b.y + r - H, h, MU); if (!b.hit) this.touch(b, b); }
  }

  substep(h) {
    const B = this.balls, P = this.pairs;
    for (const b of B) {
      b.px = b.x; b.py = b.y; b.pa = b.a;
      b.vy += G * h;
      b.x += b.vx * h; b.y += b.vy * h; b.a += b.w * h;
      b.ux = b.vx; b.uy = b.vy;
    }
    for (let i = 0; i < P.length; i += 2) this.solvePair(P[i], P[i + 1], h);
    for (const b of B) this.walls(b, h);
    for (const b of B) { b.vx = (b.x - b.px) / h; b.vy = (b.y - b.py) / h; b.w = (b.a - b.pa) / h; }
    // a little bounce for what came in fast
    for (let i = 0; i < P.length; i += 2) {
      const a = P[i], b = P[i + 1], dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy);
      if (d > a.r + b.r + .05 || d < 1e-6) continue;
      const nx = dx / d, ny = dy / d, before = (b.ux - a.ux) * nx + (b.uy - a.uy) * ny;
      if (before > -70) continue;
      const dv = -before * BOUNCE - ((b.vx - a.vx) * nx + (b.vy - a.vy) * ny);
      if (dv <= 0) continue;
      const ws = a.im + b.im;
      a.vx -= nx * dv * a.im / ws; a.vy -= ny * dv * a.im / ws;
      b.vx += nx * dv * b.im / ws; b.vy += ny * dv * b.im / ws;
    }
    for (const b of B) if (b.uy > 90 && b.y + b.r > H - .05 && b.vy > -b.uy * BOUNCE) b.vy = -b.uy * BOUNCE;
  }

  attract(dt) {
    const n = this.has("magnet"), quake = this.t < (this.pullUntil ?? 0);
    if (!n && !quake) return;
    const reach = Math.max(n ? 10 + 14 * n : 0, quake ? 90 : 0), pull = Math.max(n ? 340 + 260 * n : 0, quake ? 1100 : 0) * dt, B = this.balls;
    for (let i = 0; i < B.length; i++) {
      const a = B[i];
      if (a.kind !== "candy" || !a.hit) continue;
      for (let j = i + 1; j < B.length; j++) {
        const b = B[j];
        if (b.lv !== a.lv || b.kind !== "candy" || !b.hit) continue;
        const dx = b.x - a.x, dy = b.y - a.y, d = Math.hypot(dx, dy), gap = d - a.r - b.r;
        if (gap > reach || gap < 0) continue;
        a.vx += dx / d * pull; a.vy += dy / d * pull; b.vx -= dx / d * pull; b.vy -= dy / d * pull;
      }
    }
  }

  // ---- time ----

  advance(dt) {
    this.rest = Math.min(this.rest + dt, .1);
    while (this.rest >= STEP) { this.rest -= STEP; this.tick(STEP); }
  }

  tick(dt) {
    this.t += dt;
    this.cool = Math.max(0, this.cool - dt);
    if (this.rim !== this.rimTo) this.rim += clamp(this.rimTo - this.rim, -40 * dt, 40 * dt);
    if (this.todo?.length) {
      const due = this.todo.filter(q => q[0] <= this.t);
      if (due.length) { this.todo = this.todo.filter(q => q[0] > this.t); for (const [, what, arg] of due) this[what](arg); }
    }
    for (const b of this.balls) {
      if (b.grow < 1) { b.grow = Math.min(1, b.grow + dt / .15); b.r = b.r0 + (b.R - b.r0) * (1 - (1 - b.grow) ** 2); }
      const k = Math.exp(-dt * .35);
      b.vx *= k; b.vy *= k; b.w *= Math.exp(-dt * 1.6);
      b.load *= .8;
    }
    this.attract(dt);
    this.findPairs();
    for (let i = 0; i < SUB; i++) this.substep(dt / SUB);
    this.react();
    if (this.combo) {
      if (this.combo >= FEVER_AT) this.feverTime += dt;
      this.tries -= dt / 9;                                        // it does not wait for ever
      if (this.tries < .02 && this.t - this.landed > 1.1 && !this.todo?.length && this.balls.every(b => b.hit)) this.endCombo();
    }
    this.watchRim(dt);
  }

  // ---- merging ----

  react() {
    const P = this.pairs;
    let any = false;
    for (let i = 0; i < P.length; i += 2) {
      const a = P[i], b = P[i + 1];
      if (a.dead || b.dead) continue;
      const same = a.kind === "candy" && b.kind === "candy" && a.lv === b.lv;
      const wild = (a.kind === "wild") !== (b.kind === "wild") && a.kind !== "rogue" && b.kind !== "rogue";
      if (!same && !wild || a.lock > this.t || b.lock > this.t) continue;
      const rr = a.r + b.r + .6;
      if ((b.x - a.x) ** 2 + (b.y - a.y) ** 2 > rr * rr) continue;
      if (wild) {
        const c = a.kind === "wild" ? b : a, w = a.kind === "wild" ? a : b;
        if (c.lv >= TOP) continue;
        this.remove(w);
        this.emit("wild", { x: w.x, y: w.y });
        this.raise(c, "wild");
      } else if (a.lv === TOP) this.supernova(a, b);
      else this.merge(a, b);
      any = true;
    }
    if (any) this.sweep();
  }

  // far: where the pair comes together when it was not touching (星兔共鳴)
  merge(a, b, far) {
    const lv = a.lv + 1, x = far ? far.x : (a.x + b.x) / 2, y = far ? far.y : (a.y + b.y) / 2;
    this.remove(a); this.remove(b);
    const R = SIZE[lv] / 2, n = this.add("candy", lv, clamp(x, Math.min(R, a.r), W - Math.min(R, a.r)), y, Math.max(a.r * 1.02, R * .74));
    n.vx = (a.vx + b.vx) / 2; n.vy = (a.vy + b.vy) / 2 - 36; n.w = (a.w + b.w) / 2;
    n.a = Math.abs(a.a % 6.283) < Math.abs(b.a % 6.283) ? a.a % 6.283 : b.a % 6.283;
    n.hit = a.hit || b.hit; n.lock = this.t + .09;
    if (!n.hit) n.hit = true;
    this.made[lv]++;
    this.merges++;
    this.gain(n, { from: [a.x, a.y, b.x, b.y], was: a.lv, echo: !!far });
    if (!far && this.has("echo") && this.luck() < ECHO(this.has("echo"))) this.later(.2, "resonate");
    this.around(n);
  }

  // 星兔共鳴: two of a kind that cannot reach each other come together all the same.
  resonate() {
    const by = {};
    for (const b of this.balls) if (b.kind === "candy" && b.hit && b.lv < TOP && b.lock <= this.t) (by[b.lv] ??= []).push(b);
    const pairs = Object.values(by).filter(l => l.length > 1);
    if (!pairs.length) return;
    const l = pairs[Math.floor(this.luck() * pairs.length)].sort((a, b) => b.y - a.y), [a, b] = l;
    this.merge(b, a, { x: a.x, y: a.y });
    this.sweep();
  }

  // A sweet grows by itself: 彩虹糖, 雷霆追擊.
  raise(c, by) {
    if (c.lv >= TOP || c.dead) return;
    c.lv++;
    c.r0 = c.r; c.R = SIZE[c.lv] / 2; c.grow = 0; c.lock = this.t + .09;
    this.weigh(c);
    this.made[c.lv]++;
    this.merges++;
    this.gain(c, { by });
    this.around(c);
  }

  supernova(a, b) {
    const x = (a.x + b.x) / 2, y = (a.y + b.y) / 2;
    this.remove(a); this.remove(b);
    this.made[TOP + 1]++;
    this.link();
    const swept = [];
    for (const c of this.balls) if (!c.dead && c.kind !== "wild" && c.lv <= 7) { swept.push({ x: c.x, y: c.y, lv: c.lv, kind: c.kind }); this.remove(c); }
    const pts = this.points(NOVA_POINTS * (1 + this.has("royal")));
    this.score += pts;
    this.gems += 25;
    this.learn(30);
    this.emit("supernova", { x, y, pts, swept, combo: this.combo });
  }

  // What happens next to a sweet that has just been made.
  around(n) {
    const nova = n.lv >= 7 ? this.has("nova") : 0, reach = n.R + 34;
    const swept = [];
    for (const c of this.balls) {
      if (c.dead || c === n) continue;
      const d = Math.hypot(c.x - n.x, c.y - n.y);
      if (c.kind === "rogue" && d < n.R + c.r + 4) this.popRogue(c);
      else if (nova && c.kind === "candy" && c.lv <= nova + 1 && d < reach + c.r) { swept.push({ x: c.x, y: c.y, lv: c.lv }); this.remove(c); this.score += this.points(BASE[c.lv + 1]); }
    }
    if (nova) this.emit("nova", { x: n.x, y: n.y, r: reach, swept });
    if (n.lv >= 7 && this.has("bolt")) {
      const small = this.balls.filter(c => !c.dead && c !== n && c.kind === "candy" && c.lv <= 4 && c.hit && c.lock <= this.t);
      for (let i = 0; i < this.has("bolt") && small.length; i++) {
        const c = small.splice(Math.floor(this.luck() * small.length), 1)[0];
        c.lock = this.t + .3;
        this.later(.16 + i * .12, "strike", c.id);
      }
    }
    this.sweep();
  }
  strike(id) {
    const c = this.balls.find(b => b.id === id);
    if (!c) return;
    this.emit("strike", { x: c.x, y: c.y });
    this.raise(c, "bolt");
  }

  popRogue(c) {
    this.remove(c);
    this.popped++;
    this.gems += 1;
    const pts = this.points(250);
    this.score += pts;
    this.learn(4);
    this.emit("rogue-out", { x: c.x, y: c.y, pts });
  }

  // ---- score ----

  // A chain is a matter of aim, not of haste: every merge fills the tries up again, every sweet dropped takes one.
  get maxTries() { return 2 + this.has("syrup"); }
  link() {
    this.combo++;
    this.tries = this.maxTries;
    this.bestCombo = Math.max(this.bestCombo, this.combo);
    if (this.combo === FEVER_AT) { this.fevers++; this.emit("fever"); }
  }
  endCombo() {
    if (this.combo >= FEVER_AT) this.emit("fever-end", { combo: this.combo });
    this.combo = 0;
    this.tries = 0;
  }
  get fever() { return this.combo >= FEVER_AT; }
  get multiplier() {
    const c = Math.max(0, this.combo - 1), links = Math.min(c, 15) + Math.max(0, c - 15) * .25;   // very long chains pay less per link
    return (1 + links * (.15 + .05 * this.has("chain"))) * (1 + .2 * this.has("power")) * (this.fever ? 2 : 1);
  }
  points(base) { return Math.round(base * this.multiplier / 5) * 5; }

  gain(n, info) {
    this.link();
    const crit = this.luck() < (this.has("crit") ? CRIT(this.has("crit")) : 0);
    let base = BASE[n.lv];
    if (n.lv >= 9) { base *= 1 + this.has("royal"); if (this.has("royal")) this.discards = Math.min(9, this.discards + 1); }
    const pts = this.points(base * (crit ? 5 : 1) * (info.by === "wild" ? 3 : 1));
    this.score += pts;
    const full = this.charge >= 100;
    this.charge = Math.min(100, this.charge + (.95 + n.lv * .33) * (1 + .35 * this.has("hayaku")) / (1 + .1 * this.draws));
    if (!full && this.charge >= 100) this.emit("blade-ready");
    this.emit("merge", { id: n.id, lv: n.lv, x: n.x, y: n.y, r: n.R, pts, crit, combo: this.combo, first: this.made[n.lv] === 1, ...info });
    this.learn(n.lv);
  }

  need(level = this.level) { return 20 + level * 9 + Math.floor(level * level * .8); }
  learn(xp) {
    this.xp += xp * (1 + .15 * this.has("swift"));
    while (this.xp >= this.need()) {
      this.xp -= this.need();
      this.level++;
      this.pendingCards++;
      if (this.level % 2 === 0) this.discards = Math.min(9, this.discards + 1);
      this.emit("level", { level: this.level });
    }
  }

  // ---- cards ----

  offer() {
    const pool = Object.keys(CARDS).filter(id => this.has(id) < CARDS[id].max && !(id === "revive" && this.lives >= 1));
    const luck = 1 + .35 * (this.mods.luck ?? 0), out = [];
    while (out.length < 3 && pool.length) {
      const weight = id => {
        const r = CARDS[id].rarity;
        let w = RARITY[r].weight * (r === "common" ? 1 : luck);
        w /= pool.filter(o => CARDS[o].rarity === r).length;
        if (this.has(id)) w *= 1.5;                                             // builds tend to come together
        if (out.length === 2 && this.dry >= 2 && r === "common" && !out.some(o => CARDS[o].rarity !== "common")) w = 0;
        if (id === "carrot" && (this.fill ?? 0) < .45) w = 0;                        // no use in an empty jar
        if (id === "revive" && this.level < 4) w = 0;
        return w;
      };
      const all = pool.reduce((s, id) => s + weight(id), 0);
      let k = this.cardRng() * all, got = pool[pool.length - 1];
      for (const id of pool) if ((k -= weight(id)) < 0) { got = id; break; }
      out.push(got);
      pool.splice(pool.indexOf(got), 1);
    }
    return out;
  }

  take(id) {
    if (!this.pendingCards) return;
    this.pendingCards--;
    this.dry = CARDS[id].rarity === "common" ? this.dry + 1 : 0;
    if (CARDS[id].once) { this.taken = (this.taken ?? 0) + 1; } else this.cards[id] = this.has(id) + 1;
    if (id === "dislike") this.discards = Math.min(9, this.discards + 3);
    if (id === "royal") this.discards = Math.min(9, this.discards + 1);
    if (id === "expand") { this.rimTo -= 12; this.emit("expand"); }
    if (id === "revive") this.lives++;
    if (id === "carrot") {
      const small = this.balls.filter(b => b.kind === "candy" && b.lv <= 5).sort((a, b) => a.lv - b.lv || a.y - b.y).slice(0, 8);
      const list = [...small, ...this.balls.filter(b => b.kind === "rogue")];
      list.forEach((b, i) => this.later(.35 + i * .11, "carrot", b.id));
      this.emit("carrots", { ids: list.map(b => b.id) });
    }
    this.emit("card", { id });
  }
  carrot(id) {
    const c = this.balls.find(b => b.id === id);
    if (!c) return;
    this.emit("carrot-hit", { x: c.x, y: c.y, lv: c.lv, kind: c.kind });
    if (c.kind === "rogue") this.popRogue(c);
    else { this.remove(c); this.score += this.points(BASE[c.lv + 1]); }
    this.sweep();
  }

  // ---- helpers from outside the jar ----

  eat() {
    const small = this.balls.filter(b => b.kind !== "wild" && b.hit && (b.kind === "rogue" || b.lv <= 4)).sort((a, b) => a.lv - b.lv || a.y - b.y).slice(0, 2);
    if (!small.length) return;
    const list = small.map(b => {
      this.remove(b);
      const pts = this.points(BASE[Math.max(1, b.lv) + 1]);
      this.score += pts;
      return { x: b.x, y: b.y, lv: b.lv, kind: b.kind, pts };
    });
    this.emit("eat", { list });
    this.sweep();
  }

  shake(power = 1, pull = true) {
    for (const b of this.balls) {
      const deep = clamp((b.y - this.rim) / H, .15, 1);
      b.vy -= (120 + 190 * this.luck()) * power * deep;
      b.vx += (this.luck() - .5) * 240 * power;
    }
    if (pull) this.pullUntil = this.t + 1.3;
    this.emit("quake", { power });
  }

  sneak() {
    const side = this.luck() < .5 ? -1 : 1;
    const b = this.add("rogue", 0, side < 0 ? ROGUE_R + 1 : W - ROGUE_R - 1, this.rim - HOLD - 26);
    b.vx = -side * (60 + this.luck() * 150); b.vy = -140; b.w = -side * 6;
    this.emit("sneak", { id: b.id, side });
  }

  // ---- 閻魔刀 ----

  draw() {
    if (this.dead || this.charge < 100 || this.cuts || this.pendingCards) return false;
    this.cuts = 1 + this.has("blade");
    this.draws++;
    this.emit("draw");
    return true;
  }
  sheathe() { this.cuts = 0; this.emit("sheathe"); }

  // A cut along the line through two points, right across the jar. Characters are friends: it passes them by.
  hitBy(x0, y0, x1, y1) {
    const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1;
    return this.balls.filter(b => b.kind !== "wild" && b.lv < 9 && Math.abs((b.x - x0) * dy - (b.y - y0) * dx) / l < b.r * .94);
  }
  slash(x0, y0, x1, y1) {
    if (!this.cuts) return null;
    const list = this.hitBy(x0, y0, x1, y1);
    if (!list.length) return null;
    this.charge = 0;
    this.cuts--;
    this.sliced += list.length;
    this.bestCut = Math.max(this.bestCut, list.length);
    let pts = 0;
    const cut = list.map(b => {
      this.remove(b);
      const p = b.kind === "rogue" ? 250 : BASE[b.lv + 1] * .5 + 10;
      if (b.kind === "rogue") { this.popped++; this.gems++; }
      pts += p;
      return { x: b.x, y: b.y, r: b.r, a: b.a, lv: b.lv, kind: b.kind };
    });
    pts = this.points(pts * (1 + this.has("blade")) * (1 + .1 * (list.length - 1)));
    this.score += pts;
    this.sweep();
    for (const b of this.balls) { b.vy -= 30; }
    this.emit("slash", { x0, y0, x1, y1, cut, pts, left: this.cuts });
    this.learn(list.length);
    return cut;
  }

  // ---- losing ----

  watchRim(dt) {
    let worst = 0;
    this.overBall = 0;
    let top = H;
    for (const b of this.balls) {
      if (!b.hit || b.kind === "wild") continue;
      top = Math.min(top, b.y - b.r);
      if (b.y - b.r * .55 < this.rim && this.t - b.born > .7 && b.vy > -120) { worst = 1; if (!this.overBall) this.overBall = b.id; }
    }
    this.fill = clamp(1 - (top - this.rim) / (H - this.rim), 0, 1.2);
    this.over = worst ? this.over + dt : Math.max(0, this.over - dt * 2.5);
    if (this.pendingCards) this.over = Math.min(this.over, OVER_LIMIT * .8);   // nobody loses while a card is waiting
    if (this.over > OVER_LIMIT && !this.dead) {
      if (this.lives > 0) this.rescue();
      else { this.dead = true; this.endCombo(); this.emit("dead"); }
    }
  }

  // 總有刁民想害朕！: the upper layer is blown out of the jar.
  rescue() {
    this.lives--;
    this.over = 0;
    const line = this.rim + (H - this.rim) * .42, out = [];
    for (const b of this.balls) if (b.y < line && b.lv < 10) { out.push({ x: b.x, y: b.y, r: b.r, a: b.a, lv: b.lv, kind: b.kind }); this.remove(b); }
    this.sweep();
    this.shake(1.1, false);
    this.emit("rescue", { out });
  }

  // ---- to and from storage ----

  save() {
    const o = {};
    for (const k of Object.keys(this)) if (!["bag", "cardRng", "luck", "pairs", "events", "balls"].includes(k)) o[k] = this[k];
    o.rngs = [this.bag.s, this.cardRng.s, this.luck.s];
    o.balls = this.balls.map(b => [b.kind, b.lv, +b.x.toFixed(2), +b.y.toFixed(2), +b.a.toFixed(2)]);
    return JSON.parse(JSON.stringify(o));
  }
  static load(o) {
    const j = new Jar({ seed: o.seed, mods: o.mods, daily: o.daily });
    const { rngs, balls, ...rest } = o;
    Object.assign(j, rest);
    [j.bag.s, j.cardRng.s, j.luck.s] = rngs;
    j.balls = [];
    for (const [kind, lv, x, y, a] of balls) { const b = j.add(kind, lv, x, y); b.a = b.pa = a; b.hit = true; b.born = j.t - 1; }
    j.over = 0; j.cuts = 0; j.events = [];
    return j;
  }
}
