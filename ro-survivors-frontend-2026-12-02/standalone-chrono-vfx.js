/** Candy Kingdom VFX renderer for Lili - Chrono Walker EA (力力・時序行者).
 * Pure PixiJS Graphics vector choreography in local coordinates with view.position
 * anchored to world coordinates (required by the 3D world culler & projector).
 * High-contrast midnight-navy cores, Lili's royal sapphire / ice-blue / ivory-cream
 * and pocket-watch gold, with only tiny periwinkle starlight accents.
 * Zero gameplay changes, zero geometry/texture leaks. */

// Lili's own colors, sampled from her chrono-walker sprite palette:
// midnight-navy coat #313e85 / #39458e, royal periwinkle-blue #515da6 / #5a66b2,
// ice-blue sword #6da8e8 / #a5d1f3, warm ivory muzzle #fee9dd, pocket-watch gold #ffd899.
// Token names are kept so every skill's layered choreography stays identical;
// only the hues move onto Lili's navy / sapphire / ice / ivory / gold identity.
const PAL = Object.freeze({
  voidDeep: 0x0d1638,
  plum: 0x162147,
  plumMid: 0x1d2b5c,
  violet: 0x2b4aa8,
  violetBright: 0x3e7bfa,
  lavender: 0x6da8e8,
  lavenderGlow: 0xb8e4ff,
  rose: 0x2b5fd9,
  roseBright: 0x7ec8ff,
  roseSoft: 0xa5d1f3,
  gold: 0xf2c879,
  goldBright: 0xffe4a0,
  cream: 0xfffbf8,
  white: 0xffffff,
  // Sparse Candy Kingdom accents — tiny highlights only.
  peri: 0xb8b2f8,
  periSoft: 0xe3d8ff,
  blush: 0xf5a6cb,
});

const reducedMotion = () =>
  typeof window !== "undefined" &&
  !!window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const easeOutCubic = t => 1 - Math.pow(1 - clamp01(t), 3);
const easeOutQuart = t => 1 - Math.pow(1 - clamp01(t), 4);
const easeInOutQuad = t => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/** Draw a sharp 4-point starlight sparkle. */
function drawStar4(v, x, y, rOuter, rInner, color, alpha, rot = 0) {
  if (alpha <= 0.01 || rOuter <= 0.5) return;
  const pts = [];
  for (let i = 0; i < 8; i++) {
    const a = rot + (i * Math.PI) / 4;
    const r = i % 2 === 0 ? rOuter : rInner;
    pts.push(x + Math.cos(a) * r, y + Math.sin(a) * r);
  }
  v.poly(pts).fill({ color, alpha });
}

/** Draw a faceted diamond crystal shard aligned to angle. */
function drawCrystal(v, x, y, len, wid, angle, color, alpha, outlineColor = PAL.voidDeep) {
  if (alpha <= 0.01 || len <= 0.5) return;
  const c = Math.cos(angle), s = Math.sin(angle);
  const nx = -s, ny = c;
  const pts = [
    x + c * len, y + s * len,
    x + nx * wid, y + ny * wid,
    x - c * len * 0.72, y - s * len * 0.72,
    x - nx * wid, y - ny * wid,
  ];
  v.poly(pts).fill({ color, alpha });
  if (outlineColor != null) {
    v.poly(pts).stroke({ color: outlineColor, alpha: alpha * 0.65, width: 1 });
  }
}

/** Draw a tapered crescent ribbon polygon along an arc (thick middle, razor-sharp tips). */
function drawTaperedCrescent(v, cx, cy, rMid, startA, endA, maxHalfThick, fill, alpha, steps = 36, bias = 0.5) {
  if (alpha <= 0.01 || maxHalfThick <= 0.3 || Math.abs(endA - startA) < 0.01) return;
  const outer = [];
  const inner = [];
  for (let i = 0; i <= steps; i++) {
    const u = i / steps;
    const a = startA + (endA - startA) * u;
    const shaped = u < bias ? u / Math.max(0.01, bias) : (1 - u) / Math.max(0.01, 1 - bias);
    const half = maxHalfThick * Math.pow(Math.sin(clamp01(shaped) * Math.PI * 0.5), 1.25);
    const ca = Math.cos(a), sa = Math.sin(a);
    outer.push(cx + ca * (rMid + half), cy + sa * (rMid + half));
    inner.unshift(cx + ca * (rMid - half), cy + sa * (rMid - half));
  }
  v.poly([...outer, ...inner]).fill({ color: fill, alpha });
}

/** Draw a crisp arc polyline stroke. */
function strokeArc(v, cx, cy, r, startA, endA, color, alpha, width, steps = 36) {
  if (alpha <= 0.01 || width <= 0.2 || r <= 0.5) return;
  for (let i = 0; i <= steps; i++) {
    const a = startA + (endA - startA) * (i / steps);
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (i === 0) v.moveTo(x, y); else v.lineTo(x, y);
  }
  v.stroke({ color, alpha, width });
}

/** Draw a Vergil-style dimensional void-rift slash line (dark plum tear + glowing bright edges). */
function drawVoidSlashLine(v, x1, y1, x2, y2, thickness, alpha, accentColor = PAL.roseBright) {
  if (alpha <= 0.01 || thickness <= 0.2) return;
  const dx = x2 - x1, dy = y2 - y1;
  const len = Math.hypot(dx, dy);
  if (len < 1) return;
  const nx = -dy / len, ny = dx / len;
  const mx = (x1 + x2) * 0.5, my = (y1 + y2) * 0.5;
  const gHalf = thickness * 1.75;
  v.poly([x1, y1, mx + nx * gHalf, my + ny * gHalf, x2, y2, mx - nx * gHalf, my - ny * gHalf])
    .fill({ color: accentColor, alpha: alpha * 0.58 });
  const cHalf = thickness * 0.98;
  v.poly([x1, y1, mx + nx * cHalf, my + ny * cHalf, x2, y2, mx - nx * cHalf, my - ny * cHalf])
    .fill({ color: PAL.voidDeep, alpha: alpha * 0.96 });
  const wHalf = Math.max(0.85, thickness * 0.38);
  v.poly([x1, y1, mx + nx * wHalf, my + ny * wHalf, x2, y2, mx - nx * wHalf, my - ny * wHalf])
    .fill({ color: PAL.cream, alpha: alpha });
}

/** Helper: attach a timed Graphics FX anchored at anchor (point or () => point). */
function runGfx(game, Graphics, anchor, durationMs, render, aliveFn = () => true) {
  if (!Graphics || !game.fxRoom()) return;
  const view = new Graphics();
  let elapsed = 0;
  const place = () => {
    const pos = typeof anchor === "function" ? anchor() : anchor;
    view.position.set(pos.x, pos.y);
  };
  const redraw = () => {
    place();
    view.clear();
    render(view, elapsed, clamp01(elapsed / durationMs));
  };
  redraw();
  game.addFx({
    view,
    update(ms) {
      elapsed += ms;
      if (elapsed >= durationMs || !aliveFn()) return true;
      redraw();
      return false;
    },
  });
}

/* =========================================================================
 * 1. 踏步出爪 (chrono_paw) — Triple Razor Time-Crystal Claw Rip
 * ========================================================================= */
