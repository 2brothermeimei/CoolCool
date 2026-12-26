// 朕的糖果罐
// All the sound: a music box tune that follows the game, and effects tuned to the
// chord that is playing, so a chain of merges always climbs in key. Everything is
// synthesised; only the breaking of space is a recording (enma_shatter.wav, from 次元斬絕).

const A4 = 440;
const hz = n => A4 * 2 ** ((n - 69) / 12);
const N = { C: 0, "C#": 1, D: 2, "D#": 3, E: 4, F: 5, "F#": 6, G: 7, "G#": 8, A: 9, "A#": 10, B: 11 };
const note = s => { const m = /^([A-G]#?)(\d)$/.exec(s); return N[m[1]] + 12 * (+m[2] + 1); };

// Sixteen bars on the "royal road" (IV V iii vi): what else for 朕.
const CHORDS = [
  ["F2", "F3 A3 C4 E4"], ["G2", "F3 G3 B3 D4"], ["E2", "E3 G3 B3 D4"], ["A2", "E3 G3 A3 C4"],
  ["D2", "F3 A3 C4 D4"], ["G2", "F3 G3 B3 D4"], ["C2", "E3 G3 B3 C4"], ["C2", "E3 G3 A#3 C4"],
  ["F2", "F3 A3 C4 E4"], ["G2", "F3 G3 B3 D4"], ["E2", "E3 G3 B3 D4"], ["A2", "E3 G3 A3 C4"],
  ["D2", "F3 A3 C4 D4"], ["E2", "E3 G#3 B3 D4"], ["A2", "E3 G3 A3 C4"], ["C2", "E3 G3 A#3 D4"],
].map(([b, c]) => ({ bass: note(b), tones: c.split(" ").map(note) }));

// The tune in eighths: a note rings until the next one, "." is a rest.
const TUNE = [
  "E5 - D5 C5 D5 - E5 -", "D5 - C5 B4 C5 - D5 -", "B4 - C5 D5 E5 - G5 -", "E5 - - - C5 - . .",
  "F5 - E5 D5 E5 - F5 -", "G5 - F5 E5 D5 - B4 -", "C5 - - E5 G5 - E5 -", "C5 - - - . . C5 D5",
  "A5 - G5 F5 G5 - A5 -", "B5 - A5 G5 A5 - G5 -", "G5 - E5 D5 E5 - G5 -", "A5 - - - E5 - C5 -",
  "F5 - E5 D5 F5 - A5 -", "G#5 - F5 E5 D5 - B4 -", "C5 - E5 A5 G5 - E5 -", "D5 - F5 - E5 - C5 D5",
].map(b => b.split(" ").map((s, i, l) => s === "-" || s === "." ? null : [note(s), 1 + (l.slice(i + 1).findIndex(x => x !== "-") + 1 || l.length - i) - 1]));

export class Sound {
  // shatter: the bytes of the recording
  constructor(shatter) {
    this.shatterBytes = shatter;
    this.musicOn = this.fxOn = true;
    this.mood = { heat: 0, fever: false, danger: 0, quiet: true };   // set by the game every frame
    this.step = 0;
    this.last = {};
  }

  // Browsers allow sound only after a touch or a key.
  unlock() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      try { this.build(new AC({ latencyHint: "interactive" })); } catch { return; }
    }
    if (this.ctx.state !== "running") this.ctx.resume?.().catch(() => {});
  }
  sleep(on) { if (this.ctx) (on ? this.ctx.suspend() : this.ctx.resume())?.catch?.(() => {}); }

  build(ctx) {
    this.ctx = ctx;
    const g = (v, to) => { const n = ctx.createGain(); n.gain.value = v; n.connect(to); return n; };
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -16; comp.ratio.value = 5; comp.attack.value = .004; comp.release.value = .16;
    comp.connect(ctx.destination);
    this.master = g(.9, comp);
    this.low = ctx.createBiquadFilter(); this.low.type = "lowpass"; this.low.frequency.value = 900; this.low.Q.value = .3;
    this.low.connect(this.master);
    this.loud = 2;                                                          // as loud as the music of 一百層月餅塔
    this.music = g(this.musicOn ? this.loud : 0, this.low);
    this.fx = g(this.fxOn ? 1 : 0, this.master);
    // a small soft room
    const len = ctx.sampleRate * 1.7 | 0, ir = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < len; i++) { y += ((Math.random() * 2 - 1) - y) * (.55 - .4 * i / len); d[i] = y * (1 - i / len) ** 3.2; } }
    const conv = ctx.createConvolver(); conv.buffer = ir;
    const wet = g(.5, this.master); conv.connect(wet);
    this.roomM = g(.26, conv); this.roomF = g(.3, conv);
    this.low.connect(this.roomM); this.fx.connect(this.roomF);
    const nl = ctx.sampleRate, nb = this.noise = ctx.createBuffer(1, nl, ctx.sampleRate), nd = nb.getChannelData(0);
    for (let i = 0; i < nl; i++) nd[i] = Math.random() * 2 - 1;
    this.next = ctx.currentTime + .08;
    this.timer = setInterval(() => this.play(), 30);
    if (this.shatterBytes) ctx.decodeAudioData(this.shatterBytes.slice(0)).then(b => { this.shatterBuf = b; }).catch(() => {});
  }
  setMusic(on) { this.musicOn = on; if (this.music) this.music.gain.setTargetAtTime(on ? this.loud : 0, this.ctx.currentTime, .05); }
  setFx(on) { this.fxOn = on; if (this.fx) this.fx.gain.setTargetAtTime(on ? 1 : 0, this.ctx.currentTime, .02); }

  // ---- voices ----

  tone(f, t, dur, vol, { type = "sine", to, out = this.fx, attack = .003, bend = .06 } = {}) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t);
    if (to) o.frequency.exponentialRampToValueAtTime(Math.max(20, to), t + bend);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g); g.connect(out); o.start(t); o.stop(t + dur + .03);
  }
  // struck metal: a clear note and a short high partial
  bell(n, t, vol, dur = 1.1, out = this.music) {
    const f = hz(n);
    this.tone(f, t, dur, vol, { out });
    if (f < 3600) this.tone(f * 4.02, t, dur * .22, vol * .34, { out });
    this.tone(f * 2, t, dur * .5, vol * .16, { out });
  }
  hiss(t, dur, vol, { type = "bandpass", f = 2000, to, q = .8, out = this.fx, attack = .002 } = {}) {
    const c = this.ctx, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain();
    s.buffer = this.noise; s.loop = true;
    b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, t);
    if (to) b.frequency.exponentialRampToValueAtTime(to, t + dur);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + attack); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    s.connect(b); b.connect(g); g.connect(out); s.start(t, Math.random() * .9); s.stop(t + dur + .03);
  }

  // ---- the tune ----

  play() {
    const c = this.ctx;
    if (c.state !== "running") return;
    if (this.next < c.currentTime - .3) this.next = c.currentTime + .05;     // the tab was asleep
    const m = this.mood;
    this.low.frequency.setTargetAtTime(m.quiet ? 950 : 17000, c.currentTime, .12);
    while (this.next < c.currentTime + .14) {
      const bpm = 104 + (m.fever ? 20 : 0) + m.danger * 10, eighth = 30 / bpm;
      this.bar(this.step, this.next, eighth);
      this.next += eighth;
      if (++this.step === TUNE.length * 8) { this.step = 0; this.round = (this.round ?? 0) + 1; }
    }
  }
  bar(step, at, eighth) {
    const m = this.mood, i = step % 8, b = step >> 3, ch = CHORDS[b], out = this.music;
    const t = at + (i % 2 ? eighth * .14 : 0);                              // a little lilt
    this.chord = ch;
    // the harp under the tune
    const order = [0, 2, 1, 3, 2, 1, 3, 2][i];
    this.tone(hz(ch.tones[order]), t, .5, .052, { type: "triangle", out });
    if (i === 0) for (const n of ch.tones) this.tone(hz(n), t, eighth * 7.4, .013, { type: "triangle", out, attack: .12 });
    // the tune itself
    const v = TUNE[b][i];
    // three rounds, so that it does not wear out: the music box, a soft flute, and both after a rest
    if (v) {
      const round = (this.round ?? 0) % 3, long = v[1] * eighth;
      if (round === 0 || round === 2 && b >= 8) this.bell(v[0] + 12, t, .070, .5 + long, out);
      if (round === 1 || round === 2 && b >= 8) { this.tone(hz(v[0]), t, long + .25, round === 1 ? .085 : .045, { type: "triangle", out, attack: .035 }); this.tone(hz(v[0] + 12), t, long + .1, .018, { out, attack: .05 }); }
      if (round === 1 && i === 0) this.bell(v[0] + 24, t + eighth, .022, .9, out);
    }
    // bass comes in once the jar is on its way
    if (m.heat > .12 && (i === 0 || i === 4 || (i === 7 && b % 2))) this.tone(hz(ch.bass + (i === 4 ? 7 : 0) + 12), t, eighth * 2.4, .15, { type: "triangle", out });
    if (m.heat > .3 || m.fever) {
      if (i % 4 === 0) this.tone(130, t, .16, .22, { to: 46, out, bend: .09 });
      if (i % 4 === 2) this.hiss(t, .09, .05, { f: 1900, q: .7, out });
      if (i % 2) this.hiss(t, .035, .026, { type: "highpass", f: 7500, out });
    }
    if (m.heat > .62 && !m.fever && i % 2 === 0) this.tone(hz(ch.tones[(i / 2 + 1) % 4] + 24), t, .16, .016, { type: "square", out });
    if (m.fever) {
      for (let k = 0; k < 2; k++) this.tone(hz(ch.tones[(step * 2 + k) % 4] + 24), at + k * eighth / 2, .14, .026, { type: "square", out });
      this.hiss(t, .03, .03, { type: "highpass", f: 9000, out });
      if (i % 4 === 2) this.hiss(t, .14, .07, { f: 1500, q: .6, out });
    }
  }

  // The k-th tone of the chord that is playing, climbing from the middle.
  climb(k) {
    const t = (this.chord ?? CHORDS[0]).tones.map(n => n % 12).sort((a, b) => a - b), n = t.length;
    let v = 60 + t[k % n] + 12 * Math.floor(k / n);
    while (v > 97) v -= 12;
    return v;
  }

  // ---- effects ----

  // least: the shortest time between two of the same kind
  can(name, least = 0) {
    if (!this.ctx || !this.fxOn || this.ctx.state !== "running") return 0;
    const t = this.ctx.currentTime;
    if (t - (this.last[name] ?? -1) < least) return 0;
    this.last[name] = t;
    return t + .001;
  }

  drop() { const t = this.can("drop"); if (t) { this.tone(620, t, .09, .10, { to: 330, bend: .07 }); this.hiss(t, .05, .03, { f: 3000 }); } }
  land(v, r) {
    const t = this.can("land", .035);
    if (!t) return;
    const k = Math.min(1, v / 700) * (.4 + r / 60);
    this.tone(210 - r * 1.9, t, .11, .16 * k, { to: 74, bend: .06 });
    this.hiss(t, .045, .05 * k, { type: "lowpass", f: 900 });
  }
  merge(lv, combo, crit) {
    const t = this.can("merge", .02);
    if (!t) return;
    const k = Math.min(combo - 1, 13), n = this.climb(k), big = Math.max(0, lv - 5) / 6, vol = .17 + big * .07;
    // the pop
    this.tone(hz(n) * .5, t, .075, .22, { to: hz(n) * 1.15, bend: .05 });
    this.hiss(t, .03, .06, { f: 2600, q: .6 });
    // the note
    this.bell(n, t + .018, vol, .55 + big * .9, this.fx);
    if (combo > 2) this.bell(n + 12, t + .07, vol * .34, .4, this.fx);
    if (lv >= 6) this.tone(150 - lv * 5, t, .24 + big * .22, .24 + big * .18, { to: 48, bend: .14 });
    if (lv >= 7) [0, 1, 2, 3].forEach(i => this.bell(this.climb(k + i + 1), t + .07 + i * .055, vol * .55, .8, this.fx));
    if (lv >= 9) { [0, 4, 7, 12, 16].forEach((i, j) => this.bell(60 + i, t + .12 + j * .075, .13, 1.6, this.fx)); this.hiss(t + .1, .9, .03, { type: "highpass", f: 6500, attack: .3 }); }
    if (crit) { this.hiss(t, .16, .16, { f: 1100, to: 300, q: .5 }); this.tone(90, t, .3, .34, { to: 40, type: "triangle", bend: .16 }); }
  }
  wild() { const t = this.can("wild"); if (t) [0, 2, 4, 7, 9, 12].forEach((i, j) => this.bell(84 + i, t + j * .035, .07, .4, this.fx)); }
  echo() { const t = this.can("echo"); if (t) { this.bell(91, t, .08, .9, this.fx); this.bell(86, t + .09, .08, .9, this.fx); this.hiss(t, .4, .025, { type: "highpass", f: 6000, attack: .15 }); } }
  fever() { const t = this.can("fever"); if (t) { [0, 4, 7, 12, 16, 19, 24].forEach((i, j) => { this.bell(72 + i, t + j * .05, .12, .8, this.fx); this.tone(hz(60 + i), t + j * .05, .2, .035, { type: "square" }); }); this.hiss(t, .7, .09, { type: "highpass", f: 1500, to: 9000, attack: .4 }); } }
  level() { const t = this.can("level"); if (t) [0, 4, 7, 11, 14, 19].forEach((i, j) => this.bell(72 + i, t + j * .06, .13, 1.2, this.fx)); }
  card(rarity) {
    const t = this.can("card");
    if (!t) return;
    const l = { common: [0, 7, 12], rare: [0, 4, 7, 12, 16], epic: [0, 4, 7, 11, 14, 18, 23], legend: [0, 7, 12, 16, 19, 24, 28, 31] }[rarity];
    l.forEach((i, j) => this.bell(67 + i, t + j * .045, .13, 1.3, this.fx));
    this.hiss(t, .3, .03, { type: "highpass", f: 5000 });
  }
  flip(i) { const t = this.can("flip"); if (t) { this.hiss(t, .06, .07, { f: 2400 + i * 500, q: .7 }); this.tone(hz(76 + i * 4), t, .1, .06); } }
  ui() { const t = this.can("ui"); if (t) { this.tone(720, t, .07, .10, { to: 980, bend: .04 }); } }
  nope() { const t = this.can("nope"); if (t) { this.tone(220, t, .1, .1, { type: "triangle", to: 170 }); this.tone(180, t + .09, .12, .1, { type: "triangle", to: 130 }); } }
  discard() { const t = this.can("discard"); if (t) { this.tone(300, t, .26, .13, { type: "triangle", to: 900, bend: .22 }); this.hiss(t, .2, .06, { f: 900, to: 3200 }); } }
  sneak() { const t = this.can("sneak", .1); if (t) [0, .11, .21].forEach((d, i) => this.tone([330, 300, 262][i], t + d, .09, .05, { type: "square", to: [290, 262, 220][i] })); }
  rogueOut() { const t = this.can("rogue", .04); if (t) { this.tone(500, t, .2, .11, { type: "triangle", to: 1500, bend: .16 }); this.tone(170, t, .1, .2, { to: 60 }); this.bell(88, t + .06, .08, .5, this.fx); } }
  eat() { const t = this.can("eat"); if (t) for (const d of [.16, .32]) { this.hiss(t + d, .06, .22, { type: "lowpass", f: 1500 }); this.tone(190, t + d, .08, .2, { to: 90 }); } }
  quake() { const t = this.can("quake"); if (t) { this.tone(74, t, .6, .5, { to: 34, bend: .4, type: "triangle" }); this.hiss(t, .5, .22, { type: "lowpass", f: 420, to: 120 }); } }
  strike() { const t = this.can("strike", .05); if (t) { this.hiss(t, .22, .24, { f: 5200, to: 500, q: .5 }); this.tone(1500, t, .1, .06, { type: "sawtooth", to: 160 }); } }
  carrot() { const t = this.can("carrot", .03); if (t) { this.hiss(t, .07, .13, { type: "lowpass", f: 2600 }); this.tone(260, t, .1, .2, { to: 90 }); } }
  nova() { const t = this.can("nova"); if (t) { this.hiss(t, .5, .08, { type: "highpass", f: 7000, to: 1500 }); this.tone(880, t, .4, .07, { to: 220, bend: .35 }); } }
  bladeReady() { const t = this.can("ready"); if (t) { this.hiss(t, .5, .05, { type: "highpass", f: 6000, to: 11000, attack: .1 }); this.bell(93, t, .08, 1.4, this.fx); this.bell(100, t + .1, .06, 1.4, this.fx); } }
  draw() { const t = this.can("draw"); if (t) { this.hiss(t, .55, .10, { f: 5200, to: 9500, q: 3, attack: .05 }); this.tone(2400, t, .7, .03, { to: 3300, bend: .3 }); } }
  slash() {
    const t = this.can("slash");
    if (!t) return;
    this.hiss(t, .22, .34, { f: 900, to: 7000, q: .6 });
    this.tone(1900, t + .02, .5, .05, { to: 2600 });
    if (this.shatterBuf) { const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = this.shatterBuf; g.gain.value = .55; s.connect(g); g.connect(this.fx); s.start(t + .10); }
  }
  shatter() { const t = this.can("shatter"); if (t && this.shatterBuf) { const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = this.shatterBuf; g.gain.value = .95; s.connect(g); g.connect(this.fx); s.start(t); } }
  supernova() { const t = this.can("super"); if (t) { this.tone(60, t, 1.6, .5, { to: 30, bend: 1 }); this.hiss(t, 1.4, .2, { type: "lowpass", f: 6000, to: 200 }); [0, 4, 7, 12, 16, 19, 24, 28].forEach((i, j) => this.bell(72 + i, t + .1 + j * .07, .14, 2, this.fx)); } }
  heart(k) { const t = this.can("heart"); if (t) { this.tone(78, t, .12, .32 + k * .2, { to: 46 }); this.tone(70, t + .15, .12, .22 + k * .15, { to: 42 }); } }
  rescue() { const t = this.can("rescue"); if (t) { this.quake(); [0, 5, 9, 12, 17].forEach((i, j) => this.bell(65 + i, t + j * .05, .14, 1.2, this.fx)); } }
  dead() { const t = this.can("dead"); if (t) { [76, 72, 69, 64, 60].forEach((n, i) => this.bell(n, t + i * .15, .15, 1.2, this.fx)); this.tone(120, t, .7, .3, { to: 40, bend: .6 }); } }
  record() { const t = this.can("record"); if (t) [[60, 0], [64, .12], [67, .24], [72, .36], [76, .52], [79, .52], [84, .7]].forEach(([n, d]) => { this.bell(n + 12, t + d, .15, 1.6, this.fx); this.tone(hz(n), t + d, .22, .04, { type: "square" }); }); }
  gem() { const t = this.can("gem", .03); if (t) { this.bell(96, t, .05, .3, this.fx); } }
  tick() { const t = this.can("tick", .03); if (t) this.tone(1500, t, .02, .03, { type: "triangle" }); }
  buy() { const t = this.can("buy"); if (t) [79, 84, 91].forEach((n, i) => this.bell(n, t + i * .07, .13, .9, this.fx)); }
  // one syllable of someone's voice
  voice(who) {
    const t = this.can("voice", .055);
    if (!t) return;
    const f = { 二弟: 235, 諾亞: 390, 力力: 470, 刁民: 170 }[who] ?? 300, k = 1 + (Math.random() - .5) * .28;
    this.tone(f * k, t, .075, .055, { type: "triangle", to: f * k * (Math.random() < .5 ? 1.18 : .86) });
    this.tone(f * k * 2.7, t, .045, .014, { type: "square" });
  }
}
