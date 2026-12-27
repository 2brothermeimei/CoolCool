// 朕的糖果罐
// Puts it together: hands, screens and the clock.

import { Jar, W, H, TOP, NAMES, CARDS, RARITY, HOLD } from "./standalone-candy-jar-sim.js";
import { Gfx } from "./standalone-candy-jar-gfx.js";
import { View } from "./standalone-candy-jar-view.js";
import { Sound } from "./standalone-candy-jar-sound.js";
import { Store, RANKS, rankOf, SHOP, modsOf, gemsFor, questText, questGoal, questPrize, questNow, settle, dayKey, yesterday } from "./standalone-candy-jar-goals.js";
import { LINES, say1 } from "./standalone-candy-jar-lines.js";
import { enter, rename, cleanName, NAME_MAX, NO_NAME } from "./standalone-candy-jar-board.js";

const $ = id => document.getElementById(id);
const num = n => Math.round(n).toLocaleString("en");
const app = $("app"), stage = $("stage");

// Opened from the plaza of the main game, the page around this one is the host: { name, ready(), leave() }.
const host = (() => { try { return parent !== window && parent.__candyJarHost || null; } catch { return null; } })();

const store = new Store();
const save = () => store.data;
let gfx, view, sound, jar, state = "title", mode = "normal", meta;
let shownScore = 0, slow = 1, cardWait = 0, hold = 0, lastMerge = 0, busyUntil = 0, idle = 0, played = 0, restAt = 45 * 60, booted = false;

// ---- sprites in the page ----

let K = 1.5;                                                        // css pixels per art pixel; whole screen pixels, so they stay crisp
function spr(name, k = 1) {
  const m = meta[name], q = K * k;
  return `<i class="spr" style="width:${m[2] * q}px;height:${m[3] * q}px;background-size:${meta.w * q}px ${meta.h * q}px;background-position:${-m[0] * q}px ${-m[1] * q}px"></i>`;
}
// The same, about `size` css pixels large.
function fit(name, size) {
  const m = meta[name], dpr = devicePixelRatio || 1, n = Math.floor(size * dpr / Math.max(m[2], m[3]) + .25);
  return n >= 1 ? spr(name, n / dpr / K) : spr(name, size / Math.max(m[2], m[3]) / K).replace("class=\"spr\"", "class=\"spr soft\"");
}
const put = (id, html) => { $(id).innerHTML = html; };

// ---- layout ----

let sharp = 1;                                                      // goes down where the pictures come too slowly
function resize() {
  const cw = app.clientWidth, ch = app.clientHeight, dpr = Math.min(devicePixelRatio || 1, 3);
  if (!cw || !ch) return;
  const cap = Math.max(1, Math.min(dpr, Math.sqrt(5.2e6 / (cw * ch))) * sharp);   // very large screens do not need every pixel
  const w = Math.round(cw * cap), h = Math.round(ch * cap);
  if (stage.width !== w || stage.height !== h) { stage.width = w; stage.height = h; }
  app.style.setProperty("--z", cw >= 1300 && ch >= 980 ? 1.5 : 1);        // large screens get larger menus
  const real = devicePixelRatio || 1, k = Math.max(1, Math.ceil(1.3 * real)) / real;
  if (Math.abs(k - K) > .001 || !booted) { K = k; app.style.setProperty("--k", K + "px"); icons(); }
  view.layout(cw, ch, cap, $("hud").offsetHeight + 4, state === "title" || !booted);
  place();
}
function icons() {
  put("gem-i", fit("gem", 24)); put("e-gem-i", fit("gem", 26)); put("shop-gem-i", fit("gem", 26));
  put("blade-i", fit("katana_i", 48));
  put("toss-i", fit("c_dislike", 50));
}
function place() {
  const sp = view.spots, t = $("tools"), side = sp.buttons === "side";
  t.classList.toggle("side", side);
  if (side) { const z = +getComputedStyle(app).getPropertyValue("--z") || 1, [x, y] = view.css(W + 14 + Math.min(sp.side / 2, 62), H * .52); t.style.left = x - 33 * z + "px"; t.style.top = y - 80 * z + "px"; t.style.right = "auto"; }
  else {                                                             // between the ribbon and the edge, never on the ribbon
    const [, y] = view.css(0, H + 36), room = app.clientHeight - y, z = Math.max(.8, Math.min(1, (room - 6) / 84));
    t.style.setProperty("--tz", z); t.style.left = "auto"; t.style.right = "14px"; t.style.top = y + Math.min(8, Math.max(0, room - 84 * z)) + "px";
  }
  const n = $("next").getBoundingClientRect();
  view.nextSpot = [...view.art(n.left + n.width / 2, n.top + n.height / 2), 22 / (view.s / view.dpr)];
  const b = $("b-play").getBoundingClientRect();                      // on the title screen 二弟 lies on the button
  view.seat = b.width ? view.art(b.left + b.width / 2, b.top + 10) : null;
  $("hint").style.top = view.css(0, view.jar.rim + 34)[1] + "px";
  const g = $("gem-i").getBoundingClientRect();
  view.gemSpot = view.art(g.left + g.width / 2, g.top + g.height / 2);
}

// ---- talk ----

