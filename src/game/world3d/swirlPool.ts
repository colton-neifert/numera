// Brief 20 phase 9: the Reed Crypt's pools - plain numbers and helpers (no React), so the temple floor
// (dungeon.tsx), its deck (dungeonStyles.tsx), the hero and the art all agree on where the water is.
//  9a: Swirl Landing, the round pool under the swirl in room 0.
//  9b: Floating Path, a deep stone pool in room 1 with the small key on an islet; the switch floats rafts into a line.
import { MARSH_BY_POND } from "../order";
import { roomZ, splitZ } from "./dungeonLayout";
import { REED_DECK, REED_LANES } from "./jewelGraph";
import { LAKE, LAKE_HOLE, inLake, inLakeWater, lakeFloor } from "./brinecoilRules";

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

/**
 * 9d: the Hookshot Room (room 6, a "long" room: side walls at x = +-25.2). A moat of deep water runs wall to wall
 * across the middle. The north bank is a step up from the water (climb out as usual); the south bank has a stone
 * curb too high to climb from the water, so the only way over is the HOOKSHOT (its chest is behind a waterfall on
 * the north side): aim at a gold ring on the far bank and it pulls you across.
 */
export const HALL_X = 25.2;
export const MOAT = { x: 0, z: roomZ(6) + 23, hx: HALL_X, hz: 6.5 };
/** The far (south) bank's curb: a band of stone just past the water, too high to climb from it. */
export const CURB = { z0: MOAT.z - MOAT.hz, z1: MOAT.z - MOAT.hz - 0.9, top: 0.3 };
/** Gold hook rings on posts on the far bank (world x/z; the ring hangs at RING_Y). */
export const HOOK_RINGS = [-8.5, 0, 8.5].map((x) => ({ x, z: CURB.z1 - 1.6 }));
export const HOOK_RING_Y = 1.25; // = hookshot AIM_Y over the floor, so the chain meets the ring
/** The hookshot chest, against the east wall behind a waterfall curtain, on the near side. */
export const HOOK_CHEST = { x: 22.2, z: splitZ(5) - 11 };
export const HOOK_FALL = { x: 20.1, z: HOOK_CHEST.z, w: 5.4, h: 7.5 };

/**
 * 9e: the Hook Crossing (room 8, "long"). A wide channel, wall to wall, its current running hard toward the near
 * bank: you can't swim across (it carries you back). A mossy islet in the middle has a gold ring; the far bank's
 * rings are out of reach from the near bank, so it's ring to ring: bank -> islet -> far bank. On the east side a
 * ledge in the channel, behind a waterfall, holds a heart chest you can only reach by hooking its ring.
 */
export const CROSS = { x: 0, z: roomZ(8) + 24, hx: HALL_X, hz: 11, flow: 6.2 };
export const CROSS_CURB = { z0: CROSS.z - CROSS.hz, z1: CROSS.z - CROSS.hz - 0.9, top: 0.3 };
export const CROSS_ISLE = { x: 4, z: CROSS.z, r: 2.3, top: 0.3 };
export const HEART_LEDGE = { x0: 17, x1: HALL_X, z0: CROSS.z - 3.5, z1: CROSS.z - 8.5, top: 0.3 };
export const HEART_CHEST = { x: 23.4, z: CROSS.z - 6 };
export const HEART_FALL = { x: 21.6, z: HEART_CHEST.z, w: 4.4, h: 6.5 };
export const CROSS_RINGS = [
  { x: CROSS_ISLE.x, z: CROSS_ISLE.z },
  { x: HEART_LEDGE.x0 + 2.2, z: HEART_CHEST.z },
  { x: -6, z: CROSS_CURB.z1 - 1.4 },
  { x: 10, z: CROSS_CURB.z1 - 1.4 },
];

/**
 * 9f: the Water Gates (room 10, "long"). A flooded lock channel runs wall to wall; its far curb is too high to climb
 * from the water and there are no hook rings here. Three sluice gates on the near bank carry numbers; hit a gate's
 * wheel with the sword to open or shut it. Open the gates that add up to the number on the wall and the channel
 * drains, showing a stone causeway across it. A gold chest waits on the far bank.
 */
