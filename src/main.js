import * as THREE from "three";
import { loadModels } from "./assets.js";
import { MODEL_KEYS, biomeForWave } from "./config.js";
import { createArena } from "./arena.js";
import { createPlayer } from "./player.js";
import { createEnemyManager } from "./enemies.js";
import { createWeaponSystem } from "./weapons.js";
import { createPickups } from "./pickups.js";
import { createDirector } from "./waves.js";
import { createEffects } from "./effects.js";
import { buildOffers } from "./upgrades.js";
import { createUI } from "./ui.js";
import * as A from "./audio.js";

const STATE = { LOADING: 0, MENU: 1, PLAYING: 2, LEVELUP: 3, OVER: 4 };

const ui = createUI();

// ---- renderer / scene / camera ----
const canvas = document.getElementById("game");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.15;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(52, 1, 0.1, 400);
const CAM_OFF = new THREE.Vector3(0, 15.5, 12);
const camTarget = new THREE.Vector3();
const camPos = new THREE.Vector3();
const shakeVec = new THREE.Vector3();

function resize() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener("resize", resize);
resize();

// ---- systems (created after models load) ----
let models, arena, player, enemies, weapons, pickups, director, effects;
let state = STATE.LOADING;
let runTime = 0, score = 0, kills = 0, pendingLevels = 0, overTimer = 0;
let pickupSfxCd = 0;
const proj = new THREE.Vector3();

function worldToScreen(v, yOff = 1.6) {
  proj.set(v.x, yOff, v.z).project(camera);
  return {
    x: (proj.x * 0.5 + 0.5) * window.innerWidth,
    y: (-proj.y * 0.5 + 0.5) * window.innerHeight,
  };
}

async function boot() {
  models = await loadModels(MODEL_KEYS, "assets/models/", (p, key) => {
    ui.setProgress(p, "loading " + key + "…");
  });
  effects = createEffects(scene);
  arena = createArena(scene);
  arena.setBiome(biomeForWave(1));
  player = createPlayer(models);
  scene.add(player.group);
  enemies = createEnemyManager(scene, models, effects);
  weapons = createWeaponSystem(scene, effects, enemies, player);
  pickups = createPickups(scene, effects);
  director = createDirector(enemies, player);
  wireGameplay();

  // place camera immediately so the menu shows the arena
  camTarget.copy(player.position);
  camPos.copy(player.position).add(CAM_OFF);
  camera.position.copy(camPos);
  camera.lookAt(camTarget);

  ui.setProgress(1, "ready");
  ui.showStart();
  state = STATE.MENU;
}

function wireGameplay() {
  enemies.onDamage = (e, dmg, crit) => {
    if (crit || Math.random() < 0.4) {
      const s = worldToScreen(e.group.position, e.group.userData.size.y + 0.4);
      ui.floatNumber(Math.round(dmg), s.x, s.y, crit ? "crit" : "");
    }
  };
  enemies.onPlayerHit = (dmg) => {
    const taken = player.takeDamage(dmg);
    if (taken > 0) {
      ui.hurtFlash();
      effects.shake(0.35);
      A.sfxHurt();
    }
  };
  enemies.onKill = (e) => {
    kills++;
    score += e.isBoss ? 800 : 10 + e.def.xp * 4;
    A.sfxKill();
    if (e.isBoss) {
      effects.shake(0.9);
      ui.banner("OVERSEER DOWN", "var(--gold)");
      // boss showers XP
      for (let i = 0; i < 10; i++) {
        const a = Math.random() * Math.PI * 2, r = Math.random() * 4;
        pickups.spawnXP({ x: e.group.position.x + Math.cos(a) * r, z: e.group.position.z + Math.sin(a) * r }, 12);
      }
      pickups.spawnHeal(e.group.position, 40);
    } else {
      pickups.spawnXP(e.group.position, e.def.xp);
      if (Math.random() < 0.02) pickups.spawnHeal(e.group.position, 25);
    }
  };

  director.onWave = (wave) => {
    arena.setBiome(biomeForWave(wave));
    if (wave > 1) { ui.banner("WAVE " + wave); A.sfxWave(); }
  };
  director.onBoss = () => {
    ui.banner("⚠ OVERSEER INCOMING", "var(--gold)");
    A.sfxBoss();
    effects.shake(0.6);
  };
}

// ---- level-up flow ----
function collectXP(amount) {
  const gained = player.addXP(amount);
  if (gained > 0) pendingLevels += gained;
  if (pickupSfxCd <= 0) { A.sfxPickup(); pickupSfxCd = 0.05; }
}
function openLevelUp() {
  state = STATE.LEVELUP;
  A.sfxLevelUp();
  const offers = buildOffers(player);
  ui.showLevelUp(offers, player.stats.level);
}
ui.onPick((offer) => {
  offer.apply();
  A.sfxSelect();
  pendingLevels--;
  if (pendingLevels > 0) openLevelUp();
  else state = STATE.PLAYING;
});