let talk = { until: 0, rank: 0, text: "", n: 0, who: "" };
function say(key, who = "二弟", rank = 1, hold = 0) {
  const text = LINES[key] ? say1(key) : key, now = performance.now();
  if (now < talk.until && rank <= talk.rank || !view) return;
  talk = { until: now + 1300 + text.length * 95 + hold, rank, text, n: 0, who, next: now };
  const el = $("say"), span = el.firstElementChild;
  span.textContent = text;
  let x, y, right = false, beside = false;
  if (who === "諾亞") { [x, y] = view.css(view.noah.x + 16, view.noah.y - 70); }
  else if (who === "力力" && view.spots.lili) { [x, y] = view.css(view.spots.lili[0], view.spots.lili[1] - 96); }
  else { const [ex, ey] = view.spots.erdi; beside = view.spots.side <= 118; [x, y] = beside ? view.css(ex + 26 * view.spots.size, Math.min(H + 24, ey - 84 * view.spots.size)) : view.css(ex - 22, ey - 106); }
  const w = el.offsetWidth, h = el.offsetHeight, cw = app.clientWidth;
  let left = beside ? x : x - 26;
  if (!beside && left + w > cw - 8) { left = x - w + 26; right = true; }
  el.style.left = Math.max(8, Math.min(cw - w - 8, left)) + "px";
  el.style.top = (beside ? y - h / 2 : Math.max(60, y - h - 8)) + "px";
  el.classList.toggle("right", right);
  el.classList.toggle("beside", beside);
  el.classList.add("on");
  span.textContent = "";
}
function talking(now) {
  const el = $("say");
  if (!el.classList.contains("on")) return;
  if (talk.n < talk.text.length && now >= talk.next) {
    talk.n++; talk.next = now + 42;
    el.firstElementChild.innerHTML = `${esc(talk.text.slice(0, talk.n))}<span style="opacity:0">${esc(talk.text.slice(talk.n))}</span>`;
    if (/[^\s，。！？…、]/.test(talk.text[talk.n - 1])) sound.voice(talk.who);
  }
  if (now > talk.until) { el.classList.remove("on"); talk.rank = 0; }
}
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;" })[c]);

let toastTimer, news = "";
function toast(html) {
  if (html && (jar?.pendingCards || state === "cards")) { news = html; return; }   // cards first, news after
  const t = $("toast"); t.innerHTML = html; t.classList.add("on"); clearTimeout(toastTimer); toastTimer = setTimeout(() => t.classList.remove("on"), 1900);
}
let hintKey = "";
function hint(text, key = text) { hintKey = text ? key : ""; if (text) $("hint").textContent = text; $("hint").classList.toggle("on", !!text); }
function once(key) { const h = save().hints; if (h[key]) return false; h[key] = 1; return true; }

// ---- screens ----

const SCREENS = { title: "s-title", cards: "s-cards", pause: "s-pause", end: "s-end", shop: "s-shop", book: "s-book", board: "s-board" };
function go(to) {
  state = to;
  app.dataset.state = to;
  for (const [k, id] of Object.entries(SCREENS)) $(id).classList.toggle("on", k === to);
  if (to !== "play") hint("");
}

function questRows(list, now) {
  return list.map(q => {
    const have = now ? questNow(q, now) : q.have, goal = questGoal(q), done = have >= goal;
    return `<div class="quest${done ? " done" : ""}"><span>${esc(questText(q))}</span><small>${done ? "完成 " : ""}+${questPrize(q)}${fit("gem", 16)}</small><div class="bar"><i style="transform:scaleX(${have / goal})"></i></div></div>`;
  }).join("");
}

function titleText() {
  const d = save(), today = dayKey(), r = d.run, can = SHOP.some(w => (d.up[w.id] ?? 0) < w.cost.length && d.gems >= w.cost[d.up[w.id] ?? 0]);
  $("t-info").innerHTML = d.plays ? `<b>${RANKS[rankOf(d.best)][1]}</b>　最高 ${num(d.best)}` : "一樣的糖碰在一起就會合體。<br>一路合到二弟為止。";
  $("b-resume").hidden = !r; $("b-resume").style.display = r ? "" : "none";
  $("b-resume").textContent = r ? `繼續上一罐　${num(r.score)} 分` : "";
  $("b-play").textContent = r ? "開新的一罐" : "開始";
  $("b-play").classList.toggle("big", true);
  $("b-daily").classList.toggle("new", d.daily.day !== today && d.plays > 0);
  $("b-shop").classList.toggle("new", can);
}
function showTitle() {
  go("title");
  $("say").classList.remove("on"); talk.until = 0;
  titleText();
  view.titleTo = 1;
  jar = new Jar({ seed: Date.now() });
  jar.watchRim = () => {};
  jar.demo = 0;
  // everyone is in it already
  [11, 8, 10, 9, 7, 6, 4, 5, 8, 6, 5, 7, 3, 4, 2, 5, 1, 3, 2, 1].forEach((lv, i) => { const b = jar.add("candy", lv, 40 + (i * 83) % 156, -40 - i * 46); b.vy = 260; b.a = (i % 5 - 2) * .22; });
  for (let i = 0; i < 260; i++) jar.advance(1 / 60);
  jar.events.length = 0; jar.demo = 1.2;
  view.attach(jar);
  view.layout(app.clientWidth, app.clientHeight, view.dpr || 1, $("hud").offsetHeight + 4, true);
  if (booted) place();
  chips();
}

