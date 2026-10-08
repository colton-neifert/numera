import * as THREE from "three";

/** Sculpted skull shared by the face, hair and hats. Centre ≈ (0, 0.8, 0.02), face looks down −Z. */
export const SKULL_C = new THREE.Vector3(0, 0.8, 0.02);
export const SKULL_R = new THREE.Vector3(0.292, 0.326, 0.278);
const C = SKULL_C;
const R = SKULL_R;

export function sculpt(d: THREE.Vector3, out: THREE.Vector3) {
  let x = d.x;
  const y = d.y;
  let z = d.z;
  const low = Math.max(0, -y);
  // Jaw narrows to a small chin; cheeks stay full just under the eyes.
  x *= 1 - 0.36 * Math.pow(low, 1.7);
  const cheek = Math.exp(-((y + 0.36) * (y + 0.36)) / 0.05);
  x *= 1 + 0.085 * cheek * (z < 0 ? 1 : 0.4);
  // Flatter face plane, fuller back of the skull.
  if (z < 0) z *= 0.92 - 0.1 * Math.pow(low, 2);
  else z *= 1.06;
  if (y > 0) {
    x *= 1 + 0.035 * y;
    z *= 1 + 0.03 * y;
  }
  return out.set(C.x + x * R.x, C.y + y * R.y * (y < 0 ? 0.97 : 1), C.z + z * R.z);
}

/** Skull surface point along a head-space direction (any length). Hair and hats use this to sit ON the head. */
export function skullPoint(d: THREE.Vector3, out = new THREE.Vector3()) {
  return sculpt(out.copy(d).normalize(), out);
}

