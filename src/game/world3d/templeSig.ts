/**
 * Run 177 DUNGEON_ID (Payton: "The dungeons are all the same thing except for different colors.").
 *
 * Every temple used to be the same run of 64 m rooms: two stones, an eye lever, a key, a number pad row, then a long
 * walk. This module gives each of the ten later temples a SIGNATURE ROOM of its own (room 3, between the key door and
 * the number puzzle) with its own shape, its own floor and its own way through, plus the per-temple atmosphere knobs.
 *
 * Pure rules: no three.js, no store, so the shapes, floors, falls and solve checks can be unit tested
 * (scripts/temple-sig.test.mjs). templeSigArt.tsx draws it and drives it each frame.
 *
 * Safety: the zone sits in room 3 between z ZN and ZS (the number puzzle, mural, pots and crystal of room 3 are all
 * south of ZS, the key door is north of ZN), nothing here is saved except a per-temple "sig:<world>" quest once the
 * room is crossed (so a solved room stays easy on a later visit), and every failure (a fall, rising water) only puts
 * you back at the room's door with at most half a heart lost. Sword alone solves every room (no later item needed).
 */

export type SigWorld = "grave" | "lake" | "waste" | "fen" | "spire" | "hollow" | "vault" | "echo" | "ridge" | "grove";
export const SIG_WORLDS: SigWorld[] = ["grave", "lake", "waste", "fen", "spire", "hollow", "vault", "echo", "ridge", "grove"];
export function isSigWorld(w: string): w is SigWorld {
  return (SIG_WORLDS as string[]).includes(w);
}

/** Room 3 runs from the key door (splitZ(2) = -119.6) to the pad door (splitZ(3) = -183.6). */
export const ROOM3_N = -119.6;
export const ROOM3_S = -183.6;
/** The signature zone. */
export const ZN = -125;
export const ZS = -157;
/** Half width of the walled signature chamber (side walls stand just outside this). */
export const HALF = 23.6;
/** Where a fall or a flood puts you back: just inside the key door, facing south. */
export const ENTRY = { x: 0, z: -122 };
/** Everything deeper than this under the hero's feet is a fall. */
export const FALL_Y = -2.2;
export const PIT_Y = -9;

export type Pt = { x: number; z: number };

export function inZone(x: number, z: number, pad = 0) {
  return z < ZN + pad && z > ZS - pad && Math.abs(x) < HALF + pad;
}

function segDist(px: number, pz: number, a: Pt, b: Pt) {
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const l2 = dx * dx + dz * dz || 1;
  const t = Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / l2));
  return Math.hypot(px - (a.x + dx * t), pz - (a.z + dz * t));
}
export function pathDist(px: number, pz: number, pts: Pt[]) {
  let d = Infinity;
  for (let i = 0; i < pts.length - 1; i++) d = Math.min(d, segDist(px, pz, pts[i]!, pts[i + 1]!));
  return d;
}

// ---------------------------------------------------------------------------------------------------------------
// NIGHT GRAVE: the Hall of Unseen Paths. A black pit fills the chamber; a zig-zag stone path crosses it, but the
// stones only show within a few metres of you (further with the lantern). Pale blue grave-fires mark each turn.
// ---------------------------------------------------------------------------------------------------------------
export const GRAVE_PIT = { zN: -128, zS: -154 };
export const GRAVE_PATH: Pt[] = [
  { x: 0, z: -126 },
  { x: 0, z: -131 },
  { x: -12, z: -131 },
  { x: -12, z: -137.5 },
  { x: 7, z: -137.5 },
  { x: 7, z: -143 },
  { x: 16, z: -143 },
  { x: 16, z: -148.5 },
  { x: -4, z: -148.5 },
  { x: -4, z: -152.5 },
  { x: 0, z: -152.5 },
  { x: 0, z: -156 },
];
export const GRAVE_PATH_HW = 1.45;
export function inGravePit(x: number, z: number) {
  return z < GRAVE_PIT.zN && z > GRAVE_PIT.zS && Math.abs(x) < HALF;
}
export function graveFloor(x: number, z: number) {
  if (!inGravePit(x, z)) return 0;
  return pathDist(x, z, GRAVE_PATH) < GRAVE_PATH_HW ? 0 : PIT_Y;
}
/** 0..1 how clearly a path stone at distance d shows (lantern widens it). */
export function graveReveal(d: number, lantern: boolean, solved: boolean) {
  if (solved) return 1;
  const r = lantern ? 6.5 : 4.4;
  return Math.max(0, Math.min(1, (r - d) / 2.2));
}

