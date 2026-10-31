// Brief 20 phase 9: the Reed Crypt's pools - plain numbers and helpers (no React), so the temple floor
// (dungeon.tsx), its deck (dungeonStyles.tsx), the hero and the art all agree on where the water is.
//  9a: Swirl Landing, the round pool under the swirl in room 0.
//  9b: Floating Path, a deep stone pool in room 1 with the small key on an islet; the switch floats rafts into a line.
import { MARSH_BY_POND } from "../order";
import { roomZ } from "./dungeonLayout";

/** The pool, just north of the start spot (0, 16.2) so the temple's normal spawn stays on dry stone. */
export const SWIRL_POOL = { x: 0, z: 21.2, r: 3.8 };
export const POOL_BED = -0.78; // stepping out is under the 0.85 m step limit
export const POOL_SURF = -0.16;
/** Half-size of the square cut out of the floor and deck; a stone surround fills square-minus-circle. */
export const POOL_HOLE = 5.4;
export const SWIRL_POOL_ON = MARSH_BY_POND;

/** 9b: the Floating Path pool (room 1, west of the walkway). */
export const RAFT_POOL = { x: -14, z: roomZ(1) + 4, hx: 11, hz: 8 };
/** The islet with the small key: its top is too high to climb from the water, low enough to step onto from a raft. */
export const RAFT_ISLE = { x: -19.6, z: roomZ(1) + 4, r: 2.3, top: 0.3 };
/** Raft tops when floated up (just over the water), their reach (a circle), and their line from the deck to the islet. */
export const RAFT_TOP = 0.05;
export const RAFT_R = 1.3;
export const RAFTS = Array.from({ length: 6 }, (_, k) => ({
  x: RAFT_POOL.x + RAFT_POOL.hx - 1.4 - k * 2.4,
  z: RAFT_POOL.z,
  // where each lies sunk (drifted apart, before the switch)
  sx: RAFT_POOL.x + RAFT_POOL.hx - 2.2 - k * 2.6 + (k % 2 ? 0.8 : -0.6),
  sz: RAFT_POOL.z + (k % 2 ? 4.2 : -3.6) * (0.5 + (k % 3) * 0.25),
}));

const RING_X = 0;
const RING_Z = roomZ(4) + 27;
const RING_HOLE_HALF = 11.8;

/** Rectangular holes cut in the floor plane and the deck (world x/z, half-sizes). */
export type PoolHole = { x: number; z: number; hx: number; hz: number; room: number };
export const POOL_HOLES: PoolHole[] = SWIRL_POOL_ON
  ? [
      { x: SWIRL_POOL.x, z: SWIRL_POOL.z, hx: POOL_HOLE, hz: POOL_HOLE, room: 0 },
      { x: RAFT_POOL.x, z: RAFT_POOL.z, hx: RAFT_POOL.hx, hz: RAFT_POOL.hz, room: 1 },
      { x: RING_X, z: RING_Z, hx: RING_HOLE_HALF, hz: RING_HOLE_HALF, room: 4 },
    ]
  : [];

function inRaftPool(x: number, z: number) {
  return SWIRL_POOL_ON && Math.abs(x - RAFT_POOL.x) < RAFT_POOL.hx && Math.abs(z - RAFT_POOL.z) < RAFT_POOL.hz;
}
function onIsle(x: number, z: number) {
  return Math.hypot(x - RAFT_ISLE.x, z - RAFT_ISLE.z) < RAFT_ISLE.r;
}

/** Floor height in the Reed Crypt: pool beds (a step shelf on the swirl pool's south side), the islet, else 0. */
export function marshFloor(x: number, z: number) {
  if (inRing(x, z)) return POOL_BED;
  if (inRaftPool(x, z)) return onIsle(x, z) ? RAFT_ISLE.top : POOL_BED;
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
/** Any Reed Crypt pool's deep water (the hero swims here when he is down at the water). */
export function inMarshPool(x: number, z: number) {
  if (inRing(x, z)) return Math.hypot(x - RING.x, z - RING.z) > RING.r0 + 0.3 && Math.hypot(x - RING.x, z - RING.z) < RING.r1 - 0.3;
  if (inRaftPool(x, z)) return !onIsle(x, z) && Math.abs(x - RAFT_POOL.x) < RAFT_POOL.hx - 0.3 && Math.abs(z - RAFT_POOL.z) < RAFT_POOL.hz - 0.3;
  return inSwirlPool(x, z);
}
/** Inside the square hole cut in the deck round the swirl pool (x, z world). */
export function inPoolHole(x: number, z: number, pad = 0) {
  return Math.abs(x - SWIRL_POOL.x) < POOL_HOLE + pad && Math.abs(z - SWIRL_POOL.z) < POOL_HOLE + pad;
}

/**
 * 9c: the Current Room (room 4): a ring channel of fast water round a stone island. Swimming in the ring, the
 * current carries you round (counter-clockwise seen from above). Snapjaws guard the island; the room's south door
 * stays shut until they are beaten. A gold chest sits in the middle of the island.
 */
export const RING = { x: RING_X, z: RING_Z, r0: 5.6, r1: 11.2, flow: 2.8 };
export const RING_HOLE = RING_HOLE_HALF;
export function inRing(x: number, z: number) {
  const d = Math.hypot(x - RING.x, z - RING.z);
  return SWIRL_POOL_ON && d > RING.r0 && d < RING.r1;
}
/** Push along the ring for a swimmer at (x, z): metres per second in x and z. */
export function ringFlow(x: number, z: number) {
  const dx = x - RING.x;
  const dz = z - RING.z;
  const d = Math.hypot(dx, dz) || 1;
  // strongest in the middle of the channel, gentler near the banks
  const mid = (RING.r0 + RING.r1) / 2;
  const k = RING.flow * Math.max(0.35, 1 - Math.abs(d - mid) / ((RING.r1 - RING.r0) / 2));
  return { vx: (-dz / d) * k, vz: (dx / d) * k };
}
