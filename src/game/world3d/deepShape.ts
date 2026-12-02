// Run 156 DEEPWOOD: two enclosed forest glades (realm "deepwood") far off the map, reached by a hollow log from the
// home wood. Flat mossy floor.
// Island Plan Phase 3 (flag): the same glades sit just south of The Hollow cut, on the surface (no fade).
import { ISLAND_ON } from "./island/islandShape";

export const DEEP_FLOOR = 5;

/** Flag-off realm, far off the map. */
export const DEEP_HOME_GLADES = [
  { id: "moss", name: "Mossy Hollow", x: 6000, z: 6000, r: 17 },
  { id: "owl", name: "Owl Glade", x: 6000, z: 6100, r: 15 },
] as const;

/**
 * Island Plan Phase 3: just south of The Hollow cut (~42, -193), west of the vale river (~x 70–85).
 * Owl Glade is further south, still west of the river. A short walk from the cut reaches the north gap of Mossy Hollow.
 */
export const ISLE_GLADES = [
  { id: "moss", name: "Mossy Hollow", x: 45, z: -225, r: 17 },
  { id: "owl", name: "Owl Glade", x: 40, z: -278, r: 15 },
] as const;

export const GLADES = ISLAND_ON ? ISLE_GLADES : DEEP_HOME_GLADES;

export function isleInDeepZone(x: number, z: number) {
  for (const g of ISLE_GLADES) {
    if (Math.hypot(x - g.x, z - g.z) < g.r + 8) return true;
  }
  return false;
}

export function inDeepZone(x: number, z: number) {
  if (ISLAND_ON) return isleInDeepZone(x, z);
  return Math.abs(x - 6000) < 45 && z > 5955 && z < 6145;
}

/** Packed dirt from The Hollow cut to the north gap of Mossy Hollow. */
export const ISLE_DEEP_PATH: readonly (readonly [number, number])[] = [
  [40, -185],
  [42, -193],
  [44, -205],
  [45, -214],
];
export const ISLE_DEEP_PATH_HALF = 2.3;

/** 0..1: inside an island glade, feathered at the rim. */
export function isleDeepCover(x: number, z: number) {
  let best = 0;
  for (const g of ISLE_GLADES) {
    const d = Math.hypot(x - g.x, z - g.z);
    const u = 1 - d / (g.r + 4);
    if (u > best) best = u;
  }
  if (best <= 0) return 0;
  return best * best * (3 - 2 * best);
}

/**
 * Walk on the visual moss disc: full flatten inside each island glade, feathered
 * across a short rim so the slope under the disc cannot bury the hero (or the
 * root-mouth arch, veil and orb).
 */
export function isleGladeLift(
  x: number,
  z: number,
  naturalY: number,
  discAt: (gx: number, gz: number) => number,
) {
  let y = naturalY;
  for (const g of ISLE_GLADES) {
    const d = Math.hypot(x - g.x, z - g.z);
    const inner = g.r;
    const outer = g.r + 8;
    if (d >= outer) continue;
    const discY = discAt(g.x, g.z);
    const u = d <= inner ? 1 : 1 - (d - inner) / (outer - inner);
    const s = u * u * (3 - 2 * u);
    y = y + (discY - y) * s;
  }
  return y;
}

