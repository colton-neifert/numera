import { edgeSD } from "./worldEdgeRules";
/**
 * NUM-8 RAFT_SAIL (Run 532): wooden log rafts with a mast and a cloth sail on the three big meadow lakes, and the
 * Gale Leaf that sails them. Pure rules here (no three.js), so tests can drive the whole thing:
 *
 * - One raft per big lake (Bluemere, Northmere, Willowmere), parked in deep enough water a few metres off the shore
 *   that faces Oakstead, bow pointing out across the lake.
 * - Board: jump onto the deck (or press Interact beside it, even swimming). He stands behind the mast and rides along.
 * - Gale Leaf: a big leaf tied to the mast. On board, the swing button fans it: a gust of wind streaks and leaves
 *   blows forward into the sail, the sail puffs out and the raft is pushed the way he faces (the bow).
 * - Steer: tilt left / right to turn the raft gently (the keel turns the glide with it); push forward to pole along slowly.
 * - Banks: the hull needs RAFT_DRAFT m of water under every corner; at a shallow bank it stops with a soft wooden bump
 *   (sliding along the bank when it can), so he can hop off (Jump or Interact) toward the nearest shore.
 *
 * Raft frame: yaw like the hero's, forward = (-sin yaw, -cos yaw) (local -z), right = (cos yaw, -sin yaw) (local +x).
 */
import { BIG_LAKES, bigLakeNear, lakeWob, type BigLake } from "./bigLakeData";
import { bigLakeY, fieldHeight } from "./field";
import { ISLAND_ON, SEA_EDGE_Q, SEA_Y, coastQ, coreKeep, inInnerSea } from "./island/islandShape";

export const RAFT_HALF_L = 2.05; // Run 556: bigger solid raft (4.1 m long)
export const RAFT_HALF_W = 1.42; // Run 556: wider sturdy beam (2.84 m wide)
export const RAFT_DECK = 0.28; // higher, drier solid deck above the water
export const RAFT_DRAFT = 0.45; // water needed under every corner
export const RAFT_HERO_Z = 0.95; // hero stands this far behind the centre (local +z), behind the mast
export const RAFT_MAST_Z = -0.35;
export const RAFT_BOARD_R = 3.6; // Interact reach (centre to hero)
export const GUST_KICK = 2.7; // m/s added along the gust per fan
export const RAFT_MAX_SPEED = 6.5;
export const FAN_COOLDOWN = 0.42;
export const TURN_RATE = 0.95; // rad/s at full stick
export const POLE_SPEED = 1.2; // slow drift from pushing the stick forward
export const DRAG = 0.3; // forward glide decay per second (exp)
export const KEEL = 4; // sideways slip decay per second (exp)

export type Raft = {
  id: string;
  lake: string;
  x: number;
  z: number;
  yaw: number;
  vx: number;
  vz: number;
  /** Sail fill 0..1 (1 just after a gust). */
  fill: number;
  /** Seconds since the last fan (drives the leaf sweep and the gust streaks). */
  fanT: number;
  fanCd: number;
  /** 1 right after a bank bump, easing to 0 (a little jolt in the art). */
  bump: number;
  phase: number;
  homeX: number;
  homeZ: number;
  homeYaw: number;
};

export const fwdOf = (yaw: number) => ({ x: -Math.sin(yaw), z: -Math.cos(yaw) });
export const rightOf = (yaw: number) => ({ x: Math.cos(yaw), z: -Math.sin(yaw) });
export const yawFor = (fx: number, fz: number) => Math.atan2(-fx, -fz);

/** Water at (x, z): the still surface and the depth under it, or null on land / outside a big lake. */
/** edge: past the outer sea ring (deep water, but a soft wall: never floats, never a hop-off target). */
export type WaterFn = (x: number, z: number) => { surf: number; depth: number; edge?: boolean } | null;
export const lakeWater: WaterFn = (x, z) => {
  const n = bigLakeNear(x, z, 1.0);
  if (!n) return null;
  const surf = bigLakeY(n.L);
  return { surf, depth: surf - fieldHeight(x, z) };
};

