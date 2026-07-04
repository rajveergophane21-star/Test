import * as THREE from "three";

// Wraps the loaded goose GLB (a real CC-BY model) and drives it:
// locomotion on the holder, procedural waddle + honk-lunge on the inner model.
export function makeGoose(holder) {
  const model = holder.children[0] || holder;
  const baseScale = model.scale.clone();
  const baseY = model.position.y;

  let walkPhase = 0;
  let honkT = 0;

  function triggerHonk() {
    honkT = 1;
  }

  // speed01: 0..1 movement speed for waddle intensity
  function update(dt, speed01) {
    walkPhase += dt * (6 + speed01 * 9);
    const bob = Math.sin(walkPhase) * 0.05 * speed01;
    const roll = Math.sin(walkPhase) * 0.14 * speed01;

    model.position.y = baseY + Math.abs(bob);
    model.rotation.z = roll;
    model.rotation.x = -0.08 * speed01; // lean into the waddle

    // Honk: squash-and-stretch lunge
    if (honkT > 0) {
      honkT = Math.max(0, honkT - dt * 3.2);
      const h = Math.sin(honkT * Math.PI); // 0..1..0
      model.scale.set(
        baseScale.x * (1 + 0.12 * h),
        baseScale.y * (1 - 0.14 * h),
        baseScale.z * (1 + 0.18 * h)
      );
      model.rotation.x = -0.08 * speed01 - h * 0.35; // beak dips forward
    } else {
      model.scale.lerp(baseScale, 0.2);
    }
  }

  return { holder, model, update, triggerHonk };
}
