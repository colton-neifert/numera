/**
 * NUM-88 FRESH_START (Kal's live playtest, Dec 17: "why do you start with throwing axes? for free", extra hearts and the
 * last file's clothes on a brand-new game, and the title screen showing the last outfit).
 *
 * Pure rules (no React, no store import) so node tests can check them:
 * - freshStateFrom: every plain value of the store's creation-time state. A new game starts from this, THEN the new
 *   file's emptySave on top, so nothing the store holds outside SaveData (heartsExtra, heroOutfit, hasGlider, hasPole,
 *   shirtOff, innRoom, ...) can leak from the file that was open before.
 * - scrubRemovedGear: gear that no longer exists (the throwing axes) is dropped from an old save as it loads.
 * - heroWearShown: what the hero wears; on the title screen ("fresh") always the clean starting outfit.
 */
export const REMOVED_SAVE_KEYS = ["hasThrowAxes"] as const;
/** NUM-126: the slingshot is removed; an old save that owns one loses it (hasSling goes back to false). */
export const REMOVED_FLAGS_FALSE = ["hasSling", "hasBombs"] as const;
/** Held items that were removed from the game; an old save holding one comes back empty-handed. */
export const REMOVED_HOLDS = ["axes", "sling", "bomb"] as const;

export function freshStateFrom(init: object): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(init)) {
    if (typeof v === "function" || k === "screen") continue;
    out[k] = v && typeof v === "object" ? structuredClone(v) : v;
  }
  for (const k of REMOVED_SAVE_KEYS) delete out[k];
  return out;
}

export function scrubRemovedGear<T extends object>(data: T): T {
  const o = { ...data } as Record<string, unknown>;
  for (const k of REMOVED_SAVE_KEYS) delete o[k];
  for (const k of REMOVED_FLAGS_FALSE) if (k in o) o[k] = false;
  if (typeof o.holding === "string" && (REMOVED_HOLDS as readonly string[]).includes(o.holding)) o.holding = "none";
  // NUM-245: bombs are gone; old bomb counts are dropped.
  if ("bombs" in o) o.bombs = 0;
  // NUM-245 (Kal): the old bomb button is now the shield button, so every hero has a basic shield from the start.
  o.hasShield = true;
  return o as T;
}

export type HeroWearState = { wearSuit?: string | null; heroOutfit?: string | null; shirtOff?: boolean; quests?: Record<string, number> };
export type HeroWear = { wearSuit: string; heroOutfit: string; shirtOff: boolean; quests: Record<string, number> };
const NO_QUESTS: Record<string, number> = Object.freeze({}) as Record<string, number>;

/** What the hero shows. fresh (the title screen): no outfit, no temple suit, no mask, the young starting hero. */
export function heroWearShown(s: HeroWearState, fresh: boolean): HeroWear {
  if (fresh) return { wearSuit: "", heroOutfit: "", shirtOff: false, quests: NO_QUESTS };
  return { wearSuit: s.wearSuit || "", heroOutfit: s.heroOutfit || "", shirtOff: Boolean(s.shirtOff), quests: s.quests ?? NO_QUESTS };
}

/** Feet radius checked so a spawn on a slope never leaves a foot inside the ground, m. */
export const SPAWN_FOOT_R = 0.3;
/**
 * NUM-88 (Kal t1466u: "you always start in the ground"): the hero's standing height at (x, z): on top of the highest
 * ground under his feet, never below it.
 */
export function standY(ground: (x: number, z: number) => number, x: number, z: number): number {
  const r = SPAWN_FOOT_R;
  let y = ground(x, z);
  for (const [dx, dz] of [[r, 0], [-r, 0], [0, r], [0, -r]] as const) {
    const g = ground(x + dx, z + dz);
    if (Number.isFinite(g) && g > y) y = g;
  }
  return y + 0.02;
}
