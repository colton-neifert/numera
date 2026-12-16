/**
 * Run 488 DURABILITY (Kal's weapons wishlist 3): swords wear out with hits and break.
 * Pure rules (no three / React). Uses left are kept in the save's quests map as dur_<blade>
 * (missing = full, 0 = broken), so they save with the game.
 * Tiers: higher / cooler swords last longer. The basic Hero's Sword lasts a good while (90 hits),
 * and when it breaks it comes back fresh the next time he goes into a house, so he is never left with nothing.
 */
export type BladeId = "steel" | "fire" | "ice" | "shiny" | "nightfall" | "knife";
export const BLADES: readonly BladeId[] = ["steel", "knife", "fire", "ice", "shiny", "nightfall"];
export const BLADE_NAME: Record<BladeId, string> = {
  steel: "Hero’s Sword",
  knife: "Throwing Knives",
  fire: "Fire Sword",
  ice: "Ice Sword",
  shiny: "Shiny Magic Sword",
  nightfall: "Nightfall",
};
/** Hits before it breaks, by tier. */
export const BLADE_USES: Record<BladeId, number> = {
  knife: 60,
  steel: 90,
  fire: 130,
  ice: 130,
  shiny: 180,
  nightfall: 220,
};
export const WARN_AT = 0.2;
export const durKey = (b: BladeId) => "dur_" + b;
export const warnKey = (b: BladeId) => "durwarn_" + b;

type Q = Record<string, number> | undefined;

export function usesLeft(q: Q, b: BladeId): number {
  const v = q?.[durKey(b)];
  return v == null ? BLADE_USES[b] : Math.max(0, Math.min(BLADE_USES[b], v));
}
export const isBroken = (q: Q, b: BladeId) => usesLeft(q, b) <= 0;
export const fraction = (q: Q, b: BladeId) => usesLeft(q, b) / BLADE_USES[b];
/** Low but not broken: 20% or less left. */
export const isLow = (q: Q, b: BladeId) => !isBroken(q, b) && fraction(q, b) <= WARN_AT + 1e-9;

export type WearResult = { left: number; warn: boolean; broke: boolean };
/** One connecting hit with blade b. warn = crossed into 20% or less and the warning was not shown for this wear yet. */
export function wearOnce(q: Record<string, number>, b: BladeId): WearResult {
  const before = usesLeft(q, b);
  if (before <= 0) return { left: 0, warn: false, broke: false };
  const left = before - 1;
  q[durKey(b)] = left;
  let warn = false;
  if (left > 0 && left / BLADE_USES[b] <= WARN_AT + 1e-9 && !(q[warnKey(b)] ?? 0)) {
    q[warnKey(b)] = 1;
    warn = true;
  }
  return { left, warn, broke: left === 0 };
}

/** A fresh sword of this kind (re-found / returned). */
export function restore(q: Record<string, number>, b: BladeId) {
  q[durKey(b)] = BLADE_USES[b];
  q[warnKey(b)] = 0;
}

/** The Hero's Sword comes back fresh when he goes into a house after it broke. Returns true if it came back. */
export function heroSwordReturns(q: Record<string, number>): boolean {
  if (!isBroken(q, "steel")) return false;
  restore(q, "steel");
  return true;
}

export const warnText = (b: BladeId) => "Your " + BLADE_NAME[b] + " is about to break!";

/** Another sword he can still use, best tier first; null if none. */
export function nextUsableBlade(q: Q, owned: (b: BladeId) => boolean, except: BladeId): BladeId | null {
  const order: BladeId[] = ["nightfall", "shiny", "fire", "ice", "steel", "knife"];
  for (const b of order) if (b !== except && owned(b) && !isBroken(q, b)) return b;
  return null;
}