/**
 * NUM-8 COAST (Run 535): the island sea, for the coastal raft. Null on land (and in the heartland); past the outer
 * ring SEA_EDGE_Q it reports an edge (no float), so the hull bumps and slides along the ring like a lake bank.
 */
export const seaWater: WaterFn = (x, z) => {
  if (!ISLAND_ON || coreKeep(x, z) > 0.5) return null;
  const depth = SEA_Y - fieldHeight(x, z);
  if (!(depth > 0)) return null;
  // NUM-163: rafts may sail the outer sea now, but never over the world-edge waterfall rim.
  if (edgeSD(x, z) > -1.5) return { surf: SEA_Y, depth: -1, edge: true };
  return { surf: SEA_Y, depth };
};
/** Any raft water: a big lake first, else the island sea. */
export const raftWater: WaterFn = (x, z) => lakeWater(x, z) ?? seaWater(x, z);

/** The south beach bay where the coastal raft waits (straight down the beach trail from the Beach waystone). */
export const SEA_RAFT_X = -40;
/** Wading depth wanted under the shallowest hull point at the coastal raft's home (he can wade out to it). */
export const SEA_RAFT_MOOR_DEPTH = 0.7;
/** Coastal raft home: off the south beach, bow out to sea (south, -z), in water he can still wade into. */
export function seaRaftHome() {
  const yaw = 0;
  for (let z = -1560; z > -1800; z -= 0.5) {
    let min = Infinity;
    let ok = true;
    for (const p of hullPoints(SEA_RAFT_X, z, yaw)) {
      const w = seaWater(p.x, p.z);
      if (!w || w.edge) {
        ok = false;
        break;
      }
      min = Math.min(min, w.depth);
    }
    if (ok && min >= SEA_RAFT_MOOR_DEPTH) return { x: SEA_RAFT_X, z, yaw };
  }
  return { x: SEA_RAFT_X, z: -1705, yaw };
}

/** Raft home in lake L: on the shore side facing Oakstead (the field centre), q 0.76 out, bow toward the middle. */
export function raftHome(L: BigLake) {
  const a = Math.atan2(-L.z, -L.x);
  const r = L.r * lakeWob(L, a) * 0.72;
  const x = L.x + Math.cos(a) * r;
  const z = L.z + Math.sin(a) * r;
  return { x, z, yaw: yawFor(L.x - x, L.z - z) };
}

export function makeRafts(): Raft[] {
  const out: Raft[] = BIG_LAKES.map((L, i) => {
    const h = raftHome(L);
    return { id: "raft-" + L.id, lake: L.id, x: h.x, z: h.z, yaw: h.yaw, vx: 0, vz: 0, fill: 0, fanT: 9, fanCd: 0, bump: 0, phase: i * 1.7, homeX: h.x, homeZ: h.z, homeYaw: h.yaw };
  });
  // NUM-8 COAST (Run 535): one more raft on the sea off the south beach (island only).
  if (ISLAND_ON) {
    const h = seaRaftHome();
    out.push({ id: "raft-sea-south", lake: "sea", x: h.x, z: h.z, yaw: h.yaw, vx: 0, vz: 0, fill: 0, fanT: 9, fanCd: 0, bump: 0, phase: 5.3, homeX: h.x, homeZ: h.z, homeYaw: h.yaw });
  }
  return out;
}
export const RAFTS: Raft[] = makeRafts();

/** Hull corners + bow/stern middles + centre: every one must float. */
export function hullPoints(x: number, z: number, yaw: number) {
  const f = fwdOf(yaw);
  const r = rightOf(yaw);
  const out: { x: number; z: number }[] = [{ x, z }];
  for (const a of [-1, 1]) {
    out.push({ x: x + f.x * RAFT_HALF_L * a, z: z + f.z * RAFT_HALF_L * a });
    for (const s of [-1, 1]) out.push({ x: x + f.x * RAFT_HALF_L * a + r.x * RAFT_HALF_W * s, z: z + f.z * RAFT_HALF_L * a + r.z * RAFT_HALF_W * s });
  }
  return out;
}
export function hullFloats(water: WaterFn, x: number, z: number, yaw: number) {
  for (const p of hullPoints(x, z, yaw)) {
    const w = water(p.x, p.z);
    if (!w || !(w.depth >= RAFT_DRAFT)) return false;
  }
  return true;
}

