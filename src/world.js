import * as THREE from "three";
import { instantiate } from "./assets.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

const PROP_LABELS = {
  mug: ["Spilled the cold brew! ☕", "$7 oat latte, gone", "Barista weeps"],
  monitor: ["Smashed a monitor! \u{1F5A5}️", "IT ticket #4041 filed", "That was a 4K display"],
  stapler: ["Yeeted the stapler! \u{1F587}️", "That was Milton's stapler", "Red Swingline, airborne"],
  chair: ["Herman Miller down! \u{1FA91}", "Ergonomic tragedy", "$1,400 chair yeeted"],
  plant: ["Murdered the ficus \u{1FAB4}", "So much for going green", "Facilities is furious"],
  cooler: ["WATER COOLER DOWN! \u{1F4A6}", "Flooded the 4th floor", "The gossip hub is gone"],
  printer: ["The printer finally paid \u{1F5A8}️", "Nobody will miss it", "PC LOAD LETTER? not anymore"],
};
const FLEE_LABELS = [
  "Intern fled in terror! \u{1F631}", "Unpaid intern quit!", "Someone's updating LinkedIn",
  "HR has been notified", "PTO request: effective now",
];
const RAGDOLL_LABELS = [
  "Bowled over an engineer! \u{1F3B3}", "Standup meeting cancelled", "That's going in the exit interview",
  "Equity revoked, mid-air", "Sprint velocity: zero",
];

const PROP_DEF = {
  mug: { points: 120, sound: "clink" },
  monitor: { points: 320, sound: "thump" },
  stapler: { points: 150, sound: "thump" },
  chair: { points: 240, sound: "thump" },
  plant: { points: 300, sound: "thump" },
  cooler: { points: 650, sound: "thump" },
  printer: { points: 500, sound: "thump" },
};

// target sizes (metres) for normalising each model
const SIZES = {
  desk: { targetHeight: 0.8 },
  chair: { targetHeight: 1.05 },
  monitor: { targetHeight: 0.42 },
  mug: { targetHeight: 0.13 },
  plant: { targetHeight: 0.95 },
  cooler: { targetHeight: 1.35 },
  printer: { targetHeight: 0.6 },
  stapler: { targetSize: 0.22 },
  worker1: { targetHeight: 1.7 },
  worker2: { targetHeight: 1.7 },
  worker3: { targetHeight: 1.7 },
};