export function paintChronoPaw(game, Graphics, point, angle) {
  const reduced = reducedMotion();
  const duration = 290;
  const cosA = Math.cos(angle), sinA = Math.sin(angle);
  const perpX = -sinA, perpY = cosA;
  const slashA = angle + 0.52;
  const sx = Math.cos(slashA), sy = Math.sin(slashA);
  const snx = -sy, sny = sx;

  runGfx(game, Graphics, { x: point.x, y: point.y }, duration, (v, _ms, t) => {
    const snap = easeOutQuart(Math.min(1, t * 3.1));
    const fade = Math.pow(1 - t, 1.25);
    const cx = 0, cy = -10;

    // 1. Forward stepping wind-shear crescent from Lili's lunge
    const lungeR = 34 + snap * 12;
    drawTaperedCrescent(v, -cosA * 22, cy - sinA * 22, lungeR, angle - 0.85, angle + 0.85, 8 * fade + 1.5, PAL.voidDeep, fade * 0.65, 20, 0.5);
    drawTaperedCrescent(v, -cosA * 22, cy - sinA * 22, lungeR, angle - 0.85, angle + 0.85, 4.5 * fade + 0.8, PAL.goldBright, fade * 0.82, 20, 0.5);

    // 2. Impact burst halo + 4-point starlight cross-flash
    const flashAlpha = Math.max(0, 1 - t * 2.1);
    if (flashAlpha > 0.01) {
      const fr = 18 + snap * 32;
      v.circle(cx, cy, fr).fill({ color: PAL.voidDeep, alpha: flashAlpha * 0.36 });
      v.circle(cx, cy, fr * 0.72).fill({ color: PAL.lavenderGlow, alpha: flashAlpha * 0.44 });
      drawStar4(v, cx, cy, 28 + snap * 20, 5.0, PAL.cream, flashAlpha * 0.98, angle + 0.3);
      drawStar4(v, cx, cy, 20 + snap * 14, 3.2, PAL.goldBright, flashAlpha * 0.88, angle + 0.3 + Math.PI / 4);
    }

    // 3. Three parallel curved razor claw-rip gashes (larger, sharper, higher contrast)
    for (let i = -1; i <= 1; i++) {
      const stagger = clamp01((t - (i + 1) * 0.03) * 3.6);
      const grow = easeOutQuart(stagger);
      if (grow <= 0.02) continue;
      const offset = i * 15;
      const len = (i === 0 ? 54 : 43) * grow;
      const ox = cx + snx * offset + cosA * (i === 0 ? 5 : -2);
      const oy = cy + sny * offset + sinA * (i === 0 ? 5 : -2);
      const bend = (i === 0 ? 8 : 6.5) * (1 - t * 0.25);

      const x1 = ox - sx * len * 0.85, y1 = oy - sy * len * 0.85;
      const x2 = ox + sx * len * 1.12, y2 = oy + sy * len * 1.12;
      const mx = ox + snx * bend, my = oy + sny * bend;

      const drawClawPoly = (halfW, color, alpha) => {
        v.poly([
          x1, y1,
          mx + snx * halfW, my + sny * halfW,
          x2, y2,
          mx - snx * halfW, my - sny * halfW,
        ]).fill({ color, alpha });
      };

      const wBase = (i === 0 ? 7.8 : 6.0) * (0.45 + 0.55 * fade);
      drawClawPoly(wBase * 1.55, PAL.voidDeep, fade * 0.94);
      drawClawPoly(wBase * 1.15, i === 0 ? PAL.roseBright : PAL.violetBright, fade * 0.96);
      drawClawPoly(wBase * 0.68, PAL.lavenderGlow, fade * 0.98);
      drawClawPoly(wBase * 0.34, PAL.cream, fade);
    }

    // 4. Directional faceted crystal shards & star sparks
    if (!reduced) {
      const sparkCount = 9;
      for (let i = 0; i < sparkCount; i++) {
        const u = (i / (sparkCount - 1)) - 0.5;
        const sa = slashA + u * 1.2;
        const dist = 18 + (28 + (i % 3) * 16) * easeOutCubic(t);
        const px = cx + Math.cos(sa) * dist + perpX * u * 10;
        const py = cy + Math.sin(sa) * dist + perpY * u * 10;
        const sAlpha = fade * (0.95 - 0.08 * (i % 2));
        if (i % 2 === 0) {
          drawCrystal(v, px, py, 8 * fade + 2.0, 3.0 * fade + 0.8, sa, i % 4 === 0 ? PAL.goldBright : PAL.roseBright, sAlpha);
        } else {
          drawStar4(v, px, py, 7.5 * fade + 2.0, 2.0, PAL.cream, sAlpha, sa);
        }
      }
    }
  });
}

/* =========================================================================
 * 2. 橫掃爪 (chrono_sweep) — Wide 180°+ Sweeping Triple-Claw Cleave
 * ========================================================================= */
