// Definitive top-down check at FINAL config yaws. Green arrow = +Z. Every head
// must point along its green arrow (down the screen).
import * as THREE from "three";
import { loadModels, instantiate } from "./assets.js";
import { ENEMY_TYPES } from "./config.js";

const canvas = document.getElementById("game");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setSize(1000, 400, false);
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x05060f);
const camera = new THREE.PerspectiveCamera(45, 1000 / 400, 0.1, 200);
camera.position.set(0, 16, 0.0001);
camera.up.set(0, 0, -1);
camera.lookAt(0, 0, 0);
scene.add(new THREE.HemisphereLight(0xffffff, 0x223, 2.4));
const dl = new THREE.DirectionalLight(0xffffff, 1.2); dl.position.set(0, 10, 2); scene.add(dl);

// spark(fox), charger(horse), wisp(parrot) — quadruped/bird facings
const items = [ENEMY_TYPES.spark, ENEMY_TYPES.charger, ENEMY_TYPES.wisp];
const keys = ["fox", "horse", "parrot"];
const anims = ["Run", "horse_A_", "parrot_A_"];
const mixers = [];
loadModels(keys, "assets/models/").then((models) => {
  items.forEach((def, i) => {
    const x = (i - 1) * 6;
    const g = instantiate(models[keys[i]], { targetHeight: 3, modelYaw: def.modelYaw || 0, emissive: def.emissive, emissiveIntensity: 0.5 });
    g.position.set(x, 0, 0);
    scene.add(g);
    scene.add(new THREE.ArrowHelper(new THREE.Vector3(0, 0, 1), new THREE.Vector3(x, 0.1, 0), 3, 0x2bff6a, 0.8, 0.5));
    const mx = new THREE.AnimationMixer(g.userData.model);
    const clip = g.userData.animations.find((c) => c.name === anims[i]);
    if (clip) mx.clipAction(clip).play();
    mixers.push(mx);
  });
  window.__ready = true;
});
const clock = new THREE.Clock();
function frame() { requestAnimationFrame(frame); const dt = clock.getDelta(); mixers.forEach((m) => m.update(dt)); renderer.render(scene, camera); }
frame();