// ---------------------------------------------------------------------------------------------------------------
// BLUE LAKE: the Tide Hall. A flooded basin fills the chamber. Strike a tide crystal and the water drains or
// fills. Drain it, walk down the steps, stand on the round raft by the far bank, strike the crystal on the post
// beside it: the water comes back up and floats you (raft and all) up to the far bank.
// ---------------------------------------------------------------------------------------------------------------
export const BASIN = { zN: -129, zS: -152, bed: -1.5 };
export const WATER_HIGH = -0.12;
export const WATER_LOW = -1.46;
/** Ramp down into the basin on the north side, on the middle line. */
export const RAMP = { hw: 2.4, z0: -129, z1: -133.5 };
export const RAFT = { x: 9, z: -150.25, r: 1.85 };
export const CRYSTAL_N = { x: -6, z: -127.2 };
export const CRYSTAL_RAFT = { x: 9, z: -146.4 };
export const LAKE_POSTS: Pt[] = [CRYSTAL_RAFT, { x: -14, z: -140 }, { x: 16, z: -136 }, { x: -2, z: -146 }];
export const POST_R = 0.62;

export function inBasin(x: number, z: number) {
  return z < BASIN.zN && z > BASIN.zS && Math.abs(x) < HALF;
}
export function onRaft(x: number, z: number) {
  return Math.hypot(x - RAFT.x, z - RAFT.z) < RAFT.r;
}
export function raftTop(water: number) {
  return Math.max(BASIN.bed + 0.24, water + 0.1);
}
/** Floor of the Tide Hall at (x, z) for the current water height. */
export function lakeFloor(x: number, z: number, water: number) {
  if (!inBasin(x, z)) return 0;
  if (onRaft(x, z)) return raftTop(water);
  if (Math.abs(x) < RAMP.hw && z > RAMP.z1) return BASIN.bed * ((RAMP.z0 - z) / (RAMP.z0 - RAMP.z1));
  return BASIN.bed;
}
/** Water too deep to wade at this floor height (no swimming in the temple's iron boots). */
export function tooDeep(water: number, floor: number) {
  return water - floor > 0.75;
}
/** Water moves toward its target at this speed (m/s). */
export const TIDE_SPEED = 0.55;
export function stepWater(water: number, target: number, dt: number) {
  const d = target - water;
  const s = TIDE_SPEED * dt;
  return Math.abs(d) <= s ? target : water + Math.sign(d) * s;
}

// ---------------------------------------------------------------------------------------------------------------
// Shared runtime (one temple at a time). Reset on mount by templeSigArt.
// ---------------------------------------------------------------------------------------------------------------
export const sig = {
  world: "" as string,
  solved: false,
  water: WATER_HIGH,
  waterTarget: WATER_HIGH,
  wasOnRaft: false,
  hitLatch: new Set<string>(),
  falls: 0,
  /** Ice under the hero this frame (dungeonTraps.onIce reads it). */
  ice: false,
  /** Extra floor sink this frame (dungeonTraps.trapSink adds it). */
  sink: 0,
};
export function resetSig(world: string, solved: boolean) {
  sig.world = world;
  sig.solved = solved;
  sig.water = solved && world === "lake" ? WATER_HIGH : WATER_HIGH;
  sig.waterTarget = sig.water;
  sig.wasOnRaft = false;
  sig.hitLatch.clear();
  sig.falls = 0;
  sig.ice = false;
  sig.sink = 0;
}