// The jar behind the title fills itself.
function demo(dt) {
  jar.demo -= dt;
  jar.pendingCards = 0; jar.toRogue = 99;
  if (jar.demo <= 0 && jar.canDrop()) {
    const n = jar.balls.length;
    jar.demo = 1.7;
    jar.x = 24 + Math.random() * (W - 48);
    const twin = jar.balls.filter(b => b.lv === jar.held);
    if (twin.length && Math.random() < .5) jar.x = twin[0].x;
    if (n > 26 || jar.fill > .86) jar.balls.slice().sort((a, b) => a.lv - b.lv).slice(0, 16).forEach((b, i) => jar.later(i * .07, "carrot", b.id));
    jar.drop();
  }
}

function start(how = "normal") {
  news = "";
  sound.unlock(); sound.ui();
  const d = save();
  mode = how === "resume" ? (d.run.daily ? "daily" : "normal") : how;
  if (state === "title" || state === "end") for (const b of jar.balls) view.burst(b.x, b.y, 5, [[1, .85, .92], [1, 1, 1], [1, .8, .4]], { v1: 160 });
  if (how === "resume") jar = Jar.load(d.run);
  else jar = new Jar(mode === "daily" ? { seed: dayKey() * 31 + 7, daily: true } : { seed: Math.random() * 2 ** 31, mods: modsOf(d.up) });
  jar.seenAt = d.best;
  const keep = view.bits.slice();
  view.attach(jar);
  view.bits.push(...keep);
  view.seen = { 1: 1 };
  if (how === "resume") for (let i = 1; i <= TOP; i++) if (i <= 5 || jar.made[i]) view.strip[i] = view.t - 9;
  view.titleTo = 0;
  shownScore = jar.score; slow = 1; cardWait = 0; hold = 0; idle = 0; queued = 0;
  view.aimLine = null;
  $("b-reroll").style.display = "none";
  go("play");
  view.layout(app.clientWidth, app.clientHeight, view.dpr, $("hud").offsetHeight + 4);
  hud(true); place();
  busyUntil = performance.now() + 260;
  setTimeout(() => { if (state === "play") say(d.plays ? (Math.random() < .5 ? "again" : "start") : "把朕的罐子裝滿。不准灑出來。"); }, 700);
  if (!d.hints.drop) hint(matchMedia("(pointer: coarse)").matches ? "左右滑動瞄準，放開丟下" : "移動滑鼠瞄準，點一下丟下", "drop");
}

// ---- hud ----

let hudWas = {};
function hud(all) {
  if (all) hudWas = {};
  const set = (k, v, f) => { if (hudWas[k] !== v) { hudWas[k] = v; f(v); } };
  const best = mode === "daily" ? (save().daily.day === dayKey() ? save().daily.best : 0) : save().best;
  shownScore += (jar.score - shownScore) * .22;
  if (Math.abs(jar.score - shownScore) < 3) shownScore = jar.score;
  set("score", Math.round(shownScore / 5) * 5, v => { $("score").textContent = num(v); });
  set("best", best && jar.score > best ? "新紀錄！" : best ? `${mode === "daily" ? "今日" : "最高"} ${num(best)}` : mode === "daily" ? "每日一罐" : "", v => { $("best").textContent = v; });
  set("lv", jar.level, v => { $("lv").textContent = `${v} 級`; });
  set("xp", Math.min(1, jar.pendingCards ? 1 : jar.xp / jar.need()).toFixed(3), v => { $("xp").style.transform = `scaleX(${v})`; });
  set("gems", jar.gems, v => { $("gems").textContent = v; });
  set("charge", Math.floor(jar.charge), v => {
    $("dial").style.strokeDasharray = `${v} 100`;
    $("b-blade").classList.toggle("ready", v >= 100); $("b-blade").classList.toggle("off", v < 100);
  });
  set("cutting", jar.cuts, v => { $("blade-t").textContent = v ? "收刀" : "閻魔刀"; });
  set("toss", jar.discards, v => { $("toss-n").textContent = v; $("b-toss").classList.toggle("off", !v); });
}

// ---- events of the jar: who speaks, what sounds, what is written down ----

