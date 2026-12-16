/**
 * NUM-54 lock-on + RT bow (Kal's Xbox list). Pure helpers, no DOM.
 * While locked on, RT keeps the normal camera and the arrow auto-aims at the locked target. A target that moves
 * fast is led only partly and gets a small miss that grows with its speed, so fast foes can dodge some shots.
 */

export type LockCamInput = { locked: boolean; lockKind?: string | null };

/** True when the close over-the-shoulder bow aim camera must NOT be used (locked on to something real). */
export function lockKeepsNormalCam(i: LockCamInput): boolean {
  return Boolean(i.locked && i.lockKind !== "focus");
}

/** Below this target speed (m/s) the shot is exact. */
export const LOCK_AIM_STEADY = 2.5;
/** Miss radius (m) per m/s above the steady speed. */
export const LOCK_AIM_MISS_PER_SPEED = 0.22;
export const LOCK_AIM_MISS_MAX = 1.6;

/** How far (m) from the target's centre the auto-aimed shot may land, given the target's speed (m/s). */
export function lockAimMiss(speed: number): number {
  if (!Number.isFinite(speed) || speed <= LOCK_AIM_STEADY) return 0;
  return Math.min(LOCK_AIM_MISS_MAX, (speed - LOCK_AIM_STEADY) * LOCK_AIM_MISS_PER_SPEED);
}

/** Lead fraction: slow targets are fully led, fast ones only partly (they can outrun the lead). */
export function lockAimLead(speed: number): number {
  if (!Number.isFinite(speed) || speed <= LOCK_AIM_STEADY) return 1;
  return Math.max(0.35, 1 - (speed - LOCK_AIM_STEADY) * 0.08);
}

/**
 * Aim point for a locked shot. target = where the target is now, vel = its velocity (m/s), flight = seconds the
 * arrow flies, u1/u2 = 0..1 random numbers (tests pass fixed values).
 */
export function lockAimPoint(
  target: { x: number; y: number; z: number },
  vel: { x: number; z: number },
  flight: number,
  u1: number,
  u2: number,
): { x: number; y: number; z: number } {
  const speed = Math.hypot(vel.x, vel.z);
  const lead = lockAimLead(speed) * Math.max(0, Math.min(1.2, flight));
  const miss = lockAimMiss(speed);
  const ang = u1 * Math.PI * 2;
  const rad = miss * Math.sqrt(Math.max(0, Math.min(1, u2)));
  return {
    x: target.x + vel.x * lead + Math.cos(ang) * rad,
    y: target.y + Math.sin(ang) * rad * 0.5,
    z: target.z + vel.z * lead + Math.sin(ang) * rad,
  };
}

/** Screen position (CSS px) of the locked target, written by the lock marker each frame; null when not locked. */
export const lockScreen: { on: boolean; x: number; y: number } = { on: false, x: 0, y: 0 };
