import * as THREE from "three";

// Auto-firing weapon system. Reads owned weapons + levels from player.stats and
// applies global damage/fire-rate multipliers. Everything auto-targets — the
// player only moves and dashes.
export function createWeaponSystem(scene, effects, enemyMgr, player) {
  const S = player.stats;
  const runtime = {};            // weaponKey -> { timer, ... }
  const getLvl = (k) => S.weapons[k] || 0;

  // ---- projectile pools ----
  const bolts = [];
  const boltGeo = new THREE.SphereGeometry(0.28, 8, 8);
  function boltMesh(color) {
    const m = new THREE.Mesh(boltGeo, new THREE.MeshBasicMaterial({ color, blending: THREE.AdditiveBlending, transparent: true }));
    m.visible = false; scene.add(m); return m;
  }
  const boltPool = Array.from({ length: 80 }, () => boltMesh(0x8ff6ff));
  let boltHead = 0;

  const mortars = [];
  const mortarGeo = new THREE.SphereGeometry(0.42, 10, 10);
  const mortarPool = Array.from({ length: 24 }, () => {
    const m = new THREE.Mesh(mortarGeo, new THREE.MeshBasicMaterial({ color: 0xff7adf, blending: THREE.AdditiveBlending, transparent: true }));
    m.visible = false; scene.add(m); return m;
  });
  let mortarHead = 0;

  // ---- orbit shield ----
  const orbGroup = new THREE.Group();
  scene.add(orbGroup);
  const orbGeo = new THREE.SphereGeometry(0.4, 10, 10);
  const MAX_ORBS = 8;
  const orbMeshes = Array.from({ length: MAX_ORBS }, () => {
    const m = new THREE.Mesh(orbGeo, new THREE.MeshBasicMaterial({ color: 0x9ffcff, blending: THREE.AdditiveBlending, transparent: true }));
    m.visible = false; orbGroup.add(m); return m;
  });
  let orbAngle = 0;

  const tmp = new THREE.Vector3();

  function dealDamage(e, base, slowFor = 0) {
    const crit = Math.random() < 0.10;
    const dmg = crit ? base * 2 : base;
    enemyMgr.damageEnemy(e, dmg, crit, slowFor);
  }

  function fireBolt(origin, angle, dmg, speed, pierce, color) {
    const m = boltPool[boltHead]; boltHead = (boltHead + 1) % boltPool.length;
    m.position.set(origin.x, 1.1, origin.z);
    m.material.color.set(color);
    m.visible = true;
    bolts.push({ m, vx: Math.sin(angle) * speed, vz: Math.cos(angle) * speed, life: 1.6, dmg, pierce, hit: new Set() });
  }

  function fireMortar(origin, target, dmg, blast) {
    const m = mortarPool[mortarHead]; mortarHead = (mortarHead + 1) % mortarPool.length;
    m.position.set(origin.x, 1.2, origin.z);
    m.visible = true;
    mortars.push({ m, x0: origin.x, z0: origin.z, tx: target.x, tz: target.z, t: 0, dur: 0.65, dmg, blast });
  }

  // ---- per-weapon fire behaviour ----
  function tickBolt(dt) {
    const lvl = getLvl("bolt"); if (!lvl) return;
    const rt = runtime.bolt || (runtime.bolt = { timer: 0 });
    rt.timer -= dt;
    if (rt.timer > 0) return;
    const cd = Math.max(0.16, 0.72 - lvl * 0.055) / S.fireRateMult;
    rt.timer = cd;
    const target = enemyMgr.nearest(player.position, 40);
    if (!target) { rt.timer = 0.1; return; }
    const dmg = (10 + lvl * 4) * S.damageMult;
    const count = 1 + Math.floor(lvl / 3);
    const pierce = lvl >= 5 ? 1 : 0;
    tmp.set(target.group.position.x - player.position.x, 0, target.group.position.z - player.position.z);
    const base = Math.atan2(tmp.x, tmp.z);
    for (let i = 0; i < count; i++) {
      const off = (i - (count - 1) / 2) * 0.18;
      fireBolt(player.position, base + off, dmg, 30, pierce, 0x8ff6ff);
    }
  }

  function tickMortar(dt) {
    const lvl = getLvl("mortar"); if (!lvl) return;
    const rt = runtime.mortar || (runtime.mortar = { timer: 0.5 });
    rt.timer -= dt;
    if (rt.timer > 0) return;
    rt.timer = Math.max(0.7, 2.2 - lvl * 0.15) / S.fireRateMult;
    const target = enemyMgr.nearest(player.position, 40);
    if (!target) { rt.timer = 0.15; return; }
    fireMortar(player.position, target.group.position, (14 + lvl * 6) * S.damageMult, 3 + lvl * 0.4);
  }

  function tickNova(dt) {
    const lvl = getLvl("nova"); if (!lvl) return;
    const rt = runtime.nova || (runtime.nova = { timer: 1 });
    rt.timer -= dt;
    if (rt.timer > 0) return;
    rt.timer = Math.max(1.1, 3.0 - lvl * 0.18) / S.fireRateMult;
    const radius = 4 + lvl * 0.55;
    const dmg = (8 + lvl * 4) * S.damageMult;
    effects.ring(player.position, 0x6ff0ff, radius, 0.5, 0.5);
    enemyMgr.forEachInRadius(player.position, radius, (e) => dealDamage(e, dmg, 1.3));
  }

  function tickChain(dt) {
    const lvl = getLvl("chain"); if (!lvl) return;
    const rt = runtime.chain || (runtime.chain = { timer: 0.6 });
    rt.timer -= dt;
    if (rt.timer > 0) return;
    rt.timer = Math.max(0.5, 1.5 - lvl * 0.1) / S.fireRateMult;
    let node = enemyMgr.nearest(player.position, 18);
    if (!node) { rt.timer = 0.15; return; }
    const jumps = 2 + lvl;
    let dmg = (9 + lvl * 4) * S.damageMult;
    const hit = new Set();
    let from = player.position;
    for (let j = 0; j < jumps && node; j++) {
      hit.add(node);
      tmp.set(node.group.position.x, 1.2, node.group.position.z);
      effects.beam(new THREE.Vector3(from.x, 1.2, from.z), tmp, 0xbff4ff);
      dealDamage(node, dmg);
      dmg *= 0.85;
      from = { x: node.group.position.x, z: node.group.position.z };
      // next: nearest unhit within jump range
      let best = null, bestD = 49;
      for (const e of enemyMgr.list) {
        if (e.dying || hit.has(e)) continue;
        const dx = e.group.position.x - from.x, dz = e.group.position.z - from.z;
        const d = dx * dx + dz * dz;
        if (d < bestD) { bestD = d; best = e; }
      }
      node = best;
    }
  }

  function tickOrb(dt) {
    const lvl = getLvl("orb");
    orbGroup.position.set(player.position.x, 1.1, player.position.z);
    if (!lvl) { orbMeshes.forEach((m) => (m.visible = false)); return; }
    const count = Math.min(MAX_ORBS, 2 + Math.floor((lvl - 1) / 2));
    const radius = 2.6 + lvl * 0.2;
    const dmg = (6 + lvl * 3) * S.damageMult;
    orbAngle += dt * (2.2 + lvl * 0.12);
    for (let i = 0; i < MAX_ORBS; i++) {
      const m = orbMeshes[i];
      if (i >= count) { m.visible = false; continue; }
      const a = orbAngle + (i / count) * Math.PI * 2;
      m.position.set(Math.cos(a) * radius, 0, Math.sin(a) * radius);
      m.visible = true;
      // damage enemies near this orb (per-enemy cooldown)
      const wx = orbGroup.position.x + m.position.x;
      const wz = orbGroup.position.z + m.position.z;
      for (const e of enemyMgr.list) {
        if (e.dying) continue;
        const dx = e.group.position.x - wx, dz = e.group.position.z - wz;
        if (dx * dx + dz * dz < (e.radius + 0.6) * (e.radius + 0.6)) {
          if ((e._orbCd || 0) <= 0) { e._orbCd = 0.35; dealDamage(e, dmg); }
        }
      }
    }
  }

  function updateProjectiles(dt) {
    // bolts
    for (let i = bolts.length - 1; i >= 0; i--) {
      const b = bolts[i];
      b.life -= dt;
      b.m.position.x += b.vx * dt;
      b.m.position.z += b.vz * dt;
      let done = b.life <= 0;
      if (!done) {
        for (const e of enemyMgr.list) {
          if (e.dying || b.hit.has(e)) continue;
          const dx = e.group.position.x - b.m.position.x, dz = e.group.position.z - b.m.position.z;
          const rr = e.radius + 0.4;
          if (dx * dx + dz * dz < rr * rr) {
            dealDamage(e, b.dmg);
            b.hit.add(e);
            effects.burst(b.m.position, 0x8ff6ff, 5, 3, 2);
            if (b.pierce > 0) b.pierce--; else { done = true; break; }
          }
        }
      }
      const rad = Math.hypot(b.m.position.x, b.m.position.z);
      if (rad > 60) done = true;
      if (done) { b.m.visible = false; bolts.splice(i, 1); }
    }
    // mortars
    for (let i = mortars.length - 1; i >= 0; i--) {
      const m = mortars[i];
      m.t += dt;
      const k = Math.min(1, m.t / m.dur);
      m.m.position.x = m.x0 + (m.tx - m.x0) * k;
      m.m.position.z = m.z0 + (m.tz - m.z0) * k;
      m.m.position.y = 1.2 + Math.sin(k * Math.PI) * 6;
      if (k >= 1) {
        tmp.set(m.tx, 0.4, m.tz);
        effects.ring(tmp, 0xff7adf, m.blast, 0.45, 0.6);
        effects.burst(tmp, 0xff7adf, 24, 8, 4);
        effects.shake(0.25);
        enemyMgr.forEachInRadius(tmp, m.blast, (e) => dealDamage(e, m.dmg));
        m.m.visible = false; mortars.splice(i, 1);
      }
    }
  }

  return {
    update(dt) {
      // decay transient per-enemy orb cooldowns
      for (const e of enemyMgr.list) if (e._orbCd > 0) e._orbCd -= dt;
      tickBolt(dt);
      tickMortar(dt);
      tickNova(dt);
      tickChain(dt);
      tickOrb(dt);
      updateProjectiles(dt);
    },
    reset() {
      bolts.forEach((b) => (b.m.visible = false));
      mortars.forEach((m) => (m.m.visible = false));
      bolts.length = 0; mortars.length = 0;
      orbMeshes.forEach((m) => (m.visible = false));
      for (const k in runtime) delete runtime[k];
    },
  };
}
