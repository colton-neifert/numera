/**
 * NUM-87 LOOK_UP (Kal t1457u: "you shouldn't have a limit of how high you can look up... it only should stop once you get
 * completely straight up"). Pure camera-pitch rules, no runtime imports, so node tests read them directly.
 *
 * The follow camera's old pitch (camPitch) moves the camera up/down on its boom and its look point the other way
 * (-0.55 .. 0.85). Past the old "look up" end (-0.55) the camera now stays low on its boom (terrain clearance and the
 * camTerrain floor are untouched) and just tilts its view up, all the way to nearly straight up (LOOK_UP_MAX ~86 deg),
 * stopping right before the up-vector flip. The stop is dynamic: there is never a dead zone past straight up, so
 * dragging back down responds at once.
 */

/** Old (and still) furthest look-down boom pitch. */
export const PITCH_DOWN_MAX = 0.85;
/** The boom stops moving here; past it the view tilts up instead. */
export const PITCH_POS_MIN = -0.55;
/** Furthest view elevation (radians above the horizon): ~86 deg, right before the camera flips over. */
export const LOOK_UP_MAX = 1.5;

/** Boom part of the pitch (what moves the camera and its look point). */
export function pitchPos(p: number) {
  return p < PITCH_POS_MIN ? PITCH_POS_MIN : p;
}

/** Extra upward view tilt (radians) asked for past the boom's end. */
export function lookUpExtra(p: number) {
  return p < PITCH_POS_MIN ? PITCH_POS_MIN - p : 0;
}

/**
 * Clamp a new pitch. baseElev = the view elevation (radians) the boom alone gives at PITCH_POS_MIN; the low end is
 * exactly where base + extra reaches LOOK_UP_MAX (so the last bit of drag lands on straight up, never past it).
 */
export function clampPitch(p: number, baseElev: number) {
  const room = Math.max(0, LOOK_UP_MAX - (Number.isFinite(baseElev) ? baseElev : 0));
  const lo = PITCH_POS_MIN - room;
  return p < lo ? lo : p > PITCH_DOWN_MAX ? PITCH_DOWN_MAX : p;
}

type V3 = { x: number; y: number; z: number };

/** View elevation (radians) from the camera to a look point. */
export function elevOf(cam: V3, tx: number, ty: number, tz: number) {
  return Math.atan2(ty - cam.y, Math.hypot(tx - cam.x, tz - cam.z));
}

/**
 * Tilt the look point up by extra radians around the camera, keeping its compass heading. The final elevation is capped
 * at LOOK_UP_MAX. Returns a look point 10 m out along the tilted view.
 */
export function tiltUp(cam: V3, t: V3, extra: number): V3 {
  const dx = t.x - cam.x, dz = t.z - cam.z;
  const h = Math.hypot(dx, dz);
  const hx = h > 1e-6 ? dx / h : 0, hz = h > 1e-6 ? dz / h : -1;
  const e0 = Math.atan2(t.y - cam.y, h);
  const e = Math.min(LOOK_UP_MAX, e0 + Math.max(0, extra));
  const R = 10;
  return { x: cam.x + hx * Math.cos(e) * R, y: cam.y + Math.sin(e) * R, z: cam.z + hz * Math.cos(e) * R };
}