function heard(e) {
  const d = save();
  switch (e.type) {
    case "drop": sound.drop(); idle = 0; if (hintKey === "drop") { hint(""); once("drop"); } view.seen[jar.held] = 1; for (const q of jar.queue.slice(0, 2)) view.seen[q] = 1; keepRun(); break;
    case "land": sound.land(e.v, e.r); break;
    case "merge":
      sound.merge(e.lv, e.combo, e.crit); lastMerge = view.t;
      if (e.echo) sound.echo();
      if (e.crit || e.lv >= 7) navigator.vibrate?.(e.lv >= 9 ? 40 : 18);
      if (hintKey === "merge") hint("");
      if (!d.seen.includes(e.lv)) { d.seen.push(e.lv); if (e.lv > 5) toast(`${fit(`m${e.lv}`, 30)}<span>圖鑑新增　${NAMES[e.lv]}</span>`); }
      if (e.first && e.lv >= 9) say(["noah", "lili", "erdi"][e.lv - 9], "二弟", 3);
      else if (e.combo === 5) say("combo");
      else if (jar.merges === 1) say("first");
      break;
    case "wild": sound.wild(); break;
    case "gift": toast(`${fit("ww", 28)}<span>彩虹糖！丟到誰，誰就升級</span>`); break;
    case "fever": sound.fever(); say("fever", "二弟", 2); break;
    case "level": sound.level(); cardWait = view.t; break;
    case "discard": sound.discard(); say("toss", "諾亞", 2); break;
    case "alarm": if (once("rogue")) say("rogueHint", "二弟", 4, 1500); else if (Math.random() < .55) say("rogue", "二弟", 1); break;
    case "sneak": sound.sneak(); break;
    case "rogue-out": sound.rogueOut(); if (Math.random() < .3) say("out"); break;
    case "strike": sound.strike(); break;
    case "carrot-hit": sound.carrot(); break;
    case "nova": if (e.swept.length) sound.nova(); break;
    case "eat": sound.eat(); if (Math.random() < .5) say("eat", "力力"); break;
    case "quake": sound.quake(); break;
    case "blade-ready": sound.bladeReady(); if (once("blade")) say("bladeHint", "二弟", 4, 2500); else say("blade"); break;
    case "draw": sound.draw(); hint(jar.cuts > 1 ? `按住劃過罐子，可以斬 ${jar.cuts} 刀` : "按住，劃過罐子", "cut"); break;
    case "sheathe": hint(""); break;
    case "slash": sound.slash(); navigator.vibrate?.(60); if (e.left) hint(`還有 ${e.left} 刀`, "cut"); else { hint(""); if (e.cut.length > 3) setTimeout(() => say("slash"), 350); } break;
    case "supernova": hold = view.t + 2.2; sound.supernova(); setTimeout(() => sound.shatter(), 180); say("nova", "二弟", 4); navigator.vibrate?.([80, 40, 160]); break;
    case "rescue": hold = view.t + 1.6; sound.rescue(); setTimeout(() => say("saved", "二弟", 3), 1500); break;
    case "dead": died(); break;
  }
}

function keepRun() { const d = save(); if (!jar.dead) { d.run = jar.save(); if (jar.drops % 4 === 0) store.save(false); } }

// ---- cards ----

let offer = [], cardsAt = 0;
function showCards(fresh = true) {
  offer = jar.offer();
  go("cards");
  cardsAt = performance.now();
  view.aimLine = null;
  view.pops = view.pops.filter(p => p.tag !== "level");
  $("cards-t").textContent = jar.level ? `${jar.level} 級　${fresh ? say1("level") : "換這三張"}` : "見面禮　先挑一張";
  $("cards").innerHTML = offer.map((id, i) => {
    const c = CARDS[id], n = c.once ? 1 : jar.has(id) + 1;
    return `<button class="card ${c.rarity}" data-i="${i}"><span class="rar">${RARITY[c.rarity].name}</span><span class="pic">${fit("c_" + id, app.clientWidth > 640 ? 96 : 72)}</span><b>${esc(c.name).replace("不喜歡", "不喜歡\u200b")}</b><p>${esc(c.text(n))}</p><span class="pips">${c.once || c.max < 2 ? "" : Array.from({ length: c.max }, (_, k) => `<i class="${k < n ? "on" : ""}"></i>`).join("")}</span></button>`;
  }).join("");
  $("b-reroll").style.display = jar.rerolls > 0 ? "" : "none";
  $("b-reroll").textContent = `重抽（剩 ${jar.rerolls} 次）`;
  offer.forEach((_, i) => setTimeout(() => sound.flip(i), 60 + i * 85));
}
function choose(i) {
  if (state !== "cards" || performance.now() - cardsAt < 320 || !offer[i]) return;   // a finger may still be dropping sweets
  const id = offer[i], d = save();
  offer = [];
  [...$("cards").children].forEach((c, k) => c.classList.add(k === i ? "got" : "lost"));
  sound.card(CARDS[id].rarity);
  if (!d.met.includes(id)) d.met.push(id);
  setTimeout(() => {
    jar.take(id);
    if (jar.pendingCards) return showCards();
    go("play");
    if (news) { toast(news); news = ""; }
    busyUntil = performance.now() + 180;
    view.layout(app.clientWidth, app.clientHeight, view.dpr, $("hud").offsetHeight + 4);
    hud(true);
  }, 300);
}

// ---- the end of a jar ----