export function paintChronoSweep(game, Graphics, point, angle, spec) {
  const reduced = reducedMotion();
  const duration = 340;
  const r = spec.radius;
  const left = angle - spec.halfAngle;
  const right = angle + spec.halfAngle;
  const span = right - left;

  runGfx(game, Graphics, { x: point.x, y: point.y }, duration, (v, _ms, t) => {
    const sweepProg = easeOutQuart(Math.min(1, t * 2.9));
    const fade = Math.pow(1 - t, 1.2);
    const lead = left + span * sweepProg;
    const trail = left + span * Math.max(0, (t - 0.20) * 0.62);

    // 1. Dark-plum ground cleave wash + gilded outer rim
    if (lead - left > 0.05) {
      const steps = 30;
      v.moveTo(0, 0);
      for (let i = 0; i <= steps; i++) {
        const a = left + (lead - left) * (i / steps);
        v.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      v.closePath().fill({ color: PAL.voidDeep, alpha: fade * 0.32 });
      strokeArc(v, 0, 0, r + 4, left, lead, PAL.goldBright, fade * 0.72, 2.2 * fade + 0.6, 28);
    }

    // 2. Outer shockwave cleave crescent (main sweeping blade)
    const arcStart = Math.min(lead - 0.04, trail);
    if (lead > arcStart) {
      drawTaperedCrescent(v, 0, 0, r - 3, arcStart, lead, 18 * fade + 3, PAL.voidDeep, fade * 0.92, 34, 0.72);
      drawTaperedCrescent(v, 0, 0, r - 2, arcStart, lead, 13 * fade + 2, PAL.rose, fade * 0.95, 34, 0.74);
      drawTaperedCrescent(v, 0, 0, r - 1, arcStart, lead, 7.5 * fade + 1.4, PAL.lavenderGlow, fade * 0.98, 34, 0.76);
      drawTaperedCrescent(v, 0, 0, r, arcStart, lead, 3.6 * fade + 0.8, PAL.cream, fade, 34, 0.78);
    }

    // 3. Three staggered parallel razor claw rakes sweeping through the arc
    const clawOffsets = [0, -18, -36];
    const clawColors = [PAL.goldBright, PAL.roseBright, PAL.violetBright];
    for (let i = 0; i < 3; i++) {
      const cr = r + clawOffsets[i];
      if (cr < 18) continue;
      const cLead = Math.min(right, left + span * easeOutQuart(clamp01(t * 3.1 - i * 0.06)));
      const cTrail = left + span * Math.max(0, (t - 0.14 - i * 0.03) * 0.72);
      if (cLead - cTrail < 0.06) continue;
      const thick = (i === 0 ? 7.0 : i === 1 ? 5.8 : 4.8) * (0.42 + 0.58 * fade);
      drawTaperedCrescent(v, 0, 0, cr, cTrail, cLead, thick * 1.45, PAL.voidDeep, fade * 0.88, 28, 0.75);
      drawTaperedCrescent(v, 0, 0, cr, cTrail, cLead, thick, clawColors[i], fade * 0.96, 28, 0.76);
      drawTaperedCrescent(v, 0, 0, cr, cTrail, cLead, thick * 0.46, PAL.cream, fade, 28, 0.78);
    }

    // 4. Radial wind-shear slash lines & leading-edge crystal shards
    if (!reduced) {
      drawStar4(v, Math.cos(lead) * r, Math.sin(lead) * r, 18 * fade + 3.5, 3.8, PAL.cream, fade, lead);
      drawStar4(v, Math.cos(lead) * r, Math.sin(lead) * r, 13 * fade + 2.5, 2.6, PAL.goldBright, fade * 0.9, lead + Math.PI / 4);
      for (let i = 0; i < 12; i++) {
        const u = (i + 0.5) / 12;
        const a = left + (lead - left) * u;
        const sr = r * (0.56 + 0.44 * ((i * 7) % 5) / 4) + t * 22;
        const px = Math.cos(a) * sr, py = Math.sin(a) * sr;
        if (i % 3 === 0) {
          drawStar4(v, px, py, 8.5 * fade + 2, 2.0, PAL.goldBright, fade * 0.94, a);
        } else {
          drawCrystal(v, px, py, 8 * fade + 2, 2.8 * fade + 0.8, a + Math.PI * 0.5, i % 2 ? PAL.roseBright : PAL.lavenderGlow, fade * 0.92);
        }
      }
    }
  });
}

/* =========================================================================
 * 3. 月半月半斬 (chrono_moon) — Vergil Void Slash (虛無刀界) Twin Crescent!
 * ========================================================================= */
export function paintChronoMoon(game, Graphics, point, angle, spec, phase) {
  const reduced = reducedMotion();
  const r = spec.radius;
  const left = angle - spec.halfAngle;
  const right = angle + spec.halfAngle;
  const span = right - left;

  if (phase === "mark") {
    const duration = 400;
    runGfx(game, Graphics, { x: point.x, y: point.y }, duration, (v, _ms, t) => {
      const sweep = easeOutQuart(Math.min(1, t * 2.2));
      const pulse = 0.86 + 0.14 * Math.sin(t * Math.PI * 4);
      const tension = easeInOutQuad(t);

      // 1. Dark-plum dimensional domain wash inside 240° sector
      const steps = 44;
      v.moveTo(0, 0);
      for (let i = 0; i <= steps; i++) {
        const a = left + span * (i / steps);
        v.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      v.closePath().fill({ color: PAL.voidDeep, alpha: 0.30 + tension * 0.14 });
      drawTaperedCrescent(v, 0, 0, r * 0.88, left, right, r * 0.11, PAL.violet, 0.20 + tension * 0.12, 40, 0.5);

      // 2. Crisp gilded & lavender outer sector rim + clockwork degree ticks
      strokeArc(v, 0, 0, r, left, right, PAL.voidDeep, 0.86, 6.5, 44);
      strokeArc(v, 0, 0, r, left, right, PAL.lavenderGlow, 0.94 * pulse, 3.0, 44);
      strokeArc(v, 0, 0, r - 9, left, right, PAL.goldBright, 0.55 + tension * 0.38, 1.6, 44);
      for (const edgeA of [left, right]) {
        const ex = Math.cos(edgeA) * r, ey = Math.sin(edgeA) * r;
        v.moveTo(0, 0).lineTo(ex, ey).stroke({ color: PAL.voidDeep, alpha: 0.76, width: 4.5 });
        v.moveTo(0, 0).lineTo(ex, ey).stroke({ color: PAL.lavenderGlow, alpha: 0.85, width: 1.8 });
      }
      for (let i = 0; i <= 16; i++) {
        const a = left + span * (i / 16);
        const major = i % 4 === 0;
        const rIn = r - (major ? 16 : 8);
        v.moveTo(Math.cos(a) * rIn, Math.sin(a) * rIn)
          .lineTo(Math.cos(a) * r, Math.sin(a) * r)
          .stroke({ color: major ? PAL.goldBright : PAL.lavender, alpha: major ? 0.96 : 0.65, width: major ? 2.5 : 1.3 });
      }

      // 3. FIRST CRESCENT SLASH (第一道半月) sweeping across the 240° arc
      const lead = left + span * sweep;
      const trail = left + span * Math.max(0, sweep - 0.72);
      if (lead > trail + 0.04) {
        drawTaperedCrescent(v, 0, 0, r * 0.84, trail, lead, 22, PAL.voidDeep, 0.86 * (1 - t * 0.2), 38, 0.72);
        drawTaperedCrescent(v, 0, 0, r * 0.84, trail, lead, 15.5, PAL.violetBright, 0.92 * (1 - t * 0.16), 38, 0.74);
        drawTaperedCrescent(v, 0, 0, r * 0.84, trail, lead, 9, PAL.lavenderGlow, 0.96 * (1 - t * 0.1), 38, 0.76);
        drawTaperedCrescent(v, 0, 0, r * 0.84, trail, lead, 3.8, PAL.cream, 0.99 * (1 - t * 0.1), 38, 0.78);
      }

      // 4. Pre-detonation spatial fracture hairlines tightening before burst
      const riftAlpha = clamp01((t - 0.12) / 0.88);
      if (riftAlpha > 0.02) {
        const cuts = [
          [0.12, 0.34, 0.78, 0.96],
          [0.88, 0.32, 0.22, 0.94],
          [0.06, 0.74, 0.60, 0.50],
          [0.94, 0.72, 0.40, 0.50],
          [0.30, 0.20, 0.70, 0.90],
        ];
        for (let i = 0; i < cuts.length; i++) {
          const [u1, r1, u2, r2] = cuts[i];
          const a1 = left + span * u1, a2 = left + span * u2;
          drawVoidSlashLine(
            v,
            Math.cos(a1) * r * r1, Math.sin(a1) * r * r1,
            Math.cos(a2) * r * r2, Math.sin(a2) * r * r2,
            2.0 + riftAlpha * 2.4, riftAlpha * 0.9,
            i % 2 ? PAL.goldBright : PAL.roseBright
          );
        }
      }

      // 5. Converging starlight motes + blade origin glint
      drawStar4(v, Math.cos(angle) * 26, Math.sin(angle) * 26, 12 + tension * 8, 2.5, PAL.goldBright, 0.85, angle);
      if (!reduced) {
        for (let i = 0; i < 8; i++) {
          const a = left + span * ((i + 0.5) / 8);
          const mr = r * (1.06 - t * 0.22);
          drawStar4(v, Math.cos(a) * mr, Math.sin(a) * mr, 7.5 + tension * 5, 1.8, i % 2 ? PAL.goldBright : PAL.cream, 0.78 + tension * 0.22, a);
        }
      }
    });
    return;
  }

  // PHASE "burst": VERGIL JUDGEMENT CUT / VOID SLASH DOUBLE CRESCENT DETONATION!
  const duration = 480;
  // Dramatic intersecting void-slash chords (including 2 reality-slicing cuts extending just beyond rim!)
  const voidCuts = [
    [0.04, 1.08, 0.66, 0.36, 7.6, PAL.roseBright],
    [0.96, 1.08, 0.34, 0.36, 7.6, PAL.lavenderGlow],
    [0.10, 0.44, 0.90, 1.04, 6.2, PAL.goldBright],
    [0.90, 0.44, 0.10, 1.04, 6.2, PAL.roseBright],
    [0.22, 1.02, 0.80, 0.74, 5.2, PAL.lavenderGlow],
    [0.78, 1.02, 0.20, 0.74, 5.2, PAL.goldBright],
    [0.02, 0.74, 0.54, 1.02, 4.6, PAL.violetBright],
    [0.98, 0.74, 0.46, 1.02, 4.6, PAL.roseBright],
    [0.34, 0.22, 0.66, 0.98, 4.2, PAL.cream],
    [0.66, 0.22, 0.34, 0.98, 4.2, PAL.cream],
    [0.48, 0.16, 0.52, 1.10, 5.4, PAL.goldBright],
  ];

  runGfx(game, Graphics, { x: point.x, y: point.y }, duration, (v, _ms, t) => {
    const snap = easeOutQuart(Math.min(1, t * 3.8));
    const fade = Math.pow(1 - t, 1.28);
    const flash = Math.max(0, 1 - t * 3.2);

    // 1. Dark-plum void-domain detonation wash
    const steps = 44;
    v.moveTo(0, 0);
    for (let i = 0; i <= steps; i++) {
      const a = left + span * (i / steps);
      v.lineTo(Math.cos(a) * r * (0.96 + snap * 0.06), Math.sin(a) * r * (0.96 + snap * 0.06));
    }
    v.closePath().fill({ color: PAL.voidDeep, alpha: fade * 0.48 });

    if (flash > 0.01) {
      v.moveTo(0, 0);
      for (let i = 0; i <= steps; i++) {
        const a = left + span * (i / steps);
        v.lineTo(Math.cos(a) * r, Math.sin(a) * r);
      }
      v.closePath().fill({ color: PAL.lavenderGlow, alpha: flash * 0.28 });
    }

    // 2. OUTER RAZOR CRESCENT MOON (Clockwise Slash — 巨型外半月斬)
    const oStart = left + span * (0.01 + t * 0.12);
    const oEnd = left + span * Math.min(1, 0.30 + snap * 0.70);
    const oR = r * (0.96 + t * 0.04);
    drawTaperedCrescent(v, 0, 0, oR, oStart, oEnd, 32 * fade + 4.5, PAL.voidDeep, fade * 0.96, 46, 0.58);
    drawTaperedCrescent(v, 0, 0, oR, oStart, oEnd, 24 * fade + 3.5, PAL.violetBright, fade * 0.97, 46, 0.6);
    drawTaperedCrescent(v, 0, 0, oR + 2, oStart, oEnd, 16 * fade + 2.4, PAL.roseBright, fade * 0.95, 46, 0.62);
    drawTaperedCrescent(v, 0, 0, oR + 4, oStart, oEnd, 9.5 * fade + 1.6, PAL.lavenderGlow, fade * 0.98, 46, 0.64);
    drawTaperedCrescent(v, 0, 0, oR + 6, oStart, oEnd, 4.6 * fade + 0.9, PAL.cream, fade, 46, 0.65);

    // 3. INNER COUNTER-SWEEPING RAZOR CRESCENT MOON (Counter-Clockwise Slash — 內半月逆斬合弧)
    const iEnd = right - span * (0.01 + t * 0.12);
    const iStart = right - span * Math.min(1, 0.30 + snap * 0.70);
    const iR = r * (0.72 - t * 0.03);
    drawTaperedCrescent(v, 0, 0, iR, iStart, iEnd, 28 * fade + 3.5, PAL.voidDeep, fade * 0.96, 42, 0.42);
    drawTaperedCrescent(v, 0, 0, iR, iStart, iEnd, 19.5 * fade + 2.8, PAL.rose, fade * 0.96, 42, 0.4);
    drawTaperedCrescent(v, 0, 0, iR - 2, iStart, iEnd, 12.5 * fade + 2.0, PAL.goldBright, fade * 0.95, 42, 0.38);
    drawTaperedCrescent(v, 0, 0, iR - 3, iStart, iEnd, 6.2 * fade + 1.1, PAL.cream, fade, 42, 0.36);

    // 4. Gilded cream-gold shockwave rim
    strokeArc(v, 0, 0, r * (1.02 + t * 0.08), left, right, PAL.goldBright, fade * 0.92, 3.8 * fade + 0.9, 44);
    strokeArc(v, 0, 0, r * (0.48 + t * 0.12), left, right, PAL.lavenderGlow, fade * 0.62, 2.4 * fade + 0.6, 36);

    // 5. VERGIL JUDGEMENT CUT — Spatial-Rift Dimensional Slash Lines (虛無刀界空間斬裂線)
    for (let i = 0; i < voidCuts.length; i++) {
      const [u1, r1, u2, r2, thick, accent] = voidCuts[i];
      const cutDelay = (i % 4) * 0.025;
      const ct = clamp01((t - cutDelay) / (1 - cutDelay));
      if (ct <= 0) continue;
      const cutSnap = easeOutQuart(Math.min(1, ct * 4.8));
      const cutFade = Math.pow(1 - ct, 1.22);
      const a1 = left + span * u1, a2 = left + span * u2;
      const x1 = Math.cos(a1) * r * r1, y1 = Math.sin(a1) * r * r1;
      const tx2 = Math.cos(a2) * r * r2, ty2 = Math.sin(a2) * r * r2;
      drawVoidSlashLine(v, x1, y1, x1 + (tx2 - x1) * cutSnap, y1 + (ty2 - y1) * cutSnap, thick * (0.38 + 0.62 * cutFade), cutFade, accent);
    }

    // 6. Central Cross-Convergence Impact Star (雙半月交會閃光)
    const crossX = Math.cos(angle) * r * 0.84, crossY = Math.sin(angle) * r * 0.84;
    drawStar4(v, crossX, crossY, 44 * fade + 7, 8 * fade + 1.8, PAL.cream, fade, angle);
    drawStar4(v, crossX, crossY, 30 * fade + 5, 5.5 * fade + 1.2, PAL.goldBright, fade * 0.94, angle + Math.PI / 4);

    // 7. Faceted Crystal Shatter Shards & Starlight Sparks
    if (!reduced) {
      const shardCount = 30;
      for (let i = 0; i < shardCount; i++) {
        const u = (i + 0.35) / shardCount;
        const theta = left + span * u;
        const baseR = r * (0.42 + 0.15 * (i % 5));
        const travel = (28 + (i % 4) * 16) * easeOutCubic(t);
        const px = Math.cos(theta) * (baseR + travel), py = Math.sin(theta) * (baseR + travel);
        const sAlpha = fade * (0.82 + 0.18 * (i % 2));
        if (i % 3 === 0) {
          drawStar4(v, px, py, 10.5 * fade + 2.5, 2.5 * fade + 0.6, i % 6 === 0 ? PAL.goldBright : PAL.cream, sAlpha, theta + t * 2);
        } else {
          const col = i % 3 === 1 ? PAL.lavenderGlow : PAL.roseBright;
          drawCrystal(v, px, py, (9.5 + (i % 3) * 3) * fade + 2.2, 3.6 * fade + 0.9, theta + (i % 2 ? 0.3 : -0.3), col, sAlpha);
        }
      }
    }
  });
}

/* =========================================================================
 * 4a. 留刻 (chrono_field mark) — Pocket-Watch Time-Notch Ground Seal
 * ========================================================================= */
export function paintChronoMark(game, Graphics, mark, isCurrent, aliveFn) {
  const duration = Math.max(100, (mark.until - game.time) * 1000);
  runGfx(game, Graphics, { x: mark.x, y: mark.y }, duration, (v, ms, t) => {
    if (!isCurrent()) return;
    const armed = ms >= 400;
    const armProg = clamp01(ms / 400);
    const fadeOut = t > 0.85 ? (1 - t) / 0.15 : 1;
    const pulse = armed ? 0.86 + 0.14 * Math.sin(ms / 130) : 0.65 + 0.35 * armProg;
    const r = armed ? 25 + Math.sin(ms / 160) * 1.5 : 15 + armProg * 10;

    v.circle(0, 0, r + 3).fill({ color: PAL.voidDeep, alpha: 0.62 * fadeOut });
    v.circle(0, 0, r).stroke({ color: PAL.voidDeep, alpha: 0.92 * fadeOut, width: 5.5 });
    v.circle(0, 0, r).stroke({ color: armed ? PAL.goldBright : PAL.lavender, alpha: 0.98 * pulse * fadeOut, width: 2.8 });
    v.circle(0, 0, r * 0.68).stroke({ color: armed ? PAL.roseBright : PAL.violetBright, alpha: 0.82 * fadeOut, width: 1.8 });

    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      drawCrystal(v, Math.cos(a) * r, Math.sin(a) * r, 6.2, 2.8, a, armed ? PAL.cream : PAL.lavenderGlow, 0.98 * fadeOut);
    }

    const hAngle = -Math.PI / 2 + (armed ? ms * 0.0012 : (1 - armProg) * 2.2);
    const mAngle = -Math.PI / 2 + (armed ? ms * 0.006 : -(1 - armProg) * 4.5);
    v.moveTo(0, 0).lineTo(Math.cos(hAngle) * r * 0.54, Math.sin(hAngle) * r * 0.54)
      .stroke({ color: PAL.roseBright, alpha: 0.98 * fadeOut, width: 2.8 });
    v.moveTo(0, 0).lineTo(Math.cos(mAngle) * r * 0.80, Math.sin(mAngle) * r * 0.80)
      .stroke({ color: PAL.cream, alpha: 0.98 * fadeOut, width: 2.2 });
    v.circle(0, 0, 3.2).fill({ color: PAL.goldBright, alpha: fadeOut });

    if (armed) {
      drawStar4(v, 0, 0, 10 * pulse, 2.2, PAL.goldBright, 0.85 * fadeOut, ms * 0.002);
    }

    if (ms >= 380 && ms <= 620) {
      const ft = (ms - 380) / 240;
      const fa = 1 - ft;
      v.circle(0, 0, r + ft * 20).stroke({ color: PAL.goldBright, alpha: fa * 0.92, width: 3.2 * fa + 0.6 });
      drawStar4(v, 0, 0, 18 * fa + 3, 3.2, PAL.cream, fa * 0.96, ft);
    }
  }, aliveFn);
}

/* =========================================================================
 * 4b. 定刻 (chrono_field zone) — Ornate Candy Clockwork Time-Lock Domain
 * ========================================================================= */
export function paintChronoField(game, Graphics, zone, aliveFn) {
  const reduced = reducedMotion();
  const duration = Math.max(100, (zone.until - game.time) * 1000);
  const r = zone.radius;

  runGfx(game, Graphics, { x: zone.x, y: zone.y }, duration, (v, ms, t) => {
    const open = easeOutQuart(Math.min(1, ms / 200));
    const fadeOut = t > 0.86 ? (1 - t) / 0.14 : 1;
    const pulse = 0.88 + 0.12 * Math.sin(ms / 180);
    const curR = r * (0.35 + 0.65 * open);
    const rot = reduced ? 0 : ms * 0.00055;

    // 1. Deep-plum translucent clock-face floor wash
    v.circle(0, 0, curR).fill({ color: PAL.voidDeep, alpha: 0.46 * fadeOut });
    v.circle(0, 0, curR * 0.78).fill({ color: PAL.violet, alpha: 0.20 * fadeOut });

    // 2. Outer double gilded-lavender clockwork bezel + ornamental outer lace ticks
    v.circle(0, 0, curR + 5).stroke({ color: PAL.goldBright, alpha: 0.55 * pulse * fadeOut, width: 1.4 });
    v.circle(0, 0, curR).stroke({ color: PAL.voidDeep, alpha: 0.94 * fadeOut, width: 7.5 });
    v.circle(0, 0, curR).stroke({ color: PAL.lavenderGlow, alpha: 0.96 * pulse * fadeOut, width: 3.4 });
    v.circle(0, 0, curR * 0.86).stroke({ color: PAL.goldBright, alpha: 0.88 * fadeOut, width: 2.2 });
    v.circle(0, 0, curR * 0.34).stroke({ color: PAL.roseBright, alpha: 0.82 * fadeOut, width: 2.0 });

    // 3. 12 Hour-Tick Clock Dial Marks
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6 + rot * 0.25;
      const major = i % 3 === 0;
      const r1 = curR * (major ? 0.70 : 0.81);
      const r2 = curR * 0.97;
      v.moveTo(Math.cos(a) * r1, Math.sin(a) * r1)
        .lineTo(Math.cos(a) * r2, Math.sin(a) * r2)
        .stroke({ color: major ? PAL.cream : PAL.goldBright, alpha: (major ? 0.98 : 0.82) * fadeOut, width: major ? 3.0 : 1.7 });
      if (major) {
        drawCrystal(v, Math.cos(a) * (curR + 2), Math.sin(a) * (curR + 2), 7.5, 3.4, a, PAL.roseBright, 0.96 * fadeOut);
      }
    }

    // 4. Inner rotating clock-gear teeth
    const gearR = curR * 0.56;
    v.circle(0, 0, gearR).stroke({ color: PAL.violetBright, alpha: 0.68 * fadeOut, width: 2.0 });
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6 - rot * 1.4;
      v.moveTo(Math.cos(a) * gearR, Math.sin(a) * gearR)
        .lineTo(Math.cos(a) * (gearR + 6.5), Math.sin(a) * (gearR + 6.5))
        .stroke({ color: PAL.lavenderGlow, alpha: 0.82 * fadeOut, width: 2.6 });
    }

    // 5. Giant Stylized Clock Hands
    const tickStep = Math.floor(ms / 500);
    const hourA = -Math.PI / 2 + tickStep * 0.22;
    const minA = -Math.PI / 2 + tickStep * 0.95 + Math.min(1, (ms % 500) / 90) * 0.12;
    const hx = Math.cos(hourA) * curR * 0.54, hy = Math.sin(hourA) * curR * 0.54;
    v.moveTo(0, 0).lineTo(hx, hy).stroke({ color: PAL.voidDeep, alpha: 0.92 * fadeOut, width: 6.5 });
    v.moveTo(0, 0).lineTo(hx, hy).stroke({ color: PAL.roseBright, alpha: 0.98 * fadeOut, width: 3.4 });
    const mx = Math.cos(minA) * curR * 0.78, my = Math.sin(minA) * curR * 0.78;
    v.moveTo(0, 0).lineTo(mx, my).stroke({ color: PAL.voidDeep, alpha: 0.92 * fadeOut, width: 5.5 });
    v.moveTo(0, 0).lineTo(mx, my).stroke({ color: PAL.cream, alpha: 1 * fadeOut, width: 2.6 });
    v.circle(0, 0, 6.0).fill({ color: PAL.voidDeep, alpha: 0.95 * fadeOut });
    v.circle(0, 0, 3.8).fill({ color: PAL.goldBright, alpha: fadeOut });

    // 6. Opening shockwave burst
    if (ms < 280) {
      const bt = ms / 280;
      const ba = 1 - bt;
      v.circle(0, 0, r * (0.5 + bt * 0.75)).stroke({ color: PAL.cream, alpha: ba * 0.92, width: 4.8 * ba + 0.8 });
    }

    // 7. Floating time-crystal sparkles
    if (!reduced) {
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4 + rot * 1.8;
        const dr = curR * (0.48 + 0.42 * ((i % 2) ? 1 : 0.45));
        drawStar4(v, Math.cos(a) * dr, Math.sin(a) * dr - Math.sin(ms * 0.004 + i) * 3, 6.5, 1.7, i % 2 ? PAL.goldBright : PAL.lavenderGlow, 0.92 * fadeOut, a);
      }
    }
  }, aliveFn);
}

