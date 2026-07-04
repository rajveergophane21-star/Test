import * as THREE from "three";

// Pooled XP orbs (with magnet homing) and occasional health drops.
export function createPickups(scene, effects) {
  const orbGeo = new THREE.OctahedronGeometry(0.32, 0);
  const healGeo = new THREE.BoxGeometry(0.5, 0.5, 0.5);
  const POOL = 260;
  const pool = [];
  for (let i = 0; i < POOL; i++) {
    const m = new THREE.Mesh(orbGeo, new THREE.MeshBasicMaterial({ color: 0x35f0ff, blending: THREE.AdditiveBlending, transparent: true }));
    m.visible = false;
    scene.add(m);
    pool.push({ m, active: false, xp: 0, heal: 0, vx: 0, vz: 0, homing: false, spin: Math.random() });
  }
  let head = 0;

  function grab() {
    for (let n = 0; n < POOL; n++) {
      const o = pool[head]; head = (head + 1) % POOL;
      if (!o.active) return o;
    }
    return pool[head]; // overwrite oldest if saturated
  }

  function xpColor(v) {
    if (v >= 40) return 0xffd23c;
    if (v >= 10) return 0xc14dff;
    if (v >= 4) return 0x6f8cff;
    return 0x35f0ff;
  }

  function spawnXP(pos, xp) {
    const o = grab();
    o.active = true; o.xp = xp; o.heal = 0; o.homing = false; o.age = 0;
    o.m.geometry = orbGeo;
    o.m.material.color.set(xpColor(xp));
    const a = Math.random() * Math.PI * 2, s = 1.5 + Math.random() * 2.5;
    o.vx = Math.cos(a) * s; o.vz = Math.sin(a) * s;
    o.m.position.set(pos.x, 0.6, pos.z);
    o.m.scale.setScalar(xp >= 40 ? 1.6 : xp >= 10 ? 1.2 : 1);
    o.m.visible = true;
  }

  function spawnHeal(pos, amount) {
    const o = grab();
    o.active = true; o.xp = 0; o.heal = amount; o.homing = false;
    o.m.geometry = healGeo;
    o.m.material.color.set(0xff4d6a);
    o.vx = 0; o.vz = 0;
    o.m.position.set(pos.x, 0.6, pos.z);
    o.m.scale.setScalar(1);
    o.m.visible = true;
  }

  function update(dt, player, onXP, onHeal) {
    const p = player.position;
    const mag = player.stats.magnet;
    for (const o of pool) {
      if (!o.active) continue;
      o.spin += dt * 3;
      o.age = (o.age || 0) + dt;
      o.m.rotation.y = o.spin;
      o.m.rotation.x = o.spin * 0.5;

      const dx = p.x - o.m.position.x, dz = p.z - o.m.position.z;
      const dist = Math.hypot(dx, dz) || 0.0001;

      if (o.age < 0.35) {
        // brief scatter "pop" on spawn
        o.m.position.x += o.vx * dt;
        o.m.position.z += o.vz * dt;
      } else {
        // always drift toward the player: fast vacuum inside magnet range, a
        // gentle pull outside so distant XP is never permanently stranded.
        const pull = dist < mag ? 16 + (mag - dist) * 2 : 8;
        o.m.position.x += (dx / dist) * pull * dt;
        o.m.position.z += (dz / dist) * pull * dt;
      }
      o.m.position.y = 0.6 + Math.sin(o.spin) * 0.12;

      if (dist < 1.1) {
        o.active = false; o.m.visible = false;
        if (o.xp) onXP(o.xp, o.m.position);
        if (o.heal) { onHeal(o.heal); effects.ring(o.m.position, 0xff4d6a, 2, 0.3, 0.5); }
      }
    }
  }

  function clear() {
    for (const o of pool) { o.active = false; o.m.visible = false; }
  }

  return { spawnXP, spawnHeal, update, clear };
}
