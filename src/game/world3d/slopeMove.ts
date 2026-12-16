/**
 * Run 514 NUM-82 (Kal t1441u): "when a hill gets too steep, you should also have to climb it" and "going down hills,
 * it does this weird glitch thing where it does a bunch of footsteps". Pure helpers for the hero controller.
 */
// Kept local (not imported) so plain node --test can load this module without the TS resolver.
const WALK_GRADE = Math.tan((43 * Math.PI) / 180);

/** How far ahead (m) the hero reads the ground for the steep-hill check. One frame's step is only ~0.1 m, and the
 * old check needed a 0.45 m rise in that one step, so steep hills almost never started a climb. */
export const STEEP_LOOK = 0.8;

/**
 * Is the ground ahead, along the way he wants to move (dx, dz), too steep to walk up? Looks STEEP_LOOK metres ahead
 * (or the wanted step if longer), from where he stands, so a collider that stops him at the foot of a cliff face
 * cannot hide the rise. `grade` is the walk limit (tan of the angle).
 */
export function steepAhead(
  h: (x: number, z: number) => number,
  x: number,
  z: number,
  dx: number,
  dz: number,
  grade = WALK_GRADE,
): boolean {
  const len = Math.hypot(dx, dz);
  if (!(len > 0.002)) return false;
  const look = Math.max(len, STEEP_LOOK);
  const rise = h(x + (dx / len) * look, z + (dz / len) * look) - h(x, z);
  return rise > 0.06 && rise / look > grade;
}

/** Steepest downhill grade he stays planted on (tan ~58 deg): steeper is a cliff drop. */
export const DOWN_GRADE_MAX = 1.6;

/**
 * Downhill step-down allowance (m): how far the floor may drop under a grounded, walking hero in one frame and still
 * be a slope he walks down, not a ledge he walks off. Scales with the ground covered this frame.
 */
export function downHugAllow(stepDist: number, dt: number): number {
  return Math.max(0.12, Math.min(2.5, stepDist * DOWN_GRADE_MAX + 0.06 + Math.min(dt, 0.1) * 0.3));
}

/**
 * Should a grounded hero who is now `drop` metres above the floor be kept planted on it? Only small drops that fit
 * the allowance; a real ledge (a big drop) still falls.
 */
export function keepPlantedDownhill(drop: number, stepDist: number, dt: number): boolean {
  return drop > 0 && drop <= downHugAllow(stepDist, dt);
}
