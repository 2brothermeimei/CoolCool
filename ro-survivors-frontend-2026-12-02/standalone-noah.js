// Playable class 「諾亞」 (Noah):
//   - 1st job: 諾亞 (noah), Job Lv cap 70
//   - 2nd job: 兔行者 (rabbit_walker), Job Lv cap 70, pink ground aura ring
//   - Advanced job: 超新星諾亞 (supernova_noah), glow + starry constellation ring
//   - Account-permanent unlock for 30,000 Kafra coins (currency from selling items)
//   - Upper-tier bonus: +10 to all base stats (STR/AGI/VIT/INT/DEX/LUK)
//   - Equips ALL weapons; ignores weapon-type restrictions for all learned passives/skills
//   - Weapon-based bunny forms: unarmed -> bare, melee -> briefcase, 二弟的閻魔刀 -> the sword, ranged -> pink lace winged-heart basketball (+ rotating pink basketball projectile)
//   - Omni cross-class skill trees (1st -> all 1st-job skills, 2nd -> all 2nd-job skills, Adv -> all advanced skills)
//   - Learned-only in-run level-up card pool + Noah-only unlimited Banish 「諾亞不喜歡這個」

export const NOAH_JOB_ID = "noah";
export const RABBIT_WALKER_JOB_ID = "rabbit_walker";
export const SUPERNOVA_NOAH_ID = "supernova_noah";
export const NOAH_UNLOCK_COST = 30000;
export const NOAH_UNLOCK_KEY = "noah";
export const NOAH_JOB_CAP = 70;
export const NOAH_STAT_BONUS = 10;

export const NOAH_RANGED_WTYPES = Object.freeze(new Set([
  "활", "권총", "라이플", "샷건", "수리검", "롯드", "악기",
]));

export const NOAH_ENMA_ID = 1199;
export const NOAH_FALLBACK_SKILLS = Object.freeze(["bash", "firebolt", "double_strafe"]);

export function isNoahJob(job) {
  return job === NOAH_JOB_ID || job === RABBIT_WALKER_JOB_ID || job === SUPERNOVA_NOAH_ID;
}

export function isNoahCharacter(character) {
  return isNoahJob(character?.job) || isNoahJob(character?.promotion);
}

export function noahStatBonus(character) {
  return isNoahCharacter(character) ? NOAH_STAT_BONUS : 0;
}

export function noahJobCap(job, hasAdvanced = false) {
  if (hasAdvanced && isNoahJob(job)) return 100;
  if (job === NOAH_JOB_ID || job === RABBIT_WALKER_JOB_ID) return NOAH_JOB_CAP;
  return null;
}

export function noahTier(character) {
  if (!character) return 0;
  if (character.advancedJob === SUPERNOVA_NOAH_ID) return 3;
  if (character.job === RABBIT_WALKER_JOB_ID || character.promotion === RABBIT_WALKER_JOB_ID) return 2;
  if (character.job === NOAH_JOB_ID) return 1;
  return 0;
}

export function noahAuraSettings(character) {
  const tier = noahTier(character);
  const cfg = character?.noahAura;
  return {
    rabbitWalker: tier >= 2 && cfg?.rabbitWalker !== false,
    supernova: tier >= 3 && cfg?.supernova !== false,
  };
}

export function setNoahAuraSetting(character, key, enabled) {
  if (!character || typeof character !== "object") return null;
  if (key !== "rabbitWalker" && key !== "supernova") return null;
  const prev = character.noahAura && typeof character.noahAura === "object" ? character.noahAura : {};
  character.noahAura = { ...prev, [key]: Boolean(enabled) };
  return noahAuraSettings(character);
}

export function hasVisibleNoahAura(character) {
  const s = noahAuraSettings(character);
  return s.rabbitWalker || s.supernova;
}

function resolveNoahAuraFlags(tierOrChar, options = null) {
  if (tierOrChar && typeof tierOrChar === "object") {
    return noahAuraSettings(tierOrChar);
  }
  const tier = Number(tierOrChar) || 0;
  return {
    rabbitWalker: tier >= 2 && options?.rabbitWalker !== false,
    supernova: tier >= 3 && options?.supernova !== false,
  };
}

export function noahBodyForWeapon(wtype, weapon) {
  if (!wtype) return "noah";
  if (weapon === NOAH_ENMA_ID) return "noah_enma"; // 二弟的閻魔刀: the sword itself in his paw
  return NOAH_RANGED_WTYPES.has(wtype) ? "noah_ball" : "noah_bag";
}

export function isNoahRangedWeapon(wtype) {
  return !!wtype && NOAH_RANGED_WTYPES.has(wtype);
}

// Account-permanent 30,000 Kafra coin unlock
export function isNoahUnlocked(stash) {
  return Boolean(Array.isArray(stash?.unlocks) && stash.unlocks.includes(NOAH_UNLOCK_KEY));
}

export function unlockNoahWithKafra({ getStash, saveStash, spendKafra }) {
  const stash = getStash();
  if (!stash) return { ok: false, reason: "no_stash" };
  if (isNoahUnlocked(stash)) {
    return { ok: true, already: true, spent: 0, remaining: stash.kafra ?? 0 };
  }
  const have = Math.max(0, Math.round(Number(stash.kafra ?? 0)));
  if (have < NOAH_UNLOCK_COST) {
    return { ok: false, reason: "insufficient_kafra", need: NOAH_UNLOCK_COST, have };
  }
  if (typeof spendKafra === "function") {
    spendKafra(-NOAH_UNLOCK_COST);
  }
  const updated = getStash();
  const nextUnlocks = Array.isArray(updated.unlocks) ? [...updated.unlocks] : [];
  if (!nextUnlocks.includes(NOAH_UNLOCK_KEY)) nextUnlocks.push(NOAH_UNLOCK_KEY);
  updated.unlocks = nextUnlocks;
  if (typeof spendKafra !== "function") {
    updated.kafra = Math.max(0, Math.round((updated.kafra ?? 0) - NOAH_UNLOCK_COST));
  }
  saveStash(updated);
  return { ok: true, already: false, spent: NOAH_UNLOCK_COST, remaining: updated.kafra ?? 0 };
}

// Localization helper matching the game's 5-language convention (es, en, zh, pt, ja)
export function noahLangText(es, en, zh, pt = en, ja = en) {
  const lang = typeof document !== "undefined" ? (document.documentElement?.lang || "zh") : "zh";
  const l = lang.toLowerCase();
  if (l.startsWith("zh")) return zh;
  if (l.startsWith("es")) return es;
  if (l.startsWith("pt")) return pt;
  if (l.startsWith("ja")) return ja;
  return en;
}

export function noahBanishLabel() {
  return noahLangText(
    "A Noah no le gusta esto",
    "Noah doesn't like this",
    "諾亞不喜歡這個",
    "Noah não gosta disso",
    "ノアはこれが嫌い",
  );
}

export function noahBanishTitle() {
  return noahLangText(
    "Destierra esta habilidad durante la partida (usos ilimitados, exclusivo de Noah).",
    "Banish this skill for the rest of the run (unlimited uses, Noah exclusive).",
    "將此技能移出本局抽卡池（無次數限制，諾亞專屬）。",
    "Bane esta habilidade pelo resto da partida (usos ilimitados, exclusivo de Noah).",
    "このスキルを今回のプレイから除外します（回数無制限・ノア専用）。",
  );
}

// Filter Noah's in-run skill pool so only learned/invested skills appear
// (with a safe fallback when a brand-new Lv 1 Noah hasn't learned any skills yet).
export function noahSkillPool(learned, skillsRegistry) {
  const valid = [...new Set((learned ?? []).filter(id => skillsRegistry?.[id]?.create))];
  const list = valid.length ? valid : NOAH_FALLBACK_SKILLS.filter(id => skillsRegistry?.[id]?.create);
  return list.map(id => ({ id, max: skillsRegistry[id].maxLevel }));
}