// ---- run control ----
function startRun() {
  A.initAudio(); A.resumeAudio();
  runTime = 0; score = 0; kills = 0; pendingLevels = 0; overTimer = 0;
  ui.hideOverlays();
  ui.startGame();
  director.start();
  state = STATE.PLAYING;
}

function resetWorld() {
  enemies.clear();
  weapons.reset();
  pickups.clear();
  // rebuild a fresh player (stats/animation reset)
  scene.remove(player.group);
  player = createPlayer(models);
  scene.add(player.group);
  // rewire references that captured the old player
  enemies = createEnemyManager(scene, models, effects);
  weapons = createWeaponSystem(scene, effects, enemies, player);
  director = createDirector(enemies, player);
  wireGameplay();
}

ui.onStart(() => startRun());
ui.onRestart(() => { resetWorld(); startRun(); });
ui.onDash(() => {}); // dash handled in update via input flag
ui.onMute(() => { const m = !A.isMuted(); A.setMuted(m); ui.setMuted(m); });

function rankFor(wave) {
  if (wave >= 25) return { rank: "SINGULARITY", color: "#ffd23c" };
  if (wave >= 20) return { rank: "LEGEND", color: "#ffd23c" };
  if (wave >= 15) return { rank: "OVERSEER", color: "#b14dff" };
  if (wave >= 10) return { rank: "SLAYER", color: "#ff3caa" };
  if (wave >= 7) return { rank: "HUNTER", color: "#4dff8a" };
  if (wave >= 4) return { rank: "SURVIVOR", color: "#35f0ff" };
  return { rank: "SCRAPPED", color: "#9fb3d8" };
}

function endRun() {
  state = STATE.OVER;
  A.sfxGameOver();
  const wave = director.wave;
  const r = rankFor(wave);
  const finalScore = Math.floor(score) + (wave - 1) * 250 + player.stats.level * 40 + Math.floor(runTime) * 2;
  ui.showOver({
    rank: r.rank, color: r.color,
    sub: "you reached wave " + wave,
    rows: [
      ["Wave reached", wave],
      ["Level", player.stats.level],
      ["Kills", kills],
      ["Survived", Math.floor(runTime / 60) + ":" + String(Math.floor(runTime % 60)).padStart(2, "0")],
    ],
    score: finalScore,
  });
}

// ---- main loop ----
const clock = new THREE.Clock();
function frame() {
  requestAnimationFrame(frame);
  let dt = clock.getDelta();
  if (dt > 0.05) dt = 0.05; // clamp big hitches
  const t = clock.elapsedTime;

  if (state === STATE.PLAYING || state === STATE.OVER) {
    pickupSfxCd = Math.max(0, pickupSfxCd - dt);
    if (state === STATE.PLAYING) {
      runTime += dt;
      score += dt * 2;
      player.update(dt, ui.input, t);
      // dash
      if (ui.input.dashQueued) {
        ui.input.dashQueued = false;
        if (player.tryDash(() => { A.sfxDash(); effects.shake(0.15); })) {}
      }
      ui.setDashCooling(!player.dashReady());

      director.update(dt);
      enemies.update(dt, player);
      weapons.update(dt);
      pickups.update(dt, player, collectXP, (h) => player.heal(h));

      if (pendingLevels > 0 && !player.isDead()) openLevelUp();

      // HUD
      const S = player.stats;
      ui.setHP(S.hp, S.maxHP);
      ui.setXP(S.xp, S.xpNeed, S.level);
      ui.setStats(director.wave, runTime, kills, Math.floor(score));

      if (player.isDead()) {
        overTimer += dt;
        if (overTimer > 1.4) endRun();
      }
    } else {
      // OVER: let effects settle, keep enemies drifting
      player.update(dt, { x: 0, z: 0 }, t);
      enemies.update(dt, player);
    }
    effects.update(dt);
    arena.update(dt, t);
  } else {
    // MENU / LEVELUP: idle-animate the scene gently
    if (player) player.update(dt, { x: 0, z: 0 }, t);
    if (arena) arena.update(dt, t);
    if (effects) effects.update(dt);
  }

  // camera follow + shake
  if (player) {
    camTarget.lerp(player.position, Math.min(1, dt * 6));
    effects.shakeOffset(shakeVec);
    camPos.copy(camTarget).add(CAM_OFF).add(shakeVec);
    camera.position.copy(camPos);
    camera.lookAt(camTarget.x, camTarget.y + 1.2, camTarget.z);
  }

  renderer.render(scene, camera);
}

boot();
frame();