/* =========================================================================
 * 5. 護時步 (chrono_guard) — Faceted Crystal Temporal Aegis & Orbiting Crests
 * ========================================================================= */
export function paintChronoGuard(game, Graphics, seconds, aliveFn) {
  const reduced = reducedMotion();
  const duration = Math.max(150, seconds * 1000);

  runGfx(game, Graphics, () => ({ x: game.player.x, y: game.player.y }), duration, (v, ms, t) => {
    const open = easeOutQuart(Math.min(1, ms / 180));
    const fadeOut = t > 0.78 ? (1 - t) / 0.22 : 1;
    const rot = reduced ? 0 : ms * 0.0032;
    const r = 44 * (0.55 + 0.45 * open);
    const cy = -8;

    // 1. Opening protective time-ripple shockwave
    if (ms < 280) {
      const bt = ms / 280;
      const ba = 1 - bt;
      v.circle(0, cy, 28 + bt * 50).stroke({ color: PAL.voidDeep, alpha: ba * 0.82, width: 6.5 * ba + 1.4 });
      v.circle(0, cy, 28 + bt * 50).stroke({ color: PAL.goldBright, alpha: ba * 0.98, width: 3.4 * ba + 0.8 });
    }

    // 2. Faceted Crystal Dome Barrier
    v.circle(0, cy, r).fill({ color: PAL.voidDeep, alpha: 0.30 * fadeOut });
    v.circle(0, cy, r * 0.86).fill({ color: PAL.lavender, alpha: 0.18 * fadeOut });

    const hex = [];
    for (let i = 0; i < 6; i++) {
      const a = rot * 0.4 + (i * Math.PI) / 3;
      hex.push(Math.cos(a) * r, cy + Math.sin(a) * r);
    }
    v.poly(hex).stroke({ color: PAL.voidDeep, alpha: 0.92 * fadeOut, width: 6 });
    v.poly(hex).stroke({ color: PAL.lavenderGlow, alpha: 0.98 * fadeOut, width: 3.0 });

    // Inner counter-rotated crystal facet triangle sheen
    const tri = [];
    for (let i = 0; i < 3; i++) {
      const a = -rot * 0.6 + (i * Math.PI * 2) / 3;
      tri.push(Math.cos(a) * r * 0.72, cy + Math.sin(a) * r * 0.72);
    }
    v.poly(tri).stroke({ color: PAL.cream, alpha: 0.45 * fadeOut, width: 1.5 });

    v.circle(0, cy, r + 5).stroke({ color: PAL.voidDeep, alpha: 0.84 * fadeOut, width: 4.5 });
    v.circle(0, cy, r + 5).stroke({ color: PAL.goldBright, alpha: 0.94 * fadeOut, width: 2.0 });

    // 3. Three Orbiting Clockwork Aegis Crests + Ribbon Arcs
    for (let i = 0; i < 3; i++) {
      const a = rot + (i * Math.PI * 2) / 3;
      strokeArc(v, 0, cy, r + 5, a - 0.78, a, PAL.roseBright, 0.95 * fadeOut, 3.6, 14);
      const cx = Math.cos(a) * (r + 5), oy = cy + Math.sin(a) * (r + 5);
      v.circle(cx, oy, 8.2).fill({ color: PAL.voidDeep, alpha: 0.94 * fadeOut });
      drawCrystal(v, cx, oy, 9.8, 5.4, a + Math.PI / 2, i === 0 ? PAL.goldBright : PAL.roseBright, 0.98 * fadeOut);
      drawStar4(v, cx, oy, 7.5, 1.8, PAL.cream, fadeOut, a);
    }

    // 4. Rising starlight protection motes
    if (!reduced) {
      for (let i = 0; i < 6; i++) {
        const phase = ((ms * 0.002 + i * 0.17) % 1);
        const a = (i * Math.PI * 2) / 6 + rot * 0.5;
        const mx = Math.cos(a) * (r * 0.72);
        const my = cy + Math.sin(a) * (r * 0.45) + 16 - phase * 32;
        const ma = Math.sin(phase * Math.PI) * fadeOut;
        drawStar4(v, mx, my, 6.0, 1.6, i % 2 ? PAL.goldBright : PAL.cream, ma * 0.94, a);
      }
    }
  }, aliveFn);
}

