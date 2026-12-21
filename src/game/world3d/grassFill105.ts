// NUM-105 follow-up (Kal, Dec 21 t1784u): "more grass like every place thats not rocky". Kept apart from
// grassFoliage105.ts (which imports lush/grid) so lush/grid can use it without an import cycle. No three.js.
import { landW } from "./lands";
import { ISLAND_ON, coreKeep, islandLush, regionBare } from "./island/islandShape";
/** Grass fill on non-rocky dirt patches (1 = full meadow). */
export const DIRT_FILL = 0.95;
/**
 * Ground below this slope grows grass even where the old noise layer tagged it "rock". The gentle brown hills in the
 * browser world (wild-land hills, e.g. the village hill left of the path and the hill at (120, -260)) measure
 * ~0.40-0.67 on the 1.5 m terrain grid, while real cliff / terrace faces measure ~0.85-1.1, so the cutoff sits
 * between them (the old 0.42 left those hills brown).
 */
export const GENTLE_SLOPE = 0.8;
/** Soft blend band just under GENTLE_SLOPE so the grass edge on a rising slope is not a hard line. */
const GENTLE_BAND = 0.15;

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));

/** 1 on gentle ground (slope <= 0.65), 0 on steep ground / cliffs (slope >= 0.8). */
export function gentle105(slope: number) {
  const t = clamp01((slope - (GENTLE_SLOPE - GENTLE_BAND)) / GENTLE_BAND);
  return 1 - t * t * (3 - 2 * t);
}

/**
 * How much of the old "rock" tag is treated as real rock here: all of it on steep ground, and on gentle ground only
 * the share that belongs to snow / desert / mountain / high island rock / beaches (`keep`, 0..1).
 */
export function rockKeep105(slope: number, keep: number) {
  const g = gentle105(slope);
  const k = clamp01(keep);
  return 1 - g * (1 - k);
}

/**
 * Kal t1784u "more grass like every place thats not rocky": the grass multiplier from groundPatch, with brown earth
 * patches on non-rocky ground filled back in. Brook / big-lake banks keep their wet mud. On gentle ground the old
 * noise "rock" tag no longer keeps the grass off (gentle brown hills turn lush), unless `keep` says the spot is
 * snow, desert, mountain, high rock or beach; steep slopes and cliffs (slope >= 0.8) stay bare rock.
 * `orig` is groundPatch(...).grass (unchanged for terrain colours and pebbles).
 */
export function grassFill105(orig: number, rock: number, bank: number, slope = 1, keep = 1) {
  if (bank > 0.01) return orig;
  const k = clamp01(keep);
  const rocky = clamp01(rock) * rockKeep105(slope, k);
  const filled = Math.max(orig, DIRT_FILL * (1 - rocky));
  // Snow / desert / mountain land keep their authored ground: no extra fill there.
  return orig + (filled - orig) * (1 - k);
}

/**
 * 0..1 - places whose gentle ground must stay as authored even if tagged rock: snow and desert lands, the mountain
 * land, and (outside the kept core) island snow / desert / volcano, beaches, badlands and high rock.
 */
export function keepBare105(x: number, z: number, y: number) {
  let k = Math.max(landW(x, z, "snow"), landW(x, z, "desert"), landW(x, z, "mount"));
  if (ISLAND_ON) {
    k = Math.max(k, regionBare(x, z));
    if (coreKeep(x, z) < 1) k = Math.max(k, 1 - islandLush(x, z, y));
  }
  return clamp01(k);
}

/**
 * Water / river / pond / creek / brook / lake banks keep their wet mud and pebbles. Callers pass the bank amounts
 * they already compute.
 */
export function bank105(brook: number, lake: number, pond: number, river: number, water: number, creek: number) {
  return Math.max(brook, lake, pond > 0.02 ? pond : 0, river > 0.05 ? river : 0, water > 0.05 ? water : 0, creek > 0.03 ? creek : 0);
}
