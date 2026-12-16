/**
 * Run 488 ARCHERY (Kal's weapons wishlist): wooden archery targets near villages, and arrows that stay where they land.
 * Pure rules (no three / no React) so the node tests can load it.
 * - Arrows stick in targets, tree trunks, wooden walls and soft ground (grass, dirt, sand, snow).
 * - Rocky ground, rocks and stone walls break the arrow (Payton: arrows on rocky ground don't stick or show).
 * - Metal (iron shields held up, Hollow Knight armour) bounces the arrow off; it drops and lies on the ground.
 * - Walk over a stuck or lying arrow to pick it back up, so arrows you shoot at targets are not wasted.
 */
export type ArcheryTarget = { id: string; x: number; z: number; yaw: number };
/** Face radius (m) and face-centre height above the ground under the target. */
export const TARGET_R = 0.55;
export const TARGET_Y = 1.15;
/** Half thickness of the straw face (arrows within this of the face plane count as in it). */
export const TARGET_T = 0.14;
/** The face looks along (sin yaw, cos yaw). Oakstead's pair stand by the bottom road and face north up the lawn; Old Green's face north too. */
export const ARCHERY_TARGETS: readonly ArcheryTarget[] = [
  { id: "oak-a", x: 99, z: -296.5, yaw: 0 },
  { id: "oak-b", x: 104.5, z: -296.5, yaw: 0 },
  { id: "green-a", x: -11.5, z: -123, yaw: 0 },
  { id: "green-b", x: -6, z: -123, yaw: 0 },
];

export type Surface = "target" | "wood" | "soft" | "stone" | "metal" | "water";
export type Landing = "stick" | "bounce" | "break";
export function arrowLanding(s: Surface): Landing {
  if (s === "metal") return "bounce";
  if (s === "stone" || s === "water") return "break";
  return "stick";
}

/** Ground is rocky when it is steep (cliffs, mountain sides) or the foot surface says stone. */
export const ROCKY_SLOPE = 0.55;
export function groundSurface(slope: number, foot: "grass" | "stone" | "dirt" | "wood" | "water", nearRock: boolean): Surface {
  if (foot === "water") return "water";
  if (foot === "stone" || nearRock || slope > ROCKY_SLOPE) return "stone";
  return "soft";
}

/** Is (x, y, z) inside target t's straw face? gy = ground height under the target. Returns how far from the bullseye (0..1) or -1. */
export function inTargetFace(t: ArcheryTarget, x: number, y: number, z: number, gy: number): number {
  const nx = Math.sin(t.yaw), nz = Math.cos(t.yaw);
  const dx = x - t.x, dz = z - t.z, dy = y - (gy + TARGET_Y);
  const depth = dx * nx + dz * nz;
  if (Math.abs(depth) > TARGET_T) return -1;
  const side = dx * nz - dz * nx;
  const r = Math.hypot(side, dy);
  return r <= TARGET_R ? r / TARGET_R : -1;
}

/** The stand legs: solid for the hero and for arrows that miss the face low. */
export const TARGET_SOLID_R = 0.45;

export type StuckArrow = { x: number; y: number; z: number; dx: number; dy: number; dz: number; on: "target" | "tree" | "wall" | "ground"; t: number };
export const STUCK_MAX = 40;
/** Walk-over pickup radius (m, flat) and how far above / below the feet an arrow can be and still be grabbed. */
export const PICK_R = 1.0;
export const PICK_UP = 2.0;

export function addStuck(list: StuckArrow[], a: StuckArrow) {
  list.push(a);
  while (list.length > STUCK_MAX) list.shift();
  return list;
}

/** Indexes of arrows the hero at (x, y, z) walks over, nearest first. */
export function arrowsInReach(list: readonly StuckArrow[], x: number, y: number, z: number, r = PICK_R): number[] {
  const out: { i: number; d: number }[] = [];
  list.forEach((a, i) => {
    const d = Math.hypot(a.x - x, a.z - z);
    if (d < r && a.y > y - 0.6 && a.y < y + PICK_UP) out.push({ i, d });
  });
  return out.sort((p, q) => p.d - q.d).map((o) => o.i);
}

/** Simple bounce: reflect off a surface with normal (nx, nz) in the flat plane, lose most of the speed, pop up a little. */
export function bounceVel(vx: number, vy: number, vz: number, nx: number, nz: number) {
  const n = Math.hypot(nx, nz) || 1;
  const ux = nx / n, uz = nz / n;
  const dot = vx * ux + vz * uz;
  const rx = vx - 2 * dot * ux, rz = vz - 2 * dot * uz;
  return { vx: rx * 0.25, vy: Math.max(1.6, Math.abs(vy) * 0.3), vz: rz * 0.25 };
}
