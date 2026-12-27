// 朕的糖果罐
// What stays between jars: titles, quests, the shop, and where it is all kept.

import { NAMES } from "./standalone-candy-jar-sim.js";
import { ordered } from "./standalone-candy-jar-board.js";

// ---- titles, by best score ----

export const RANKS = [
  [0, "刁民"], [20000, "路過的BRO"], [60000, "糖果學徒"], [140000, "罐子管家"], [280000, "糖霜騎士"],
  [500000, "兔行者"], [900000, "超新星"], [1600000, "御前糖果官"], [3000000, "二弟認可的BRO"],
];
export const rankOf = best => { let i = 0; while (i + 1 < RANKS.length && best >= RANKS[i + 1][0]) i++; return i; };

// ---- the shop ----

export const SHOP = [
  { id: "pocket", name: "諾亞的口袋", icon: "c_dislike", cost: [40, 120, 300], text: n => `開局多 ${n} 次丟糖機會` },
  { id: "whet", name: "磨刀石", icon: "c_blade", cost: [50, 160, 380], text: n => `開局閻魔刀充能 ${[35, 70, 100][n - 1]}%` },
  { id: "purse", name: "糖晶罐", icon: "gem_l", cost: [50, 140, 300, 560], text: n => `每局糖晶 +${n * 25}%` },
  { id: "rim", name: "加高罐口", icon: "c_expand", cost: [60, 180, 380, 700], text: n => `罐子加高 ${n} 格` },
  { id: "reroll", name: "重抽券", icon: "c_foresee", cost: [60, 180, 400], text: n => `每局可重抽 ${n} 次` },
  { id: "luck", name: "幸運星", icon: "c_swift", cost: [80, 220, 460, 820], text: n => `好卡出現率 +${n * 35}%` },
  { id: "gift", name: "見面禮", icon: "c_rainbow", cost: [150, 800], text: n => `開局先挑 ${n} 張技能卡` },
];
export const modsOf = up => ({
  discards: up.pocket ?? 0, rim: (up.rim ?? 0) * 5, charge: [0, 35, 70, 100][up.whet ?? 0],
  firstCards: up.gift ?? 0, rerolls: up.reroll ?? 0, luck: up.luck ?? 0,
});
export const gemsFor = (jar, up) => Math.round((Math.sqrt(jar.score) / 7 + jar.gems) * (1 + .25 * (up.purse ?? 0)));

// ---- quests. stat(jar) is what one jar adds or reaches ----

const sum = (jar, from) => jar.made.slice(from, 12).reduce((a, b) => a + b, 0);
export const QUESTS = {
  noah: { goals: [2, 4, 6, 9, 12], total: 1, stat: j => j.made[9], text: n => `合成 ${n} 隻諾亞` },
  lili: { goals: [1, 2, 3, 5, 7], total: 1, stat: j => j.made[10], text: n => `合成 ${n} 隻力力` },
  erdi: { goals: [1, 1, 2, 3, 4], total: 1, stat: j => j.made[11], text: n => `合成 ${n} 次二弟` },
  lolly: { goals: [5, 9, 14, 20, 28], total: 1, stat: j => j.made[8], text: n => `合成 ${n} 顆${NAMES[8]}` },
  combo: { goals: [6, 8, 11, 15, 20], stat: j => j.bestCombo, text: n => `單局連鎖 ${n} 次` },
  score: { goals: [40000, 100000, 220000, 450000, 900000], stat: j => j.score, text: n => `單局拿到 ${n.toLocaleString("en")} 分` },
  level: { goals: [6, 9, 11, 14, 17], stat: j => j.level, text: n => `單局升到 ${n} 級` },
  rogue: { goals: [10, 20, 35, 55, 80], total: 1, stat: j => j.popped, text: n => `趕走 ${n} 個刁民` },
  slice: { goals: [5, 7, 9, 11, 14], stat: j => j.bestCut ?? 0, text: n => `閻魔刀一刀斬 ${n} 顆` },
  fever: { goals: [1, 2, 4, 6, 9], total: 1, stat: j => j.fevers ?? 0, text: n => `進入糖分爆發 ${n} 次` },
  drops: { goals: [150, 300, 500, 800, 1200], total: 1, stat: j => j.drops, text: n => `丟 ${n} 顆糖` },
  big: { goals: [3, 5, 8, 12, 16], stat: j => sum(j, 8), text: n => `單局合成 ${n} 顆棒棒糖以上的糖` },
};
const PRIZE = [30, 45, 65, 90, 120];
export const questText = q => QUESTS[q.id].text(QUESTS[q.id].goals[q.tier]);
export const questGoal = q => QUESTS[q.id].goals[q.tier];
export const questPrize = q => PRIZE[q.tier];

