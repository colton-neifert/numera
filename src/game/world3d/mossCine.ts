/**
 * Run 219: Mossbeard's first-talk cutscene helpers (pure data, safe for unit tests).
 * New played-once quest flag, so old saves that already met him still see it once.
 */
/** Kept here (not imported from darkWoodsData) so unit tests can load this file without the woods module graph. */
export const MOSS_HOUSE = { x: -130, z: -155 };
export const MOSS_AT = { x: -128, z: -156 };
export const MOSS_LINE = "Ah, I've been expecting you!";

export const MOSS_QUEST = "mossbeardMeet";
/** Same yaw as the mushroom house / Mossbeard's facing. */
export const MOSS_YAW = 0.7;

export const MOSS_TIMING = {
  canSkipAfter: 0.4,
  bubble: 0.25,
  end: 5.2,
} as const;

export function canSkipMoss(t: number): boolean {
  return t > MOSS_TIMING.canSkipAfter;
}

/** Camera in front of the glowing door, framing the beard, purple starry robe, wizard hat, and sleepy owl. */
export function mossCam(ground: number) {
  const yaw = MOSS_YAW;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const rx = Math.cos(yaw), rz = -Math.sin(yaw);
  return {
    x: MOSS_HOUSE.x + fx * 8.2 + rx * 2.35,
    y: ground + 2.05,
    z: MOSS_HOUSE.z + fz * 8.2 + rz * 2.35,
    lx: MOSS_HOUSE.x + fx * 0.35 + rx * 1.85,
    ly: ground + 2.72,
    lz: MOSS_HOUSE.z + fz * 0.35 + rz * 1.85,
  };
}

export function mossPark(ground: number) {
  const yaw = MOSS_YAW;
  const fx = Math.sin(yaw), fz = Math.cos(yaw);
  const rx = Math.cos(yaw), rz = -Math.sin(yaw);
  return {
    x: MOSS_HOUSE.x + fx * 8.4 + rx * 1.6,
    y: ground,
    z: MOSS_HOUSE.z + fz * 8.4 + rz * 1.6,
  };
}
