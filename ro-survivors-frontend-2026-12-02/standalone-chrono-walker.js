/** First-job playable slice. This module owns the prototype's rule and FX
 * definitions; the adapters in the shipped bundles only join the registries. */
import { CHRONO_JOB, CHRONO_PAW, CHRONO_MOON, CHRONO_SWEEP, isChronoSword } from "./standalone-chrono-talents.js";
import { swordRank, chronoSize, chronoCombatFx, chronoFieldSlow, chronoLeaveMark, resolveChronoPawHit, chronoRank, chronoRun, registerChronoOthers } from "./standalone-chrono-combat.js";
import { paintChronoPaw, paintChronoSweep, paintChronoMoon } from "./standalone-chrono-vfx.js";
export { CHRONO_JOB, CHRONO_PAW, CHRONO_MOON, isChronoSword };
export const CHRONO_SWORD_BODY = "chrono_walker_1_sword";
export const chronoBody = type => isChronoSword(type) ? CHRONO_SWORD_BODY : CHRONO_JOB;

// The first FX mock-up measured a standing body at 44 units, excluding tail
// and equipment. Both gameplay and the visible telegraph use the same radius.
const bodyWidth = 44;
const baseMelee = 36; // standard reference hit, scaled by native skill power
export const PAW = Object.freeze({ radius: 60, halfAngle: Math.PI / 4, cooldown: .9, windup: .2, damage: 1 });
export const SWEEP = Object.freeze({ radius:88, halfAngle:Math.PI/2, cooldown:4, windup:0, damage:.85 });
export const MOON = Object.freeze({ radius: 5 * bodyWidth, halfAngle: 2 * Math.PI / 3, cooldown: 6, windup: .2, delay: .4, slow: .35, damage: 1.35 });

export function inChronoSector(origin, angle, radius, halfAngle, target) {
  const dx = target.x - origin.x, dy = target.y - origin.y;
  if (dx * dx + dy * dy > radius * radius + 1e-6) return false;
  if (!dx && !dy) return true;
  return dx * Math.cos(angle) + dy * Math.sin(angle) >= Math.hypot(dx, dy) * Math.cos(halfAngle) - 1e-8;
}

export function chronoSlowFactor(enemy, time) {
  const moon = !enemy.def?.boss && !enemy.elite && enemy.chronoMoonSlowUntil > time ? 1 - MOON.slow : 1;
  return Math.min(moon,chronoFieldSlow(enemy,time));
}

function sectorTargets(game, point, angle, spec) {
  return [...new Set(game.enemiesInRadius(point.x, point.y, spec.radius))]
    .filter(enemy => !enemy.dead && !enemy.removed && !(enemy.hiddenUntil > game.time) &&
      inChronoSector(point, angle, spec.radius, spec.halfAngle, enemy) &&
      (!game.walk || game.walk.lineClear(point.x, point.y, enemy.x, enemy.y)));
}

function closest(origin, targets) {
  let best, distance = Infinity;
  for (const enemy of targets) {
    const d = Math.hypot(enemy.x - origin.x, enemy.y - origin.y);
    if (d < distance) { best = enemy; distance = d; }
  }
  return best;
}

// Mirror the native nominal movement speed in the world update (including
// pm=1.3). The parity test guards this against changes to the bundled engine.
// Use the old tolerance when running without a complete native speed stat.
// A small timing allowance covers the discrete windup callback.
export function chronoPawTravelLimit(game) {
  const minimum = 150 * PAW.windup;
  const maxTravel = 65;
  const classSpeed = game.classDef?.speed;
  if (!Number.isFinite(classSpeed)) return minimum;
  const buff = key => game.buffValue?.(key) ?? 0;
  const speed = classSpeed * 1.3 * (game.stats?.speedMult ?? 1)
    * (1 + buff("speed"))
    * (game.punkUntil > game.time ? 1 + (game.stats?.ext?.punkSpeed ?? 0) : 1)
    * (1 - buff("slow"))
    * (game.hiddenUntil > game.time && buff("advancedChase") <= 0 ? 1.3 : 1);
  return Number.isFinite(speed)
    ? Math.min(maxTravel, Math.max(minimum, speed * PAW.windup * 1.15))
    : minimum;
}
function resolvePaw(game, point, facing, area, start) {
  const current = closest(point, sectorTargets(game, point, facing, area));
  if (current) return current;
  const { origin, target, travelLimit } = start;
  // Preserve the start allowance if a buff expires during the windup;
  // also allow normal movement when a speed buff begins before impact.
  // This only applies to the original live target in the original sector.
  const limit = Math.max(travelLimit, chronoPawTravelLimit(game));
  if (Math.hypot(point.x - origin.x, point.y - origin.y) > limit + 1e-6) return;
  if (!sectorTargets(game, origin, facing, area).includes(target)) return;
  if (game.walk && !game.walk.lineClear(point.x, point.y, target.x, target.y)) return;
  return target;
}

