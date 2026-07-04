import * as THREE from "three";
import { instantiate } from "./assets.js";
import { ENEMY_TYPES, BOSS_TYPE, ENEMY_CAP, ARENA_R } from "./config.js";

// Small camera-facing health bar (two sprites). Only used for tanky foes/boss.
function makeHealthBar(width, y) {
  const g = new THREE.Group();
  const bg = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0x220008, depthTest: false, depthWrite: false }));
  const fg = new THREE.Sprite(new THREE.SpriteMaterial({ color: 0xff2c66, depthTest: false, depthWrite: false }));
  bg.center.set(0, 0.5); fg.center.set(0, 0.5);
  bg.scale.set(width, width * 0.12, 1);
  fg.scale.set(width, width * 0.12, 1);
  bg.position.set(-width / 2, 0, 0);
  fg.position.set(-width / 2, 0, 0.001);
  g.add(bg); g.add(fg);
  g.position.y = y;
  g.renderOrder = 999;
  g.visible = false;
  g.userData = { width, fg };
  return g;
}

export function createEnemyManager(scene, models, effects) {
  const list = [];
  const cb = { onKill: null, onPlayerHit: null, onDamage: null };
  const tmp = new THREE.Vector3();
  const tmp2 = new THREE.Vector3();

  function spawnFrom(def, pos, scale, isBoss = false) {
    // some types randomise their model/animation per spawn (e.g. flying birds)
    let modelKey = def.model, anim = def.anim;
    if (def.variants) {
      const v = def.variants[Math.floor(Math.random() * def.variants.length)];
      modelKey = v.model; anim = v.anim;
    }
    const proto = models[modelKey];
    const group = instantiate(proto, {
      targetHeight: def.height,
      modelYaw: def.modelYaw || 0,
      tint: def.tint,
      emissive: def.emissive,
      emissiveIntensity: def.emInt ?? 0.5,
    });
    group.position.copy(pos);
    if (def.fly) group.position.y = def.flyY;
    scene.add(group);

    // animation
    const mixer = new THREE.AnimationMixer(group.userData.model);
    const clips = {};
    for (const cl of group.userData.animations) clips[cl.name] = cl;
    let moveAction = null, deathAction = null;
    if (clips[anim]) {
      moveAction = mixer.clipAction(clips[anim]);
      moveAction.play();
      moveAction.timeScale = 0.8 + Math.random() * 0.5;
    }
    if (isBoss && clips[def.deathAnim]) deathAction = mixer.clipAction(clips[def.deathAnim]);

    const maxHp = Math.round(def.hp * scale.hp);
    const e = {
      def, isBoss, group, mixer, moveAction, deathAction,
      hp: maxHp, maxHp,
      dmg: def.dmg * scale.dmg,
      xp: def.xp,
      speed: def.speed * (scale.speed || 1),
      radius: def.radius,
      fly: !!def.fly, flyY: def.flyY || 0,
      charge: !!def.charge, chargeCd: 1 + Math.random() * 2, lunge: 0, lungeDir: new THREE.Vector3(),
      slow: 0,
      hitCd: 0,
      dying: false, deadT: 0,
      bob: Math.random() * Math.PI * 2,
      bar: null,
    };

    if (isBoss || maxHp >= 30) {
      e.bar = makeHealthBar(isBoss ? 4 : 1.5, group.userData.size.y + 0.5);
      group.add(e.bar);
    }
    list.push(e);
    return e;
  }

  function spawn(typeKey, pos, scale) {
    if (list.length >= ENEMY_CAP) return null;
    return spawnFrom(ENEMY_TYPES[typeKey], pos, scale);
  }
  function spawnBoss(pos, scale) {
    return spawnFrom(BOSS_TYPE, pos, scale, true);
  }

  function remove(e) {
    scene.remove(e.group);
    e.group.traverse((o) => {
      if (o.isMesh) {
        o.geometry?.dispose?.();
        const m = o.material;
        if (Array.isArray(m)) m.forEach((x) => x.dispose?.());
        else m?.dispose?.();
      }
    });
    const i = list.indexOf(e);
    if (i >= 0) list.splice(i, 1);
  }

  // damage from a weapon; fromPos used for knockback/number placement
  function damageEnemy(e, dmg, isCrit, slowFor = 0) {
    if (e.dying) return;
    e.hp -= dmg;
    if (slowFor > 0) e.slow = Math.max(e.slow, slowFor);
    if (cb.onDamage) cb.onDamage(e, dmg, isCrit);
    if (e.bar) {
      e.bar.visible = true;
      e.bar.userData.fg.scale.x = e.bar.userData.width * Math.max(0, e.hp / e.maxHp);
    }
    if (e.hp <= 0) kill(e);
  }

  function kill(e) {
    if (e.dying) return;
    e.dying = true;
    if (cb.onKill) cb.onKill(e); // spawns xp, scores, sfx
    const col = e.def.emissive || new THREE.Color(0xffffff);
    effects.burst(e.group.position, col, e.isBoss ? 60 : 16, e.isBoss ? 10 : 6, e.isBoss ? 6 : 3);
    effects.ring(e.group.position, col, e.isBoss ? 12 : 3, e.isBoss ? 0.8 : 0.35);
    if (e.deathAction) {
      e.moveAction?.stop();
      e.deathAction.reset();
      e.deathAction.setLoop(THREE.LoopOnce, 1);
      e.deathAction.clampWhenFinished = true;
      e.deathAction.play();
      e.deadT = 1.4;
    } else {
      e.deadT = 0.35; // shrink out
    }
    if (e.bar) e.bar.visible = false;
  }

  function update(dt, player) {
    const p = player.position;
    for (let idx = list.length - 1; idx >= 0; idx--) {
      const e = list[idx];
      e.mixer.update(dt);

      if (e.dying) {
        e.deadT -= dt;
        if (!e.deathAction) {
          const s = Math.max(0.001, e.deadT / 0.35);
          e.group.scale.setScalar(s);
        }
        if (e.deadT <= 0) remove(e);
        continue;
      }

      e.hitCd = Math.max(0, e.hitCd - dt);
      e.slow = Math.max(0, e.slow - dt);

      // direction to player (XZ)
      tmp.set(p.x - e.group.position.x, 0, p.z - e.group.position.z);
      const dist = tmp.length() || 0.0001;
      tmp.multiplyScalar(1 / dist);

      let spd = e.speed * (e.slow > 0 ? 0.45 : 1);

      // charger lunge logic
      if (e.charge) {
        e.chargeCd -= dt;
        if (e.lunge > 0) {
          e.lunge -= dt;
          tmp.copy(e.lungeDir);
          spd = e.speed * 2.7;
        } else if (e.chargeCd <= 0 && dist < 16 && dist > 3.5) {
          e.lunge = 0.55; e.chargeCd = 2.6;
          e.lungeDir.copy(tmp);
        }
      }

      // move (stop at contact)
      const contact = e.radius + player.radius;
      if (dist > contact) {
        e.group.position.x += tmp.x * spd * dt;
        e.group.position.z += tmp.z * spd * dt;
      }
      // keep flyers aloft, with a gentle bob
      if (e.fly) {
        e.bob += dt * 3;
        e.group.position.y = e.flyY + Math.sin(e.bob) * 0.4;
      } else {
        e.group.position.y = 0;
      }

      // face the player
      e.group.rotation.y = Math.atan2(tmp.x, tmp.z);

      // keep inside arena
      const rr = Math.hypot(e.group.position.x, e.group.position.z);
      if (rr > ARENA_R - 0.5) {
        e.group.position.x *= (ARENA_R - 0.5) / rr;
        e.group.position.z *= (ARENA_R - 0.5) / rr;
      }

      // contact damage
      if (dist <= contact + 0.15 && e.hitCd <= 0) {
        e.hitCd = 0.6;
        if (cb.onPlayerHit) cb.onPlayerHit(e.dmg, e);
      }

      // billboard the health bar toward the (fixed-orientation) camera
      if (e.bar && e.bar.visible) {
        e.bar.quaternion.identity(); // sprites already face camera; group offset only
      }
    }

    // light separation so the horde spreads instead of stacking
    separate(dt);
  }

  // O(n^2) but n is capped; only pushes near-overlapping pairs apart.
  function separate(dt) {
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (a.dying) continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (b.dying || b.fly !== a.fly) continue;
        const dx = a.group.position.x - b.group.position.x;
        const dz = a.group.position.z - b.group.position.z;
        const minD = (a.radius + b.radius) * 0.85;
        const d2 = dx * dx + dz * dz;
        if (d2 > 0.0001 && d2 < minD * minD) {
          const d = Math.sqrt(d2);
          const push = ((minD - d) / d) * 0.5;
          a.group.position.x += dx * push;
          a.group.position.z += dz * push;
          b.group.position.x -= dx * push;
          b.group.position.z -= dz * push;
        }
      }
    }
  }

  // --- queries used by weapons ---
  function nearest(pos, maxDist, exclude) {
    let best = null, bestD = maxDist * maxDist;
    for (const e of list) {
      if (e.dying || e === exclude) continue;
      const dx = e.group.position.x - pos.x, dz = e.group.position.z - pos.z;
      const d = dx * dx + dz * dz;
      if (d < bestD) { bestD = d; best = e; }
    }
    return best;
  }
  function forEachInRadius(pos, r, fn) {
    const r2 = r * r;
    for (const e of list) {
      if (e.dying) continue;
      const dx = e.group.position.x - pos.x, dz = e.group.position.z - pos.z;
      if (dx * dx + dz * dz <= r2) fn(e);
    }
  }
  function clear() {
    for (let i = list.length - 1; i >= 0; i--) remove(list[i]);
  }

  return {
    list, spawn, spawnBoss, update, damageEnemy, nearest, forEachInRadius, clear,
    aliveCount: () => list.filter((e) => !e.dying).length,
    set onKill(fn) { cb.onKill = fn; },
    set onPlayerHit(fn) { cb.onPlayerHit = fn; },
    set onDamage(fn) { cb.onDamage = fn; },
  };
}