function died() {
  sound.dead(); navigator.vibrate?.([120, 60, 120]);
  slow = .22;
  view.aimLine = null;
  hint("");
  save().run = null;
  say("dead", "二弟", 9);
  setTimeout(finish, 1500);
}
function finish() {
  const d = save(), old = mode === "daily" ? (d.daily.day === dayKey() ? d.daily.best : 0) : d.best, s = jar.score, record = s > old && old > 0 || s > 0 && !d.plays;
  const rankWas = rankOf(d.best), before = d.quests.map(q => ({ ...q })), done = settle(d, jar);
  let gems = gemsFor(jar, mode === "daily" ? {} : d.up);
  d.plays++;
  d.best = Math.max(d.best, s);
  if (mode === "daily") {
    const today = dayKey();
    if (d.daily.day !== today) { d.daily = { day: today, best: 0, streak: d.daily.day === yesterday() ? d.daily.streak + 1 : 1 }; gems += 50; }
    d.daily.best = Math.max(d.daily.best, s);
  }
  // written down at once, so that a jar is not lost to a closed page; the name can still be changed below
  const entry = { s, t: Date.now(), l: jar.level, b: jar.made.reduce((m, n, i) => n && i <= TOP ? i : m, 1), d: mode === "daily" ? 1 : 0, n: d.name || NO_NAME };
  const listed = enter(d.board, entry);
  d.board = listed.board;
  const prize = done.reduce((a, q) => a + questPrize(q), 0);
  d.gems += gems + prize;
  d.run = null;
  store.save();
  // the page
  const rank = rankOf(d.best), next = RANKS[rank + 1], top = jar.made.reduce((m, n, i) => n && i <= TOP ? i : m, 1);
  signUp(entry, listed.place);
  $("e-title").textContent = record ? "新紀錄！" : mode === "daily" ? "今日的一罐" : "罐子滿了";
  $("e-diff").textContent = record ? (old ? `比之前多 ${num(s - old)} 分` : "第一罐就有模有樣") : old - s < old * .3 ? `只差 ${num(old - s)} 分就破紀錄` : `最高 ${num(old)}`;
  $("e-rank").textContent = rank > rankWas ? `升為「${RANKS[rank][1]}」！` : `稱號　${RANKS[rank][1]}`;
  $("e-next").textContent = next ? `再 ${num(next[0] - d.best)} 分成為「${next[1]}」` : "最高稱號，朕認可你了";
  $("e-stats").innerHTML = [["最高連鎖", jar.bestCombo], ["最大的糖", fit(`m${top}`, 28)], ["趕走刁民", jar.popped], ["等級", jar.level]].map(([a, b]) => `<div><dt>${a}</dt><dd>${b}</dd></div>`).join("");
  $("e-quests").innerHTML = questRows(before, jar);
  $("e-gems").textContent = "+0"; $("e-total").textContent = [prize ? `含任務 +${prize}` : "", mode === "daily" && d.daily.streak > 1 ? `連續 ${d.daily.streak} 天` : ""].filter(Boolean).join("　");
  const can = SHOP.some(w => (d.up[w.id] ?? 0) < w.cost.length && d.gems >= w.cost[d.up[w.id] ?? 0]);
  $("e-shop").classList.toggle("new", can);
  $("e-bar").style.transform = "scaleX(0)";
  go("end");
  $("s-end").querySelector(".scroll").scrollTop = 0;
  if (record) { sound.record(); say("record", "二弟", 9); }
  const t0 = performance.now(), from = RANKS[rank][0], span = next ? next[0] - from : 1;
  const run = () => {
    const t = Math.min(1, (performance.now() - t0) / 1100), k = 1 - (1 - t) ** 3;
    $("e-score").textContent = num(Math.round(s * k / 5) * 5);
    $("e-gems").textContent = `+${num((gems + prize) * k)}`;
    if (t < 1 && state === "end") { if (Math.random() < .5) sound.tick(); requestAnimationFrame(run); }
  };
  run();
  setTimeout(() => { $("e-bar").style.transform = `scaleX(${next ? Math.min(1, (d.best - from) / span) : 1})`; }, 250);
  busyUntil = performance.now() + 350;
}

// ---- the board ----

const boardRows = mine => {
  const l = save().board;
  return l.length ? l.map((r, i) => `<li class="${i < 3 ? `top${i + 1}` : ""}${r.t === mine ? " mine" : ""}"><b>${i + 1}</b><span><strong>${esc(r.n)}</strong><small>${new Date(r.t).toLocaleDateString("zh-TW", { month: "numeric", day: "numeric" })}　${r.l} 級　${NAMES[r.b] ?? NAMES[1]}${r.d ? "　每日" : ""}</small></span><b>${num(r.s)}</b></li>`).join("") : "<li class=\"empty\">還沒有紀錄，第一名等你來拿</li>";
};
function signUp(entry, place) {
  const d = save(), box = $("e-board");
  if (!place) { const last = d.board[d.board.length - 1]; box.innerHTML = last ? `<p class="near">再 ${num(last.s - entry.s + 1)} 分就能登上排行榜</p>` : ""; return; }
  box.innerHTML = `<form id="e-form"><label for="e-name">排行榜第 <b>${place}</b> 名！登記名字</label><div><input id="e-name" type="text" maxlength="${NAME_MAX * 2}" placeholder="想叫什麼都可以" autocomplete="off" enterkeyhint="done"><button class="btn mint small">登記</button></div></form>`;
  $("e-name").value = d.name || (host?.name ? cleanName(host.name, "") : "");
  $("e-form").addEventListener("submit", e => {
    e.preventDefault();
    const n = cleanName($("e-name").value);
    d.name = n === NO_NAME ? "" : n;
    d.board = rename(d.board, entry.t, n);
    store.save();
    sound.unlock(); sound.buy();
    $("e-name").blur();
    box.innerHTML = `<ol class="board">${boardRows(entry.t)}</ol>`;
  });
}
function showBoard() { go("board"); $("board").innerHTML = boardRows(); $("s-board").querySelector(".scroll").scrollTop = 0; }

// ---- shop, collection, pause ----