/** Floor height of the signature room for this temple (0 = the plain temple floor). */
export function sigFloor(world: string, x: number, z: number): number {
  if (!inZone(x, z, 0.5)) return 0;
  if (world === "grave") return graveFloor(x, z);
  if (world === "lake") return lakeFloor(x, z, sig.water);
  return 0;
}

export type SigWall = { x: number; z: number; w: number; d: number };
/** The chamber's own side walls: |x| from HALF to the hall's outer wall, the whole zone long. */
export const SIDE_WALLS: SigWall[] = [-1, 1].map((s) => ({ x: s * (HALF + 12.4), z: (ZN + ZS) / 2, w: 24.6, d: ZN - ZS + 3 }));

/** Solid pieces of the signature room right now (walls that come and go with the puzzle included). */
export function sigWalls(world: string): SigWall[] {
  if (!isSigWorld(world)) return [];
  const out: SigWall[] = [...SIDE_WALLS];
  if (world === "lake") {
    for (const p of LAKE_POSTS) out.push({ x: p.x, z: p.z, w: POST_R * 2, d: POST_R * 2 });
    out.push({ x: CRYSTAL_N.x, z: CRYSTAL_N.z, w: 1.1, d: 1.1 });
    // Deep water: both banks get an edge you can't walk off (except onto the raft on the far bank). Coming up out
    // of the drained basin, the far bank is a 1.5 m step: a wall by itself.
    if (tooDeep(sig.water, BASIN.bed)) {
      out.push({ x: 0, z: BASIN.zN + 0.1, w: HALF * 2, d: 0.6 });
      const a = RAFT.x - RAFT.r + 0.2;
      const b = RAFT.x + RAFT.r - 0.2;
      out.push({ x: (-HALF + a) / 2, z: BASIN.zS - 0.1, w: a + HALF, d: 0.6 });
      out.push({ x: (b + HALF) / 2, z: BASIN.zS - 0.1, w: HALF - b, d: 0.6 });
    }
  }
  return out;
}

/** On the raft in deep water: stay on it (it's the only floor). Returns the clamped spot, or null. */
export function sigClampRaft(world: string, x: number, z: number): Pt | null {
  if (world !== "lake" || !sig.wasOnRaft || !tooDeep(sig.water, BASIN.bed)) return null;
  if (!inBasin(x, z) || onRaft(x, z)) return null;
  const dx = x - RAFT.x;
  const dz = z - RAFT.z;
  const d = Math.hypot(dx, dz) || 1;
  const r = RAFT.r - 0.08;
  return { x: RAFT.x + (dx / d) * r, z: RAFT.z + (dz / d) * r };
}

/** Atmosphere while the hero stands in the signature room (WorldCanvas multiplies its fog by these). */
export const SIG_ATMOS: Partial<Record<SigWorld, { near: number; far: number; tint: string; k: number }>> = {
  grave: { near: 0.35, far: 0.42, tint: "#0a0a18", k: 0.85 },
  lake: { near: 0.8, far: 0.85, tint: "#0c4a66", k: 0.5 },
};
/** Live blend written by templeSigArt each frame; WorldCanvas reads it after it sets its own fog. */
export const sigAtmos = { near: 1, far: 1, tint: "#000000", k: 0 };

/** Holes cut in the temple floor plane for the signature room (pits and basins), like the Reed Crypt's pools. */
export function sigHoles(world: string): { x: number; z: number; hx: number; hz: number }[] {
  if (world === "grave") return [{ x: 0, z: (GRAVE_PIT.zN + GRAVE_PIT.zS) / 2, hx: HALF, hz: (GRAVE_PIT.zN - GRAVE_PIT.zS) / 2 }];
  if (world === "lake") return [{ x: 0, z: (BASIN.zN + BASIN.zS) / 2, hx: HALF, hz: (BASIN.zN - BASIN.zS) / 2 }];
  return [];
}