export function buildWorld(scene, models) {
  const group = new THREE.Group();
  scene.add(group);

  const props = [];
  const interns = [];
  const deskAABBs = [];
  const HALF = 15;

  // ---- Floor + carpet runners (environment geometry, not modelled assets) ----
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(HALF * 2, HALF * 2),
    new THREE.MeshLambertMaterial({ color: 0x7c8899 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);
  for (const zc of [-8, 0, 8]) {
    const rug = new THREE.Mesh(
      new THREE.PlaneGeometry(HALF * 2 - 2, 3.4),
      new THREE.MeshLambertMaterial({ color: 0x3d5a6c })
    );
    rug.rotation.x = -Math.PI / 2;
    rug.position.set(0, 0.01, zc);
    rug.receiveShadow = true;
    group.add(rug);
  }

  // ---- Walls with a window strip ----
  const wallMat = new THREE.MeshLambertMaterial({ color: 0xe7ecf2 });
  const glassMat = new THREE.MeshLambertMaterial({ color: 0x9fd4e6, transparent: true, opacity: 0.3 });
  function wall(x, z, w, rotY) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.rotation.y = rotY;
    const base = new THREE.Mesh(new THREE.BoxGeometry(w, 4, 0.3), wallMat);
    base.position.y = 2;
    base.receiveShadow = true;
    g.add(base);
    const glass = new THREE.Mesh(new THREE.BoxGeometry(w * 0.9, 1.6, 0.34), glassMat);
    glass.position.y = 2.5;
    g.add(glass);
    group.add(g);
  }
  wall(0, -HALF, HALF * 2, 0);
  wall(0, HALF, HALF * 2, 0);
  wall(-HALF, 0, HALF * 2, Math.PI / 2);
  wall(HALF, 0, HALF * 2, Math.PI / 2);

  // ---- Company mission sign (comedy) ----
  const sign = makeCanvasPlane(
    ["GOOSE INC.", "“Move fast and honk things”", "Q3 ALL-HANDS — MANDATORY FUN"],
    6.6, 2.3, "#0e1b2a", ["#ffd23f", "#8fe3ff", "#bcd0e0"]
  );
  sign.position.set(0, 2.6, -HALF + 0.22);
  group.add(sign);

  // ---- Ceiling light panels ----
  const lampMat = new THREE.MeshBasicMaterial({ color: 0xfffbe6 });
  for (const lx of [-9, -3, 3, 9]) {
    for (const lz of [-8, 0, 8]) {
      const lamp = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 1.1), lampMat);
      lamp.rotation.x = Math.PI / 2;
      lamp.position.set(lx, 3.9, lz);
      group.add(lamp);
    }
  }

  // ---- helper to spawn a normalized model instance ----
  function spawn(key, x, y, z, yaw = 0) {
    const holder = instantiate(models[key], { ...SIZES[key], yaw });
    holder.position.set(x, y, z);
    group.add(holder);
    return holder;
  }

  // ---- Desk clusters + interns (all Business Man, animated) ----
  const cols = [-9, -3, 3, 9];
  const rows = [-8, 0, 8];
  for (const cx of cols) {
    for (const cz of rows) {
      const face = cz < 0 ? 1 : -1; // desks face the central aisle
      buildDeskCluster(cx, cz, face, "worker1");
    }
  }

  // ---- Loose props around the edges ----
  addProp(spawn("cooler", -13, 0, -12), "cooler");
  addProp(spawn("cooler", 13, 0, 12), "cooler");
  addProp(spawn("plant", -13, 0, 12), "plant");
  addProp(spawn("plant", 13, 0, -12), "plant");
  addProp(spawn("plant", -13, 0, 0), "plant");
  addProp(spawn("plant", 13, 0, 0), "plant");
  addProp(spawn("printer", -13, 0, 6), "printer");
  addProp(spawn("printer", 13, 0, -6), "printer");

  function buildDeskCluster(x, z, face, workerKey) {
    const deskYaw = face > 0 ? 0 : Math.PI;
    const desk = spawn("desk", x, 0, z, deskYaw);
    const dz = desk.userData.size ? desk.userData.size.z : 1;
    const dx = desk.userData.size ? desk.userData.size.x : 1.6;
    deskAABBs.push({ minX: x - dx / 2 - 0.1, maxX: x + dx / 2 + 0.1, minZ: z - dz / 2 - 0.1, maxZ: z + dz / 2 + 0.1 });

    const topY = (desk.userData.size ? desk.userData.size.y : 0.8) - 0.02;
    // monitor at the back of the desk
    addProp(spawn("monitor", x - 0.35, topY, z - face * 0.18, deskYaw), "monitor");
    // mug + stapler toward the front
    addProp(spawn("mug", x + 0.3, topY, z + face * 0.2), "mug");
    addProp(spawn("stapler", x - 0.05, topY, z + face * 0.25, deskYaw), "stapler");

    // chair + intern behind the desk
    const chairZ = z + face * 0.75;
    addProp(spawn("chair", x, 0, chairZ, face > 0 ? Math.PI : 0), "chair");
    buildIntern(x, z + face * 1.2, face, workerKey);
  }

  function buildIntern(x, z, face, workerKey) {
    const holder = spawn(workerKey, x, 0, z, face > 0 ? 0 : Math.PI);
    holder.scale.setScalar(rand(0.94, 1.06)); // subtle variety
    const height = (holder.userData.size ? holder.userData.size.y : 1.7);

    // panic marker
    const panic = makeEmojiSprite("❗");
    panic.position.set(0, height + 0.35, 0);
    panic.scale.set(0.6, 0.6, 0.6);
    panic.visible = false;
    holder.add(panic);

    // animation mixer + actions
    const clips = holder.userData.animations || [];
    const find = (suffix) => clips.find((c) => c.name.endsWith(suffix));
    const mixer = new THREE.AnimationMixer(holder.userData.model);
    const actions = {};
    const idleClip = find("Idle") || find("Idle_Neutral");
    const runClip = find("Run");
    const deathClip = find("Death");
    if (idleClip) actions.idle = mixer.clipAction(idleClip);
    if (runClip) actions.run = mixer.clipAction(runClip);
    if (deathClip) {
      actions.death = mixer.clipAction(deathClip);
      actions.death.loop = THREE.LoopOnce;
      actions.death.clampWhenFinished = true;
    }
    if (actions.idle) actions.idle.play();
    mixer.update(rand(0, 3)); // desync idle

    interns.push({
      holder, panic, mixer, actions, anim: "idle",
      state: "working",
      scoredFlee: false, scoredRag: false,
      vel: V(0, 0, 0), angVel: V(0, 0, 0),
      resting: false, floorY: 0,
      bob: rand(0, 6.28),
      threat: null, height,
    });
  }

  function setAnim(it, name) {
    if (it.anim === name || !it.actions[name]) return;
    const next = it.actions[name];
    const prev = it.actions[it.anim];
    next.reset(); next.enabled = true; next.setEffectiveWeight(1);
    if (prev && prev !== next) { prev.fadeOut(0.18); next.fadeIn(0.18); }
    next.play();
    it.anim = name;
  }

  function addProp(holder, type) {
    const def = PROP_DEF[type];
    const r = holder.userData.radius || 0.3;
    props.push({
      holder, type, points: def.points, sound: def.sound, r,
      vel: V(0, 0, 0), angVel: V(0, 0, 0),
      resting: true, knocked: false, scored: false,
      spin: new THREE.Vector3(),
    });
  }

  // ================= physics =================
  function integrateBody(b, dt) {
    if (b.resting) return;
    b.vel.y -= 13 * dt;
    b.holder.position.addScaledVector(b.vel, dt);
    b.holder.rotation.x += b.angVel.x * dt;
    b.holder.rotation.y += b.angVel.y * dt;
    b.holder.rotation.z += b.angVel.z * dt;
    const lim = HALF - 0.6;
    for (const ax of ["x", "z"]) {
      if (b.holder.position[ax] > lim) { b.holder.position[ax] = lim; b.vel[ax] *= -0.4; }
      if (b.holder.position[ax] < -lim) { b.holder.position[ax] = -lim; b.vel[ax] *= -0.4; }
    }
    if (b.holder.position.y <= b.floorY) {
      b.holder.position.y = b.floorY;
      if (b.vel.y < 0) b.vel.y = -b.vel.y * 0.28;
      b.vel.x *= 0.7; b.vel.z *= 0.7;
      b.angVel.multiplyScalar(0.7);
      if (b.vel.lengthSq() < 0.3 && Math.abs(b.vel.y) < 0.5) {
        b.resting = true; b.vel.set(0, 0, 0); b.angVel.set(0, 0, 0);
      }
    }
  }

  function impulseProp(p, dir, force) {
    p.resting = false; p.knocked = true;
    p.vel.addScaledVector(dir, force);
    p.vel.y += force * 0.45 + 1.6;
    p.angVel.set(rand(-9, 9), rand(-9, 9), rand(-9, 9));
  }

  function scareIntern(it, threat, hard) {
    const events = [];
    const dir = it.holder.position.clone().sub(threat); dir.y = 0;
    if (dir.lengthSq() < 0.001) dir.set(rand(-1, 1), 0, rand(-1, 1));
    dir.normalize();
    if (hard && it.state !== "ragdoll") {
      it.state = "ragdoll";
      it.resting = false;
      it.vel.copy(dir).multiplyScalar(rand(1.5, 3.5)); it.vel.y = 0; // slide back, Death anim crumples
      it.angVel.set(0, 0, 0);
      it.panic.visible = true;
      setAnim(it, "death");
      if (!it.scoredRag) { it.scoredRag = true; events.push({ points: 600, label: pick(RAGDOLL_LABELS), pos: it.holder.position.clone(), sound: "yelp" }); }
    } else if (it.state === "working") {
      it.state = "flee"; it.threat = threat.clone(); it.panic.visible = true;
      setAnim(it, "run");
      if (!it.scoredFlee) { it.scoredFlee = true; events.push({ points: 250, label: pick(FLEE_LABELS), pos: it.holder.position.clone(), sound: "yelp" }); }
    } else if (it.state === "flee") {
      it.threat = threat.clone();
    }
    return events;
  }

  function update(dt, t) {
    for (const p of props) integrateBody(p, dt);
    for (const it of interns) {
      if (it.mixer) it.mixer.update(dt);
      if (it.state === "flee") {
        const away = it.holder.position.clone().sub(it.threat || V(0, 0, 0)); away.y = 0;
        if (away.lengthSq() < 0.01) away.set(1, 0, 0);
        away.normalize();
        it.holder.position.addScaledVector(away, 4.8 * dt); // Run clip animates the legs
        it.holder.position.x = THREE.MathUtils.clamp(it.holder.position.x, -HALF + 0.6, HALF - 0.6);
        it.holder.position.z = THREE.MathUtils.clamp(it.holder.position.z, -HALF + 0.6, HALF - 0.6);
        it.holder.rotation.y = Math.atan2(away.x, away.z);
      } else if (it.state === "ragdoll") {
        integrateBody(it, dt);
      }
    }
  }

  // Honk shockwave
  function applyHonk(center, radius, power) {
    const events = [];
    for (const p of props) {
      const d = p.holder.position.distanceTo(center);
      if (d < radius) {
        const dir = p.holder.position.clone().sub(center); dir.y = 0;
        if (dir.lengthSq() < 0.001) dir.set(rand(-1, 1), 0, rand(-1, 1));
        dir.normalize();
        impulseProp(p, dir, (1 - d / radius) * (5 + power * 4));
        if (!p.scored) { p.scored = true; events.push({ points: p.points, label: pick(PROP_LABELS[p.type]), pos: p.holder.position.clone(), sound: p.sound }); }
      }
    }
    for (const it of interns) {
      const d = it.holder.position.distanceTo(center);
      if (d < radius) events.push(...scareIntern(it, center, d < radius * 0.4));
    }
    return events;
  }

  // Goose body contact
  function applyGooseTouch(pos, vel, radius) {
    const events = [];
    const speed = vel.length();
    for (const p of props) {
      const d = p.holder.position.distanceTo(pos);
      if (d < radius + p.r) {
        const dir = p.holder.position.clone().sub(pos); dir.y = 0;
        if (dir.lengthSq() < 0.001) dir.set(rand(-1, 1), 0, rand(-1, 1));
        dir.normalize();
        impulseProp(p, dir, 2 + speed * 1.3);
        if (!p.scored && speed > 0.5) { p.scored = true; events.push({ points: p.points, label: pick(PROP_LABELS[p.type]), pos: p.holder.position.clone(), sound: p.sound }); }
      }
    }
    for (const it of interns) {
      if (it.state === "ragdoll") continue;
      const d = it.holder.position.distanceTo(pos);
      if (d < radius + 0.5 && speed > 0.6) events.push(...scareIntern(it, pos, true));
      else if (d < radius + 1.8 && it.state === "working") events.push(...scareIntern(it, pos, false));
    }
    return events;
  }

  // Push the goose circle out of static desks + keep it in the room.
  function collideStatic(pos, radius) {
    for (const b of deskAABBs) {
      const cx = THREE.MathUtils.clamp(pos.x, b.minX, b.maxX);
      const cz = THREE.MathUtils.clamp(pos.z, b.minZ, b.maxZ);
      const dx = pos.x - cx, dz = pos.z - cz;
      const d2 = dx * dx + dz * dz;
      if (d2 < radius * radius) {
        const d = Math.sqrt(d2) || 0.0001;
        const push = (radius - d) / d;
        pos.x += dx * push; pos.z += dz * push;
      }
    }
    const lim = HALF - 0.6;
    pos.x = THREE.MathUtils.clamp(pos.x, -lim, lim);
    pos.z = THREE.MathUtils.clamp(pos.z, -lim, lim);
  }

  return {
    group, props, interns, HALF,
    update, applyHonk, applyGooseTouch, collideStatic,
    totalInterns: interns.length,
  };
}

// ---- canvas helpers (UI textures, not 3D assets) ----
function makeEmojiSprite(char) {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const ctx = c.getContext("2d");
  ctx.font = "52px sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(char, 32, 36);
  const tex = new THREE.CanvasTexture(c);
  return new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
}

function makeCanvasPlane(lines, w, h, bg, colors) {
  const c = document.createElement("canvas");
  c.width = 1024;
  c.height = Math.round((h / w) * 1024);
  const ctx = c.getContext("2d");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  lines.forEach((line, i) => {
    ctx.fillStyle = colors[i] || "#fff";
    ctx.font = `bold ${i === 0 ? 130 : 62}px Arial, sans-serif`;
    ctx.fillText(line, c.width / 2, (c.height * (i + 0.5)) / lines.length);
  });
  const tex = new THREE.CanvasTexture(c);
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex }));
}