/* =========================================================================
 * 6a. 擺針 (chrono_wheel) — Clock-Hand Boomerang Blade + Comet Ribbon Trail
 * ========================================================================= */
export function paintChronoWheel(game, Graphics, w, isActive, aliveFn) {
  if (!Graphics || !game.fxRoom()) return;
  const view = new Graphics();
  const trail = [];
  let spin = 0;

  const redraw = () => {
    view.position.set(w.x, w.y);
    view.clear();
    const back = !!w.back;
    const scale = Math.max(0.9, w.area || 1);

    trail.push({ x: w.x, y: w.y, back });
    if (trail.length > 15) trail.shift();

    // 1. Curved Comet Ribbon Trail in local coords relative to (w.x, w.y)
    for (let i = 1; i < trail.length; i++) {
      const p0 = trail[i - 1], p1 = trail[i];
      const x0 = p0.x - w.x, y0 = p0.y - w.y - 6;
      const x1 = p1.x - w.x, y1 = p1.y - w.y - 6;
      const u = i / trail.length;
      const wid = (back ? 20 : 14) * scale * u;
      view.moveTo(x0, y0).lineTo(x1, y1).stroke({ color: PAL.voidDeep, alpha: u * 0.72, width: wid + 5.5 });
      view.moveTo(x0, y0).lineTo(x1, y1).stroke({ color: back ? PAL.roseBright : PAL.violetBright, alpha: u * 0.9, width: wid });
      view.moveTo(x0, y0).lineTo(x1, y1).stroke({ color: back ? PAL.lavenderGlow : PAL.goldBright, alpha: u * 0.95, width: wid * 0.48 });
    }

    const cy = -6;
    // 2. Spinning miniature clock-gear halo around hub
    const gearR = (back ? 16 : 13) * scale;
    view.circle(0, cy, gearR).stroke({ color: PAL.voidDeep, alpha: 0.78, width: 3.5 });
    view.circle(0, cy, gearR).stroke({ color: back ? PAL.lavenderGlow : PAL.goldBright, alpha: 0.9, width: 1.6 });

    // 3. Outer Spinning Energy Crescent Ring
    const haloR = (back ? 30 : 22) * scale;
    const a0 = w.angle - (back ? 1.7 : 1.25);
    const a1 = w.angle + (back ? 1.7 : 1.25);
    drawTaperedCrescent(view, 0, cy, haloR, a0, a1, (back ? 11 : 7.5) * scale, PAL.voidDeep, 0.94, 24, 0.5);
    drawTaperedCrescent(view, 0, cy, haloR, a0, a1, (back ? 7.8 : 5.0) * scale, back ? PAL.roseBright : PAL.goldBright, 0.98, 24, 0.5);
    drawTaperedCrescent(view, 0, cy, haloR, a0, a1, (back ? 3.8 : 2.3) * scale, PAL.cream, 1, 24, 0.5);

    // 4. Ornate Clock-Hand Spear / Pendulum Blade
    const c = Math.cos(w.angle), s = Math.sin(w.angle);
    const nx = -s, ny = c;
    const tipL = (back ? 32 : 28) * scale;
    const tailL = (back ? 22 : 19) * scale;
    const wingW = (back ? 13.5 : 10.5) * scale;

    const blade = [
      c * tipL, cy + s * tipL,
      c * (tipL * 0.15) + nx * wingW, cy + s * (tipL * 0.15) + ny * wingW,
      -c * tailL, cy - s * tailL,
      c * (tipL * 0.15) - nx * wingW, cy + s * (tipL * 0.15) - ny * wingW,
    ];
    view.poly(blade).fill({ color: PAL.voidDeep, alpha: 0.97 });
    const innerBlade = [
      c * (tipL - 2.5), cy + s * (tipL - 2.5),
      c * (tipL * 0.15) + nx * (wingW - 2.5), cy + s * (tipL * 0.15) + ny * (wingW - 2.5),
      -c * (tailL - 2.5), cy - s * (tailL - 2.5),
      c * (tipL * 0.15) - nx * (wingW - 2.5), cy + s * (tipL * 0.15) - ny * (wingW - 2.5),
    ];
    view.poly(innerBlade).fill({ color: back ? PAL.roseBright : PAL.gold, alpha: 0.99 });
    view.moveTo(-c * tailL * 0.6, cy - s * tailL * 0.6)
      .lineTo(c * (tipL - 1), cy + s * (tipL - 1))
      .stroke({ color: PAL.cream, alpha: 1, width: 3.0 * scale });

    view.circle(0, cy, 5.6 * scale).fill({ color: PAL.voidDeep, alpha: 0.96 });
    view.circle(0, cy, 3.2 * scale).fill({ color: back ? PAL.cream : PAL.lavenderGlow, alpha: 1 });
    drawStar4(view, c * tipL * 0.78, cy + s * tipL * 0.78, (back ? 13 : 9.5) * scale, 2.6, PAL.cream, 0.99, spin);
  };

  redraw();
  game.addFx({
    view,
    update(ms) {
      if (!isActive() || !aliveFn()) return true;
      spin += ms * 0.014;
      redraw();
      return false;
    },
  });
}

