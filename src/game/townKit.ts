/**
 * Brief 20 phase 3 (Payton): "in Oakstead you get your sword and shield, and then you can leave". Pure rules (no
 * store import) so tests can run them. Nothing new at the top level of a save: `quests.leftTown` / `quests.shieldGift`.
 */
export const TOWN = { x: 0, z: -108 };
/** Past this distance from the green you have left Oakstead (the inn at ~90 m is still town; the field opens past it). */
export const TOWN_EXIT_R = 100;
/** Farther out than this you can only have got there by a warp or an old save, so the rule doesn't apply. */
export const TOWN_FAR_R = TOWN_EXIT_R + 25;

export type KitState = {
  hasSword: boolean;
  hasShield: boolean;
  hasHorse?: boolean;
  gems?: Record<string, boolean>;
  worldsCleared?: readonly string[];
  quests?: Record<string, number> | null;
};

/** Old saves already past the opening are never held in town (any jewel, any temple, a horse, or left before). */
export function leaveExempt(s: KitState): boolean {
  if ((s.quests?.leftTown ?? 0) >= 1) return true;
  if (s.hasHorse) return true;
  if (s.gems && Object.values(s.gems).some(Boolean)) return true;
  return (s.worldsCleared ?? []).some((w) => w !== "meadow");
}

export function mayLeaveTown(s: KitState): boolean {
  return (s.hasSword && s.hasShield) || leaveExempt(s);
}

export function townD(x: number, z: number) {
  return Math.hypot(x - TOWN.x, z - TOWN.z);
}

/** What the friendly blocker says: the missing piece, in Ash's words. */
export function blockLine(name: string, s: Pick<KitState, "hasSword" | "hasShield">): string {
  const who = name || "friend";
  if (!s.hasSword && !s.hasShield) return `Ash: Whoa, ${who}! Not without a sword AND a shield. Come to my hall.`;
  if (!s.hasSword) return `Ash: A shield and no sword, ${who}? Come to my hall first.`;
  return `Ash: Not without a shield, ${who}! Finish your lesson in my hall and it's yours.`;
}

/** Ash hands over the wooden shield once the sword lesson (the spin) is done: `quests.ash >= 2`. */
export function shieldDue(s: Pick<KitState, "hasShield" | "quests">): boolean {
  return !s.hasShield && (s.quests?.ash ?? 0) >= 2 && (s.quests?.shieldGift ?? 0) < 1;
}
