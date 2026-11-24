// Run 155 SLED_HILL: the snowy sledding run is its own area (a loading zone from Oakstead Field), far off the map.
// Its ground lives here so fieldHeight (terrain, grid, physics) and the sled all read one shape.
// Island Plan Phase 3 (flag): the same hill sits just east of the Stone Road cut, on the surface (no fade).
import { ISLAND_ON } from "./island/islandShape";

/** Flag-off realm, far off the map. */
export const SLED_HOME = { x: 4400, z: 4400 };
/**
 * Island Plan Phase 3: east of the ridge and north of the Giant Tree (312, 72) and its valley, so the hill
 * does not bury them. Walk out the Stone Road cut and keep going north onto the snow. The run still goes +z.
 * West edge is clipped at ISLE_SLED_WEST so the ridge stays the Field's ground.
 */
export const ISLE_SLED = { x: 290, z: 215 };
export const ISLE_SLED_WEST = 256;
/**
 * Island Plan Phase 3 polish (flag): a packed-dirt trail from the Stone Road cut north to the hill,
 * staying east of the ridge and west of the Giant Tree / brook.
 */
export const ISLE_SLED_PATH: readonly (readonly [number, number])[] = [
  [246, 4.3],
  [252, 4.6],
  [260, 10],
  [272, 28],
  [284, 52],
  [286, 88],
  [290, 118],
];
export const ISLE_SLED_PATH_HALF = 2.4;

export const SLED = ISLAND_ON ? ISLE_SLED : SLED_HOME;
/** Along the run (+z downhill): top pad, slope, run-out with the pins, exit tunnel. */
export const SLED_TOP = SLED.z - 90;
export const SLED_SLOPE0 = SLED_TOP + 10;
export const SLED_SLOPE1 = SLED_TOP + 120;
export const SLED_END = SLED_TOP + 168;
export const SLED_PINS = { x: SLED.x, z: SLED_TOP + 132 };
export const SLED_HALF = ISLAND_ON ? 12 : 15;
const TOP_H = ISLAND_ON ? 15 : 44;
const LOW_H = ISLAND_ON ? 1.2 : 4;

/** Island placement of the hill (flag-on math, always, so tests can check it without the flag). */
export function isleInSledZone(x: number, z: number) {
  const top = ISLE_SLED.z - 90;
  const end = top + 168;
  return x >= ISLE_SLED_WEST && x < ISLE_SLED.x + 72 && z > top - 20 && z < end + 16;
}

/** 0..1: how much this point is the island snow hill (feathers at the zone edge). */
export function isleSledCover(x: number, z: number) {
  if (!isleInSledZone(x, z)) return 0;
  const top = ISLE_SLED.z - 90;
  const end = top + 168;
  const edge = Math.min(x - ISLE_SLED_WEST, ISLE_SLED.x + 72 - x, z - (top - 20), end + 16 - z);
  return Math.min(1, Math.max(0, edge / 4));
}

export function inSledZone(x: number, z: number) {
  if (ISLAND_ON) return isleInSledZone(x, z);
  return Math.abs(x - SLED.x) < 110 && z > SLED_TOP - 40 && z < SLED_END + 40;
}

export function sledFloor(z: number) {
  if (z <= SLED_SLOPE0) return TOP_H;
  if (z >= SLED_SLOPE1) return LOW_H;
  const u = (z - SLED_SLOPE0) / (SLED_SLOPE1 - SLED_SLOPE0);
  // Steep in the middle, easing in at the top and out at the bottom, with a few rolling bumps.
  const s = u * u * (3 - 2 * u);
  return TOP_H + (LOW_H - TOP_H) * s + Math.sin(u * Math.PI * 5) * 0.6 * Math.sin(u * Math.PI);
}

/**
 * Run 158 b21 (Payton: lower, gentle, climbable side walls; moguls; a snowy world, not a white trench): the banks
 * used to climb as (dx-11)^1.6 to ~120 m walls. They now rise gently (slope <= 0.8 m/m) into open snowfields that
 * keep climbing slowly to rolling hills far out, with soft moguls on the slope's middle.
 */