export const SLUICE = { x: 0, z: roomZ(10) + 22, hx: HALL_X, hz: 6 };
export const SLUICE_CURB = { z0: SLUICE.z - SLUICE.hz, z1: SLUICE.z - SLUICE.hz - 0.9, top: 0.3 };
export const SLUICE_GATES = [
  { n: 3, x: -15 },
  { n: 5, x: -5 },
  { n: 6, x: 5 },
].map((g) => ({ ...g, z: SLUICE.z + SLUICE.hz + 0.6, wx: g.x + 2, wz: SLUICE.z + SLUICE.hz + 1.6 }));
export const SLUICE_TARGET = 9;
/** The causeway revealed when the water drains (top a step below the floor, climbable both sides). */
export const CAUSEWAY = { x: 15, hw: 2.4, top: -0.4 };
/** Live state: drained once the gates are right (or the temple is cleared). Read by marshFloor. */
export const sluice = { drained: false };
/** Sum of the open gates' numbers. */
export function sluiceSum(open: readonly boolean[]) {
  return SLUICE_GATES.reduce((a, g, i) => a + (open[i] ? g.n : 0), 0);
}
export function sluiceSolved(open: readonly boolean[]) {
  return sluiceSum(open) === SLUICE_TARGET;
}

/**
 * 9g: Drift Jellies (new foe): slow floating jellyfish over the Reed Crypt's middle halls (room 7, the atrium between
 * the Hookshot Room and the Hook Crossing; room 9, the round hall before the Water Gates). They drift toward you;
 * touching one zaps a little (never the last heart); a sword cut or the hookshot pops it into bubbles.
 */
export const JELLY_HOMES: { x: number; z: number; room: number }[] = [
  { x: -8, z: roomZ(7) + 34, room: 7 },
  { x: 6, z: roomZ(7) + 22, room: 7 },
  { x: -3, z: roomZ(7) + 10, room: 7 },
  { x: -10, z: roomZ(9) + 36, room: 9 },
  { x: 8, z: roomZ(9) + 30, room: 9 },
  { x: 0, z: roomZ(9) + 20, room: 9 },
  { x: -6, z: roomZ(9) + 8, room: 9 },
  { x: 12, z: roomZ(9) + 12, room: 9 },
];
export const JELLY = { speed: 0.9, sense: 8, touch: 0.95, zap: 1, hover: 1.35 };
/** One drift step toward the hero (pure; the art and the tests share it). Returns the new x/z. */
export function jellyStep(j: { x: number; z: number; hx: number; hz: number }, hx: number, hz: number, dt: number) {
  const dx = hx - j.x;
  const dz = hz - j.z;
  const d = Math.hypot(dx, dz);
  if (d < JELLY.sense && d > 0.4) return { x: j.x + (dx / d) * JELLY.speed * dt, z: j.z + (dz / d) * JELLY.speed * dt };
  // otherwise drift slowly back home
  const bx = j.hx - j.x;
  const bz = j.hz - j.z;
  const b = Math.hypot(bx, bz);
  if (b < 0.05) return { x: j.x, z: j.z };
  const k = Math.min(b, JELLY.speed * 0.5 * dt) / b;
  return { x: j.x + bx * k, z: j.z + bz * k };
}

/** Rectangular holes cut in the floor plane and the deck (world x/z, half-sizes). */
export type PoolHole = { x: number; z: number; hx: number; hz: number; room: number };
export const POOL_HOLES: PoolHole[] = SWIRL_POOL_ON
  ? [
      { x: SWIRL_POOL.x, z: SWIRL_POOL.z, hx: POOL_HOLE, hz: POOL_HOLE, room: 0 },
      { x: RAFT_POOL.x, z: RAFT_POOL.z, hx: RAFT_POOL.hx, hz: RAFT_POOL.hz, room: 1 },
      { x: RING_X, z: RING_Z, hx: RING_HOLE_HALF, hz: RING_HOLE_HALF, room: 4 },
      { x: MOAT.x, z: MOAT.z, hx: MOAT.hx, hz: MOAT.hz, room: 6 },
      { x: CROSS.x, z: CROSS.z, hx: CROSS.hx, hz: CROSS.hz, room: 8 },
      { x: SLUICE.x, z: SLUICE.z, hx: SLUICE.hx, hz: SLUICE.hz, room: 10 },
      // phase 10: Brinecoil's lake (brinecoilRules.ts; brinecoil.tsx draws the stone surround)
      { x: LAKE.x, z: LAKE.z, hx: LAKE_HOLE, hz: LAKE_HOLE, room: 11 },
    ]
  : [];

