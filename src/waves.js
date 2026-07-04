import * as THREE from "three";
import { ENEMY_TYPES, WAVE_SECONDS, ARENA_R } from "./config.js";

// Infinite wave director. Waves advance on a timer and never stop escalating:
// spawn rate, enemy count, roster and stat scaling all grow with the wave. A
// boss joins every 5th wave.
export function createDirector(enemyMgr, player) {
  let wave = 1, waveT = 0, spawnT = 0.6;
  const cb = { onWave: null, onBoss: null };
  const spawnPos = new THREE.Vector3();

  function scale() {
    return {
      hp: 1 + (wave - 1) * 0.24 + Math.pow(wave, 1.4) * 0.02,
      dmg: 1 + (wave - 1) * 0.12,
      speed: Math.min(1.6, 1 + (wave - 1) * 0.016),
    };
  }

  function unlockedTypes() {
    const out = [];
    for (const k in ENEMY_TYPES) if (ENEMY_TYPES[k].minWave <= wave) out.push(k);
    return out;
  }

  function pickType(types) {
    let total = 0;
    for (const k of types) total += ENEMY_TYPES[k].weight;
    let r = Math.random() * total;
    for (const k of types) { r -= ENEMY_TYPES[k].weight; if (r <= 0) return k; }
    return types[types.length - 1];
  }

  function placeAround() {
    const a = Math.random() * Math.PI * 2;
    const dist = 20 + Math.random() * 6;
    let x = player.position.x + Math.cos(a) * dist;
    let z = player.position.z + Math.sin(a) * dist;
    const r = Math.hypot(x, z);
    const lim = ARENA_R - 2;
    if (r > lim) { x *= lim / r; z *= lim / r; }
    spawnPos.set(x, 0, z);
    return spawnPos;
  }

  function nextWave() {
    wave++;
    waveT = 0;
    const s = scale();
    if (wave % 5 === 0) {
      const boss = enemyMgr.spawnBoss(placeAround(), { hp: 1 + wave * 0.14, dmg: s.dmg });
      if (boss && cb.onBoss) cb.onBoss(wave);
    }
    if (cb.onWave) cb.onWave(wave);
  }

  function start() {
    wave = 1; waveT = 0; spawnT = 0.5;
    if (cb.onWave) cb.onWave(wave);
  }

  function update(dt) {
    waveT += dt;
    if (waveT >= WAVE_SECONDS) nextWave();

    spawnT -= dt;
    if (spawnT <= 0) {
      const interval = Math.max(0.26, 1.05 - wave * 0.05);
      spawnT = interval;
      const batch = 1 + Math.floor(wave / 2) + (Math.random() < 0.3 ? 1 : 0);
      const types = unlockedTypes();
      const s = scale();
      for (let i = 0; i < batch; i++) enemyMgr.spawn(pickType(types), placeAround(), s);
    }
  }

  return {
    start, update,
    get wave() { return wave; },
    waveProgress: () => waveT / WAVE_SECONDS,
    set onWave(fn) { cb.onWave = fn; },
    set onBoss(fn) { cb.onBoss = fn; },
  };
}