/** Fan the Gale Leaf toward the sail: a gust along the raft's bow. Returns false while the leaf is still swinging. */
export function fanGust(r: Raft) {
  if (r.fanCd > 0) return false;
  const f = fwdOf(r.yaw);
  r.vx += f.x * GUST_KICK;
  r.vz += f.z * GUST_KICK;
  const sp = Math.hypot(r.vx, r.vz);
  if (sp > RAFT_MAX_SPEED) {
    r.vx *= RAFT_MAX_SPEED / sp;
    r.vz *= RAFT_MAX_SPEED / sp;
  }
  r.fill = 1;
  r.fanT = 0;
  r.fanCd = FAN_COOLDOWN;
  return true;
}

/** Sail puff 0..1 for the art: the gust fill, and a little from the glide itself. */
export function sailPuff(r: Raft) {
  return Math.max(r.fill, Math.min(0.55, Math.hypot(r.vx, r.vz) / RAFT_MAX_SPEED));
}

export type RaftStep = { moved: number; bumped: boolean };
/**
 * One tick. steer: -1..1 (right +), throttle: -1..1 (forward +), both only while ridden. Drag slows the glide, the
 * keel bleeds off sideways slip (so turning turns the path too), and a step that would put any hull point in water
 * shallower than RAFT_DRAFT is refused: slide along the bank if one axis is clear, else stop dead with a bump.
 */
export function stepRaftPhysics(r: Raft, dt: number, water: WaterFn, steer = 0, throttle = 0): RaftStep {
  dt = Math.min(dt, 0.1);
  r.fanCd = Math.max(0, r.fanCd - dt);
  r.fanT += dt;
  r.bump = Math.max(0, r.bump - dt * 2.5);
  const sp0 = Math.hypot(r.vx, r.vz);
  // Turning: gentle, a bit livelier while moving.
  if (steer) r.yaw -= Math.max(-1, Math.min(1, steer)) * TURN_RATE * (0.6 + 0.4 * Math.min(1, sp0 / 3)) * dt;
  const f = fwdOf(r.yaw);
  let along = r.vx * f.x + r.vz * f.z;
  let side = r.vx * -f.z + r.vz * f.x; // along (-fz, fx)
  if (throttle > 0.3 && along < POLE_SPEED) along = Math.min(POLE_SPEED, along + 1.4 * dt);
  along *= Math.exp(-DRAG * dt);
  side *= Math.exp(-KEEL * dt);
  if (Math.abs(along) < 0.03 && Math.abs(side) < 0.03) {
    along = 0;
    side = 0;
  }
  r.vx = f.x * along - f.z * side;
  r.vz = f.z * along + f.x * side;
  r.fill = Math.max(0, r.fill - dt * 0.9);
  const nx = r.x + r.vx * dt;
  const nz = r.z + r.vz * dt;
  if (nx === r.x && nz === r.z) {
    // turning on the spot still has to keep the hull afloat
    return { moved: 0, bumped: false };
  }
  if (hullFloats(water, nx, nz, r.yaw)) {
    const d = Math.hypot(nx - r.x, nz - r.z);
    r.x = nx;
    r.z = nz;
    return { moved: d, bumped: false };
  }
  const hard = Math.hypot(r.vx, r.vz) > 1.2;
  // NUM-8 COAST (Run 535): a hull stopped by the outer sea ring is pushed back toward the island, even when one axis
  // "slides" only because it did not move at all (sailing straight out, that axis stays put and would swallow the push).
  if (hullPoints(nx, nz, r.yaw).some((pt) => water(pt.x, pt.z)?.edge)) {
    r.vx = 0;
    r.vz = 0;
    r.fill *= 0.5;
    if (hard) r.bump = 1;
    const n = seaInward(r.x, r.z);
    r.vx = n.x * RING_PUSH;
    r.vz = n.z * RING_PUSH;
    return { moved: 0, bumped: hard };
  }
  if (hullFloats(water, nx, r.z, r.yaw)) {
    const d = Math.abs(nx - r.x);
    r.x = nx;
    r.vz = 0;
    r.vx *= 0.6;
    return { moved: d, bumped: false };
  }
  if (hullFloats(water, r.x, nz, r.yaw)) {
    const d = Math.abs(nz - r.z);
    r.z = nz;
    r.vx = 0;
    r.vz *= 0.6;
    return { moved: d, bumped: false };
  }
  r.vx = 0;
  r.vz = 0;
  r.fill *= 0.5;
  if (hard) r.bump = 1;
  // NUM-8 COAST (Run 535): at the outer sea ring the swell pushes the raft gently back toward the island.
  const ring = hullPoints(nx, nz, r.yaw).some((p) => water(p.x, p.z)?.edge);
  if (ring) {
    const n = seaInward(r.x, r.z);
    r.vx = n.x * RING_PUSH;
    r.vz = n.z * RING_PUSH;
  }
  return { moved: 0, bumped: hard };
}