/* =========================================================================
 * 6b. 擺針折返 (chrono_wheel turn) — Clock-Snap Apex Cross-Flare Burst
 * ========================================================================= */
export function paintChronoTurn(game, Graphics, point, aliveFn) {
  const duration = 360;
  runGfx(game, Graphics, { x: point.x, y: point.y }, duration, (v, _ms, t) => {
    const snap = easeOutQuart(Math.min(1, t * 3.4));
    const fade = Math.pow(1 - t, 1.25);
    const cy = -6;

    const r1 = 12 + snap * 38;
    const r2 = 8 + easeOutCubic(t) * 26;
    v.circle(0, cy, r1).stroke({ color: PAL.voidDeep, alpha: fade * 0.88, width: 6.5 * fade + 1.2 });
    v.circle(0, cy, r1).stroke({ color: PAL.roseBright, alpha: fade * 0.98, width: 3.2 * fade + 0.8 });
    v.circle(0, cy, r2).stroke({ color: PAL.goldBright, alpha: fade * 0.94, width: 2.4 * fade + 0.6 });

    drawStar4(v, 0, cy, 36 * fade + 5, 6 * fade + 1.2, PAL.cream, fade, t * 1.6);
    drawStar4(v, 0, cy, 26 * fade + 3, 4.0 * fade + 0.8, PAL.goldBright, fade * 0.94, t * 1.6 + Math.PI / 4);

    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4 + 0.25;
      const dist = 12 + snap * 32;
      drawCrystal(v, Math.cos(a) * dist, cy + Math.sin(a) * dist, 8 * fade + 1.8, 3.0 * fade + 0.7, a, i % 2 ? PAL.lavenderGlow : PAL.roseBright, fade * 0.96);
    }
  }, aliveFn);
}

