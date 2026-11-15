/**
 * Run 225: lake lever behind the village-pond waterfall.
 * New flags only. Positions stay in sync with field.ts POND / POND_FALL
 * and valeFeel's hidden grotto. Far Tower / hero mesh not touched.
 */
export const DRAIN_QUEST = "lakeDrained";
export const DRAIN_CINE_QUEST = "lakeDrainCine";
export const DRAIN_MAX = 3.72;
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
export const LEVER_AT = { x: GROTTO_AT.x, z: GROTTO_AT.z - 0.75 };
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
