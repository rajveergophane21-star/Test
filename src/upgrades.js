import { WEAPONS, STATS } from "./config.js";

// Applies a stat upgrade's effect to the player's live stats.
function applyStat(key, S) {
  switch (key) {
    case "power":  S.damageMult += 0.15; break;
    case "haste":  S.fireRateMult += 0.12; break;
    case "speed":  S.moveSpeed *= 1.10; break;
    case "vigor":  S.maxHP += 25; S.hp = Math.min(S.maxHP, S.hp + 25); break;
    case "regen":  S.regen += 0.6; break;
    case "magnet": S.magnet *= 1.35; break;
    case "greed":  S.xpMult += 0.18; break;
  }
}

// Builds three distinct upgrade offers for a level-up screen.
export function buildOffers(player) {
  const S = player.stats;
  const cands = [];

  // owned weapons that can level up
  for (const k in S.weapons) {
    const w = WEAPONS[k];
    const lvl = S.weapons[k];
    if (lvl < w.max) {
      cands.push({
        kind: "weapon", key: k, name: w.name, icon: w.icon,
        isNew: false, nextLevel: lvl + 1, desc: w.up,
        apply: () => { S.weapons[k]++; },
        weight: 3,
      });
    }
  }
  // new weapons not yet owned
  for (const k in WEAPONS) {
    if (S.weapons[k]) continue;
    const w = WEAPONS[k];
    cands.push({
      kind: "weapon", key: k, name: w.name, icon: w.icon,
      isNew: true, nextLevel: 1, desc: w.desc,
      apply: () => { S.weapons[k] = 1; },
      weight: Object.keys(S.weapons).length < 4 ? 4 : 2,
    });
  }
  // stat upgrades below their cap
  for (const k in STATS) {
    const st = STATS[k];
    const lvl = S.statLevels[k] || 0;
    if (lvl < st.max) {
      cands.push({
        kind: "stat", key: k, name: st.name, icon: st.icon,
        isNew: lvl === 0, nextLevel: lvl + 1, desc: st.desc,
        apply: () => { S.statLevels[k] = (S.statLevels[k] || 0) + 1; applyStat(k, S); },
        weight: 2,
      });
    }
  }

  // weighted sample of 3 distinct candidates
  const offers = [];
  const pool = cands.slice();
  while (offers.length < 3 && pool.length) {
    let total = 0;
    for (const c of pool) total += c.weight;
    let r = Math.random() * total;
    let idx = 0;
    for (let i = 0; i < pool.length; i++) { r -= pool[i].weight; if (r <= 0) { idx = i; break; } }
    offers.push(pool.splice(idx, 1)[0]);
  }

  // fallback if everything is maxed
  if (offers.length === 0) {
    offers.push({
      kind: "heal", key: "repair", name: "Repair", icon: "🔧",
      isNew: false, nextLevel: 0, desc: "Fully restore HP.",
      apply: () => { S.hp = S.maxHP; },
    });
  }
  return offers;
}
