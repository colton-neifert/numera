/**
 * Shared "which way is forward" rule for Numeria.
 *
 * Two conventions exist in the game:
 * - MINUS-Z (-z): the hero, villagers (folkRig), the horse and the bike are built facing local -z, and their
 *   yaw is the game's live.yaw. Yaw 0 faces and moves toward world -z. Foes (wolves, lizards, bosses) are built
 *   facing +z but are wrapped in a half turn, so they also use this convention (foe yaw = atan2(-dx, -dz)).
 * - PLUS-Z (+z): soldiers/archers are built facing local +z and use yaw = atan2(dx, dz). Player 2 uses the hero
 *   model inside a half turn and moves along (sin yaw, cos yaw), so Player 2 is plus-z too.
 * Each group is consistent on its own; mixing them makes something face or move backwards (e.g. footprints).
 * Convert with the half turn: plusYaw = minusYaw + PI.
 *
 * Joint signs on -z rigs (hero, villagers):
 * - positive arm / leg / forearm rotation.x swings the limb forward (toward -z),
 * - negative shin rotation.x bends the knee (foot swings back),
 * - negative root / torso rotation.x leans the body forward (toward -z).
 * Soldiers (+z) are mirrored: arm/leg rotation.x < 0 swings forward.
 */

export type Vec2 = { x: number; z: number };

/** Unit forward of a -z convention yaw: (-sin yaw, -cos yaw). */
export function forwardOf(yaw: number): Vec2 {
  return { x: -Math.sin(yaw), z: -Math.cos(yaw) };
}

/** Unit right of a -z convention yaw: (cos yaw, -sin yaw). */
export function rightOf(yaw: number): Vec2 {
  return { x: Math.cos(yaw), z: -Math.sin(yaw) };
}

/** -z convention yaw that faces the direction (dx, dz). */
export function yawToward(dx: number, dz: number): number {
  return Math.atan2(-dx, -dz);
}

/** Unit forward of a +z convention yaw (soldiers, Player 2): (sin yaw, cos yaw). */
export function forwardOfPlus(yaw: number): Vec2 {
  return { x: Math.sin(yaw), z: Math.cos(yaw) };
}

/** Unit right of a +z convention yaw: (-cos yaw, sin yaw). */
export function rightOfPlus(yaw: number): Vec2 {
  return { x: -Math.cos(yaw), z: Math.sin(yaw) };
}

/** +z convention yaw that faces the direction (dx, dz). */
export function yawTowardPlus(dx: number, dz: number): number {
  return Math.atan2(dx, dz);
}

/** -z convention yaw -> the +z convention yaw for the same facing. */
export function minusToPlusYaw(yaw: number): number {
  return wrapAngle(yaw + Math.PI);
}

/** +z convention yaw -> the -z convention yaw for the same facing. */
export function plusToMinusYaw(yaw: number): number {
  return wrapAngle(yaw + Math.PI);
}

/** Wrap to (-PI, PI]. */
export function wrapAngle(a: number): number {
  let r = a % (Math.PI * 2);
  if (r > Math.PI) r -= Math.PI * 2;
  if (r <= -Math.PI) r += Math.PI * 2;
  return r;
}

/** Move angle `from` toward `to` by fraction k (0..1) along the shortest way. */
export function turnAngle(from: number, to: number, k: number): number {
  return from + wrapAngle(to - from) * Math.max(0, Math.min(1, k));
}

/**
 * Forge intro lizard king (built +z, wrapped half a turn, so -z convention).
 * While he walks up to a victim (moving, not yet holding) he faces the way he walks; once he holds the victim
 * he turns smoothly to the cage-facing yaw; otherwise the scripted yaw.
 */
export function forgeKingYaw(i: {
  prevYaw: number;
  scriptedYaw: number;
  cageYaw: number;
  holding: boolean;
  approaching: boolean;
  dx: number;
  dz: number;
  dt: number;
}): number {
  if (i.holding) return turnAngle(i.prevYaw, i.cageYaw, 1 - Math.exp(-Math.max(0, i.dt) * 7));
  if (i.approaching && Math.hypot(i.dx, i.dz) > 1e-5) return yawToward(i.dx, i.dz);
  return i.scriptedYaw;
}