export function refill(save) {
  const tier = () => Math.min(4, Math.floor(save.done / 5) + (Math.random() < .3 ? 1 : 0));
  const first = ["rogue", "combo", "noah"];                       // the first three teach the game
  while (save.quests.length < 3) {
    const open = Object.keys(QUESTS).filter(id => !save.quests.some(q => q.id === id) && id !== save.lastQuest);
    const id = save.done === 0 && save.quests.length < 3 && first.find(f => !save.quests.some(q => q.id === f)) || open[Math.random() * open.length | 0];
    save.quests.push({ id, tier: save.done < 3 ? 0 : tier(), have: 0 });
  }
}
// How far a quest is with this jar counted in.
export const questNow = (q, jar) => { const d = QUESTS[q.id], v = d.stat(jar); return Math.min(questGoal(q), d.total ? q.have + v : Math.max(q.have, v)); };

export function settle(save, jar) {
  const done = [];
  save.quests = save.quests.filter(q => {
    q.have = questNow(q, jar);
    if (q.have < questGoal(q)) { if (!QUESTS[q.id].total) q.have = 0; return true; }
    done.push(q); save.done++; save.lastQuest = q.id; return false;
  });
  refill(save);
  return done;
}

// ---- days ----

export const dayKey = (d = new Date()) => d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
export const yesterday = () => { const d = new Date(); d.setDate(d.getDate() - 1); return dayKey(d); };

// ---- storage: this browser at once, and the person's own place in the page's database if there is one ----

const KEY = "candy-jar-v1";
const fresh = () => ({ v: 1, rev: 0, best: 0, plays: 0, gems: 0, up: {}, seen: [1], met: [], quests: [], done: 0, daily: { day: 0, best: 0, streak: 0 }, board: [], name: "", hints: {}, music: true, fx: true, run: null });

export class Store {
  constructor() {
    this.data = fresh();
    try { const s = JSON.parse(localStorage.getItem(KEY)); if (s?.v === 1) Object.assign(this.data, s); } catch { /* first visit, or storage is off */ }
    this.data.board = ordered(this.data.board);
    refill(this.data);
  }
  save(everywhere = true) {
    this.data.rev++;
    try { localStorage.setItem(KEY, JSON.stringify(this.data)); } catch { /* keep playing */ }
    if (everywhere) this.push();
  }
  // Another device may have played on: the newer progress wins, records are never lost.
  async connect(changed) {
    try {
      const claude = globalThis.claude;
      if (!claude?.use) return;
      const [db, user] = await Promise.all([claude.use("db"), claude.use("user")]);
      const id = db && user && await user.id();
      if (!id) return;
      const doc = db.doc(`data/users/${id}/save`);
      let snap = await doc.get();
      // an unconfirmed copy may be older than what another device saved: ask again before writing over it
      for (let i = 0; i < 4 && snap.metadata?.fromCache; i++) { await new Promise(r => setTimeout(r, 2500)); snap = await doc.get(); }
      if (snap.metadata?.fromCache) return;
      this.doc = doc;
      const far = snap.exists ? JSON.parse(snap.data().json) : null, near = this.data;
      if (far?.v === 1) {
        const newer = far.rev > near.rev ? far : near, older = newer === far ? near : far;
        this.data = { ...fresh(), ...newer, best: Math.max(far.best, near.best), seen: [...new Set([...far.seen, ...near.seen])], met: [...new Set([...far.met, ...near.met])],
          board: ordered([...newer.board, ...older.board]), name: newer.name || older.name || "",
          music: near.music, fx: near.fx, run: near.run, hints: { ...older.hints, ...newer.hints },
          up: Object.fromEntries(SHOP.map(w => [w.id, Math.max(far.up?.[w.id] ?? 0, near.up?.[w.id] ?? 0)]).filter(([, n]) => n)) };
        refill(this.data);
        changed();
      }
      if (this.data.plays) this.push();
    } catch { this.doc = null; }
  }
  push() {
    if (!this.doc) return;
    clearTimeout(this.timer);
    this.timer = setTimeout(async () => {
      if (this.busy) return this.push();
      this.busy = true;
      try { await this.doc.set({ json: JSON.stringify({ ...this.data, run: null }), at: Date.now() }); } catch { /* the browser still has it */ }
      this.busy = false;
    }, 900);
  }
}
