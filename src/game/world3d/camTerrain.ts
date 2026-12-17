import { heightAt } from "./field";

/**
 * Run 150: the follow camera against cliffs and terrace walls.
 *
 * With a steep rise right behind the hero (a terrace face, a bank, the hill by the giant tree), the ground clamp put
 * the camera on the TOP of the rise, 6-10 m over his head, and a trunk/wall pull-in then left it there: the view went
 * straight down at him (88 degrees at (262,30)). Two small corrections, both smoothed:
 *  - camWall: march the hero->camera line; if the ground climbs like a wall (more than WALL_UP over his feet, and
 *    steeper than ~45 degrees between samples), bring the camera in to just short of the face, so it stays on his side.
 *  - camPitchCap: on foot the camera never looks down at him steeper than MAX_PITCH, unless the ground under the
 *    camera itself needs it higher.
 */
const WALL_UP = 1.3;
const N = 10;
const MAX_PITCH = Math.tan((42 * Math.PI) / 180);
let wallK = 1;

/** Returns the (smoothed) fraction of the hero->camera xz distance to keep, and applies it to `desired`. */
export function camWall(hx: number, hy: number, hz: number, desired: { x: number; z: number }, dt: number) {
  const dx = desired.x - hx;
  const dz = desired.z - hz;
  const len = Math.hypot(dx, dz);
  let k = 1;
  if (len > 1.2) {
    const step = len / N;
    let prev = heightAt(hx, hz);
    for (let i = 1; i <= N; i++) {
      const t = i / N;
      const g = heightAt(hx + dx * t, hz + dz * t);
      if (g - hy > WALL_UP && g - prev > step * 0.9) {
        k = Math.max(0.32, t - (0.6 + step) / len);
        break;
      }
      prev = g;
    }
  }
  // In fast (no clipping into the rise), out slowly (no pumping when he walks along the foot of a wall).
  wallK += (k - wallK) * (1 - Math.exp(-dt * (k < wallK ? 10 : 1.8)));
  if (wallK < 0.999) {
    desired.x = hx + dx * wallK;
    desired.z = hz + dz * wallK;
  }
  return wallK;
}

/** On foot: no top-down view of the hero; keeps clear of the ground under the camera. */
export function camPitchCap(hx: number, hy: number, hz: number, desired: { x: number; y: number; z: number }) {
  const d = Math.hypot(desired.x - hx, desired.z - hz);
  const cap = hy + 1.32 + Math.max(1.2, d) * MAX_PITCH;
  if (desired.y <= cap) return;
  desired.y = Math.max(cap, heightAt(desired.x, desired.z) + 0.9);
}

/** Reset on teleports/world changes. */
export function camTerrainReset() {
  wallK = 1;
}

/** Run 553 NUM-90: Smart 3D camera sweep from hero head target toward desired camera position.
 *  Checks terrain height (groundY + 0.45) AND building/wall/roof/cliff colliders; pulls forward cleanly
 *  in front of any obstacle while respecting a minimum distance (0.85 m) outside the hero's head. */
export const CAM_MIN_HEAD_DIST = 0.85;
export const CAM_GROUND_CLEAR = 0.45;

export function sweepCamera3D(
  head: { x: number; y: number; z: number },
  desired: { x: number; y: number; z: number },
  groundAt: (x: number, z: number) => number,
  isBlocked: (x: number, z: number, y: number) => boolean,
  roofAt?: (x: number, z: number) => number,
  minDist = CAM_MIN_HEAD_DIST,
  steps = 16,
): { x: number; y: number; z: number; hit: boolean } {
  const dx = desired.x - head.x;
  const dy = desired.y - head.y;
  const dz = desired.z - head.z;
  const total = Math.hypot(dx, dy, dz);
  if (total < 1e-4) {
    const gy = groundAt(desired.x, desired.z) + CAM_GROUND_CLEAR;
    return { x: desired.x, y: Math.max(desired.y, gy), z: desired.z, hit: false };
  }
  const minT = Math.min(1, minDist / total);
  let bestT = 1;
  let hit = false;
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    if (t < minT) continue;
    const px = head.x + dx * t;
    const py = head.y + dy * t;
    const pz = head.z + dz * t;
    const gy = groundAt(px, pz) + CAM_GROUND_CLEAR;
    const roof = roofAt ? roofAt(px, pz) : 0;
    const inRoof = roof > 0 && py <= roof + 0.35;
    if (py < gy || inRoof || isBlocked(px, pz, py)) {
      bestT = Math.max(minT, t - 1 / steps);
      hit = true;
      break;
    }
  }
  const ox = head.x + dx * bestT;
  let oy = head.y + dy * bestT;
  const oz = head.z + dz * bestT;
  const gOut = groundAt(ox, oz) + CAM_GROUND_CLEAR;
  if (oy < gOut) oy = gOut;
  return { x: ox, y: oy, z: oz, hit };
}
