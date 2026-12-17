/**
 * Run 502 SHIELD_WEAR (NUM-73, Kal): EVERY shield wears out with blocks and breaks, like swords did in Run 488.
 * Pure rules (no three / React). Uses left are kept in the save's quests map as dur_shield_<kind>
 * (missing = full, 0 = broken), so they save with the game. The wooden shield (Hero's Shield) is quests.shieldWood
 * (older saves: shieldGift from Ash, or carrying a shield without the steel one); the steel shield is quests.metalShield.
 */
import { WARN_AT, type WearResult } from "./durability";

export type ShieldId = "wood" | "metal" | "dragon";
export const SHIELDS: readonly ShieldId[] = ["wood", "metal", "dragon"];
export const SHIELD_NAME: Record<ShieldId, string> = { wood: "Hero’s Shield", metal: "steel shield", dragon: "Dragon-Scale Shield" };
/** NUM-5: hits that get past the shield (not blocked) are cut to this share while it is carried. */
export const SHIELD_GUARD: Record<ShieldId, number> = { wood: 0.55, metal: 0.55, dragon: 0.4 };
/** Blocks before it breaks, by tier: the steel shield lasts longer. */
export const SHIELD_USES: Record<ShieldId, number> = { wood: 50, metal: 100, dragon: 300 };

export const shieldDurKey = (s: ShieldId) => "dur_shield_" + s;
export const shieldWarnKey = (s: ShieldId) => "durwarn_shield_" + s;

type Q = Record<string, number> | undefined;
type G = { hasShield?: boolean; quests?: Record<string, number> } | null | undefined;

export function shieldUsesLeft(q: Q, s: ShieldId): number {
  const v = q?.[shieldDurKey(s)];
  return v == null ? SHIELD_USES[s] : Math.max(0, Math.min(SHIELD_USES[s], v));
}
export const shieldBroken = (q: Q, s: ShieldId) => shieldUsesLeft(q, s) <= 0;
export const shieldLow = (q: Q, s: ShieldId) => !shieldBroken(q, s) && shieldUsesLeft(q, s) / SHIELD_USES[s] <= WARN_AT + 1e-9;

export function shieldOwned(g: G, s: ShieldId): boolean {
  const q = g?.quests ?? {};
  if (s === "metal") return (q.metalShield ?? 0) > 0;
  if (s === "dragon") return (q.dragonShield ?? 0) > 0;
  if ((q.shieldWood ?? 0) > 0 || (q.shieldGift ?? 0) > 0) return true;
  return Boolean(g?.hasShield) && !((q.metalShield ?? 0) > 0) && !((q.dragonShield ?? 0) > 0);
}

/** The shield he carries: the steel one while it lasts, otherwise the wooden one; null = none left. */
export function carriedShield(g: G): ShieldId | null {
  if (!g?.hasShield) return null;
  const q = g.quests ?? {};
  if (shieldOwned(g, "dragon") && !shieldBroken(q, "dragon")) return "dragon"; // NUM-5: Sapphire's gift, the best one
  if (shieldOwned(g, "metal") && !shieldBroken(q, "metal")) return "metal";
  if (shieldOwned(g, "wood") && !shieldBroken(q, "wood")) return "wood";
  return null;
}
/** Another shield he owns that isn't broken. */
export function otherShield(g: G, except: ShieldId): ShieldId | null {
  for (const s of SHIELDS) if (s !== except && shieldOwned(g, s) && !shieldBroken(g?.quests, s)) return s;
  return null;
}

/** NUM-5: damage that gets past the carried shield (unblocked hit). */
export function guardedDamage(n: number, s: ShieldId | null): number {
  if (!s) return n;
  return Math.max(1, Math.round(n * SHIELD_GUARD[s]));
}

/** One blocked hit on shield s. warn = crossed into 20% or less and the warning was not shown for this wear yet. */
export function wearShieldOnce(q: Record<string, number>, s: ShieldId): WearResult {
  const before = shieldUsesLeft(q, s);
  if (before <= 0) return { left: 0, warn: false, broke: false };
  const left = before - 1;
  q[shieldDurKey(s)] = left;
  let warn = false;
  if (left > 0 && left / SHIELD_USES[s] <= WARN_AT + 1e-9 && !(q[shieldWarnKey(s)] ?? 0)) {
    q[shieldWarnKey(s)] = 1;
    warn = true;
  }
  return { left, warn, broke: left === 0 };
}

/** A fresh shield of this kind (bought again). */
export function restoreShield(q: Record<string, number>, s: ShieldId) {
  q[shieldDurKey(s)] = SHIELD_USES[s];
  q[shieldWarnKey(s)] = 0;
}

export const shieldWarnText = (s: ShieldId) => "Your " + SHIELD_NAME[s] + " is about to break!";
