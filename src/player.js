import * as THREE from "three";
import { instantiate } from "./assets.js";
import { ARENA_R } from "./config.js";

// XP needed to advance FROM the given level to the next.
export function xpNeed(level) {
  return Math.round(5 + level * 5 + Math.pow(level, 1.7));
}

export function createPlayer(models) {
  const group = instantiate(models.robot, {
    targetHeight: 2.0,
    emissive: new THREE.Color(0x45f2ff),
    emissiveIntensity: 0.75,
    tint: new THREE.Color(0xbff3ff),
  });
  group.position.set(0, 0, 0);

  // a soft light that travels with the player so it + nearby foes read clearly
  const glow = new THREE.PointLight(0x8ff6ff, 45, 26, 2);
  glow.position.set(0, 3.2, 0);
  group.add(glow);

  const mixer = new THREE.AnimationMixer(group.userData.model);
  const clips = {};
  for (const c of group.userData.animations) clips[c.name] = c;
  const actions = {};
  const mkAction = (name) => {
    if (!clips[name]) return null;
    const a = mixer.clipAction(clips[name]);
    actions[name] = a;
    return a;
  };
  ["Idle", "Running", "Punch", "Death", "Dance", "Wave"].forEach(mkAction);
  let current = null;
  function play(name, { loop = true, fade = 0.18, timeScale = 1 } = {}) {
    const a = actions[name];
    if (!a || current === a) return;
    a.reset();
    a.enabled = true;
    a.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, Infinity);
    a.clampWhenFinished = !loop;
    a.timeScale = timeScale;
    a.fadeIn(fade);
    a.play();
    if (current) current.fadeOut(fade);
    current = a;
  }
  play("Idle");

  const stats = {
    maxHP: 100, hp: 100,
    moveSpeed: 7.2,
    regen: 0,
    magnet: 7.0,
    damageMult: 1,
    fireRateMult: 1,
    xpMult: 1,
    level: 1, xp: 0, xpNeed: xpNeed(1),
    weapons: { bolt: 1 },       // weapon key -> level
    statLevels: {},             // stat key -> times taken
    kills: 0,
  };

  const state = {
    facing: 0,
    dashCd: 0, dashTime: 0, invuln: 0, hurtCd: 0,
    dead: false,
    vel: new THREE.Vector3(),
  };

  const DASH_CD = 2.2, DASH_TIME = 0.16, DASH_MULT = 3.6;
  const tmpDir = new THREE.Vector3();

  const api = {
    group,
    stats,
    get position() { return group.position; },
    radius: 0.85,
    isDead: () => state.dead,
    invulnerable: () => state.invuln > 0,

    tryDash(onDash) {
      if (state.dead || state.dashCd > 0) return false;
      state.dashCd = DASH_CD;
      state.dashTime = DASH_TIME;
      state.invuln = Math.max(state.invuln, DASH_TIME + 0.06);
      if (onDash) onDash();
      return true;
    },
    dashReady: () => state.dashCd <= 0 && !state.dead,

    // returns amount of damage actually taken (0 if dodged)
    takeDamage(dmg) {
      if (state.dead || state.invuln > 0 || state.hurtCd > 0) return 0;
      stats.hp -= dmg;
      state.hurtCd = 0.35;
      state.invuln = Math.max(state.invuln, 0.12);
      if (stats.hp <= 0) {
        stats.hp = 0;
        state.dead = true;
        play("Death", { loop: false, fade: 0.15 });
      }
      return dmg;
    },

    heal(v) { stats.hp = Math.min(stats.maxHP, stats.hp + v); },

    // add xp; returns number of levels gained
    addXP(v) {
      if (state.dead) return 0;
      stats.xp += v * stats.xpMult;
      let gained = 0;
      while (stats.xp >= stats.xpNeed) {
        stats.xp -= stats.xpNeed;
        stats.level++;
        stats.xpNeed = xpNeed(stats.level);
        gained++;
      }
      return gained;
    },

    celebrate() { if (!state.dead) play("Wave", { loop: false, fade: 0.12 }); },

    update(dt, input, t) {
      mixer.update(dt);
      state.dashCd = Math.max(0, state.dashCd - dt);
      state.invuln = Math.max(0, state.invuln - dt);
      state.hurtCd = Math.max(0, state.hurtCd - dt);

      if (state.dead) { state.vel.setScalar(0); return; }

      if (stats.regen > 0) stats.hp = Math.min(stats.maxHP, stats.hp + stats.regen * dt);

      // world-aligned input: screen-up (input.z>0) -> -Z
      tmpDir.set(input.x, 0, -input.z);
      const mag = tmpDir.length();
      if (mag > 1) tmpDir.multiplyScalar(1 / mag);

      let speed = stats.moveSpeed;
      if (state.dashTime > 0) {
        state.dashTime = Math.max(0, state.dashTime - dt);
        speed *= DASH_MULT;
        if (mag < 0.01) tmpDir.set(Math.sin(state.facing), 0, Math.cos(state.facing));
      }

      state.vel.copy(tmpDir).multiplyScalar(speed);
      group.position.addScaledVector(state.vel, dt);

      // clamp inside arena
      const r = Math.hypot(group.position.x, group.position.z);
      const lim = ARENA_R - 1.5;
      if (r > lim) {
        group.position.x *= lim / r;
        group.position.z *= lim / r;
      }

      // facing follows movement
      if (mag > 0.05) {
        state.facing = Math.atan2(tmpDir.x, tmpDir.z);
      }
      group.rotation.y = state.facing;

      // animation: run when moving, idle otherwise
      if (mag > 0.08 || state.dashTime > 0) {
        play("Running", { timeScale: state.dashTime > 0 ? 1.8 : 1.15 });
      } else {
        play("Idle");
      }
    },
  };

  return api;
}
