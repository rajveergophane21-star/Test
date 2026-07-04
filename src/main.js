import * as THREE from "three";
import { loadModels, instantiate } from "./assets.js";
import { buildWorld } from "./world.js";
import { makeGoose } from "./goose.js";
import { createUI } from "./ui.js";
import * as Sound from "./audio.js";

const MODEL_KEYS = ["goose", "desk", "chair", "monitor", "worker1", "plant", "mug", "cooler", "printer", "stapler"];
// per-model facing correction (radians) — tuned so models face their intended direction
const GOOSE_YAW = 0;
const WORKER_YAW = 0;

const ROUND_TIME = 90;
const MAX_SPEED = 6.2;
const HONK_RADIUS = 5.0;
const HONK_COOLDOWN = 0.5;

const RATINGS = [
  { min: 12000, emoji: "🦄", rank: "UNICORN", sub: "You IPO'd on pure chaos. The board weeps tears of equity." },
  { min: 7000, emoji: "🚀", rank: "SERIES C", sub: "Nobody understands the business model but the line goes UP." },
  { min: 3500, emoji: "📈", rank: "SERIES A", sub: "A promising disruptor in the emerging honk economy." },
  { min: 1200, emoji: "💼", rank: "SEED ROUND", sub: "Mildly concerning numbers. Extremely fundable vibes." },
  { min: 0, emoji: "📉", rank: "BANKRUPT", sub: "Back to the pond. The SEC has left several voicemails." },
];

const ui = createUI();
let renderer, scene, camera, sun;
let models, world, goose;
let state = "loading";
const clock = new THREE.Clock();

// game vars
let score, stock, timeLeft, honkCd, combo, comboTimer, shake;
let stats;
const goosePos = new THREE.Vector3();
const gooseVel = new THREE.Vector3();
let gooseYaw = 0;
const camPos = new THREE.Vector3();
const camTarget = new THREE.Vector3();
const tmp = new THREE.Vector3();
const CAM_OFFSET = new THREE.Vector3(0, 8.6, 10.5);

init();

async function init() {
  const container = document.getElementById("game");
  renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.appendChild(renderer.domElement);

  scene = new THREE.Scene();
  scene.background = new THREE.Color(0xbfe3f2);
  scene.fog = new THREE.Fog(0xbfe3f2, 34, 60);

  const hemi = new THREE.HemisphereLight(0xffffff, 0x556677, 1.05);
  scene.add(hemi);
  sun = new THREE.DirectionalLight(0xfff4e0, 1.5);
  sun.position.set(10, 18, 8);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 1;
  sun.shadow.camera.far = 60;
  const s = 20;
  sun.shadow.camera.left = -s; sun.shadow.camera.right = s;
  sun.shadow.camera.top = s; sun.shadow.camera.bottom = -s;
  sun.shadow.bias = -0.0006;
  scene.add(sun);
  scene.add(sun.target);

  camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 200);
  camera.position.set(0, 10, 12);
  camera.lookAt(0, 0, 0);

  window.addEventListener("resize", onResize);

  Sound.initAudio();
  ui.onStart(startGame);
  ui.onRestart(startGame);
  ui.onMute(() => { Sound.setMuted(!Sound.isMuted()); ui.setMuted(Sound.isMuted()); });

  // load all models with progress
  models = await loadModels(MODEL_KEYS, "assets/models/", (p, key) => {
    ui.setProgress(p, "Loading " + key + "…");
  });
  ui.setProgress(1, "Ready to honk.");

  buildScene();
  ui.showStart();
  renderer.setAnimationLoop(loop);
}

function buildScene() {
  if (world) { scene.remove(world.group); disposeGroup(world.group); }
  if (goose) { scene.remove(goose.holder); }

  world = buildWorld(scene, models);

  const gooseHolder = instantiate(models.goose, { targetHeight: 1.15, modelYaw: GOOSE_YAW });
  gooseHolder.position.set(0, 0, 4);
  scene.add(gooseHolder);
  goose = makeGoose(gooseHolder);

  if (typeof window !== "undefined" && window.__DEBUG_CGCEO) {
    window.__scene = scene; window.__world = world; window.__goose = goose;
  }

  goosePos.copy(gooseHolder.position);
  gooseVel.set(0, 0, 0);
  gooseYaw = Math.PI; // face into the office
  gooseHolder.rotation.y = gooseYaw;
  camPos.copy(goosePos).add(CAM_OFFSET);
  camera.position.copy(camPos);
}

function startGame() {
  Sound.resumeAudio();
  buildScene();
  score = 0; stock = 100; timeLeft = ROUND_TIME; honkCd = 0;
  combo = 0; comboTimer = 0; shake = 0;
  stats = { scared: 0, wrecked: 0, honks: 0 };
  ui.input.x = 0; ui.input.z = 0; ui.input.honkQueued = false;
  ui.setStock(stock, 0);
  ui.setTimer(timeLeft);
  ui.setCombo(1);
  ui.startGame();
  ui.setMuted(Sound.isMuted());
  state = "playing";
}

