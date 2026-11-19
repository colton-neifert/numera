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
export type SigWall = { x: number; z: number; w: number; d: number };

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
export function graveReveal(d: number, lantern: boolean, solved: boolean, goggles = false) {
  if (solved) return 1;
  // Run 254: the Dark Goggles (Night Grave's tool) show the stones much further out (goggles.ts revealRadius).
  const r = goggles ? 9.5 : lantern ? 6.5 : 4.4;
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
// WASTE: the Hall of Sinking Sand. A sand pit fills the chamber. Round stone pads make a zig-zag. Off the pads the
// sand drags you down (sig.sink). Strike the sun gong on the near bank and the sand hardens for a few seconds.
// ---------------------------------------------------------------------------------------------------------------
export const WASTE_PIT = { zN: -128, zS: -154 };
export const WASTE_PADS: { x: number; z: number; r: number }[] = [
  { x: 0, z: -129.5, r: 2.1 },
  { x: -11, z: -134, r: 2.0 },
  { x: 10, z: -138.5, r: 2.0 },
  { x: -8, z: -143, r: 2.0 },
  { x: 12, z: -147.5, r: 2.0 },
  { x: 0, z: -152, r: 2.2 },
];
export const WASTE_GONG = { x: 8, z: -127.0 };
export const WASTE_HARD_T = 7;
export function inWastePit(x: number, z: number) {
  return z < WASTE_PIT.zN && z > WASTE_PIT.zS && Math.abs(x) < HALF;
}
export function onWastePad(x: number, z: number) {
  return WASTE_PADS.some((p) => Math.hypot(x - p.x, z - p.z) < p.r);
}
export function wasteFloor(x: number, z: number, hard: boolean) {
  if (!inWastePit(x, z)) return 0;
  if (hard || onWastePad(x, z)) return 0;
  return -0.35;
}

// ---------------------------------------------------------------------------------------------------------------
// FEN: the Reed Gate Causeway. A wooden boardwalk down the middle; three reed gates bar the way. Strike each
// bloom crystal to drop its gate. Side channels are shallow glass-water (decorative sink, no fall).
// ---------------------------------------------------------------------------------------------------------------
export const FEN_GATES = [-133.5, -142.0, -150.5];
export const FEN_BLOOMS: Pt[] = [
  { x: -14, z: -130.5 },
  { x: 15, z: -139.0 },
  { x: -13, z: -147.5 },
];
export const FEN_WALK_HW = 3.1;
export function fenGateOpen(i: number, mask: number, solved: boolean) {
  return solved || ((mask >> i) & 1) === 1;
}
export function fenFloor(x: number, z: number) {
  if (!inZone(x, z)) return 0;
  if (Math.abs(x) <= FEN_WALK_HW) return 0;
  // side channels: shallow glass water bed
  if (z < -128 && z > -154) return -0.55;
  return 0;
}

// ---------------------------------------------------------------------------------------------------------------
// SPIRE: the Frost Lattice. Warm stone beams cross a cracked ice sheet. On the beams you walk; off them you slide
// (sig.ice). Step into a crack and you fall.
// ---------------------------------------------------------------------------------------------------------------
export const SPIRE_CRACKS: { x: number; z: number; hx: number; hz: number }[] = [
  { x: -10, z: -132, hx: 5.5, hz: 1.6 },
  { x: 11, z: -137, hx: 6.0, hz: 1.6 },
  { x: -8, z: -142, hx: 5.0, hz: 1.6 },
  { x: 9, z: -147, hx: 6.5, hz: 1.6 },
  { x: -6, z: -151.5, hx: 4.5, hz: 1.4 },
];
/** Warm (non-ice) beam segments as fat path corridors. */
export const SPIRE_WARM: Pt[] = [
  { x: 0, z: -126 },
  { x: 0, z: -130 },
  { x: -14, z: -130 },
  { x: -14, z: -135 },
  { x: 14, z: -135 },
  { x: 14, z: -140 },
  { x: -12, z: -140 },
  { x: -12, z: -145 },
  { x: 12, z: -145 },
  { x: 12, z: -150 },
  { x: 0, z: -150 },
  { x: 0, z: -156 },
];
export const SPIRE_WARM_HW = 1.55;
export function inSpireCrack(x: number, z: number) {
  return SPIRE_CRACKS.some((c) => Math.abs(x - c.x) < c.hx && Math.abs(z - c.z) < c.hz);
}
export function onSpireWarm(x: number, z: number) {
  return pathDist(x, z, SPIRE_WARM) < SPIRE_WARM_HW;
}
export function spireFloor(x: number, z: number) {
  if (!inZone(x, z, 0.2)) return 0;
  if (inSpireCrack(x, z) && !onSpireWarm(x, z)) return PIT_Y;
  return 0;
}

// ---------------------------------------------------------------------------------------------------------------
// HOLLOW: the Ember Gate. Three flame curtains bar the ash hall. Strike the ember crystals in order (near → far)
// to quench each curtain. Lava gutters run beside the stepping stones.
// ---------------------------------------------------------------------------------------------------------------
export const HOLLOW_GATES = [-134.0, -143.0, -151.0];
export const HOLLOW_EMBERS: Pt[] = [
  { x: 12, z: -128.5 },
  { x: -14, z: -138.0 },
  { x: 13, z: -147.0 },
];
export const HOLLOW_STONES: { x: number; z: number; r: number }[] = [
  { x: 0, z: -128, r: 2.4 },
  { x: 0, z: -131, r: 1.8 },
  { x: -6, z: -136, r: 1.9 },
  { x: 5, z: -140, r: 1.9 },
  { x: -5, z: -145, r: 1.9 },
  { x: 4, z: -149, r: 1.9 },
  { x: 0, z: -153.5, r: 2.4 },
];
export const HOLLOW_LAVA = { zN: -129, zS: -153 };
export function hollowGateOpen(i: number, step: number, solved: boolean) {
  return solved || step > i;
}
export function onHollowStone(x: number, z: number) {
  return HOLLOW_STONES.some((p) => Math.hypot(x - p.x, z - p.z) < p.r);
}
export function inHollowLava(x: number, z: number) {
  return z < HOLLOW_LAVA.zN && z > HOLLOW_LAVA.zS && Math.abs(x) < HALF && !onHollowStone(x, z);
}
export function hollowFloor(x: number, z: number) {
  if (!inZone(x, z, 0.2)) return 0;
  if (inHollowLava(x, z)) return PIT_Y;
  return 0;
}

// ---------------------------------------------------------------------------------------------------------------
// VAULT: the Drawbridge Vault. A coin-lined chasm splits the hall. Strike the chain crystal to drop the oak
// drawbridge; once down it stays down.
// ---------------------------------------------------------------------------------------------------------------
export const VAULT_CHASM = { zN: -131, zS: -151 };
export const VAULT_BRIDGE_HW = 2.35;
export const VAULT_CHAIN = { x: -11, z: -127.4 };
export function inVaultChasm(x: number, z: number) {
  return z < VAULT_CHASM.zN && z > VAULT_CHASM.zS && Math.abs(x) < HALF;
}
export function onVaultBridge(x: number, z: number) {
  return Math.abs(x) < VAULT_BRIDGE_HW;
}
export function vaultFloor(x: number, z: number, bridge: boolean) {
  if (!inVaultChasm(x, z)) return 0;
  if (bridge && onVaultBridge(x, z)) return 0;
  return PIT_Y;
}

// ---------------------------------------------------------------------------------------------------------------
// ECHO: the Silent Choir. Three bells hang in the hall. Strike them in the order the wall lamps show (middle,
// right, left). A sound-barrier wall blocks mid-hall until the choir is right.
// ---------------------------------------------------------------------------------------------------------------
export const ECHO_BELLS: Pt[] = [
  { x: -12, z: -130 },
  { x: 0, z: -130 },
  { x: 12, z: -130 },
];
/** Indices into ECHO_BELLS. */
export const ECHO_ORDER = [1, 2, 0];
export const ECHO_BARRIER_Z = -140.5;
export function echoBarrierUp(step: number, solved: boolean) {
  return !(solved || step >= ECHO_ORDER.length);
}

// ---------------------------------------------------------------------------------------------------------------
// RIDGE: the Gale Pass. Crosswinds howl through open spans. Walk the lee of the windbreak pillars, or strike a
// weathervane to flip the gale the other way. Get blown past the side rails and the gale flings you back to the door.
// ---------------------------------------------------------------------------------------------------------------
export const RIDGE_VANES: Pt[] = [
  { x: -16, z: -132 },
  { x: 16, z: -144 },
];
/** Pillar centers that cast a calm lee (half-width of calm). */
export const RIDGE_COVER: { x: number; z: number; r: number }[] = [
  { x: -8, z: -130, r: 2.8 },
  { x: 8, z: -136, r: 2.8 },
  { x: -8, z: -142, r: 2.8 },
  { x: 8, z: -148, r: 2.8 },
  { x: 0, z: -153, r: 3.2 },
];
export const RIDGE_RAIL = 18.5;
export function inRidgeCover(x: number, z: number) {
  return RIDGE_COVER.some((c) => Math.hypot(x - c.x, z - c.z) < c.r);
}
/** Open wind span (not near north/south lips). */
export function inRidgeGale(x: number, z: number) {
  return z < -128 && z > -154 && Math.abs(x) < HALF && !inRidgeCover(x, z);
}

// ---------------------------------------------------------------------------------------------------------------
// GROVE: the Living Root Hall. An S-curve of living roots walls the path. Two glowing buds seal the bends —
// slash each bud to retract its root plug.
// ---------------------------------------------------------------------------------------------------------------
export const GROVE_BUDS: Pt[] = [
  { x: -10, z: -135.5 },
  { x: 11, z: -145.5 },
];
/** Root wall plugs: index matches bud. Cleared when that bit is set in mask. */
export const GROVE_PLUGS: SigWall[] = [
  { x: -6, z: -135.5, w: 14, d: 1.4 },
  { x: 6, z: -145.5, w: 14, d: 1.4 },
];
/** Permanent S-curve root walls (always solid). */
export const GROVE_ROOTS: SigWall[] = [
  { x: 10, z: -130, w: 18, d: 1.6 },
  { x: -10, z: -140.5, w: 18, d: 1.6 },
  { x: 10, z: -150.5, w: 18, d: 1.6 },
];
export function grovePlugOpen(i: number, mask: number, solved: boolean) {
  return solved || ((mask >> i) & 1) === 1;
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
  /** Sequence progress (hollow embers, echo bells). */
  step: 0,
  /** Bitmask of opened fen gates / grove plugs. */
  mask: 0,
  /** Countdown (waste sand-hard, etc.). */
  timer: 0,
  /** Ridge gale sign: +1 pushes +x, -1 pushes -x. */
  wind: 1,
  /** Vault drawbridge down. */
  bridge: false,
};
export function resetSig(world: string, solved: boolean) {
  sig.world = world;
  sig.solved = solved;
  sig.water = WATER_HIGH;
  sig.waterTarget = sig.water;
  sig.wasOnRaft = false;
  sig.hitLatch.clear();
  sig.falls = 0;
  sig.ice = false;
  sig.sink = 0;
  sig.step = solved ? 99 : 0;
  sig.mask = solved ? 0xffff : 0;
  sig.timer = 0;
  sig.wind = 1;
  sig.bridge = solved && world === "vault" ? true : solved ? true : false;
  if (world === "vault") sig.bridge = solved;
}

/** Floor height of the signature room for this temple (0 = the plain temple floor). */
export function sigFloor(world: string, x: number, z: number): number {
  if (!inZone(x, z, 0.5)) return 0;
  if (world === "grave") return graveFloor(x, z);
  if (world === "lake") return lakeFloor(x, z, sig.water);
  if (world === "waste") return wasteFloor(x, z, sig.timer > 0 || sig.solved);
  if (world === "fen") return fenFloor(x, z);
  if (world === "spire") return spireFloor(x, z);
  if (world === "hollow") return hollowFloor(x, z);
  if (world === "vault") return vaultFloor(x, z, sig.bridge || sig.solved);
  return 0;
}

/** The chamber's own side walls: |x| from HALF to the hall's outer wall, the whole zone long. */
export const SIDE_WALLS: SigWall[] = [-1, 1].map((s) => ({ x: s * (HALF + 12.4), z: (ZN + ZS) / 2, w: 24.6, d: ZN - ZS + 3 }));

/** Solid pieces of the signature room right now (walls that come and go with the puzzle included). */
export function sigWalls(world: string): SigWall[] {
  if (!isSigWorld(world)) return [];
  const out: SigWall[] = [...SIDE_WALLS];
  if (world === "lake") {
    for (const p of LAKE_POSTS) out.push({ x: p.x, z: p.z, w: POST_R * 2, d: POST_R * 2 });
    out.push({ x: CRYSTAL_N.x, z: CRYSTAL_N.z, w: 1.1, d: 1.1 });
    if (tooDeep(sig.water, BASIN.bed)) {
      out.push({ x: 0, z: BASIN.zN + 0.1, w: HALF * 2, d: 0.6 });
      const a = RAFT.x - RAFT.r + 0.2;
      const b = RAFT.x + RAFT.r - 0.2;
      out.push({ x: (-HALF + a) / 2, z: BASIN.zS - 0.1, w: a + HALF, d: 0.6 });
      out.push({ x: (b + HALF) / 2, z: BASIN.zS - 0.1, w: HALF - b, d: 0.6 });
    }
  }
  if (world === "fen") {
    FEN_GATES.forEach((z, i) => {
      if (!fenGateOpen(i, sig.mask, sig.solved)) out.push({ x: 0, z, w: FEN_WALK_HW * 2 + 0.4, d: 1.2 });
    });
    for (const b of FEN_BLOOMS) out.push({ x: b.x, z: b.z, w: 1.0, d: 1.0 });
  }
  if (world === "hollow") {
    HOLLOW_GATES.forEach((z, i) => {
      if (!hollowGateOpen(i, sig.step, sig.solved)) out.push({ x: 0, z, w: 10, d: 1.0 });
    });
    for (const e of HOLLOW_EMBERS) out.push({ x: e.x, z: e.z, w: 1.0, d: 1.0 });
  }
  if (world === "vault") {
    out.push({ x: VAULT_CHAIN.x, z: VAULT_CHAIN.z, w: 1.2, d: 1.2 });
  }
  if (world === "echo") {
    if (echoBarrierUp(sig.step, sig.solved)) out.push({ x: 0, z: ECHO_BARRIER_Z, w: HALF * 2 - 2, d: 1.4 });
    for (const b of ECHO_BELLS) out.push({ x: b.x, z: b.z, w: 1.1, d: 1.1 });
  }
  if (world === "ridge") {
    for (const c of RIDGE_COVER) out.push({ x: c.x, z: c.z, w: 2.2, d: 2.2 });
    for (const v of RIDGE_VANES) out.push({ x: v.x, z: v.z, w: 1.0, d: 1.0 });
  }
  if (world === "grove") {
    out.push(...GROVE_ROOTS);
    GROVE_PLUGS.forEach((p, i) => {
      if (!grovePlugOpen(i, sig.mask, sig.solved)) out.push(p);
    });
  }
  if (world === "waste") {
    out.push({ x: WASTE_GONG.x, z: WASTE_GONG.z, w: 1.4, d: 1.4 });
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
  waste: { near: 0.7, far: 0.78, tint: "#6a4018", k: 0.55 },
  fen: { near: 0.75, far: 0.82, tint: "#1a4030", k: 0.45 },
  spire: { near: 0.75, far: 0.85, tint: "#a8c8e0", k: 0.35 },
  hollow: { near: 0.75, far: 0.85, tint: "#4a1808", k: 0.4 },
  vault: { near: 0.65, far: 0.75, tint: "#2a1838", k: 0.55 },
  echo: { near: 0.7, far: 0.8, tint: "#2a1840", k: 0.45 },
  ridge: { near: 0.7, far: 0.8, tint: "#607888", k: 0.4 },
  grove: { near: 0.75, far: 0.85, tint: "#1a3018", k: 0.45 },
};
/** Live blend written by templeSigArt each frame; WorldCanvas reads it after it sets its own fog. */
export const sigAtmos = { near: 1, far: 1, tint: "#000000", k: 0 };

/** Holes cut in the temple floor plane for the signature room (pits and basins), like the Reed Crypt's pools. */
export function sigHoles(world: string): { x: number; z: number; hx: number; hz: number }[] {
  if (world === "grave") return [{ x: 0, z: (GRAVE_PIT.zN + GRAVE_PIT.zS) / 2, hx: HALF, hz: (GRAVE_PIT.zN - GRAVE_PIT.zS) / 2 }];
  if (world === "lake") return [{ x: 0, z: (BASIN.zN + BASIN.zS) / 2, hx: HALF, hz: (BASIN.zN - BASIN.zS) / 2 }];
  if (world === "waste") return [{ x: 0, z: (WASTE_PIT.zN + WASTE_PIT.zS) / 2, hx: HALF, hz: (WASTE_PIT.zN - WASTE_PIT.zS) / 2 }];
  if (world === "spire") return SPIRE_CRACKS.map((c) => ({ x: c.x, z: c.z, hx: c.hx, hz: c.hz }));
  if (world === "hollow") return [{ x: 0, z: (HOLLOW_LAVA.zN + HOLLOW_LAVA.zS) / 2, hx: HALF, hz: (HOLLOW_LAVA.zN - HOLLOW_LAVA.zS) / 2 }];
  if (world === "vault") return [{ x: 0, z: (VAULT_CHASM.zN + VAULT_CHASM.zS) / 2, hx: HALF, hz: (VAULT_CHASM.zN - VAULT_CHASM.zS) / 2 }];
  if (world === "fen") {
    // side channels only
    return [
      { x: -(FEN_WALK_HW + HALF) / 2, z: -141, hx: (HALF - FEN_WALK_HW) / 2, hz: 13 },
      { x: (FEN_WALK_HW + HALF) / 2, z: -141, hx: (HALF - FEN_WALK_HW) / 2, hz: 13 },
    ];
  }
  return [];
}