// Noah-only unlimited banish helper (soft-lock safe)
export function canNoahBanishCard(card, hand, hasReplacement = true) {
  if (!card || card.id === "potion") return false;
  if (!Array.isArray(hand)) return true;
  const nonPotion = hand.filter(c => c && c.id !== "potion");
  if (nonPotion.length <= 1 && !hasReplacement) return false;
  return true;
}

export function performNoahBanish(game, card, hand) {
  if (!game || !card || card.id === "potion") return { ok: false, replacement: null };
  const others = [...game.freshChoices(), ...game.upgradeChoices()]
    .filter(n => n.id !== card.id && !hand.some(o => o.id === n.id));
  if (!canNoahBanishCard(card, hand, others.length > 0)) {
    return { ok: false, replacement: null };
  }
  game.banished.add(card.id);
  game.focused.delete(card.id);
  const replacement = others.length ? game.takeChoice(others) : null;
  return { ok: true, replacement };
}

// Build Noah's 1st-job omni talent tree (4 branches covering ALL 1st-job skills + omni passives)
// and Rabbit Walker's 2nd-job omni talent tree (3 branches covering ALL 2nd-job skills).
const FIRST_BRANCH_JOBS = [
  ["swordsman", "merchant", "taekwon"],
  ["mage", "acolyte"],
  ["archer", "thief", "ninja", "gunslinger"],
];

const SECOND_BRANCH_JOBS = [
  ["knight", "crusader", "monk", "blacksmith", "star_gladiator"],
  ["wizard", "sage", "priest", "alchemist", "soul_linker"],
  ["hunter", "bard", "assassin", "rogue"],
];

// 哈亞酷 / 摸頭哈亞酷 (Noah 1st-job omni passives)
export const HAYAKU_MAX_RANK = 10;
export const HAYAKU_HASTE_PER_RANK = 0.6;
export const HEADPAT_HAYAKU_MAX_RANK = 10;
export const HEADPAT_HAYAKU_CUT_PER_RANK = 0.05;

export function headpatHayakuCooldownMult(rank) {
  const r = Math.max(0, Math.min(HEADPAT_HAYAKU_MAX_RANK, Math.floor(Number(rank) || 0)));
  return Math.round((1 - HEADPAT_HAYAKU_CUT_PER_RANK * r) * 1000) / 1000;
}

// Applied by the shared skill cooldown formula (soul_linker finalCooldown),
// which covers every skill and the basic attack of every battle mode.
export function noahHeadpatCooldown(stats, cooldown) {
  const mult = stats?.ext?.noahHeadpatCdMult;
  return typeof mult === "number" && mult > 0 && mult < 1 ? cooldown * mult : cooldown;
}

// ---------------------------------------------------------------------------
// 兔行者 (2nd job) specialization passives: two maxRank-10 passives per branch.
// Stat parts live on the talent `stat`; triggered parts store their rank on
// stats.ext and run from the battle hooks (registerNoahSecondPassiveHooks).
export const NOAH_2ND_PASSIVE_MAX_RANK = 10;
export const NOAH_COMBO_EVERY = 5;            // 連環兔踢: every 5th melee / basic hit
export const NOAH_COMBO_BONUS_PER_RANK = 0.08;
export const NOAH_COMBO_MELEE_DMG_PER_RANK = 0.02;
export const NOAH_GUARD_REDUCTION_PER_RANK = 0.015;
export const NOAH_GUARD_COUNTER_CHANCE_PER_RANK = 0.03;
export const NOAH_GUARD_COUNTER_MULT = 1.5;
export const NOAH_GUARD_COUNTER_RADIUS = 130;
export const NOAH_RESONANCE_CHANCE_PER_RANK = 0.03;
export const NOAH_RESONANCE_SPLASH = 0.5;
export const NOAH_RESONANCE_TARGETS = 3;
export const NOAH_RESONANCE_RADIUS = 150;
export const NOAH_SOUL_MAX_STACKS = 10;
export const NOAH_SOUL_PER_STACK_PER_RANK = 0.01;
export const NOAH_SOUL_SECONDS = 6;
export const NOAH_SHADOW_CHANCE_PER_RANK = 0.03;
export const NOAH_SHADOW_MARK_PER_RANK = 0.03;
export const NOAH_SHADOW_MARK_SECONDS = 4;
export const NOAH_VENOM_CHANCE_PER_RANK = 0.025;
export const NOAH_VENOM_POISON_PER_RANK = 0.3;

const clampPassiveRank = rank => Math.max(0, Math.min(NOAH_2ND_PASSIVE_MAX_RANK, Math.floor(Number(rank) || 0)));
const passivePct = v => String(Math.round(v * 1000) / 10);

function hitTags(game, opts) {
  const src = opts?.src;
  if (!src || typeof game?.skillDef !== "function") return [];
  try { return game.skillDef(src)?.tags ?? []; } catch { return []; }
}

// Direct hits only: skip splash / echo parts and damage dealt by these passives.
function isDirectHit(opts, damage) {
  return damage > 0 && !opts?.part && !opts?.noahPassive;
}

function isMeleeOrBasic(game, opts) {
  return opts?.src === game.basicAttack || hitTags(game, opts).includes("melee");
}

function dealPassiveDamage(game, enemy, amount, src, label) {
  if (!enemy || enemy.dead || !(amount > 0)) return;
  game.damageEnemy(enemy, amount, { src, part: label, final: true, noahPassive: true, fromX: enemy.x, fromY: enemy.y });
}

// 連環兔踢 (兔行武神)
export function noahComboKick(game, enemy, damage, opts) {
  const rank = clampPassiveRank(game?.stats?.ext?.noahComboKick);
  if (!rank || !isDirectHit(opts, damage) || !isMeleeOrBasic(game, opts)) return false;
  const hits = (game._noahComboHits ?? 0) + 1;
  if (hits < NOAH_COMBO_EVERY) { game._noahComboHits = hits; return false; }
  game._noahComboHits = 0;
  dealPassiveDamage(game, enemy, damage * NOAH_COMBO_BONUS_PER_RANK * rank, opts?.src, "連環兔踢");
  return true;
}

// 武神兔盾 counter (兔行武神): called from the hurt hooks after damage is taken.
export function noahGuardCounter(game, attacker) {
  const rank = clampPassiveRank(game?.stats?.ext?.noahGuardCounter);
  if (!rank || !attacker || attacker.dead || game.hp <= 0) return false;
  if (Math.random() >= NOAH_GUARD_COUNTER_CHANCE_PER_RANK * rank) return false;
  const power = Math.max(game.stats.powerMelee ?? 1, 1);
  const amount = Math.max(1, (game.stats.maxHp ?? 0) * 0.05 * NOAH_GUARD_COUNTER_MULT * power);
  const radius = NOAH_GUARD_COUNTER_RADIUS * (game.stats.areaMult ?? 1);
  const targets = new Set([attacker]);
  for (const e of game.enemiesInRadius?.(attacker.x, attacker.y, radius) ?? []) targets.add(e);
  for (const e of targets) dealPassiveDamage(game, e, amount, undefined, "武神兔盾");
  return true;
}