export function registerChronoSkills(registry, Weapon, adapters) {
  const {Graphics}=adapters,fx=chronoCombatFx(adapters);
  registerChronoOthers(registry,Weapon,fx);
  for (const [id, name, desc, spec] of [
    [CHRONO_PAW, "踏步出爪", "向前方最近的一名敵人出爪，造成一次 100% 近戰物理傷害。", PAW],
    [CHRONO_SWEEP, "橫掃爪", "前方 180°、88 px 橫掃一次，造成 85% 近戰物理傷害。", SWEEP],
    [CHRONO_MOON, "月半月半斬", "持劍時，第一道半月緩速範圍內普通敵人，0.4 秒後在原地對 240° 扇區內敵人造成一次 135% 近戰物理傷害。", MOON],
  ]) {
    const lunar = spec === MOON, sweep = spec === SWEEP;
    const type = lunar || sweep ? "aoe" : "single";
    const tags = ["physical", "melee", lunar || sweep ? "area" : "single", "neutral"];
    const geometry = (game,mod)=>({
      ...spec,
      radius:spec.radius*chronoSize(game,mod,type==="single"?"reach":"area"),
      halfAngle:spec.halfAngle+(sweep?chronoRank(game,"sweep_arc")*Math.PI/72:0),
    });
    class ChronoAttack extends Weapon {
      constructor() {
        super(id);
        this.type = type;
        this.tags = tags;
        this.noRepeat = true;
        this.cfg = { dmg: () => baseMelee * spec.damage };
      }
      aspects() { return ["dmg","cd",type==="single"?"reach":"area"]; }
      cooldown() { return spec.cooldown; }
      finalCooldown(game) {
        if (!sweep) return super.finalCooldown(game);
        const previous = this.cdBase;
        this.cdBase = spec.cooldown - .15 * swordRank(game,"sword_flow");
        try { return super.finalCooldown(game); } finally { this.cdBase = previous; }
      }
      // Generic extra-target buffs cannot alter the designed hit count.
      usesTargetCharge() { return false; }
      targetInfo() { return lunar || sweep ? "area" : { n: 1, grows: false }; }
      fireBoosted() {} // not an eligible auxiliary/echo cast
      aim(game) {
        if (!chronoRun(game) || game.player.dead ||
            (lunar && !isChronoSword(game.loadout.weapon?.wtype))) return null;
        const origin = { x: game.player.x, y: game.player.y };
        const angle = Math.atan2(game.player.facingY ?? 1, game.player.facingX ?? 0);
        const area = geometry(game,this.mod(game));
        const targets = sectorTargets(game, origin, angle, area);
        if (!targets.length) return null;
        const aim = { kind: "self", r: area.radius };
        if (id === CHRONO_PAW) aim.pawStart = { origin, target: closest(origin, targets), travelLimit: chronoPawTravelLimit(game) };
        return aim;
      }
      step(dt, game) {
        // A busy animation isn't a failed aim. Leave the weapon ready without
        // charging a cast, then let the native step recheck targets on release.
        if (this.timer <= dt && !this.casting && !game.disabledSkills?.has(this.id)) {
          const player = game.player;
          const readyAt = this.poseReadyAt ?? game.time;
          const busy = player.chronoPose && player.castLock > 0;
          const older = !busy && game.weapons.some(w =>
            w.poseReadyAt < readyAt && w.timer <= dt && !game.disabledSkills?.has(w.id));
          if (busy || older) {
            this.poseReadyAt = readyAt;
            this.timer = 0;
            this.waiting = true;
            return;
          }
        }
        this.poseReadyAt = undefined;
        return super.step(dt, game);
      }
      fire(game) {
        const aim = this.aim(game);
        if (!aim) return false;
        const facing = Math.atan2(game.player.facingY ?? 1, game.player.facingX ?? 0);
        const existing = game.player.chronoPose;
        if (existing && game.player.castLock > 0) return false;
        const action = lunar ? "chrono_moon_cast" : "attack";
        const mod = this.mod(game), area = geometry(game,mod);
        // The actor clears an expired pose on the next update. A same-tick
        // hand-off must carry the original sword sheets across chained claws.
        const sheets = existing?.restore ?? game.player.sprite.sheets;
        if (lunar && existing?.restore) game.player.sprite.setSheets(sheets);
        const restore = !lunar && sheets?.chronoPawBody ? sheets : undefined;
        if (restore) game.player.sprite.setSheets({ ...sheets, body: sheets.chronoPawBody });
        game.player.sprite.play(action, false, true);
        game.player.castLock = lunar ? 1000 : sweep ? 350 : 500;
        // Sweep shares the five paw frames, but has a shorter recovery window.
        // Keep the original hit time and the next skill's release tick.
        game.player.sprite.speed = sweep ? (game.player.sprite.duration || 500) / game.player.castLock : 1;
        game.player.chronoPose = { x: Math.cos(facing), y: Math.sin(facing), restore };
        this.cdExtra = spec.windup; // interval measured from the first visible slash
        const swordBonus = .04 * swordRank(game, sweep ? "sword_sweep" : lunar ? "sword_moon" : "sword_paw");
        const damage = this.cfg.dmg() * (1 + mod.dmg);
        const hit = (point, enemy, bonus=0) => game.damageEnemy(enemy, damage*(1+bonus+((sweep || enemy.elite || enemy.def?.boss) ? swordBonus : 0)), {
          ...mod.hit, src: id, power: this.power(game), fromX: point.x, fromY: point.y,
        });
        const active = () => !game.player.dead && game.state !== "over" && game.state !== "cutscene";
        const onFirst = () => {
          if (!active()) return;
          const point = { x: game.player.x, y: game.player.y };
          if (sweep) {
            for (const enemy of sectorTargets(game, point, facing, area)) hit(point,enemy);
            paint(game,Graphics,point,facing,area,"sweep");
            return;
          }
          if (!lunar) {
            chronoLeaveMark(game,point,fx);
            const enemy = resolvePaw(game, point, facing, area, aim.pawStart);
            if (enemy) {
              resolveChronoPawHit(game,enemy,bonus=>hit(point,enemy,bonus));
              fx.claw(game,enemy);
              paint(game, Graphics, { x: enemy.x, y: enemy.y }, facing, PAW, "claw");
            }
            return;
          }
          for (const enemy of sectorTargets(game, point, facing, area)) {
            if (!enemy.def?.boss && !enemy.elite) enemy.chronoMoonSlowUntil = Math.max(enemy.chronoMoonSlowUntil ?? 0, game.time + spec.delay);
          }
          paint(game, Graphics, point, facing, area, "mark");
          game.schedule(spec.delay, () => {
            if (!active()) return;
            for (const enemy of sectorTargets(game, point, facing, area)) hit(point, enemy);
            paint(game, Graphics, point, facing, area, "burst");
          });
        };
        if(spec.windup)game.schedule(spec.windup,onFirst);else onFirst();
        return true;
      }
    }
    registry[id] = { id, name, icon: id, type, tags, desc: () => desc, kind: "weapon", maxLevel: 8,
      ...(lunar ? { weapons: ["검", "양손검"] } : {}), create: () => new ChronoAttack() };
  }
}

function paint(game, Graphics, point, angle, spec, phase) {
  if (!Graphics || !game.fxRoom()) return;
  if (phase === "mark" || phase === "burst") {
    paintChronoMoon(game, Graphics, point, angle, spec, phase);
  } else if (phase === "sweep") {
    paintChronoSweep(game, Graphics, point, angle, spec);
  } else {
    paintChronoPaw(game, Graphics, point, angle);
  }
}
