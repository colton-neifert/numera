/**
 * Run 330 GRASS_FIRE rules (pure, node-testable): a fire arrow landing in grass starts a burn that spreads out in a
 * ring to a bounded radius, leaves charred black stubble, then the grass slowly grows back.
 */
export type Burn = { x: number; z: number; t: number; maxR: number };

export const MAX_BURNS = 8;
/** Seconds the flame ring spends spreading out to its max radius. */
export const SPREAD_S = 7;
/** Seconds after ignition until the black patch has fully grown back. */
export const REGROW_S = 150;
export const MIN_R = 1.2;

/** Flame ring radius at age t (0 once the fire has burned out). */
export function burnRing(b: Burn) {
  if (b.t > SPREAD_S + 1.2) return 0;
  const u = Math.min(1, b.t / SPREAD_S);
  return MIN_R + (b.maxR - MIN_R) * (1 - (1 - u) * (1 - u));
}
/** How burning the fire is (0..1): flares up, holds, dies down at the edge of its spread. */
export function burnHeat(b: Burn) {
  if (b.t < 0.4) return b.t / 0.4;
  if (b.t < SPREAD_S) return 1;
  return Math.max(0, 1 - (b.t - SPREAD_S) / 1.2);
}
/** Charred radius (the ground the ring has passed over). */
export function charR(b: Burn) {
  const u = Math.min(1, b.t / SPREAD_S);
  return MIN_R + (b.maxR - MIN_R) * (1 - (1 - u) * (1 - u));
}
/** How black the patch still is (1 just after burning, fading to 0 as the grass grows back). */
export function charAmt(b: Burn) {
  if (b.t < SPREAD_S + 10) return 1;
  return Math.max(0, 1 - (b.t - SPREAD_S - 10) / (REGROW_S - SPREAD_S - 10));
}

/**
 * Can a fire start here? `grass` is the lush-grass density 0..1; `safe` is true in towns / near houses / the city
 * (no burning there), `wet` is true over water. Returns the max spread radius, or 0 for "won't catch".
 */
export function igniteRadius(grass: number, safe: boolean, wet: boolean) {
  if (safe || wet || grass < 0.3) return 0;
  return 3.5 + Math.min(1, (grass - 0.3) / 0.6) * 3.5; // 3.5 .. 7 m
}

/** Add a burn, keeping at most MAX_BURNS (the oldest burned-out one goes first). Won't stack on a fresh burn. */
export function addBurn(list: Burn[], x: number, z: number, maxR: number) {
  for (const b of list) if (Math.hypot(b.x - x, b.z - z) < charR(b) + 0.5 && b.t < SPREAD_S + 1.2) return false;
  list.push({ x, z, t: 0, maxR });
  while (list.length > MAX_BURNS) list.shift();
  return true;
}

/** Session fire-arrow state: active burns, the wand toggle, and how many fires were lit (first one gives a hint). */
export const fireState = { burns: [] as Burn[], wand: false, lit: 0 };