// 星兔共鳴 (兔行大賢)
export function noahStarResonance(game, enemy, damage, opts) {
  const rank = clampPassiveRank(game?.stats?.ext?.noahStarResonance);
  if (!rank || !isDirectHit(opts, damage) || !hitTags(game, opts).includes("magic")) return 0;
  if (Math.random() >= NOAH_RESONANCE_CHANCE_PER_RANK * rank) return 0;
  const radius = NOAH_RESONANCE_RADIUS * (game.stats.areaMult ?? 1);
  const near = (game.enemiesInRadius?.(enemy.x, enemy.y, radius) ?? [])
    .filter(e => e !== enemy && !e.dead)
    .sort((a, b) => ((a.x - enemy.x) ** 2 + (a.y - enemy.y) ** 2) - ((b.x - enemy.x) ** 2 + (b.y - enemy.y) ** 2))
    .slice(0, NOAH_RESONANCE_TARGETS);
  for (const e of near) dealPassiveDamage(game, e, damage * NOAH_RESONANCE_SPLASH, opts?.src, "星兔共鳴");
  return near.length;
}

// 月兔靈契 (兔行大賢)
export function noahSoulPactKill(game) {
  const rank = clampPassiveRank(game?.stats?.ext?.noahSoulPact);
  if (!rank) return 0;
  const alive = game._noahSoulUntil > game.time ? (game._noahSoulStacks ?? 0) : 0;
  game._noahSoulStacks = Math.min(NOAH_SOUL_MAX_STACKS, alive + 1);
  game._noahSoulUntil = game.time + NOAH_SOUL_SECONDS;
  return game._noahSoulStacks;
}

export function noahSoulPactMult(game, opts) {
  const rank = clampPassiveRank(game?.stats?.ext?.noahSoulPact);
  if (!rank || !(game._noahSoulUntil > game.time) || !hitTags(game, opts).includes("magic")) return 1;
  return 1 + (game._noahSoulStacks ?? 0) * NOAH_SOUL_PER_STACK_PER_RANK * rank;
}

// 兔影穿心 (兔行影射手)
export function noahShadowPierce(game, enemy, damage, opts) {
  const rank = clampPassiveRank(game?.stats?.ext?.noahShadowPierce);
  if (!rank || !isDirectHit(opts, damage) || enemy?.dead) return false;
  const tags = hitTags(game, opts);
  const ranged = tags.includes("projectile") || tags.includes("ranged") || tags.includes("ranged_strike");
  if (!ranged || !tags.includes("physical")) return false;
  if (Math.random() >= NOAH_SHADOW_CHANCE_PER_RANK * rank) return false;
  enemy.addMark?.("noah_shadow_pierce", NOAH_SHADOW_MARK_PER_RANK * rank, game.time + NOAH_SHADOW_MARK_SECONDS, game.time);
  return true;
}

// 毒兔潛襲 (兔行影射手)
export function noahVenomAmbush(game, enemy, damage, opts) {
  const rank = clampPassiveRank(game?.stats?.ext?.noahVenomAmbush);
  if (!rank || !isDirectHit(opts, damage) || enemy?.dead) return false;
  if (Math.random() >= NOAH_VENOM_CHANCE_PER_RANK * rank) return false;
  game.applyStatus?.(enemy, { src: opts?.src, poison: NOAH_VENOM_POISON_PER_RANK * rank, power: game.stats.powerRanged ?? game.stats.powerMelee, tags: { poison: "毒兔潛襲" } });
  return true;
}

let noahSecondHooksRegistered = false;
export function registerNoahSecondPassiveHooks(hooks) {
  if (!hooks || noahSecondHooksRegistered) return;
  noahSecondHooksRegistered = true;
  hooks.hit.push((game, enemy, damage, opts) => {
    if (!game?.stats?.ext) return;
    noahComboKick(game, enemy, damage, opts);
    noahStarResonance(game, enemy, damage, opts);
    noahShadowPierce(game, enemy, damage, opts);
    noahVenomAmbush(game, enemy, damage, opts);
  });
  hooks.kill.push(game => { if (game?.stats?.ext?.noahSoulPact) noahSoulPactKill(game); });
  hooks.damageMult.push((game, enemy, opts) => (game?.stats?.ext?.noahSoulPact ? noahSoulPactMult(game, opts) : 1));
  hooks.hurt.push((game, damage, attacker) => {
    if (damage > 0 && game?.stats?.ext?.noahGuardCounter) noahGuardCounter(game, attacker);
    return damage;
  });
  hooks.start.push(game => { if (game) { game._noahComboHits = 0; game._noahSoulStacks = 0; game._noahSoulUntil = -1; } });
}

function noahSecondPassives(P, branch) {
  const R = NOAH_2ND_PASSIVE_MAX_RANK;
  if (branch === 0) {
    return [
      P(7, 2, "s0_combo_kick", {
        name: "連環兔踢", icon: "noah_combo_kick", maxRank: R,
        stat: (s, r) => { s.powerMelee += NOAH_COMBO_MELEE_DMG_PER_RANK * r; (s.ext ??= {}).noahComboKick = r; },
        desc: r => `近戰威力 +${passivePct(NOAH_COMBO_MELEE_DMG_PER_RANK * r)}%。普攻或近戰技能每命中 ${NOAH_COMBO_EVERY} 次，第 ${NOAH_COMBO_EVERY} 擊追加該次傷害 ${passivePct(NOAH_COMBO_BONUS_PER_RANK * r)}% 的「連環兔踢」（每級 +${passivePct(NOAH_COMBO_BONUS_PER_RANK)}%，滿級 ${R} 級 +${passivePct(NOAH_COMBO_BONUS_PER_RANK * R)}%）。`,
      }),
      P(7, 3, "s0_guard_counter", {
        name: "武神兔盾", icon: "noah_guard_counter", maxRank: R,
        stat: (s, r) => { s.damageReduction += NOAH_GUARD_REDUCTION_PER_RANK * r; (s.ext ??= {}).noahGuardCounter = r; },
        desc: r => `受到的傷害 -${passivePct(NOAH_GUARD_REDUCTION_PER_RANK * r)}%。被敵人擊中時有 ${passivePct(NOAH_GUARD_COUNTER_CHANCE_PER_RANK * r)}% 機率以武神兔盾反擊，對攻擊者及其周圍敵人造成最大 HP 5% × ${Math.round(NOAH_GUARD_COUNTER_MULT * 100)}% × 近戰威力的傷害（反擊機率每級 +${passivePct(NOAH_GUARD_COUNTER_CHANCE_PER_RANK)}%，滿級 ${R} 級 ${passivePct(NOAH_GUARD_COUNTER_CHANCE_PER_RANK * R)}%；減傷滿級 ${passivePct(NOAH_GUARD_REDUCTION_PER_RANK * R)}%）。`,
      }),
    ];
  }
  if (branch === 1) {
    return [
      P(7, 2, "s1_star_resonance", {
        name: "星兔共鳴", icon: "noah_star_resonance", maxRank: R,
        stat: (s, r) => { s.powerMagic += 0.02 * r; (s.ext ??= {}).noahStarResonance = r; },
        desc: r => `魔法威力 +${2 * r}%。魔法傷害命中時有 ${passivePct(NOAH_RESONANCE_CHANCE_PER_RANK * r)}% 機率引發星兔共鳴，對目標周圍最多 ${NOAH_RESONANCE_TARGETS} 名敵人造成該次傷害 ${passivePct(NOAH_RESONANCE_SPLASH)}% 的共鳴傷害（觸發機率每級 +${passivePct(NOAH_RESONANCE_CHANCE_PER_RANK)}%，滿級 ${R} 級 ${passivePct(NOAH_RESONANCE_CHANCE_PER_RANK * R)}%）。`,
      }),
      P(7, 3, "s1_soul_pact", {
        name: "月兔靈契", icon: "noah_soul_pact", maxRank: R,
        stat: (s, r) => { (s.ext ??= {}).noahSoulPact = r; },
        desc: r => `每擊殺一名敵人獲得 1 層「靈契」（最多 ${NOAH_SOUL_MAX_STACKS} 層，${NOAH_SOUL_SECONDS} 秒內未擊殺則清空）。每層靈契使魔法傷害 +${passivePct(NOAH_SOUL_PER_STACK_PER_RANK * r)}%（每級 +${passivePct(NOAH_SOUL_PER_STACK_PER_RANK)}%），滿級 ${R} 級每層 +${passivePct(NOAH_SOUL_PER_STACK_PER_RANK * R)}%、滿 ${NOAH_SOUL_MAX_STACKS} 層共 +${passivePct(NOAH_SOUL_PER_STACK_PER_RANK * R * NOAH_SOUL_MAX_STACKS)}%。`,
      }),
    ];
  }
  return [
    P(6, 0, "s2_shadow_pierce", {
      name: "兔影穿心", icon: "noah_shadow_pierce", maxRank: R,
      stat: (s, r) => { s.critChance += 0.01 * r; s.critMult += 0.04 * r; (s.ext ??= {}).noahShadowPierce = r; },
      desc: r => `暴擊率 +${r}%、暴擊傷害倍率 +${(0.04 * r).toFixed(2)}（滿級 ${R} 級暴擊率 +${R}%、暴擊傷害倍率 +${(0.04 * R).toFixed(2)}）。遠程物理攻擊命中時有 ${passivePct(NOAH_SHADOW_CHANCE_PER_RANK * r)}% 機率留下「穿心」弱點 ${NOAH_SHADOW_MARK_SECONDS} 秒，使其受到的所有傷害 +${passivePct(NOAH_SHADOW_MARK_PER_RANK * r)}%（滿級 ${R} 級機率 ${passivePct(NOAH_SHADOW_CHANCE_PER_RANK * R)}%、受傷 +${passivePct(NOAH_SHADOW_MARK_PER_RANK * R)}%）。`,
    }),
    P(6, 1, "s2_venom_ambush", {
      name: "毒兔潛襲", icon: "noah_venom_ambush", maxRank: R,
      stat: (s, r) => { s.dotDmg = (s.dotDmg ?? 0) + 0.03 * r; (s.ext ??= {}).noahVenomAmbush = r; },
      desc: r => `持續傷害（中毒、流血、燃燒）+${3 * r}%。任何直接命中有 ${passivePct(NOAH_VENOM_CHANCE_PER_RANK * r)}% 機率使目標中毒約 3 秒，毒素強度 ${(NOAH_VENOM_POISON_PER_RANK * r).toFixed(1)}（觸發機率每級 +${passivePct(NOAH_VENOM_CHANCE_PER_RANK)}%，滿級 ${R} 級 ${passivePct(NOAH_VENOM_CHANCE_PER_RANK * R)}%、毒素強度 ${(NOAH_VENOM_POISON_PER_RANK * R).toFixed(1)}）。`,
    }),
  ];
}