function honk() {
  if (state !== "playing" || honkCd > 0) return;
  honkCd = HONK_COOLDOWN;
  stats.honks++;
  goose.triggerHonk();
  Sound.honk(1);
  shake = Math.min(1, shake + 0.7);
  const events = world.applyHonk(goosePos, HONK_RADIUS, 1);
  handleEvents(events);
}

function handleEvents(events) {
  for (const ev of events) {
    combo++;
    comboTimer = 2.0;
    const mult = Math.min(6, 1 + Math.floor(combo / 4));
    const pts = Math.round(ev.points * mult);
    score += pts;
    stock = 100 + score;
    if (ev.label && ev.label.includes("Intern") || (ev.sound === "yelp")) stats.scared++;
    else stats.wrecked++;
    // sound
    if (ev.sound === "clink") Sound.clink();
    else if (ev.sound === "thump") Sound.thump(1);
    else if (ev.sound === "yelp") Sound.yelp();
    Sound.cha(mult);
    // popup at projected position
    tmp.copy(ev.pos); tmp.y += 1;
    tmp.project(camera);
    const sx = (tmp.x * 0.5 + 0.5) * window.innerWidth;
    const sy = (-tmp.y * 0.5 + 0.5) * window.innerHeight;
    ui.popup("+$" + pts, sx, sy);
    ui.event(ev.label);
  }
  if (events.length) {
    ui.setStock(stock, (stock - 100) / 100 * 100);
    const mult = Math.min(6, 1 + Math.floor(combo / 4));
    ui.setCombo(mult);
  }
}

function loop() {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (state === "playing") updateGame(dt);
  renderer.render(scene, camera);
}

function updateGame(dt) {
  // ----- honk input -----
  if (ui.input.honkQueued) { ui.input.honkQueued = false; honk(); }
  if (honkCd > 0) honkCd -= dt;

  // ----- movement (camera-relative, fixed azimuth) -----
  let ix = ui.input.x, iz = ui.input.z;
  const inLen = Math.hypot(ix, iz);
  if (inLen > 1) { ix /= inLen; iz /= inLen; }
  // forward (joystick up) = into the screen = -Z
  const desiredX = ix * MAX_SPEED;
  const desiredZ = -iz * MAX_SPEED;
  gooseVel.x += (desiredX - gooseVel.x) * Math.min(1, dt * 10);
  gooseVel.z += (desiredZ - gooseVel.z) * Math.min(1, dt * 10);

  goosePos.x += gooseVel.x * dt;
  goosePos.z += gooseVel.z * dt;
  world.collideStatic(goosePos, goose.holder.userData.radius || 0.5);

  const speed = Math.hypot(gooseVel.x, gooseVel.z);
  const speed01 = Math.min(1, speed / MAX_SPEED);
  if (speed > 0.4) {
    const targetYaw = Math.atan2(gooseVel.x, gooseVel.z);
    gooseYaw = lerpAngle(gooseYaw, targetYaw, Math.min(1, dt * 12));
  }
  goose.holder.position.copy(goosePos);
  goose.holder.rotation.y = gooseYaw;
  goose.update(dt, speed01);

  // goose bumping into things
  if (speed > 0.5) handleEvents(world.applyGooseTouch(goosePos, gooseVel, goose.holder.userData.radius || 0.5));

  // ----- world physics -----
  world.update(dt, clock.elapsedTime);

  // ----- combo decay -----
  if (comboTimer > 0) { comboTimer -= dt; if (comboTimer <= 0) { combo = 0; ui.setCombo(1); } }

  // ----- timer -----
  timeLeft -= dt;
  if (timeLeft <= 0) { timeLeft = 0; endGame(); }
  ui.setTimer(timeLeft);

  // ----- camera follow (fixed azimuth) + shake -----
  camTarget.copy(goosePos).add(CAM_OFFSET);
  camPos.lerp(camTarget, Math.min(1, dt * 4));
  camera.position.copy(camPos);
  if (shake > 0) {
    shake = Math.max(0, shake - dt * 2.5);
    const m = shake * 0.4;
    camera.position.x += (Math.random() - 0.5) * m;
    camera.position.y += (Math.random() - 0.5) * m;
  }
  camera.lookAt(goosePos.x, goosePos.y + 1.0, goosePos.z);
  sun.target.position.copy(goosePos);
}

function endGame() {
  state = "over";
  const r = RATINGS.find((x) => score >= x.min) || RATINGS[RATINGS.length - 1];
  Sound.fanfare(score >= 3500);
  ui.showOver({
    emoji: r.emoji, rank: r.rank, stock,
    sub: r.sub,
    stats: `😱 ${stats.scared} employees traumatized &nbsp;·&nbsp; 💥 ${stats.wrecked} things destroyed &nbsp;·&nbsp; 📣 ${stats.honks} honks`,
  });
}

function lerpAngle(a, b, t) {
  let d = b - a;
  while (d > Math.PI) d -= Math.PI * 2;
  while (d < -Math.PI) d += Math.PI * 2;
  return a + d * t;
}

function disposeGroup(g) {
  g.traverse((o) => {
    if (o.geometry) o.geometry.dispose();
    if (o.material) {
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => { if (m.map) m.map.dispose(); m.dispose(); });
    }
  });
}

function onResize() {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
}
