import * as THREE from "three";
import { ARENA_R } from "./config.js";

// Builds and owns the neon playfield: ground, grid, boundary ring, pillars,
// lights and fog. Re-skins to a new biome palette on demand.
export function createArena(scene) {
  const group = new THREE.Group();
  scene.add(group);

  // fog gives the endless-dark look and hides the horde spawning in
  scene.fog = new THREE.FogExp2(0x05060f, 0.019);

  // ---- ground disc ----
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x070912, roughness: 0.85, metalness: 0.3,
  });
  const ground = new THREE.Mesh(new THREE.CircleGeometry(ARENA_R + 8, 64), groundMat);
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);

  // ---- neon grid ----
  // Single-colour material (vertexColors off) so biome swaps can recolour it.
  const grid = new THREE.GridHelper(ARENA_R * 2, 40, 0x35f0ff, 0x35f0ff);
  grid.material.vertexColors = false;
  grid.material.color = new THREE.Color(0x35f0ff);
  grid.material.transparent = true;
  grid.material.opacity = 0.5;
  grid.position.y = 0.02;
  group.add(grid);

  // ---- glowing boundary ring ----
  const ringMat = new THREE.MeshBasicMaterial({ color: 0x35f0ff });
  const ring = new THREE.Mesh(new THREE.TorusGeometry(ARENA_R, 0.35, 8, 96), ringMat);
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.2;
  group.add(ring);

  // ---- boundary posts ----
  const posts = [];
  const postGeo = new THREE.CylinderGeometry(0.35, 0.35, 4.5, 6);
  const N = 28;
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2;
    const m = new THREE.Mesh(postGeo, new THREE.MeshBasicMaterial({ color: 0x35f0ff }));
    m.position.set(Math.cos(a) * ARENA_R, 2.25, Math.sin(a) * ARENA_R);
    group.add(m);
    posts.push(m);
  }

  // ---- decorative inner pillars (visual depth, non-colliding) ----
  const pillars = [];
  const pGeo = new THREE.CylinderGeometry(0.6, 0.9, 8, 6);
  const spots = [[-18, -12], [20, -20], [-24, 18], [16, 22], [0, -30], [30, 6], [-30, -2]];
  for (const [x, z] of spots) {
    const m = new THREE.Mesh(pGeo, new THREE.MeshStandardMaterial({
      color: 0x0c1430, emissive: 0x35f0ff, emissiveIntensity: 0.4,
      roughness: 0.4, metalness: 0.6,
    }));
    m.position.set(x, 4, z);
    m.castShadow = true;
    group.add(m);
    pillars.push(m);
  }

  // ---- atmosphere: faint drifting motes overhead ----
  const moteGeo = new THREE.BufferGeometry();
  const MOTES = 240;
  const mp = new Float32Array(MOTES * 3);
  for (let i = 0; i < MOTES; i++) {
    mp[i * 3] = (Math.random() - 0.5) * ARENA_R * 2.4;
    mp[i * 3 + 1] = Math.random() * 26 + 2;
    mp[i * 3 + 2] = (Math.random() - 0.5) * ARENA_R * 2.4;
  }
  moteGeo.setAttribute("position", new THREE.BufferAttribute(mp, 3));
  const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({
    color: 0x35f0ff, size: 0.28, transparent: true, opacity: 0.5, depthWrite: false,
  }));
  group.add(motes);

  // ---- lights ----
  const hemi = new THREE.HemisphereLight(0x3a5f9e, 0x0a0c18, 1.7);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xd6ecff, 1.7);
  key.position.set(18, 40, 14);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.near = 1;
  key.shadow.camera.far = 120;
  const d = 60;
  key.shadow.camera.left = -d; key.shadow.camera.right = d;
  key.shadow.camera.top = d; key.shadow.camera.bottom = -d;
  scene.add(key);
  const accent = new THREE.PointLight(0x35f0ff, 60, 90, 2);
  accent.position.set(0, 14, 0);
  scene.add(accent);

  const accentColor = new THREE.Color(0x35f0ff);

  return {
    group,
    update(dt, t) {
      ring.rotation.z += dt * 0.15;
      grid.position.y = 0.02 + Math.sin(t * 1.5) * 0.01;
      motes.rotation.y += dt * 0.02;
      const pulse = 0.4 + Math.sin(t * 2) * 0.12;
      pillars.forEach((p) => (p.material.emissiveIntensity = pulse));
    },
    setBiome(b) {
      const fog = new THREE.Color(b.fog);
      scene.fog.color.copy(fog);
      groundMat.color.set(b.ground);
      const hot = new THREE.Color(b.gridHot);
      const cold = new THREE.Color(b.grid);
      // GridHelper colors live in its vertex-colored geometry; rebuild cheaply.
      grid.material.color.copy(hot);
      ringMat.color.copy(hot);
      accentColor.set(b.accent);
      accent.color.copy(accentColor);
      hemi.color.set(b.hemi);
      posts.forEach((p) => p.material.color.copy(hot));
      pillars.forEach((p) => p.material.emissive.copy(hot));
      motes.material.color.copy(hot);
      void cold;
    },
    accentColor,
  };
}