let shopFrom = "title";
function showShop(from) {
  shopFrom = from; go("shop");
  const d = save();
  $("shop-gems").textContent = num(d.gems);
  $("shop").innerHTML = SHOP.map(w => {
    const n = d.up[w.id] ?? 0, full = n >= w.cost.length, c = w.cost[n];
    return `<div class="ware"><span>${fit(w.icon, w.icon === "gem_l" ? 46 : 58)}</span><b>${w.name}</b><p>${w.text(Math.min(n + 1, w.cost.length))}</p><button class="btn ${full ? "cream" : "gold"} small" data-id="${w.id}" ${full || d.gems < c ? "disabled" : ""} aria-label="${w.name}">${full ? "滿級" : fit("gem", 18) + c}</button><span class="pips">${w.cost.map((_, k) => `<i class="${k < n ? "on" : ""}"></i>`).join("")}</span></div>`;
  }).join("");
}
function buy(id) {
  const d = save(), w = SHOP.find(o => o.id === id), n = d.up[id] ?? 0, c = w.cost[n];
  if (c == null || d.gems < c) return sound.nope();
  d.gems -= c; d.up[id] = n + 1;
  store.save(); sound.buy();
  const at = $("shop").scrollTop; showShop(shopFrom); $("shop").scrollTop = at;
}
function showBook() {
  const d = save();
  go("book");
  $("book-quests").innerHTML = questRows(d.quests);
  $("book-sweets").innerHTML = NAMES.slice(1).map((n, i) => { const l = i + 1, ok = d.seen.includes(l) || l <= 5 && d.plays; return `<div class="${ok ? "" : "none"}">${fit(`w${l}`, 34 + l * 3.2)}<span>${ok ? n : "？？？"}</span></div>`; }).join("");
  $("book-cards").innerHTML = Object.entries(CARDS).map(([id, c]) => { const ok = d.met.includes(id); return `<div class="${ok ? "" : "none"}">${fit("c_" + id, 56)}<span>${ok ? esc(c.name) : "？？？"}</span></div>`; }).join("");
  $("s-book").querySelector(".scroll").scrollTop = 0;
}
function pause() {
  if (state !== "play" || jar.dead) return;
  if (jar.cuts) jar.sheathe();
  view.aimLine = null;
  go("pause");
  const own = Object.keys(jar.cards);
  $("owned").innerHTML = own.length ? own.map(id => `<div>${fit("c_" + id, 46)}<b>${esc(CARDS[id].name)}${CARDS[id].max > 1 ? `　${jar.cards[id]}/${CARDS[id].max}` : ""}</b><p>${esc(CARDS[id].text(jar.cards[id]))}</p></div>`).join("") : "<p style=\"text-align:center\">還沒有技能卡。合成糖果升級就能挑。</p>";
  $("p-quests").innerHTML = questRows(save().quests, jar);
  $("p-again").textContent = "重新開始"; delete $("p-again").dataset.sure;
  chips();
  keepRun(); store.save(false);
}
function resume() { if (state !== "pause") return; go("play"); busyUntil = performance.now() + 150; sound.ui(); }
function chips() {
  for (const [a, k] of [["b-music", "music"], ["p-music", "music"], ["b-fx", "fx"], ["p-fx", "fx"]]) $(a).setAttribute("aria-pressed", save()[k]);
  sound.setMusic(save().music); sound.setFx(save().fx);
}
function flip(k) { save()[k] = !save()[k]; store.save(false); sound.unlock(); chips(); sound.ui(); }

// ---- hands ----

let finger = null, queued = 0, from = null;
const keys = {};
function tryDrop() {
  if (state !== "play" || performance.now() < busyUntil || jar.cuts) return;
  if (jar.canDrop()) jar.drop(); else if (!jar.pendingCards) queued = performance.now();   // a little early: it goes as soon as it can
}
function aimAt(e) { const [x] = view.art(e.clientX - stage.getBoundingClientRect().left, 0); jar.aim(x); }
const spot = e => { const r = stage.getBoundingClientRect(); return view.art(e.clientX - r.left, e.clientY - r.top); };

stage.addEventListener("pointerdown", e => {
  sound?.unlock();
  if (state !== "play" || finger !== null || e.button) return;
  finger = e.pointerId;
  try { stage.setPointerCapture(finger); } catch { /* a pointer that is already gone */ }
  if (jar.cuts) { from = spot(e); return; }
  aimAt(e);
});
stage.addEventListener("pointermove", e => {
  if (state !== "play" || finger !== null && e.pointerId !== finger) return;
  if (jar.cuts) { if (from) { const p = spot(e); view.aimLine = Math.hypot(p[0] - from[0], p[1] - from[1]) > 12 ? [...from, ...p] : null; } return; }
  if (finger === null && e.pointerType !== "mouse") return;
  aimAt(e);
});
const up = e => {
  if (e.pointerId !== finger) return;
  finger = null;
  if (state !== "play") { from = null; return; }
  if (jar.cuts) { if (view.aimLine) strike(); from = null; return; }
  if (e.type === "pointerup") { aimAt(e); tryDrop(); }
};
stage.addEventListener("pointerup", up);
stage.addEventListener("pointercancel", up);
stage.addEventListener("contextmenu", e => e.preventDefault());
for (const t of ["pointerup", "touchend", "click"]) addEventListener(t, () => sound?.unlock(), true);   // iOS lets sound start only when a finger lifts

