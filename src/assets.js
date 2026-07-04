import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";
import { clone as skeletonClone } from "three/examples/jsm/utils/SkeletonUtils.js";

const loader = new GLTFLoader();

function loadGLB(url) {
  return new Promise((resolve, reject) => {
    loader.load(url, (g) => resolve(g), undefined, (e) => reject(e));
  });
}

// Load every model once. Measure the bounding box on the ORIGINAL scene (clean,
// even for skinned meshes) and cache it — measuring a cloned skinned mesh returns
// a garbage box, so we never re-measure per instance.
export async function loadModels(keys, base = "assets/models/", onProgress) {
  const out = {};
  let done = 0;
  for (const key of keys) {
    try {
      const g = await loadGLB(base + key + ".glb");
      const box = new THREE.Box3().setFromObject(g.scene);
      const size = new THREE.Vector3();
      const center = new THREE.Vector3();
      box.getSize(size);
      box.getCenter(center);
      out[key] = {
        scene: g.scene,
        animations: g.animations || [],
        bbox: { size, center, min: box.min.clone() },
      };
    } catch (e) {
      console.error("failed to load", key, e);
      out[key] = null;
    }
    done++;
    if (onProgress) onProgress(done / keys.length, key);
  }
  return out;
}

// Instantiate a normalized copy of a prototype.
// opts: { targetHeight?, targetSize?, yaw?, modelYaw?, shadow?, tint?, emissive?, emissiveIntensity? }
//   yaw      -> applied to the returned holder (placement / locomotion facing)
//   modelYaw -> baked onto the inner model (corrects the asset's native forward)
// The holder's origin sits at the model's footprint centre on the floor.
export function instantiate(proto, opts = {}) {
  const holder = new THREE.Group();
  if (!proto || !proto.bbox) return holder;

  const obj = skeletonClone(proto.scene);
  const shadow = opts.shadow !== false;
  obj.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = shadow;
      o.receiveShadow = false;
      if (o.isSkinnedMesh) o.frustumCulled = false; // posed bounds are unreliable
      if (o.material) {
        // Clone materials so per-instance recolouring doesn't bleed across the horde.
        o.material = Array.isArray(o.material)
          ? o.material.map((m) => m.clone())
          : o.material.clone();
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => {
          m.side = THREE.FrontSide;
          if (opts.tint && m.color) m.color.multiply(opts.tint);
          if (opts.emissive && m.emissive) {
            m.emissive.copy(opts.emissive);
            m.emissiveIntensity = opts.emissiveIntensity ?? 1;
          }
        });
      }
    }
  });

  const { size, center, min } = proto.bbox;
  let s = 1;
  if (opts.targetHeight) s = opts.targetHeight / (size.y || 1);
  else if (opts.targetSize) s = opts.targetSize / (Math.max(size.x, size.y, size.z) || 1);

  obj.scale.setScalar(s);
  obj.rotation.y = opts.modelYaw || 0;
  // Recentre footprint over the origin and drop the base to y = 0.
  obj.position.set(-center.x * s, -min.y * s, -center.z * s);

  holder.add(obj);
  holder.rotation.y = opts.yaw || 0;
  holder.userData.size = new THREE.Vector3(size.x * s, size.y * s, size.z * s);
  holder.userData.radius = 0.5 * Math.max(size.x, size.z) * s;
  holder.userData.animations = proto.animations;
  holder.userData.model = obj;
  return holder;
}
