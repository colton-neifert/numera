/**
 * Run 502 RANCH_BOTTLES (NUM-58, Kal's plan from Dec 9): pure rules for the ranch, drink bottles, eggs and the
 * chicken swarm. No three.js / React, so node tests load it.
 *
 * - Bottles are for drinks only. Up to BOTTLE_MAX in all, counting Nana's old bottle (quests.tonic >= 1).
 *   New drink bottles: quests.drinkBottles. The drinks themselves live in the pantry as single drinks
 *   ("milk" = one drink, a bottle of milk is 2 drinks; "bottleTea" = one drink, one bottle).
 * - A rancher fills an empty bottle with milk; the tea seller fills one with tea.
 * - First bottle quest: the rancher's 4 hens got out. Throw each one back into the pen (quests.ranchHens bitmask).
 * - Sword hits on a hen: the first two lay an egg, the third makes it crow and a swarm comes.
 */

/** Oakstead green, east of the sheep paddock and south of the hill path (open grass). */
export const RANCH = { x: 84, z: -276, hw: 5.2, hd: 4.2 };
/** The gate is on the north rail (toward the hill path). */
export const RANCH_GATE = { t: 0.5, w: 2.2 };
export const RANCHER_AT = { x: 82, z: -283.2 };
export const TEA_AT = { x: 93, z: -284 };
/** Where the four runaway hens wander until they are thrown back. */
export const LOST_HENS: { x: number; z: number }[] = [
  { x: 73, z: -266 },
  { x: 96, z: -268 },
  { x: 74, z: -288 },
  { x: 97, z: -287 },
];
export const HENS_ALL = (1 << LOST_HENS.length) - 1;

/** Fence runs for the pen (drawn and made solid by village.tsx allFenceRuns). */
export function ranchFenceRuns(): { ax: number; az: number; bx: number; bz: number; gate?: { t: number; w: number } }[] {
  const { x, z, hw, hd } = RANCH;
  return [
    { ax: x - hw, az: z - hd, bx: x + hw, bz: z - hd, gate: { ...RANCH_GATE } },
    { ax: x - hw, az: z + hd, bx: x + hw, bz: z + hd },
    { ax: x - hw, az: z - hd, bx: x - hw, bz: z + hd },
    { ax: x + hw, az: z - hd, bx: x + hw, bz: z + hd },
  ];
}

/** Inside the pen rails (a hen that lands here is home). */
export function inPen(x: number, z: number, margin = 0.35): boolean {
  return Math.abs(x - RANCH.x) < RANCH.hw - margin && Math.abs(z - RANCH.z) < RANCH.hd - margin;
}

/** Keep a penned hen inside the rails. */
export function clampPen(x: number, z: number, margin = 0.7): { x: number; z: number } | null {
  const lx = RANCH.hw - margin;
  const lz = RANCH.hd - margin;
  const cx = Math.max(RANCH.x - lx, Math.min(RANCH.x + lx, x));
  const cz = Math.max(RANCH.z - lz, Math.min(RANCH.z + lz, z));
  return cx === x && cz === z ? null : { x: cx, z: cz };
}

export function hensHome(mask: number): number {
  let n = 0;
  for (let i = 0; i < LOST_HENS.length; i++) if (mask & (1 << i)) n++;
  return n;
}

// ---- bottles ------------------------------------------------------------------------------------------------
export const BOTTLE_MAX = 3;
export const MILK_DRINKS = 2;
export type Q = Record<string, number> | undefined;
export type Pantry = Partial<Record<string, number>> | undefined;

export function oldBottle(q: Q): number {
  return (q?.tonic ?? 0) >= 1 ? 1 : 0;
}
/** How many more drink bottles can still be earned. */
export function bottleRoom(q: Q): number {
  return Math.max(0, BOTTLE_MAX - oldBottle(q) - (q?.drinkBottles ?? 0));
}
export function totalBottles(q: Q): number {
  return Math.min(BOTTLE_MAX, oldBottle(q) + (q?.drinkBottles ?? 0));
}
/** Drink bottles holding something (a half bottle of milk still takes a bottle). */
export function bottlesInUse(p: Pantry): number {
  return Math.ceil((p?.milk ?? 0) / MILK_DRINKS) + (p?.bottleTea ?? 0);
}
export function emptyBottles(q: Q, p: Pantry): number {
  return Math.max(0, (q?.drinkBottles ?? 0) - bottlesInUse(p));
}
/** Fill one empty bottle. Returns the new pantry, or null when no bottle is empty. */
export function fillBottle(q: Q, p: Pantry, kind: "milk" | "tea"): Partial<Record<string, number>> | null {
  if (emptyBottles(q, p) < 1) return null;
  const out = { ...(p ?? {}) };
  if (kind === "milk") out.milk = (out.milk ?? 0) + MILK_DRINKS;
  else out.bottleTea = (out.bottleTea ?? 0) + 1;
  return out;
}

/** What a drink does: hearts (4 hp each) and a short burst of speedy feet. */
export const DRINKS = {
  milk: { hp: 8, fastS: 20 },
  bottleTea: { hp: 6, fastS: 12 },
} as const;
export type DrinkId = keyof typeof DRINKS;
export function isDrink(id: string): id is DrinkId {
  return id === "milk" || id === "bottleTea";
}
/** Speedy feet after a drink: never shortens a longer boost already running (the stew gives 5 minutes). */
export function drinkFast(left: number, id: DrinkId): number {
  return Math.max(left || 0, DRINKS[id].fastS);
}

// ---- hens, eggs and the swarm ---------------------------------------------------------------------------------
export const EGGS_PER_HEN = 2;
export type HenHit = "egg" | "crow";
/** The result of the n-th sword hit on one hen (n starts at 1). */
export function henHit(n: number): HenHit {
  return n <= EGGS_PER_HEN ? "egg" : "crow";
}

export const SWARM_MAX = 12;
export const SWARM_TIME = 10;
/** Run this far from where the swarm started and it gives up. */
export const SWARM_ESCAPE = 32;
/** A peck takes half a heart (2 hp)... */
export const SWARM_PECK_HP = 2;
/** ...at most this often for the whole swarm, so hearts go fast but not instantly. */
export const SWARM_PECK_GAP = 0.45;
/** Kid-friendly: the swarm never takes the last heart. */
export const SWARM_HP_FLOOR = 4;

export function swarmOver(t: number, distFromStart: number): boolean {
  return t >= SWARM_TIME || distFromStart > SWARM_ESCAPE;
}
/** Damage for one peck: none at or below the floor, never below it. */
export function swarmPeck(hp: number): number {
  if (hp <= SWARM_HP_FLOOR) return 0;
  return Math.min(SWARM_PECK_HP, hp - SWARM_HP_FLOOR);
}
/** Hens fly in a few at a time over the first 1.5 s (capped at SWARM_MAX). */
export function swarmCount(t: number): number {
  return Math.min(SWARM_MAX, Math.max(0, Math.ceil((t / 1.5) * SWARM_MAX)));
}