function strike() {
  const l = view.aimLine;
  view.aimLine = null;
  if (!jar.slash(...l)) { sound.nope(); hint("這一刀沒碰到糖。再劃一次", "cut"); return; }
  if (!jar.cuts) busyUntil = performance.now() + 260;
}
function blade() {
  if (state !== "play") return;
  if (jar.cuts) { jar.sheathe(); view.aimLine = null; return; }
  if (!jar.draw()) { sound.nope(); if (jar.charge < 100 && !jar.pendingCards) toast(`<span>閻魔刀充能 ${Math.floor(jar.charge)}%，多合成就會滿</span>`); }
}
function toss() { if (state === "play" && !jar.discard()) sound.nope(); }

addEventListener("keydown", e => {
  if (e.target instanceof HTMLInputElement) { if (e.key === "Escape") e.target.blur(); return; }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  sound?.unlock();
  if (state === "cards" && "123".includes(k) && k) { choose(+k - 1); return; }
  if (k === "Escape" || k === "p") { if (state === "play") { if (jar.cuts) blade(); else pause(); } else if (state === "pause") resume(); else if (state === "shop") $("shop-back").click(); else if (state === "book") $("book-back").click(); else if (state === "board") $("board-back").click(); else if (state === "title" && k === "Escape") leave(); return; }
  if (state !== "play") return;
  keys[k] = 1;
  if (jar.cuts) {
    const l = view.aimLine ?? [0, H * .5, W, H * .5], m = 9;
    if (k === "ArrowUp") view.aimLine = [l[0], l[1] - m, l[2], l[3] - m]; else if (k === "ArrowDown") view.aimLine = [l[0], l[1] + m, l[2], l[3] + m];
    else if (k === "ArrowLeft") view.aimLine = [l[0], l[1] + m, l[2], l[3] - m]; else if (k === "ArrowRight") view.aimLine = [l[0], l[1] - m, l[2], l[3] + m];
    else if ((k === " " || k === "Enter") && view.aimLine) strike(); else if (k === "c") blade();
    if (/^Arrow| |Enter/.test(k)) e.preventDefault();
    return;
  }
  if ((k === " " || k === "ArrowDown" || k === "s") && !e.repeat) { tryDrop(); e.preventDefault(); }
  if (k === "x") toss();
  if (k === "c") blade();
  if (k.startsWith("Arrow")) e.preventDefault();
});
addEventListener("keyup", e => { delete keys[e.key.length === 1 ? e.key.toLowerCase() : e.key]; });
addEventListener("blur", () => { for (const k in keys) delete keys[k]; });

const on = (id, f) => $(id).addEventListener("click", e => { if (performance.now() < busyUntil && state === "end") return; sound.unlock(); f(e); });
on("b-play", () => start()); on("b-resume", () => start("resume")); on("b-daily", () => start("daily"));
on("b-shop", () => { sound.ui(); showShop("title"); }); on("b-book", () => { sound.ui(); showBook(); });
on("b-board", () => { sound.ui(); showBoard(); }); on("board-back", () => { sound.ui(); showTitle(); });
on("b-plaza", leave);
on("b-music", () => flip("music")); on("p-music", () => flip("music")); on("b-fx", () => flip("fx")); on("p-fx", () => flip("fx"));
on("b-pause", () => { sound.ui(); pause(); }); on("p-go", resume);
on("p-again", e => { const b = e.currentTarget; if (b.dataset.sure) start(mode); else { b.dataset.sure = 1; b.textContent = "真的要重來？"; sound.ui(); } });
on("p-home", () => { sound.ui(); keepRun(); store.save(); showTitle(); });
on("b-blade", blade); on("b-toss", toss);
on("e-again", () => start(mode)); on("e-home", () => { sound.ui(); showTitle(); }); on("e-shop", () => { sound.ui(); showShop("end"); });
on("shop-back", () => { sound.ui(); if (shopFrom === "end") { go("end"); $("e-shop").classList.remove("new"); } else showTitle(); });
on("book-back", () => { sound.ui(); showTitle(); });
on("b-reroll", () => { if (jar.rerolls > 0 && offer.length) { jar.rerolls--; sound.ui(); showCards(false); } });
$("cards").addEventListener("click", e => { const c = e.target.closest(".card"); if (c) choose(+c.dataset.i); });
$("shop").addEventListener("click", e => { const b = e.target.closest("button[data-id]"); if (b) buy(b.dataset.id); });
document.addEventListener("visibilitychange", () => {
  if (document.hidden) { if (state === "play") pause(); store.save(false); sound?.sleep(true); } else { sound?.sleep(false); last = performance.now(); }
});
addEventListener("pagehide", () => { if (state === "play" || state === "cards" || state === "pause") keepRun(); store.save(false); });

function leave() { if (!host) return; store.save(false); sound?.sleep(true); host.leave(); }

// ---- the clock ----

