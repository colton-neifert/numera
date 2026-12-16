/**
 * Run 498 CAMERA_BEHIND (NUM-41, Payton CAMERA_BEHIND_418): BotW-like auto-follow. While the hero runs forward and the
 * player has not touched the camera for about 0.6 s, the camera yaw eases round to behind him (orbit -> 0), so straight
 * input ends up straight up the screen. Smooth, framerate-independent damping, gentle enough not to swing the view.
 * Pure math (no three.js / React) so node tests can load it.
 */

export const CAM_FOLLOW_DELAY = 0.6;
/** Damping rate (1/s). ~1.1/s closes half the angle in about 0.63 s: a 90 deg offset is mostly gone in ~2 s. */
export const CAM_FOLLOW_RATE = 1.1;
/** Largest swing speed (rad/s) so a camera almost in front of him does not whip round. */
export const CAM_FOLLOW_MAX_RATE = 1.3;

export type CamFollowInput = {
  /** Seconds since the last manual camera input (drag, right stick, Q/T, touch look buttons). */
  sinceManual: number;
  throttle: number;
  steer: number;
  /** Horizontal speed, m/s. */
  speed: number;
  lockOn: boolean;
  climbing: boolean;
  gliding: boolean;
  /** Aiming, cutscene / shot camera, talking, inside a house, swimming, rolling, etc. */
  blocked: boolean;
};

export function wrapAngle(a: number): number {
  let x = a;
  while (x > Math.PI) x -= Math.PI * 2;
  while (x < -Math.PI) x += Math.PI * 2;
  return x;
}

/** True when the auto-follow may ease this frame. */
export function camFollowActive(i: CamFollowInput): boolean {
  if (i.blocked || i.lockOn || i.climbing || i.gliding) return false;
  if (i.sinceManual < CAM_FOLLOW_DELAY) return false;
  if (Math.abs(i.speed) < 1.2) return false;
  // Forward only: strafing (sideways stick) or backpedalling toward the camera pauses the easing.
  if (i.throttle < 0.35) return false;
  if (Math.abs(i.steer) > 0.45 * i.throttle) return false;
  return true;
}

/**
 * Ease the orbit offset (camera yaw relative to behind the hero) toward 0.
 * Returns the new orbit. Unchanged when inactive.
 */
export function camFollowStep(orbit: number, dt: number, i: CamFollowInput): number {
  if (!camFollowActive(i) || !(dt > 0)) return orbit;
  const o = wrapAngle(orbit);
  // Ramp in over 0.4 s after the delay so the swing starts softly.
  const ramp = Math.min(1, (i.sinceManual - CAM_FOLLOW_DELAY) / 0.4);
  let step = o * (1 - Math.exp(-CAM_FOLLOW_RATE * ramp * dt));
  const maxStep = CAM_FOLLOW_MAX_RATE * dt;
  if (step > maxStep) step = maxStep;
  if (step < -maxStep) step = -maxStep;
  const n = o - step;
  return Math.abs(n) < 0.004 ? 0 : n;
}
