// Called once on fresh stats, after LUK, gear, talents and run upgrades.
// Assassin Cross retains the assassin job. Use the equipped weapon's attack
// even if a skill replaces the basic attack or a costume changes its look.
export function applyWeaponCrit(stats, job, weaponAttack) {
  if (job !== "assassin" || weaponAttack !== "atk_katar") return;
  stats.critChanceScale = 2;
  stats.critChance = Math.min(1, stats.critChance * stats.critChanceScale);
}

// Temporary and per-hit bonuses stay unscaled in their source records.
export function critWithBonus(stats, bonus) {
  if (!stats.critChanceScale) return stats.critChance + bonus;
  return Math.min(1, stats.critChance + bonus * stats.critChanceScale);
}