export function registerNoahTalentTrees({ registerTree, firstSkillsByJob, secondSkillsByJob, skillsRegistry, helpers }) {
  const { P, se, la, cs } = helpers;

  const makeSkillNode = (skillId, row, col, keyPrefix) => {
    const def = skillsRegistry[skillId];
    if (!def) return null;
    const isBuff = def.type === "buff" || def.type === "control";
    const modPer = isBuff ? { cd: 0.05, duration: 0.08 } : { dmg: 0.08, cd: 0.03 };
    return P(row, col, `${keyPrefix}_${skillId}`, {
      name: def.name,
      icon: def.icon,
      maxRank: 3,
      learn: skillId,
      mod: { skill: skillId, per: modPer },
      desc: rank => isBuff
        ? `解鎖並強化「${def.name}」：冷卻加速 +${rank * 5}%、持續時間 +${rank * 8}%。`
        : `解鎖並強化「${def.name}」：傷害 +${rank * 8}%、冷卻加速 +${rank * 3}%。`,
    });
  };

  // 1st job: 諾亞 (4 omni branches: Vanguard, Arcane, Marksman & Shadow, Omni Passives)
  const firstBranches = [
    {
      name: "近戰武技",
      icon: "sm_bash",
      desc: "習得劍士、商人、跆拳全一轉近戰與衝鋒技能，跨職自由混搭。",
      jobs: FIRST_BRANCH_JOBS[0],
    },
    {
      name: "元素聖光",
      icon: "mg_firebolt",
      desc: "習得法師、服事全一轉元素魔法與聖光輔助技能。",
      jobs: FIRST_BRANCH_JOBS[1],
    },
    {
      name: "遠程奇襲",
      icon: "ac_double",
      desc: "習得弓箭手、盜賊、忍者、槍手全一轉遠程與暗襲技能。",
      jobs: FIRST_BRANCH_JOBS[2],
    },
  ].map((meta, bi) => {
    const skillIds = [...new Set(meta.jobs.flatMap(j => firstSkillsByJob[j] ?? []))].filter(id => skillsRegistry[id]?.create);
    const talents = [];
    skillIds.forEach((sid, idx) => {
      const node = makeSkillNode(sid, Math.floor(idx / 4), idx % 4, `f${bi}`);
      if (node) talents.push(node);
    });
    return { name: meta.name, icon: meta.icon, desc: meta.desc, talents };
  });

  // Branch 3: Omni Passives (cross-class weapon-gated passives & universal boosts)
  const omniPassives = [
    P(0, 0, "omni_might", {
      name: "兔兔全能之力", icon: "sm_sword", maxRank: 5,
      stat: (s, r) => { s.powerMelee += 0.05 * r; s.powerRanged += 0.05 * r; s.powerMagic += 0.05 * r; },
      desc: r => `物理近戰、遠程與魔法威力全部 +${r * 5}%。`,
    }),
    P(0, 1, "omni_haste", {
      name: "星光迅捷", icon: "kn_twohandquicken", maxRank: 5,
      stat: (s, r) => { s.attackSpeed += 0.06 * r; s.moveSpeed += 0.03 * r; },
      desc: r => `攻擊速度 +${r * 6}%、移動速度 +${r * 3}%。`,
    }),
    P(0, 2, "omni_crit", {
      name: "精準直覺", icon: "ac_owl", maxRank: 5,
      stat: (s, r) => { s.critChance += 0.03 * r; s.critDamage += 0.08 * r; },
      desc: r => `暴擊率 +${r * 3}%、暴擊傷害 +${r * 8}%。`,
    }),
    P(0, 3, "omni_vitality", {
      name: "超新星體質", icon: "sm_recovery", maxRank: 5,
      stat: (s, r) => { s.maxHpPct += 0.06 * r; s.armor += 1 * r; },
      desc: r => `最大 HP +${r * 6}%、防禦 +${r}。`,
    }),
    P(1, 0, "omni_triple_attack", {
      name: "六合拳（全武器）", icon: "mo_tripleattack", maxRank: 5,
      weapons: ["클럽", "너클", "책"],
      stat: (s, r) => { s.tripleChance = (s.tripleChance ?? 0) + 0.015 * r; },
      desc: r => `普攻時有 +${(r * 1.5).toFixed(1)}% 機率觸發六合拳連擊（諾亞無視武器限制）。`,
    }),
    P(1, 1, "omni_blade_mastery", {
      name: "劍刃修練（全武器）", icon: "as_katar", maxRank: 5,
      weapons: ["검", "양손검", "단검", "카타르"],
      stat: (s, r) => { s.powerMelee += 0.04 * r; s.critChance += 0.02 * r; },
      desc: r => `近戰威力 +${r * 4}%、暴擊率 +${r * 2}%（諾亞無視武器限制）。`,
    }),
    P(1, 2, "omni_arcane_book", {
      name: "魔導書修練（全武器）", icon: "sa_advancedbook", maxRank: 5,
      weapons: ["책", "롯드"],
      stat: (s, r) => { s.powerMagic += 0.05 * r; s.cooldownReduction = (s.cooldownReduction ?? 0) + 0.03 * r; },
      desc: r => `魔法威力 +${r * 5}%、技能冷卻縮短 +${r * 3}%（諾亞無視武器限制）。`,
    }),
    P(1, 3, "omni_bow_gun", {
      name: "遠程專精（全武器）", icon: "ht_beastbane", maxRank: 5,
      weapons: ["활", "권총", "라이플", "샷건"],
      stat: (s, r) => { s.powerRanged += 0.05 * r; s.attackSpeed += 0.03 * r; },
      desc: r => `遠程威力 +${r * 5}%、攻擊速度 +${r * 3}%（諾亞無視武器限制）。`,
    }),
    P(2, 0, "omni_axe_hammer", {
      name: "重武修練（全武器）", icon: "bs_weaponresearch", maxRank: 5,
      weapons: ["도끼", "양손도끼", "창", "양손창"],
      stat: (s, r) => { s.powerMelee += 0.05 * r; s.armor += 1 * r; },
      desc: r => `物理威力 +${r * 5}%、防禦 +${r}（諾亞無視武器限制）。`,
    }),
    P(2, 1, "omni_area", {
      name: "次元擴張", icon: "wz_quagmire", maxRank: 5,
      stat: (s, r) => { s.area = (s.area ?? 0) + 0.05 * r; },
      desc: r => `所有技能範圍 +${r * 5}%。`,
    }),
    // 哈亞酷: +60 冷卻縮減 (Haste points) per rank; 10/10 = +600.
    // Haste is stored as a fraction in the game (100 points = 1.0), and
    // cooldown = base / (1 + haste), the same unit as potions/blessings/AGI.
    P(2, 2, "omni_hayaku", {
      name: "哈亞酷", icon: "al_incagi", maxRank: HAYAKU_MAX_RANK,
      stat: (s, r) => { s.haste += HAYAKU_HASTE_PER_RANK * r; },
      desc: r => `冷卻縮減 +${Math.round(r * HAYAKU_HASTE_PER_RANK * 100)}（每級 +60，滿級 ${HAYAKU_MAX_RANK} 級共 +${Math.round(HAYAKU_MAX_RANK * HAYAKU_HASTE_PER_RANK * 100)}）。`,
    }),
    // 摸頭哈亞酷: requires 哈亞酷 10/10 (req must be maxed). Each rank shortens
    // every skill and basic-attack cooldown by another 5% via an independent
    // multiplier stored on stats.ext; 10/10 = x0.5.
    P(2, 3, "omni_headpat_hayaku", {
      name: "摸頭哈亞酷", icon: "pr_suffragium", maxRank: HEADPAT_HAYAKU_MAX_RANK,
      stat: (s, r) => { (s.ext ??= {}).noahHeadpatCdMult = headpatHayakuCooldownMult(r); },
      desc: r => `進入戰鬥後，所有技能與普攻的冷卻再 ×${headpatHayakuCooldownMult(r).toFixed(2)}（每級額外縮短 5%，滿級 ${HEADPAT_HAYAKU_MAX_RANK} 級無條件減半 ×0.50，不受冷卻縮減影響）。需先將「哈亞酷」點滿 ${HAYAKU_MAX_RANK}/${HAYAKU_MAX_RANK}。`,
    }, "omni_hayaku"),
  ];
  firstBranches.push({
    name: "全能被動",
    icon: "mo_tripleattack",
    desc: "跨職業全能被動與武器修練，諾亞裝備任何武器都能完美觸發。",
    talents: omniPassives,
  });

  registerTree(NOAH_JOB_ID, firstBranches);

  // 2nd job: 兔行者 (3 omni branches covering ALL 2nd-job skills)
  const secondBranches = [
    {
      name: "兔行武神",
      icon: "kn_bowlingbash",
      desc: "習得騎士、十字軍、武僧、鐵匠、拳聖全二轉技能。",
      jobs: SECOND_BRANCH_JOBS[0],
    },
    {
      name: "兔行大賢",
      icon: "wz_stormgust",
      desc: "習得巫師、賢者、祭司、鍊金術師、靈媒全二轉技能。",
      jobs: SECOND_BRANCH_JOBS[1],
    },
    {
      name: "兔行影射手",
      icon: "as_sonicblow",
      desc: "習得獵人、詩人／舞孃、刺客、流氓全二轉技能。",
      jobs: SECOND_BRANCH_JOBS[2],
    },
  ].map((meta, bi) => {
    const skillIds = [...new Set(meta.jobs.flatMap(j => secondSkillsByJob[j] ?? []))].filter(id => skillsRegistry[id]?.create);
    const talents = [];
    skillIds.forEach((sid, idx) => {
      const node = makeSkillNode(sid, Math.floor(idx / 4), idx % 4, `s${bi}`);
      if (node) talents.push(node);
    });
    return { name: meta.name, icon: meta.icon, desc: meta.desc, talents };
  });

  secondBranches.forEach((branch, bi) => branch.talents.push(...noahSecondPassives(P, bi)));

  registerTree(RABBIT_WALKER_JOB_ID, secondBranches);
}