/* =========================================================================
 * 7a. 鳴刻 蓄拍 (chrono_chime beats) — 3 Radiant Crystal Bell-Chime Diamonds
 * ========================================================================= */
export function paintChronoBeats(game, Graphics, beat, isWearing, aliveFn) {
  if (!Graphics || !game.fxRoom()) return;
  const view = new Graphics();
  let clockMs = 0;

  const redraw = () => {
    // Positioned cleanly above Lili's ears!
    view.position.set(game.player.x, game.player.y - 84);
    view.clear();
    const count = beat.count || 0;
    if (count <= 0) {
      view.visible = false;
      return;
    }
    view.visible = true;
    const pulse = 0.88 + 0.12 * Math.sin(clockMs * 0.01);

    // Graceful golden-lavender crown ribbon arc connecting the 3 beat slots
    strokeArc(view, 0, 22, 34, -Math.PI * 0.76, -Math.PI * 0.24, PAL.voidDeep, 0.78, 5, 16);
    strokeArc(view, 0, 22, 34, -Math.PI * 0.76, -Math.PI * 0.24, PAL.goldBright, 0.9, 2.0, 16);

    const offsets = [
      { dx: -20, dy: 3 },
      { dx: 0, dy: -6 },
      { dx: 20, dy: 3 },
    ];
    const litColors = [PAL.lavenderGlow, PAL.violetBright, PAL.goldBright]; // ice-blue → royal sapphire → starlight gold

    for (let i = 0; i < 3; i++) {
      const ox = offsets[i].dx, oy = offsets[i].dy;
      const lit = i < count;
      if (lit) {
        const s = (i === count - 1 ? 1.2 * pulse : 1.06);
        view.circle(ox, oy, 10 * s).fill({ color: PAL.voidDeep, alpha: 0.82 });
        drawCrystal(view, ox, oy, 10.2 * s, 6.5 * s, -Math.PI / 2, litColors[i], 0.99);
        drawStar4(view, ox, oy, 9.0 * s, 2.0, PAL.cream, 0.99, 0);
      } else {
        view.circle(ox, oy, 6.8).fill({ color: PAL.voidDeep, alpha: 0.72 });
        drawCrystal(view, ox, oy, 6.8, 4.4, -Math.PI / 2, PAL.plum, 0.88, PAL.lavenderGlow);
      }
    }
  };

  redraw();
  game.addFx({
    view,
    update(ms) {
      if (!aliveFn() || !isWearing()) {
        beat.view = false;
        return true;
      }
      clockMs += ms;
      redraw();
      return false;
    },
  });
  beat.view = true;
}