export function sledBank(dx: number) {
  const e = dx - (SLED_HALF - 5);
  let h = 0;
  if (e <= 0) h = 0;
  else if (e < 8) h = 0.05 * e * e;
  else if (e < 30) h = 3.2 + 0.8 * (e - 8) - 0.012 * (e - 8) ** 2;
  else h = 15 + (e - 30) * 0.42;
  return ISLAND_ON ? h * 0.45 : h;
}
/** Run 158 b35: the real bank's slope (m/m) at dx from the middle, for "riding up the sides slows you". */
export function sledBankSlope(dx: number) {
  const e = dx - (SLED_HALF - 5);
  if (e <= 0) return 0;
  if (e < 8) return 0.1 * e;
  if (e < 30) return 0.8 - 0.024 * (e - 8);
  return 0.42;
}
/** The old steep bank's slope, kept for the sled's push back to the middle (same ride feel). */
export function sledBankPushSlope(dx: number) {
  const e = dx - (SLED_HALF - 4);
  return e > 0 ? 0.88 * Math.pow(e, 0.6) : 0;
}
function moguls(x: number, z: number) {
  if (z < SLED_SLOPE0 + 14 || z > SLED_SLOPE1 - 12) return 0;
  const u = (z - SLED_SLOPE0 - 14) / (SLED_SLOPE1 - 12 - SLED_SLOPE0 - 14);
  const nearRamp = Math.abs(z - (SLED_SLOPE0 + 52 - 3)) < 9 && Math.abs(x - SLED.x) < 6;
  const win = nearRamp ? 0 : Math.sin(u * Math.PI);
  return (Math.sin(x * 0.55 + z * 0.21) * Math.sin(z * 0.47 - x * 0.18) * 0.32) * win;
}
/** Run 158 b23 RAMP: a packed-snow kicker in the middle of the run (launch + backflip). Lip at z = RAMP.z. */
export const SLED_RAMP = { z: SLED_SLOPE0 + 52, len: 6.5, h: 1.5, half: 3.4 };
export function sledRamp(x: number, z: number) {
  const R = SLED_RAMP;
  const dz = z - (R.z - R.len);
  if (dz <= 0 || z > R.z) return 0;
  const ax = Math.abs(x - SLED.x);
  if (ax > R.half + 0.6) return 0;
  const side = ax < R.half ? 1 : 1 - (ax - R.half) / 0.6;
  const u = dz / R.len;
  return R.h * u * Math.sqrt(u) * side;
}
/** 0 at the Stone Road cut, 1 once you reach the run, so the west bank does not wall off the gap. */
export function isleWestBankScale(x: number) {
  const runWest = ISLE_SLED.x - 12;
  if (x >= runWest) return 1;
  return Math.min(1, Math.max(0, (x - ISLE_SLED_WEST) / (runWest - ISLE_SLED_WEST)));
}

export function sledHeight(x: number, z: number) {
  const dx = Math.abs(x - SLED.x);
  let far = Math.sin(x * 0.045 + 1.3) * Math.sin(z * 0.038) * Math.min(1, Math.max(0, dx - 24) / 20) * 3.5;
  let bank = sledBank(dx);
  if (ISLAND_ON && x < SLED.x) {
    const s = isleWestBankScale(x);
    bank *= s * s;
    far *= s;
  }
  const z0 = ISLAND_ON ? SLED_TOP - 4 : SLED_TOP - 30;
  let floor = sledFloor(Math.min(Math.max(z, z0), SLED_END + 30));
  if (ISLAND_ON && z < SLED_TOP) {
    const u = Math.min(1, Math.max(0, (z - (SLED_TOP - 22)) / 22));
    const rise = u * u * (3 - 2 * u);
    floor = LOW_H + (TOP_H - LOW_H) * rise;
    bank *= rise;
    far *= rise;
  }
  return floor + bank + far + moguls(x, z) + sledRamp(x, z) + Math.sin(x * 0.21 + z * 0.13) * 0.12;
}

/**
 * Run 158 b35 (Payton: "realistic backflip"): the ramp flip's angle and pivot. A real backflip is slow as he leaves
 * the lip (setting), fast in the tuck at the top, and slows again as he opens out to spot the landing, so the angle
 * follows a blend of a constant spin and a smooth in-out. It turns about his centre of mass in the tuck (about 0.55 m
 * above the shield), and he finishes upright a touch before touching down. tuck 0..1 drives how tight he curls.
 */
export function sledFlipPose(flip: number) {
  const u = Math.min(1, Math.max(0, flip));
  const smooth = u - Math.sin(2 * Math.PI * u) / (2 * Math.PI);
  const th = (0.35 * u + 0.65 * smooth) * Math.PI * 2;
  const h = 0.55;
  const tuck = Math.sin(Math.PI * Math.min(1, u * 1.15));
  return { th, h, oy: h - h * Math.cos(th), oz: -h * Math.sin(th), tuck: Math.max(0, tuck) };
}