// ---------------------------------------------------------------------------
// Noah's auras, drawn as pixel art at the same grain as the body sheet:
//   兔行者光圈 (tier 2): heart-lace magic circle, pink and gold ribbons, gold hearts
//   超新星光圈 (tier 3): lollipop-swirl nebula in a lace-edged gold halo, crystal
//                      moon, five candy stars travelling round the band
// Both sheets come from scripts/build-noah-aura.py, which prints this layout.
// ---------------------------------------------------------------------------
export const NOAH_AURA_SRC = new URL("./assets/noah_aura.png", import.meta.url).href;
export const NOAH_AURA_FLOOR_SRC = new URL("./assets/noah_aura_floor.png", import.meta.url).href;
export const NOAH_AURA_FRAMES = 16;
// name: [x, y, width, height]. Everything above the moon is a strip of 16 frames, eight per line.
export const NOAH_AURA_SHEET = Object.freeze({
  flat: [0, 0, 112, 50],
  flat_small: [0, 100, 88, 40],
  ribbon_far: [0, 180, 104, 62],
  ribbon_near: [0, 304, 104, 62],
  ring0: [0, 428, 96, 96],
  veil0: [0, 620, 96, 96],
  ring45: [0, 812, 68, 96],
  veil45: [0, 1004, 68, 96],
  ring90: [0, 1196, 24, 96],
  moon: [0, 1388, 17, 15],
  star_pink: [18, 1388, 11, 11],
  star_lilac: [30, 1388, 11, 11],
  star_blue: [42, 1388, 11, 11],
  star_mint: [54, 1388, 11, 11],
  star_cream: [66, 1388, 11, 11],
  heart: [78, 1388, 9, 8],
  twinkle: [88, 1388, 9, 9],
  spark: [98, 1388, 5, 5],
  spark_lilac: [104, 1388, 5, 5],
  dot: [110, 1388, 2, 1],
});
const NOAH_AURA_FPS = 10;
const NOAH_AURA_STARS = ["star_pink", "star_cream", "star_lilac", "star_mint", "star_blue"];
// Ring centre above the feet, the gold band's radius, and how far off Noah's middle it hangs.
const NOAH_HALO = { y: -40, r: 32.4, back: 14 };
// The halo hangs on Noah's back, so it turns with him. For each way he can face on screen
// (0 = towards us, then clockwise: 2 = left, 4 = away, 6 = right): which drawing to use, its
// apparent width, where his back is, and whether that puts the halo between us and him.
const NOAH_HALO_VIEWS = [[0, 1, 0], [45, .72, .7], [90, .19, 1.2], [45, .72, .7, true], [0, 1, 0, true],
  [45, .72, -.7, true], [90, .19, -1.2], [45, .72, -.7]];