function inRaftPool(x: number, z: number) {
  return SWIRL_POOL_ON && Math.abs(x - RAFT_POOL.x) < RAFT_POOL.hx && Math.abs(z - RAFT_POOL.z) < RAFT_POOL.hz;
}
function inMoat(x: number, z: number) {
  return SWIRL_POOL_ON && Math.abs(x - MOAT.x) < MOAT.hx && Math.abs(z - MOAT.z) < MOAT.hz;
}
function onCurb(x: number, z: number) {
  return SWIRL_POOL_ON && Math.abs(x) < HALL_X && z <= CURB.z0 && z > CURB.z1;
}
export function inCross(x: number, z: number) {
  return SWIRL_POOL_ON && Math.abs(x - CROSS.x) < CROSS.hx && Math.abs(z - CROSS.z) < CROSS.hz;
}
function onCrossIsle(x: number, z: number) {
  return Math.hypot(x - CROSS_ISLE.x, z - CROSS_ISLE.z) < CROSS_ISLE.r;
}
function onHeartLedge(x: number, z: number) {
  return x > HEART_LEDGE.x0 && x < HEART_LEDGE.x1 && z < HEART_LEDGE.z0 && z > HEART_LEDGE.z1;
}
function onCrossCurb(x: number, z: number) {
  return SWIRL_POOL_ON && Math.abs(x) < HALL_X && z <= CROSS_CURB.z0 && z > CROSS_CURB.z1;
}
/** The channel's push on a swimmer (m/s, +z = back toward the near bank). Gentler right under the near bank. */
export function crossFlow(x: number, z: number) {
  if (!inCross(x, z)) return 0;
  const fromNear = CROSS.z + CROSS.hz - z;
  return CROSS.flow * Math.min(1, 0.35 + fromNear / 4);
}
export function inSluice(x: number, z: number) {
  return SWIRL_POOL_ON && Math.abs(x - SLUICE.x) < SLUICE.hx && Math.abs(z - SLUICE.z) < SLUICE.hz;
}
function onSluiceCurb(x: number, z: number) {
  return SWIRL_POOL_ON && Math.abs(x) < HALL_X && z <= SLUICE_CURB.z0 && z > SLUICE_CURB.z1;
}
function onIsle(x: number, z: number) {
  return Math.hypot(x - RAFT_ISLE.x, z - RAFT_ISLE.z) < RAFT_ISLE.r;
}

/** Floor height in the Reed Crypt: pool beds (a step shelf on the swirl pool's south side), the islet, else 0. */
function inReedLane(x: number, z: number) {
  for (const h of REED_LANES) {
    if (Math.abs(x - h.x) < h.hx && Math.abs(z - h.z) < h.hz) return true;
  }
  return false;
}
function onReedDeck(x: number, z: number) {
  return Math.abs(x - REED_DECK.x) < REED_DECK.hx && Math.abs(z - REED_DECK.z) < REED_DECK.hz;
}

export function marshFloor(x: number, z: number) {
  // Run 177 DUNGEON_GRAPH: Reed Channel twin lanes + climb-out deck (room 5).
  if (onReedDeck(x, z)) return REED_DECK.top;
  if (inReedLane(x, z)) return POOL_BED;
  if (inRing(x, z)) return POOL_BED;
  if (inMoat(x, z)) return POOL_BED;
  if (onCurb(x, z)) return CURB.top;
  if (inCross(x, z)) return onCrossIsle(x, z) ? CROSS_ISLE.top : onHeartLedge(x, z) ? HEART_LEDGE.top : POOL_BED;
  if (onCrossCurb(x, z)) return CROSS_CURB.top;
  if (inSluice(x, z)) return sluice.drained && Math.abs(x - CAUSEWAY.x) < CAUSEWAY.hw ? CAUSEWAY.top : POOL_BED;
  if (onSluiceCurb(x, z)) return SLUICE_CURB.top;
  if (inRaftPool(x, z)) return onIsle(x, z) ? RAFT_ISLE.top : POOL_BED;
  if (SWIRL_POOL_ON && inLake(x, z)) return lakeFloor(x, z)!;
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
  if (inReedLane(x, z) && !onReedDeck(x, z)) return true;
  if (inRing(x, z)) return Math.hypot(x - RING.x, z - RING.z) > RING.r0 + 0.3 && Math.hypot(x - RING.x, z - RING.z) < RING.r1 - 0.3;
  if (inMoat(x, z)) return Math.abs(z - MOAT.z) < MOAT.hz - 0.3;
  if (inCross(x, z)) return Math.abs(z - CROSS.z) < CROSS.hz - 0.3 && marshFloor(x, z) <= POOL_BED + 0.01;
  if (inSluice(x, z)) return !sluice.drained && Math.abs(z - SLUICE.z) < SLUICE.hz - 0.3;
  if (inRaftPool(x, z)) return !onIsle(x, z) && Math.abs(x - RAFT_POOL.x) < RAFT_POOL.hx - 0.3 && Math.abs(z - RAFT_POOL.z) < RAFT_POOL.hz - 0.3;
  if (SWIRL_POOL_ON && inLake(x, z)) return inLakeWater(x, z);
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