/** Speed of the push back from the outer sea ring (m/s). */
export const RING_PUSH = 0.9;
/** Unit direction toward the island (down the coastQ slope) at (x, z). */
export function seaInward(x: number, z: number) {
  const e = 4;
  const gx = coastQ(x + e, z) - coastQ(x - e, z);
  const gz = coastQ(x, z + e) - coastQ(x, z - e);
  const l = Math.hypot(gx, gz) || 1;
  return { x: -gx / l, z: -gz / l };
}

/** Turning on the spot into a bank is refused too (the stern would swing onto the mud). */
export function clampYaw(r: Raft, prevYaw: number, water: WaterFn) {
  if (!hullFloats(water, r.x, r.z, r.yaw) && hullFloats(water, r.x, r.z, prevYaw)) r.yaw = prevYaw;
}

/** Deck height (with the gentle bob) at time t. */
export function raftDeckY(r: Raft, surf: number, t: number) {
  return surf + RAFT_DECK + Math.sin(t * 1.3 + r.phase) * 0.045;
}
/** Where the rider stands (world x, z). */
export function riderSpot(r: Raft) {
  const f = fwdOf(r.yaw);
  return { x: r.x - f.x * RAFT_HERO_Z, z: r.z - f.z * RAFT_HERO_Z };
}
/** Is (x, z) over the deck (with a small lip)? */
export function onDeck(r: Raft, x: number, z: number, lip = 0.25) {
  const f = fwdOf(r.yaw);
  const dx = x - r.x;
  const dz = z - r.z;
  const a = dx * f.x + dz * f.z;
  const s = dx * -f.z + dz * f.x;
  return Math.abs(a) <= RAFT_HALF_L + lip && Math.abs(s) <= RAFT_HALF_W + lip;
}

/**
 * Hop-off direction: of 8 directions round the raft, the one whose water 3 m out is shallowest (land beats water),
 * the bow winning ties. So at a bank he hops onto the bank; out in the middle he hops forward into the water.
 */
export function hopDir(r: Raft, water: WaterFn) {
  let best = { x: 0, z: 0, score: Infinity };
  for (let k = 0; k < 8; k++) {
    const yaw = r.yaw + (k * Math.PI) / 4;
    const f = fwdOf(yaw);
    const px = r.x + f.x * 3.2;
    const pz = r.z + f.z * 3.2;
    const w = water(px, pz);
    if (w?.edge) continue; // never hop out past the sea ring
    const score = (w ? Math.max(0, w.depth) : -1) + (k === 0 ? -0.05 : 0);
    if (score < best.score) best = { x: f.x, z: f.z, score };
  }
  return { x: best.x, z: best.z, land: best.score < 0 };
}

/** The raft whose deck or reach is nearest (x, z) within RAFT_BOARD_R (index), else -1. */
export function nearestRaft(rafts: readonly Raft[], x: number, z: number, reach = RAFT_BOARD_R) {
  let best = -1;
  let bd = reach;
  for (let i = 0; i < rafts.length; i++) {
    const d = Math.hypot(x - rafts[i].x, z - rafts[i].z);
    if (d < bd) {
      bd = d;
      best = i;
    }
  }
  return best;
}