/* =========================================================================
 * 7b. 鳴刻爆發 (chrono_chime wave) — Resonant Harmonic Bell-Chime Shockwave
 * ========================================================================= */
export function paintChronoChime(game, Graphics, point, radius, aliveFn) {
  const reduced = reducedMotion();
  const duration = 560;

  runGfx(game, Graphics, { x: point.x, y: point.y }, duration, (v, ms, t) => {
    const expand = easeOutQuart(Math.min(1, t * 1.55));
    const fade = Math.pow(1 - t, 1.28);
    const curR = radius * (0.32 + 0.68 * expand);

    // 1. Deep-plum translucent harmonic field flash
    v.circle(0, 0, curR).fill({ color: PAL.voidDeep, alpha: fade * 0.36 });
    v.circle(0, 0, curR * 0.65).fill({ color: PAL.violet, alpha: fade * 0.20 });

    // 2. Primary Harmonic Shockwave Ring
    v.circle(0, 0, curR).stroke({ color: PAL.voidDeep, alpha: fade * 0.95, width: 15 * fade + 3.8 });
    v.circle(0, 0, curR).stroke({ color: PAL.violetBright, alpha: fade * 0.97, width: 10 * fade + 2.4 });
    v.circle(0, 0, curR).stroke({ color: PAL.roseBright, alpha: fade * 0.94, width: 5.5 * fade + 1.5 });
    v.circle(0, 0, curR).stroke({ color: PAL.cream, alpha: fade, width: 2.8 * fade + 0.8 });

    // 3. Dual Counter-Phased Scalloped Sonic Chime Waves (雙重音波諧波環)
    const waveSteps = 72;
    const phase = reduced ? 0 : ms * 0.015;
    const amp1 = (6.0 + 5.2 * (1 - t)) * Math.min(1, t * 4);
    const waveR1 = curR * 0.83;
    for (let i = 0; i <= waveSteps; i++) {
      const a = (i / waveSteps) * Math.PI * 2;
      const rr = waveR1 + Math.sin(a * 12 + phase) * amp1;
      const wx = Math.cos(a) * rr, wy = Math.sin(a) * rr;
      if (i === 0) v.moveTo(wx, wy); else v.lineTo(wx, wy);
    }
    v.closePath().stroke({ color: PAL.goldBright, alpha: fade * 0.96, width: 3.2 * fade + 0.9 });

    const amp2 = (4.2 + 3.5 * (1 - t)) * Math.min(1, t * 4);
    const waveR2 = curR * 0.64;
    for (let i = 0; i <= waveSteps; i++) {
      const a = (i / waveSteps) * Math.PI * 2;
      const rr = waveR2 + Math.sin(a * 12 - phase) * amp2;
      const wx = Math.cos(a) * rr, wy = Math.sin(a) * rr;
      if (i === 0) v.moveTo(wx, wy); else v.lineTo(wx, wy);
    }
    v.closePath().stroke({ color: PAL.roseBright, alpha: fade * 0.86, width: 2.2 * fade + 0.6 });

    // 4. Inner Echo Bell Ring
    const innerR = curR * 0.44;
    v.circle(0, 0, innerR).stroke({ color: PAL.voidDeep, alpha: fade * 0.74, width: 5.2 * fade + 1.2 });
    v.circle(0, 0, innerR).stroke({ color: PAL.lavenderGlow, alpha: fade * 0.92, width: 2.6 * fade + 0.6 });

    // 5. 12 Harmonic Chime Rays
    for (let i = 0; i < 12; i++) {
      const a = (i * Math.PI) / 6 + (reduced ? 0 : t * 0.25);
      const major = i % 2 === 0;
      const rIn = curR * (major ? 0.20 : 0.40);
      const rOut = curR * (major ? 0.96 : 0.82);
      v.moveTo(Math.cos(a) * rIn, Math.sin(a) * rIn)
        .lineTo(Math.cos(a) * rOut, Math.sin(a) * rOut)
        .stroke({ color: major ? PAL.cream : PAL.goldBright, alpha: fade * (major ? 0.92 : 0.72), width: major ? 2.8 : 1.6 });
    }

    // 6. Central Bell-Chime Starburst
    const centerFade = Math.max(0, 1 - t * 1.95);
    if (centerFade > 0.01) {
      drawStar4(v, 0, 0, 34 * centerFade + 5, 6 * centerFade + 1.4, PAL.cream, centerFade, t * 2);
      drawStar4(v, 0, 0, 22 * centerFade + 3, 4.2 * centerFade + 1, PAL.goldBright, centerFade * 0.94, t * 2 + Math.PI / 4);
    }

    // 7. Orbiting Chime Crystal Shards & Starlight Sparkles
    if (!reduced) {
      for (let i = 0; i < 16; i++) {
        const a = (i * Math.PI * 2) / 16 + t * 0.5;
        const pr = curR * (0.94 + 0.14 * (i % 2));
        const px = Math.cos(a) * pr, py = Math.sin(a) * pr;
        if (i % 2 === 0) {
          drawStar4(v, px, py, 9 * fade + 2.4, 2.2, PAL.goldBright, fade * 0.98, a);
        } else {
          drawCrystal(v, px, py, 8 * fade + 2.0, 3.2 * fade + 0.8, a, i % 3 === 0 ? PAL.roseBright : PAL.lavenderGlow, fade * 0.94);
        }
      }
    }
  }, aliveFn);
}