const noahAuraArt = { sheet: null, floor: null, loading: false, waiting: [] };

function loadNoahAuraArt() {
  if (noahAuraArt.loading || typeof Image === "undefined") return;
  noahAuraArt.loading = true;
  for (const [key, src] of [["sheet", NOAH_AURA_SRC], ["floor", NOAH_AURA_FLOOR_SRC]]) {
    const img = new Image();
    img.onload = () => {
      noahAuraArt[key] = img;
      if (key === "sheet") for (const run of noahAuraArt.waiting.splice(0)) run();
    };
    img.onerror = () => { noahAuraArt.loading = false; };
    img.src = src;
  }
}

// Draws one side of an aura frame around the feet at 0,0; one unit is one pixel of Noah's
// sheet. "back" goes under his body and "front" over it, so the ribbons and hearts circle him
// and the halo stays on his back. Positions are whole pixels to match the body's grain.
function paintNoahAura(ctx, flags, t, { side = "back", dir = 0, floor = "flat" } = {}) {
  const art = noahAuraArt.sheet;
  if (!art) return;
  const front = side === "front", loop = Math.floor(t * NOAH_AURA_FPS);
  const strip = (name, step, cx, cy) => {
    const [sx, sy, w, h] = NOAH_AURA_SHEET[name], i = step % NOAH_AURA_FRAMES;
    ctx.drawImage(art, sx + (i % 8) * w, sy + Math.floor(i / 8) * h, w, h, Math.round(cx - w / 2), Math.round(cy - h / 2), w, h);
  };
  const stamp = (name, x, y) => {
    const [sx, sy, w, h] = NOAH_AURA_SHEET[name];
    ctx.drawImage(art, sx, sy, w, h, Math.round(x - w / 2), Math.round(y - h / 2), w, h);
  };
  // Small lights open, stay and close by changing sprite, not by turning transparent.
  const light = (big, small, phase, x, y) => {
    const p = phase - Math.floor(phase);
    if (p < .1 || (p > .8 && p < .9)) stamp("dot", x, y);
    else if (p < .22 || (p > .68 && p < .8)) stamp(small, x, y);
    else if (p < .68) stamp(big, x, y);
  };
  const halo = () => {
    const [angle, width, shift, over = false] = NOAH_HALO_VIEWS[dir & 7];
    if (over !== front) return;
    const { y, r, back } = NOAH_HALO, x = Math.round(shift * back), step = Math.floor(loop / 2);
    if (angle !== 90) {
      // Seen from behind, the nebula is only a tint so that Noah shows through it.
      ctx.globalAlpha = over ? .18 : 1;
      strip("veil" + angle, step, x, y);
      ctx.globalAlpha = 1;
    }
    strip("ring" + angle, step, x, y);
    NOAH_AURA_STARS.forEach((name, i) => {
      const a = t * .35 + (i * Math.PI * 2) / NOAH_AURA_STARS.length;
      stamp(name, x + Math.cos(a) * r * width, y + Math.sin(a) * r);
    });
    stamp("moon", x, y - r - 5 + Math.round(Math.sin(t * 1.6)));
  };
  const swirl = () => {
    strip(front ? "ribbon_near" : "ribbon_far", loop, 0, -23);
    for (let i = 0; i < 4; i++) {
      const a = t * .8 + (i * Math.PI) / 2, p = (t * .12 + i * .25) % 1;
      if (Math.sin(a) >= 0 === front) light("heart", "heart", p, Math.cos(a) * 50, -8 - p * 26 + Math.sin(a) * 13);
    }
  };
  if (!front) {
    if (flags.rabbitWalker) {
      if (floor) strip(floor, Math.floor(loop / 2), 0, 2);
      for (let i = 0; i < 6; i++) {
        const edge = i % 2 ? 1 : -1;
        light("twinkle", "spark", t * .3 + i * .37, edge * (42 + ((i * 11) % 23)), -10 - ((i * 17) % 52));
      }
      swirl();                              // the far half passes behind the halo as well
    }
    if (flags.supernova) {
      for (let i = 0; i < 6; i++) {
        const p = (t * .13 + i / 6) % 1;
        light(i % 2 ? "spark_lilac" : "twinkle", "spark", p, ((i * 37) % 96) - 48 + Math.sin(t + i) * 2, -6 - p * 86);
      }
      halo();
    }
    return;
  }
  if (flags.supernova) halo();
  if (flags.rabbitWalker) swirl();
}

function drawNoahAuraAt(ctx, x, y, flags, t, scale, view) {
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.translate(Math.round(x), Math.round(y));
  ctx.scale(scale, scale);
  paintNoahAura(ctx, flags, t, view);
  ctx.restore();
}

// 2D canvas aura for the character panels. The panels size Noah at about 1.9 times
// this scale, in half steps (1.5x or 2x). Call it before the body, and again after it with
// side "front"; dir is the way the body faces.
export function drawNoahCanvasAura(ctx, cx, cy, tierOrChar, timeSec, scale = 1, view = {}) {
  if (!ctx) return;
  const flags = resolveNoahAuraFlags(tierOrChar, view);
  if (!flags.rabbitWalker && !flags.supernova) return;
  loadNoahAuraArt();
  drawNoahAuraAt(ctx, cx, cy, flags, timeSec, Math.max(1, Math.round(scale * 3.8) / 2), view);
}

// PixiJS aura attached to the player's view. The battle/town world is drawn by the 3D
// billboard renderer, which only draws sprites, so each frame is painted on two canvases,
// one shown behind Noah and one in front of him. The magic circle itself lies on the ground: a billboard would sink
// into the floor in front of his feet.
const NOAH_AURA_CANVAS = { w: 144, h: 140, ax: 72, ay: 106 };
const NEAREST = 1003, LINEAR = 1006;     // three.js filter constants
const noahFloorTextures = new WeakMap();

function noahFloorTexture(PIXI) {
  if (!noahAuraArt.floor) return null;
  let texture = noahFloorTextures.get(PIXI.Texture);
  if (!texture) {
    const canvas = document.createElement("canvas");
    canvas.width = noahAuraArt.floor.naturalWidth; canvas.height = noahAuraArt.floor.naturalHeight;
    canvas.getContext("2d").drawImage(noahAuraArt.floor, 0, 0);
    texture = PIXI.Texture.from(canvas);
    noahFloorTextures.set(PIXI.Texture, texture);
  }
  return texture;
}

