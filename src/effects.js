import * as THREE from "three";

// Lightweight pooled VFX: particle bursts, expanding rings, lightning beams,
// and camera shake. Everything reuses fixed pools — no per-hit allocation.
export function createEffects(scene) {
  // ---------- particles (single Points buffer) ----------
  const MAX = 700;
  const pos = new Float32Array(MAX * 3);
  const colArr = new Float32Array(MAX * 3);   // displayed colour (base * fade)
  const baseCol = new Float32Array(MAX * 3);  // colour at spawn
  const vel = new Float32Array(MAX * 3);
  const life = new Float32Array(MAX);
  const ttl = new Float32Array(MAX);
  for (let i = 0; i < MAX; i++) pos[i * 3 + 1] = -1000;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  geo.setAttribute("color", new THREE.BufferAttribute(colArr, 3));
  const pmat = new THREE.PointsMaterial({
    size: 0.42, vertexColors: true, transparent: true, opacity: 0.95,
    depthWrite: false, blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, pmat);
  points.frustumCulled = false;
  scene.add(points);
  let head = 0;
  const c = new THREE.Color();

  function burst(p, color, count = 14, spread = 6, up = 3) {
    c.set(color);
    for (let n = 0; n < count; n++) {
      const i = head; head = (head + 1) % MAX;
      pos[i * 3] = p.x; pos[i * 3 + 1] = p.y + 0.6; pos[i * 3 + 2] = p.z;
      const a = Math.random() * Math.PI * 2;
      const s = Math.random() * spread;
      vel[i * 3] = Math.cos(a) * s;
      vel[i * 3 + 1] = Math.random() * up + 1;
      vel[i * 3 + 2] = Math.sin(a) * s;
      baseCol[i * 3] = c.r; baseCol[i * 3 + 1] = c.g; baseCol[i * 3 + 2] = c.b;
      colArr[i * 3] = c.r; colArr[i * 3 + 1] = c.g; colArr[i * 3 + 2] = c.b;
      ttl[i] = life[i] = 0.5 + Math.random() * 0.4;
    }
  }

  // ---------- expanding rings ----------
  const RINGS = 24;
  const ringPool = [];
  for (let i = 0; i < RINGS; i++) {
    const m = new THREE.Mesh(
      new THREE.TorusGeometry(1, 0.09, 6, 40),
      new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false })
    );
    m.rotation.x = Math.PI / 2;
    m.visible = false;
    scene.add(m);
    ringPool.push({ m, t: 0, dur: 0, from: 0, to: 1 });
  }
  let ringHead = 0;
  function ring(p, color, to = 6, dur = 0.4, from = 0.4, y = 0.4) {
    const r = ringPool[ringHead]; ringHead = (ringHead + 1) % RINGS;
    r.m.position.set(p.x, y, p.z);
    r.m.material.color.set(color);
    r.m.visible = true;
    r.t = 0; r.dur = dur; r.from = from; r.to = to;
  }

  // ---------- lightning beams ----------
  const BEAMS = 32;
  const beamPool = [];
  for (let i = 0; i < BEAMS; i++) {
    const g = new THREE.CylinderGeometry(0.08, 0.08, 1, 5);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.visible = false;
    scene.add(m);
    beamPool.push({ m, t: 0, dur: 0 });
  }
  let beamHead = 0;
  const upv = new THREE.Vector3(0, 1, 0);
  const mid = new THREE.Vector3();
  const dir = new THREE.Vector3();
  const quat = new THREE.Quaternion();
  function beam(a, b, color, dur = 0.14) {
    const e = beamPool[beamHead]; beamHead = (beamHead + 1) % BEAMS;
    mid.addVectors(a, b).multiplyScalar(0.5);
    dir.subVectors(b, a);
    const len = dir.length() || 0.001;
    e.m.position.copy(mid);
    e.m.scale.set(1, len, 1);
    quat.setFromUnitVectors(upv, dir.normalize());
    e.m.quaternion.copy(quat);
    e.m.material.color.set(color);
    e.m.visible = true;
    e.t = 0; e.dur = dur;
  }

  // ---------- camera shake ----------
  let shakeAmt = 0;

  return {
    burst, ring, beam,
    shake(a) { shakeAmt = Math.min(1.3, shakeAmt + a); },
    shakeOffset(out) {
      if (shakeAmt <= 0.001) { out.set(0, 0, 0); return; }
      out.set((Math.random() - 0.5) * shakeAmt, (Math.random() - 0.5) * shakeAmt * 0.6, (Math.random() - 0.5) * shakeAmt);
    },
    update(dt) {
      shakeAmt = Math.max(0, shakeAmt - dt * 4.5);
      for (let i = 0; i < MAX; i++) {
        if (life[i] <= 0) continue;
        life[i] -= dt;
        if (life[i] <= 0) { pos[i * 3 + 1] = -1000; colArr[i * 3] = colArr[i * 3 + 1] = colArr[i * 3 + 2] = 0; continue; }
        const k = life[i] / ttl[i];
        vel[i * 3 + 1] -= 9 * dt;
        pos[i * 3] += vel[i * 3] * dt;
        pos[i * 3 + 1] += vel[i * 3 + 1] * dt;
        pos[i * 3 + 2] += vel[i * 3 + 2] * dt;
        colArr[i * 3] = baseCol[i * 3] * k;
        colArr[i * 3 + 1] = baseCol[i * 3 + 1] * k;
        colArr[i * 3 + 2] = baseCol[i * 3 + 2] * k;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;

      for (const r of ringPool) {
        if (!r.m.visible) continue;
        r.t += dt;
        const k = r.t / r.dur;
        if (k >= 1) { r.m.visible = false; continue; }
        const s = r.from + (r.to - r.from) * k;
        r.m.scale.set(s, s, 1);
        r.m.material.opacity = 0.9 * (1 - k);
      }
      for (const e of beamPool) {
        if (!e.m.visible) continue;
        e.t += dt;
        const k = e.t / e.dur;
        if (k >= 1) { e.m.visible = false; continue; }
        e.m.material.opacity = 1 - k;
      }
    },
  };
}
