// Flag off: the cave mouth stays by Oakstead at MOUTH_HOME, and the interior stays at CAVE_AT.
// Flag on (Run 289): a second mouth sits just past the NW ridge cut, facing the gap. Walking
// into either mouth still fades into the cave (a true interior). The Field mouth is left in place.
import { ISLAND_ON } from "./island/islandShape";

export type CaveMouth = { x: number; z: number; yaw: number };

/** Original Field mouth, south of Oakstead. Local -z is into the throat. */
export const MOUTH_HOME: CaveMouth = { x: -86, z: -16, yaw: 0 };

/**
 * Island mouth: 14 m past the NW lip (hub "nw", a=2.3), opening facing the cut.
 * yaw turns local -z (into the throat) along the outward ridge normal.
 */
export const ISLE_MOUTH: CaveMouth = {
  x: -142.6,
  z: 151.6,
  yaw: Math.atan2(-Math.cos(2.3), -Math.sin(2.3)),
};

/** Level terrace under the island crag so the throat sits on even ground (~8 m). */
export const ISLE_MOUTH_FLOOR = 8;

export function caveMouths(): CaveMouth[] {
  return ISLAND_ON ? [MOUTH_HOME, ISLE_MOUTH] : [MOUTH_HOME];
}

/** Local (lx, lz) on a mouth -> world. Matches a Y-rotation of `yaw` on the mouth group. */
export function mouthWorld(m: CaveMouth, lx: number, lz: number) {
  const c = Math.cos(m.yaw),
    s = Math.sin(m.yaw);
  return { x: m.x + lx * c + lz * s, z: m.z - lx * s + lz * c };
}

export function mouthLocal(m: CaveMouth, x: number, z: number) {
  const dx = x - m.x,
    dz = z - m.z;
  const c = Math.cos(m.yaw),
    s = Math.sin(m.yaw);
  return { x: dx * c - dz * s, z: dx * s + dz * c };
}

export function inIsleMouthZone(x: number, z: number) {
  return ISLAND_ON && Math.hypot(x - ISLE_MOUTH.x, z - ISLE_MOUTH.z) < 22;
}

/** Run 289 (flag): dirt path from the NW cut to the island mouth. */
export const ISLE_OLDROOT_PATH: readonly (readonly [number, number])[] = [
  [-128.2, 135.5],
  [-133.2, 141.1],
  [-142.6, 151.6],
];
export const ISLE_OLDROOT_PATH_HALF = 2.3;
