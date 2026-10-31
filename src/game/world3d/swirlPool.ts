// Brief 20 phase 9a: the Reed Crypt's Swirl Landing pool - plain numbers and helpers (no React), so the temple
// floor (dungeon.tsx), its deck (dungeonStyles.tsx), the hero and the landing art all agree on where the hole is.
import { MARSH_BY_POND } from "../order";

/** The pool, just north of the start spot (0, 16.2) so the temple's normal spawn stays on dry stone. */
export const SWIRL_POOL = { x: 0, z: 21.2, r: 3.8 };
export const POOL_BED = -0.78; // stepping out is under the 0.85 m step limit
export const POOL_SURF = -0.16;
/** Half-size of the square cut out of the floor and deck; a stone surround fills square-minus-circle. */
export const POOL_HOLE = 5.4;
export const SWIRL_POOL_ON = MARSH_BY_POND;

/** Floor height in the Reed Crypt: the pool bed (with a shallow step shelf on its south side), else the floor. */
export function marshFloor(x: number, z: number) {
  const d = Math.hypot(x - SWIRL_POOL.x, z - SWIRL_POOL.z);
  if (d >= SWIRL_POOL.r) return 0;
  const south = z < SWIRL_POOL.z - 1.2 && Math.abs(x - SWIRL_POOL.x) < 1.9;
  if (south && d > SWIRL_POOL.r - 1.3) return -0.38;
  return POOL_BED;
}
/** Deep enough to swim (not on the step shelf). */
export function inSwirlPool(x: number, z: number) {
  return Math.hypot(x - SWIRL_POOL.x, z - SWIRL_POOL.z) < SWIRL_POOL.r - 0.35 && marshFloor(x, z) <= POOL_BED + 0.01;
}
/** Inside the square hole cut in the deck (x, z world). */
export function inPoolHole(x: number, z: number, pad = 0) {
  return Math.abs(x - SWIRL_POOL.x) < POOL_HOLE + pad && Math.abs(z - SWIRL_POOL.z) < POOL_HOLE + pad;
}