let last = 0;
// Fewer pixels where the pictures come too slowly, and all of them back where that did not help
// (a phone saving its battery shows 30 pictures a second whatever they cost).
const pace = { avg: .016, late: 0, trial: null, done: false };
function watchPace(dt) {
  if (state !== "play" || dt >= .05 || pace.done) return;
  pace.avg += (dt - pace.avg) * .02;
  if (pace.trial) {
    if (++pace.trial.n < 200) return;
    if (pace.avg > pace.trial.was * .85) { sharp = pace.trial.sharp; pace.done = true; resize(); }
    pace.trial = null; pace.late = 0;
    return;
  }
  if (pace.avg < .0225) { pace.late = 0; return; }
  if (++pace.late > 150) { pace.trial = { was: pace.avg, sharp, n: 0 }; sharp *= .75; pace.done = sharp < .5; resize(); }
}
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, Math.max(0, (now - last) / 1000));
  watchPace(dt);
  last = now;
  step(dt, now);
  view.draw({ talking: $("say").classList.contains("on"), hud: state === "play" || state === "cards" || state === "pause" });
}
export function step(dt, now) {
  const live = state === "play" || state === "title" || state === "end" || state === "shop" && shopFrom === "title" || state === "book" || state === "board";
  if (state === "play" && !jar.dead) {
    const d = (keys.ArrowRight || keys.d ? 1 : 0) - (keys.ArrowLeft || keys.a ? 1 : 0);
    if (d && !jar.cuts) { keys.v = Math.min(330, (keys.v ?? 110) + 620 * dt); jar.aim(jar.x + d * keys.v * dt); } else keys.v = 110;
    if (queued && now - queued < 420) { if (jar.canDrop()) { queued = 0; jar.drop(); } } else queued = 0;
    idle += dt; played += dt;
    if (idle > 14) { idle = 0; say("idle"); }
    if (played > restAt) { restAt += 45 * 60; say("rest", "力力", 5, 2500); }
    if (hintKey === "" && jar.drops >= 5 && !jar.merges && once("merge")) hint("一樣的糖碰在一起就會合體", "merge");
  }
  if (live) {
    if (view.stop > 0) view.stop -= dt;
    else if (!jar.cuts) {
      if (state !== "play" && !jar.dead) demo(dt);
      jar.advance(dt * slow);
    }
  }
  if (jar.dead && slow < 1) slow = Math.min(1, slow + dt * .4);
  const list = jar.events.splice(0);
  const inGame = state === "play" || state === "cards";
  view.quiet = !inGame;                                              // the jar behind the title plays without numbers
  for (const e of list) { if (inGame || ["land", "merge", "carrot-hit"].includes(e.type)) view.event(e, jar); if (inGame) heard(e); }
  view.title += (view.titleTo - view.title) * (1 - Math.exp(-dt * 6));
  if (Math.abs(view.titleTo - view.title) < .004) view.title = view.titleTo;
  view.update(dt, live);
  if (state === "play") {
    hud();
    const danger = jar.over / 2.2;
    if (danger > .12) { if (now - (step.beat ?? 0) > 620 - danger * 300) { step.beat = now; sound.heart(danger); } if (danger > .2 && !step.warned) { step.warned = 1; say(once("danger") ? "dangerHint" : "danger", "二弟", 3); } } else if (danger === 0) step.warned = 0;
    // the cards wait until the chain has run out, so a good moment is never cut short
    if (jar.pendingCards && !jar.dead && !jar.cuts && view.t > hold && view.t - cardWait > .55 && (view.t - lastMerge > .5 || view.t - cardWait > 2.4) && !jar.todo?.length) showCards();
  }
  const m = sound.mood;
  m.quiet = state === "cards" || state === "pause" || state === "end" || state === "shop" || state === "book" || state === "board";
  m.fever = state === "play" && jar.fever; m.danger = state === "play" ? Math.min(1, jar.over / 2.2) : 0;
  m.heat = state === "play" || state === "cards" ? Math.min(1, .1 + jar.level * .055 + jar.combo * .07) : .2;
  talking(now);
}

// ---- first ----

// files: atlas and scene are images, atlasUrl their address for the page's own sprites, meta the atlas's index, shatter the sound's bytes
async function boot(files) {
  meta = files.meta;
  document.documentElement.style.setProperty("--atlas", `url("${files.atlasUrl}")`);
  meta.w = files.atlas.width; meta.h = files.atlas.height;
  sound = new Sound(files.shatter);
  gfx = new Gfx(stage, files.atlas, files.meta, files.scene);
  view = new View(gfx);
  const words = () => gfx.letters('"Jar","Chiron GoRound TC","PingFang TC",sans-serif', ["連鎖", "爆擊", "升級！", "糖分爆發", "超新星", "總有刁民想害朕！"]);
  words(); gfx.onrestore = words;
  view.titleTo = 1;
  jar = new Jar(); view.jar = jar;
  showTitle();
  resize();
  booted = true;
  new ResizeObserver(resize).observe(app);
  addEventListener("orientationchange", () => setTimeout(resize, 250));
  for (let i = 0; i < 60; i++) step(1 / 30, 0);
  $("wait").classList.add("gone");
  setTimeout(() => $("wait").remove(), 500);
  last = performance.now();
  requestAnimationFrame(frame);
  if (host) { $("b-plaza").hidden = false; host.ready(); }
  store.connect(() => { if (state === "title") { titleText(); place(); } chips(); });
  // a new version of the page must not cost anyone their jar
  globalThis.claude?.hot?.snapshot?.(() => { if (["play", "cards", "pause"].includes(state)) { keepRun(); store.save(false); } return { at: Date.now() }; });
}

// For the tests only: everything they may want to look at.
globalThis.__game = { get jar() { return jar; }, get state() { return state; }, get view() { return view; }, get sound() { return sound; }, store, start, step, choose, showCards, showShop, showBook, pause, resume, finish, get offer() { return offer; }, go, blade, toss, resize };
export { boot };
