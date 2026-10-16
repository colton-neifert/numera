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
  x *= 1 - 0.42 * Math.pow(low, 1.9);
  const cheek = Math.exp(-((y + 0.36) * (y + 0.36)) / 0.05);
  x *= 1 + 0.085 * cheek * (z < 0 ? 1 : 0.4);
  // Flatter face plane, fuller back of the skull.
  if (z < 0) {
    z *= 0.92 - 0.1 * Math.pow(low, 2);
    // Built-in features (fade out toward the sides): full cheeks under the eyes, a shallow mouth groove with a
    // lower-lip ridge under it, and a small rounded chin that juts a touch. Face ink is ray-projected onto this
    // surface, so the mouth line sits in the groove.
    const f = Math.min(1, -d.z * 1.4);
    const gs = (q: number) => Math.exp(-q);
    const ax = Math.abs(d.x);
    z -= f * 0.07 * gs(((ax - 0.4) ** 2) / 0.018 + ((y + 0.3) ** 2) / 0.02);
    z += f * 0.018 * gs((d.x * d.x) / 0.03 + ((y + 0.475) ** 2) / 0.0022);
    z -= f * 0.01 * gs((d.x * d.x) / 0.02 + ((y + 0.55) ** 2) / 0.0018);
    z -= f * 0.085 * gs((d.x * d.x) / 0.022 + ((y + 0.73) ** 2) / 0.007);
    // Jaw corner: a slightly squarer turn below the cheeks.
    x *= 1 + 0.05 * gs(((y + 0.62) ** 2) / 0.006) * (ax > 0.25 ? 1 : 0.4);
  }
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

