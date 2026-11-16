/**
 * Run 225: lake lever behind the village-pond waterfall.
 * New flags only. Positions stay in sync with field.ts POND / POND_FALL
 * and valeFeel's hidden grotto. Far Tower / hero mesh not touched.
 */
export const DRAIN_QUEST = "lakeDrained";
export const DRAIN_CINE_QUEST = "lakeDrainCine";
export const DRAIN_MAX = 3.72;

/** 1 = full pour, 0 = the pond waterfall has stopped (lake drained). */
export function pondFallFlow(drainAmt: number, drainMax = DRAIN_MAX) {
  if (drainMax <= 0) return 1;
  return Math.max(0, Math.min(1, 1 - drainAmt / drainMax));
}
export const BED_DEPTH = 3.6;

export const LEVER_HINT = "A big old lever. Tap to pull it.";
export const LEVER_HINT_FILL = "Tap to push the lever back and refill the lake.";
export const DOOR_HINT = "A sealed door. It needs a secret map.";
export const DRAIN_LINE = "The lake is going down!";
export const DRAIN_TIMING = { skipAfter: 0.4, end: 5.8, water: 4.8 };

/** Keep in sync with field.ts POND / POND_FALL and valeFeel GROTTO. */
export const LAKE = { x: -104, z: -176, r: 9.4 };
export const LAKE_FALL = { x: LAKE.x - 7.4, z: LAKE.z - LAKE.r * 0.78 };
export const GROTTO_AT = { x: LAKE_FALL.x - 1.2, z: LAKE_FALL.z - 5.6 };
/** Run 228: the lever sits against the back wall so the hero stands in front of it, not on it. */
export const LEVER_AT = { x: GROTTO_AT.x + 0.55, z: GROTTO_AT.z - 1.25 };
/** Run 228: short, chunky handle that swings side to side (reads from the mouth camera). */
export const LEVER_LOOK = { handle: 0.62, knob: "#b8452e", wood: "#7a5230", brass: "#c09a48", tiltUp: 0.38, tiltDown: -0.62 };
/** Run 228: cozy nook bits. */
export const GROTTO_LOOK = { lantern: "#ffcf7a", moss: "#4f8a3e", mossDark: "#3a6a30", floor: "#5c6a4a", ceilingY: 3.05 };
export const SAFE_POND = { x: LAKE.x + 5.4, z: LAKE.z + 9.8, r: 1.7 };
export const TREASURE_DOOR = { x: LAKE.x - 1.4, z: LAKE.z - 2.0, yaw: 0.35 };
/** Restyle later: sizes and glow for the lakebed door. About twice the hero's height. */
export const DOOR_LOOK = {
  height: 3.4,
  width: 2.2,
  stone: "#6a6860",
  slab: "#4a4842",
  rune: "#7ec8ff",
  runeDim: "#3a6a88",
};
export const JUNIPER_AT = { x: LAKE.x + 4.4, z: LAKE.z + 8.15, facing: 0.15 };

export function canSkipDrain(t: number) {
  return t > DRAIN_TIMING.skipAfter;
}

export function drainProgress(t: number) {
  const u = Math.max(0, Math.min(1, t / DRAIN_TIMING.water));
  return u * u * (3 - 2 * u);
}

export function drainCam(t: number, fullY: number, surfaceY: number) {
  const u = Math.max(0, Math.min(1, t / DRAIN_TIMING.end));
  const ease = u * u * (3 - 2 * u);
  return {
    x: LAKE.x + 17.5 - 0.6 * ease,
    y: fullY + 6.2 + 6.4 * ease,
    z: LAKE.z + 7.2 - 0.4 * ease,
    lx: LAKE.x - 0.6,
    ly: surfaceY + 0.15,
    lz: LAKE.z - 0.4,
  };
}

export function drainPark() {
  return { x: LAKE_FALL.x + 2.4, z: LAKE_FALL.z + 3.2, yaw: -2.4 };
}

/**
 * Run 228: a fixed, cozy camera for the grotto behind the falls. It sits at the nook's mouth, a little high,
 * and looks in at the hero and the lever, so the follow camera never ends up inside the rock (iPad / touch safe:
 * no extra input). Returns null outside the grotto.
 */
export function grottoCam(x: number, z: number, y: number, inCave: boolean) {
  if (!inCave) return null;
  if (Math.hypot(x - GROTTO_AT.x, z - GROTTO_AT.z) > 3.2) return null;
  const sx = Math.max(-1, Math.min(1, (x - GROTTO_AT.x) / 1.7));
  return {
    x: GROTTO_AT.x + 0.85 + sx * 0.3,
    y: y + 2.45,
    z: GROTTO_AT.z + 2.35,
    lx: x * 0.4 + LEVER_AT.x * 0.6 - 0.15,
    ly: y + 0.55,
    lz: z * 0.45 + LEVER_AT.z * 0.55,
  };
}
