import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

const params = new URLSearchParams(location.search);
const key = params.get("m") || "worker1";

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setClearColor(0x223344);
document.body.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.add(new THREE.HemisphereLight(0xffffff, 0x445566, 1.2));
const dir = new THREE.DirectionalLight(0xffffff, 1.2); dir.position.set(3, 6, 4); scene.add(dir);
scene.add(new THREE.GridHelper(4, 8, 0xffff00, 0x556677));
scene.add(new THREE.AxesHelper(2)); // X red, Y green, Z blue

const cam = new THREE.PerspectiveCamera(45, innerWidth / innerHeight, 0.01, 100);
const view = params.get("v") || "front";
if (view === "side") cam.position.set(4, 1.6, 0);
else cam.position.set(0.1, 1.6, 4);
cam.lookAt(0, 0.9, 0);

const info = document.getElementById("info");
new GLTFLoader().load("assets/models/" + key + ".glb", (g) => {
  const o = g.scene;
  scene.add(o);
  const box = new THREE.Box3().setFromObject(o);
  const size = new THREE.Vector3(); box.getSize(size);
  const center = new THREE.Vector3(); box.getCenter(center);
  info.textContent = `${key}: rawSize=(${size.x.toFixed(2)}, ${size.y.toFixed(2)}, ${size.z.toFixed(2)}) center=(${center.x.toFixed(2)}, ${center.y.toFixed(2)}, ${center.z.toFixed(2)}) anims=${g.animations.length}`;
  window.__anims = g.animations.map((a) => a.name);
  window.__done = true;
});

renderer.setAnimationLoop(() => renderer.render(scene, cam));