// options.actor is the player object; its sprite.dir is the way the body faces on screen.
export function createNoahPixiAura(PIXI, tierOrChar, options = null) {
  if (!PIXI) return null;
  const flags = resolveNoahAuraFlags(tierOrChar, options);
  if (!flags.rabbitWalker && !flags.supernova) return null;
  loadNoahAuraArt();
  const root = new PIXI.Container();
  root.label = "noah-aura";
  let t = 0;

  if (PIXI.Sprite && PIXI.Texture && typeof document !== "undefined") {
    const { w, h, ax, ay } = NOAH_AURA_CANVAS;
    const actor = options?.actor;
    const layer = side => {
      const canvas = document.createElement("canvas");
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx.imageSmoothingEnabled = false;
      const texture = PIXI.Texture.from(canvas);
      if (texture.source) texture.source.scaleMode = "nearest";
      const sprite = new PIXI.Sprite(texture);
      sprite.anchor.set(ax / w, ay / h);
      sprite.label = "noah-aura-" + side;
      // The renderer draws soft sprites after all bodies, so the thin nebula tints Noah
      // instead of cutting a hole in him.
      sprite.soft = side === "front";
      return { side, ctx, texture, sprite };
    };
    const back = layer("back"), front = layer("front");
    root.addChild(back.sprite);
    let shown = "", floor = null, floorWorld = null;
    function dropFloor() {
      floor?.dispose();
      floor = floorWorld = null;
    }
    function layFloor(world3d) {
      if (!flags.rabbitWalker || !world3d?.addGroundSprite) return;
      if (floorWorld !== world3d) {
        dropFloor();
        const art = noahFloorTexture(PIXI);
        if (!art) return;
        floor = world3d.addGroundSprite(art, false, false);
        floorWorld = world3d;
        floor.size = noahAuraArt.floor.naturalWidth;
        const map = floor.mat?.map;
        if (map && map.magFilter !== NEAREST) {
          map.magFilter = NEAREST; map.minFilter = LINEAR; map.needsUpdate = true;
        }
      }
      const view = root.parent;
      floor.visible = !!view && view.visible !== false && root.visible !== false;
      floor.alpha = view?.alpha ?? 1;
      if (view) { floor.x = view.x; floor.y = view.y; }
      floor.rotation = t * .3;
    }
    function syncThreeTexture(world3d, texture) {
      if (!world3d || !texture.source) return;
      const batch = world3d.batches?.get(texture.source) ?? world3d.softBatches?.get(texture.source);
      const threeTex = batch?.mesh?.material?.uniforms?.map?.value;
      if (threeTex) threeTex.needsUpdate = true;
    }
    function update(dt, world3d) {
      t += dt || 0;
      layFloor(world3d);
      // Children are drawn in order: keep the front layer after the body and anything added later.
      const view = root.parent;
      if (view?.children && view.children[view.children.length - 1] !== front.sprite) view.addChild(front.sprite);
      const dir = actor && !actor.dead ? actor.sprite?.dir ?? 0 : 0;
      const key = Math.floor(t * NOAH_AURA_FPS) + ":" + dir;
      if (!noahAuraArt.sheet || key === shown) return;
      shown = key;
      for (const { side, ctx, texture } of [back, front]) {
        ctx.clearRect(0, 0, w, h);
        ctx.save();
        ctx.translate(ax, ay);
        paintNoahAura(ctx, flags, t, { side, dir, floor: floor ? null : "flat" });
        ctx.restore();
        if (texture.source) texture.source.update();
        else texture.update?.();
        syncThreeTexture(world3d, texture);
      }
    }
    function destroy() {
      dropFloor();
      front.sprite.parent?.removeChild?.(front.sprite);
      front.sprite.destroy?.();
      root.parent?.removeChild?.(root);
      root.destroy?.({ children: true });
      back.texture.destroy?.(true);
      front.texture.destroy?.(true);
    }
    update(0);
    return { view: root, update, destroy, flags };
  }

  // Without sprites there is only plain Graphics: two simple rings.
  const ring = new PIXI.Graphics();
  root.addChild(ring);
  if (flags.rabbitWalker) {
    ring.ellipse(0, 2, 50, 20).stroke({ width: 2, color: 0xe58dab, alpha: 1 });
    ring.ellipse(0, 2, 28, 11).stroke({ width: 2, color: 0xe8b456, alpha: 1 });
  }
  if (flags.supernova) ring.circle(0, NOAH_HALO.y, NOAH_HALO.r).stroke({ width: 3, color: 0xf3c878, alpha: 1 });
  return {
    view: root,
    update(dt) { t += dt || 0; },
    destroy() {
      root.parent?.removeChild?.(root);
      root.destroy?.({ children: true });
    },
    flags,
  };
}

export function syncNoahTownAura(lobby, PIXI, character) {
  if (!lobby) return null;
  if (lobby._noahTownAura) {
    lobby._noahTownAura.destroy?.();
    lobby._noahTownAura = null;
  }
  if (!PIXI || !lobby.player?.view || !hasVisibleNoahAura(character)) return null;
  const aura = createNoahPixiAura(PIXI, character, { actor: lobby.player });
  if (aura) {
    lobby.player.view.addChildAt(aura.view, 0);
    lobby._noahTownAura = aura;
  }
  return aura;
}

export function noahSlotDraw(draw, character) {
  if (!hasVisibleNoahAura(character)) return draw;
  loadNoahAuraArt();
  const drawWithAura = (ctx, parts, action, dir, frame, x, y, scale = 1) => {
    const flags = noahAuraSettings(character);
    const paint = side => drawNoahAuraAt(ctx, x, y, flags, frame * 0.11, scale, { side, dir, floor: "flat_small" });
    if (noahAuraArt.sheet) paint("back");
    else if (!noahAuraArt.waiting.some(run => run.ctx === ctx)) {
      // Unselected slots are drawn once. If that was before the art arrived, slip the
      // back of the aura in behind the finished picture and the front on top.
      const matrix = ctx.getTransform();
      noahAuraArt.waiting.push(Object.assign(() => {
        ctx.save();
        ctx.setTransform(matrix);
        ctx.globalCompositeOperation = "destination-over";
        paint("back");
        ctx.globalCompositeOperation = "source-over";
        paint("front");
        ctx.restore();
      }, { ctx }));
    }
    const drawn = draw(ctx, parts, action, dir, frame, x, y, scale);
    if (noahAuraArt.sheet) paint("front");
    return drawn;
  };
  drawWithAura.lift = 12;     // room under the feet for the front of the circle
  return drawWithAura;
}

