/**
 * Run 214 DARK_WOODS (Payton): constants for the south-west Field woods, north of the pond.
 * Pure data — unit tests import this file, not the scene.
 */
export const WOODS_AT = { x: -108, z: -152 };
export const WOODS_R = 38;
/** Stay a little inside the Field ring (center 0,-8, r 200). */
export const RING_R = 198;

export const HOUSE_AT = { x: -130, z: -155 };
export const MOSSBEARD_AT = { x: -128, z: -156 };
export const CAVE_AT = { x: -125, z: -140 };
export const FISH_AT = { x: -105, z: -164.6 };
export const TREE_AT = { x: -90, z: -145 };
export const RUINS_AT = { x: -118, z: -138 };
export const JAR_AT = { x: -129.4, z: -157.2 };
export const POTIONS_AT = { x: -126.6, z: -157.6 };

export const POTION_COST = { red: 20, blue: 25, green: 25 } as const;
export const POTION_MS = 18000;
export const FIREFLY_QUEST = "mossFireflies";
export const HEART_ID = "woods-ruins";
export const MAP_ID = "woods-tower-map";

export const WOODS_MOSSBEARD_HELLO = "Ah, I've been expecting you!";

export function inRing(x: number, z: number, r = RING_R): boolean {
  return Math.hypot(x, z + 8) <= r;
}

export function inWoods(x: number, z: number, pad = 0): boolean {
  return inRing(x, z) && Math.hypot(x - WOODS_AT.x, z - WOODS_AT.z) <= WOODS_R + pad;
}

export const FOX_HOMES: { x: number; z: number; hideX: number; hideZ: number }[] = [
  { x: -118, z: -134, hideX: -122, hideZ: -138 },
  { x: -116, z: -162, hideX: -120, hideZ: -164 },
];

export const SQUIRREL_HOMES: { x: number; z: number }[] = [
  { x: -100, z: -148 },
  { x: -114, z: -146 },
  { x: -108, z: -136 },
];

export const OWL_PERCHES: { x: number; z: number; y: number }[] = [
  { x: -98, z: -150, y: 6.4 },
  { x: -120, z: -148, y: 7.1 },
];