function escNoahHtml(text) {
  return String(text).replace(/[&<>"']/g, c => "&#" + c.charCodeAt(0) + ";");
}

function noahAuraButtonSpec(key) {
  if (key === "rabbitWalker") {
    return {
      label: noahLangText("Aura Caminaconejo", "Rabbit Walker Aura", "兔行者光圈", "Aura Coelhandante", "ラビットウォーカー光輪"),
      hint: noahLangText(
        "Muestra u oculta el aura rosa de encaje de Caminaconejo.",
        "Show or hide the Rabbit Walker pink heart-lace aura.",
        "開關諾亞二轉「兔行者」的粉色蕾絲愛心光圈。",
        "Mostra ou oculta a aura rosa de renda de Coelhandante.",
        "ノア2次職「ラビットウォーカー」のピンク光輪を表示／非表示にします。",
      ),
    };
  }
  return {
    label: noahLangText("Aura Supernova", "Supernova Aura", "超新星光圈", "Aura Supernova", "超新星光輪"),
    hint: noahLangText(
      "Muestra u oculta el halo estelar de Noah Supernova.",
      "Show or hide the Supernova Noah starry halo aura.",
      "開關諾亞進階「超新星諾亞」的背後星環與光芒。",
      "Mostra ou oculta o halo estelar de Noah Supernova.",
      "ノア上位職「スーパーノヴァ・ノア」の星環オーラを表示／非表示にします。",
    ),
  };
}

// Mounts Noah's 2nd-job (兔行者光圈) and Advanced-job (超新星光圈) aura switches
// inside the Character Panel (Equipment preview & Cosmetics preview).
export function mountNoahAuraToggles({ read, equipRoot, cosRoot, save, onChange }) {
  const roots = [equipRoot, cosRoot].filter(Boolean);
  for (const r of roots) {
    r.querySelectorAll?.(".noah-aura-toggles")?.forEach?.(el => el.remove());
  }
  const character = typeof read === "function" ? read() : read;
  const tier = noahTier(character);
  if (tier < 2 || !roots.length) return null;

  const keys = tier >= 3 ? ["rabbitWalker", "supernova"] : ["rabbitWalker"];
  const onLabel = noahLangText("Sí", "On", "開", "Sim", "オン");
  const offLabel = noahLangText("No", "Off", "關", "Não", "オフ");
  const bars = [];

  const renderBar = (root) => {
    const doc = root.ownerDocument ?? document;
    const bar = doc.createElement("div");
    bar.className = "noah-aura-toggles";
    const isEquipCenter = root === equipRoot;
    bar.style.cssText = isEquipCenter
      ? "position:absolute;top:6px;left:6px;right:6px;z-index:2;display:flex;flex-wrap:wrap;justify-content:center;gap:4px;"
      : "display:flex;flex-wrap:wrap;justify-content:center;gap:4px;margin:4px 0 6px;";
    const current = typeof read === "function" ? read() : character;
    const settings = noahAuraSettings(current);

    for (const key of keys) {
      const enabled = settings[key];
      const spec = noahAuraButtonSpec(key);
      const btn = doc.createElement("button");
      btn.type = "button";
      btn.className = "ro-btn small noah-aura-btn" + (enabled ? " primary" : "");
      btn.dataset.noahAura = key;
      btn.dataset.state = enabled ? "on" : "off";
      btn.setAttribute("aria-pressed", enabled ? "true" : "false");
      btn.title = spec.hint;
      btn.innerHTML = escNoahHtml(spec.label) + "：<b>" + escNoahHtml(enabled ? onLabel : offLabel) + "</b>";
      btn.addEventListener("click", () => {
        const latest = typeof read === "function" ? read() : character;
        const now = noahAuraSettings(latest);
        setNoahAuraSetting(latest, key, !now[key]);
        save?.();
        mountNoahAuraToggles({ read, equipRoot, cosRoot, save, onChange });
        onChange?.(latest);
      });
      bar.append(btn);
    }

    const canvas = root.querySelector?.("canvas");
    if (canvas && canvas.parentElement === root) {
      canvas.insertAdjacentElement("afterend", bar);
    } else {
      root.append(bar);
    }
    bars.push(bar);
  };

  for (const r of roots) renderBar(r);
  return { bars, keys };
}

// Noah's thrown basketball: 8 rotation frames of the pink lace winged-heart basketball
// (assets/noah_basketball.png, built by scripts/build-noah-sprites.py).
export const NOAH_BASKETBALL_FRAMES = 8;
export const NOAH_BASKETBALL_SRC = new URL("./assets/noah_basketball.png", import.meta.url).href;
const noahBallFrames = { textures: null, loading: false, failed: false };

function loadNoahBasketballFrames(PIXI) {
  if (noahBallFrames.textures || noahBallFrames.loading || noahBallFrames.failed) return;
  if (!PIXI?.Sprite || !PIXI?.Texture || typeof Image === "undefined") return;
  noahBallFrames.loading = true;
  const img = new Image();
  img.onload = () => {
    try {
      const count = NOAH_BASKETBALL_FRAMES;
      const fw = Math.floor(img.naturalWidth / count), fh = img.naturalHeight;
      const frames = [];
      for (let i = 0; i < count; i++) {
        const cv = document.createElement("canvas");
        cv.width = fw; cv.height = fh;
        cv.getContext("2d").drawImage(img, i * fw, 0, fw, fh, 0, 0, fw, fh);
        const tex = PIXI.Texture.from(cv);
        if (tex?.source) tex.source.scaleMode = "nearest";
        frames.push(tex);
      }
      noahBallFrames.textures = frames;
    } catch {
      noahBallFrames.failed = true;
    }
    noahBallFrames.loading = false;
  };
  img.onerror = () => { noahBallFrames.loading = false; noahBallFrames.failed = true; };
  img.src = NOAH_BASKETBALL_SRC;
}

// Fallback while the sprite strip is still loading: a small pink basketball drawn with Graphics.
export function createBasketballGraphic(PIXI, radius = 9) {
  const g = new PIXI.Graphics();
  g.circle(0, 0, radius).fill({ color: 0xf59ac0 }).stroke({ width: 1.5, color: 0x8a3a5e });
  g.circle(-radius * 0.32, -radius * 0.32, radius * 0.25).fill({ color: 0xffd6ea, alpha: 0.85 });
  g.moveTo(-radius + 1, 0).lineTo(radius - 1, 0).stroke({ width: 1.1, color: 0x8a3a5e });
  g.moveTo(0, -radius + 1).lineTo(0, radius - 1).stroke({ width: 1.1, color: 0x8a3a5e });
  g.arc(-radius * 0.58, 0, radius * 0.62, -1.1, 1.1).stroke({ width: 1.0, color: 0x8a3a5e });
  g.arc(radius * 0.58, 0, radius * 0.62, Math.PI - 1.1, Math.PI + 1.1).stroke({ width: 1.0, color: 0x8a3a5e });
  return g;
}

function createNoahBasketballProjectile(PIXI) {
  loadNoahBasketballFrames(PIXI);
  const root = new PIXI.Container();
  root.label = "noah-basketball";
  const fallback = createBasketballGraphic(PIXI, 9);
  root.addChild(fallback);
  root._noahBall = { sprite: null, fallback, t: Math.random() * 0.8 };
  return root;
}

function updateNoahBasketballProjectile(PIXI, root, dt) {
  const st = root._noahBall;
  if (!st) return;
  st.t += dt || 0.016;
  const frames = noahBallFrames.textures;
  if (frames && !st.sprite && PIXI?.Sprite) {
    const sp = new PIXI.Sprite(frames[0]);
    sp.anchor.set(0.5);
    root.addChild(sp);
    st.sprite = sp;
    if (st.fallback) { root.removeChild(st.fallback); st.fallback.destroy?.(); st.fallback = null; }
  }
  if (st.sprite) {
    // The 8 frames are the ball's own rotation, so cycle them instead of spinning the sprite.
    st.sprite.texture = frames[Math.floor(st.t * 12) % frames.length];
  } else {
    root.rotation += (dt || 0.016) * 10;
  }
}

// Hook into battle startup: attach Noah's tier aura and basketball projectile for ranged weapons
export function armNoah(game, basicWeapon, weaponDef, { PIXI, character } = {}) {
  const job = character?.job ?? game?.classDef?.id;
  if (!isNoahJob(job)) return;

  // 1. Attach tier aura on player sprite (Tier 2 pink ring, Tier 3 glow + starry ring), respecting character toggles
  const target = character ?? { job, advancedJob: game?.loadout?.advancedCatalog?.length ? SUPERNOVA_NOAH_ID : undefined };
  if (hasVisibleNoahAura(target) && PIXI && game?.player?.view) {
    const aura = createNoahPixiAura(PIXI, target, { actor: game.player });
    if (aura) {
      game.player.view.addChildAt(aura.view, 0);
      game._noahAura = aura;
    }
  }

  // 2. If ranged weapon equipped (and not Enma 1199), turn basic attack projectiles into spinning basketballs!
  if (weaponDef && weaponDef.itemId !== 1199 && isNoahRangedWeapon(weaponDef.wtype) && PIXI && game) {
    game._noahBasketball = true;
    loadNoahBasketballFrames(PIXI);
  }
}

export function noahTick(game, dt) {
  if (!game) return;
  if (game._noahAura) {
    game._noahAura.update(dt, game.world3d);
  }
  if (game._noahBasketball && Array.isArray(game.projectiles)) {
    for (const p of game.projectiles) {
      if (p._noahBall || p.fromEnemy) continue;
      if (p.skillId && p.skillId !== game.basicAttack && p.skillId !== game.weaponBasic) continue;
      if (!p.view) continue;
      p._noahBall = true;
      // Replace basic projectile graphic with spinning basketball
      const PIXI = game._noahPixi;
      if (PIXI) {
        p.view.removeChildren();
        const ball = createNoahBasketballProjectile(PIXI);
        p.view.addChild(ball);
        p._noahBallSprite = ball;
      }
    }
    for (const p of game.projectiles) {
      if (p._noahBallSprite) updateNoahBasketballProjectile(game._noahPixi, p._noahBallSprite, dt);
    }
  }
}
